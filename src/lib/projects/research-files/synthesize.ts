/**
 * The one Master Brief synthesis call.
 * Purpose: turn the snapshot and the retrieved sources into one brief.
 * Inputs: the snapshot, two queries, sources, and a chat function. Tests pass the chat. Production builds it here.
 * Outputs: a pending brief, or an incomplete one when the model is off or the reply cannot be used.
 * Dependencies: protocol messages, the evidence check, the ledger price, and the brief file.
 * Side effects: one model call when a chat function is available, a creative trace, and the brief file.
 * Consumers: research.ts.
 * Must not: ask for search questions, load another protocol, or replace a completed brief when this call fails.
 * Tests: research.test.ts.
 */
import { ZodError } from "zod";
import { openAiStructured } from "@/lib/cost/providers";
import { briefSynthesisEffortOverride, chatFor, directorLlm, JOB_LIMITS, type Chat } from "@/lib/director/llm";
import { readProject } from "../store";
import { appendCreativeTrace, promptTrace } from "../start/trace";
import { settleSlice } from "./budget";
import { researchDisclaimer, researchMessages } from "./brief";
import { normalizeConflictLinks } from "./conflicts";
import { applyEvidence, coerceCreativeReply, creativeResponseSchema, CreativeSchema, type CreativeDraft, type MasterBrief, type ResearchSource } from "./contract";
import { researchInputs, type ResearchContext } from "./context";
import { noteBriefGeneration } from "./generation";
import { consolidateClaims } from "./consolidate";
import { alignClaimIds, incompleteBrief, readBrief, saveBrief, saveIncomplete, stageClaims } from "./persist";

function validationChanges(creative: CreativeDraft, checked: ReturnType<typeof applyEvidence>): Array<Record<string, string>> {
  const changes: Array<Record<string, string>> = [];
  creative.discoveries.forEach((item, index) => {
    const next = checked.discoveries[index];
    if (next && next.type !== item.type) changes.push({ section: "discoveries", id: item.text.slice(0, 80), from: item.type, to: next.type });
  });
  creative.claims.forEach((item, index) => {
    const next = checked.claims[index];
    if (next && next.support !== item.support) changes.push({ section: "claims", id: item.id, from: item.support, to: next.support });
  });
  return changes;
}

function assignClaimIds(claims: Array<CreativeDraft["claims"][number] & { quoteMatched: boolean }>): MasterBrief["claims"] {
  const fromModel = new Map(claims.map((claim, index) => [claim.id, `C${index + 1}`]));
  const numbered = claims.map((claim, index) => ({
    ...claim,
    id: `C${index + 1}`,
    conflictsWith: (claim.conflictsWith ?? []).map((id) => fromModel.get(id) ?? id),
  }));
  return normalizeConflictLinks(numbered);
}

const SECTION_TOO_LONG = "The brief could not be stored because a section was longer than the studio allows, and the saved brief was kept.";
const REPLY_UNUSABLE = "The brief reply could not be stored, and the saved brief was kept.";

/** A raw schema or JSON error stays off the owner screen. The saved brief is not replaced from here. */
function ownerReplyFailure(error: unknown): string {
  if (error instanceof ZodError) {
    return error.issues.some((issue) => issue.code === "too_big" || issue.code === "too_small") ? SECTION_TOO_LONG : REPLY_UNUSABLE;
  }
  return REPLY_UNUSABLE;
}

