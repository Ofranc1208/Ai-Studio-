/**
 * YouTube Shorts spoken story and visual outline.
 * Purpose: turn an approved Content Brief into one script, its beats, and timeline cuts on the same project.
 * The words live only on project.script.lines. A mock draft is labeled and cannot be approved.
 * This file does not call a model and does not start a GPU job.
 */
import { StudioError } from "@/lib/comfy/errors";
import { pendingApproval, effectiveApproval } from "@/lib/quality/approval";
import { reviewScript, scriptChecks, scriptPins } from "@/lib/projects/script-review";
import { ShotSchema, type Project, type Shot } from "@/lib/projects/schema";
import { effectiveCuts } from "@/lib/projects/shots";
import { readProject, writeProject } from "@/lib/projects/store";
import type { ShortsBrief } from "./contract";
import { refreshShortsBrief } from "./freshness";

export const MOCK_MARK = "[Mock]";

const WORDS_PER_SECOND = 2.5;

export function spokenSeconds(text: string): number {
  const words = text.trim().split(/\s+/).filter(Boolean).length;
  if (!words) return 0;
  return Math.max(0.5, Math.round((words / WORDS_PER_SECOND) * 100) / 100);
}

/** Split a spoken duration into timeline cuts that each respect maxCutS. */
export function cutLengths(seconds: number, maxCutS: number): number[] {
  const max = Math.max(0.5, maxCutS);
  const total = Math.max(0.5, Math.round(seconds * 100) / 100);
  const count = Math.max(1, Math.ceil(total / max - 1e-9));
  const part = Math.round((total / count) * 100) / 100;
  const lengths: number[] = [];
  let used = 0;
  for (let i = 0; i < count; i++) {
    const last = i === count - 1;
    const duration = last ? Math.round((total - used) * 100) / 100 : part;
    lengths.push(Math.min(max, Math.max(0.1, duration)));
    used += part;
  }
  return lengths;
}

function shotId(index: number): string {
  return `s${String(index).padStart(2, "0")}`;
}

function hasMedia(shot: Shot): boolean {
  return shot.candidates.length > 0 || shot.takes.length > 0 || Boolean(shot.selectedTakeId);
}

export function mockDraft(creative: { opening: string; progression: string; takeaway: string }, briefRevision: string, maxCutS: number) {
  const parts = [
    { purpose: "Opening", text: creative.opening.trim() || "The opening has not been written." },
    { purpose: "Progression", text: creative.progression.trim() || "The progression has not been written." },
    { purpose: "Payoff", text: creative.takeaway.trim() || "The payoff has not been written." },
  ];
  const lines = parts.map((part, index) => ({
    id: `l${index + 1}`,
    speaker: null,
    narration: `${MOCK_MARK} ${part.text}`,
    voiceDirection: "",
    authorizationIds: [] as string[],
  }));
  const beats = parts.map((part, index) => ({
    id: `b${index + 1}`,
    purpose: part.purpose,
    change: "",
    question: "",
    reveal: "",
    withhold: "",
    lineIds: [lines[index]!.id],
  }));
  const outline = buildOutline(lines, beats, maxCutS);
  return { lines, beats, ...outline, mock: true as const, parentBriefRevision: briefRevision };
}

export function buildOutline(
  lines: Array<{ id: string; narration: string; authorizationIds: string[] }>,
  beats: Array<{ id: string; purpose: string; lineIds: string[] }>,
  maxCutS: number,
) {
  const shots: Shot[] = [];
  const cuts: Project["edit"]["cuts"] = [];
  let order = 0;
  for (const beat of beats) {
    const spoken = beat.lineIds
      .map((id) => lines.find((line) => line.id === id)?.id)
      .filter((id): id is string => Boolean(id));
    const seconds = Math.max(0.5, beat.lineIds.reduce((sum, id) => sum + spokenSeconds(lines.find((line) => line.id === id)?.narration ?? ""), 0));
    const claimIds = [...new Set(beat.lineIds.flatMap((id) => lines.find((line) => line.id === id)?.authorizationIds ?? []))];
    for (const durationS of cutLengths(seconds, maxCutS)) {
      order += 1;
      const id = shotId(order);
      shots.push(ShotSchema.parse({
        id,
        order,
        beat: beat.id,
        durationS,
        technique: "still-motion",
        lineIds: spoken,
        claimIds,
        notes: `${MOCK_MARK} Visual hold for ${beat.purpose}. No image has been generated.`,
      }));
      cuts.push({ shotId: id, inS: 0, durationS, zoom: [1, 1], focus: [0.5, 0.5], focusTo: null, text: "" });
    }
  }
  return { shots, cuts };
}

