/**
 * One synthesis comparison from a saved brief's pages.
 * Does not search, does not replace master-brief.v1.json, and does not approve.
 */
import { existsSync } from "node:fs";
import { readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { chatFor, directorLlm } from "../src/lib/director/llm";
import { researchMessages } from "../src/lib/projects/research-files/brief";
import { applyEvidence, coerceCreativeReply, CreativeSchema } from "../src/lib/projects/research-files/contract";
import { prepareResearchContext, researchInputs } from "../src/lib/projects/research-files/context";
import { projectFile, readProject } from "../src/lib/projects/store";

for (const name of [".env.local", ".env"]) {
  const file = path.join(process.cwd(), name);
  if (existsSync(file)) process.loadEnvFile(file);
}

async function main(): Promise<void> {
  const projectId = process.argv[2]?.trim();
  if (!projectId) throw new Error("Pass a project id. This script does not choose a story.");
  const savedPath = projectFile(projectId, "master-brief.v1.json");
  const saved = JSON.parse(await readFile(savedPath, "utf8")) as {
    status?: string;
    queries?: [string, string];
    sources?: unknown[];
  };
  if (!Array.isArray(saved.sources) || saved.sources.length === 0) {
    throw new Error("The saved brief has no pages. Nothing was synthesized.");
  }
  const before = await readFile(savedPath, "utf8");
  const project = await readProject(projectId);
  const ctx = await prepareResearchContext(project, new Date().toISOString());
  const sources = saved.sources as Parameters<typeof researchMessages>[0]["sources"];
  const messages = researchMessages({ protocol: ctx.protocol, sources, ...researchInputs(ctx) });
  const llm = directorLlm("briefSynth");
  if (!llm) throw new Error("The brief model is off. Nothing was synthesized.");
  const reply = await chatFor(llm, "briefSynth", { projectId })(messages.system, messages.user);
  const rawPath = projectFile(projectId, "master-brief.comparison.raw.txt");
  await writeFile(rawPath, reply);
  const creative = CreativeSchema.parse(coerceCreativeReply(JSON.parse(reply)));
  const checked = applyEvidence(creative, sources);
  const comparison = {
    schema: "studio.masterBrief.comparison.v1",
    comparedWith: "master-brief.v1.json",
    savedStatus: saved.status ?? "",
    model: llm.model,
    effort: "low",
    approved: false,
    protocolSha256: messages.protocolSha256,
    queries: saved.queries ?? ["", ""],
    sourceIds: sources.map((source) => source.id),
    ...checked,
  };
  const outPath = projectFile(projectId, "master-brief.comparison.json");
  await writeFile(outPath, `${JSON.stringify(comparison, null, 2)}\n`);
  await rm(rawPath, { force: true });
  const after = await readFile(savedPath, "utf8");
  if (after !== before) throw new Error("The saved brief changed. The comparison was not supposed to replace it.");
  console.log(JSON.stringify({ wrote: outPath, model: llm.model, effort: "low", sources: sources.length, savedUntouched: true }));
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
