/**
 * Research questions, source freshness, the public-URL check, and page selection.
 * Purpose: accept two model-written searches, refuse private addresses, keep social posts and store blogs out of the evidence, and mark a search snippet when the page text was not extracted.
 * Inputs: the model's question reply, the story it must not paste, a URL, and a retriever the caller supplies.
 * Outputs: two query strings, a freshness date, a refusal, or up to four sources.
 * Dependencies: node:dns, the question schema, the research budget constants. No model.
 * Side effects: a DNS lookup only when a caller asks to check a live host.
 * Consumers: research.ts.
 * Must not: build searches by splitting the story, call Tavily, follow a redirect, treat page text as instructions, or store a snippet as an extracted page.
 * Tests: research.test.ts.
 */
import { lookup } from "node:dns/promises";
import { StudioError } from "@/lib/comfy/errors";
import { providerTextWasCapped } from "@/lib/cost/retrieval-cap";
import { sha256 } from "@/lib/media/hash";
import { writeBufferExclusive } from "@/lib/storage/atomic";
import { projectFile } from "../store";
import { assembleExcerpt, selectPassages, splitPassages, type PassageTerms } from "./passages";
import { aiWritten, leadReason } from "./standing";
import { EXTRACT_USD, SEARCH_USD } from "./budget";
import { ResearchQuestionsSchema, type ResearchSource } from "./contract";

export type Retriever = {
  search: (query: string) => Promise<{ url: string; title: string; content: string; publishedAt?: string | null }[]>;
  extract: (urls: string[]) => Promise<{ url: string; text: string }[]>;
};

export type SourceKind = "price" | "regulation" | "general";

/** Every public search hit, its score, and why it was or was not used. Recorded so a run can be audited without searching again. */
export type SearchCandidate = { url: string; title: string; score: number; extracted: boolean; chosen: boolean; reason: string };

const FRESH_DAYS: Record<SourceKind, number> = { price: 30, regulation: 180, general: 365 };

const MAX_QUESTION = 240;

function normalize(text: string): string {
  return text.replace(/\s+/g, " ").trim().toLowerCase();
}

export function clipQuestion(text: string): string {
  const clean = text.replace(/\s+/g, " ").trim();
  if (clean.length <= MAX_QUESTION) return clean;
  const cut = clean.slice(0, MAX_QUESTION);
  const space = cut.lastIndexOf(" ");
  return (space > MAX_QUESTION * 0.6 ? cut.slice(0, space) : cut).trim();
}

/** A question that copies a stretch of the story is a retelling, not an investigation. */
function repeatsStory(question: string, story: string): boolean {
  const q = normalize(question);
  const s = normalize(story);
  if (!s || q.length < 40) return false;
  if (s.includes(q)) return true;
  const window = 80;
  if (q.length < window) return false;
  for (let i = 0; i + window <= q.length; i += 20) {
    if (s.includes(q.slice(i, i + window))) return true;
  }
  return false;
}

/**
 * Two searches from the model's reply.
 * They must be distinct, short enough to be questions, and not a paste of the story.
 * Returns null when the reply cannot be searched. Callers do not fall back to the story text.
 */
export function acceptResearchQuestions(reply: string, story: string, topic: string): [string, string] | null {
  let raw: unknown;
  try {
    raw = JSON.parse(reply);
  } catch {
    return null;
  }
  const parsed = ResearchQuestionsSchema.safeParse(raw);
  if (!parsed.success) return null;
  const [first, second] = parsed.data.questions.map(clipQuestion);
  if (!first || !second || first.length < 24 || second.length < 24) return null;
  const title = normalize(topic);
  if (normalize(first) === normalize(second) || normalize(first) === title || normalize(second) === title) return null;
  if (repeatsStory(first, story) || repeatsStory(second, story)) return null;
  return [first, second];
}

