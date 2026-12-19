/**
 * Visual proposal for one Shorts story.
 * Purpose: save a revisioned visual proposal and copy an accepted picture onto the shots it names.
 * Inputs: an approved spoken story, an existing outline, and a chat function. Tests pass a fake chat.
 * Outputs: the proposal file beside the brief, or updated shot notes.
 * Dependencies: this department's instruction, context, and contract.
 * Side effects: visual-plan.v1.json and, on apply, shot notes. Does not rewrite narration or add shots.
 * Consumers: the story route and the screen.
 * Must not: call the motion department, start a GPU job, or apply a proposal after the brief, title, story, or timeline changes.
 * Tests: the cross-department Shorts fixture.
 */
import { createHash, randomUUID } from "node:crypto";
import { copyFile, readFile } from "node:fs/promises";
import { z } from "zod";
import { StudioError } from "@/lib/comfy/errors";
import { openAiStructured } from "@/lib/cost/providers";
import { assertUnderCeiling, textReserveUsd } from "@/lib/cost/reserve";
import { directorLlm, JOB_LIMITS, SHORTS_BRIEF_MAX_USD, SHORTS_BRIEF_MODEL, type Chat } from "@/lib/director/llm";
import { decide, effectiveApproval, pendingApproval } from "@/lib/quality/approval";
import type { Project } from "@/lib/projects/schema";
import { projectFile, readProject, writeProject } from "@/lib/projects/store";
import { writeJsonAtomic } from "@/lib/storage/atomic";
import { shortsBriefResponseSchema } from "../head-of-story/contract";
import { readShortsBrief } from "../head-of-story/store";
import { parseVisualProposal, pictureNote, visualProblems, VisualProposalSchema, type VisualProposal } from "./contract";
import { visualContext } from "./context";

export const VISUAL_REPRESENTATION = "One picture is one still, even when shotIds lists several cuts.";
export const VISUAL_REVISION_PIN = "visual.revision";

const VisualRecordSchema = z.object({
  schema: z.literal("studio.youtubeShortsVisual.v1"),
  status: z.literal("pending_review"),
  revision: z.string().min(1),
  parentBriefRevision: z.string().min(1),
  selectedHeadline: z.string().min(1),
  parentScriptSha256: z.string().min(1),
  parentTimelineSha256: z.string().min(1),
  instructionSha256: z.string().min(1),
  representation: z.string().min(1),
  proposal: VisualProposalSchema,
  updatedAt: z.string().min(1),
});

export type VisualRecord = z.infer<typeof VisualRecordSchema>;

function sha256(value: unknown): string {
  return createHash("sha256").update(JSON.stringify(value)).digest("hex");
}

export function scriptFingerprint(lines: Array<{ id: string; narration: string }>): string {
  return sha256(lines.map((line) => [line.id, line.narration]));
}

export function timelineFingerprint(shots: Array<{ id: string; beat: string; durationS: number }>): string {
  return sha256(shots.map((shot) => [shot.id, shot.beat, shot.durationS]));
}

export function visualStaleReason(
  record: VisualRecord,
  project: Project,
  brief: { status: string; revision: string; selectedHeadline: string } | null,
): string | null {
  if (!brief || brief.status !== "approved") return "The content brief is no longer approved.";
  if (record.parentBriefRevision !== brief.revision) return "The content brief changed after this visual proposal.";
  if (record.selectedHeadline !== brief.selectedHeadline) return "The selected title changed after this visual proposal.";
  if (record.parentScriptSha256 !== scriptFingerprint(project.script.lines)) return "The spoken story changed after this visual proposal.";
  if (record.parentTimelineSha256 !== timelineFingerprint(project.shots)) return "The timeline changed after this visual proposal.";
  return null;
}

/** The creative handoff is current only while the pin matches this proposal and the shot notes still match its pictures. */
export function visualDirectionCurrent(project: Project, record: VisualRecord | null): boolean {
  if (!record) return false;
  const effective = effectiveApproval(project.visualDirection.approval, { [VISUAL_REVISION_PIN]: record.revision });
  if (effective.status !== "approved") return false;
  if (visualProblems(record.proposal, project.shots).length > 0) return false;
  return record.proposal.pictures.every((picture) => picture.shotIds.every((id) => project.shots.find((shot) => shot.id === id)?.notes === pictureNote(picture)));
}

