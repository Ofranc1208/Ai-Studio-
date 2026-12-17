/**
 * Platform isolation guard. Each platform folder may import ../shared and app-wide code,
 * never another platform folder, the registry, or the Content stage.
 */
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { PLATFORMS } from "./platform-list";

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const SLUGS = PLATFORMS.map((p) => p.slug);
/** Standard planned tree inside every platform folder. */
const PLATFORM_SUBFOLDERS = ["components", "knowledge", "prompts", "generation", "evaluation", "tests"] as const;
const SRC = path.resolve(ROOT, "../../..");

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = path.join(dir, name);
    return statSync(full).isDirectory() ? files(full) : /\.(tsx?|mts|cts|js|mjs)$/.test(name) ? [full] : [];
  });
}

function specifiers(code: string): string[] {
  const out: string[] = [];
  const re = /(?:import|export)\s[^'"]*?from\s*['"]([^'"]+)['"]|import\s*\(\s*['"]([^'"]+)['"]\s*\)|import\s+['"]([^'"]+)['"]|require\(\s*['"]([^'"]+)['"]\s*\)/g;
  for (const m of code.matchAll(re)) out.push((m[1] ?? m[2] ?? m[3] ?? m[4])!);
  return out;
}

/** Absolute path an import points to inside src/, or null for packages. */
function target(fromFile: string, spec: string): string | null {
  if (spec.startsWith("@/")) return path.join(SRC, spec.slice(2));
  if (spec.startsWith(".")) return path.resolve(path.dirname(fromFile), spec);
  return null;
}

describe("platform isolation", () => {
  it("has one folder per platform plus shared, and nothing else", () => {
    const dirs = readdirSync(ROOT).filter((n) => statSync(path.join(ROOT, n)).isDirectory()).sort();
    expect(dirs).toEqual([...SLUGS, "shared"].sort());
  });

  for (const slug of SLUGS) {
    it(`${slug} imports no other platform, registry, or stage code`, () => {
      const own = path.join(ROOT, slug);
      const list = files(own);
      expect(list.length).toBeGreaterThan(0);
      const bad: string[] = [];
      for (const f of list) {
        for (const spec of specifiers(readFileSync(f, "utf8"))) {
          const t = target(f, spec);
          if (!t) continue;
          const rel = path.relative(ROOT, t);
          const insidePlatforms = !rel.startsWith("..") && !path.isAbsolute(rel);
          const first = rel.split(path.sep)[0];
          if (insidePlatforms && first !== slug && first !== "shared") bad.push(`${path.basename(f)} → ${spec}`);
          if (!insidePlatforms && path.relative(path.resolve(ROOT, ".."), t).split(path.sep)[0] !== "..") bad.push(`${path.basename(f)} → ${spec} (Creative Studio stage code)`);
        }
      }
      expect(bad).toEqual([]);
    });
  }

  it("shared code imports no platform folder", () => {
    const bad: string[] = [];
    for (const f of files(path.join(ROOT, "shared"))) {
      for (const spec of specifiers(readFileSync(f, "utf8"))) {
        const t = target(f, spec);
        if (!t) continue;
        const first = path.relative(ROOT, t).split(path.sep)[0]!;
        if ((SLUGS as readonly string[]).includes(first)) bad.push(`${path.basename(f)} → ${spec}`);
      }
    }
    expect(bad).toEqual([]);
  });

  it("reserved platforms keep the placeholder tree, and YouTube Shorts keeps only its workspace", () => {
    for (const slug of SLUGS) {
      const dirs = readdirSync(path.join(ROOT, slug)).filter((n) => statSync(path.join(ROOT, slug, n)).isDirectory()).sort();
      const expected = slug === "youtube-shorts" ? ["components"] : [...PLATFORM_SUBFOLDERS].sort();
      expect(dirs).toEqual(expected);
      expect(existsSync(path.join(ROOT, slug, "components", `${slug}-workspace.tsx`))).toBe(true);
    }
  });

  it("scans every subfolder of a platform recursively, at any depth", () => {
    for (const slug of SLUGS) {
      const scanned = files(path.join(ROOT, slug)).map((f) => path.relative(path.join(ROOT, slug), f).split(path.sep)[0]);
      expect(scanned).toContain("components");
    }
    // The walker itself descends: this very test file lives two levels below src/components.
    expect(files(path.resolve(ROOT, "..")).some((f) => f.endsWith(path.join("shared", "types.ts")))).toBe(true);
  });
  it("the registry maps every platform to its own folder", () => {
    const code = readFileSync(path.join(ROOT, "registry.tsx"), "utf8");
    for (const slug of SLUGS) expect(code).toContain(`from "./${slug}/components/${slug}-workspace"`);
  });

  it("detects a cross-platform import (guard self-check)", () => {
    const fake = path.join(ROOT, "tiktok", "fake.tsx");
    const spec = specifiers('import { YouTubeShortsWorkspace } from "../youtube-shorts/youtube-shorts-workspace";')[0]!;
    expect(path.relative(ROOT, target(fake, spec)!).split(path.sep)[0]).toBe("youtube-shorts");
    const alias = specifiers('import x from "@/components/creative-studio/platforms/medium/components/medium-workspace";')[0]!;
    expect(path.relative(ROOT, target(fake, alias)!).split(path.sep)[0]).toBe("medium");
    const nested = path.join(ROOT, "tiktok", "components", "deep", "fake.tsx");
    const nestedSpec = specifiers('import { y } from "../../../youtube-shorts/components/youtube-shorts-workspace";')[0]!;
    expect(path.relative(ROOT, target(nested, nestedSpec)!).split(path.sep)[0]).toBe("youtube-shorts");
  });
});
