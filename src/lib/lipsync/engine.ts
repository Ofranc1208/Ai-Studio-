/**
 * Lip-sync engine boundary. The UGC orchestrator only talks to this interface,
 * so LTX-2.5 A2V can later be compared with or replaced by another engine
 * (e.g. InfiniteTalk) without touching studio code. Engines must be local and
 * must not include partner/API nodes (D-004).
 */
import { StudioError } from "@/lib/comfy/errors";
import { LTX_A2V_TWO_STAGE } from "./ltx-a2v";

export type LipSyncRequest = {
  jobTag: string;
  imageRef: string;
  audioRef: string;
  audioDurationS: number;
  prompt: string;
  negative: string;
  seed: number;
  aspect: "9:16" | "16:9";
  filenamePrefix: string;
};

export type LipSyncPlan = {
  recipeId: string;
  /** Allow-listed patch values for the engine's recipe. */
  values: Record<string, unknown>;
  expected: { frames: number; fps: number; width: number; height: number; trimS: number; droppedTailS: number };
  /** Human-readable reproduction facts copied into clip metadata. */
  repro: Record<string, unknown>;
};

export interface LipSyncEngine {
  id: string;
  title: string;
  modelId: string;
  recipeId: string;
  plan(req: LipSyncRequest): LipSyncPlan;
}

export const LIPSYNC_ENGINES: readonly LipSyncEngine[] = [LTX_A2V_TWO_STAGE];
export const DEFAULT_LIPSYNC_ENGINE = LTX_A2V_TWO_STAGE.id;

export function getLipSyncEngine(id: string = DEFAULT_LIPSYNC_ENGINE): LipSyncEngine {
  const engine = LIPSYNC_ENGINES.find((e) => e.id === id);
  if (!engine) throw new StudioError("validation", `Unknown lip-sync engine "${id}".`);
  return engine;
}
