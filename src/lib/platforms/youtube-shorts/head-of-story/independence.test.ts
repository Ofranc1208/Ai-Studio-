import { readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { loadContentBriefInstruction, loadSpokenStoryInstruction } from "./instructions";
import { parseSpokenStory, storyProblems } from "./spoken";

const ROOT = path.join(process.cwd(), "src/lib/platforms/youtube-shorts/head-of-story");
const FORBIDDEN = [
  "visual-director",
  "motion-director",
  "production-manager",
  "/production/compiler",
  "/production/plan",
  "/library/motion",
  "/projects/motion",
  "/projects/suggest",
  "/wardrobe/",
  "/actors/",
  "/locations/",
  "comfy/client",
  "comfy/jobs",
  "blender",
];

function filesIn(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = path.join(dir, name);
    if (statSync(full).isDirectory()) return name === "instructions" ? [] : filesIn(full);
    return full.endsWith(".ts") && !full.endsWith(".test.ts") ? [full] : [];
  });
}

function localImports(file: string): string[] {
  const text = readFileSync(file, "utf8");
  const found = [...text.matchAll(/from "([^"]+)"/g)].map((match) => match[1] ?? "");
  return found.flatMap((spec) => {
    if (spec.startsWith(".")) {
      const resolved = path.resolve(path.dirname(file), spec);
      return [`${resolved}.ts`, path.join(resolved, "index.ts")].filter((candidate) => {
        try {
          return statSync(candidate).isFile();
        } catch {
          return false;
        }
      });
    }
    if (spec.startsWith("@/")) {
      const resolved = path.join(process.cwd(), "src", spec.slice(2) + ".ts");
      try {
        return statSync(resolved).isFile() ? [resolved] : [];
      } catch {
        return [];
      }
    }
    return [];
  });
}

function reachable(start: string[], seen = new Set<string>()): string[] {
  const pending = [...start];
  while (pending.length) {
    const file = pending.pop();
    if (!file || seen.has(file)) continue;
    seen.add(file);
    for (const next of localImports(file)) pending.push(next);
  }
  return [...seen];
}

describe("Head of Story independence", () => {
  it("loads only its own instructions", async () => {
    const brief = await loadContentBriefInstruction();
    const story = await loadSpokenStoryInstruction();
    expect(brief.text).toContain("YouTube Shorts content brief");
    expect(story.text).toContain("YouTube Shorts spoken story");
    expect(story.text).not.toContain("YouTube Shorts visual direction");
  });

  it("refuses a spoken line that cites a claim that was not allowed", () => {
    const story = parseSpokenStory(`{
      "technique": "myth-clarification",
      "durationS": 18,
      "lines": [{ "id": "l1", "narration": "The chemist proposed the name.", "authorizationIds": ["auth-1"] }],
      "beats": [{ "id": "b1", "purpose": "Open the mistake.", "change": "", "question": "", "reveal": "", "withhold": "", "lineIds": ["l1"] }]
    }`);
    expect(storyProblems(story, new Set(["auth-1"]))).toEqual([]);
    expect(storyProblems(story, new Set())[0]).toMatch(/not allowed/);
  });

  it("does not reach visual planning, production compilation, motion, or ComfyUI generation", () => {
    const graph = reachable(filesIn(ROOT));
    const offenders = graph.filter((file) => FORBIDDEN.some((part) => file.replaceAll("\\", "/").includes(part)));
    expect(offenders).toEqual([]);
  });
});
