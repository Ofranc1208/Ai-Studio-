/**
 * Luna suggestions for the Cast and Scenes steps: the top 3 actors and the
 * top 3 locations for this project, each with a one-line reason. Works
 * without the writer too (a simple word-match ranking), so the steps never
 * depend on the LLM being up.
 */
import type { Actor } from "@/lib/actors/schema";
import { listActors } from "@/lib/actors/store";
import { brandRulesText, type BrandProfile } from "@/lib/brands/brands";
import { readBrandProfile } from "@/lib/brands/store";
import type { Scope } from "@/lib/cost/ledger";
import { chatFor, directorLlm, type Chat } from "@/lib/director/llm";
import type { Location } from "@/lib/locations/store";
import { listLocations } from "@/lib/locations/store";
import { noteByRole, readVision, type VisionNote } from "@/lib/library/vision-notes";
import { wardrobeVisual } from "@/lib/wardrobe/instruction";
import { WARDROBE_CATEGORIES, type Outfit as OutfitRecord, type WardrobeCategory } from "@/lib/wardrobe/schema";
import { listPropRefs, type PropRef } from "@/lib/library/prop-refs";
import { listOutfits } from "@/lib/wardrobe/store";
import { castOf } from "./cast";
import type { Project } from "./schema";

export type Pick3 = { id: string; why: string; /** True when this asset can be used in a shot now. False means it is only a recommendation. */ ready?: boolean };
export type SuggestResult = {
  picks: Pick3[];
  source: "luna" | "match";
  /** The brief named something the library cannot supply. Nothing else was substituted. */
  unavailable?: string;
};

const CUTS = ["masculine", "feminine", "unisex"] as const;
type Cut = (typeof CUTS)[number];

