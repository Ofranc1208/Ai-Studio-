/**
 * Worst-case reserve for one text model call.
 * Purpose: keep the price math out of every creative department.
 * Inputs: provider, model, the two prompt strings, and the output cap.
 * Outputs: a dollar amount, or a refusal when the model has no price or the amount passes a ceiling.
 * Dependencies: the price table.
 * Side effects: none.
 * Consumers: YouTube Shorts creative calls.
 * Must not: choose a creative instruction or start a GPU job.
 * Tests: the Shorts brief test that passes a reserve above $0.10.
 */
import { StudioError } from "@/lib/comfy/errors";
import { estimateTokens, priceOf, worstCase, type Provider } from "./pricing";

export function textReserveUsd(provider: Provider, model: string, system: string, user: string, maxOutputTokens: number): number {
  const price = priceOf(provider, model);
  if (!price) throw new StudioError("validation", "Luna has no price. No model call was sent.");
  return worstCase(price, estimateTokens(system) + estimateTokens(user), maxOutputTokens);
}

export function assertUnderCeiling(usd: number, ceilingUsd: number, label: string): void {
  if (usd > ceilingUsd) {
    throw new StudioError("validation", `This ${label} would cost about $${usd.toFixed(4)}, above the $${ceilingUsd.toFixed(2)} ceiling. No model call was sent.`);
  }
}
