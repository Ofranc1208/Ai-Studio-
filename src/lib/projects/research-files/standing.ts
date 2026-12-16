/**
 * Whether a retrieved page can be evidence.
 * Purpose: a social post, a shop's page, or AI-written text may point to evidence, but a brief must not rest a claim on it
 * or count it as independent corroboration. It stays useful as a lead to the original publication, person, or record.
 * Inputs: the page address, its title, and its text.
 * Outputs: "social", "store", or null (weakSource); "confirmed", "suspected", or null (aiWritten).
 * Dependencies: none.
 * Side effects: none.
 * Consumers: retrieval.ts (selection) and brief.ts (the label the model sees).
 * Must not: call a model or fetch anything, or call a page AI-written because of one heading, an FAQ, or tidy formatting.
 *   A publisher is named only when it states that its articles are machine-written.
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

/**
 * Publishers that state on their own site that their articles are written by a language model.
 * This is a record of a declaration, not a judgment of quality. A page's own text can also declare it.
 */
const DECLARED_AI_PUBLISHERS = /(^|\.)(grokipedia\.com)$/;

const DECLARES_AI = [
  /\b(?:ai|machine)[- ]generated (?:article|content|summary|text|page|overview)\b/i,
  /\b(?:this|the) (?:article|page|content|summary|overview|answer) (?:was|is|has been) (?:written|generated|created|produced) (?:by|with|using) (?:an? )?(?:ai|artificial intelligence|language model|llm|grok|chatgpt|gpt|gemini|claude)\b/i,
  /\bfact[- ]checked by grok\b/i,
  /\bwritten by grok\b/i,
  /\bai[- ]assisted\b[^.\n]{0,60}\bnot (?:yet )?human[- ]reviewed\b/i,
  /\bgenerated (?:by|with) (?:chatgpt|gpt-\d|gemini|grok|an? ai)\b/i,
  // A publisher's disclosure that AI drafts or writes its articles.
  /\b(?:uses?|using) ai(?: tools?)? (?:for|to) (?:the )?(?:draft|drafting|write|writing)\b/i,
  /\bai(?: tools?)? (?:assists?|helps?) (?:with )?(?:the )?(?:drafting|writing)\b/i,
  /\b(?:drafted|written) (?:with|using|by) (?:the (?:help|assistance) of )?(?:ai|artificial intelligence)(?: tools?)?\b/i,
  // An encyclopedia or search answer box: "This answer was generated using AI. AI can make mistakes, so verify ..."
  /\bai can make mistakes,? so (?:verify|check|double-check)\b/i,
];

/** Two or more generated-summary signals near the top. One ordinary heading, an FAQ, or a takeaway list alone is not enough. */
export function looksGenerated(text: string): boolean {
  const head = text.slice(0, 3_000);
  const signals = [
    /key takeaways/i.test(head),
    /\bFAQs?\b/.test(head),
    head.split(/\n/).some((line) => line.trim() === "AI"),
    /sparkles/i.test(head),
    /ai[- ]generated|ai summary/i.test(head),
  ].filter(Boolean).length;
  return signals >= 2;
}

/**
 * confirmed: the page or its publisher says a model wrote it. It is a lead, never evidence.
 * suspected: several generated-summary signals, but no declaration. It cannot corroborate another source.
 * null: an ordinary page.
 */
export function aiWritten(url: string, title: string, text: string): "confirmed" | "suspected" | null {
  if (DECLARED_AI_PUBLISHERS.test(hostOf(url))) return "confirmed";
  const head = `${title}\n${text.slice(0, 6_000)}\n${text.slice(-3_000)}`;
  if (DECLARES_AI.some((pattern) => pattern.test(head))) return "confirmed";
  if (looksGenerated(text)) return "suspected";
  return null;
}

/** Why a page is a lead rather than evidence, or null when it can be evidence. */
export function leadReason(url: string, title: string, text: string): "social" | "store" | "ai" | null {
  const weak = weakSource(url, text);
  if (weak) return weak;
  return aiWritten(url, title, text) === "confirmed" ? "ai" : null;
}
