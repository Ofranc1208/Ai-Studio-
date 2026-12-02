/**
 * Final-assembly gate. Any assembler (FFmpeg script or future in-app service)
 * must obtain its inputs from planAssembly(): it resolves every segment to a
 * file and refuses unapproved, experimental or changed material.
 */
import path from "node:path";
import { enforceGate, type GateCheck, type Pins } from "@/lib/quality/approval";
import { loadSceneContext, sceneChecks } from "@/lib/scenes/approval";
import { readScene, sceneFile } from "@/lib/scenes/store";
import { CLIP_VIDEO_PIN, clipApprovalCheck, currentClipPins } from "@/lib/ugc/gate";
import { readUgcClip, ugcDir } from "@/lib/ugc/store";
import type { Production, Segment } from "./schema";

export type PlannedSegment = Segment & { path: string; sha256: string };
export type AssemblyState = { segments: PlannedSegment[]; checks: GateCheck[]; pins: Pins };

const pinKey = (s: Segment) => `${s.kind}:${s.id}`;

async function resolveSegment(s: Segment): Promise<{ planned: PlannedSegment; checks: GateCheck[] }> {
  if (s.kind === "clip") {
    const clip = await readUgcClip(s.id);
    const current = await currentClipPins(clip);
    return {
      planned: { ...s, path: path.join(ugcDir(clip.id), clip.videoFile), sha256: current[CLIP_VIDEO_PIN]! },
      checks: [clipApprovalCheck(clip, current)],
    };
  }
  const ctx = await loadSceneContext(await readScene(s.id));
  return { planned: { ...s, path: sceneFile(s.id, ctx.scene.image.file), sha256: ctx.imageSha }, checks: sceneChecks(ctx) };
}

/** Current state of every segment, without enforcing (used for display and final review). */
export async function assemblyState(p: Production): Promise<AssemblyState> {
  const segments: PlannedSegment[] = [];
  const checks: GateCheck[] = [];
  for (const s of p.segments) {
    try {
      const r = await resolveSegment(s);
      segments.push(r.planned);
      checks.push(...r.checks);
    } catch (error) {
      checks.push({ label: pinKey(s), ok: false, reason: error instanceof Error ? error.message : String(error) });
    }
  }
  return { segments, checks, pins: Object.fromEntries(segments.map((s) => [pinKey(s), s.sha256])) };
}

/** Enforced plan: refuses any unapproved segment unless the production is an experimental preview. */
export async function planAssembly(p: Production): Promise<AssemblyState & { experimental: boolean; unapproved: string[] }> {
  const state = await assemblyState(p);
  return { ...state, ...enforceGate(`Final assembly of ${p.id}`, state.checks, { experimental: p.experimental }) };
}
