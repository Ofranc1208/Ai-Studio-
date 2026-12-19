/**
 * Paid AI model prices, USD per 1M tokens, standard tier, short context. One
 * table for every provider the studio calls. A model missing here has no known
 * price, and the budget guard refuses to call it (an unknown cost is never zero).
 *
 * Sources (read 2026-12-07):
 *  - OpenAI: https://developers.openai.com/api/docs/pricing
 *  - Google: https://ai.google.dev/gemini-api/docs/pricing (redirects to aistudio.google.com/docs/pricing)
 * Reasoning / thinking tokens are billed as output (Google states it; OpenAI's
 * usage counts reasoning inside output_tokens).
 */

export type Provider = "openai" | "gemini" | "tavily";
export type ModelPrice = {
  /** USD per 1M input tokens (text and image). */
  input: number;
  /** USD per 1M cached input tokens; null when the provider lists none (billed as input). */
  cachedInput: number | null;
  /** USD per 1M output tokens, reasoning/thinking included. */
  output: number;
  verifiedOn: string;
  note?: string;
};

export const PRICES: Record<Provider, Record<string, ModelPrice>> = {
  openai: {
    "gpt-6.3-astra": { input: 8, cachedInput: 0.4, output: 40, verifiedOn: "2026-12-17", note: "standard short-context rate, developers.openai.com/api/docs/pricing. Long-context rates apply only above 272,000 input tokens." },
    "gpt-6.2-astra": { input: 8, cachedInput: 0.4, output: 40, verifiedOn: "2026-12-09", note: "standard API rate, developers.openai.com/api/docs/pricing" },
    "gpt-6.2-sol": { input: 2, cachedInput: 0.1, output: 10, verifiedOn: "2026-12-07" },
    "gpt-6.1-terra": { input: 1, cachedInput: 0.05, output: 5, verifiedOn: "2026-12-07" },
    "gpt-6-luna": { input: 0.1, cachedInput: 0.01, output: 0.5, verifiedOn: "2026-12-07" },
  },
  tavily: {
    // docs.tavily.com credits page, read 2026-12-09. Basic search is 1 credit. Basic extract is 1 credit per 5 successful URLs.
    // One credit is $0.008 on pay-as-you-go. The studio records that price and does not turn pay-as-you-go on.
    // Reserved as one output token so the existing guard can price a flat credit.
    "search-basic": { input: 0, cachedInput: null, output: 8_000, verifiedOn: "2026-12-09", note: "1 credit = $0.008" },
    "extract-basic": { input: 0, cachedInput: null, output: 8_000, verifiedOn: "2026-12-09", note: "1 credit per 5 basic extracts = $0.008" },
  },
  gemini: {
    "gemini-3.5-flash-lite": { input: 0.3, cachedInput: 0.03, output: 2.5, verifiedOn: "2026-12-07" },
    "gemini-4-neon": { input: 3, cachedInput: 0.15, output: 15, verifiedOn: "2026-12-07" },
    // The page lists $0.50 / $9.00 through 2026-12-31 and $1.00 / $18.00 from 2027-01-01; the higher price is used so the guard never under-reserves.
    "gemini-3.8-flash-tts": { input: 1, cachedInput: null, output: 18, verifiedOn: "2026-12-07", note: "audio output: 25 tokens per second of audio" },
  },
};

/** Audio tokens per second of TTS output (Google's stated conversion). */
export const TTS_TOKENS_PER_SECOND = 25;
/** Input tokens assumed per attached image (a 768 px JPEG), deliberately on the high side. */
export const IMAGE_INPUT_TOKENS = 1_600;

export function priceOf(provider: Provider, model: string): ModelPrice | null {
  return PRICES[provider][model] ?? null;
}

/** Input-token estimate from text length: about 4 characters a token, rounded up by a third so reservations are never short. */
export function estimateTokens(text: string): number {
  return Math.ceil((text.length / 4) * 1.33);
}

export type Usage = { inputTokens: number; cachedInputTokens: number; outputTokens: number; reasoningTokens: number };

/** Exact cost from reported usage. Output includes reasoning for both providers (callers fold Gemini thoughts into outputTokens). */
export function costOf(price: ModelPrice, u: Usage): number {
  const cached = Math.min(u.cachedInputTokens, u.inputTokens);
  const cachedRate = price.cachedInput ?? price.input;
  return ((u.inputTokens - cached) * price.input + cached * cachedRate + u.outputTokens * price.output) / 1_000_000;
}

/** Worst case before the call: every input token uncached and the whole output cap used. */
export function worstCase(price: ModelPrice, inputTokens: number, maxOutputTokens: number): number {
  return (inputTokens * price.input + maxOutputTokens * price.output) / 1_000_000;
}
