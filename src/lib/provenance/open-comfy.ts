/**
 * "Open in ComfyUI": make the exact graph of a generation available in the ComfyUI editor.
 *  1. put the reference files back in ComfyUI's input folder under the names the graph uses,
 *  2. save the graph as a UI-format workflow in ComfyUI's user workflows (studio/ folder) through ComfyUI's
 *     own /userdata API, so it appears in the editor's Workflows sidebar,
 *  3. the caller opens the editor in a new tab.
 * ComfyUI 0.46 / frontend 1.59 has no URL parameter that loads a user workflow, so step 3 cannot select it;
 * the response says where to click. Nothing in the ComfyUI install is changed.
 */
import { copyFile, mkdir, readFile } from "node:fs/promises";
import path from "node:path";
import { fetchSystemStats, resolveComfyBaseUrl } from "@/lib/comfy/client";
import { StudioError } from "@/lib/comfy/errors";
import { writeJsonAtomic } from "@/lib/storage/atomic";
import { resolveUnder } from "@/lib/storage/paths";
import { comfyInputRoot } from "@/lib/storage/roots";
import type { GenerationView } from "./resolve";
import { refFile } from "./resolve";
import { uiCacheFile } from "./store";
import { convertWithEditor, tidyForEditor, type UiWorkflow } from "./to-ui";

export type OpenResult = { url: string; workflowName: string; latestName: string; restored: string[]; missing: string[]; cached: boolean; howTo: string };

const safe = (s: string) => s.replace(/[^A-Za-z0-9._-]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 48) || "generation";

export function noteText(v: GenerationView): string {
  const s = v.summary;
  const lines = [
    `${v.kindLabel}: ${v.label}`,
    v.recipe ? `Recipe: ${v.recipe.id} v${v.recipe.version}${v.recipe.inferred ? " (matched from the graph)" : ""}` : "Recipe: not recorded",
    `Seed: ${s.seed ?? "?"}   Steps: ${s.steps ?? "?"}   CFG: ${s.cfg ?? "?"}   Sampler: ${s.sampler ?? "?"}`,
    s.width ? `Size: ${s.width}x${s.height}${s.frames ? `, ${s.frames} frames` : ""}` : "",
    v.promptId ? `ComfyUI prompt id: ${v.promptId}` : "",
    v.submittedAt ? `Made: ${v.submittedAt}` : "",
    `Graph from: ${v.source}`,
    "",
    "References (the brown nodes):",
    ...v.references.map((r) => `- ${r.role}: ${r.ref}${r.available ? "" : "  (file no longer on disk)"}`),
    "",
    "Opened from AI Production Studio. Changes here do not change the studio's take; run it here to try a fix.",
  ];
  return lines.filter((l, i) => l !== "" || lines[i - 1] !== "").join("\n");
}

async function postUserData(base: string, relPath: string, body: unknown): Promise<void> {
  const res = await fetch(`${base}/api/userdata/${encodeURIComponent(`workflows/${relPath}`)}?overwrite=true&full_info=true`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), cache: "no-store" });
  if (!res.ok) throw new StudioError("http", `ComfyUI would not save the workflow (${res.status}): ${(await res.text()).slice(0, 200)}`);
}

export async function openInComfy(v: GenerationView): Promise<OpenResult> {
  const base = resolveComfyBaseUrl();
  try {
    await fetchSystemStats();
  } catch {
    throw new StudioError("unknown", "ComfyUI is not running. Start ComfyUI Desktop, then try again.");
  }
  const restored: string[] = [];
  const missing: string[] = [];
  for (const r of v.references) {
    const dest = resolveUnder(comfyInputRoot(), r.ref);
    const have = await readFile(dest).then(() => true, () => false);
    if (have) continue;
    const src = await refFile(r.ref, null);
    if (!src) {
      missing.push(r.ref);
      continue;
    }
    await mkdir(path.dirname(dest), { recursive: true });
    await copyFile(src, dest);
    restored.push(r.ref);
  }
  let ui: UiWorkflow;
  let cached = false;
  const cache = uiCacheFile(v.key);
  try {
    ui = JSON.parse(await readFile(cache, "utf8")) as UiWorkflow;
    cached = true;
  } catch {
    ui = tidyForEditor(await convertWithEditor(v.graph, base), { title: "How the studio made this", text: noteText(v), refs: v.references });
    await writeJsonAtomic(cache, ui);
  }
  const workflowName = `${safe(v.label)}__${v.key.slice(0, 8)}.json`;
  await postUserData(base, `studio/${workflowName}`, ui);
  await postUserData(base, "studio/_latest.json", ui);
  return {
    url: base,
    workflowName,
    latestName: "_latest.json",
    restored,
    missing,
    cached,
    howTo: `In ComfyUI press W (or click Workflows), open the studio folder and click ${workflowName} (or _latest.json, always the one you opened last).`,
  };
}