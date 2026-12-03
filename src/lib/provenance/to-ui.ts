/**
 * Turn an API-format graph into the UI-format workflow the ComfyUI editor opens, using ComfyUI's
 * own frontend loader (the one behind Load / drag-and-drop), driven in a throw-away headless
 * Edge/Chrome over the DevTools protocol. No extra dependency, no custom node, no change to ComfyUI.
 * The result is then tidied (columns by depth, reference nodes titled with their role, a note with the facts).
 */
import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { StudioError } from "@/lib/comfy/errors";
import type { ApiGraph, Reference } from "./graph";

export type UiNode = { id: number | string; type: string; pos: [number, number]; size: [number, number] | { 0: number; 1: number }; title?: string; color?: string; bgcolor?: string; widgets_values?: unknown[]; [k: string]: unknown };
export type UiWorkflow = { last_node_id: number; last_link_id: number; nodes: UiNode[]; links: Array<[number, number | string, number, number | string, number, string]>; extra?: Record<string, unknown>; [k: string]: unknown };

const BROWSERS = [
  process.env.STUDIO_BROWSER_EXE,
  "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
  "C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe",
  "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
  "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe",
];
export const findBrowser = (): string | null => BROWSERS.find((b): b is string => Boolean(b) && existsSync(b!)) ?? null;

type Pending = { resolve: (v: unknown) => void; reject: (e: Error) => void };

async function cdpSession(wsUrl: string) {
  const WS = (globalThis as unknown as { WebSocket: new (url: string) => any }).WebSocket;
  const ws = new WS(wsUrl);
  await new Promise<void>((res, rej) => { ws.onopen = () => res(); ws.onerror = () => rej(new Error("DevTools connection failed")); });
  let id = 0;
  const pending = new Map<number, Pending>();
  ws.onmessage = (ev: { data: unknown }) => {
    const m = JSON.parse(String(ev.data)) as { id?: number; result?: unknown; error?: { message: string } };
    if (m.id === undefined) return;
    const p = pending.get(m.id);
    if (!p) return;
    pending.delete(m.id);
    if (m.error) p.reject(new Error(m.error.message));
    else p.resolve(m.result);
  };
  const send = (method: string, params: Record<string, unknown> = {}, sessionId?: string) =>
    new Promise<any>((resolve, reject) => {
      const mid = ++id;
      pending.set(mid, { resolve, reject });
      ws.send(JSON.stringify({ id: mid, method, params, ...(sessionId ? { sessionId } : {}) }));
    });
  return { send, close: () => ws.close() };
}

const EXPR = (graph: string) => `(async (g) => {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  for (let i = 0; i < 400; i++) {
    const lg = window.LiteGraph;
    if (window.app && window.app.graph && window.app.loadApiJson && lg && Object.keys(lg.registered_node_types || {}).length > 100) break;
    await sleep(200);
  }
  await sleep(800);
  if (!window.app || !window.app.loadApiJson) throw new Error("ComfyUI editor did not start");
  await window.app.loadApiJson(g, "studio");
  return JSON.stringify(window.app.graph.serialize());
})(${graph})`;

/** The editor's own conversion of an API graph to a UI workflow. Takes a few seconds (a browser starts and loads the editor). */
export async function convertWithEditor(graph: ApiGraph, comfyBase: string, timeoutMs = 90_000): Promise<UiWorkflow> {
  const exe = findBrowser();
  if (!exe) throw new StudioError("unknown", "No Edge or Chrome found to convert the graph for the ComfyUI editor. Set STUDIO_BROWSER_EXE.");
  const profile = await mkdtemp(path.join(os.tmpdir(), "studio-comfy-ui-"));
  const child = spawn(exe, ["--headless=new", "--disable-gpu", "--no-first-run", "--no-default-browser-check", "--disable-extensions", `--user-data-dir=${profile}`, "--remote-debugging-port=0", "about:blank"], { stdio: "ignore", windowsHide: true });
  const deadline = Date.now() + timeoutMs;
  try {
    let wsUrl = "";
    while (!wsUrl) {
      if (Date.now() > deadline) throw new StudioError("timeout", "The helper browser did not start.");
      try {
        const [port, wsPath] = (await readFile(path.join(profile, "DevToolsActivePort"), "utf8")).split(/\r?\n/);
        if (port && wsPath) wsUrl = `ws://127.0.0.1:${port}${wsPath}`;
      } catch {
        await new Promise((r) => setTimeout(r, 150));
      }
    }
    const cdp = await cdpSession(wsUrl);
    try {
      const { targetId } = await cdp.send("Target.createTarget", { url: `${comfyBase}/` });
      const { sessionId } = await cdp.send("Target.attachToTarget", { targetId, flatten: true });
      const evaluate = async () => {
        // The editor reloads once while it starts; an evaluation that straddles that fails and is simply retried.
        for (;;) {
          try {
            return await cdp.send("Runtime.evaluate", { expression: EXPR(JSON.stringify(graph)), awaitPromise: true, returnByValue: true }, sessionId);
          } catch (e) {
            if (Date.now() > deadline || !/context was destroyed|Cannot find context|Inspected target navigated/i.test(e instanceof Error ? e.message : String(e))) throw e;
            await new Promise((r) => setTimeout(r, 700));
          }
        }
      };
      const res = await Promise.race([
        evaluate(),
        new Promise<never>((_, rej) => setTimeout(() => rej(new StudioError("timeout", "The ComfyUI editor took too long to load the graph.")), Math.max(1000, deadline - Date.now()))),
      ]);
      if (res.exceptionDetails) throw new StudioError("unknown", `The ComfyUI editor could not load the graph: ${res.exceptionDetails.exception?.description ?? res.exceptionDetails.text}`);
      return JSON.parse(res.result.value as string) as UiWorkflow;
    } finally {
      cdp.close();
    }
  } finally {
    child.kill();
    await new Promise((r) => setTimeout(r, 300));
    await rm(profile, { recursive: true, force: true, maxRetries: 3, retryDelay: 200 }).catch(() => undefined);
  }
}