function refusedIn(narration: string, refused: string[]): string | null {
  const hay = narration.toLowerCase();
  return refused.find((text) => text.trim() && hay.includes(text.trim().toLowerCase())) ?? null;
}

export async function readShortsStory(projectId: string) {
  const [project, brief] = await Promise.all([readProject(projectId), refreshShortsBrief(projectId)]);
  const view = storyView(project, brief);
  const { resolveMotion } = await import("@/lib/library/motion");
  const { motionControlFor } = await import("@/lib/projects/motion");
  const { applyMotionControl, MOTION_UNSUPPORTED } = await import("@/lib/production/compiler");
  const { loadFacts, planKeyframe } = await import("@/lib/production/plan");
  const facts = await loadFacts(project).catch(() => ({ actors: [], locations: [] }));
  const shots = await Promise.all(view.shots.map(async (shot) => {
    const source = project.shots.find((item) => item.id === shot.id);
    let compiledImage = "";
    let compiledMotion = "";
    if (source) {
      try {
        const planned = await planKeyframe(project, source, facts);
        compiledImage = planned.compiled.image;
        compiledMotion = planned.compiled.motion;
      } catch {
        compiledImage = "";
      }
    }
    if (!shot.motionId) return { ...shot, motionWarning: "", motionPreview: "", compiledImage, compiledMotion };
    const resolved = await resolveMotion(shot.motionId);
    const control = motionControlFor(resolved?.workflows ?? [], shot.motionRecipeId || "ltx-2.5-i2v");
    const notes = applyMotionControl([], control);
    return { ...shot, motionWarning: notes.includes(MOTION_UNSUPPORTED) ? MOTION_UNSUPPORTED : "", motionPreview: resolved?.file ?? "", compiledImage, compiledMotion };
  }));
  return { ...view, shots };
}

export function storyView(project: Project, brief: ShortsBrief | null) {
  const cuts = effectiveCuts(project);
  const spokenS = Math.round(project.script.lines.reduce((sum, line) => sum + spokenSeconds(line.narration), 0) * 100) / 100;
  const timelineS = Math.round(cuts.reduce((sum, cut) => sum + cut.durationS, 0) * 100) / 100;
  const fresh = project.script.source === "youtube-shorts"
    && Boolean(brief)
    && brief!.status === "approved"
    && !brief!.publicationBlocked
    && project.script.parentBriefRevision === brief!.revision;
  return {
    mock: project.script.mock,
    source: project.script.source,
    parentBriefRevision: project.script.parentBriefRevision,
    briefRevision: brief?.revision ?? "",
    briefStatus: brief?.status ?? null,
    publicationBlocked: Boolean(brief?.publicationBlocked),
    fresh,
    approval: effectiveApproval(project.script.approval, scriptPins(project)),
    lines: project.script.lines,
    beats: project.beats,
    shots: project.shots.map((shot) => ({
      id: shot.id,
      order: shot.order,
      beat: shot.beat,
      durationS: shot.durationS,
      clipS: shot.clipS,
      technique: shot.technique,
      lineIds: shot.lineIds,
      onScreenText: shot.onScreenText,
      imagePrompt: shot.imagePrompt,
      motionPrompt: shot.motionPrompt,
      motionId: shot.motionId,
      motionRecipeId: shot.motionRecipeId,
      notes: shot.notes,
      actorId: shot.refs.characterId,
      setId: shot.lock.setId,
      propIds: shot.lock.props ?? [],
      hasMedia: hasMedia(shot),
      imageStatus: shot.imageApproval.status,
      overCut: shot.durationS > project.format.maxCutS,
    })),
    cuts: cuts.map((cut) => ({ shotId: cut.shotId, inS: cut.inS, durationS: cut.durationS, text: cut.text, overCut: cut.durationS > project.format.maxCutS })),
    animatic: {
      kind: "stills-and-voice" as const,
      voiceReady: project.shots.some((shot) => Boolean(shot.audio)),
      stillReady: project.shots.some((shot) => Boolean(shot.startImage)),
      note: "An animatic uses the stills and the approved voice on the existing timeline. It does not start a motion job.",
    },
    spokenS,
    timelineS,
    maxCutS: project.format.maxCutS,
    targetS: 50,
    cast: project.cast,
    props: project.continuity.props.map((prop) => ({ id: prop.id, name: prop.name })),
    locations: project.locations,
    headline: project.brief.youtubeHeadline,
    storyTitle: project.brief.topic,
  };
}

