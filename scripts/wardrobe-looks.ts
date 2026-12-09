/**
 * Representative fitted looks only. Three pairs, not the actor library.
 * A look that already matches the current master and outfit file is skipped.
 */
import { generateActorLook } from "../src/lib/library/continue";

const PAIRS: [string, string][] = [
  ["cast-arjun-mehta", "professional-masculine-charcoal"],
  ["cast-amara-okafor", "everyday-feminine"],
  ["cast-arjun-mehta", "everyday-unisex"],
];

async function main() {
  for (const [actorId, outfitId] of PAIRS) {
    const result = await generateActorLook(actorId, outfitId, 42021);
    console.log(`${new Date().toISOString()} ${actorId} ${outfitId} ${JSON.stringify(result)}`);
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exit(1);
});
