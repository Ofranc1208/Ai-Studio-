/**
 * Production profiles: which format rules, subject rules and brand rules the
 * Director gets for one project. Text lives in docs/reference/PROFILES.md
 * (sections "## PROFILE <id>", "## RULES health-and-claims", "## BRAND <id>").
 * The writer gets only the sections that apply, not the whole file.
 */
import { readFile } from "node:fs/promises";
import path from "node:path";
import { approvedKnowledgeBlock } from "@/lib/brands/business-knowledge";

export const PROFILE_IDS = ["educational", "ugc-ad", "business-commercial", "cinematic-short", "product-demo", "story-ad"] as const;
export type ProfileId = (typeof PROFILE_IDS)[number];

const BRAND_DEFAULT_PROFILE: Record<string, ProfileId> = {
  zynava: "educational",
  biznuvita: "business-commercial",
  "the-last-guardian": "cinematic-short",
};

/** Longest final edited shot per profile. Shorts formats keep 3 s; a cinematic short may hold a performance longer. */
export const PROFILE_MAX_CUT_S: Record<ProfileId, number> = {
  educational: 3,
  "ugc-ad": 3,
  "business-commercial": 3,
  "cinematic-short": 6,
  "product-demo": 3,
  "story-ad": 3,
};

/** Brands whose content is health-adjacent by default (supplement prices, wellness business). */
const HEALTH_BRANDS = new Set(["zynava", "biznuvita"]);
const HEALTH_TOPIC = /\b(health|supplement|vitamin|mineral|nutrition|diet|medic|doctor|clinic|sleep|fatigue|tired|exhaust|energy|immune|weight|pain|disease|symptom|dose|pill|tablet|magnesium|iron|omega|protein)/i;

export function isProfileId(v: unknown): v is ProfileId {
  return typeof v === "string" && (PROFILE_IDS as readonly string[]).includes(v);
}

/** The owner's choice (project.style.profile) wins; otherwise the brand default; otherwise ugc-ad. */
export function resolveProfile(opts: { profile?: string | null; brandId?: string | null }): ProfileId {
  if (isProfileId(opts.profile)) return opts.profile;
  return BRAND_DEFAULT_PROFILE[opts.brandId ?? ""] ?? "ugc-ad";
}

export function healthRulesApply(brandId: string | null | undefined, topic = ""): boolean {
  return HEALTH_BRANDS.has(brandId ?? "") || HEALTH_TOPIC.test(topic);
}

/**
 * Text of one "## <heading>" section (heading line excluded), up to the next "## ".
 * With prefix, the first heading that starts with it (e.g. "0." for "## 0. HARD RULES [M]").
 */
export function mdSection(md: string, heading: string, prefix = false): string | null {
  const lines = md.split(/\r?\n/);
  const want = `## ${heading}`.toLowerCase();
  const start = lines.findIndex((l) => (prefix ? l.trim().toLowerCase().startsWith(want) : l.trim().toLowerCase() === want));
  if (start < 0) return null;
  const end = lines.findIndex((l, i) => i > start && /^##\s/.test(l));
  return lines.slice(start + 1, end < 0 ? undefined : end).join("\n").trim();
}

export async function profilesDoc(): Promise<string> {
  return readFile(path.join(process.cwd(), "docs", "reference", "PROFILES.md"), "utf8");
}

export type DirectorContext = { profile: ProfileId; maxCutS: number; health: boolean; brandId: string | null; text: string; brandRules: string };

/**
 * The project-specific part of the Director's system prompt: one profile, the
 * health rules only when they apply, and brand extras only for that brand.
 */
export async function directorContext(opts: { profile?: string | null; brandId?: string | null; topic?: string }, md?: string): Promise<DirectorContext> {
  const doc = md ?? (await profilesDoc());
  const profile = resolveProfile(opts);
  const maxCutS = PROFILE_MAX_CUT_S[profile];
  const brandId = opts.brandId?.trim() || null;
  const health = healthRulesApply(brandId, opts.topic);
  const healthText = health ? mdSection(doc, "RULES health-and-claims") : null;
  const brandText = brandId ? mdSection(doc, `BRAND ${brandId}`) : null;
  const supplement = brandId ? await approvedKnowledgeBlock(brandId) : null;
  const brandRules = [
    healthText ? `## SUBJECT RULES: health and claims\n${healthText}` : "",
    brandText ? `## BRAND RULES: ${brandId}\n${brandText}` : brandId ? "" : "## BRAND RULES\nNo brand: no CTA, no logo, no product claims unless the brief supplies them.",
    supplement ?? "",
  ].filter(Boolean).join("\n\n");
  const text = [
    `## PRODUCTION PROFILE: ${profile}\nMAX CUT for this production: ${maxCutS} s (write "MAX CUT: ${maxCutS}" in the PROJECT block).\n${mdSection(doc, `PROFILE ${profile}`) ?? ""}`,
    brandRules,
  ].filter(Boolean).join("\n\n");
  return { profile, maxCutS, health, brandId, text, brandRules };
}
