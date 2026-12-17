/**
 * One model call for a suggestion, through the existing budget-guarded chat.
 * A failure is labeled. The reply body and any secret are not stored.
 */
import type { Scope } from "@/lib/cost/ledger";
import { chatFor, directorLlm, type Chat } from "@/lib/director/llm";
import { parsePicks, type Pick3 } from "./rank";

export type FallbackKind = "model-off" | "provider-error" | "budget-refusal" | "unusable-reply";

export type SuggestResult = {
  picks: Pick3[];
  source: "luna" | "match";
  unavailable?: string;
  /** Set when the picks came from the word match rather than a usable model reply. */
  fallback?: FallbackKind;
};

export function classifyFallback(error: unknown): "provider-error" | "budget-refusal" {
  const message = error instanceof Error ? error.message : String(error);
  if (/AI budget|Stopped before calling|could cost up to/i.test(message)) return "budget-refusal";
  return "provider-error";
}

export async function ask(scope: Scope, system: string, user: string, known: Set<string>, chat: Chat | null | undefined, fallback: () => Pick3[]): Promise<SuggestResult> {
  // null means the caller refused a live model. undefined still uses the actors job when it is configured.
  if (chat === null) return { picks: fallback(), source: "match", fallback: "model-off" };
  const llm = directorLlm("actors");
  const live = chat ?? (llm ? chatFor(llm, "actors", scope) : null);
  if (!live) return { picks: fallback(), source: "match", fallback: "model-off" };
  try {
    const picks = parsePicks(await live(system, user), known);
    if (picks.length) return { picks, source: "luna" };
    return { picks: fallback(), source: "match", fallback: "unusable-reply" };
  } catch (error) {
    return { picks: fallback(), source: "match", fallback: classifyFallback(error) };
  }
}
