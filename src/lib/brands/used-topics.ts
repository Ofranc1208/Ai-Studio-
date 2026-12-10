/**
 * Topics already used for one brand, shared by Luna and Sol.
 * Inputs: brandId.
 * Output: up to 24 distinct sentences. Confirmed history comes first, then each project brief.topic for that brand.
 * Dependencies: topic-history.ts for the append-only log; projects/store.ts listProjects for live briefs.
 * Side effects: none. This reads only.
 * Consumers: discover.ts, evaluate.ts.
 * Must not: append history, call a model, or load creative protocols.
 * Tests: used-topics.test.ts. The log itself is topic-history.test.ts.
 */
import { readFile } from "node:fs/promises";
import { listProjects } from "@/lib/projects/store";
import { creativeStudioTracePath } from "@/lib/projects/start/trace";
import { listConfirmedTopics, normalizeTopicText, topicLinesForExplore, type TopicHistoryEntry } from "./topic-history";

export async function usedTopicsForBrand(brandId: string): Promise<string[]> {
  const seen = new Set<string>();
  const out: string[] = [];
  const add = (t: string) => {
    const key = normalizeTopicText(t);
    if (!key || seen.has(key)) return;
    seen.add(key);
    out.push(t.replace(/\s+/g, " ").trim());
  };
  for (const line of await topicLinesForExplore(brandId)) add(line);
  for (const p of await listProjects()) {
    if (p.brandId !== brandId) continue;
    if (p.brief?.topic?.trim()) add(p.brief.topic);
  }
  return out.slice(0, 24);
}

/** Last N inspire directions for one brand (newest first). Recent suggestions only — not a permanent ban list. */
export async function recentInspireDirections(brandId: string, limit = 2): Promise<string[]> {
  try {
    const text = await readFile(creativeStudioTracePath(), "utf8");
    const lines = text.trim().split("\n").filter(Boolean);
    const out: string[] = [];
    for (let i = lines.length - 1; i >= 0 && out.length < limit; i--) {
      const row = JSON.parse(lines[i]!) as { kind?: string; brandId?: string; direction?: unknown };
      if (row.kind !== "inspire" || row.brandId !== brandId) continue;
      if (typeof row.direction !== "string") continue;
      const direction = row.direction.replace(/\s+/g, " ").trim();
      if (direction) out.push(direction);
    }
    return out;
  } catch {
    return [];
  }
}

/** Last N explore rows for one brand (newest first). Recent suggestions only — not a permanent ban list. */
export async function recentExploreTopicSets(brandId: string, limit = 2): Promise<string[][]> {
  try {
    const text = await readFile(creativeStudioTracePath(), "utf8");
    const lines = text.trim().split("\n").filter(Boolean);
    const out: string[][] = [];
    for (let i = lines.length - 1; i >= 0 && out.length < limit; i--) {
      const row = JSON.parse(lines[i]!) as { kind?: string; brandId?: string; topics?: unknown };
      if (row.kind !== "explore" || row.brandId !== brandId) continue;
      if (!Array.isArray(row.topics)) continue;
      const topics = row.topics.filter((t): t is string => typeof t === "string").map((t) => t.replace(/\s+/g, " ").trim()).filter(Boolean);
      if (topics.length) out.push(topics);
    }
    return out;
  } catch {
    return [];
  }
}

function formatConfirmedRow(row: TopicHistoryEntry, completed: boolean): string {
  const status = completed ? "completed production" : "owner-confirmed";
  const bits = [`- ${row.topic} (${status})`];
  if (row.youtubeHeadline?.trim()) bits.push(`(YouTube: ${row.youtubeHeadline.trim()})`);
  return bits.join(" ");
}

/** Narrative block for Inspire me. Confirmed topics are not repeated as project rows. */
export async function inspireHistoryBlock(brandId: string): Promise<string> {
  const confirmed = await listConfirmedTopics(brandId).then((l) => l.slice(0, 12));
  const confirmedKeys = new Set(confirmed.map((r) => normalizeTopicText(r.topic)));
  const projects = (await listProjects()).filter((p) => p.brandId === brandId);
  const completedIds = new Set(
    projects.filter((p) => p.renders?.some((r) => r.preview === false)).map((p) => p.id),
  );
  const projectLines: string[] = [];
  const seenProject = new Set<string>();
  for (const p of projects) {
    const topic = p.brief?.topic?.replace(/\s+/g, " ").trim();
    if (!topic) continue;
    const key = normalizeTopicText(topic);
    if (!key || seenProject.has(key) || confirmedKeys.has(key)) continue;
    seenProject.add(key);
    const status = completedIds.has(p.id) ? "completed production" : "in progress";
    projectLines.push(`- ${topic} (${status})`);
  }
  const recentExplores = await recentExploreTopicSets(brandId, 2);
  const recentInspires = await recentInspireDirections(brandId, 2);
  const sections: string[] = [];
  if (confirmed.length) {
    sections.push(
      `Owner-confirmed topics (do not paraphrase these premises):\n${confirmed.map((row) => formatConfirmedRow(row, completedIds.has(row.projectId))).join("\n")}`,
    );
  }
  if (projectLines.length) {
    sections.push(`Other production topics for this brand:\n${projectLines.join("\n")}`);
  }
  if (recentInspires.length || recentExplores.length) {
    const blocks: string[] = ["Recent suggestions (not banned subjects — choose a different opportunity):"];
    if (recentInspires.length) {
      blocks.push(recentInspires.map((direction, i) => `Inspire suggestion ${i + 1}: ${direction}`).join("\n"));
    }
    if (recentExplores.length) {
      blocks.push(
        recentExplores
          .map((set, i) => `Explore suggestion set ${i + 1}:\n${set.map((t) => `- ${t}`).join("\n")}`)
          .join("\n\n"),
      );
    }
    sections.push(blocks.join("\n"));
  }
  if (!sections.length) return "No prior topics recorded for this brand yet.";
  return sections.join("\n\n");
}
