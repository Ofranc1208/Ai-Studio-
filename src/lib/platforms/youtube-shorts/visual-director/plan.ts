/**
 * Visual proposal for one Shorts story.
 * Purpose: save a revisioned visual proposal and copy an accepted picture onto shots that have no approved take.
 * Inputs: an approved spoken story and a chat function. Tests pass a fake chat.
 * Outputs: the proposal file beside the brief, or updated shot notes.
 * Dependencies: this department's instruction and contract.
 * Side effects: visual-plan.v1.json and, on apply, shot notes. Does not rewrite narration.
 * Consumers: the story route.
 * Must not: call the motion department or start a GPU job.
 * Tests: the cross-department Shorts fixture.
 */
import { createHash, randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { StudioError } from "@/lib/comfy/errors";
import { chatFor, directorLlm, type Chat } from "@/lib/director/llm";
import { pendingApproval } from "@/lib/quality/approval";
import { projectFile, readProject, writeProject } from "@/lib/projects/store";
import { writeJsonAtomic } from "@/lib/storage/atomic";
import { parseVisualProposal, type VisualProposal } from "./contract";
import { loadVisualInstruction } from "./instructions";

function scriptHash(lines: Array<{ id: string; narration: string }>): string {
  return createHash("sha256").update(JSON.stringify(lines.map((line) => [line.id, line.narration]))).digest("hex");
}

async function writeProposalFile(projectId: string, body: unknown) {
  const current = projectFile(projectId, "platforms/youtube-shorts/visual-plan.v1.json");
  const previous = projectFile(projectId, "platforms/youtube-shorts/visual-plan.previous.json");
  try {
    await writeJsonAtomic(previous, JSON.parse(await readFile(current, "utf8")));
  } catch {
    // The first proposal has no previous revision.
  }
  await writeJsonAtomic(current, body);
}

export async function writeVisualPlan(projectId: string, opts: { chat?: Chat } = {}) {
  const project = await readProject(projectId);
  if (project.script.source !== "youtube-shorts" || project.script.mock) {
    throw new StudioError("validation", "Approve a real spoken story before the visual proposal.");
  }
  const knowledge = await loadVisualInstruction();
  const llm = opts.chat ? null : directorLlm("shortsVisual");
  if (!opts.chat && !llm) throw new StudioError("validation", "The visual proposal uses Luna. The model is off. No model call was sent.");
  const chat = opts.chat ?? chatFor(llm!, "shortsVisual", { projectId });
  const proposal = parseVisualProposal(await chat(knowledge.text, JSON.stringify({ lines: project.script.lines, beats: project.beats })));
  await writeProposalFile(projectId, {
    schema: "studio.youtubeShortsVisual.v1",
    status: "pending_review",
    revision: randomUUID(),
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
}
