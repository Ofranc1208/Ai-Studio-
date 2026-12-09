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
import { chatFor, directorLlm, type Chat } from "@/lib/director/llm";
import type { Location } from "@/lib/locations/store";
import { listLocations } from "@/lib/locations/store";
import { noteByRole, readVision, type VisionNote } from "@/lib/library/vision-notes";
import { wardrobeVisual } from "@/lib/wardrobe/instruction";
import type { Outfit as OutfitRecord } from "@/lib/wardrobe/schema";
import { listPropRefs, type PropRef } from "@/lib/library/prop-refs";
import { listOutfits } from "@/lib/wardrobe/store";
import { castOf } from "./cast";
import type { Project } from "./schema";

export type Pick3 = { id: string; why: string };
export type SuggestResult = { picks: Pick3[]; source: "luna" | "match" };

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

async function ask(projectId: string, system: string, user: string, known: Set<string>, chat: Chat | undefined, fallback: () => Pick3[]): Promise<SuggestResult> {
  const llm = directorLlm("actors");
  const c = chat ?? (llm ? chatFor(llm, "actors", { projectId }) : null);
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
  return ask(p.id, system, `${briefOf(p, brand)}\n\nACTORS\n${pool.map(textOf).join("\n")}`, known, chat, () => rankByMatch(all, (a) => a.id, textOf, query, p.brandId));
}

/** Top 3 locations from the whole library, not only places already on the project. */
export async function suggestLocations(p: Project, chat?: Chat, locations?: Location[], castNotes?: string): Promise<SuggestResult> {
  const all = (locations ?? (await listLocations())).filter((l) => l.plates.length);
  const brand = p.brandId ? await readBrandProfile(p.brandId).catch(() => null) : null;
  const query = `${p.brief.topic} ${p.objective}`;
  const notes = new Map(await Promise.all(all.map(async (l) => [l.profile.id, await visionOf("location", l.profile.id, "plate")] as const)));
  const textOf = (l: Location) => withNote(locationLine(l), notes.get(l.profile.id) ?? null);
  const pool = poolOf(all, (l) => l.profile.id, textOf, query, p.brandId);
  const known = new Set(pool.map((l) => l.profile.id));
  const cast = castNotes ?? castOf(p).map((c) => c.actorId).join(", ");
  const system = `You pick filming locations for short vertical videos. From the LOCATIONS list pick the 3 best sets for this video, best first (the first is the main set), each with one plain sentence on why. Prefer sets that look natural for the cast and the brand. Only use ids from the list. Reply with JSON only: {"picks":[{"id":"...","why":"..."}]}`;
  return ask(p.id, system, `${briefOf(p, brand)}\nCAST: ${cast || "not chosen yet"}\n\nLOCATIONS\n${pool.map(textOf).join("\n")}`, known, chat, () => rankByMatch(all, (l) => l.profile.id, textOf, query, p.brandId));
}

/** Top 3 outfits from the wardrobe library. An outfit is not tied to an actor or a project. */
export async function suggestOutfits(query: string, chat?: Chat, outfits?: OutfitRecord[]): Promise<SuggestResult> {
  const all = (outfits ?? (await listOutfits())).filter((o) => !o.hold);
  const notes = new Map(await Promise.all(all.map(async (o) => [o.id, await visionOf("outfit", o.id, "board")] as const)));
  const textOf = (o: OutfitRecord) => withNote(outfitLine(o), notes.get(o.id) ?? null);
  const pool = poolOf(all, (o) => o.id, textOf, query, null);
  const known = new Set(pool.map((o) => o.id));
  const system = `You choose one wardrobe outfit for a short video. From the OUTFITS list pick the 3 best, best first, each with one plain sentence on why (occasion, formality, activity and place). Do not assign an outfit to a named actor. Only use ids from the list. Reply with JSON only: {"picks":[{"id":"...","why":"..."}]}`;
  return ask("wardrobe", system, `TOPIC: ${query}\n\nOUTFITS\n${pool.map(textOf).join("\n")}`, known, chat, () => rankByMatch(all, (o) => o.id, textOf, query, null));
}

const propLine = (p: PropRef) => `${p.id}: ${p.name}; ${p.prompt}; status ${p.status}`;

/**
 * Top 3 generic prop stills. A held still is left out. This does not write a
 * project and it does not set sheetFile, so an unapproved still cannot enter the planner.
 */
export async function suggestProps(query: string, chat?: Chat, props?: PropRef[]): Promise<SuggestResult> {
  const all = (props ?? (await listPropRefs())).filter((prop) => !prop.hold && prop.status !== "rejected");
  const pool = poolOf(all, (prop) => prop.id, propLine, query, null);
  const known = new Set(pool.map((prop) => prop.id));
  const system = `You choose generic objects for a short video. From the PROPS list pick the 3 best, best first, each with one plain sentence on why. Do not invent a branded product. Only use ids from the list. Reply with JSON only: {"picks":[{"id":"...","why":"..."}]}`;
  return ask("props", system, `TOPIC: ${query}\n\nPROPS\n${pool.map(propLine).join("\n")}`, known, chat, () => rankByMatch(all, (prop) => prop.id, propLine, query, null));
}
