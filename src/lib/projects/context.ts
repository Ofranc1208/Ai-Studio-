/**
 * Production context for the LLM writers: the brand profile, cast and chosen locations as text.
 * Shot prompts for the engines are compiled elsewhere (production/compiler.ts) from the resolved
 * contract; this file only tells writers what the production has to work with.
 */
import { PACK_LABEL } from "@/lib/actors/packs";
import { ANGLE_LABEL as ACTOR_ANGLE_LABEL, type Actor } from "@/lib/actors/schema";
import { approvalAuthority } from "@/lib/quality/approval";
import { brandRulesText, type BrandProfile } from "@/lib/brands/brands";
import { readBrandProfile } from "@/lib/brands/store";
import { locationBrief } from "@/lib/locations/brief";
import type { Location } from "@/lib/locations/store";
import { loadFacts } from "@/lib/production/plan";
import { continuityWriterBlock } from "./continuity";
import type { Project } from "./schema";

/** `lockProject` (when loaded from a project) turns on the continuity locks in every prompt (continuity.ts). */
export type ProductionContext = { brand: BrandProfile | null; actors: Actor[]; locations: Location[]; topic?: string; lockProject?: Pick<Project, "cast" | "shots" | "continuity" | "locations" | "storyScenes"> };

const decided = (r: { current: number | null; approval: Actor["approval"] }) => r.current !== null && r.approval.status === "approved" && approvalAuthority(r.approval) !== "automated";

/** Approved, current reference angles of an actor (labels). Files are re-checked when a shot is generated. */
export function approvedActorAngles(a: Actor): string[] {
  return Object.entries(a.angles)
    .filter(([, r]) => r && decided(r))
    .map(([k]) => ACTOR_ANGLE_LABEL[k as keyof typeof ACTOR_ANGLE_LABEL] ?? k);
}

/** Approved expression, performance and interaction stills (labels). */
export function approvedActorStills(a: Actor): string[] {
  return (["expression", "performance", "interaction"] as const).flatMap((pack) => Object.entries(a.packs[pack]).filter(([, r]) => decided(r)).map(([id]) => PACK_LABEL[id] ?? id));
}

/** What a writer needs to know about one cast member: identity, direction, limits and the approved references. No persona. */
export function actorNotes(a: Actor, role = ""): string {
  const c = a.casting;
  const stills = approvedActorStills(a);
  return [
    `ACTOR: ${a.displayName} (id ${a.id})${role ? `, playing: ${role}` : ""}.`,
    a.identity.promptIdentity && `Identity (for image prompts): ${a.identity.promptIdentity}`,
    a.identity.baseWardrobe && `Base wardrobe unless the production sets one: ${a.identity.baseWardrobe}`,
    c.direction && `Direction: ${c.direction}`,
    c.avoid && `Casting cautions: ${c.avoid}`,
    a.limitations.length ? `Known limitations: ${a.limitations.map((l) => `${l.ref} ${l.note}`).join("; ")}.` : "",
    c.bestSettings.length ? `Best settings: ${c.bestSettings.join(", ")}.` : "",
    `Approved references: ${["Master portrait", ...approvedActorAngles(a), ...stills].join(", ")}.${stills.length ? "" : " No approved expression, pose or object stills: those come from the words."}`,
    a.sample?.review?.status === "approved" ? "Shown on video: one neutral talking line. Nothing else is shown on video yet." : "No approved video of this actor yet.",
  ].filter(Boolean).join("\n");
}

/** Full text block for LLM prompts (story writer, storyboard, suggestions). */
export function writerContext(ctx: ProductionContext, roles: Record<string, string> = {}): string {
  return [
    ctx.brand ? `BRAND RULES (follow exactly)\n${brandRulesText(ctx.brand)}` : "",
    ctx.actors.length ? `CAST (the first actor leads; write only for these people)\nFor every shot with a cast member write CHARACTER: <their id>. Their approved master portrait (and, where a shot needs one, an approved angle or still listed below) is attached by the studio automatically: in a REFERENCE field write exactly "file refs/<their id>.png" (a placeholder the studio replaces), never a note.\n${ctx.actors.map((a) => actorNotes(a, roles[a.id] ?? "")).join("\n\n")}` : "",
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