async function requireBrief(projectId: string): Promise<ShortsBrief> {
  const brief = await refreshShortsBrief(projectId);
  if (!brief || brief.status !== "approved" || brief.publicationBlocked) {
    throw new StudioError("validation", "Approve the YouTube Shorts content brief before writing the story.");
  }
  return brief;
}

export async function writeMockStory(projectId: string) {
  const project = await readProject(projectId);
  if (project.shots.some(hasMedia)) {
    throw new StudioError("validation", "A shot already has generated media. The mock outline will not replace it.");
  }
  const brief = await requireBrief(projectId);
  const draft = mockDraft(brief.creative, brief.revision, project.format.maxCutS);
  const next: Project = {
    ...project,
    script: {
      lines: draft.lines,
      approval: pendingApproval(),
      source: "youtube-shorts",
      parentBriefRevision: draft.parentBriefRevision,
      mock: true,
    },
    beats: draft.beats,
    shots: draft.shots,
    edit: { ...project.edit, cuts: draft.cuts },
    updatedAt: new Date().toISOString(),
  };
  await writeProject(next);
  return readShortsStory(projectId);
}

export async function saveShortsStory(
  projectId: string,
  input: {
    lines: Array<{ id: string; narration: string; authorizationIds?: string[] }>;
    beats: Array<{ id: string; purpose: string; question?: string; reveal?: string; withhold?: string; lineIds: string[] }>;
  },
) {
  const project = await readProject(projectId);
  const brief = await refreshShortsBrief(projectId);
  if (!brief) throw new StudioError("validation", "Write the YouTube Shorts content brief before the story.");
  const refused = brief.facts.refused.map((fact) => fact.text);
  for (const line of input.lines) {
    const hit = refusedIn(line.narration, refused);
    if (hit) throw new StudioError("validation", `A refused claim is in the story: ${hit}`);
  }
  const ids = new Set<string>();
  for (const line of input.lines) {
    if (!line.id.trim() || ids.has(line.id)) throw new StudioError("validation", "Each spoken line needs its own id.");
    ids.add(line.id);
  }
  for (const beat of input.beats) {
    if (beat.lineIds.some((id) => !ids.has(id))) throw new StudioError("validation", `Beat ${beat.id} names a line that is not in the story.`);
  }
  const mock = input.lines.some((line) => line.narration.includes(MOCK_MARK));
  const changed = new Set(input.lines.filter((line) => project.script.lines.find((old) => old.id === line.id)?.narration !== line.narration).map((line) => line.id));
  const shots = project.shots.map((shot) => shot.lineIds.some((id) => changed.has(id))
    ? { ...shot, imageApproval: pendingApproval(), approval: pendingApproval() }
    : shot);
  const next: Project = {
    ...project,
    script: {
      ...project.script,
      lines: input.lines.map((line) => ({
        id: line.id.trim(),
        speaker: null,
        narration: line.narration,
        voiceDirection: "",
        authorizationIds: line.authorizationIds ?? [],
      })),
      approval: pendingApproval(),
      source: "youtube-shorts",
      parentBriefRevision: brief.revision,
      mock,
    },
    beats: input.beats.map((beat) => ({
      id: beat.id,
      purpose: beat.purpose,
      change: "",
      question: beat.question ?? "",
      reveal: beat.reveal ?? "",
      withhold: beat.withhold ?? "",
      lineIds: beat.lineIds,
    })),
    shots,
    history: [...project.history, { at: new Date().toISOString(), event: "shorts_story_saved", detail: "Spoken lines saved. Takes were kept. Shots that used a changed line are pending." }],
    updatedAt: new Date().toISOString(),
  };
  await writeProject(next);
  return readShortsStory(projectId);
}

