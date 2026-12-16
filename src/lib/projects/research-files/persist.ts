/**
 * Master Brief files and the owner's review.
 * Purpose: save a brief without replacing a completed one on failure, and record the owner's decision.
 * Inputs: a brief, or an approve/reject from a person.
 * Outputs: the saved brief. Approval locks the topic and message. It does not verify claims.
 * Dependencies: the project store and the brief schema.
 * Side effects: master-brief JSON in the project folder, and project.json on approval or claim staging.
 * Consumers: research.ts.
 * Must not: approve a claim, copy the central message into the project objective, or write a brief onto a different decision.
 * Tests: research.test.ts.
 */
import { readFile, rm } from "node:fs/promises";
import { StudioError } from "@/lib/comfy/errors";
import { AUTOMATED_REVIEWER } from "@/lib/quality/approval";
import { writeJsonAtomic } from "@/lib/storage/atomic";
import { projectFile, readProject, writeProject } from "../store";
import type { Project } from "../schema";
import { researchDisclaimer } from "./brief";
import { normalizeConflictLinks } from "./conflicts";
import { BriefSchema, type MasterBrief } from "./contract";
import { claimAuthorizationId } from "./identity";

const BRIEF = "master-brief.v1.json";
const DRAFT = "master-brief.draft.json";
const PREVIOUS = "master-brief.v1.previous.json";

async function readJson(file: string): Promise<MasterBrief | null> {
  try {
    return BriefSchema.parse(JSON.parse(await readFile(file, "utf8")));
  } catch {
    return null;
  }
}

/** A project with no Master Brief is left alone. A brief that is not approved blocks production. */
export async function requireApprovedBrief(projectId: string): Promise<void> {
  const { current } = await readBrief(projectId);
  if (current && current.status !== "approved") {
    throw new StudioError("validation", "Approve the Master Content Brief before this step.");
  }
}

export async function readBrief(projectId: string): Promise<{ current: MasterBrief | null; draft: MasterBrief | null }> {
  return { current: await readJson(projectFile(projectId, BRIEF)), draft: await readJson(projectFile(projectId, DRAFT)) };
}

/** The saved brief plus the claim decisions already on the project. Does not write a second brief. */
export async function readBriefWorkspace(projectId: string): Promise<{ current: MasterBrief | null; draft: MasterBrief | null; claims: Project["brief"]["claims"] }> {
  const [files, project] = await Promise.all([readBrief(projectId), readProject(projectId)]);
  return { ...files, claims: project.brief.claims };
}

async function keepCompleted(projectId: string, note: string): Promise<void> {
  const current = await readJson(projectFile(projectId, BRIEF));
  if (current && current.status !== "incomplete") throw new StudioError("validation", note);
}

export function blank(project: Project, note: string, queries: [string, string] = ["", ""]): MasterBrief {
  const decision = project.topicDecision;
  return {
    schema: "studio.masterBrief.v1",
    status: "incomplete",
    note,
    decisionId: decision?.decisionId ?? "",
    topic: project.brief.topic,
    originalTopic: decision?.originalTopic ?? "",
    storyApproved: decision?.storyOrigin === "model" || decision?.storyOrigin === "owner",
    lunaTopics: decision?.lunaTopics ?? [],
    solRecommendedId: decision?.solRecommendedId ?? null,
    selectedDiffersFromRecommendation: false,
    protocolSha256: "",
    queries,
    sources: [],
    centralMessage: "",
    audience: "",
    whyTheyCare: "",
    discoveries: [],
    questions: [],
    opportunities: [],
    comparisons: [],
    before: "",
    after: "",
    engagement: [],
    claims: [],
    limits: [],
    disclaimer: researchDisclaimer(),
    restrictions: "",
    topicReviewRequired: false,
    approval: null,
  };
}

export function incompleteBrief(project: Project, note: string, queries: [string, string] = ["", ""], sources: MasterBrief["sources"] = [], extra: Partial<MasterBrief> = {}): MasterBrief {
  return { ...blank(project, note, queries), sources, ...extra };
}

/**
 * Write the brief only when it still belongs to the decision captured at the start.
 * An approved brief is left in place; the new text goes to the draft file.
 * If the project write after approval fails, the brief file is already approved and a second review can lock the project.
 */
export async function saveBrief(projectId: string, brief: MasterBrief): Promise<MasterBrief> {
  const project = await readProject(projectId);
  if ((project.topicDecision?.decisionId ?? "") !== brief.decisionId) {
    throw new StudioError("validation", "The confirmed title changed while the brief was being written. Nothing was saved.");
  }
  const current = await readJson(projectFile(projectId, BRIEF));
  const file = current?.status === "approved" ? DRAFT : BRIEF;
  if (current && current.status !== "incomplete" && file === BRIEF) {
    const stamp = new Date().toISOString().replace(/[:.]/g, "-");
    await writeJsonAtomic(projectFile(projectId, `master-brief.rev.${stamp}.json`), current);
  }
  const saved = BriefSchema.parse(brief);
  await writeJsonAtomic(projectFile(projectId, file), saved);
  return saved;
}

/** A failure may replace an incomplete file. It must not replace a brief that is waiting, approved, or rejected. */
export async function saveIncomplete(projectId: string, brief: MasterBrief): Promise<MasterBrief> {
  await keepCompleted(projectId, brief.note);
  return saveBrief(projectId, brief);
}

function proposedClaim(c: MasterBrief["claims"][number]) {
  return {
    id: c.id,
    text: c.text,
    source: c.sourceId,
    quote: c.quote,
    ...(c.attribution ? { attribution: c.attribution } : {}),
    support: c.support,
    authorizationId: claimAuthorizationId(c),
    verified: false,
    provenance: "proposed" as const,
    note: c.quoteMatched ? `support:${c.support}` : c.quote.trim() ? "quotation not in the retrieved text" : "needs verification; no external source",
  };
}

