/**
 * Three production briefs against the real library.
 * Eligibility is applied first. The existing actor ranker (budget-guarded) chooses inside that list.
 * Pass --generate to render a keyframe, and only when the chosen references are already approved.
 */
import { approvedPackTiles, matchExpression, matchPerformance } from "../src/lib/actors/packs";
import { readActor } from "../src/lib/actors/store";
import { directorLlm } from "../src/lib/director/llm";
import { readLocation } from "../src/lib/locations/store";
import { loadFacts, planKeyframe } from "../src/lib/production/plan";
import { generateShot } from "../src/lib/projects/generate";
import { ProjectSchema, type Project } from "../src/lib/projects/schema";
import { createProject, projectExists } from "../src/lib/projects/store";
import { suggestCast, suggestLocations, suggestOutfits, suggestProps, type Pick3 } from "../src/lib/projects/suggest";

const BRIEFS = [
  { id: "readiness-supplement", brandId: "zynava", title: "Zynava supplement education", topic: "A short lesson on taking a daily supplement with water", objective: "wellness educator in a bright kitchen, plain bottle, calm explanation, no medical claim", previous: { cast: "zynava-p4-presenter", wardrobe: "smart-casual-masculine", location: "clinic-consult-room", prop: "supplement-bottle" } },
  { id: "readiness-food", brandId: null, title: "Food review", topic: "A lifestyle review of a home-cooked meal at the table", objective: "food review in a kitchen, empty plate, casual conversation, one person", previous: { cast: "cast-katie-brennan", wardrobe: "home-feminine", location: "modern-kitchen", prop: "dinner-plate" } },
  { id: "readiness-drama", brandId: null, title: "Cinematic short drama", topic: "A quiet night scene in a hotel room before a decision", objective: "short drama, evening interior, one person, composed, no logos", previous: { cast: "cast-arjun-mehta", wardrobe: "formal-evening", location: "restaurant", prop: "handbag" } },
];

const line = (picks: Pick3[]) => picks.map((pick) => `${pick.id}${pick.ready ? " eligible" : " awaiting approval"}: ${pick.why}`).join(" | ") || "(none)";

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
  const generate = process.argv.includes("--generate");
  const llm = directorLlm("actors");
  console.log(llm ? `ranker ${llm.provider} ${llm.model}` : "ranker off, word match inside the eligible list");
  for (const brief of BRIEFS) {
    const draft = projectFor(brief);
    const query = `${brief.topic} ${brief.objective}`;
    const cast = await suggestCast(draft);
    const actorId = cast.picks[0]?.id;
    const actor = actorId ? await readActor(actorId) : null;
    const outfits = await suggestOutfits(query, undefined, undefined, { actorGender: actor?.casting.gender ?? "", projectId: brief.id });
    const places = await suggestLocations(draft);
    const props = await suggestProps(query, undefined, undefined, brief.id);
    const place = places.picks[0];
    console.log(`\n${brief.title}`);
    console.log("cast", cast.source, line(cast.picks));
    console.log("was", brief.previous.cast);
    console.log("wardrobe", outfits.source, line(outfits.picks), outfits.unavailable ?? "");
    console.log("was", brief.previous.wardrobe);
    console.log("location", places.source, line(places.picks), places.unavailable ?? "");
    console.log("was", brief.previous.location);
    console.log("props", props.source, line(props.picks), props.unavailable ?? "");
    console.log("was", brief.previous.prop);
    if (!actor || !place) {
      console.log("PLAN blocked: no actor or no location match");
      continue;
    }
    const tiles = await approvedPackTiles(actor);
    const expression = matchExpression(query);
    const performance = matchPerformance(query);
    const tileIds = new Set(tiles.map((tile) => `${tile.pack}:${tile.id}`));
    console.log("actor", actor.displayName, actor.casting.gender || "gender unset");
    console.log("expression", expression.status, "id" in expression ? expression.id : "", tileIds.has(`expression:${"id" in expression ? expression.id : ""}`) ? "approved tile" : "no approved tile");
    console.log("performance", performance.status, "id" in performance ? performance.id : "", tileIds.has(`performance:${"id" in performance ? performance.id : ""}`) ? "approved tile" : "no approved tile");
    const location = await readLocation(place.id).catch(() => null);
    if (!location) {
      console.log("PLAN blocked: location record missing");
      continue;
    }
    const outfit = outfits.picks[0];
    const shot = {
      id: "s01", order: 1, durationS: 4, technique: "still-motion" as const,
      imagePrompt: `One person in a ${location.profile.displayName}. The person looks at the camera. No readable text.`,
      recipe: { id: "qwen-image-edit-2511-reference", inputs: {} },
      camera: { size: "wide", angle: "eye level", move: "locked off" },
      refs: { characterId: actor.id },
      lock: { setId: place.id, pose: "standing, one hand at the side" },
      performance: "A small change from neutral to a slight nod.",
      sceneId: "sc1",
    };
    const stored = ProjectSchema.parse({
      ...draft,
      cast: [{ actorId: actor.id, voiceId: null, role: "lead" }],
      locations: [{ locationId: place.id, why: place.why }],
      continuity: { wardrobe: outfit ? `${outfit.id}, words only until the board is approved` : "", props: props.picks.map((pick) => ({ id: pick.id, name: pick.id, note: pick.ready ? "approved still" : "awaiting approval", sheetFile: null })) },
      storyScenes: [{ id: "sc1", order: 0, title: brief.title, locationId: place.id, setting: location.profile.displayName, cast: [{ actorId: actor.id, wardrobe: outfit?.id ?? "", position: "center" }] }],
      shots: [shot],
    });
    const planned = await planKeyframe(stored, stored.shots[0]!, await loadFacts(stored));
    console.log("planner", planned.recipe.id, planned.references.slots.map((slot) => `${slot.key} ${slot.source} ${slot.id}`).join(" || ") || "no image slots");
    const usedPending = planned.references.slots.some((slot) => slot.source === "wardrobe" || slot.source === "prop");
    console.log(usedPending ? "PLAN error: an unattached board or prop entered the planner" : "planner left wardrobe boards and prop stills out");
    if (!generate) continue;
    if (!place.ready) {
      console.log("KEYFRAME blocked: the matching location is not approved");
      continue;
    }
    if (planned.references.conflict.length || planned.references.slots.some((slot) => !["actor-master", "actor-angle", "actor-pack", "location-plate"].includes(slot.source))) {
      console.log("KEYFRAME blocked: a reference is not an approved actor or location");
      continue;
    }
    if (!(await projectExists(brief.id))) {
      await createProject({
        id: brief.id, displayName: brief.title, brandId: brief.brandId, objective: brief.objective,
        format: stored.format, brief: stored.brief, cast: stored.cast, locations: stored.locations,
        continuity: stored.continuity, storyScenes: stored.storyScenes, shots: stored.shots,
      });
    }
    const made = await generateShot(brief.id, "s01", { step: "keyframe", seed: 45021 });
    console.log("KEYFRAME", "scene" in made && made.scene ? made.scene.id : "done");
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exit(1);
});
