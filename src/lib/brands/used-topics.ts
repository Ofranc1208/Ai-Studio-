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
import { listProjects } from "@/lib/projects/store";
import { normalizeTopicText, topicLinesForExplore } from "./topic-history";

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