function supportFromNote(note: string | undefined): string | undefined {
  return note?.match(/support:(direct|partial|conflict|unsupported)/)?.[1];
}

/**
 * A new sentence, or the same words with different evidence, must not keep an older permission.
 * Unchanged owner claims keep their ids. Conflict links follow the new ids. Unknown links are dropped.
 */
export function alignClaimIds(
  ownerClaims: Project["brief"]["claims"],
  brief: MasterBrief,
  prior: MasterBrief["claims"] = [],
): MasterBrief {
  const taken = new Set<string>();
  const priorById = new Map(prior.map((claim) => [claim.id, claim]));
  const remap = new Map<string, string>();
  const claims = brief.claims.map((claim) => {
    const owner = ownerClaims.find((row) => row.id === claim.id);
    const earlier = priorById.get(claim.id);
    const tagged = owner ? supportFromNote(owner.note) : undefined;
    const same = !owner || (
      owner.text === claim.text
      && (!owner.source || owner.source === claim.sourceId)
      && (!tagged || tagged === claim.support)
      && (!earlier || (
        earlier.text === claim.text
        && earlier.sourceId === claim.sourceId
        && earlier.quote === claim.quote
        && earlier.support === claim.support
        && (earlier.attribution ?? "") === (claim.attribution ?? "")
      ))
    );
    const stamped = { ...claim, authorizationId: claimAuthorizationId(claim) };
    if (same) {
      taken.add(claim.id);
      return stamped;
    }
    let id = `${claim.id}-b`;
    while (taken.has(id) || ownerClaims.some((row) => row.id === id)) id = `${id}-b`;
    taken.add(id);
    remap.set(claim.id, id);
    return { ...stamped, id };
  });
  const remapped = claims.map((claim) => ({
    ...claim,
    conflictsWith: (claim.conflictsWith ?? []).map((id) => remap.get(id) ?? id),
  }));
  return { ...brief, claims: normalizeConflictLinks(remapped) };
}

function mergeClaims(ownerClaims: Project["brief"]["claims"], brief: MasterBrief) {
  const used = new Set(ownerClaims.map((c) => c.id));
  const proposed = brief.claims.flatMap((c) => {
    const key = claimAuthorizationId(c);
    if (ownerClaims.some((o) => o.authorizationId === key)) return [];
    let id = c.id;
    while (used.has(id)) id = `${id}-b`;
    used.add(id);
    return [{ ...proposedClaim(c), id, authorizationId: key }];
  });
  return [...ownerClaims, ...proposed];
}

/** Puts proposed claims on the project so the owner can review them. Keeps claims the owner already wrote. Does not lock the brief. */
export async function stageClaims(projectId: string, brief: MasterBrief, at: string): Promise<void> {
  const project = await readProject(projectId);
  if (project.briefLocked) return;
  if ((project.topicDecision?.decisionId ?? "") !== brief.decisionId) return;
  const ownerClaims = project.brief.claims.filter((c) => c.provenance === "owner");
  await writeProject({
    ...project,
    brief: { ...project.brief, claims: mergeClaims(ownerClaims, brief) },
    updatedAt: at,
  });
}

/** The owner accepts or rejects the brief. Acceptance locks the topic and message. It does not verify claims or change the project objective. */
export async function reviewBrief(projectId: string, input: { decision: "approve" | "reject"; by: string; notes?: string }, at = new Date().toISOString()): Promise<MasterBrief> {
  const by = input.by.trim();
  if (!by || by === AUTOMATED_REVIEWER) throw new StudioError("validation", "A person has to review the brief. The studio never approves one.");
  const { current, draft } = await readBrief(projectId);
  const target = draft?.status === "pending_review" ? draft : current;
  if (!target || target.status === "incomplete") throw new StudioError("validation", "There is no completed brief to review.");
  const next: MasterBrief = { ...target, status: input.decision === "approve" ? "approved" : "rejected", approval: { status: input.decision === "approve" ? "approved" : "rejected", by, at, notes: input.notes?.trim() ?? "" } };
  const reviewingDraft = draft?.status === "pending_review";
  if (input.decision === "reject") {
    await writeJsonAtomic(projectFile(projectId, reviewingDraft ? DRAFT : BRIEF), next);
    if (!reviewingDraft) {
      const project = await readProject(projectId);
      await writeProject({
        ...project,
        briefLocked: false,
        history: [...project.history, { at, event: "brief_review", detail: `rejected by ${by}` }],
        updatedAt: at,
      });
    }
    return next;
  }
  if (reviewingDraft && current?.status === "approved") await writeJsonAtomic(projectFile(projectId, PREVIOUS), current);
  await writeJsonAtomic(projectFile(projectId, BRIEF), next);
  if (reviewingDraft) await rm(projectFile(projectId, DRAFT), { force: true });
  const project = await readProject(projectId);
  const ownerClaims = project.brief.claims.filter((c) => c.provenance === "owner");
  await writeProject({
    ...project,
    briefLocked: true,
    brief: {
      ...project.brief,
      topic: project.topicDecision?.selectedTopic || project.brief.topic,
      audience: next.audience,
      takeaway: next.centralMessage,
      disclaimer: next.disclaimer,
      claims: mergeClaims(ownerClaims, next),
    },
    history: [...project.history, { at, event: "brief_review", detail: `approved by ${by}` }],
    updatedAt: at,
  });
  return next;
}
