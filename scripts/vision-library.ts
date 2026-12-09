/**
 * Library vision notes and a Luna-versus-word-match check.
 * Does not generate pictures and does not approve anything.
 * It can write vision notes, casting.json sidecars, and a prop purpose on a project. It does not write actor.json.
 * Suitability is copied from the existing record. The picture supplies seen, placement, and limits.
 */
import path from "node:path";
import { writeCastingSidecar } from "../src/lib/actors/casting-profile";
import { currentVersion } from "../src/lib/actors/angles";
import { listActors, actorDir } from "../src/lib/actors/store";
import type { Actor } from "../src/lib/actors/schema";
import { costOf, priceOf } from "../src/lib/cost/pricing";
import { openAiResponse, visionJpeg } from "../src/lib/cost/providers";
import { chatFor, directorLlm, modelForJob } from "../src/lib/director/llm";
import { actorUse, locationUse, outfitUse } from "../src/lib/library/suitability";
import { composeVision, noteForHash, parseVisionReply, readVision, rememberVision, visionAsk, type VisionKind, type VisionNote } from "../src/lib/library/vision-notes";
import { listLocations, plateFile } from "../src/lib/locations/store";
import { sha256FileOrMissing } from "../src/lib/media/hash";
import { isOpenAiEnabled } from "../src/lib/openai";
import { listProjects, writeProject } from "../src/lib/projects/store";
import { purposeFromNote } from "../src/lib/projects/prop-notes";
import { suggestCast, suggestLocations, suggestOutfits } from "../src/lib/projects/suggest";
import type { Project } from "../src/lib/projects/schema";
import { listOutfits, outfitFile } from "../src/lib/wardrobe/store";
import { visionCostUsd } from "../src/lib/wardrobe/vision";

const CAP = 0.5;
const price = priceOf("openai", "gpt-6-luna");

type Target = { kind: VisionKind; id: string; role: VisionNote["role"]; outfitId: string; file: string; label: string; suitability: string };

function actorSuitability(a: Actor): string {
  return actorUse(a.casting);
}

async function targets(): Promise<Target[]> {
  const out: Target[] = [];
  const outfits = await listOutfits();
  for (const a of await listActors()) {
    const master = a.references.masterPortrait;
    if (master) out.push({ kind: "actor", id: a.id, role: "master", outfitId: "", file: path.join(actorDir(a.id), master), label: `${a.displayName} portrait`, suitability: actorSuitability(a) });
    for (const o of outfits) {
      const cur = currentVersion(a.packs?.outfit?.[o.id]);
      if (!cur) continue;
      out.push({ kind: "actor", id: a.id, role: "look", outfitId: o.id, file: path.join(actorDir(a.id), cur.file), label: `${a.displayName} wearing ${o.name}`, suitability: outfitUse(o) });
    }
  }
  for (const o of outfits) {
    const file = outfitFile(o);
    if (!file) continue;
    out.push({ kind: "outfit", id: o.id, role: "board", outfitId: o.id, file, label: `${o.name} outfit`, suitability: outfitUse(o) });
  }
  for (const l of await listLocations()) {
    const plate = l.plates.find((p) => p.angle === "master_wide") ?? l.plates[0];
    if (!plate) continue;
    const p = l.profile;
    out.push({ kind: "location", id: p.id, role: "plate", outfitId: "", file: plateFile(p.id, plate.file), label: `${p.displayName} plate`, suitability: locationUse(p) });
  }
  return out;
}

async function props(): Promise<void> {
  let filled = 0;
  let appearance = 0;
  for (const project of await listProjects()) {
    let dirty = false;
    const next = project.continuity.props.map((prop) => {
      if (prop.purpose.trim()) return prop;
      const purpose = purposeFromNote(prop.note);
      if (!purpose) {
        if (prop.note.trim()) appearance += 1;
        return prop;
      }
      dirty = true;
      filled += 1;
      return { ...prop, purpose };
    });
    if (dirty) await writeProject({ ...project, continuity: { ...project.continuity, props: next }, updatedAt: new Date().toISOString() });
  }
  console.log(`props purpose filled from a use sentence=${filled}; appearance notes left as notes=${appearance}`);
}