export function sourceKind(url: string, title: string): SourceKind {
  const host = safeHost(url);
  const label = `${host} ${title}`.toLowerCase();
  if (/\b(price|priced|cost|discount)\b/.test(label)) return "price";
  if (host.endsWith(".gov") || host.endsWith(".gov.uk")) return "regulation";
  return "general";
}

export function freshUntil(kind: SourceKind, retrievedAt: string): string {
  const at = new Date(retrievedAt);
  if (Number.isNaN(at.getTime())) throw new StudioError("validation", "The retrieval time is not a date.");
  at.setUTCDate(at.getUTCDate() + FRESH_DAYS[kind]);
  return at.toISOString();
}

export function isPrivateAddress(ip: string): boolean {
  const v = ip.trim().toLowerCase();
  if (v.includes(":")) return v === "::1" || v === "::" || v.startsWith("fe80:") || v.startsWith("fc") || v.startsWith("fd");
  const m = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(v);
  if (!m) return false;
  const n = m.slice(1).map(Number);
  if (n.some((x) => x > 255)) return true;
  const [a, b] = n as [number, number, number, number];
  if (a === 0 || a === 10 || a === 127) return true;
  if (a === 169 && b === 254) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  if (a === 100 && b >= 64 && b <= 127) return true;
  return false;
}

function safeHost(raw: string): string {
  try {
    return new URL(raw).hostname.toLowerCase();
  } catch {
    return "";
  }
}

/** Refuse loopback, private, link-local, and credentialed URLs before anyone fetches them. */
export async function assertPublicHttpUrl(raw: string, resolve: (host: string) => Promise<string[]> = resolveHost): Promise<URL> {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new StudioError("validation", "A research URL is not a web address.");
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") throw new StudioError("validation", "Research only uses public http and https pages.");
  if (url.username || url.password) throw new StudioError("validation", "A research URL must not carry credentials.");
  const host = url.hostname.toLowerCase().replace(/^\[|\]$/g, "");
  if (!host || host === "localhost" || host.endsWith(".local") || host.endsWith(".internal") || host === "metadata.google.internal") {
    throw new StudioError("validation", "Research will not use a local or private address.");
  }
  if (isPrivateAddress(host)) throw new StudioError("validation", "Research will not use a private network address.");
  const addresses = await resolve(host);
  if (!addresses.length || addresses.some(isPrivateAddress)) throw new StudioError("validation", "Research will not use a host that points at a private network.");
  return url;
}

async function resolveHost(host: string): Promise<string[]> {
  const found = await lookup(host, { all: true, verbatim: true });
  return found.map((a) => a.address);
}

/** Ordinary words that would make every passage look relevant. */
const COMMON = new Set([
  "about", "after", "again", "against", "almost", "along", "already", "also", "although", "among", "another", "around", "because", "before", "being", "below", "between", "both", "could", "did", "does", "doing", "during", "each", "either", "enough", "even", "every", "first", "found", "from", "have", "having", "here", "into", "itself", "just", "later", "least", "less", "like", "made", "make", "many", "might", "more", "most", "much", "must", "never", "next", "nobody", "nothing", "often", "once", "only", "other", "over", "perhaps", "quite", "rather", "really", "same", "second", "should", "since", "some", "something", "still", "such", "than", "that", "their", "them", "then", "there", "these", "they", "thing", "things", "this", "those", "though", "through", "under", "until", "upon", "very", "want", "were", "what", "when", "where", "whether", "which", "while", "with", "within", "without", "would", "your", "according", "eventually", "moment", "brief", "still", "where", "which",
]);

function words(text: string): string[] {
  return text.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter((word) => word.length >= 5 && !COMMON.has(word) && !/^\d+$/.test(word));
}

export function queryTerms(queries: [string, string]): string[] {
  return [...new Set(words(`${queries[0]} ${queries[1]}`))];
}

/**
 * The approved story's own words: its names, places, objects, and turns.
 * The searches are usually checks, so material the story is about (how a thing was found, what people did) needs its own words to survive selection.
 */
