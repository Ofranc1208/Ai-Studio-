/**
 * Classifies a thrown creative-studio failure.
 * Owns the wording that distinguishes budget, knowledge, configuration, provider, and internal failures.
 * Inputs: an unknown thrown value. Output: a reason and a short note safe to show in the UI.
 * Dependencies: StudioError, ProviderRejected.
 * Side effects: none. Does not call a model.
 * Consumers: discover.ts, evaluate.ts.
 * Must not describe every failure as the model being unreachable, and must not include credentials.
 * Tests: evaluate.test.ts, discover.test.ts.
 */
import { StudioError } from "@/lib/comfy/errors";
import { ProviderRejected } from "@/lib/cost/ledger";

export type CreativeFailureReason = "config" | "knowledge" | "budget" | "provider" | "internal";

export function classifyCreativeFailure(error: unknown): { reason: CreativeFailureReason; note: string } {
  if (error instanceof ProviderRejected) {
    return { reason: "provider", note: `The provider rejected the request before generating: ${clip(error.message)}` };
  }
  if (error instanceof StudioError) {
    const message = clip(error.message);
    if (/budget|could cost|stopped before calling/i.test(message)) return { reason: "budget", note: message };
    if (/could not be read|is missing|is empty|section is missing/i.test(message)) return { reason: "knowledge", note: message };
    if (/no known price|not configured|api key/i.test(message)) return { reason: "config", note: message };
    if (error.kind === "unreachable" || error.kind === "timeout" || /^(openai|gemini)\s+\d/i.test(message)) {
      return { reason: "provider", note: `The provider could not complete the request: ${message}` };
    }
    return { reason: "internal", note: message };
  }
  if (error instanceof Error) {
    const message = clip(error.message);
    if (/ENOENT|could not be read|is missing/i.test(message)) return { reason: "knowledge", note: message };
    if (/fetch failed|ECONNREFUSED|ENOTFOUND|network/i.test(message)) {
      return { reason: "provider", note: `The provider could not be reached: ${message}` };
    }
    return { reason: "internal", note: message };
  }
  return { reason: "internal", note: "The request failed before a result was produced." };
}

function clip(text: string): string {
  return text.replace(/\s+/g, " ").trim().slice(0, 400);
}
