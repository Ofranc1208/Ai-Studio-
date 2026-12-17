/**
 * YouTube Shorts Content Brief.
 * Purpose: one owner-triggered Luna reading of the approved Master Brief, then the owner's edit and decision.
 * Sequence: lock, build the handoff prompt, stop if the reserve would pass $0.10, one chat, validate, save.
 * Inputs: a project id. Tests may pass a chat stand-in and a reserve.
 * Outputs: the saved brief. A failed call does not replace a brief that is already stored.
 * Dependencies: the Shorts files. Writing rules are platforms/youtube-shorts/knowledge/content-brief.md. The only creative input is the approved Master Brief.
 * Side effects: the platform brief files, one ledger row when the live model runs, and the generation lock.
 * Consumers: the YouTube Shorts routes.
 * Must not: call Sol, Gemini, a web search, or a second model pass, approve the brief, or start a GPU job.
 * Tests: youtube-shorts.test.ts.
 */
import { randomUUID } from "node:crypto";
import { StudioError } from "@/lib/comfy/errors";
import { estimateTokens, priceOf, worstCase } from "@/lib/cost/pricing";
import { chatFor, directorLlm, JOB_LIMITS, SHORTS_BRIEF_MAX_USD, SHORTS_BRIEF_MODEL, type Chat } from "@/lib/director/llm";
import { AUTOMATED_REVIEWER } from "@/lib/quality/approval";
import { creativeProblems, factSnap, parseCreative, type ShortsCreative } from "./youtube-shorts-files/contract";
import { shortsContext } from "./youtube-shorts-files/context";
import { refreshShortsBrief } from "./youtube-shorts-files/freshness";
import {
  acquireShortsLock,
  readPreviousShortsBrief,
  shortsFileHash,
  shortsLockHeld,
  writeShortsBrief,
  replaceShortsBrief,
} from "./youtube-shorts-files/store";

export type { ShortsBrief, ShortsCreative } from "./youtube-shorts-files/contract";

function factsOf(handoff: NonNullable<Awaited<ReturnType<typeof shortsContext>>>["handoff"]) {
  const pick = (standing: "allowed" | "refused" | "undecided") => handoff.claims.filter((claim) => claim.standing === standing).map(factSnap);
  return { allowed: pick("allowed"), undecided: pick("undecided"), refused: pick("refused") };
}

export function shortsReserveUsd(system: string, user: string): number {
  const price = priceOf("openai", SHORTS_BRIEF_MODEL);
  if (!price) throw new StudioError("validation", "Luna has no price. No model call was sent.");
  return worstCase(price, estimateTokens(system) + estimateTokens(user), JOB_LIMITS.shortsBrief.maxOutputTokens);
}

export async function estimateShortsBrief(projectId: string): Promise<{ usd: number; ceilingUsd: number } | null> {
  const pack = await shortsContext(projectId);
  if (!pack) return null;
  return { usd: shortsReserveUsd(pack.system, pack.user), ceilingUsd: SHORTS_BRIEF_MAX_USD };
}

export function shortsSummary(status: string | undefined, blocked: boolean): string {
  if (blocked) return "Blocked";
  if (status === "pending_review") return "Pending review";
  if (status === "approved") return "Approved";
  if (status === "rejected") return "Rejected";
  if (status === "stale") return "Stale";
  return "Not started";
}

export async function readShortsWorkspace(projectId: string) {
  const brief = await refreshShortsBrief(projectId);
  const [previous, estimate] = await Promise.all([
    readPreviousShortsBrief(projectId),
    estimateShortsBrief(projectId),
  ]);
  return {
    brief,
    previous,
    estimate,
    summary: shortsSummary(brief?.status, Boolean(brief?.publicationBlocked)),
  };
}

