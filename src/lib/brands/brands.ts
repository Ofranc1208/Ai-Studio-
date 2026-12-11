/** Brands the studio knows from day one. Anyone can add more from the New project screen. */
export type Brand = { id: string; name: string };

export const DEFAULT_BRANDS: Brand[] = [
  { id: "zynava", name: "Zynava" },
  { id: "biznuvita", name: "Biznuvita" },
  { id: "smart-repayouts", name: "Smart Repayouts" },
  { id: "the-last-guardian", name: "The Last Guardian" },
];

/** "Smart Repayouts" -> "smart-repayouts". Slice first so a cut cannot leave a trailing hyphen. */
export function brandSlug(name: string): string {
  return name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+/, "").slice(0, 40).replace(/-+$/g, "");
}

/** "some-brand_id" -> "Some Brand Id" (for a brand id that only appears on a project). */
export function brandTitle(id: string): string {
  return id.split(/[-_\s]+/).filter(Boolean).map((w) => w[0]!.toUpperCase() + w.slice(1)).join(" ");
}

/** Defaults first, then added brands, then any brand id that only a project mentions. No duplicates. */
export function mergeBrands(custom: Brand[], projectBrandIds: Array<string | null | undefined>): Brand[] {
  const out: Brand[] = [];
  const seen = new Set<string>();
  const add = (b: Brand) => { if (b.id && !seen.has(b.id)) { seen.add(b.id); out.push(b); } };
  DEFAULT_BRANDS.forEach(add);
  custom.forEach(add);
  for (const id of projectBrandIds) if (id) add({ id, name: brandTitle(id) });
  return out;
}

export function brandName(brands: Brand[], id: string | null | undefined): string {
  if (!id) return "No brand";
  return brands.find((b) => b.id === id)?.name ?? brandTitle(id);
}

/** A brand's rules: what the writer, the topic ideas and every prompt follow. */
export type BrandProfile = {
  id: string;
  name: string;
  whatItIs: string;
  audience: string;
  tone: string;
  doRules: string[];
  dontRules: string[];
  cta: string;
  colors: string;
  logoPath: string;
  /** How the brand name is said, for text-to-speech only (the script keeps the real spelling); "" = as written. */
  pronunciation?: string;
  /** "confirmed" = the owner checked it; "draft" = filled in by the studio or an AI, please confirm. */
  status: "confirmed" | "draft";
  updatedAt: string;
  /** For copy-research-prompt only; not invented by the app. */
  website?: string;
  ownerNotes?: string;
  geography?: string;
  businessResearch?: {
    status: "none" | "pending" | "approved";
    uploadedAt?: string;
    /** Set while a replacement file awaits review; approved knowledge may still be active. */
    pendingUploadedAt?: string;
    approvedAt?: string;
    approvedBy?: string;
    reportSha256?: string;
  };
};

const blank = (id: string, name: string): BrandProfile => ({ id, name, whatItIs: "", audience: "", tone: "", doRules: [], dontRules: [], cta: "", colors: "", logoPath: "", status: "draft", updatedAt: "" });

/** Starting profiles. Zynava comes from the rules the owner gave; the others are drafts to confirm. */
export const DEFAULT_PROFILES: Record<string, BrandProfile> = {
  zynava: {
    ...blank("zynava", "Zynava"),
    // Refined from zynava.com (read 2026-12-03): "Compare supplement prices before you buy".
    whatItIs: "A free price-comparison site, focused today on supplements: one search shows listed and sale prices, per-serving prices and published coupons from multiple retailers side by side, plus label guides and goal pages (Energy, Calm, Sleep & Rest, Active Years, Outdoors and more). No sign-up, no sponsored rankings. Zynava never sells anything itself; you buy from the retailer.",
    audience: "Curious adults. Many take supplements or are thinking about it; a story should also delight someone who is not shopping.",
    tone: "Friendly, clear and calm; label-first and practical, like a smart friend who checks the fine print. Short plain sentences, no hype, no fear.",
    doRules: [
      "Describe Zynava only as a free way to compare prices and offers across retailers",
      "Lead with the site's promise: same supplement, better price; we find the deals, you keep the savings",
      "Show the label details that matter: form, serving size, servings per container, price per serving",
      "Show real everyday moments: kitchen counter, phone in hand, bathroom shelf, store aisle",
      "Mention 'free to use' and 'no sponsored rankings' when it fits",
      "Keep every cut under 3 seconds and the picture constantly moving",
      "End with the CTA: find the best price at Zynava",
    ],
    dontRules: [
      "Never say or imply Zynava sells, ships, stocks or discounts products",
      "No 'buy now', 'shop now' or 'order from Zynava' wording",
      "No medical or health claims: educational guidance, not medical advice",
      "No made-up prices, savings numbers, retailer names or coupon codes",
      "No sponsored or 'best product' rankings",
    ],
    cta: "Find the best price at Zynava",
    colors: "#121e31 ink navy, #65ad16 leaf green, #ff8700 orange, #fffcf7 warm off-white page",
    logoPath: "public/brands/zynava-logo.png",
    pronunciation: "Zy-NAH-va",
    website: "https://zynava.com",
    geography: "United States",
    status: "confirmed",
  },
  biznuvita: { ...blank("biznuvita", "Biznuvita"), whatItIs: "Health and wellness education brand (draft, please confirm).", audience: "Adults who want simple, trustworthy health habits (draft, please confirm).", tone: "Warm, calm, evidence-first (draft, please confirm).", doRules: ["Explain one clear idea per video", "Cite only verified facts"], dontRules: ["No medical claims or promises of cures", "No hype"], cta: "" },
  "smart-repayouts": { ...blank("smart-repayouts", "Smart Repayouts"), whatItIs: "Personal-finance brand about repayments and getting money back (draft, please confirm).", audience: "Working adults managing debts and refunds (draft, please confirm).", tone: "Clear, reassuring, practical (draft, please confirm).", doRules: ["Use plain money language", "Show realistic everyday settings"], dontRules: ["No guaranteed returns or financial advice claims", "No made-up numbers"], cta: "" },
  "the-last-guardian": { ...blank("the-last-guardian", "The Last Guardian"), whatItIs: "Story-driven channel (draft, please confirm).", audience: "Draft, please confirm.", tone: "Cinematic, dramatic, emotional (draft, please confirm).", doRules: ["Strong hook in the first second"], dontRules: ["No gore"], cta: "" },
};

