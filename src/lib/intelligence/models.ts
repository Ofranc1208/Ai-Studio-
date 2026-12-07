/**
 * The three intelligence layers and the one model each uses. A layer is usable only after its model
 * has been verified against this API key's model list (a free GET /v1/models, run when the owner
 * presses "Check models"); the result is saved with its date. Nothing substitutes another model:
 * an unverified or missing model blocks that layer's tasks with the reason.
 */
import { readFile } from "node:fs/promises";
import path from "node:path";
import { StudioError } from "@/lib/comfy/errors";
import { openAiModelIds } from "@/lib/cost/providers";
import { priceOf } from "@/lib/cost/pricing";
import type { Layer } from "@/lib/knowledge/cards";
import { isOpenAiEnabled } from "@/lib/openai";
import { managedLibraryRoot } from "@/lib/storage/roots";
import { writeJsonAtomic } from "@/lib/storage/atomic";

export const LAYER_MODEL: Record<Layer, string> = { sol: "gpt-6.2-sol", terra: "gpt-6.1-terra", luna: "gpt-6-luna" };
export const LAYER_ROLE: Record<Layer, string> = { sol: "creative: concept, hooks, story", terra: "production: scenes, shots, prompts", luna: "routine and QC: review, checks" };

export type ModelCheck = { checkedAt: string; layers: Record<Layer, { model: string; available: boolean }> };
export type LayerStatus = { layer: Layer; model: string; role: string; priced: boolean; state: "verified" | "missing" | "unchecked" | "disabled"; checkedAt: string | null; why: string };

const checkFile = () => path.join(managedLibraryRoot(), "ai-ledger", "models.json");

export async function readModelCheck(): Promise<ModelCheck | null> {
  try {
    return JSON.parse(await readFile(checkFile(), "utf8")) as ModelCheck;
  } catch {
    return null;
  }
}

/** Ask OpenAI which of the layer models this key can use, and save the answer. */
export async function verifyModels(doFetch: typeof fetch = fetch, at = new Date().toISOString()): Promise<ModelCheck> {
  if (!isOpenAiEnabled()) throw new StudioError("validation", "OpenAI is not enabled (STUDIO_OPENAI_ENABLED and an API key), so there is nothing to check.");
  const ids = new Set(await openAiModelIds(doFetch));
  const layers = Object.fromEntries((Object.keys(LAYER_MODEL) as Layer[]).map((l) => [l, { model: LAYER_MODEL[l], available: ids.has(LAYER_MODEL[l]) }])) as ModelCheck["layers"];
  const check: ModelCheck = { checkedAt: at, layers };
  await writeJsonAtomic(checkFile(), check);
  return check;
}

/** What each layer can do now, without calling anything. */
export async function layerStatus(): Promise<LayerStatus[]> {
  const check = await readModelCheck();
  return (Object.keys(LAYER_MODEL) as Layer[]).map((layer) => {
    const model = LAYER_MODEL[layer];
    const base = { layer, model, role: LAYER_ROLE[layer], priced: priceOf("openai", model) !== null, checkedAt: check?.checkedAt ?? null };
    if (!isOpenAiEnabled()) return { ...base, state: "disabled" as const, why: "OpenAI is not enabled on this machine." };
    const c = check?.layers[layer];
    if (!c || c.model !== model) return { ...base, state: "unchecked" as const, why: `${model} has not been checked against this API key yet.` };
    return c.available ? { ...base, state: "verified" as const, why: `${model} is in this key's model list (checked ${check!.checkedAt.slice(0, 10)}).` } : { ...base, state: "missing" as const, why: `${model} is not in this key's model list (checked ${check!.checkedAt.slice(0, 10)}).` };
  });
}

/** The model a task of this layer may call; throws with the reason when the layer is not verified. */
export async function modelForLayer(layer: Layer): Promise<string> {
  const s = (await layerStatus()).find((x) => x.layer === layer)!;
  if (s.state !== "verified") throw new StudioError("validation", `The ${layer} layer cannot run: ${s.why}${s.state === "unchecked" ? " Press Check models (a free model-list call) first." : ""}`);
  if (!s.priced) throw new StudioError("validation", `No known price for ${s.model}; the budget guard will not call it.`);
  return s.model;
}