export async function generateShortsBrief(
  projectId: string,
  opts: { chat?: Chat; now?: string; reserveUsd?: number } = {},
) {
  const release = await acquireShortsLock(projectId);
  try {
    const pack = await shortsContext(projectId);
    if (!pack) throw new StudioError("validation", "Approve the Master Content Brief before writing a YouTube Shorts brief.");
    const reserve = opts.reserveUsd ?? shortsReserveUsd(pack.system, pack.user);
    if (reserve > SHORTS_BRIEF_MAX_USD) {
      throw new StudioError("validation", `This YouTube Shorts brief would cost about $${reserve.toFixed(4)}, above the $0.10 ceiling. No model call was sent.`);
    }
    const before = await shortsFileHash(projectId);
    const llm = opts.chat ? null : directorLlm("shortsBrief");
    if (!opts.chat && !llm) throw new StudioError("validation", "The YouTube Shorts brief uses Luna. The model is off. No model call was sent.");
    const chat = opts.chat ?? chatFor(llm!, "shortsBrief", { projectId });
    let raw = "";
    try {
      raw = await chat(pack.system, pack.user);
    } catch (error) {
      const message = error instanceof Error ? error.message : "The model call failed.";
      throw new StudioError("validation", `${message} Nothing was saved.`);
    }
    let creative: ShortsCreative;
    try {
      creative = parseCreative(raw);
    } catch {
      throw new StudioError("validation", "The YouTube Shorts brief did not match its contract. Nothing was saved.");
    }
    const problems = creativeProblems(creative, pack.handoff);
    if (problems.length) throw new StudioError("validation", `${problems[0]} Nothing was saved.`);
    if (await shortsFileHash(projectId) !== before) {
      throw new StudioError("validation", "A newer YouTube Shorts brief was saved while this one was being written. Nothing was replaced.", 409);
    }
    const now = opts.now ?? new Date().toISOString();
    return writeShortsBrief(projectId, {
      schema: "studio.youtubeShortsBrief.v1",
      status: "pending_review",
      publicationBlocked: false,
      blockReason: "",
      revision: randomUUID(),
      generationId: randomUUID(),
      methodologySha256: pack.methodologySha256,
      parentSha256: pack.parentSha256,
      authorizationSha256: pack.authorizationSha256,
      creative,
      facts: factsOf(pack.handoff),
      approval: null,
      updatedAt: now,
    });
  } finally {
    await release();
  }
}

async function requireEditable(projectId: string, revision: string) {
  if (await shortsLockHeld(projectId)) {
    throw new StudioError("validation", "A YouTube Shorts brief is already being generated for this project.", 409);
  }
  const current = await refreshShortsBrief(projectId);
  if (!current) throw new StudioError("validation", "There is no YouTube Shorts brief to review.");
  if (current.revision !== revision) {
    throw new StudioError("validation", "This brief changed. Reload it before reviewing. Nothing was saved.", 409);
  }
  return current;
}

export async function editShortsBrief(projectId: string, input: { revision: string; creative: ShortsCreative }, at = new Date().toISOString()) {
  const current = await requireEditable(projectId, input.revision);
  const pack = await shortsContext(projectId);
  if (!pack) throw new StudioError("validation", "Approve the Master Content Brief before editing a YouTube Shorts brief.");
  const problems = creativeProblems(input.creative, pack.handoff);
  if (problems.length) throw new StudioError("validation", `${problems[0]} Nothing was saved.`);
  return writeShortsBrief(projectId, {
    ...current,
    status: "pending_review",
    publicationBlocked: false,
    blockReason: "",
    revision: randomUUID(),
    parentSha256: pack.parentSha256,
    authorizationSha256: pack.authorizationSha256,
    methodologySha256: pack.methodologySha256,
    creative: input.creative,
    facts: factsOf(pack.handoff),
    approval: null,
    updatedAt: at,
  });
}

export async function reviewShortsBrief(
  projectId: string,
  input: { decision: "approve" | "reject"; by: string; revision: string; notes?: string },
  at = new Date().toISOString(),
) {
  const by = input.by.trim();
  if (!by || by === AUTOMATED_REVIEWER) throw new StudioError("validation", "A person has to review the YouTube Shorts brief. The studio never approves one.");
  const current = await requireEditable(projectId, input.revision);
  if (input.decision === "reject") {
    return replaceShortsBrief(projectId, {
      ...current,
      status: "rejected",
      approval: { status: "rejected", by, at, notes: input.notes?.trim() ?? "" },
      updatedAt: at,
    });
  }
  if (current.status === "stale" || current.publicationBlocked) {
    throw new StudioError("validation", current.blockReason || "This brief is stale. Review the changed foundation before approving it.");
  }
  const pack = await shortsContext(projectId);
  if (!pack || pack.parentSha256 !== current.parentSha256 || pack.authorizationSha256 !== current.authorizationSha256) {
    throw new StudioError("validation", "The Master Brief or a claim decision changed. Nothing was approved.");
  }
  const problems = creativeProblems(current.creative, pack.handoff);
  if (problems.length) throw new StudioError("validation", `${problems[0]} Nothing was approved.`);
  return replaceShortsBrief(projectId, {
    ...current,
    status: "approved",
    publicationBlocked: false,
    blockReason: "",
    approval: { status: "approved", by, at, notes: input.notes?.trim() ?? "" },
    updatedAt: at,
  });
}