const CUT_PHRASE: Record<Cut, RegExp> = {
  masculine: /\b(masculine|menswear|men's|for a man)\b/i,
  feminine: /\b(feminine|womenswear|women's|for a woman|in a gown|evening gown|a dress)\b/i,
  unisex: /\bunisex\b|\bandrogynous\b/i,
};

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

const STYLE_PHRASE: { category: WardrobeCategory; pattern: RegExp }[] = [
  { category: "formal", pattern: /\b(formal|evening|gala|black[- ]tie|tuxedo|gown)\b/i },
  { category: "fitness", pattern: /\b(fitness|gym|workout|yoga|athletic)\b/i },
  { category: "professional", pattern: /\b(professional|business suit|office wear)\b/i },
  { category: "smart-casual", pattern: /\bsmart[- ]casual\b/i },
  { category: "sleepwear", pattern: /\b(sleepwear|pajama|pyjama)\b/i },
  { category: "outdoor", pattern: /\b(outdoor|hike|hiking)\b/i },
  { category: "home", pattern: /\b(homewear|loungewear)\b/i },
  { category: "everyday", pattern: /\beveryday\b/i },
];

/** Clothing styles the brief actually names. An empty list means the style is still open. */
export function requestedStyles(text: string): WardrobeCategory[] {
  return STYLE_PHRASE.filter((style) => style.pattern.test(text) && (WARDROBE_CATEGORIES as readonly string[]).includes(style.category)).map((style) => style.category);
}

const FIT_PHRASE = /\b(tailored|oversized|slim fit|relaxed fit|close fit|loose fit)\b/i;

/** Place words the library uses. A named one limits the set. A lifestyle sentence does not. */
const PLACE_STEMS = ["kitchen", "clinic", "restaurant", "hotel", "gym", "office", "bedroom", "bathroom", "cafe", "beach", "park", "classroom", "diner", "porch", "stairwell", "balcony", "pharmacy", "garage", "forest", "train", "conference", "yoga", "backyard", "patio", "street", "lobby", "dining", "podcast", "grocery", "construction", "countryside", "terrace", "vanity", "workshop"];

export function requestedPlaces(text: string): string[] {
  const hay = text.toLowerCase();
  const stems = PLACE_STEMS.filter((stem) => new RegExp(`\\b${stem}\\b`).test(hay));
  if (/\bliving room\b/.test(hay)) stems.push("living");
  return stems;
}

function placeLabel(location: Location): string {
  return `${location.profile.id} ${location.profile.displayName}`.toLowerCase().replace(/-/g, " ");
}

function locationFits(location: Location, text: string, stems: string[]): boolean {
  const label = placeLabel(location);
  if (/\bhotel room\b/.test(text.toLowerCase())) return /\bhotel\b/.test(label) && /\broom\b/.test(label);
  return stems.some((stem) => new RegExp(`\\b${stem}\\b`).test(label));
}

function stamp(picks: Pick3[], readyOf: (id: string) => boolean): Pick3[] {
  return picks.map((pick) => ({ ...pick, ready: readyOf(pick.id) }));
}

const words = (t: string) => new Set(t.toLowerCase().split(/[^a-z0-9]+/).filter((w) => w.length > 3));

/** Read {"picks":[{"id","why"}]} from a reply, keeping only known ids, at most 3, no duplicates. */
export function parsePicks(raw: string, known: Set<string>): Pick3[] {
  const m = raw.match(/\{[\s\S]*\}/);
  if (!m) return [];
  try {
    const j = JSON.parse(m[0]) as { picks?: Array<{ id?: unknown; why?: unknown }> };
    const out: Pick3[] = [];
    for (const x of j.picks ?? []) {
      const id = typeof x.id === "string" ? x.id.trim() : "";
      if (!known.has(id) || out.some((o) => o.id === id)) continue;
      out.push({ id, why: typeof x.why === "string" ? x.why.trim().slice(0, 300) : "" });
      if (out.length === 3) break;
    }
    return out;
  } catch {
    return [];
  }
}

/** Word-overlap ranking used when the writer is off or fails. */
export function rankByMatch<T>(items: T[], idOf: (t: T) => string, textOf: (t: T) => string, query: string, brandId: string | null, limit = 3): Pick3[] {
  const q = words(query);
  return items
    .map((it) => {
      const t = textOf(it).toLowerCase();
      let score = 0;
      for (const w of q) if (t.includes(w)) score++;
      if (brandId && t.includes(brandId.replace(/-/g, " "))) score += 3;
      if (brandId && t.includes(brandId)) score += 3;
      return { id: idOf(it), score };
    })
    .sort((a, b) => b.score - a.score || a.id.localeCompare(b.id))
    .slice(0, limit)
    .map((x) => ({ id: x.id, why: x.score ? "Best word match with the topic and brand (the AI writer was not used)." : "Closest available match (the AI writer was not used)." }));
}

function briefOf(p: Project, brand: BrandProfile | null): string {
  return [`TOPIC: ${p.brief.topic || p.displayName}`, p.objective ? `NOTES: ${p.objective}` : "", brand ? brandRulesText(brand) : ""].filter(Boolean).join("\n");
}

const actorLine = (a: Actor) => {
  const c = a.casting;
  return `${a.id}: ${a.displayName}; ${[c.gender, c.ageRange, c.ethnicity].filter(Boolean).join(", ")}; vibe ${c.vibe}; good for ${c.goodFor}; formats ${c.bestFormats.join("/")}; why ${c.why}; avoid ${c.avoid}; tags ${c.tags.join(",")}`;
};
const locationLine = (l: Location) => {
  const p = l.profile;
  const states = [...new Set(l.plates.map((plate) => plate.status))].join("/");
  return `${p.id}: ${p.displayName} (${p.category}); mood ${p.mood}; good for ${p.goodFor.join("/")}; brand fit ${p.brandFit.join("/")}; lighting ${p.lighting}; layout ${p.layoutNote}; watch ${p.watchOut}; ${l.plates.length} plates (${states})`;
};

function withNote(line: string, note: VisionNote | null): string {
  if (!note) return line;
  const extra = [note.suitability ? `suitability ${note.suitability}` : "", note.seen ? `seen ${note.seen}` : "", note.placement ? `placement ${note.placement}` : ""].filter(Boolean);
  return extra.length ? `${line}; ${extra.join("; ")}` : line;
}

async function visionOf(kind: "actor" | "outfit" | "location", id: string, role: VisionNote["role"]): Promise<VisionNote | null> {
  return noteByRole(await readVision(kind, id), role);
}

async function ask(scope: Scope, system: string, user: string, known: Set<string>, chat: Chat | undefined, fallback: () => Pick3[]): Promise<SuggestResult> {
  const llm = directorLlm("actors");
  const c = chat ?? (llm ? chatFor(llm, "actors", scope) : null);
  if (c) {
    try {
      const picks = parsePicks(await c(system, user), known);
      if (picks.length) return { picks, source: "luna" };
    } catch {
      // fall back to the word match below
    }
  }
  return { picks: fallback(), source: "match" };
}

const outfitLine = (o: OutfitRecord) => `${o.id}: ${o.name} (${o.cut} ${o.category}); ${wardrobeVisual(o)}; fit ${o.fit}; ${o.description}; limitation ${o.limitation}; formality ${o.formality}; season ${o.season}; occasions ${o.occasions.join("/")}; activities ${o.activities.join("/")}; environments ${o.environments.join("/")}; roles ${(o.roles ?? []).join("/")}`;

function poolOf<T>(items: T[], idOf: (t: T) => string, textOf: (t: T) => string, query: string, brandId: string | null, limit = 12): T[] {
  const ranked = rankByMatch(items, idOf, textOf, query, brandId, limit);
  const ids = new Set(ranked.map((r) => r.id));
  return items.filter((it) => ids.has(idOf(it)));
}

/** Top 3 actors from the whole approved library, not only people already on the project. Luna sees the word-match shortlist. */
export async function suggestCast(p: Project, chat?: Chat, actors?: Actor[]): Promise<SuggestResult> {
  const all = (actors ?? (await listActors())).filter((a) => a.approval.status === "approved" && a.references.masterPortrait);
  const brand = p.brandId ? await readBrandProfile(p.brandId).catch(() => null) : null;
  const query = `${p.brief.topic} ${p.objective}`;
  const notes = new Map(await Promise.all(all.map(async (a) => [a.id, await visionOf("actor", a.id, "master")] as const)));
  const textOf = (a: Actor) => withNote(actorLine(a), notes.get(a.id) ?? null);
  const pool = poolOf(all, (a) => a.id, textOf, query, p.brandId);
  const known = new Set(pool.map((a) => a.id));
  const system = `You cast short vertical videos. From the ACTORS list pick the 3 best presenters for this video, best first, each with one plain sentence on why (fit with the topic, audience and brand tone). Only use ids from the list. Reply with JSON only: {"picks":[{"id":"...","why":"..."}]}`;
  const result = await ask({ projectId: p.id }, system, `${briefOf(p, brand)}\n\nACTORS\n${pool.map(textOf).join("\n")}`, known, chat, () => rankByMatch(all, (a) => a.id, textOf, query, p.brandId));
  return { ...result, picks: stamp(result.picks, () => true) };
}

/** Top 3 locations from the whole library, not only places already on the project. */
export async function suggestLocations(p: Project, chat?: Chat, locations?: Location[], castNotes?: string): Promise<SuggestResult> {
  const listed = (locations ?? (await listLocations())).filter((l) => l.plates.length);
  const query = `${p.brief.topic} ${p.objective}`;
  const places = requestedPlaces(query);
  const all = places.length ? listed.filter((location) => locationFits(location, query, places)) : listed;
  if (places.length && !all.length) {
    return { picks: [], source: "match", unavailable: `The brief asks for ${places.join(" or ")} and no location matches. Nothing else was substituted.` };
  }
  const brand = p.brandId ? await readBrandProfile(p.brandId).catch(() => null) : null;
  const notes = new Map(await Promise.all(all.map(async (l) => [l.profile.id, await visionOf("location", l.profile.id, "plate")] as const)));
  const textOf = (l: Location) => withNote(locationLine(l), notes.get(l.profile.id) ?? null);
  const pool = poolOf(all, (l) => l.profile.id, textOf, query, p.brandId);
  const known = new Set(pool.map((l) => l.profile.id));
  const cast = castNotes ?? castOf(p).map((c) => c.actorId).join(", ");
  const readyOf = (id: string) => Boolean(all.find((location) => location.profile.id === id)?.plates.some((plate) => plate.status === "approved"));
  const system = `You pick filming locations for short vertical videos. From the LOCATIONS list pick the 3 best sets for this video, best first (the first is the main set), each with one plain sentence on why. The list is already limited to the place the brief named. A plate marked pending_review can be recommended and must be described as waiting for approval. It cannot be treated as ready to shoot. Only use ids from the list. Reply with JSON only: {"picks":[{"id":"...","why":"..."}]}`;
  const result = await ask({ projectId: p.id }, system, `${briefOf(p, brand)}\nCAST: ${cast || "not chosen yet"}\n\nLOCATIONS\n${pool.map(textOf).join("\n")}`, known, chat, () => rankByMatch(all, (l) => l.profile.id, textOf, query, p.brandId));
  const picks = stamp(result.picks, readyOf);
  const unavailable = places.length && picks.length && picks.every((pick) => !pick.ready) ? `${places.join(" or ")} matches, and none of those plates are approved yet.` : undefined;
  return { ...result, picks, ...(unavailable ? { unavailable } : {}) };
}

export type WardrobeContext = { actorGender?: string; projectId?: string };

/** Top outfits. Held boards are out. The actor's cut applies unless the brief names a different cut. */
export async function suggestOutfits(query: string, chat?: Chat, outfits?: OutfitRecord[], context?: WardrobeContext): Promise<SuggestResult> {
  const cuts = allowedCuts(query, context?.actorGender ?? "");
  const styles = requestedStyles(query);
  const fit = query.match(FIT_PHRASE)?.[0]?.toLowerCase() ?? "";
  let all = (outfits ?? (await listOutfits())).filter((o) => !o.hold && cuts.includes(o.cut));
  if (styles.length) {
    const styled = all.filter((outfit) => styles.includes(outfit.category));
    if (!styled.length) return { picks: [], source: "match", unavailable: `No ${cuts.join(" or ")} outfit in ${styles.join(" or ")}. A different cut or style was not substituted.` };
    all = styled;
  }
  if (fit) {
    const fitted = all.filter((outfit) => outfit.fit.toLowerCase().includes(fit.replace(" fit", "")));
    if (!fitted.length) return { picks: [], source: "match", unavailable: `No ${cuts.join(" or ")} outfit with a ${fit}. A different fit was not substituted.` };
    all = fitted;
  }
  const notes = new Map(await Promise.all(all.map(async (o) => [o.id, await visionOf("outfit", o.id, "board")] as const)));
  const textOf = (o: OutfitRecord) => withNote(`${outfitLine(o)}; approval ${o.approval.status}; ${o.approval.status === "approved" && o.file ? "eligible now" : "awaiting approval"}`, notes.get(o.id) ?? null);
  const pool = poolOf(all, (o) => o.id, textOf, query, null);
  const known = new Set(pool.map((o) => o.id));
  const system = `You choose wardrobe for a short video. From the OUTFITS list pick the 3 best, best first, each with one plain sentence on why (cut, occasion, formality and place). The list already matches the actor's clothing cut, or the cut the brief asked to override. A board awaiting approval can be recommended and must be described that way. Only use ids from the list. Reply with JSON only: {"picks":[{"id":"...","why":"..."}]}`;
  const scope: Scope = context?.projectId ? { projectId: context.projectId } : { studio: "suggest" };
  const result = await ask(scope, system, `ACTOR CUT: ${context?.actorGender || "not chosen"}\nALLOWED CUTS: ${cuts.join(", ")}\nTOPIC: ${query}\n\nOUTFITS\n${pool.map(textOf).join("\n")}`, known, chat, () => rankByMatch(all, (o) => o.id, textOf, query, null));
  return { ...result, picks: stamp(result.picks, (id) => { const outfit = all.find((item) => item.id === id); return Boolean(outfit && outfit.approval.status === "approved" && outfit.file); }) };
}

const propLine = (p: PropRef) => `${p.id}: ${p.name}; ${p.prompt}; status ${p.status}`;

/**
 * Top 3 generic prop stills. A held still is left out. This does not write a
 * project and it does not set sheetFile, so an unapproved still cannot enter the planner.
 */
function propTokens(prop: PropRef): string[] {
  return `${prop.name} ${prop.id.replace(/-/g, " ")}`.toLowerCase().split(/[^a-z0-9]+/).filter((word) => word.length > 3);
}

export async function suggestProps(query: string, chat?: Chat, props?: PropRef[], projectId?: string): Promise<SuggestResult> {
  const source = props ?? (await listPropRefs());
  const listed = source.filter((prop) => !prop.hold && prop.status !== "rejected");
  const hay = query.toLowerCase();
  const named = listed.filter((prop) => propTokens(prop).some((word) => new RegExp(`\\b${word}\\b`).test(hay)));
  const heldNamed = source.filter((prop) => prop.hold && propTokens(prop).some((word) => new RegExp(`\\b${word}\\b`).test(hay)));
  if (!named.length && heldNamed.length) {
    return { picks: [], source: "match", unavailable: `${heldNamed.map((prop) => prop.id).join(", ")} matches the brief and is held. A different object was not substituted.` };
  }
  const all = named.length ? named : listed;
  const pool = poolOf(all, (prop) => prop.id, propLine, query, null);
  const known = new Set(pool.map((prop) => prop.id));
  const system = `You choose generic objects for a short video. From the PROPS list pick the 3 best, best first, each with one plain sentence on why. The list is already limited when the brief names an object. A still awaiting approval can be recommended and must be described that way. Do not invent a branded product. Only use ids from the list. Reply with JSON only: {"picks":[{"id":"...","why":"..."}]}`;
  const scope: Scope = projectId ? { projectId } : { studio: "suggest" };
  const result = await ask(scope, system, `TOPIC: ${query}\n\nPROPS\n${pool.map(propLine).join("\n")}`, known, chat, () => rankByMatch(all, (prop) => prop.id, propLine, query, null));
  const picks = stamp(result.picks, (id) => all.find((prop) => prop.id === id)?.status === "approved");
  const unavailable = named.length && picks.length && picks.every((pick) => !pick.ready) ? `${named.map((prop) => prop.id).join(", ")} matches and is not approved yet.` : undefined;
  return { ...result, picks, ...(unavailable ? { unavailable } : {}) };
}
