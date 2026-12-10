/**
 * Browser storage for one Creative Studio decision.
 * Purpose: keep the confirmed decision in this tab so a refresh reopens it.
 * Inputs: a remembered decision, or nothing when the decision is cleared.
 * Outputs: the raw session string, or nothing.
 * Dependencies: decision-memory.ts for the key and the value shape. Parsing stays there.
 * Side effects: reads and writes sessionStorage.
 * Consumers: start-project.tsx.
 * Must not: parse the JSON, create a project, or call a model.
 */
import { DECISION_STORAGE_KEY, type RememberedDecision } from "@/lib/projects/start/decision-memory";

export function readDecisionRaw(): string {
  try { return sessionStorage.getItem(DECISION_STORAGE_KEY) ?? ""; }
  catch { return ""; }
}

export function writeDecision(value: RememberedDecision | null): void {
  try {
    if (!value) sessionStorage.removeItem(DECISION_STORAGE_KEY);
    else sessionStorage.setItem(DECISION_STORAGE_KEY, JSON.stringify(value));
  } catch {
    /* A private tab still works for this visit. Refresh will not restore it. */
  }
}
