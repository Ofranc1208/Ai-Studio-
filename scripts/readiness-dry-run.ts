/**
 * Three production dry runs against the real library. No paid writer calls.
 * A keyframe is generated only when every reference the planner selects is already approved.
 * Unapproved wardrobe boards and prop stills are named and are not attached.
 */
import { approvedPackTiles } from "../src/lib/actors/packs";
import { readActor } from "../src/lib/actors/store";
import { listLocations, readLocation } from "../src/lib/locations/store";
import { loadFacts, planKeyframe } from "../src/lib/production/plan";
import { generateShot } from "../src/lib/projects/generate";
import { ProjectSchema, type Project } from "../src/lib/projects/schema";
import { createProject, projectExists } from "../src/lib/projects/store";
import { suggestCast, suggestLocations, suggestOutfits, suggestProps } from "../src/lib/projects/suggest";

const noPaid = async () => { throw new Error("dry run"); };

const BRIEFS = [
  { id: "readiness-supplement", brandId: "zynava", title: "Zynava supplement education", topic: "A short lesson on taking a daily supplement with water", objective: "wellness educator in a bright kitchen, plain bottle, calm explanation, no medical claim" },
  { id: "readiness-food", brandId: null, title: "Food review", topic: "A lifestyle review of a home-cooked meal at the table", objective: "food review in a kitchen, empty plate, casual conversation, one person" },
  { id: "readiness-drama", brandId: null, title: "Cinematic short drama", topic: "A quiet night scene in a hotel room before a decision", objective: "short drama, evening interior, one person, composed, no logos" },
];

function projectFor(brief: (typeof BRIEFS)[number]): Project {
  return ProjectSchema.parse({
    schema: "studio.project.v1",
    id: brief.id,
    displayName: brief.title,
    brandId: brief.brandId,
    objective: brief.objective,
    format: { durationS: 8, width: 1080, height: 1920, fps: 30, maxCutS: 4 },
    brief: { topic: brief.topic },
    createdAt: "2026-12-08T00:00:00.000Z",
    updatedAt: "2026-12-08T00:00:00.000Z",
  });
}

async function main() {
  const locations = await listLocations();
  const approvedIds = new Set(locations.filter((location) => location.plates.some((plate) => plate.status === "approved")).map((location) => location.profile.id));
  for (const brief of BRIEFS) {
    const draft = projectFor(brief);
    const cast = await suggestCast(draft, noPaid);
    const outfits = await suggestOutfits(`${brief.topic} ${brief.objective}`, noPaid);
    const places = await suggestLocations(draft, noPaid);
    const props = await suggestProps(`${brief.topic} ${brief.objective}`, noPaid);
    const actorId = cast.picks[0]?.id;
    const placeId = places.picks.map((pick) => pick.id).find((id) => approvedIds.has(id)) ?? [...approvedIds][0];
    console.log(`\n${brief.title}`);
    console.log("cast", cast.source, cast.picks.map((pick) => `${pick.id}: ${pick.why}`).join(" | "));
    console.log("wardrobe", outfits.picks.map((pick) => `${pick.id}: ${pick.why}`).join(" | "), "(pending boards, not attached)");
    console.log("locations", places.picks.map((pick) => `${pick.id}${approvedIds.has(pick.id) ? " approved-plate" : " pending-only"}: ${pick.why}`).join(" | "));
    console.log("props", props.picks.map((pick) => `${pick.id}: ${pick.why}`).join(" | "), "(pending stills, sheetFile not set)");
    if (!actorId || !placeId) {
      console.log("KEYFRAME skipped: no approved actor or location");
      continue;
    }
    const actor = await readActor(actorId);
    const tiles = await approvedPackTiles(actor);
    console.log("approved tiles", tiles.map((tile) => `${tile.pack}:${tile.id}`).join(", ") || "none");
    const location = await readLocation(placeId);
    const outfit = outfits.picks[0];
    const shot = {
      id: "s01", order: 1, durationS: 4, technique: "still-motion" as const,
      imagePrompt: `One person in a ${location.profile.displayName}. ${outfit ? `Clothes in words only: ${outfit.id}.` : ""} The person looks at the camera, calm. No readable text.`,
      recipe: { id: "qwen-image-edit-2511-reference", inputs: {} },
      camera: { size: "wide", angle: "eye level", move: "locked off" },
      refs: { characterId: actorId },
      lock: { setId: placeId, pose: "standing, relaxed, one hand at the side" },
      performance: "A small change from neutral to a slight nod.",
      sceneId: "sc1",
    };
    const stored = ProjectSchema.parse({
      ...draft,
      cast: [{ actorId, voiceId: null, role: "lead" }],
      locations: [{ locationId: placeId, why: "approved plate available" }],
      continuity: { wardrobe: outfit ? `${outfit.id}, words only, no clothing photo` : "", props: props.picks.map((pick) => ({ id: pick.id, name: pick.id, note: "recommended, not attached", sheetFile: null })) },
      storyScenes: [{ id: "sc1", order: 0, title: brief.title, locationId: placeId, setting: location.profile.displayName, cast: [{ actorId, wardrobe: outfit?.id ?? "", position: "center" }] }],
      shots: [shot],
    });
    const planned = await planKeyframe(stored, stored.shots[0]!, await loadFacts(stored));
    const slots = planned.references.slots.map((slot) => `${slot.key} ${slot.source} ${slot.id} ${slot.why}`);
    console.log("planner", planned.recipe.id, slots.join(" || ") || "no image slots");
    if (planned.references.conflict.length) {
      console.log("KEYFRAME blocked", planned.references.conflict.join("; "));
      continue;
    }
    const allowed = new Set(["actor-master", "actor-angle", "actor-pack", "location-plate"]);
    if (!planned.references.slots.every((slot) => allowed.has(slot.source))) {
      console.log("KEYFRAME skipped: a slot is not an approved actor or location reference");
      continue;
    }
    if (!(await projectExists(brief.id))) {
      await createProject({
        id: brief.id, displayName: brief.title, brandId: brief.brandId, objective: brief.objective,
        format: stored.format, brief: stored.brief, cast: stored.cast, locations: stored.locations,
        continuity: stored.continuity, storyScenes: stored.storyScenes, shots: stored.shots,
      });
    }
    try {
      const made = await generateShot(brief.id, "s01", { step: "keyframe", seed: 45021 });
      const sceneId = "scene" in made && made.scene ? made.scene.id : "none";
      console.log("KEYFRAME", sceneId, brief.id);
    } catch (error) {
      console.log("KEYFRAME failed", brief.id, error instanceof Error ? error.message : String(error));
    }
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exit(1);
});
