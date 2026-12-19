/**
 * One comparison synthesis on the saved Godnose pages.
 * Does not search, does not replace master-brief.v1.json, and does not approve.
 * A second run stops when the comparison file already exists.
 */
import { readFile, rm, writeFile } from "node:fs/promises";
import { chatFor, directorLlm, JOB_LIMITS } from "../src/lib/director/llm";
import { projectFile, readProject } from "../src/lib/projects/store";
import { researchDisclaimer, researchMessages } from "../src/lib/projects/research-files/brief";
import { prepareResearchContext, researchInputs } from "../src/lib/projects/research-files/context";
import { applyEvidence, coerceCreativeReply, CreativeSchema, type MasterBrief } from "../src/lib/projects/research-files/contract";
import { buildBriefDocument } from "../src/lib/projects/research-files/document";

const PROJECT = "how-did-a-chemist-s-proposed-name-godnos";
const CURRENT = projectFile(PROJECT, "master-brief.v1.json");
const OUT = projectFile(PROJECT, "master-brief.comparison.json");
const MARKDOWN = projectFile(PROJECT, "master-brief.comparison.md");

async function exists(file: string): Promise<boolean> {
  try {
    await readFile(file, "utf8");
    return true;
  } catch {
    return false;
  }
}

async function main(): Promise<void> {
const savedRaw = await readFile(CURRENT, "utf8");
if (await exists(OUT)) {
  throw new Error("The comparison file already exists. The pending brief was not replaced, and the model was not called again.");
}

const saved = JSON.parse(savedRaw) as MasterBrief;
if (saved.sources.length !== 4) throw new Error(`Expected four saved sources, found ${saved.sources.length}.`);
const project = await readProject(PROJECT);
const ctx = await prepareResearchContext(project, new Date().toISOString());
const messages = researchMessages({ protocol: ctx.protocol, sources: saved.sources, ...researchInputs(ctx) });
if (!messages.system.includes("When the supplied pages disagree")) throw new Error("Protocol 13 did not reach the synthesis system message.");
if (!messages.system.endsWith("Reply with one JSON object and nothing else.")) throw new Error("The synthesis coda is not the one JSON line.");
if (messages.system.includes("## Search questions")) throw new Error("The search section leaked into the synthesis prompt.");
if (!messages.user.includes(saved.sources[0]?.url ?? "missing")) throw new Error("The saved source URL was not placed in the user message.");

const llm = directorLlm("briefSynth");
if (!llm) throw new Error("The brief model is off.");
const limits = JOB_LIMITS.briefSynth;
const before = await readFile(projectFile(PROJECT, "ai-ledger.jsonl"), "utf8").catch(() => "");
const reply = await chatFor(llm, "briefSynth", { projectId: PROJECT })(messages.system, messages.user);
await writeFile(projectFile(PROJECT, "master-brief.comparison.reply.txt"), reply, "utf8");
const creative = CreativeSchema.parse(coerceCreativeReply(JSON.parse(reply)));
const checked = applyEvidence(creative, saved.sources);
const comparison: MasterBrief = {
  ...saved,
  status: "pending_review",
  note: "Comparison synthesis on the four saved pages. The pending brief was not replaced. This document is not approved.",
  protocolSha256: messages.protocolSha256,
  queries: saved.queries,
  sources: saved.sources,
  centralMessage: checked.centralMessage,
  audience: checked.audience,
  whyTheyCare: checked.whyTheyCare,
  discoveries: checked.discoveries,
  questions: checked.questions,
  opportunities: checked.opportunities,
  comparisons: checked.comparisons,
  before: checked.before,
  after: checked.after,
  engagement: checked.engagement,
  claims: checked.claims.map((claim, index) => ({ ...claim, id: `C${index + 1}` })),
  limits: checked.limits,
  disclaimer: researchDisclaimer(),
  restrictions: ctx.safeguards,
  topicReviewRequired: checked.topicReviewRequired,
  approval: null,
};
await writeFile(OUT, `${JSON.stringify(comparison, null, 2)}\n`, "utf8");
const document = buildBriefDocument(comparison, { company: ctx.brandName, projectId: PROJECT });
await writeFile(MARKDOWN, document.markdown, "utf8");
await rm(projectFile(PROJECT, "master-brief.comparison.reply.txt"), { force: true });
const after = await readFile(projectFile(PROJECT, "ai-ledger.jsonl"), "utf8");
const added = after.slice(before.length).trim().split("\n").filter(Boolean);
const settle = [...added].reverse().map((line) => JSON.parse(line) as { kind?: string; chargedUsd?: number; usage?: { inputTokens?: number; outputTokens?: number } }).find((row) => row.kind === "settle");
const unchanged = (await readFile(CURRENT, "utf8")) === savedRaw;
console.log(JSON.stringify({
  model: llm.model,
  effort: limits.effort,
  maxOutputTokens: limits.maxOutputTokens,
  protocolSha256: messages.protocolSha256,
  pendingUnchanged: unchanged,
  comparison: OUT,
  chargedUsd: settle?.chargedUsd ?? null,
  inputTokens: settle?.usage?.inputTokens ?? null,
  outputTokens: settle?.usage?.outputTokens ?? null,
}, null, 2));
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : "The comparison stopped.");
  process.exitCode = 1;
});
