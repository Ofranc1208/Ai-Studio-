/**
 * YouTube Shorts creative proposals.
 * Purpose: turn an owner click into a pending story, visual proposal, or motion proposal.
 * Inputs: an approved content brief and a chat function. Tests pass a fake chat.
 * Outputs: project.script, or a proposal file beside the brief.
 * Dependencies: the Shorts knowledge files, the proposal contracts, and the project store.
 * Side effects: writes the project or one proposal file. Does not call ComfyUI.
 * Consumers: the Shorts story route.
 * Must not: approve a mock, overwrite an approved take, or treat a proposal as the shot record.
 * Tests: foundation.test.ts.
 */
import { createHash, randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { StudioError } from "@/lib/comfy/errors";
import { chatFor, directorLlm, SHORTS_BRIEF_MAX_USD, type Chat } from "@/lib/director/llm";
import { shortsReserveUsd } from "@/lib/platforms/youtube-shorts";
import { pendingApproval } from "@/lib/quality/approval";
import { projectFile, readProject, writeProject } from "@/lib/projects/store";
import { writeJsonAtomic } from "@/lib/storage/atomic";
import { loadShortsKnowledge } from "./protocol";
import { motionProblems, parseMotionProposal, parseSpokenStory, parseVisualProposal, storyProblems, type MotionProposal, type VisualProposal } from "./proposals";
import { refreshShortsBrief } from "./freshness";
import { readShortsStory } from "./story";

function scriptHash(lines: Array<{ id: string; narration: string }>): string {
  return createHash("sha256").update(JSON.stringify(lines.map((line) => [line.id, line.narration]))).digest("hex");
}

async function writeProposalFile(projectId: string, name: "visual-plan" | "motion-plan", body: unknown) {
  const current = projectFile(projectId, `platforms/youtube-shorts/${name}.v1.json`);
  const previous = projectFile(projectId, `platforms/youtube-shorts/${name}.previous.json`);
  try {
    await writeJsonAtomic(previous, JSON.parse(await readFile(current, "utf8")));
  } catch {
    // The first proposal has no previous revision.
  }
  await writeJsonAtomic(current, body);
}

export async function writeSpokenStory(projectId: string, opts: { chat?: Chat; reserveUsd?: number } = {}) {
  if ((opts.reserveUsd ?? 0) > SHORTS_BRIEF_MAX_USD) {
    throw new StudioError("validation", "This spoken story would cost more than $0.10. No model call was sent.");
  }
  const project = await readProject(projectId);
  const brief = await refreshShortsBrief(projectId);
  if (!brief || brief.status !== "approved" || brief.publicationBlocked) {
    throw new StudioError("validation", "Approve the YouTube Shorts content brief before writing the story.");
  }
  const knowledge = await loadShortsKnowledge("story");
  const user = JSON.stringify({ brief: brief.creative, facts: brief.facts });
  if (!opts.chat) {
    const reserve = opts.reserveUsd ?? shortsReserveUsd(knowledge.text, user);
    if (reserve > SHORTS_BRIEF_MAX_USD) {
      throw new StudioError("validation", "This spoken story would cost more than $0.10. No model call was sent.");
    }
  }
  const llm = opts.chat ? null : directorLlm("shortsStory");
  if (!opts.chat && !llm) throw new StudioError("validation", "The spoken story uses Luna. The model is off. No model call was sent.");
  const chat = opts.chat ?? chatFor(llm!, "shortsStory", { projectId });
  const raw = await chat(knowledge.text, user);
  const story = parseSpokenStory(raw);
  const allowed = new Set(brief.facts.allowed.map((fact) => fact.authorizationId));
  const problems = storyProblems(story, allowed);
  if (problems.length) throw new StudioError("validation", `${problems[0]} Nothing was saved.`);
  const changed = new Set(story.lines.filter((line) => project.script.lines.find((old) => old.id === line.id)?.narration !== line.narration).map((line) => line.id));
  const shots = project.shots.map((shot) => shot.lineIds.some((id) => changed.has(id))
    ? { ...shot, imageApproval: pendingApproval(), approval: pendingApproval() }
    : shot);
  await writeProject({
    ...project,
    script: {
      ...project.script,
      lines: story.lines.map((line) => ({ id: line.id, speaker: null, narration: line.narration, voiceDirection: "", authorizationIds: line.authorizationIds })),
      approval: pendingApproval(),
      source: "youtube-shorts",
      parentBriefRevision: brief.revision,
      mock: false,
    },
    beats: story.beats,
    shots,
    history: [...project.history, { at: new Date().toISOString(), event: "shorts_story", detail: "Spoken story saved. Shots that used a changed line are pending. Takes were kept." }],
    updatedAt: new Date().toISOString(),
  });
  return readShortsStory(projectId);
}

export async function writeVisualPlan(projectId: string, opts: { chat?: Chat } = {}) {
  const project = await readProject(projectId);
  if (project.script.source !== "youtube-shorts" || project.script.mock) {
    throw new StudioError("validation", "Approve a real spoken story before the visual proposal.");
  }
  const knowledge = await loadShortsKnowledge("visual");
  const llm = opts.chat ? null : directorLlm("shortsVisual");
  if (!opts.chat && !llm) throw new StudioError("validation", "The visual proposal uses Luna. The model is off. No model call was sent.");
  const chat = opts.chat ?? chatFor(llm!, "shortsVisual", { projectId });
  const proposal = parseVisualProposal(await chat(knowledge.text, JSON.stringify({ lines: project.script.lines, beats: project.beats })));
  await writeProposalFile(projectId, "visual-plan", {
    schema: "studio.youtubeShortsVisual.v1",
    status: "pending_review",
    revision: randomUUID(),
    parentScriptSha256: scriptHash(project.script.lines),
    proposal,
    updatedAt: new Date().toISOString(),
  });
  return proposal;
}

export async function writeMotionPlan(projectId: string, opts: { chat?: Chat } = {}) {
  const project = await readProject(projectId);
  const knowledge = await loadShortsKnowledge("motion");
  const llm = opts.chat ? null : directorLlm("shortsMotion");
  if (!opts.chat && !llm) throw new StudioError("validation", "The motion proposal uses Luna. The model is off. No model call was sent.");
  const chat = opts.chat ?? chatFor(llm!, "shortsMotion", { projectId });
  const still = project.shots.some((shot) => Boolean(shot.startImage));
  const voice = project.shots.some((shot) => Boolean(shot.audio));
  const proposal = parseMotionProposal(await chat(knowledge.text, JSON.stringify({ beats: project.beats, still, voice })));
  const problems = motionProblems(proposal, { still, voice });
  if (problems.length) throw new StudioError("validation", `${problems[0]} Nothing was saved.`);
  await writeProposalFile(projectId, "motion-plan", {
    schema: "studio.youtubeShortsMotion.v1",
    status: "pending_review",
    revision: randomUUID(),
    preliminary: !(still && voice),
    parentScriptSha256: scriptHash(project.script.lines),
    proposal,
    updatedAt: new Date().toISOString(),
  });
  return proposal;
}

export async function applyVisualPlan(projectId: string, proposal: VisualProposal) {
  const project = await readProject(projectId);
  const shots = project.shots.map((shot) => {
    const picture = proposal.pictures.find((item) => item.beatId === shot.beat);
    if (!picture) return shot;
    if (shot.selectedTakeId && shot.approval.status === "approved") return shot;
    return { ...shot, notes: picture.intent, imageApproval: pendingApproval(), approval: pendingApproval() };
  });
  await writeProject({ ...project, shots, updatedAt: new Date().toISOString() });
  return readShortsStory(projectId);
}

export async function applyMotionPlan(projectId: string, proposal: MotionProposal) {
  const project = await readProject(projectId);
  const shots = project.shots.map((shot) => {
    const move = proposal.moves.find((item) => item.beatId === shot.beat);
    if (!move || (shot.selectedTakeId && shot.approval.status === "approved")) return shot;
    return { ...shot, motionId: move.motionId, motionPrompt: move.note, approval: pendingApproval() };
  });
  await writeProject({ ...project, shots, updatedAt: new Date().toISOString() });
  return readShortsStory(projectId);
}