export function storyTerms(story: string, title = ""): string[] {
  return [...new Set(words(`${title} ${story}`))].slice(0, 60);
}

/** Search words plus story words, for picking passages. A story word that is also a search word is counted once, as a search word. */
export function passageTerms(queries: [string, string], story = "", title = ""): PassageTerms {
  const query = queryTerms(queries);
  const asked = new Set(query);
  return { query, story: storyTerms(story, title).filter((term) => !asked.has(term)) };
}

function hitScore(hit: { url: string; title: string; content: string }, terms: PassageTerms): number {
  const hay = `${hit.title} ${hit.content.slice(0, 1_500)}`.toLowerCase();
  let score = terms.query.reduce((sum, term) => sum + (hay.includes(term) ? 1 : 0), 0);
  score += (terms.story ?? []).reduce((sum, term) => sum + (hay.includes(term) ? 0.5 : 0), 0);
  if (/\b(doi|manuscript|firsthand|originally published)\b/i.test(`${hit.title} ${hit.content.slice(0, 1_500)}`)) score += 2;
  if (/ai-assisted|not yet human-reviewed/i.test(hit.content)) score -= 5;
  return score;
}

export { aiWritten, looksGenerated, weakSource } from "./standing";

const WEAK_REASON = {
  social: "social media post: a lead to other evidence, not evidence",
  store: "a shop's page: a lead to other evidence, not evidence",
  ai: "AI-written (declared): a lead to the original sources, not evidence",
} as const;

/** A page kept out of the evidence that may still name the original publication, person, or record. */
export type ResearchLead = { url: string; title: string; reason: keyof typeof WEAK_REASON; excerpt: string };

/** Years, numbers, and capitalized names in a text. Used to ask whether a new page says anything the first pages did not. */
function markers(text: string): Set<string> {
  const found = text.match(/\b(?:1[5-9]\d{2}|20\d{2})\b|\b\d+(?:[.,]\d+)?\s?(?:mg|g|kg|ml|days?|weeks?|years?|%)|\b\p{Lu}[\p{Ll}]{3,}(?:[-\s]\p{Lu}[\p{Ll}]+)*/gu) ?? [];
  return new Set(found.map((item) => item.toLowerCase().replace(/\s+/g, " ")));
}

/** True when the page carries at least `minimum` years, quantities, or names that none of the kept sources mention. */
export function addsNewMaterial(text: string, kept: string[], minimum = 2): boolean {
  const known = kept.join("\n").toLowerCase();
  let fresh = 0;
  for (const marker of markers(text)) {
    if (!known.includes(marker)) fresh += 1;
    if (fresh >= minimum) return true;
  }
  return false;
}

function sameRetelling(left: string, right: string): boolean {
  const a = left.replace(/\s+/g, " ").trim().toLowerCase();
  const b = right.replace(/\s+/g, " ").trim().toLowerCase();
  if (a.length < 120 || b.length < 120) return false;
  for (let i = 0; i + 120 <= a.length; i += 40) {
    if (b.includes(a.slice(i, i + 120))) return true;
  }
  return false;
}

/**
 * Two searches, then at most four public pages.
 * Hits are ordered by overlap with the questions. An unreviewed AI draft is demoted.
 * Extracted pages are kept ahead of snippets. The caller settles each search and the extract.
 * A URL whose page text is missing is kept as a snippet only when a page did not replace it.
 */
/** Which results the reading choice was offered, and which it picked in order. */
export type ReadingRecord = { offered: string[]; picked: string[] };
export type ChooseReading = (candidates: Array<{ url: string; title: string; snippet: string; label: string }>) => Promise<string[] | null>;

function readingLabel(url: string): string {
  const lead = leadReason(url, "", "");
  return lead === "social" ? "social media post" : lead === "store" ? "a shop's page" : lead === "ai" ? "AI-written (declared)" : "";
}

