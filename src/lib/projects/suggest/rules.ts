/**
 * Intent rules for suggestion. Pure: no library reads and no model calls.
 * Wardrobe style words live here so pack notes and suggestions use one table.
 */
import { WARDROBE_CATEGORIES, type WardrobeCategory } from "@/lib/wardrobe/schema";

export const CUTS = ["masculine", "feminine", "unisex"] as const;
export type Cut = (typeof CUTS)[number];

const CUT_PHRASE: Record<Cut, RegExp> = {
  masculine: /\b(masculine|menswear|men's|for a man)\b/i,
  feminine: /\b(feminine|womenswear|women's|for a woman|in a gown|evening gown|a dress)\b/i,
  unisex: /\bunisex\b|\bandrogynous\b/i,
};

const STYLE_PHRASE: { category: WardrobeCategory; pattern: RegExp }[] = [
  { category: "formal", pattern: /\b(formal|gala|black[- ]tie|tuxedo|gown)\b/i },
  { category: "fitness", pattern: /\b(fitness|gym|athletic|yoga|workout|sport)\b/i },
  { category: "professional", pattern: /\b(professional|business|presenter|explainer|office)\b/i },
  { category: "smart-casual", pattern: /\bsmart[- ]casual\b|\binterview\b/i },
  { category: "sleepwear", pattern: /\b(sleepwear|pajama|pyjama)\b/i },
  { category: "outdoor", pattern: /\b(outdoor|hike|hiking|trail)\b/i },
  { category: "home", pattern: /\b(homewear|loungewear|cozy)\b/i },
  { category: "everyday", pattern: /\beveryday\b/i },
];

const PLACE_STEMS = ["kitchen", "clinic", "restaurant", "hotel", "gym", "office", "bedroom", "bathroom", "cafe", "beach", "park", "classroom", "diner", "porch", "stairwell", "balcony", "pharmacy", "garage", "forest", "train", "conference", "yoga", "backyard", "patio", "street", "lobby", "dining", "podcast", "grocery", "construction", "countryside", "terrace", "vanity", "workshop"];

const STOP = new Set(["the", "and", "for", "not", "but", "you", "are", "was", "has", "its", "his", "her", "our", "any", "all", "can", "may", "with", "from", "this", "that", "into", "brand", "mood", "good", "vibe", "tags", "watch", "layout", "lighting", "plates", "status", "season", "roles", "approval", "pending", "review", "approved", "eligible", "awaiting", "limitation", "dress", "code", "activities", "environments", "occasions", "formats", "category"]);

/** Cuts named in the brief. These replace the actor's usual cut. */
export function explicitCuts(text: string): Cut[] {
  return CUTS.filter((cut) => CUT_PHRASE[cut].test(text));
}

/** Masculine and feminine actors can also wear unisex. An unknown gender does not exclude a cut. */
export function cutsForActor(gender: string): Cut[] {
  const g = gender.toLowerCase();
  if (/\b(female|woman|feminine|girl)\b/.test(g)) return ["feminine", "unisex"];
  if (/\b(male|man|masculine|boy)\b/.test(g)) return ["masculine", "unisex"];
  return [...CUTS];
}

export function allowedCuts(text: string, gender = ""): Cut[] {
  const named = explicitCuts(text);
  return named.length ? named : cutsForActor(gender);
}

/** Clothing styles the brief names. A time of day such as evening is not a style. */
export function requestedStyles(text: string): WardrobeCategory[] {
  return STYLE_PHRASE.filter((style) => style.pattern.test(text) && (WARDROBE_CATEGORIES as readonly string[]).includes(style.category)).map((style) => style.category);
}

export function requestedPlaces(text: string): string[] {
  const hay = text.toLowerCase();
  const stems = PLACE_STEMS.filter((stem) => new RegExp(`\\b${stem}\\b`).test(hay));
  if (/\bliving room\b/.test(hay)) stems.push("living");
  return stems;
}

export function placeLabel(id: string, displayName: string): string {
  return `${id} ${displayName}`.toLowerCase().replace(/-/g, " ");
}

export function locationFits(label: string, text: string, stems: string[]): boolean {
  if (/\bhotel room\b/.test(text.toLowerCase())) return /\bhotel\b/.test(label) && /\broom\b/.test(label);
  return stems.some((stem) => new RegExp(`\\b${stem}\\b`).test(label));
}

/** Content words. Three-letter names such as mug and gym count. the, and, and for do not. */
export function contentWords(text: string): string[] {
  return [...new Set(text.toLowerCase().split(/[^a-z0-9]+/).filter((word) => word.length >= 3 && !STOP.has(word)))];
}

export function wordHit(hay: string, word: string): boolean {
  return new RegExp(`\\b${word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "i").test(hay);
}

const FIT_PHRASE = /\b(tailored|oversized|slim fit|relaxed fit|close fit|loose fit)\b/i;

export function requestedFit(text: string): string {
  return text.match(FIT_PHRASE)?.[0]?.toLowerCase() ?? "";
}
