/**
 * The technical ceiling on text kept from a search or extract.
 * Purpose: say when a document was cut, instead of dropping the ending silently.
 * Consumers: providers.ts and the research prompt.
 * Must not: decide which passage is relevant.
 */

export const RETRIEVAL_CHAR_CAP = 200_000;

export function capProviderText(text: string): string {
  if (text.length <= RETRIEVAL_CHAR_CAP) return text;
  return `${text.slice(0, RETRIEVAL_CHAR_CAP)}\n\n[RETRIEVAL CAP ${RETRIEVAL_CHAR_CAP} of ${text.length} characters. The rest of this document was not retrieved.]`;
}

export function providerTextWasCapped(text: string): boolean {
  return text.includes("[RETRIEVAL CAP ");
}