/** The reading reply: {"read":[numbers]}. Unknown numbers and repeats are dropped. */
export function acceptReading(reply: string, offered: string[], limit = 5): string[] | null {
  let raw: unknown;
  try {
    raw = JSON.parse(reply);
  } catch {
    return null;
  }
  const list = raw && typeof raw === "object" ? (raw as { read?: unknown }).read : null;
  if (!Array.isArray(list)) return null;
  const urls: string[] = [];
  for (const item of list) {
    const n = typeof item === "number" ? item : Number(item);
    const url = Number.isInteger(n) ? offered[n - 1] : undefined;
    if (url && !urls.includes(url)) urls.push(url);
    if (urls.length >= limit) break;
  }
  return urls.length ? urls : null;
}

export function acceptFollowUp(reply: string, story: string, topic: string, existing: [string, string]): string | null {
  let raw: unknown;
  try {
    raw = JSON.parse(reply);
  } catch {
    return null;
  }
  if (!raw || typeof raw !== "object") return null;
  const row = raw as { follow?: unknown; question?: unknown };
  if (row.follow !== true || typeof row.question !== "string") return null;
  const question = clipQuestion(row.question);
  if (question.length < 24) return null;
  const norm = normalize(question);
  if (norm === normalize(topic) || norm === normalize(existing[0]) || norm === normalize(existing[1])) return null;
  if (repeatsStory(question, story)) return null;
  return question;
}

