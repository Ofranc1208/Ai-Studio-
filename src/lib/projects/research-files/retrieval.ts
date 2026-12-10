/**
 * Research queries, source freshness, and the public-URL check.
 * Purpose: decide what to search, and refuse addresses that are not public web pages.
 * Inputs: the approved topic, the owner's original words, and a URL.
 * Outputs: two query strings, a freshness date, or a refusal.
 * Dependencies: node:dns. No model. No ledger.
 * Side effects: a DNS lookup only when a caller asks to check a live host.
 * Consumers: research.ts.
 * Must not: call Tavily, follow a redirect, or treat page text as instructions.
 * Tests: research.test.ts.
 */
import { lookup } from "node:dns/promises";
import { StudioError } from "@/lib/comfy/errors";
import { STORY_CONCEPT_MIN } from "@/lib/projects/start/text";

export type SourceKind = "price" | "regulation" | "general";

const FRESH_DAYS: Record<SourceKind, number> = { price: 30, regulation: 180, general: 365 };

function premiseSentence(story: string, headline: string): string {
  const head = headline.replace(/\s+/g, " ").trim().toLowerCase();
  const sentences = story
    .replace(/\s+/g, " ")
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 40 && s.toLowerCase() !== head);
  const picked = sentences[0] ?? "";
  if (picked.length <= 180) return picked;
  const cut = picked.slice(0, 180);
  const space = cut.lastIndexOf(" ");
  return (space > 80 ? cut.slice(0, space) : cut).trim();
}

/** Two searches, built before any request. The first is the subject. The second is the audience. */
export function researchQueries(topic: string, original: string): [string, string] {
  const headline = topic.replace(/\s+/g, " ").trim();
  const story = original.replace(/\s+/g, " ").trim();
  const extra = story && story.toLowerCase() !== headline.toLowerCase()
    ? (story.length >= STORY_CONCEPT_MIN ? premiseSentence(story, headline) : story)
    : "";
  const subject = [headline, extra].filter(Boolean).join(". ").slice(0, 240);
  if (subject.length < 12) throw new StudioError("validation", "The approved topic is too short to research.");
  return [
    `${subject}. Useful facts, definitions, and distinctions that are easy to miss.`,
    `${subject}. Common questions, misconceptions, and everyday situations people already recognize.`,
  ];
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
