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
import { briefSynthesisEffortOverride, chatFor, directorLlm, type Chat } from "@/lib/director/llm";
import { readProject } from "../store";
import { appendCreativeTrace, promptTrace } from "../start/trace";
import { settleSlice } from "./budget";
import { researchDisclaimer, researchMessages } from "./brief";
import { applyEvidence, coerceCreativeReply, CreativeSchema, type MasterBrief, type ResearchSource } from "./contract";
import { researchInputs, type ResearchContext } from "./context";
import { alignClaimIds, incompleteBrief, saveBrief, saveIncomplete, stageClaims } from "./persist";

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
  const trace = promptTrace("briefSynth", messages.system, messages.user, llm?.model ?? null);
  if (effortOverride) trace.effort = effortOverride;
  await appendCreativeTrace({
    kind: "brief",
    projectId: ctx.projectId,
    brandId: ctx.project.brandId ?? null,
    ...trace,
  }).catch(() => undefined);
  const ask = chat === null ? null : chat ?? (llm ? chatFor(llm, "briefSynth", { projectId: ctx.projectId }, undefined, effortOverride ? { effort: effortOverride } : undefined) : null);
  const savedBits = { restrictions: ctx.safeguards, protocolSha256: messages.protocolSha256 };
  const off = sources.length
    ? "The brief model is off. Pages were saved and nothing was synthesized."
    : "The brief model is off, so no brief was written.";
  if (!ask) return saveIncomplete(ctx.projectId, incompleteBrief(ctx.project, off, queries, sources, savedBits));
  let creative;
  try {
    const parse = (reply: string) => CreativeSchema.parse(coerceCreativeReply(JSON.parse(reply)));
    creative = reservation
      ? await settleSlice(ctx.projectId, reservation.release, reservation.briefUsd, async () => parse(await ask(messages.system, messages.user)))
      : parse(await ask(messages.system, messages.user));
  } catch (error) {
    return saveIncomplete(ctx.projectId, incompleteBrief(ctx.project, ownerReplyFailure(error), queries, sources, savedBits));
  }
  const checked = applyEvidence(creative, sources);
  const recommended = ctx.project.topicDecision?.solRecommendedId;
  const recommendedText = recommended ? ctx.project.topicDecision?.lunaTopics[Number(recommended) - 1] : undefined;
  const brief: MasterBrief = {
    ...incompleteBrief(ctx.project, note, queries, sources, savedBits),
    status: "pending_review",
    selectedDiffersFromRecommendation: Boolean(recommendedText && recommendedText !== ctx.project.brief.topic),
    ...checked,
    disclaimer: researchDisclaimer(),
    claims: checked.claims.map((c, i) => ({ ...c, id: `C${i + 1}` })),
  };
  const project = await readProject(ctx.projectId);
  const aligned = alignClaimIds(project.brief.claims.filter((claim) => claim.provenance === "owner"), brief);
  const saved = await saveBrief(ctx.projectId, aligned);
  if (saved.status === "pending_review") await stageClaims(ctx.projectId, saved, ctx.now);
  return saved;
}