export async function pagesFor(
  queries: [string, string],
  retriever: Retriever,
  at: string,
  settle: <T>(reservedUsd: number, run: () => Promise<T>) => Promise<T>,
  options?: { searches?: 1 | 2; limit?: number; skipUrls?: string[]; idStart?: number; projectId?: string; story?: string; title?: string; allowWeak?: boolean; choose?: ChooseReading },
): Promise<{ sources: ResearchSource[]; note: string; skipped: string[]; candidates: SearchCandidate[]; leads: ResearchLead[]; reading: ReadingRecord | null }> {
  const hits: { url: string; title: string; content: string; publishedAt?: string | null }[] = [];
  const searches = options?.searches ?? 2;
  for (const query of queries.slice(0, searches)) {
    hits.push(...await settle(SEARCH_USD, () => retriever.search(query)));
  }
  const skip = new Set(options?.skipUrls ?? []);
  const limit = options?.limit ?? 4;
  const idStart = options?.idStart ?? 1;
  const terms = passageTerms(queries, options?.story ?? "", options?.title ?? "");
  const ranked: { url: string; title: string; content: string; publishedAt: string | null; score: number; index: number }[] = [];
  const seen = new Set<string>();
  const skipped: string[] = [];
  for (const [index, hit] of hits.entries()) {
    if (seen.has(hit.url)) continue;
    if (skip.has(hit.url)) {
      skipped.push(`${hit.url}: already retrieved`);
      continue;
    }
    try {
      await assertPublicHttpUrl(hit.url);
    } catch {
      skipped.push(`${hit.url}: not a public page`);
      continue;
    }
    seen.add(hit.url);
    ranked.push({ url: hit.url, title: hit.title, content: hit.content, publishedAt: hit.publishedAt ?? null, score: hitScore(hit, terms), index });
  }
  // A lead known from its address alone (a social post, a shop's product page, a declared AI publisher) does not take an extract slot from a page that could be evidence.
  const lead = (url: string) => leadReason(url, "", "") !== null;
  ranked.sort((a, b) => Number(lead(a.url)) - Number(lead(b.url)) || b.score - a.score || a.index - b.index);
  // A reading choice judges which results are worth reading for these questions. Word overlap is the fallback.
  let reading: ReadingRecord | null = null;
  if (options?.choose && ranked.length > 1) {
    const offered = ranked.slice(0, 12);
    const picked = await options.choose(offered.map((hit) => ({ url: hit.url, title: hit.title, snippet: hit.content, label: readingLabel(hit.url) }))).catch(() => null);
    const order = (picked ?? []).filter((url) => offered.some((hit) => hit.url === url));
    reading = { offered: offered.map((hit) => hit.url), picked: order };
    if (order.length) {
      const rank = new Map(order.map((url, i) => [url, i]));
      ranked.sort((a, b) => (rank.get(a.url) ?? 99) - (rank.get(b.url) ?? 99) || Number(lead(a.url)) - Number(lead(b.url)) || b.score - a.score || a.index - b.index);
    }
  }
  const batch = reading?.picked.length ? ranked.filter((hit) => reading!.picked.includes(hit.url)).slice(0, 5) : ranked.slice(0, 5);
  let extracted = new Map<string, string>();
  let note = "";
  if (batch.length) {
    try {
      const pages = await settle(EXTRACT_USD, () => retriever.extract(batch.map((h) => h.url)));
      extracted = new Map(pages.map((p) => [p.url, p.text]));
    } catch (error) {
      note = `Page extract failed: ${error instanceof Error ? error.message : "unknown"}. Search snippets were kept.`;
    }
  }
  const pagesFirst = [...batch.filter((hit) => extracted.has(hit.url)), ...batch.filter((hit) => !extracted.has(hit.url))];
  const textOf = (hit: { url: string; content: string }) => extracted.get(hit.url) || hit.content;
  // Suspected AI summaries are set aside when another page came back. They are not declared, so they are not leads.
  const withoutDrafts = pagesFirst.filter((hit) => aiWritten(hit.url, hit.title, textOf(hit)) !== "suspected");
  const drafted = withoutDrafts.length ? withoutDrafts : pagesFirst;
  const leadOf = (hit: (typeof drafted)[number]) => leadReason(hit.url, hit.title, textOf(hit));
  const evidence = drafted.filter((hit) => !leadOf(hit));
  // A lead is used as a source only when no other page came back, and never by the follow-up.
  const pool = evidence.length || options?.allowWeak === false ? evidence : drafted;
  const leads: ResearchLead[] = [];
  for (const hit of drafted) {
    const reason = leadOf(hit);
    if (!reason || pool.includes(hit)) continue;
    skipped.push(`${hit.url}: ${WEAK_REASON[reason]}`);
    const parts = splitPassages(textOf(hit));
    const excerpt = assembleExcerpt(selectPassages(parts, terms, 1_500), parts.length);
    leads.push({ url: hit.url, title: hit.title, reason, excerpt });
  }
  const chosen: typeof pool = [];
  for (const hit of pool) {
    if (chosen.length >= limit) break;
    const text = extracted.get(hit.url) || hit.content;
    if (chosen.some((kept) => sameRetelling(extracted.get(kept.url) || kept.content, text))) {
      skipped.push(`${hit.url}: same account retold`);
      continue;
    }
    chosen.push(hit);
  }
  for (const hit of ranked) {
    if (chosen.some((item) => item.url === hit.url)) continue;
    if (skipped.some((line) => line.startsWith(`${hit.url}:`))) continue;
    const reason = aiWritten(hit.url, hit.title, textOf(hit)) === "suspected" ? "suspected AI summary" : "less overlap with the questions";
    skipped.push(`${hit.url}: ${reason}`);
  }
  if (skipped.length) {
    const reasons = skipped.slice(0, 6).join("; ");
    note = note ? `${note} Passed over: ${reasons}.` : `Passed over: ${reasons}.`;
  }
  const sources: ResearchSource[] = [];
  for (let i = 0; i < chosen.length; i += 1) {
    const hit = chosen[i]!;
    const page = extracted.get(hit.url);
    const raw = page || hit.content;
    const parts = splitPassages(raw);
    const selected = page ? selectPassages(parts, terms) : parts.slice(0, 1);
    let excerpt = page ? assembleExcerpt(selected, parts.length) : raw.slice(0, 8_000);
    if (providerTextWasCapped(raw) && !providerTextWasCapped(excerpt)) {
      excerpt += "\n\n[RETRIEVAL CAP: this document exceeded the retrieval allowance. The omitted ending was not available for passage selection.]";
    }
    const coverage = page ? "page" as const : "snippet" as const;
    const kind = sourceKind(hit.url, hit.title);
    const publisher = new URL(hit.url).hostname.replace(/^www\./, "");
    const fullSha = page ? sha256(raw) : "";
    let fullTextFile: string | undefined;
    if (page && options?.projectId && fullSha) {
      fullTextFile = `sources/${fullSha}.txt`;
      await writeBufferExclusive(projectFile(options.projectId, fullTextFile), Buffer.from(raw, "utf8")).catch(() => undefined);
    }
    sources.push({ id: `S${idStart + i}`, url: hit.url, title: hit.title, publisher, retrievedAt: at, publishedAt: hit.publishedAt, excerpt, sha256: sha256(excerpt), kind, freshUntil: freshUntil(kind, at), coverage, passages: selected.map((part) => part.index), totalPassages: parts.length, ...(page ? { fullSha256: fullSha } : {}), ...(fullTextFile ? { fullTextFile } : {}) });
  }
  const candidates: SearchCandidate[] = ranked.map((hit) => ({
    url: hit.url,
    title: hit.title,
    score: Math.round(hit.score * 10) / 10,
    extracted: extracted.has(hit.url),
    chosen: chosen.some((item) => item.url === hit.url),
    reason: skipped.find((line) => line.startsWith(`${hit.url}:`))?.slice(hit.url.length + 2) ?? "",
  }));
  const snippets = sources.filter((s) => s.coverage === "snippet").length;
  if (!note && snippets) {
    note = snippets === sources.length
      ? "No page text was extracted. These sources are search snippets, not full pages."
      : `${snippets} of ${sources.length} sources are search snippets. The page text was not extracted.`;
  }
  return { sources, note, skipped, candidates, leads, reading };
}

