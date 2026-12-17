/**
 * Shared movement references. A movement is not tied to an actor.
 * Purpose: import a file the owner already has, keep it pending, and resolve it only after the owner approves it.
 * Inputs: a local file path and a short description.
 * Outputs: motion.json under the library motion folder.
 * Dependencies: the managed library root and atomic JSON writes.
 * Side effects: copies one preview file. Does not call a model or a GPU.
 * Consumers: the Shorts resource step and the motion check on a shot.
 * Must not: approve a clip by itself, copy Mixamo into the library, or duplicate a movement per actor.
 * Tests: foundation.test.ts.
 */
import { copyFile, mkdir, readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { z } from "zod";
import { StudioError } from "@/lib/comfy/errors";
import { AUTOMATED_REVIEWER, pendingApproval, type ApprovalRecord } from "@/lib/quality/approval";
import { writeJsonAtomic } from "@/lib/storage/atomic";
import { managedLibraryRoot } from "@/lib/storage/roots";

const ID = z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);

export const MotionSchema = z.object({
  schema: z.literal("studio.motion.v1"),
  id: ID,
  title: z.string().min(1).max(120),
  description: z.string().max(400).default(""),
  source: z.string().min(1).max(200),
  license: z.object({
    status: z.enum(["owner", "unlicensed", "restricted"]),
    note: z.string().max(400).default(""),
  }),
  preview: z.string().min(1),
  durationS: z.number().positive().max(180),
  startPose: z.string().max(200).default(""),
  endPose: z.string().max(200).default(""),
  camera: z.string().max(120).default(""),
  interaction: z.string().max(120).default(""),
  workflows: z.array(z.string()).default([]),
  approval: z.object({
    status: z.enum(["draft", "pending_review", "approved", "rejected", "invalidated"]),
    by: z.string().nullable(),
    at: z.string().nullable(),
    notes: z.string().optional(),
  }),
  provenance: z.string().max(200).default("owner-import"),
});

export type MotionRecord = z.infer<typeof MotionSchema>;

export function motionsRoot(): string {
  return path.join(managedLibraryRoot(), "motion");
}

function motionDir(id: string): string {
  const parsed = ID.parse(id);
  return path.join(motionsRoot(), parsed);
}

async function readOne(id: string): Promise<MotionRecord | null> {
  try {
    return MotionSchema.parse(JSON.parse(await readFile(path.join(motionDir(id), "motion.json"), "utf8")));
  } catch {
    return null;
  }
}

export async function listMotions(): Promise<MotionRecord[]> {
  let names: string[] = [];
  try {
    names = await readdir(motionsRoot());
  } catch {
    return [];
  }
  const records = await Promise.all(names.map((name) => readOne(name)));
  return records.filter((record): record is MotionRecord => Boolean(record));
}

export async function readMotion(id: string): Promise<MotionRecord | null> {
  return readOne(id);
}

export async function importMotion(input: {
  id: string;
  title: string;
  sourceFile: string;
  source: string;
  license: MotionRecord["license"];
  durationS: number;
  description?: string;
  workflows?: string[];
}): Promise<MotionRecord> {
  const id = ID.parse(input.id);
  const dir = motionDir(id);
  await mkdir(dir, { recursive: true });
  const ext = path.extname(input.sourceFile) || ".mp4";
  const preview = `preview${ext}`;
  await copyFile(input.sourceFile, path.join(dir, preview));
  const record = MotionSchema.parse({
    schema: "studio.motion.v1",
    id,
    title: input.title,
    description: input.description ?? "",
    source: input.source,
    license: input.license,
    preview,
    durationS: input.durationS,
    workflows: input.workflows ?? [],
    approval: pendingApproval(),
    provenance: "owner-import",
  });
  await writeJsonAtomic(path.join(dir, "motion.json"), record);
  return record;
}

export async function reviewMotion(id: string, decision: "approve" | "reject", by: string): Promise<MotionRecord> {
  if (!by.trim() || by === AUTOMATED_REVIEWER) {
    throw new StudioError("validation", "Only the owner can approve a movement. Nothing was approved.");
  }
  const current = await readOne(id);
  if (!current) throw new StudioError("validation", "That movement is not in the library.");
  if (decision === "approve" && current.license.status !== "owner") {
    throw new StudioError("validation", "An unlicensed movement cannot be approved for production.");
  }
  const approval: ApprovalRecord = { status: decision === "approve" ? "approved" : "rejected", by, at: new Date().toISOString(), notes: "" };
  const next = MotionSchema.parse({ ...current, approval });
  await writeJsonAtomic(path.join(motionDir(id), "motion.json"), next);
  return next;
}

/** The preview file, only when the owner approved an owner-licensed movement. */
export async function resolveMotion(id: string): Promise<{ file: string; workflows: string[] } | null> {
  if (!id) return null;
  const record = await readOne(id);
  if (!record || record.approval.status !== "approved" || record.license.status !== "owner") return null;
  return { file: path.join(motionDir(id), record.preview), workflows: record.workflows };
}
