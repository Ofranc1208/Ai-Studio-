/**
 * Luna response contract.
 * Owns the three-topic JSON parse, length limits, and near-duplicate rejection.
 * Inputs: the model's raw text. Output: exactly three distinct topic strings, or null.
 * Dependencies: topic-history normalizeTopicText.
 * Side effects: none. Does not call a model or load knowledge.
 * Consumers: discover.ts.
 * Must not rewrite a topic's meaning to force a third line.
 * Tests: discover.test.ts.
 */
import { z } from "zod/v4";
import { normalizeTopicText } from "@/lib/brands/topic-history";

const ExploreSchema = z.object({
  topics: z.array(z.string().min(1)).min(1).max(6),
});

export type ExploreResult = {
  topics: string[];
  source: "model" | "off" | "error";
  reason?: "off" | "config" | "knowledge" | "budget" | "provider" | "invalid" | "internal";
  model?: string;
  note?: string;
};

export const TOPIC_MIN = 12;
export const TOPIC_MAX = 280;

function clipTopic(value: string): string {
  return value.replace(/[ \t]+/g, " ").trim().slice(0, TOPIC_MAX);
}

function words(value: string): Set<string> {
  return new Set(value.toLowerCase().replace(/[^a-z0-9\s]/g, " ").split(/\s+/).filter((word) => word.length > 2));
}

export function tooSimilar(a: string, b: string): boolean {
  if (normalizeTopicText(a) === normalizeTopicText(b)) return true;
  const left = words(a);
  const right = words(b);
  if (left.size < 3 || right.size < 3) return false;
  let shared = 0;
  for (const word of left) if (right.has(word)) shared++;
  return shared / Math.min(left.size, right.size) >= 0.8;
}

export function distinctTopics(topics: string[]): string[] {
  const kept: string[] = [];
  for (const raw of topics) {
    const topic = clipTopic(raw);
    if (topic.length < TOPIC_MIN) continue;
    if (kept.some((existing) => tooSimilar(existing, topic))) continue;
    kept.push(topic);
    if (kept.length >= 3) break;
  }
  return kept;
}

export function parseExplore(raw: string): ExploreResult | null {
  const match = raw.match(/\{[\s\S]*\}/);
  if (!match) return null;
  try {
    const parsed = ExploreSchema.safeParse(JSON.parse(match[0]) as unknown);
    if (!parsed.success) return null;
    const topics = distinctTopics(parsed.data.topics);
    if (topics.length < 3) return null;
    return { topics: topics.slice(0, 3), source: "model" };
  } catch {
    return null;
  }
}
