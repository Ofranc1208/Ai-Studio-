/**
 * Validates local evidence packs and prints the planning cost.
 * It does not call a model. A live comparison is a separate authorization.
 */
import { readFile, readdir } from "node:fs/promises";
import path from "node:path";
import { estimateSuiteUsd, loadPack } from "../../src/lib/projects/research-files/eval-harness";

async function main(): Promise<void> {
  if (process.argv.includes("--live")) {
    throw new Error("Live comparisons are not authorized by this command.");
  }
  const dir = path.join(process.cwd(), "scripts/brief-eval/packs");
  const names = (await readdir(dir).catch(() => [])).filter((name) => name.endsWith(".json"));
  for (const name of names) {
    const pack = loadPack(JSON.parse(await readFile(path.join(dir, name), "utf8")));
    process.stdout.write(`${pack.id}: ${pack.sources.length} source(s)\n`);
  }
  process.stdout.write(`Planning estimate for six experiments: $${estimateSuiteUsd().toFixed(2)}. Not authorized.\n`);
}

main().catch((error: unknown) => {
  process.stderr.write(`${error instanceof Error ? error.message : "The harness failed."}\n`);
  process.exitCode = 1;
});
