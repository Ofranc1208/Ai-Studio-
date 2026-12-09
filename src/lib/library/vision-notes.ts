import { readFile } from "node:fs/promises";
import path from "node:path";
import { z } from "zod";
import { actorDir } from "@/lib/actors/store";
import { locationDir } from "@/lib/locations/store";
import { writeJsonAtomic } from "@/lib/storage/atomic";
import { outfitDir } from "@/lib/wardrobe/store";

export const VisionNoteSchema = z.object({
  sha256: z.string().min(8),
  role: z.enum(["master", "look", "board", "plate"]).default("master"),
  outfitId: z.string().default(""),
  seen: z.string().max(800).default(""),
  suitability: z.string().max(800).default(""),
  placement: z.string().max(400).default(""),
  limits: z.string().max(400).default(""),
  at: z.string(),
});
export type VisionNote = z.infer<typeof VisionNoteSchema>;

export const VisionFileSchema = z.object({
  schema: z.literal("studio.vision-notes.v1"),
  kind: z.enum(["actor", "outfit", "location"]),
  id: z.string(),
  notes: z.array(VisionNoteSchema).default([]),
});
export type VisionFile = z.infer<typeof VisionFileSchema>;

export type VisionKind = VisionFile["kind"];
export type VisionDraft = { seen: string; suitability: string; placement: string; limits: string };

export function visionPath(kind: VisionKind, id: string): string {
  if (kind === "actor") return path.join(actorDir(id), "vision.json");
  if (kind === "location") return path.join(locationDir(id), "vision.json");
  return path.join(outfitDir(id, id), "vision.json");
}

export async function readVision(kind: VisionKind, id: string): Promise<VisionFile | null> {
  try {
    return VisionFileSchema.parse(JSON.parse(await readFile(visionPath(kind, id), "utf8")));
  } catch {
    return null;
  }
}

export function noteForHash(file: VisionFile | null, sha: string): VisionNote | null {
  return file?.notes.find((n) => n.sha256 === sha) ?? null;
}

export function noteByRole(file: VisionFile | null, role: VisionNote["role"]): VisionNote | null {
  return file?.notes.find((n) => n.role === role) ?? null;
}

/** Suitability stays the recorded text. The picture supplies what is visible, where a person can stand, and visible limits. */
export function composeVision(kind: "actor" | "look" | "outfit" | "location", draft: VisionDraft, recordedSuitability: string): VisionDraft {
  return {
    seen: draft.seen.trim().slice(0, 800),
    suitability: recordedSuitability.trim().slice(0, 800),
    placement: (kind === "location" ? draft.placement : "").trim().slice(0, 400),
    limits: draft.limits.trim().slice(0, 400),
  };
}

export function parseVisionReply(raw: string): VisionDraft | null {
  const m = raw.match(/\{[\s\S]*\}/);
  if (!m) return null;
  try {
    const j = JSON.parse(m[0]) as Record<string, unknown>;
    const text = (k: string) => (typeof j[k] === "string" ? j[k] : "");
    return { seen: text("seen"), suitability: text("suitability"), placement: text("placement"), limits: text("limits") };
  } catch {
    return null;
  }
}

export function visionAsk(kind: "actor" | "look" | "outfit" | "location", label: string): string {
  const focus = kind === "location"
    ? "placement: where one person could stand or sit, using only furniture and space you can see."
    : "placement: leave empty.";
  return [
    `This picture is ${label}.`,
    `Reply with JSON only: {"seen":"","suitability":"","placement":"","limits":""}`,
    "seen: only what is visible.",
    "suitability: leave empty.",
    focus,
    "limits: a visible defect, an extra copy of a garment, smoke, or an object that does not belong. Otherwise empty.",
    "Do not name a job, personality, age, ethnicity, or ability.",
  ].join("\n");
}

/** Append a note for this file hash. The same hash is not written twice. */
export async function rememberVision(kind: VisionKind, id: string, note: VisionNote): Promise<"skipped" | "written"> {
  const existing = await readVision(kind, id);
  if (noteForHash(existing, note.sha256)) return "skipped";
  const next: VisionFile = {
    schema: "studio.vision-notes.v1",
    kind,
    id,
    notes: [...(existing?.notes ?? []), VisionNoteSchema.parse(note)],
  };
  await writeJsonAtomic(visionPath(kind, id), next);
  return "written";
}
