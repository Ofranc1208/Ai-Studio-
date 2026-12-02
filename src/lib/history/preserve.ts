import { access, mkdir, readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { fetchAllHistory, fetchQueue } from "@/lib/comfy/client";
import { writeJsonAtomic } from "@/lib/storage/atomic";
import { historyPreservationRoot, resolveUnder } from "@/lib/storage/paths";

export const LOST_HISTORY_NOTE = {
  gapId: "history-gap-2026-12-01",
  status: "unrecoverable",
  recordedAt: "2026-12-01T22:37:00-05:00",
  accurateStatement:
    "ComfyUI /history is in-memory and was empty after the Desktop 1.2.3 restart at 2026-12-01 6:22 PM America/New_York. Jobs after the 2026-11-30 9:30 PM ET export have no recoverable seeds, prompts, or workflow JSON from the API. Media files from that period were preserved by SHA-256 copy. This record does not reconstruct missing job data.",
  lastRecoverableExport: "D:\\AI-Movie-Studio\\03_Workflows\\history_export_2026-11-30",
  emptyExport: "D:\\AI-Movie-Studio\\03_Workflows\\history_export_2026-12-01",
  mediaPreservation: "D:\\AI-Movie-Studio\\03_Workflows\\media_preservation_2026-12-01",
};

export type PreservedJobSummary = {
  promptId: string;
  status: string | null;
  completed: boolean | null;
  savedAt: string;
  seed: number | string | null;
  positivePrompt: string | null;
  models: string[];
  nodeTypes: string[];
  outputRefs: { node: string; kind: string; filename: string; subfolder: string; type: string }[];
  inputRefs: string[];
  filenamePrefix: string | null;
};

export type PreservedJobFile = {
  schema: "studio.comfy-history.v1";
  promptId: string;
  savedAt: string;
  updatedAt: string;
  summary: PreservedJobSummary;
  raw: unknown;
};

export type PreserveResult = {
  root: string;
  scanned: number;
  written: number;
  updated: number;
  unchanged: number;
  queuePending: number;
  error?: string;
};

const PINNED_MODEL_KEYS = [
  "ckpt_name",
  "unet_name",
  "model_name",
  "vae_name",
  "clip_name",
  "lora_name",
];

let timer: ReturnType<typeof setInterval> | null = null;
let inFlight = false;

export function jobFilePath(root: string, promptId: string): string {
  return resolveUnder(path.join(root, "jobs"), `${promptId}.json`);
}

export async function ensureHistoryRoot(root = historyPreservationRoot()): Promise<string> {
  const jobs = path.join(root, "jobs");
  await mkdir(jobs, { recursive: true });
  return root;
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : null;
}

function extractWorkflow(raw: unknown): Record<string, unknown> | null {
  const rec = asRecord(raw);
  if (!rec) return null;
  if (rec.prompt && typeof rec.prompt === "object" && !Array.isArray(rec.prompt)) {
    return rec.prompt as Record<string, unknown>;
  }
  if (Array.isArray(rec.prompt) && rec.prompt.length >= 3 && rec.prompt[2] && typeof rec.prompt[2] === "object") {
    return rec.prompt[2] as Record<string, unknown>;
  }
  return null;
}

function collectStrings(inputs: Record<string, unknown>, keys: string[]): string[] {
  const out: string[] = [];
  for (const key of keys) {
    const value = inputs[key];
    if (typeof value === "string" && value.trim()) out.push(value);
  }
  return out;
}

export function summarizeJob(promptId: string, raw: unknown, savedAt: string): PreservedJobSummary {
  const rec = asRecord(raw) ?? {};
  const workflow = extractWorkflow(raw);
  const statusRec = asRecord(rec.status);
  const models = new Set<string>();
  const nodeTypes: string[] = [];
  const inputRefs: string[] = [];
  let seed: number | string | null = null;
  let positivePrompt: string | null = null;
  let filenamePrefix: string | null = null;

  if (workflow) {
    for (const [nodeId, nodeVal] of Object.entries(workflow)) {
      const node = asRecord(nodeVal);
      if (!node) continue;
      const classType = typeof node.class_type === "string" ? node.class_type : "";
      if (classType) nodeTypes.push(`${nodeId}:${classType}`);
      const inputs = asRecord(node.inputs) ?? {};
      for (const name of collectStrings(inputs, PINNED_MODEL_KEYS)) models.add(name);
      if (seed == null && (typeof inputs.seed === "number" || typeof inputs.seed === "string")) {
        seed = inputs.seed as number | string;
      }
      if (!positivePrompt && typeof inputs.text === "string" && classType.includes("CLIPTextEncode")) {
        positivePrompt = inputs.text;
      }
      if (!filenamePrefix && typeof inputs.filename_prefix === "string") {
        filenamePrefix = inputs.filename_prefix;
      }
      if (typeof inputs.image === "string") inputRefs.push(inputs.image);
      if (typeof inputs.audio === "string") inputRefs.push(inputs.audio);
    }
  }

  const outputRefs: PreservedJobSummary["outputRefs"] = [];
  const outputs = asRecord(rec.outputs);
  if (outputs) {
    for (const [node, payload] of Object.entries(outputs)) {
      const bag = asRecord(payload);
      if (!bag) continue;
      for (const kind of ["images", "gifs", "audio", "video"]) {
        const list = bag[kind];
        if (!Array.isArray(list)) continue;
        for (const item of list) {
          const recItem = asRecord(item);
          if (!recItem || typeof recItem.filename !== "string") continue;
          outputRefs.push({
            node,
            kind,
            filename: recItem.filename,
            subfolder: typeof recItem.subfolder === "string" ? recItem.subfolder : "",
            type: typeof recItem.type === "string" ? recItem.type : "",
          });
        }
      }
    }
  }

  return {
    promptId,
    status: typeof statusRec?.status_str === "string" ? statusRec.status_str : null,
    completed: typeof statusRec?.completed === "boolean" ? statusRec.completed : null,
    savedAt,
    seed,
    positivePrompt,
    models: [...models],
    nodeTypes,
    outputRefs,
    inputRefs,
    filenamePrefix,
  };
}

function jobsEquivalent(a: PreservedJobFile, b: PreservedJobFile): boolean {
  return JSON.stringify({ status: a.summary.status, completed: a.summary.completed, outputs: a.summary.outputRefs, raw: a.raw })
    === JSON.stringify({ status: b.summary.status, completed: b.summary.completed, outputs: b.summary.outputRefs, raw: b.raw });
}

export async function writeLostHistoryRecord(root: string): Promise<void> {
  await writeJsonAtomic(path.join(root, "LOST_HISTORY.json"), {
    schema: "studio.comfy-history-gap.v1",
    ...LOST_HISTORY_NOTE,
  });
}

export async function preserveAvailableHistory(options?: { root?: string }): Promise<PreserveResult> {
  const root = await ensureHistoryRoot(options?.root ?? historyPreservationRoot());
  await writeLostHistoryRecord(root);
  const result: PreserveResult = { root, scanned: 0, written: 0, updated: 0, unchanged: 0, queuePending: 0 };
  try {
    const [history, queue] = await Promise.all([fetchAllHistory(), fetchQueue()]);
    result.queuePending = (queue.queue_running?.length ?? 0) + (queue.queue_pending?.length ?? 0);
    const entries = Object.entries(history ?? {});
    result.scanned = entries.length;
    for (const [promptId, raw] of entries) {
      if (!/^[0-9a-fA-F-]{8,}$/.test(promptId)) continue;
      const now = new Date().toISOString();
      const next: PreservedJobFile = {
        schema: "studio.comfy-history.v1",
        promptId,
        savedAt: now,
        updatedAt: now,
        summary: summarizeJob(promptId, raw, now),
        raw,
      };
      const dest = jobFilePath(root, promptId);
      try {
        const existing = JSON.parse(await readFile(dest, "utf8")) as PreservedJobFile;
        next.savedAt = existing.savedAt ?? now;
        if (jobsEquivalent({ ...existing, savedAt: next.savedAt, updatedAt: next.updatedAt }, next)) {
          result.unchanged += 1;
          continue;
        }
        result.updated += 1;
      } catch {
        result.written += 1;
      }
      await writeJsonAtomic(dest, next);
    }
    const jobFiles = (await readdir(path.join(root, "jobs"))).filter((name) => name.endsWith(".json"));
    await writeJsonAtomic(path.join(root, "INDEX.json"), {
      schema: "studio.comfy-history-index.v1",
      updatedAt: new Date().toISOString(),
      lastScan: result,
      jobCount: jobFiles.length,
      lostHistory: LOST_HISTORY_NOTE,
    });
  } catch (error) {
    result.error = error instanceof Error ? error.message : String(error);
  }
  return result;
}

export function startHistoryPreserver(intervalMs = 15_000): void {
  if (timer) return;
  const run = async () => {
    if (inFlight) return;
    inFlight = true;
    try {
      await preserveAvailableHistory();
    } catch (error) {
      console.error("[history-preserve]", error);
    } finally {
      inFlight = false;
    }
  };
  void run();
  timer = setInterval(run, intervalMs);
  timer.unref?.();
}

export function stopHistoryPreserver(): void {
  if (timer) {
    clearInterval(timer);
    timer = null;
  }
}

export async function historyStats(root = historyPreservationRoot()): Promise<{ root: string; available: boolean; jobs: number; error?: string }> {
  try {
    await access(path.join(root, "jobs"));
    const jobs = (await readdir(path.join(root, "jobs"))).filter((name) => name.endsWith(".json")).length;
    return { root, available: true, jobs };
  } catch (error) {
    return { root, available: false, jobs: 0, error: error instanceof Error ? error.message : String(error) };
  }
}
