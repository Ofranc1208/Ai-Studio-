/** Test-only: compile a shot's prompts without the libraries (fake reference files, real recipe capabilities). */
import type { Actor } from "@/lib/actors/schema";
import type { Location } from "@/lib/locations/store";
import { recipeCapabilities } from "@/lib/production/capabilities";
import { compileShot, type Compiled } from "@/lib/production/compiler";
import { assignSlots, defaultSelection, type Candidate, type ReferencePlan } from "@/lib/production/references";
import { resolveShot, type ResolvedShot } from "@/lib/production/resolve";
import type { Project, Shot } from "@/lib/projects/schema";

/** The candidates the libraries would offer: each cast member's master, each prop with a sheet, the lead's wardrobe photo. */
export function fakeCandidates(r: ResolvedShot, extra: Candidate[] = []): Candidate[] {
  return [
    ...r.cast.map((c): Candidate => ({ source: "actor-master", id: c.actorId, label: `${c.name} master portrait`, path: `/fake/${c.actorId}.png`, sha256: `sha-${c.actorId}`, why: "approved master portrait", canvasOk: c.lead })),
    ...r.props.filter((p) => p.sheetFile).map((p): Candidate => ({ source: "prop", id: p.id, label: `${p.name} reference`, path: `/fake/${p.id}.png`, sha256: `sha-${p.id}`, why: `the ${p.name}`, canvasOk: false })),
    ...r.cast.filter((c) => c.wardrobeItem?.refFile).map((c): Candidate => ({ source: "wardrobe", id: c.wardrobeItem!.id, label: "wardrobe", path: "/fake/w.png", sha256: "sha-w", why: "clothing", canvasOk: false })),
    ...extra,
  ];
}

export function compileFor(p: Project, s: Shot, actors: Actor[], opts: { image?: string; motion?: string; locations?: Location[]; extra?: Candidate[] } = {}): Compiled & { resolved: ResolvedShot; refs: ReferencePlan } {
  const resolved = resolveShot(p, s, { actors, locations: opts.locations ?? [] });
  const imageCaps = recipeCapabilities(opts.image ?? "qwen-image-edit-2511-multiref");
  const available = fakeCandidates(resolved, opts.extra);
  const { slots, dropped } = assignSlots(imageCaps, s.references ?? defaultSelection(resolved, available), available);
  const refs: ReferencePlan = { recipeId: imageCaps.recipeId, planned: s.references !== null, available, slots, dropped };
  return { ...compileShot(resolved, refs, imageCaps, recipeCapabilities(opts.motion ?? "ltx-2.5-i2v")), resolved, refs };
}
