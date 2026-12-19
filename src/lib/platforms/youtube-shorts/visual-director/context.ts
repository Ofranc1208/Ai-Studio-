/**
 * The package a visual proposal is written from.
 * Purpose: assemble the approved story, the existing timeline, a short asset sample, and a creative capability summary.
 * Inputs: a project id.
 * Outputs: null until the content brief is approved. Otherwise the system and user text.
 * Dependencies: the visual instructions, the saved brief, and the shared suggest functions.
 * Side effects: none. Reads only. Suggest is called with no model.
 * Consumers: the visual plan.
 * Must not: load recipe graphs, the compiler, the Production Manager, the Motion Director, or a generator.
 * Tests: the visual coverage fixture.
 */
import { readProject } from "@/lib/projects/store";
import { suggestCast } from "@/lib/projects/suggest/cast";
import { suggestLocations } from "@/lib/projects/suggest/locations";
import { suggestProps } from "@/lib/projects/suggest/props";
import { suggestOutfits } from "@/lib/projects/suggest/wardrobe";
import type { SuggestResult } from "@/lib/projects/suggest/ask";
import { readShortsBrief } from "../head-of-story/store";
import { loadVisualInstruction } from "./instructions";

export const VISUAL_CAPABILITIES = [
  "A still can keep an approved person's identity.",
  "A still can show a place or an object with no person.",
  "A talking picture can be made from one still and the recorded voice.",
  "A moving picture can be made from one still. That result is less proven than a talking picture.",
  "A separate motion, pose, or depth video is not available.",
] as const;

const SAMPLE_NOTE = "This sample is not the library. A missing row is not proof that an asset is absent. A row that is not ready is waiting for the owner. It is not a request to generate a replacement.";

type SampleKind = "actor" | "location" | "wardrobe" | "prop";

async function sample(kind: SampleKind, load: () => Promise<SuggestResult>) {
  try {
    const result = await load();
    return result.picks.slice(0, 3).map((pick) => ({
      kind,
      id: pick.id,
      description: pick.why,
      ready: Boolean(pick.ready),
      standing: pick.ready ? "approved" : "waiting",
    }));
  } catch {
    return [];
  }
}

export async function visualContext(projectId: string): Promise<{ system: string; user: string; instructionSha256: string; briefRevision: string; selectedHeadline: string } | null> {
  const [project, brief, instruction] = await Promise.all([
    readProject(projectId),
    readShortsBrief(projectId),
    loadVisualInstruction(),
  ]);
  if (!brief || brief.status !== "approved" || brief.publicationBlocked) return null;
  const query = [project.brief.topic, ...project.script.lines.map((line) => line.narration)].join(" ");
  const [actors, locations, wardrobe, props] = await Promise.all([
    sample("actor", () => suggestCast(project, null)),
    sample("location", () => suggestLocations(project, null)),
    sample("wardrobe", () => suggestOutfits(query, null, undefined, { projectId })),
    sample("prop", () => suggestProps(query, null, undefined, projectId)),
  ]);
  const user = JSON.stringify({
    selectedHeadline: brief.selectedHeadline,
    intendedDurationSeconds: Math.min(50, brief.creative.targetDurationSeconds),
    creativeDirection: {
      strategy: brief.creative.strategy,
      opening: brief.creative.opening,
      progression: brief.creative.progression,
      payoff: brief.creative.payoff,
    },
    lines: project.script.lines.map((line) => ({ id: line.id, narration: line.narration })),
    beats: project.beats,
    timeline: project.shots.map((shot) => ({ id: shot.id, beatId: shot.beat, durationS: shot.durationS })),
    assetSample: [...actors, ...locations, ...wardrobe, ...props].slice(0, 12),
    assetSampleNote: SAMPLE_NOTE,
    capabilities: VISUAL_CAPABILITIES,
  });
  return {
    system: instruction.text,
    user,
    instructionSha256: instruction.sha256,
    briefRevision: brief.revision,
    selectedHeadline: brief.selectedHeadline,
  };
}