// ------------------------------------------------------------ tidy

/** The editor grows image, audio and prompt nodes once their content loads; leave room for that so columns do not overlap. */
const MIN_SIZE: Array<[RegExp, [number, number]]> = [
  [/^LoadImage/, [330, 360]],
  [/^LoadAudio/, [330, 170]],
  [/TextEncode|CLIPText/, [420, 230]],
  [/^Save(Image|Video)/, [330, 330]],
];
const sizeOf = (n: UiNode): [number, number] => {
  const w = Number((n.size as number[])[0]) || 280;
  const h = Number((n.size as number[])[1]) || 120;
  const min = MIN_SIZE.find(([re]) => re.test(n.type))?.[1] ?? [0, 0];
  return [Math.max(w, min[0]), Math.max(h, min[1])];
};

/** Columns by depth (sources left, outputs right), nodes in a column ordered by where their inputs sit. */
export function layoutColumns(ui: UiWorkflow, gapX = 90, gapY = 60): void {
  const byId = new Map(ui.nodes.map((n) => [String(n.id), n]));
  const incoming = new Map<string, string[]>();
  for (const l of ui.links) incoming.set(String(l[3]), [...(incoming.get(String(l[3])) ?? []), String(l[1])]);
  const depth = new Map<string, number>();
  const d = (id: string, stack = new Set<string>()): number => {
    if (depth.has(id)) return depth.get(id)!;
    if (stack.has(id)) return 0;
    stack.add(id);
    const v = Math.max(-1, ...(incoming.get(id) ?? []).filter((o) => byId.has(o)).map((o) => d(o, stack))) + 1;
    depth.set(id, v);
    return v;
  };
  for (const n of ui.nodes) d(String(n.id));
  const cols: UiNode[][] = [];
  for (const n of ui.nodes) (cols[depth.get(String(n.id))!] ??= []).push(n);
  let x = 40;
  const yOf = new Map<string, number>();
  for (const col of cols) {
    if (!col) continue;
    const bary = (n: UiNode) => { const ys = (incoming.get(String(n.id)) ?? []).map((o) => yOf.get(o)).filter((v): v is number => v !== undefined); return ys.length ? ys.reduce((a, b) => a + b, 0) / ys.length : 0; };
    col.sort((a, b) => bary(a) - bary(b));
    let y = 40;
    for (const n of col) {
      n.pos = [x, y];
      yOf.set(String(n.id), y);
      y += sizeOf(n)[1] + 40 + gapY;
    }
    x += Math.max(...col.map((n) => sizeOf(n)[0])) + gapX;
  }
}

export type UiNotes = { title: string; text: string; refs: Reference[]; outputClasses?: string[] };

/** Title the reference nodes with their role, colour them, add a note with the facts, and lay the graph out. */
export function tidyForEditor(ui: UiWorkflow, notes: UiNotes): UiWorkflow {
  const refByNode = new Map(notes.refs.map((r) => [String(r.nodeId).replace(/:/g, "_"), r]));
  for (const n of ui.nodes) {
    const r = refByNode.get(String(n.id));
    if (r) {
      n.title = `REFERENCE · ${r.role}`;
      n.color = "#432";
      n.bgcolor = "#653";
    } else if (/^Save(Image|Video)/.test(n.type)) {
      n.title = `OUTPUT · ${n.type}`;
      n.color = "#232";
      n.bgcolor = "#353";
    }
  }
  for (const n of ui.nodes) n.size = sizeOf(n);
  layoutColumns(ui);
  const numeric = ui.nodes.map((n) => Number(n.id)).filter((v) => Number.isFinite(v));
  const id = Math.max(ui.last_node_id ?? 0, ...numeric) + 1;
  const minY = Math.min(...ui.nodes.map((n) => n.pos[1]), 40);
  ui.nodes.push({ id, type: "Note", pos: [40, minY - 360], size: [520, 300], flags: {}, order: ui.nodes.length, mode: 0, inputs: [], outputs: [], properties: {}, title: notes.title, widgets_values: [notes.text], color: "#432", bgcolor: "#653" });
  ui.last_node_id = id;
  ui.extra = { ...(ui.extra ?? {}), studio: { source: "ai-production-studio", note: notes.title } };
  return ui;
}