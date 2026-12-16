/**
 * Whether a retrieved page can be evidence.
 * Purpose: a social post or a shop's page may point to evidence, but a brief must not rest a claim on it.
 * Inputs: the page address and its text.
 * Outputs: "social", "store", or null.
 * Dependencies: none.
 * Side effects: none.
 * Consumers: retrieval.ts (selection) and brief.ts (the label the model sees).
 * Must not: judge a publisher by name, call a model, or fetch anything.
 * Tests: passages.test.ts.
 */

function hostOf(raw: string): string {
  try {
    return new URL(raw).hostname.toLowerCase();
  } catch {
    return "";
  }
}

const SOCIAL_HOSTS = /(^|\.)(facebook\.com|fb\.com|instagram\.com|tiktok\.com|twitter\.com|x\.com|threads\.net|pinterest\.[a-z.]+|linkedin\.com|reddit\.com|quora\.com|youtube\.com|youtu\.be|tumblr\.com)$/;

/**
 * A page that may point to evidence but is not evidence itself.
 * social: a post on a social platform. store: a shop's blog or a page that sells.
 * Decided from the address and the page's own selling signals, not from a list of disliked publishers.
 */
export function weakSource(url: string, text: string): "social" | "store" | null {
  const host = hostOf(url);
  if (SOCIAL_HOSTS.test(host)) return "social";
  let path = "";
  try {
    path = new URL(url).pathname.toLowerCase();
  } catch {
    path = "";
  }
  const head = text.slice(0, 20_000);
  const selling = [
    /add to (cart|bag|basket)/i,
    /\bshop now\b/i,
    /free shipping/i,
    /subscribe (&|and) save/i,
    /\bbuy now\b/i,
    /\bcheckout\b/i,
    /\$\d+\.\d{2}/,
    /\bpromo code\b|\bdiscount code\b/i,
  ].filter((signal) => signal.test(head)).length;
  // /blogs/news/ is the default blog address of a hosted shop.
  if (/^\/blogs\/news\//.test(path)) return "store";
  if (/\/blogs\/[^/]+\/[^/]+/.test(path) && selling >= 1) return "store";
  if (/\/(products?|collections|shop)\//.test(path)) return "store";
  if (selling >= 3) return "store";
  return null;
}
