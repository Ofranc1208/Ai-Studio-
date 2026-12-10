/**
 * The confirmed topic decision kept for one browser tab.
 * Purpose: a refresh sends the same decision id, so the same project opens again.
 * Inputs: the JSON string from sessionStorage.
 * Outputs: the decision, or null when the string is missing or not this shape.
 * Dependencies: none.
 * Side effects: none. decision-session.ts writes sessionStorage.
 * Consumers: start-project.tsx, start-project-files/decision-session.ts.
 * Must not: create a project, or treat the same topic words as the same decision.
 * Tests: decision-memory.test.ts.
 */

export const DECISION_STORAGE_KEY = "studio.creativeDecision.v1";

export type RememberedDecision = {
  brandId: string;
  source: string;
  topics: string[];
  pick: number;
  decisionId: string;
  projectId: string | null;
  solRecommendedId: string | null;
};

const DECISION_ID = /^[a-z0-9-]{8,80}$/;

export function parseRememberedDecision(raw: string | null): RememberedDecision | null {
  if (!raw) return null;
  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!value || typeof value !== "object") return null;
  const row = value as Record<string, unknown>;
  const topics = row.topics;
  if (typeof row.brandId !== "string" || typeof row.source !== "string") return null;
  if (typeof row.decisionId !== "string" || !DECISION_ID.test(row.decisionId)) return null;
  if (!Array.isArray(topics) || topics.length !== 3 || topics.some((t) => typeof t !== "string" || !t.trim())) return null;
  if (typeof row.pick !== "number" || row.pick < 0 || row.pick > 2) return null;
  if (row.projectId != null && typeof row.projectId !== "string") return null;
  if (row.solRecommendedId != null && typeof row.solRecommendedId !== "string") return null;
  return {
    brandId: row.brandId,
    source: row.source,
    topics: [topics[0] as string, topics[1] as string, topics[2] as string],
    pick: row.pick,
    decisionId: row.decisionId,
    projectId: typeof row.projectId === "string" ? row.projectId : null,
    solRecommendedId: typeof row.solRecommendedId === "string" ? row.solRecommendedId : null,
  };
}