export async function readVisualRecord(projectId: string): Promise<VisualRecord | null> {
  try {
    const raw = JSON.parse(await readFile(projectFile(projectId, "platforms/youtube-shorts/visual-plan.v1.json"), "utf8")) as unknown;
    const parsed = VisualRecordSchema.safeParse(raw);
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

async function keepExact(projectId: string, relative: string, stamp: string, suffix: string) {
  const source = projectFile(projectId, relative);
  try {
    await readFile(source);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return;
    throw error;
  }
  await copyFile(source, projectFile(projectId, `platforms/youtube-shorts/visual-plan.rev.${stamp}${suffix}.json`));
}

async function writeProposalFile(projectId: string, body: VisualRecord) {
  const current = "platforms/youtube-shorts/visual-plan.v1.json";
  const previous = "platforms/youtube-shorts/visual-plan.previous.json";
  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  await keepExact(projectId, previous, stamp, ".previous");
  await keepExact(projectId, current, stamp, "");
  try {
    await copyFile(projectFile(projectId, current), projectFile(projectId, previous));
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
  }
  await writeJsonAtomic(projectFile(projectId, current), body);
}

function refuse(problems: string[]) {
  throw new StudioError("validation", `Nothing was saved. ${problems.join(" ")}`);
}

export async function writeVisualPlan(projectId: string, opts: { chat?: Chat } = {}) {
  const project = await readProject(projectId);
  if (project.script.source !== "youtube-shorts" || project.script.mock) {
    throw new StudioError("validation", "Approve a real spoken story before the visual proposal.");
  }
  if (project.shots.length === 0) throw new StudioError("validation", "Rebuild the outline before the visual proposal.");
  const context = await visualContext(projectId);
  if (!context) throw new StudioError("validation", "Approve the content brief before the visual proposal.");
  const llm = opts.chat ? null : directorLlm("shortsVisual");
  if (!opts.chat && !llm) throw new StudioError("validation", "The visual proposal uses Astra. The model is off. No model call was sent.");
  let raw = "";
  if (opts.chat) {
    raw = await opts.chat(context.system, context.user);
  } else {
    const schema = shortsBriefResponseSchema(VisualProposalSchema);
    const reserve = textReserveUsd("openai", SHORTS_BRIEF_MODEL, context.system, `${context.user}\n${JSON.stringify(schema)}`, JOB_LIMITS.shortsVisual.maxOutputTokens);
    assertUnderCeiling(reserve, SHORTS_BRIEF_MAX_USD, "YouTube Shorts visual direction");
    const { json } = await openAiStructured({
      scope: { projectId },
      task: "shortsVisual",
      model: SHORTS_BRIEF_MODEL,
      instructions: context.system,
      text: context.user,
      maxOutputTokens: JOB_LIMITS.shortsVisual.maxOutputTokens,
      effort: JOB_LIMITS.shortsVisual.effort,
      serviceTier: "default",
      schema,
      name: "youtube_shorts_visual_direction",
    });
    raw = JSON.stringify(json);
  }
  const proposal = parseVisualProposal(raw);
  const problems = visualProblems(proposal, project.shots);
  if (problems.length) refuse(problems);
  const record: VisualRecord = {
    schema: "studio.youtubeShortsVisual.v1",
    status: "pending_review",
    revision: randomUUID(),
    parentBriefRevision: context.briefRevision,
    selectedHeadline: context.selectedHeadline,
    parentScriptSha256: scriptFingerprint(project.script.lines),
    parentTimelineSha256: timelineFingerprint(project.shots),
    instructionSha256: context.instructionSha256,
    representation: VISUAL_REPRESENTATION,
    proposal,
    updatedAt: new Date().toISOString(),
  };
  await writeProposalFile(projectId, record);
  return proposal;
}

/**
 * Approve and apply, or reject, one saved visual proposal.
 * Approval and the shot-note copy are one project save. A proposal that changes before that save is not written.
 * The approval is the creative direction only. Shot and image approval stay pending.
 */
export async function applyVisualPlan(
  projectId: string,
  proposal: VisualProposal,
  review: { decision: "approve" | "reject"; by: string } = { decision: "approve", by: "Owner" },
  opts: { beforeWrite?: () => Promise<void> } = {},
) {
  if (!review.by.trim()) throw new StudioError("validation", "Reviewer name is required. Nothing was saved.");
  const project = await readProject(projectId);
  const [record, brief] = await Promise.all([readVisualRecord(projectId), readShortsBrief(projectId)]);
  if (!record) throw new StudioError("validation", "There is no visual proposal to apply. Nothing was saved.");
  const stale = visualStaleReason(record, project, brief);
  if (stale) throw new StudioError("validation", `${stale} Nothing was saved.`);
  if (JSON.stringify(record.proposal) !== JSON.stringify(proposal)) {
    throw new StudioError("validation", "This is not the saved visual proposal. Nothing was saved.");
  }
  const problems = visualProblems(proposal, project.shots);
  if (problems.length) refuse(problems);
  if (opts.beforeWrite) await opts.beforeWrite();
  const [freshProject, freshRecord, freshBrief] = await Promise.all([
    readProject(projectId),
    readVisualRecord(projectId),
    readShortsBrief(projectId),
  ]);
  if (!freshRecord || freshRecord.revision !== record.revision || JSON.stringify(freshRecord.proposal) !== JSON.stringify(record.proposal)) {
    throw new StudioError("validation", "The visual proposal changed during review. Nothing was saved.");
  }
  const freshStale = visualStaleReason(freshRecord, freshProject, freshBrief);
  if (freshStale) throw new StudioError("validation", `${freshStale} Nothing was saved.`);
  const freshProblems = visualProblems(freshRecord.proposal, freshProject.shots);
  if (freshProblems.length) refuse(freshProblems);
  const at = new Date().toISOString();
  const approval = decide({
    decision: review.decision,
    by: review.by,
    pins: { [VISUAL_REVISION_PIN]: freshRecord.revision },
    at,
  });
  const shots = review.decision === "approve"
    ? freshProject.shots.map((shot) => {
      const picture = freshRecord.proposal.pictures.find((item) => item.shotIds.includes(shot.id));
      if (!picture) return shot;
      if (shot.selectedTakeId && shot.approval.status === "approved") return shot;
      return { ...shot, notes: pictureNote(picture), imageApproval: pendingApproval(), approval: pendingApproval() };
    })
    : freshProject.shots;
  await writeProject({
    ...freshProject,
    shots,
    visualDirection: { approval },
    history: [...freshProject.history, { at, event: "visual_direction", detail: `${approval.status} ${freshRecord.revision}` }],
    updatedAt: at,
  });
}
