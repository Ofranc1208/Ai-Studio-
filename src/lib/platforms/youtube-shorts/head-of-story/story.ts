/**
 * YouTube Shorts spoken story.
 * Purpose: save, review, and read the spoken lines and beats.
 * The words live only on project.script.lines. A mock draft is labeled and cannot be approved.
 * This file does not call a model, does not build shots, and does not start a GPU job.
 */
import { StudioError } from "@/lib/comfy/errors";
import { pendingApproval, effectiveApproval } from "@/lib/quality/approval";
import { reviewScript, scriptChecks, scriptPins } from "@/lib/projects/script-review";
import type { Project, Shot } from "@/lib/projects/schema";
import { effectiveCuts } from "@/lib/projects/shots";
import { readProject, writeProject } from "@/lib/projects/store";
import type { ShortsBrief } from "./contract";
import { refreshShortsBrief } from "./freshness";
import { spokenSeconds } from "../timing";

export const MOCK_MARK = "[Mock]";

function hasMedia(shot: Shot): boolean {
  return shot.candidates.length > 0 || shot.takes.length > 0 || Boolean(shot.selectedTakeId);
}

export function mockDraft(creative: { opening: string; progression: string; takeaway: string }, briefRevision: string) {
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
  return { lines, beats, mock: true as const, parentBriefRevision: briefRevision };
}

function refusedIn(narration: string, refused: string[]): string | null {
  const hay = narration.toLowerCase();
  return refused.find((text) => text.trim() && hay.includes(text.trim().toLowerCase())) ?? null;
}

export async function readShortsStory(projectId: string) {
  const [project, brief] = await Promise.all([readProject(projectId), refreshShortsBrief(projectId)]);
  return storyView(project, brief);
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
  const draft = mockDraft(brief.creative, brief.revision);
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

export function shortsStoryChecks(project: Project, brief: ShortsBrief | null) {
  if (project.script.source !== "youtube-shorts") return [];
  if (project.script.mock) return [{ label: "shorts story", ok: false, reason: "the story is still a mock draft" }];
  if (!brief || brief.publicationBlocked) return [{ label: "shorts story", ok: false, reason: brief?.blockReason || "the YouTube Shorts brief is blocked" }];
  if (brief.status !== "approved" || project.script.parentBriefRevision !== brief.revision) {
    return [{ label: "shorts story", ok: false, reason: "the content brief changed since the story was approved" }];
  }
  return scriptChecks(project);
}