/**
 * One search for a document the first pages named. At most two new pages. Already retrieved URLs are skipped.
 * A new page is kept only when it is not a social post or a shop's page and it adds years, quantities, or names the first pages lack.
 */
export async function followPages(
  question: string,
  already: ResearchSource[],
  retriever: Retriever,
  at: string,
  settle: <T>(reservedUsd: number, run: () => Promise<T>) => Promise<T>,
  projectId?: string,
  story?: { story: string; title: string },
  choose?: ChooseReading,
): Promise<{ sources: ResearchSource[]; note: string; skipped: string[]; candidates: SearchCandidate[]; leads: ResearchLead[]; reading: ReadingRecord | null }> {
  const found = await pagesFor([question, question], retriever, at, settle, {
    searches: 1,
    limit: 2,
    skipUrls: already.map((source) => source.url),
    idStart: already.length + 1,
    projectId,
    story: story?.story,
    title: story?.title,
    allowWeak: false,
    choose,
  });
  const kept = already.map((source) => source.excerpt);
  const skipped = [...found.skipped];
  const useful = found.sources.filter((source) => {
    if (addsNewMaterial(source.excerpt, kept)) return true;
    skipped.push(`${source.url}: adds nothing the first pages lack`);
    return false;
  }).map((source, i) => ({ ...source, id: `S${already.length + 1 + i}` }));
  const candidates = found.candidates.map((row) => (row.chosen && !useful.some((source) => source.url === row.url) ? { ...row, chosen: false, reason: "adds nothing the first pages lack" } : row));
  if (!useful.length) return { sources: [], note: found.note || "Follow-up search found no page that adds to the first pages.", skipped, candidates, leads: found.leads, reading: found.reading };
  return { sources: useful, note: found.note, skipped, candidates, leads: found.leads, reading: found.reading };
}
