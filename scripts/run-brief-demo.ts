/**
 * One owner-path Master Brief generation.
 * Refuses a second start. Does not approve. Does not replace saved comparisons.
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
  if (!process.env.TAVILY_API_KEY) throw new Error("Tavily is not configured. Nothing was generated.");
  if (process.env.STUDIO_DIRECTOR_BRIEF_EFFORT !== "high") throw new Error("STUDIO_DIRECTOR_BRIEF_EFFORT is not high. Nothing was generated.");
  if (briefSynthesisEffortOverride() !== "high") throw new Error("The synthesis override did not resolve to high. Nothing was generated.");
  const llm = directorLlm("briefSynth");
  if (!llm || llm.provider !== "openai" || llm.model !== "gpt-6.2-sol") throw new Error("The brief model is not gpt-6.2-sol on OpenAI. Nothing was generated.");
  if (JOB_LIMITS.briefSynth.maxOutputTokens !== 12_000 || JOB_LIMITS.briefSynth.effort !== "low") {
    throw new Error("Synthesis cap or shared effort changed. Nothing was generated.");
  }

  const stampPath = projectFile(projectId, "master-brief.demo-run.json");
  if (existsSync(stampPath)) throw new Error("A demonstration already started. Nothing was generated.");
  const currentPath = projectFile(projectId, "master-brief.v1.json");
  const preDemoPath = projectFile(projectId, "master-brief.pre-demo.json");
  const demoPath = projectFile(projectId, "master-brief.demo.json");
  const comparisonPath = projectFile(projectId, "master-brief.comparison.json");
  const reasoningPath = projectFile(projectId, "master-brief.comparison-reasoning.json");
  if (!existsSync(preDemoPath) && existsSync(currentPath)) await copyFile(currentPath, preDemoPath);
  const beforeComparison = existsSync(comparisonPath) ? await readFile(comparisonPath) : null;
  const beforeReasoning = existsSync(reasoningPath) ? await readFile(reasoningPath) : null;
  const startedAt = new Date().toISOString();
  await writeFile(stampPath, `${JSON.stringify({ startedAt, projectId, requestedSynthesisEffort: "high" })}\n`);

  const startedMs = Date.now();
  const brief = await developBrief(projectId, { external: true });
  const durationMs = Date.now() - startedMs;
  await writeFile(demoPath, `${JSON.stringify(brief, null, 2)}\n`);

  const ledgerFile = projectFile(projectId, "ai-ledger.jsonl");
  const ledger = existsSync(ledgerFile) ? (await readFile(ledgerFile, "utf8")).split("\n").filter(Boolean) : [];
  const rows = ledger.map((line) => JSON.parse(line) as Record<string, unknown>).filter((row) => typeof row.at === "string" && row.at >= startedAt);
  const reserves = new Map(rows.filter((row) => row.kind === "reserve").map((row) => [row.id, row.task]));
  const settles = rows.filter((row) => row.kind === "settle" && row.ok === true).map((row) => ({
    task: reserves.get(row.id) ?? null,
    chargedUsd: typeof row.chargedUsd === "number" ? row.chargedUsd : 0,
    usage: row.usage ?? null,
  }));
  const traceRows = existsSync(creativeStudioTracePath())
    ? (await readFile(creativeStudioTracePath(), "utf8")).split("\n").filter(Boolean).map((line) => JSON.parse(line) as Record<string, unknown>)
    : [];
  const traces = traceRows.filter((row) => row.projectId === projectId && typeof row.at === "string" && row.at >= startedAt);
  if (!(await unchanged(comparisonPath, beforeComparison)) || !(await unchanged(reasoningPath, beforeReasoning))) {
    throw new Error("A saved comparison file changed.");
  }
  const summary = {
    status: brief.status,
    approval: brief.approval,
    model: llm.model,
    durationMs,
    queries: brief.queries,
    note: brief.note,
    protocolSha256: brief.protocolSha256,
    sources: brief.sources.map((source) => ({
      id: source.id,
      title: source.title,
      coverage: source.coverage,
      passages: source.passages ?? null,
      totalPassages: source.totalPassages ?? null,
    })),
    traces: traces.map((row) => ({ kind: row.kind, effort: row.effort, effortEchoedByProvider: row.effortEchoedByProvider, maxOutputTokens: row.maxOutputTokens })),
    settles,
    chargedUsd: Number(settles.reduce((sum, row) => sum + row.chargedUsd, 0).toFixed(6)),
    preDemoPreserved: existsSync(preDemoPath),
    comparisonsUntouched: true,
  };
  process.stdout.write(`${JSON.stringify(summary, null, 2)}\n`);
}

main().catch((error: unknown) => {
  process.stderr.write(`${error instanceof Error ? error.message : "Demonstration failed."}\n`);
  process.exitCode = 1;
});
