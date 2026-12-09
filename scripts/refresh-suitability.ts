/**
 * Replace copied descriptions in vision notes with a when-and-why sentence.
 * Seen, placement, limits and the file hash stay as they are. No API call.
 */
import { listActors } from "../src/lib/actors/store";
import { actorUse, locationUse, outfitUse } from "../src/lib/library/suitability";
import { readVision, visionPath, type VisionFile, type VisionNote } from "../src/lib/library/vision-notes";
import { listLocations } from "../src/lib/locations/store";
import { writeJsonAtomic } from "../src/lib/storage/atomic";
import { listOutfits } from "../src/lib/wardrobe/store";

async function save(kind: VisionFile["kind"], id: string, notes: VisionNote[]): Promise<number> {
  const current = await readVision(kind, id);
  if (!current) return 0;
  let changed = 0;
  const next = current.notes.map((note, i) => {
    const suitability = notes[i]?.suitability ?? note.suitability;
    if (suitability === note.suitability) return note;
    changed += 1;
    return { ...note, suitability };
  });
  if (changed) await writeJsonAtomic(visionPath(kind, id), { ...current, notes: next });
  return changed;
}

async function main(): Promise<void> {
  const outfits = await listOutfits();
  const byId = new Map(outfits.map((o) => [o.id, o]));
  let changed = 0;
  for (const actor of await listActors()) {
    const file = await readVision("actor", actor.id);
    if (!file) continue;
    const notes = file.notes.map((note) => {
      if (note.role === "look") return { ...note, suitability: outfitUse(byId.get(note.outfitId) ?? {}) };
      if (note.role === "master") return { ...note, suitability: actorUse(actor.casting) };
      return note;
    });
    changed += await save("actor", actor.id, notes);
  }
  for (const outfit of outfits) {
    const file = await readVision("outfit", outfit.id);
    if (!file) continue;
    changed += await save("outfit", outfit.id, file.notes.map((note) => ({ ...note, suitability: outfitUse(outfit) })));
  }
  for (const location of await listLocations()) {
    const file = await readVision("location", location.profile.id);
    if (!file) continue;
    changed += await save("location", location.profile.id, file.notes.map((note) => ({ ...note, suitability: locationUse(location.profile) })));
  }
  console.log(`suitability sentences updated=${changed}`);
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
