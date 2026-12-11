/**
 * Review, casting, capabilities, migration and voice locking only read and decide. None of them may
 * reach a generator (ComfyUI, TTS, an LLM provider) through its imports, and the Creative Studio
 * does not depend on them.
 */
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const SRC = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const SPEC = /(?:import|export)\s[^'"]*?from\s*['"]([^'"]+)['"]|import\s*\(\s*['"]([^'"]+)['"]\s*\)/g;

function resolve(from: string, spec: string): string | null {
  const base = spec.startsWith("@/") ? path.join(SRC, spec.slice(2)) : spec.startsWith(".") ? path.resolve(path.dirname(from), spec) : null;
  if (!base) return null;
  for (const c of [base, `${base}.ts`, `${base}.tsx`, path.join(base, "index.ts")]) if (existsSync(c) && statSync(c).isFile()) return c;
  return null;
}

function closure(entry: string): Set<string> {
  const seen = new Set<string>();
  const todo = [path.join(SRC, entry)];
  while (todo.length) {
    const f = todo.pop()!;
    if (seen.has(f)) continue;
    seen.add(f);
    const code = readFileSync(f, "utf8").replace(/^import type .*$/gm, "");
    for (const m of code.matchAll(SPEC)) {
      const t = resolve(f, (m[1] ?? m[2])!);
      if (t) todo.push(t);
    }
  }
  return new Set([...seen].map((f) => path.relative(SRC, f).replace(/\\/g, "/")));
}

/** Modules that dispatch work. The voice engine registry is reachable from the voice store (it validates
 * engine ids) but an engine only runs inside voices/generate.ts, which is listed. */
const GENERATORS = ["lib/comfy/client.ts", "lib/comfy/jobs.ts", "lib/voices/gemini-tts.ts", "lib/voices/generate.ts", "lib/actors/generate-angle.ts", "lib/actors/generate-pack.ts", "lib/actors/generate-portrait.ts"];

describe("no accidental generation", () => {
  for (const entry of ["lib/actors/review.ts", "lib/actors/capabilities.ts", "lib/actors/migrate-v2.ts", "lib/actors/cards.ts", "lib/projects/voice-lock.ts", "lib/projects/cast.ts", "lib/production/references.ts"]) {
    it(`${entry} reaches no generator`, () => {
      const reached = closure(entry);
      expect(GENERATORS.filter((g) => reached.has(g))).toEqual([]);
    });
  }
});

describe("Creative Studio independence", () => {
  it("no Creative Studio file imports actor review, migration or voice locking", () => {
    const dir = path.join(SRC, "components", "creative-studio");
    const files = (d: string): string[] => readdirSync(d).flatMap((n) => (statSync(path.join(d, n)).isDirectory() ? files(path.join(d, n)) : /\.tsx?$/.test(n) ? [path.join(d, n)] : []));
    const bad = files(dir).filter((f) => /actors\/(review|migrate-v2)|projects\/voice-lock/.test(readFileSync(f, "utf8")));
    expect(bad).toEqual([]);
  });
});
