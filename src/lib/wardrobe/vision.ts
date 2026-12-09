import { IMAGE_INPUT_TOKENS, priceOf } from "@/lib/cost/pricing";

/** Worst-case dollars to look at `images` with the studio's vision model. Text tokens are extra and small. */
export function visionCostUsd(images: number, outputTokensPerImage = 400): number {
  const price = priceOf("openai", "gpt-6-luna");
  if (!price) throw new Error("No price for the vision model.");
  const input = images * IMAGE_INPUT_TOKENS;
  const output = images * outputTokensPerImage;
  return (input * price.input + output * price.output) / 1_000_000;
}
