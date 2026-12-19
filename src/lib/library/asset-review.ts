/**
 * Owner decisions for location plates, wardrobe outfits, and props.
 * Purpose: write the approval the existing accept path already reads.
 * Inputs: the library id and the owner's approve or reject.
 * Outputs: the updated record. Replace returns the asset to pending.
 * Dependencies: the location, wardrobe, and prop files already on disk.
 * Side effects: one sidecar or json file. Does not approve a picture and does not start a GPU job unless replace calls a builder.
 * Consumers: the library routes and the Production Manager row.
 * Must not: approve a missing file, or mark a still approved.
 * Tests: asset-review.test.ts.
 */
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { StudioError } from "@/lib/comfy/errors";
import { sha256FileOrMissing } from "@/lib/media/hash";
import { decide, pendingApproval, type ApprovalRecord } from "@/lib/quality/approval";
import { writeJsonAtomic } from "@/lib/storage/atomic";
import { locationDir, readLocation, type Location } from "@/lib/locations/store";
import { listPropRefs, propsRoot } from "@/lib/library/prop-refs";
import { outfitDir, readOutfit } from "@/lib/wardrobe/store";
import { OutfitSchema, type Outfit } from "@/lib/wardrobe/schema";

export type AssetDecision = { decision: "approved" | "rejected"; by: string; notes?: string };

function approvalFor(input: AssetDecision, pins: Record<string, string>, at: string): ApprovalRecord {
  return decide({ decision: input.decision === "approved" ? "approve" : "reject", by: input.by, notes: input.notes, pins, at });
}

async function latestPlate(id: string): Promise<{ file: string; full: string; sidecar: string }> {
  const dir = path.join(locationDir(id), "cinematic");
  const names = await readdir(dir).catch(() => [] as string[]);
  const pngs = names.filter((name) => name.endsWith(".png")).sort();
  const file = pngs[pngs.length - 1];
  if (!file) throw new StudioError("validation", `${id} has no plate to review.`);
  return { file, full: path.join(dir, file), sidecar: path.join(dir, file.replace(/\.png$/, ".json")) };
}

/** Approve or reject the current plate. A missing picture cannot be approved. */
export async function reviewLocationPlate(id: string, input: AssetDecision, at = new Date().toISOString()): Promise<Location> {
  const plate = await latestPlate(id);
  const hash = await sha256FileOrMissing(plate.full);
  if (input.decision === "approved" && hash === "missing") throw new StudioError("validation", "Cannot approve: the plate file is missing.");
  const current = JSON.parse(await readFile(plate.sidecar, "utf8").catch(() => "{}")) as Record<string, unknown>;
  await writeJsonAtomic(plate.sidecar, { ...current, approval: approvalFor(input, { "location.plate": hash }, at) });
  return readLocation(id);
}

/** Approve or reject the outfit record acceptResource reads. */
export async function reviewOutfit(id: string, input: AssetDecision, at = new Date().toISOString()): Promise<Outfit> {
  const outfit = await readOutfit(id);
  if (!outfit) throw new StudioError("validation", `${id} is not a wardrobe outfit.`);
  const hash = outfit.file ? await sha256FileOrMissing(path.join(outfitDir(outfit.category, outfit.id), outfit.file)) : "missing";
  if (input.decision === "approved" && (hash === "missing" || !outfit.file)) throw new StudioError("validation", "Cannot approve: the wardrobe board is missing.");
  const next = OutfitSchema.parse({ ...outfit, approval: approvalFor(input, { "wardrobe.board": hash }, at) });
  await writeJsonAtomic(path.join(outfitDir(next.category, next.id), "outfit.json"), next);
  return next;
}

/** Approve or reject prop.json. acceptResource reads this status. */
export async function reviewProp(id: string, input: AssetDecision, at = new Date().toISOString()): Promise<{ id: string; status: string }> {
  const file = path.join(propsRoot(), id, "prop.json");
  const current = JSON.parse(await readFile(file, "utf8")) as { file?: string; approval?: { status?: string } };
  const image = path.join(propsRoot(), id, current.file || "ref_v1.png");
  const hash = await sha256FileOrMissing(image);
  if (input.decision === "approved" && hash === "missing") throw new StudioError("validation", "Cannot approve: the prop still is missing.");
  const approval = approvalFor(input, { "prop.still": hash }, at);
  await writeJsonAtomic(file, { ...current, approval });
  const listed = (await listPropRefs()).find((item) => item.id === id);
  return { id, status: listed?.status ?? approval.status };
}

/** Call the existing builder again and leave the asset pending. The builder is injected in tests. */
export async function replaceLibraryAsset(kind: "location" | "wardrobe" | "prop", id: string, rebuild: (id: string) => Promise<unknown>): Promise<{ id: string; status: "pending_review" }> {
  await rebuild(id);
  if (kind === "location") {
    const plate = await latestPlate(id);
    const current = JSON.parse(await readFile(plate.sidecar, "utf8").catch(() => "{}")) as Record<string, unknown>;
    await writeJsonAtomic(plate.sidecar, { ...current, approval: pendingApproval() });
  } else if (kind === "wardrobe") {
    const outfit = await readOutfit(id);
    if (!outfit) throw new StudioError("validation", `${id} is not a wardrobe outfit.`);
    await writeJsonAtomic(path.join(outfitDir(outfit.category, outfit.id), "outfit.json"), OutfitSchema.parse({ ...outfit, approval: pendingApproval() }));
  } else {
    const file = path.join(propsRoot(), id, "prop.json");
    const current = JSON.parse(await readFile(file, "utf8")) as Record<string, unknown>;
    await writeJsonAtomic(file, { ...current, approval: pendingApproval() });
  }
  return { id, status: "pending_review" };
}
