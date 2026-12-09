/**
 * Read-only counts for the real library. It writes nothing and approves nothing.
 */
import { access } from "node:fs/promises";
import path from "node:path";
import { listActors, actorDir } from "../src/lib/actors/store";
import { listLocations } from "../src/lib/locations/store";
import { listPropRefs } from "../src/lib/library/prop-refs";
import { listOutfits, outfitFile } from "../src/lib/wardrobe/store";

async function exists(file: string): Promise<boolean> {
  try { await access(file); return true; } catch { return false; }
}

async function main() {
  const actors = await listActors();
  let approvedActors = 0;
  let actorMissing = 0;
  let pendingLooks = 0;
  for (const actor of actors) {
    if (actor.approval.status === "approved" && actor.references.masterPortrait) approvedActors += 1;
    const master = actor.references.masterPortrait;
    if (master && !(await exists(path.join(actorDir(actor.id), master)))) actorMissing += 1;
    for (const rec of Object.values(actor.packs?.outfit ?? {})) {
      if (rec.approval.status !== "approved") pendingLooks += 1;
    }
  }
  const outfits = await listOutfits();
  let outfitMissing = 0;
  let held = 0;
  const outfitStatus: Record<string, number> = {};
  for (const outfit of outfits) {
    outfitStatus[outfit.approval.status] = (outfitStatus[outfit.approval.status] ?? 0) + 1;
    if (outfit.hold) held += 1;
    const file = outfitFile(outfit);
    if (!file || !(await exists(file))) outfitMissing += 1;
    if (!outfit.pieces.length || !outfit.fit || !outfit.limitation) console.log(`outfit-thin ${outfit.id}`);
  }
  const locations = await listLocations();
  const plateStatus: Record<string, number> = {};
  let locationMissing = 0;
  const { plateFile } = await import("../src/lib/locations/store");
  for (const location of locations) {
    for (const plate of location.plates) {
      plateStatus[plate.status] = (plateStatus[plate.status] ?? 0) + 1;
      if (!(await exists(plateFile(location.profile.id, plate.file)))) locationMissing += 1;
    }
  }
  const props = await listPropRefs();
  const propStatus: Record<string, number> = {};
  for (const prop of props) propStatus[prop.status] = (propStatus[prop.status] ?? 0) + 1;
  console.log(JSON.stringify({
    actors: actors.length, approvedActors, actorMissingMaster: actorMissing, pendingLooks,
    outfits: outfits.length, outfitMissing, held, outfitStatus,
    locations: locations.length, plateStatus, locationMissing,
    props: props.length, propStatus, propHolds: props.filter((p) => p.hold).map((p) => p.id),
  }, null, 2));
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exit(1);
});
