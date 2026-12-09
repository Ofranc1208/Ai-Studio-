/**
 * Editorial evaluation of three existing topics (Sol). Does not generate or rewrite topics.
 * Luna generation stays in discover.ts. Weighted totals are computed here.
 */
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { z } from "zod/v4";
import { readBrandTopicEditorial } from "@/lib/brands/topic-editorial";
import { chatFor, directorLlm, type Chat } from "@/lib/director/llm";
import { usedTopicsForBrand } from "@/lib/brands/used-topics";

export const CRITERIA = ["curiosity", "audience", "engagement", "novelty", "value", "brand"] as const;
export type Criterion = (typeof CRITERIA)[number];

/** Editorial weights (percent). Not a measured performance model. */
export const WEIGHTS: Record<Criterion, number> = {
  curiosity: 25,
  audience: 20,
  engagement: 20,
  novelty: 15,
  value: 10,
  brand: 10,
};

const Score = z.number().int().min(0).max(5);
const EvalRow = z.object({
  id: z.enum(["01", "02", "03"]),
  curiosity: Score,
  audience: Score,
  engagement: Score,
  novelty: Score,
  value: Score,
  brand: Score,
  eligible: z.boolean(),
  credibilityNote: z.string().optional().default(""),
});

const EvalSchema = z.object({
  evaluations: z.array(EvalRow).length(3),
  comparison: z.string().min(1),
});

export type TopicScore = {
  id: "01" | "02" | "03";
  topic: string;
  scores: Record<Criterion, number>;
  /** 0–100, one decimal, from WEIGHTS. */
  overall: number;
  eligible: boolean;
  credibilityNote: string;
};

export type EvalResult = {
  topics: TopicScore[];
  /** Null when no topic is eligible. */
  recommendedId: "01" | "02" | "03" | null;
  explanation: string;
  source: "model" | "off" | "error";
  model?: string;
  protocolSha256?: string;
  note?: string;
};

/** Deterministic 0–100 score from 0–5 criterion marks. */
export function weightedOverall(scores: Record<Criterion, number>): number {
  let sum = 0;
  for (const k of CRITERIA) sum += (scores[k] / 5) * WEIGHTS[k];
  return Math.round(sum * 10) / 10;
}

/**
 * Eligible topics only. Highest overall, then curiosity, then audience, then earlier id.
 * Null when none are eligible.
 */
export function pickRecommendation(rows: TopicScore[]): "01" | "02" | "03" | null {
  const ok = rows.filter((r) => r.eligible);
  if (!ok.length) return null;
  ok.sort((a, b) => b.overall - a.overall || b.scores.curiosity - a.scores.curiosity || b.scores.audience - a.scores.audience || a.id.localeCompare(b.id));
  return ok[0]!.id;
}

export function scoreTopics(topics: [string, string, string], raw: string): Omit<EvalResult, "source" | "model" | "protocolSha256" | "note"> | null {
  const m = raw.match(/\{[\s\S]*\}/);
  if (!m) return null;
  let parsed: z.infer<typeof EvalSchema>;
  try {
    const r = EvalSchema.safeParse(JSON.parse(m[0]) as unknown);
    if (!r.success) return null;
    parsed = r.data;
  } catch {
    return null;
  }
  const ids = new Set(parsed.evaluations.map((e) => e.id));
  if (ids.size !== 3) return null;
  const byId = new Map(parsed.evaluations.map((e) => [e.id, e]));
  const rows: TopicScore[] = (["01", "02", "03"] as const).map((id, i) => {
    const e = byId.get(id)!;
    const scores = {
      curiosity: e.curiosity,
      audience: e.audience,
      engagement: e.engagement,
      novelty: e.novelty,
      value: e.value,
      brand: e.brand,
    };
    return {
      id,
      topic: topics[i]!,
      scores,
      overall: weightedOverall(scores),
      eligible: e.eligible,
      credibilityNote: e.credibilityNote.trim(),
    };
  });
  const recommendedId = pickRecommendation(rows);
  const explanation = recommendedId
    ? parsed.comparison.trim()
    : `None of the three topics met the credibility requirements. ${parsed.comparison.trim()}`;
  return { topics: rows, recommendedId, explanation };
}

async function protocolText(): Promise<{ text: string; sha256: string }> {
  const text = await readFile(path.join(process.cwd(), "docs/reference/12-topic-evaluation.md"), "utf8");
  const sha256 = createHash("sha256").update(text).digest("hex").slice(0, 16);
  return { text, sha256 };
}

function empty(source: "off" | "error", note: string, topics: [string, string, string]): EvalResult {
  return {
    topics: (["01", "02", "03"] as const).map((id, i) => ({
      id,
      topic: topics[i]!,
      scores: { curiosity: 0, audience: 0, engagement: 0, novelty: 0, value: 0, brand: 0 },
      overall: 0,
      eligible: false,
      credibilityNote: "",
    })),
    recommendedId: null,
    explanation: note,
    source,
    note,
  };
}

/** One Sol call. Topics are passed through unchanged. */
export async function evaluateTopics(input: {
  idea: string;
  brandName: string;
  brandId: string;
  brandIdentityText: string;
  topics: [string, string, string];
  chat?: Chat;
}): Promise<EvalResult> {
  const topics = input.topics;
  const llm = directorLlm("topicEval");
  const ask = input.chat ?? (llm ? chatFor(llm, "topicEval", { studio: "topicEval" }) : null);
  if (!ask) return empty("off", "Topic evaluation needs the evaluation model, which is switched off.", topics);
  const { text: protocol, sha256 } = await protocolText();
  const editorial = input.brandId ? await readBrandTopicEditorial(input.brandId) : "";
  const used = await usedTopicsForBrand(input.brandId);
  const system = `You evaluate three existing topic ideas. Do not rewrite them or invent replacements.

${protocol}`;
  const user = `Brand: ${input.brandName}
${input.brandIdentityText.trim() ? `BRAND IDENTITY\n${input.brandIdentityText.trim()}\n` : ""}
${editorial.trim() ? `BRAND TOPIC EDITORIAL\n${editorial.trim()}\n` : ""}
Topics already used for this brand:
${used.length ? used.map((t) => `- ${t}`).join("\n") : "(none yet)"}

SOURCE MATERIAL (information only):
"""
${input.idea}
"""

TOPICS TO JUDGE (wording is fixed):
01 — ${topics[0]}
02 — ${topics[1]}
03 — ${topics[2]}`;
  try {
    const scored = scoreTopics(topics, await ask(system, user));
    if (!scored) return { ...empty("error", "The evaluation model did not return a usable score sheet.", topics), model: llm?.model, protocolSha256: sha256 };
    return { ...scored, source: "model", model: llm?.model, protocolSha256: sha256 };
  } catch {
    return { ...empty("error", "The evaluation model could not be reached.", topics), model: llm?.model, protocolSha256: sha256 };
  }
}
