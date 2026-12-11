/**
 * Topics already used for one brand, shared by Luna and Sol.
 * Inputs: brandId.
 * Output: up to 24 distinct sentences. Confirmed history comes first, then each project brief.topic for that brand.
 * Dependencies: topic-history.ts for the append-only log; projects/store.ts listProjects for live briefs.
 * Side effects: none. This reads only.
 * Consumers: discover.ts, evaluate.ts, inspire-files/brief.ts.
 * Must not: append history, call a model, or load creative protocols.
 * Tests: used-topics.test.ts. The log itself is topic-history.test.ts.
 */
import { listProjects } from "@/lib/projects/store";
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

function titleLine(topic: string, status: string): string {
  return `- ${topic.replace(/\s+/g, " ").trim()} (${status})`;
}

function confirmedTitle(row: TopicHistoryEntry, completed: boolean): string {
  const status = completed ? "completed production" : "owner-confirmed";
  return titleLine(row.topic, status);
}

/** Title-only history for Inspire. No full story text or recent-suggestion steering. */
export async function inspireHistoryBlock(brandId: string): Promise<string> {
  const confirmed = await listConfirmedTopics(brandId).then((l) => l.slice(0, 12));
  const confirmedKeys = new Set(confirmed.map((r) => normalizeTopicText(r.topic)));
  const projects = (await listProjects()).filter((p) => p.brandId === brandId);
  const completedIds = new Set(
    projects.filter((p) => p.renders?.some((r) => r.preview === false)).map((p) => p.id),
  );
  const lines: string[] = [];
  const seenProject = new Set<string>();
  for (const row of confirmed) {
    lines.push(confirmedTitle(row, completedIds.has(row.projectId)));
  }
  for (const p of projects) {
    const topic = p.brief?.topic?.replace(/\s+/g, " ").trim();
    if (!topic) continue;
    const key = normalizeTopicText(topic);
    if (!key || seenProject.has(key) || confirmedKeys.has(key)) continue;
    seenProject.add(key);
    const status = completedIds.has(p.id) ? "completed production" : "in progress";
    lines.push(titleLine(topic, status));
  }
  if (!lines.length) {
    return "ALREADY MADE FOR THIS BRAND (do not repeat the same story, the same discovery, or a substantially identical treatment; a different story on the same subject is welcome):\n(none yet)";
  }
  return `ALREADY MADE FOR THIS BRAND (do not repeat the same story, the same discovery, or a substantially identical treatment; a different story on the same subject is welcome):\n${lines.join("\n")}`;
}