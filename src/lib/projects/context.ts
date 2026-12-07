/**
 * Production context for the LLM writers: the brand profile, cast and chosen locations as text.
 * Shot prompts for the engines are compiled elsewhere (production/compiler.ts) from the resolved
 * contract; this file only tells writers what the production has to work with.
 */
import { ANGLE_LABEL as ACTOR_ANGLE_LABEL, type Actor } from "@/lib/actors/schema";
import { brandRulesText, type BrandProfile } from "@/lib/brands/brands";
import { readBrandProfile } from "@/lib/brands/store";
import { locationBrief } from "@/lib/locations/brief";
import type { Location } from "@/lib/locations/store";
import { loadFacts } from "@/lib/production/plan";
import { continuityWriterBlock } from "./continuity";
import type { Project } from "./schema";

/** `lockProject` (when loaded from a project) turns on the continuity locks in every prompt (continuity.ts). */
export type ProductionContext = { brand: BrandProfile | null; actors: Actor[]; locations: Location[]; topic?: string; lockProject?: Pick<Project, "cast" | "shots" | "continuity" | "locations" | "storyScenes"> };

/** Approved, current reference angles of an actor (labels). */
export function approvedActorAngles(a: Actor): string[] {
  return Object.entries(a.angles)
    .filter(([, r]) => r && r.current !== null && r.approval.status === "approved")
    .map(([k]) => ACTOR_ANGLE_LABEL[k as keyof typeof ACTOR_ANGLE_LABEL] ?? k);
}

/** Everything a writer needs to know about one cast member. */
export function actorNotes(a: Actor, role = ""): string {
  const c = a.casting;
  const angles = approvedActorAngles(a);
  return [
    `ACTOR: ${a.displayName} (id ${a.id})${role ? `, role: ${role}` : ""}${c.vibe ? `. Vibe: ${c.vibe}` : ""}.`,
    c.promptIdentity && `Identity (for image prompts): ${c.promptIdentity}`,
    c.howToUse && `How to use: ${c.howToUse}`,
    c.avoid && `Avoid: ${c.avoid}`,
    c.bestSettings.length ? `Best settings: ${c.bestSettings.join(", ")}.` : "",
    `Approved angles: ${["Master portrait", ...angles].join(", ")}.`,
    c.voice ? `Voice: ${c.voice.voice} (${c.voice.provider})${c.voice.style ? `, ${c.voice.style}` : ""}.` : "",
  ].filter(Boolean).join("\n");
}

/** Full text block for LLM prompts (story writer, storyboard, suggestions). */
export function writerContext(ctx: ProductionContext, roles: Record<string, string> = {}): string {
  return [
    ctx.brand ? `BRAND RULES (follow exactly)\n${brandRulesText(ctx.brand)}` : "",
    ctx.actors.length ? `CAST (the first actor leads; write only for these people)\nFor every shot with a cast member write CHARACTER: <their id>. Their approved master portrait is attached by the studio automatically: in a REFERENCE field write exactly "file refs/<their id>.png" (a placeholder the studio replaces), never a note.\n${ctx.actors.map((a) => actorNotes(a, roles[a.id] ?? "")).join("\n\n")}` : "",
    ctx.lockProject ? continuityWriterBlock(ctx.lockProject) : "",
    ctx.locations.length ? `LOCATIONS (set every shot in one of these; the first is the main set; only use the listed angles)\n${ctx.locations.map((l) => locationBrief(l)).join("\n\n")}` : "",
    "PACING: no single EDIT cut longer than the production's MAX CUT (3 s for Shorts); the limit is per cut, not per scene, source clip or narration, and the voice runs on across cuts. Write the narration as natural, complete spoken sentences in plain conversational American English (usually 6 to 14 words each), one sentence per LINE, never fragments and never one long paragraph. Read every line aloud in your head: it must sound like a real person talking. A talking shot's source clip may carry several lines (keep it to about 9 seconds, the clip length the talking recipe handles well); the EDIT splits it into cuts within MAX CUT on phrase boundaries, with B-roll over the speaker's continuing voice. When an approved voice take exists, its real duration decides the timing; word counts are only an estimate.",
  ].filter(Boolean).join("\n\n");
}

/** Load brand, cast (every actor a shot names) and locations for a project. Missing records are skipped, never fatal. */
export async function loadProductionContext(p: Pick<Project, "brandId" | "cast" | "shots" | "locations"> & { brief?: { topic?: string }; continuity?: Project["continuity"]; storyScenes?: Project["storyScenes"] }): Promise<ProductionContext> {
  const brand = p.brandId ? await readBrandProfile(p.brandId).catch(() => null) : null;
  const { actors, locations } = await loadFacts({ cast: p.cast, shots: p.shots, locations: p.locations ?? [] });
  const lockProject = p.continuity ? { cast: p.cast, shots: p.shots, continuity: p.continuity, locations: p.locations ?? [], storyScenes: p.storyScenes ?? [] } : undefined;
  return { brand, actors, locations, topic: p.brief?.topic?.trim() || undefined, lockProject };
}
