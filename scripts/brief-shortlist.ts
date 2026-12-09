/**
 * Word-match shortlist for five briefs against the real libraries.
 * Does not call the writer, does not generate, and does not write a project.
 */
import { currentVersion } from "../src/lib/actors/angles";
import { listActors } from "../src/lib/actors/store";
import type { Actor } from "../src/lib/actors/schema";
import { listLocations } from "../src/lib/locations/store";
import { rankByMatch, suggestCast, suggestLocations, suggestOutfits } from "../src/lib/projects/suggest";
import type { Project } from "../src/lib/projects/schema";
import { listOutfits } from "../src/lib/wardrobe/store";
import { visionCostUsd } from "../src/lib/wardrobe/vision";

const silent = async () => "";

const briefs = [
  { name: "presenter", topic: "a calm presenter explaining a product to camera", objective: "one person, studio, clear and steady" },
  { name: "ugc", topic: "a casual home testimonial about a daily supplement", objective: "phone-style, kitchen or living room, relaxed" },
  { name: "business", topic: "an office meeting explaining a business payout", objective: "professional clothes, seated conversation" },
  { name: "short-drama", topic: "a quiet evening conversation in a dining room", objective: "formal dinner, composed, indoor night" },
  { name: "multi-character", topic: "two people talking at a kitchen table, one listening", objective: "home, everyday clothes, a conversation between two people" },
];

function project(topic: string, objective: string): Project {
  return { id: "brief-check", displayName: topic, brandId: null, brief: { topic }, objective } as Project;
}

const actorLine = (a: Actor) => `${a.displayName} ${a.casting.vibe} ${a.casting.goodFor} ${a.casting.why}`;

async function main(): Promise<void> {
  const actors = await listActors();
  const approved = actors.filter((a) => a.approval.status === "approved" && a.references.masterPortrait);
  const locations = (await listLocations()).filter((l) => l.plates.length);
  const outfits = await listOutfits();
  const outfitIds = outfits.map((outfit) => outfit.id);
  let linked = 0;
  let unpinned = 0;
  let pinned = 0;
  for (const a of actors) {
    for (const id of outfitIds) {
      const cur = currentVersion(a.packs?.outfit?.[id]);
      if (!cur) continue;
      linked++;
      if (cur.outfitSha256) pinned++;
      else unpinned++;
    }
  }
  console.log(`actors=${actors.length} approvedMasters=${approved.length} locationsWithPlates=${locations.length} outfits=${outfits.length}`);
  console.log(`starter looks linked=${linked} pinned=${pinned} unpinned=${unpinned}`);
  console.log(`vision worst-case for 315 images: $${visionCostUsd(315).toFixed(4)}`);
  const knownActors = new Set(approved.map((a) => a.id));
  const knownLocations = new Set(locations.map((l) => l.profile.id));
  const knownOutfits = new Set(outfits.map((o) => o.id));
  for (const b of briefs) {
    const p = project(b.topic, b.objective);
    const cast = await suggestCast(p, silent, approved);
    const place = await suggestLocations(p, silent, locations, "");
    const clothes = await suggestOutfits(`${b.topic} ${b.objective}`, silent, outfits);
    for (const pick of cast.picks) if (!knownActors.has(pick.id)) throw new Error(`unknown actor ${pick.id}`);
    for (const pick of place.picks) if (!knownLocations.has(pick.id)) throw new Error(`unknown location ${pick.id}`);
    for (const pick of clothes.picks) if (!knownOutfits.has(pick.id)) throw new Error(`unknown outfit ${pick.id}`);
    console.log(`\n${b.name} source=${cast.source}/${place.source}/${clothes.source}`);
    console.log(`  cast: ${cast.picks.map((x) => x.id).join(", ") || "(none)"}`);
    console.log(`  locations: ${place.picks.map((x) => x.id).join(", ") || "(none)"}`);
    console.log(`  outfits: ${clothes.picks.map((x) => x.id).join(", ") || "(none)"}`);
  }
  const ranked = rankByMatch(approved, (a) => a.id, actorLine, "kitchen table conversation", null, 3);
  console.log(`\nword-match sample: ${ranked.map((r) => r.id).join(", ")}`);
}

main().catch((err) => {
  console.error(err instanceof Error ? err.stack ?? err.message : err);
  process.exit(1);
});
