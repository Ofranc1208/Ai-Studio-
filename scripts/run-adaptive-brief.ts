/**
 * One researched Master Brief. High synthesis effort, one optional follow-up search.
 * Refuses a second start. Does not approve. Does not replace the saved comparisons.
 */
import { existsSync } from "node:fs";
import { copyFile, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { briefSynthesisEffortOverride, directorLlm, JOB_LIMITS } from "../src/lib/director/llm";
import { developBrief } from "../src/lib/projects/research";
import { creativeStudioTracePath } from "../src/lib/projects/start/trace";
import { projectFile } from "../src/lib/projects/store";

for (const name of [".env.local", ".env"]) {
  const file = path.join(process.cwd(), name);
  if (existsSync(file)) process.loadEnvFile(file);
}

async function unchanged(file: string, before: Buffer | null): Promise<boolean> {
  const after = existsSync(file) ? await readFile(file) : null;
  if (before === null || after === null) return before === after;
  return before.equals(after);
}

async function main(): Promise<void> {
  const projectId = process.argv[2]?.trim();
  if (!projectId) throw new Error("Pass a project id. Nothing was generated.");
  if (process.env.STUDIO_DIRECTOR_BRIEF_EFFORT !== "high") throw new Error("STUDIO_DIRECTOR_BRIEF_EFFORT is not high. Nothing was generated.");
  if (briefSynthesisEffortOverride() !== "high") throw new Error("The synthesis override did not resolve to high. Nothing was generated.");
  const llm = directorLlm("briefSynth");
  if (!llm || llm.provider !== "openai" || llm.model !== "gpt-6.2-sol") throw new Error("The brief model is not gpt-6.2-sol on OpenAI. Nothing was generated.");
  if (JOB_LIMITS.briefSynth.maxOutputTokens !== 12_000 || JOB_LIMITS.briefSynth.effort !== "low") {
    throw new Error("Synthesis cap or shared effort changed. Nothing was generated.");
  }

  const stampPath = projectFile(projectId, "master-brief.adaptive-run.json");
  if (existsSync(stampPath)) throw new Error("An adaptive run already started. Nothing was generated.");
  const currentPath = projectFile(projectId, "master-brief.v1.json");
  const baselinePath = projectFile(projectId, "master-brief.baseline-low.json");
  const comparisonPath = projectFile(projectId, "master-brief.comparison.json");
  const reasoningPath = projectFile(projectId, "master-brief.comparison-reasoning.json");
  if (!existsSync(baselinePath)) await copyFile(currentPath, baselinePath);
  const beforeComparison = existsSync(comparisonPath) ? await readFile(comparisonPath) : null;
  const beforeReasoning = existsSync(reasoningPath) ? await readFile(reasoningPath) : null;
  const startedAt = new Date().toISOString();
  await writeFile(stampPath, `${JSON.stringify({ startedAt, projectId, requestedEffort: "high" })}\n`);

  const startedMs = Date.now();
  const brief = await developBrief(projectId, { external: true });
  const durationMs = Date.now() - startedMs;

  const ledger = (await readFile(projectFile(projectId, "ai-ledger.jsonl"), "utf8")).split("\n").filter(Boolean)
    .map((line) => JSON.parse(line) as Record<string, unknown>)
    .filter((row) => typeof row.at === "string" && row.at >= startedAt);
  const reserves = new Map(ledger.filter((row) => row.kind === "reserve").map((row) => [row.id, row.task]));
  const settles = ledger.filter((row) => row.kind === "settle" && row.ok === true).map((row) => ({
    task: reserves.get(row.id) ?? null,
    chargedUsd: typeof row.chargedUsd === "number" ? row.chargedUsd : 0,
    usage: row.usage ?? null,
  }));
  const traceRows = (await readFile(creativeStudioTracePath(), "utf8")).split("\n").filter(Boolean)
    .map((line) => JSON.parse(line) as Record<string, unknown>)
    .filter((row) => row.projectId === projectId && row.kind === "brief" && typeof row.at === "string" && row.at >= startedAt);
  const synthesis = [...traceRows].reverse().find((row) => typeof row.system === "string" && !String(row.system).includes("## Search questions") && !String(row.system).startsWith("## Follow-up"));

  if (!(await unchanged(comparisonPath, beforeComparison)) || !(await unchanged(reasoningPath, beforeReasoning))) {
    throw new Error("A saved comparison file changed.");
  }
  const summary = {
    status: brief.status,
    approval: brief.approval,
    model: llm.model,
    requestedEffort: synthesis?.effort ?? null,
    maxOutputTokens: synthesis?.maxOutputTokens ?? null,
    durationMs,
    queries: brief.queries,
    note: brief.note,
    sources: brief.sources.map((source) => ({ id: source.id, url: source.url, title: source.title, coverage: source.coverage })),
    settles,
    chargedUsd: Number(settles.reduce((sum, row) => sum + row.chargedUsd, 0).toFixed(6)),
    comparisonsUntouched: true,
    baselineCopied: existsSync(baselinePath),
  };
  console.log(JSON.stringify(summary, null, 2));
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : "Adaptive run failed.");
  process.exitCode = 1;
});