export async function synthesizeBrief(
  ctx: ResearchContext,
  queries: [string, string],
  sources: ResearchSource[],
  note: string,
  chat: Chat | null | undefined,
  reservation?: { release: (part?: number) => void; briefUsd: number },
): Promise<MasterBrief> {
  const fields = researchInputs(ctx);
  const messages = researchMessages({ protocol: ctx.protocol, sources, ...fields });
  const llm = directorLlm("briefSynth");
  const effortOverride = briefSynthesisEffortOverride();
  const effort = effortOverride ?? JOB_LIMITS.briefSynth.effort;
  const trace = promptTrace("briefSynth", messages.system, messages.user, llm?.model ?? null);
  trace.effort = effort;
  trace.effortEchoedByProvider = false;
  await appendCreativeTrace({
    kind: "brief",
    projectId: ctx.projectId,
    brandId: ctx.project.brandId ?? null,
    ...trace,
  }).catch(() => undefined);
  const structured = chat === undefined && llm?.provider === "openai";
  const ask = chat === null ? null : chat ?? (structured ? null : llm ? chatFor(llm, "briefSynth", { projectId: ctx.projectId }, undefined, effortOverride ? { effort: effortOverride } : undefined) : null);
  const savedBits = { restrictions: ctx.safeguards, protocolSha256: messages.protocolSha256 };
  const off = sources.length
    ? "The brief model is off. Pages were saved and nothing was synthesized."
    : "The brief model is off, so no brief was written.";
  if (!ask && !structured) return saveIncomplete(ctx.projectId, incompleteBrief(ctx.project, off, queries, sources, savedBits));
  const started = Date.now();
  let creative: CreativeDraft;
  try {
    const parse = (reply: string) => CreativeSchema.parse(coerceCreativeReply(JSON.parse(reply)));
    const load = async () => {
      if (structured && llm) {
        const { json } = await openAiStructured({
          scope: { projectId: ctx.projectId },
          task: "briefSynth",
          model: llm.model,
          instructions: messages.system,
          text: messages.user,
          maxOutputTokens: JOB_LIMITS.briefSynth.maxOutputTokens,
          effort,
          schema: creativeResponseSchema(),
          name: "master_content_brief",
        });
        return CreativeSchema.parse(coerceCreativeReply(json));
      }
      return parse(await ask!(messages.system, messages.user));
    };
    creative = reservation
      ? await settleSlice(ctx.projectId, reservation.release, reservation.briefUsd, load)
      : await load();
  } catch (error) {
    return saveIncomplete(ctx.projectId, incompleteBrief(ctx.project, ownerReplyFailure(error), queries, sources, savedBits));
  }
  const evidence = applyEvidence(creative, sources);
  const consolidated = consolidateClaims(evidence.claims);
  const checked = { ...evidence, claims: consolidated.claims };
  await noteBriefGeneration(ctx.projectId, "synthesis", {
    model: llm?.model ?? null,
    effort,
    structured,
    protocolSha256: messages.protocolSha256,
    editorialReview: "not enabled",
    durationMs: Date.now() - started,
    validation: validationChanges(creative, evidence),
    mergedClaims: consolidated.merges,
    initial: creative,
  });
  const recommended = ctx.project.topicDecision?.solRecommendedId;
  const recommendedText = recommended ? ctx.project.topicDecision?.lunaTopics[Number(recommended) - 1] : undefined;
  const brief: MasterBrief = {
    ...incompleteBrief(ctx.project, note, queries, sources, savedBits),
    status: "pending_review",
    selectedDiffersFromRecommendation: Boolean(recommendedText && recommendedText !== ctx.project.brief.topic),
    ...checked,
    disclaimer: researchDisclaimer(),
    claims: assignClaimIds(checked.claims),
  };
  const project = await readProject(ctx.projectId);
  const previous = await readBrief(ctx.projectId);
  const aligned = alignClaimIds(project.brief.claims.filter((claim) => claim.provenance === "owner"), brief, previous.current?.claims ?? []);
  const saved = await saveBrief(ctx.projectId, aligned);
  if (saved.status === "pending_review") await stageClaims(ctx.projectId, saved, ctx.now);
  await noteBriefGeneration(ctx.projectId, "persistence", {
    status: saved.status,
    claimIds: saved.claims.map((claim) => claim.id),
    sourceIds: saved.sources.map((source) => source.id),
  });
  return saved;
}