export async function reviewShortsStory(projectId: string, decision: "approve" | "reject", by: string) {
  const project = await readProject(projectId);
  const brief = await requireBrief(projectId);
  if (project.script.mock || project.script.lines.some((line) => line.narration.includes(MOCK_MARK))) {
    throw new StudioError("validation", "A mock story cannot be approved. Replace the mock lines first.");
  }
  if (!project.script.lines.some((line) => line.narration.trim())) {
    throw new StudioError("validation", "The story has no spoken lines.");
  }
  if (project.script.parentBriefRevision !== brief.revision) {
    throw new StudioError("validation", "The content brief changed. Save the story against this brief before approving it.");
  }
  const reviewed = reviewScript(project, { decision, by }, new Date().toISOString());
  await writeProject({ ...reviewed, script: { ...reviewed.script, source: "youtube-shorts", parentBriefRevision: brief.revision, mock: false } });
  return readShortsStory(projectId);
}

export async function rebuildOutline(projectId: string) {
  const project = await readProject(projectId);
  if (project.script.source !== "youtube-shorts") throw new StudioError("validation", "Write the YouTube Shorts story before the visual outline.");
  const kept = project.shots.filter(hasMedia);
  const outline = buildOutline(project.script.lines, project.beats, project.format.maxCutS);
  const covered = new Set(kept.map((shot) => shot.beat));
  const added = outline.shots.filter((shot) => !covered.has(shot.beat));
  const addedCuts = outline.cuts.filter((cut) => added.some((shot) => shot.id === cut.shotId));
  await writeProject({
    ...project,
    shots: [...kept, ...added],
    edit: { ...project.edit, cuts: [...project.edit.cuts.filter((cut) => kept.some((shot) => shot.id === cut.shotId)), ...addedCuts] },
    updatedAt: new Date().toISOString(),
  });
  return readShortsStory(projectId);
}

export async function assignShot(projectId: string, input: { shotId: string; actorId: string | null; setId: string | null; propIds: string[] }) {
  const project = await readProject(projectId);
  const shot = project.shots.find((item) => item.id === input.shotId);
  if (!shot) throw new StudioError("validation", "That shot is not on this project.");
  if (input.actorId && !project.cast.some((member) => member.actorId === input.actorId)) {
    throw new StudioError("validation", "Choose an actor that is already on this project, or leave the shot without a person.");
  }
  const props = project.continuity.props.map((prop) => prop.id);
  if (input.propIds.some((id) => !props.includes(id))) throw new StudioError("validation", "That prop is not on this project.");
  const shots = project.shots.map((item) => item.id === shot.id
    ? {
      ...item,
      refs: { ...item.refs, characterId: input.actorId },
      lock: { ...item.lock, actor: input.actorId ? true : false, setId: input.setId, props: input.propIds },
      imageApproval: pendingApproval(),
      approval: pendingApproval(),
    }
    : item);
  await writeProject({ ...project, shots, updatedAt: new Date().toISOString() });
  return readShortsStory(projectId);
}

export function shortsStoryChecks(project: Project, brief: ShortsBrief | null) {
  if (project.script.source !== "youtube-shorts") return [];
  if (project.script.mock) return [{ label: "shorts story", ok: false, reason: "the story is still a mock draft" }];
  if (!brief || brief.publicationBlocked) return [{ label: "shorts story", ok: false, reason: brief?.blockReason || "the YouTube Shorts brief is blocked" }];
  if (brief.status !== "approved" || project.script.parentBriefRevision !== brief.revision) {
    return [{ label: "shorts story", ok: false, reason: "the content brief changed since the story was approved" }];
  }
  return scriptChecks(project);
}
