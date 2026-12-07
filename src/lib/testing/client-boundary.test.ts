import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

/**
 * A "use client" component must never reach server code through a value import: Turbopack then
 * fails to build the page's client chunk ("does not support external modules: node:fs/promises")
 * and every page using that component returns 500. Type-only imports are erased and are fine.
 */
const SRC = path.resolve(__dirname, "..", "..");
const isClient = (f: string) => /^["']use client["']/.test(fs.readFileSync(f, "utf8").trimStart());
const walk = (d: string): string[] => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]));

function resolveSpec(from: string, spec: string): string | null {
  const base = spec.startsWith("@/") ? path.join(SRC, spec.slice(2)) : spec.startsWith(".") ? path.resolve(path.dirname(from), spec) : null;
  if (!base) return null;
  for (const ext of ["", ".ts", ".tsx", "/index.ts", "/index.tsx"]) if (fs.existsSync(base + ext) && fs.statSync(base + ext).isFile()) return base + ext;
  return null;
}

/** Value imports only (`import type` and `{ type A, type B }` are skipped). */
function valueImports(f: string): string[] {
  const t = fs.readFileSync(f, "utf8");
  const out: string[] = [];
  for (const m of t.matchAll(/^(?:import|export)\s+(type\s+)?([\s\S]*?)\s+from\s+"([^"]+)"/gm)) {
    if (m[1]) continue;
    const names = m[2]!.trim();
    if (/^\{[^}]*\}$/.test(names) && names.replace(/[{}\s]/g, "").split(",").filter(Boolean).every((n) => n.startsWith("type"))) continue;
    out.push(m[3]!);
  }
  for (const m of t.matchAll(/^import\s+"([^"]+)"/gm)) out.push(m[1]!);
  return out;
}

const SERVER_ONLY = /^node:|^(fs|path|child_process|crypto|os|stream|zlib)(\/|$)/;

describe("client components stay out of server code", () => {
  it("no 'use client' file reaches a Node built-in through value imports", () => {
    const files = walk(SRC).filter((f) => /\.tsx?$/.test(f) && !/\.test\.tsx?$/.test(f));
    const leaks: string[] = [];
    for (const c of files.filter(isClient)) {
      const via = new Map<string, string | null>([[c, null]]);
      const queue = [c];
      while (queue.length) {
        const f = queue.shift()!;
        for (const spec of valueImports(f)) {
          if (SERVER_ONLY.test(spec)) {
            const chain: string[] = [];
            for (let x: string | null | undefined = f; x; x = via.get(x)) chain.unshift(path.relative(SRC, x));
            leaks.push(`${spec} <= ${chain.join(" -> ")}`);
            queue.length = 0;
            break;
          }
          const r = resolveSpec(f, spec);
          if (r && !via.has(r) && !isClient(r)) { via.set(r, f); queue.push(r); }
        }
      }
    }
    expect(leaks).toEqual([]);
  });
});
