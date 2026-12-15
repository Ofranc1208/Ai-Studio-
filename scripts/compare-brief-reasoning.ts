/**
 * One synthesis on the frozen request that produced the latest saved brief.
 * Changes reasoning effort only. Does not search, does not replace the brief,
 * does not overwrite an earlier comparison, and does not approve.
 */
import { existsSync } from "node:fs";
import { readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { costOf, priceOf, type Usage } from "../src/lib/cost/pricing";
import { chatFor, directorLlm, JOB_LIMITS } from "../src/lib/director/llm";
import { sha256 } from "../src/lib/media/hash";
import { applyEvidence, coerceCreativeReply, CreativeSchema, type ResearchSource } from "../src/lib/projects/research-files/contract";
import { creativeStudioTracePath } from "../src/lib/projects/start/trace";
import { projectFile } from "../src/lib/projects/store";

for (const name of [".env.local", ".env"]) {
  const file = path.join(process.cwd(), name);
  if (existsSync(file)) process.loadEnvFile(file);
}

const REQUESTED_EFFORT = "high" as const;

async function main(): Promise<void> {
  const projectId = process.argv[2]?.trim();
  if (!projectId) throw new Error("Pass a project id. This script does not choose a story.");
  const savedPath = projectFile(projectId, "master-brief.v1.json");
  const previousPath = projectFile(projectId, "master-brief.comparison.json");
  const outPath = projectFile(projectId, "master-brief.comparison-reasoning.json");
  if (existsSync(outPath)) throw new Error("The reasoning comparison already exists. Nothing was synthesized.");
  const beforeBrief = await readFile(savedPath, "utf8");
  const beforePrevious = existsSync(previousPath) ? await readFile(previousPath, "utf8") : null;
  const saved = JSON.parse(beforeBrief) as {
    status?: string;
    protocolSha256?: string;
    queries?: [string, string];
    sources?: ResearchSource[];
  };
  const sources = saved.sources ?? [];
  if (!sources.length) throw new Error("The saved brief has no pages. Nothing was synthesized.");

  const traceFile = creativeStudioTracePath();
  const rows = (await readFile(traceFile, "utf8")).split("\n").filter(Boolean);
  const matches = rows.map((line) => JSON.parse(line) as Record<string, unknown>).filter((row) => (
    row.projectId === projectId && row.kind === "brief" && typeof row.system === "string" && sha256(row.system) === saved.protocolSha256
  ));
  const trace = matches.at(-1);
  if (!trace || typeof trace.system !== "string" || typeof trace.user !== "string") {
    throw new Error("No creative-trace request matches the saved brief. Nothing was synthesized.");
  }
  if (trace.model !== "gpt-6.2-sol") throw new Error(`Baseline model was ${String(trace.model)}. Nothing was synthesized.`);
  if (trace.effort !== "low") throw new Error(`Baseline trace effort was ${String(trace.effort)}. A high-effort comparison would not be a single change. Nothing was synthesized.`);
  const systemHash = sha256(trace.system);
  for (const source of sources) {
    if (!trace.user.includes(source.url) || !trace.user.includes(source.excerpt.slice(0, 80))) {
      throw new Error(`Saved source ${source.id} is not in the frozen request. Nothing was synthesized.`);
    }
  }

  const llm = directorLlm("briefSynth");
  if (!llm) throw new Error("The brief model is off. Nothing was synthesized.");
  if (llm.provider !== "openai") throw new Error(`Provider is ${llm.provider}. Effort would be dropped, so nothing was synthesized.`);
  if (llm.model !== trace.model) throw new Error(`Routing resolved ${llm.model}. The baseline used ${String(trace.model)}. Nothing was synthesized.`);
  if (JOB_LIMITS.briefSynth.effort !== "low") throw new Error("The shared briefSynth effort is no longer low. Nothing was synthesized.");

  const evidenceSha256 = sha256(JSON.stringify(sources.map((source) => ({ id: source.id, url: source.url, excerpt: source.excerpt }))));
  const protocolFile = await readFile(path.join(process.cwd(), "docs/reference/13-research-brief.md"), "utf8");
  const reported: { usage: Usage | null } = { usage: null };
  const started = Date.now();
  const reply = await chatFor(llm, "briefSynth", { projectId }, (next) => { reported.usage = next; }, { effort: REQUESTED_EFFORT })(trace.system, trace.user);
  const latencyMs = Date.now() - started;
  const rawPath = projectFile(projectId, "master-brief.comparison-reasoning.raw.txt");
  await writeFile(rawPath, reply);
  const creative = CreativeSchema.parse(coerceCreativeReply(JSON.parse(reply)));
  const checked = applyEvidence(creative, sources);
  const usage = reported.usage;
  const price = priceOf("openai", llm.model);
  const chargedUsd = usage && price ? costOf(price, usage) : null;
  const comparison = {
    schema: "studio.masterBrief.comparison.v1",
    comparedWith: "master-brief.v1.json",
    savedStatus: saved.status ?? "",
    controlled: true,
    control: "reasoning effort only; system and user strings are the creative-trace request that matches the saved brief",
    baselineTraceAt: trace.at,
    model: llm.model,
    provider: llm.provider,
    baselineRequestedEffort: trace.effort,
    requestedEffort: REQUESTED_EFFORT,
    providerReportedReasoningTokens: usage?.reasoningTokens ?? null,
    effortEchoedByProvider: false,
    approved: false,
    protocolSha256: systemHash,
    currentProtocolFileSha256: sha256(protocolFile),
    evidenceSha256,
    queries: saved.queries ?? ["", ""],
    sourceIds: sources.map((source) => source.id),
    usage,
    chargedUsd,
    latencyMs,
    maxOutputTokens: 8000,
    ...checked,
  };
  await writeFile(outPath, `${JSON.stringify(comparison, null, 2)}\n`);
  await rm(rawPath, { force: true });
  const afterBrief = await readFile(savedPath, "utf8");
  const afterPrevious = existsSync(previousPath) ? await readFile(previousPath, "utf8") : null;
  if (afterBrief !== beforeBrief) throw new Error("The saved brief changed.");
  if (afterPrevious !== beforePrevious) throw new Error("The earlier comparison changed.");
  console.log(JSON.stringify({
    wrote: outPath,
    model: llm.model,
    requestedEffort: REQUESTED_EFFORT,
    baselineRequestedEffort: trace.effort,
    reasoningTokens: usage?.reasoningTokens ?? null,
    inputTokens: usage?.inputTokens ?? null,
    outputTokens: usage?.outputTokens ?? null,
    chargedUsd,
    latencyMs,
    protocolSha256: systemHash,
    evidenceSha256,
    savedUntouched: true,
    previousComparisonUntouched: true,
  }));
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