export function defaultProfile(b: Brand): BrandProfile {
  return DEFAULT_PROFILES[b.id] ? { ...DEFAULT_PROFILES[b.id]!, name: b.name } : blank(b.id, b.name);
}

/** True when a profile has enough for the writer to follow. */
export function profileFilled(p: BrandProfile): boolean {
  return Boolean(p.whatItIs.trim() && p.tone.trim());
}

/** Brand identity for topic discovery only. Production do-rules and CTA stay in brandRulesText. */
export function brandTopicRulesText(p: BrandProfile): string {
  return [
    `Name: ${p.name}${p.status === "draft" ? " (draft — confirm with owner)" : ""}`,
    p.whatItIs && `What it is: ${p.whatItIs}`,
    p.audience && `Audience: ${p.audience}`,
    p.tone && `Tone: ${p.tone}`,
    p.dontRules.length ? `Don't: ${p.dontRules.join("; ")}.` : "",
  ].filter(Boolean).join("\n");
}

/** The brand rules block every LLM prompt gets (story, ideas, cast, scenes). */
export function brandRulesText(p: BrandProfile): string {
  return [
    `BRAND: ${p.name}${p.status === "draft" ? " (draft profile, not yet confirmed by the owner)" : ""}`,
    p.whatItIs && `What it is: ${p.whatItIs}`,
    p.audience && `Audience: ${p.audience}`,
    p.tone && `Tone: ${p.tone}`,
    p.doRules.length ? `Do: ${p.doRules.join("; ")}.` : "",
    p.dontRules.length ? `Don't: ${p.dontRules.join("; ")}.` : "",
    p.cta && `Call to action (use exactly): "${p.cta}"`,
    p.colors && `Brand colors: ${p.colors}`,
  ].filter(Boolean).join("\n");
}

/** One short line for image/video prompts: the look only (rules stay with the writer). */
export function brandLookLine(p: BrandProfile): string {
  const bits = [p.tone && `mood: ${p.tone.split(/[.;]/)[0]!.trim()}`, p.colors && `accent colors: ${p.colors}`].filter(Boolean);
  return bits.length ? `Brand look (${p.name}): ${bits.join("; ")}.` : "";
}

const LIST_FIELDS = ["doRules", "dontRules"] as const;
const TEXT_FIELDS = ["whatItIs", "audience", "tone", "cta", "colors"] as const;

/** Read a model reply (JSON object) into profile fields; unknown or empty fields are left out. */
export function parseBrandFill(raw: string): Partial<BrandProfile> {
  const m = raw.match(/\{[\s\S]*\}/);
  if (!m) return {};
  let j: Record<string, unknown>;
  try {
    j = JSON.parse(m[0]) as Record<string, unknown>;
  } catch {
    return {};
  }
  const out: Partial<BrandProfile> = {};
  for (const k of TEXT_FIELDS) if (typeof j[k] === "string" && (j[k] as string).trim()) out[k] = (j[k] as string).trim().slice(0, 600);
  for (const k of LIST_FIELDS) if (Array.isArray(j[k])) out[k] = (j[k] as unknown[]).filter((x): x is string => typeof x === "string" && Boolean(x.trim())).map((x) => x.trim().slice(0, 200)).slice(0, 12);
  return out;
}
