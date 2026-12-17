/**
 * Motion proposal for one Shorts story.
 * Purpose: save a revisioned motion proposal. A final move is refused until a still and a voice duration exist.
 * Inputs: the project and a chat function. Tests pass a fake chat.
 * Outputs: the proposal file beside the brief, or a motion id on shots that have no approved take.
 * Dependencies: this department's instruction and contract.
 * Side effects: motion-plan.v1.json and, on apply, shot.motionId. Does not import or approve a movement file.
 * Consumers: the story route.
 * Must not: call ComfyUI or rewrite the spoken lines.
 * Tests: the cross-department Shorts fixture.
 */
import { createHash, randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { StudioError } from "@/lib/comfy/errors";
import { chatFor, directorLlm, type Chat } from "@/lib/director/llm";
import { pendingApproval } from "@/lib/quality/approval";
import { projectFile, readProject, writeProject } from "@/lib/projects/store";
import { writeJsonAtomic } from "@/lib/storage/atomic";
import { motionProblems, parseMotionProposal, type MotionProposal } from "./contract";
import { loadMotionInstruction } from "./instructions";

function scriptHash(lines: Array<{ id: string; narration: string }>): string {
  return createHash("sha256").update(JSON.stringify(lines.map((line) => [line.id, line.narration]))).digest("hex");
}

async function writeProposalFile(projectId: string, body: unknown) {
  const current = projectFile(projectId, "platforms/youtube-shorts/motion-plan.v1.json");
  const previous = projectFile(projectId, "platforms/youtube-shorts/motion-plan.previous.json");
  try {
    await writeJsonAtomic(previous, JSON.parse(await readFile(current, "utf8")));
  } catch {
    // The first proposal has no previous revision.
  }
  await writeJsonAtomic(current, body);
}

export async function writeMotionPlan(projectId: string, opts: { chat?: Chat } = {}) {
  const project = await readProject(projectId);
  const knowledge = await loadMotionInstruction();
  const llm = opts.chat ? null : directorLlm("shortsMotion");
  if (!opts.chat && !llm) throw new StudioError("validation", "The motion proposal uses Luna. The model is off. No model call was sent.");
  const chat = opts.chat ?? chatFor(llm!, "shortsMotion", { projectId });
  const still = project.shots.some((shot) => Boolean(shot.startImage));
  const voice = project.shots.some((shot) => Boolean(shot.audio));
  const proposal = parseMotionProposal(await chat(knowledge.text, JSON.stringify({ beats: project.beats, still, voice })));
  const problems = motionProblems(proposal, { still, voice });
  if (problems.length) throw new StudioError("validation", `${problems[0]} Nothing was saved.`);
  await writeProposalFile(projectId, {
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

export async function applyMotionPlan(projectId: string, proposal: MotionProposal) {
  const project = await readProject(projectId);
  const shots = project.shots.map((shot) => {
    const move = proposal.moves.find((item) => item.beatId === shot.beat);
    if (!move || (shot.selectedTakeId && shot.approval.status === "approved")) return shot;
    return { ...shot, motionId: move.motionId, motionPrompt: move.note, approval: pendingApproval() };
  });
  await writeProject({ ...project, shots, updatedAt: new Date().toISOString() });
}
