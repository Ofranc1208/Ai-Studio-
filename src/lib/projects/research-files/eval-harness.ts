/**
 * Offline comparison tools for Master Brief experiments.
 * Purpose: keep frozen packs, run injected arms, and report cost.
 * Must not: call a provider, write a canonical project brief, or score a result by length.
 */

export type EvidencePack = {
  id: string;
  subject: string;
  story: string;
  title: string;
  concern: string;
  brandContext: string;
  sources: { id: string; title: string; text: string }[];
  expectedDiscoveries: string[];
  pitfalls: string[];
};

export type ArmResult = {
  arm: string;
  text: string;
  chargedUsd: number;
  model: string;
  effort: string;
};

const WEIGHTS = {
  research: 25,
  discoveries: 25,
  creative: 20,
  story: 10,
  audience: 10,
  platform: 10,
} as const;

export function scoreWeights(): typeof WEIGHTS {
  return WEIGHTS;
}

export function loadPack(raw: unknown): EvidencePack {
  if (!raw || typeof raw !== "object") throw new Error("An evidence pack must be an object.");
  const pack = raw as EvidencePack;
  if (!pack.id || !pack.story || !pack.title || !Array.isArray(pack.sources) || !pack.sources.length) {
    throw new Error("An evidence pack needs an id, story, title, and at least one source.");
  }
  return pack;
}

/** Runs each arm on the same pack. The caller supplies the functions, so this file makes no network call. */
export async function executeCompare(pack: EvidencePack, arms: { name: string; run: (pack: EvidencePack) => Promise<ArmResult> }[]): Promise<ArmResult[]> {
  const results: ArmResult[] = [];
  for (const arm of arms) results.push(await arm.run(pack));
  return results;
}

/** Labels results A and B. The seed picks which arm is A so a reader does not know the order. */
export function blindPair(results: [ArmResult, ArmResult], seed: number): { A: ArmResult; B: ArmResult; key: Record<string, string> } {
  const swap = Math.abs(seed) % 2 === 1;
  const [A, B] = swap ? [results[1], results[0]] : results;
  return { A, B, key: { A: A.arm, B: B.arm } };
}

export function aggregate(rows: { winner: string; scores: number[]; factualRegressions: number }[]): {
  wins: Record<string, number>;
  average: number;
  median: number;
  worst: number;
  factualRegressions: number;
} {
  const wins: Record<string, number> = {};
  const scores = rows.flatMap((row) => row.scores);
  for (const row of rows) wins[row.winner] = (wins[row.winner] ?? 0) + 1;
  const sorted = [...scores].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  const median = sorted.length === 0 ? 0 : sorted.length % 2 ? sorted[mid]! : (sorted[mid - 1]! + sorted[mid]!) / 2;
  const average = scores.length ? scores.reduce((sum, score) => sum + score, 0) / scores.length : 0;
  return {
    wins,
    average,
    median,
    worst: sorted[0] ?? 0,
    factualRegressions: rows.reduce((sum, row) => sum + row.factualRegressions, 0),
  };
}

/** Planning figure only. It does not authorize the runs. */
export function estimateSuiteUsd(experiments = 6, usdEach = 2.3): number {
  return Math.round(experiments * usdEach * 100) / 100;
}