async function briefs(): Promise<void> {
  const llm = directorLlm("actors");
  if (!llm) {
    console.log("SELECTION writer is off, so only word match is available.");
    return;
  }
  const chat = chatFor(llm, "actors", { studio: "library-vision" });
  const silent = async () => "";
  const rows = [
    { name: "presenter", topic: "a calm presenter explaining a product to camera", objective: "one person, studio, clear and steady" },
    { name: "ugc", topic: "a casual home testimonial about a daily supplement", objective: "phone-style, kitchen or living room, relaxed" },
    { name: "business", topic: "an office meeting explaining a business payout", objective: "professional clothes, seated conversation" },
    { name: "short-drama", topic: "a quiet evening conversation in a dining room", objective: "formal dinner, composed, indoor night" },
    { name: "multi-character", topic: "two people talking at a kitchen table, one listening", objective: "home, everyday clothes, a conversation between two people" },
  ];
  for (const b of rows) {
    const p = { id: "brief-check", displayName: b.topic, brandId: null, brief: { topic: b.topic }, objective: b.objective } as Project;
    const [castL, castM, placeL, placeM, clothesL, clothesM] = await Promise.all([
      suggestCast(p, chat), suggestCast(p, silent),
      suggestLocations(p, chat, undefined, ""), suggestLocations(p, silent, undefined, ""),
      suggestOutfits(`${b.topic} ${b.objective}`, chat), suggestOutfits(`${b.topic} ${b.objective}`, silent),
    ]);
    console.log(`\n${b.name}`);
    console.log(`  luna cast: ${castL.picks.map((x) => x.id).join(", ")} (${castL.source})`);
    console.log(`  match cast: ${castM.picks.map((x) => x.id).join(", ")}`);
    console.log(`  luna locations: ${placeL.picks.map((x) => x.id).join(", ")} (${placeL.source})`);
    console.log(`  match locations: ${placeM.picks.map((x) => x.id).join(", ")}`);
    console.log(`  luna outfits: ${clothesL.picks.map((x) => x.id).join(", ")} (${clothesL.source})`);
    console.log(`  match outfits: ${clothesM.picks.map((x) => x.id).join(", ")}`);
  }
}

async function main(): Promise<void> {
  if (!price) throw new Error("No price for the vision model.");
  const actors = await listActors();
  for (const a of actors) await writeCastingSidecar(a);
  console.log(`casting sidecars=${actors.length}`);
  await props();
  const jobs = await targets();
  const estimate = visionCostUsd(jobs.length);
  console.log(`vision worst-case for ${jobs.length} images: $${estimate.toFixed(4)} cap=$${CAP.toFixed(2)}`);
  if (estimate > CAP) throw new Error(`Estimate $${estimate.toFixed(4)} is over the $${CAP.toFixed(2)} cap. Nothing was called.`);
  if (!isOpenAiEnabled()) {
    console.log("BLOCKER OpenAI vision is off. Casting sidecars were written. No picture was sent.");
    return;
  }
  let spent = 0;
  let written = 0;
  let skipped = 0;
  let failed = 0;
  for (const job of jobs) {
    if (spent + visionCostUsd(1) > CAP) {
      console.log(`STOP spent $${spent.toFixed(4)} at the cap`);
      break;
    }
    const sha = await sha256FileOrMissing(job.file);
    if (sha === "missing") continue;
    if (noteForHash(await readVision(job.kind, job.id), sha)) {
      skipped += 1;
      continue;
    }
    try {
      const reply = await openAiResponse({
        scope: { studio: "library-vision" },
        task: "library-vision",
        model: modelForJob("scoring"),
        instructions: "You describe only what is visible. Leave suitability empty. Do not invent a job, personality, age, ethnicity, or ability.",
        text: visionAsk(job.role === "look" ? "look" : job.role === "board" ? "outfit" : job.role === "plate" ? "location" : "actor", job.label),
        images: [await visionJpeg(job.file)],
        maxOutputTokens: 400,
        effort: "low",
      });
      const draft = parseVisionReply(reply.text);
      if (!draft) throw new Error("no JSON");
      const note = composeVision(job.role === "look" ? "look" : job.role === "board" ? "outfit" : job.role === "plate" ? "location" : "actor", draft, job.suitability);
      const saved = await rememberVision(job.kind, job.id, { sha256: sha, role: job.role, outfitId: job.outfitId, ...note, at: new Date().toISOString() });
      if (saved === "written") written += 1;
      else skipped += 1;
      spent += reply.usage ? costOf(price, reply.usage) : visionCostUsd(1);
      if ((written + skipped) % 20 === 0) console.log(`progress written=${written} skipped=${skipped} failed=${failed} spent=$${spent.toFixed(4)}`);
    } catch (error) {
      failed += 1;
      console.log(`FAIL ${job.kind} ${job.id} ${job.role} ${error instanceof Error ? error.message : error}`);
      if (failed >= 5 && written === 0) throw error;
    }
  }
  console.log(`vision done written=${written} skipped=${skipped} failed=${failed} spent=$${spent.toFixed(4)}`);
  if (process.env.VISION_SKIP_BRIEFS === "1") return;
  await briefs();
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
