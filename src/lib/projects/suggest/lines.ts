/**
 * One text line per asset, plus an optional vision note. No ranking and no model call.
 */
import type { Actor } from "@/lib/actors/schema";
import { brandRulesText, type BrandProfile } from "@/lib/brands/brands";
import type { Location } from "@/lib/locations/store";
import { noteByRole, readVision, type VisionNote } from "@/lib/library/vision-notes";
import type { PropRef } from "@/lib/library/prop-refs";
import { wardrobeVisual } from "@/lib/wardrobe/instruction";
import type { Outfit as OutfitRecord } from "@/lib/wardrobe/schema";
import type { Project } from "../schema";

export function briefOf(project: Project, brand: BrandProfile | null): string {
  return [`TOPIC: ${project.brief.topic || project.displayName}`, project.objective ? `NOTES: ${project.objective}` : "", brand ? brandRulesText(brand) : ""].filter(Boolean).join("\n");
}

export function actorLine(actor: Actor): string {
  const c = actor.casting;
  return `${actor.id}: ${actor.displayName}; ${[c.gender, c.ageRange, c.ethnicity].filter(Boolean).join(", ")}; vibe ${c.vibe}; good for ${c.goodFor}; formats ${c.bestFormats.join("/")}; why ${c.why}; avoid ${c.avoid}; tags ${c.tags.join(",")}`;
}

export function locationLine(location: Location): string {
  const p = location.profile;
  const states = [...new Set(location.plates.map((plate) => plate.status))].join("/");
  return `${p.id}: ${p.displayName} (${p.category}); mood ${p.mood}; good for ${p.goodFor.join("/")}; brand fit ${p.brandFit.join("/")}; lighting ${p.lighting}; layout ${p.layoutNote}; watch ${p.watchOut}; ${location.plates.length} plates (${states})`;
}

export function outfitLine(outfit: OutfitRecord): string {
  return `${outfit.id}: ${outfit.name} (${outfit.cut} ${outfit.category}); ${wardrobeVisual(outfit)}; fit ${outfit.fit}; ${outfit.description}; limitation ${outfit.limitation}; dress code ${outfit.formality}; season ${outfit.season}; occasions ${outfit.occasions.join("/")}; activities ${outfit.activities.join("/")}; environments ${outfit.environments.join("/")}; roles ${(outfit.roles ?? []).join("/")}`;
}

export function propLine(prop: PropRef): string {
  return `${prop.id}: ${prop.name}; ${prop.prompt}; status ${prop.status}`;
}

export function withNote(line: string, note: VisionNote | null): string {
  if (!note) return line;
  const extra = [note.suitability ? `suitability ${note.suitability}` : "", note.seen ? `seen ${note.seen}` : "", note.placement ? `placement ${note.placement}` : ""].filter(Boolean);
  return extra.length ? `${line}; ${extra.join("; ")}` : line;
}

export async function visionOf(kind: "actor" | "outfit" | "location", id: string, role: VisionNote["role"]): Promise<VisionNote | null> {
  return noteByRole(await readVision(kind, id), role);
}
