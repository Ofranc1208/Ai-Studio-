import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { describe, expect, it } from "vitest";

/** Every paid AI endpoint must be called only from the budget-guarded modules. */
const GUARDED = new Set(["src/lib/cost/providers.ts", "src/lib/voices/gemini-tts.ts"]);
const ENDPOINTS = /api\.openai\.com|generativelanguage\.googleapis\.com|api\.anthropic\.com|api\.elevenlabs\.io|api\.tavily\.com/;

async function sources(dir: string): Promise<string[]> {
  const out: string[] = [];
  for (const e of await readdir(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) out.push(...(await sources(p)));
    else if (/\.(ts|tsx)$/.test(e.name) && !/\.test\.tsx?$/.test(e.name)) out.push(p);
  }
  return out;
}

describe("paid AI calls", () => {
  it("are made only by the budget-guarded provider modules", async () => {
    const root = process.cwd();
    const offenders: string[] = [];
    for (const f of await sources(path.join(root, "src"))) {
      const rel = path.relative(root, f).split(path.sep).join("/");
      if (!GUARDED.has(rel) && ENDPOINTS.test(await readFile(f, "utf8"))) offenders.push(rel);
    }
    expect(offenders).toEqual([]);
  });
});
