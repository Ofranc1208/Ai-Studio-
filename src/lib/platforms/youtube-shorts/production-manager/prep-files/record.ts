/**
 * The preparation file.
 * Purpose: read and edit production-prep.v1.json.
 * Inputs: a project id and one role, label, or record change.
 * Outputs: the saved preparation record.
 * Dependencies: the project file store.
 * Side effects: one prep file. Does not copy selections onto shots.
 * Consumers: prep.ts.
 * Must not: import prep.ts, call a model, or write project.json.
 */
import { readFile } from "node:fs/promises";
import { z } from "zod";
import { projectFile } from "@/lib/projects/store";
import { writeJsonAtomic } from "@/lib/storage/atomic";
import type { LabelBox } from "../picture-fit";
import type { ResourceNeed } from "../requirements";

export const PREP_SCHEMA = "studio.youtubeShortsProductionPrep.v1";
export const PREP_FILE = "platforms/youtube-shorts/production-prep.v1.json";

export const PREP_KINDS = ["person", "place", "wardrobe", "object", "lettering"] as const;
export type PrepKind = (typeof PREP_KINDS)[number];

export type Occurrence = { index: number; kind: PrepKind; shotIds: string[]; text: string; need: ResourceNeed };
export type Candidate = { id: string; line: string; standing?: "approved" | "pending" };

const OccurrenceSchema = z.object({
  index: z.number().int().nonnegative(),
  kind: z.enum(PREP_KINDS),
  shotIds: z.array(z.string()),
  text: z.string(),
  need: z.enum(["none", "reuse", "review", "adapt", "create"]),
});

const RoleSchema = z.object({
  id: z.string(),
  kind: z.enum(PREP_KINDS),
  occurrences: z.array(OccurrenceSchema),
  selection: z.object({ libraryId: z.string().nullable(), version: z.number(), reason: z.string(), by: z.string() }).nullable(),
  ownerOverride: z.boolean(),
  adaptations: z.array(z.string()),
  standing: z.enum(["abstain", "selected", "ambiguous", "missing", "pending-review", "unsure"]),
  slotFit: z.enum(["unknown", "fits", "prompt", "blocked"]),
  slotNote: z.string(),
  stale: z.boolean(),
});

const PrepSchema = z.object({
  schema: z.literal(PREP_SCHEMA),
  revision: z.string(),
  inputHash: z.string(),
  modelId: z.string().nullable(),
  stale: z.boolean(),
  roles: z.array(RoleSchema),
  response: z.unknown().nullable(),
  pictures: z.array(z.object({ shotIds: z.array(z.string()), libraryIds: z.array(z.string()), stale: z.boolean() })),
  labels: z.array(z.object({ shotIds: z.array(z.string()), box: z.object({ xFrac: z.number(), yFrac: z.number(), wFrac: z.number(), hFrac: z.number() }).nullable() })),
  splits: z.array(z.string()),
});

export type PrepRole = z.infer<typeof RoleSchema>;
export type PrepRecord = z.infer<typeof PrepSchema>;

export async function readPrep(projectId: string): Promise<PrepRecord | null> {
  try {
    const parsed = PrepSchema.safeParse(JSON.parse(await readFile(projectFile(projectId, PREP_FILE), "utf8")));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

export async function writePrep(projectId: string, record: PrepRecord): Promise<PrepRecord> {
  await writeJsonAtomic(projectFile(projectId, PREP_FILE), record);
  return record;
}

export async function markRolePending(projectId: string, roleId: string, prompt: string): Promise<PrepRecord> {
  const prep = await readPrep(projectId);
  if (!prep) throw new Error("Prepare the storyboard before creating a reference.");
  const roles = prep.roles.map((role) => role.id === roleId ? { ...role, standing: "pending-review" as const, selection: null, slotNote: prompt, adaptations: [prompt] } : role);
  if (!roles.some((role) => role.id === roleId)) throw new Error("That role is not in the preparation record.");
  return writePrep(projectId, { ...prep, roles });
}

export async function overrideRole(projectId: string, roleId: string, libraryId: string): Promise<PrepRecord> {
  const prep = await readPrep(projectId);
  if (!prep) throw new Error("Prepare the storyboard before overriding a role.");
  const roles = prep.roles.map((role) => role.id === roleId ? {
    ...role,
    ownerOverride: true,
    standing: "selected" as const,
    selection: { libraryId, version: (role.selection?.version ?? 0) + 1, reason: "Owner override.", by: "owner" },
  } : role);
  return writePrep(projectId, { ...prep, roles });
}

export async function confirmLabel(projectId: string, shotIds: string[], box: LabelBox): Promise<PrepRecord> {
  const prep = await readPrep(projectId);
  if (!prep) throw new Error("Prepare the storyboard before confirming a label box.");
  const key = [...shotIds].sort().join(",");
  const labels = prep.labels.filter((item) => [...item.shotIds].sort().join(",") !== key).concat({ shotIds, box });
  return writePrep(projectId, { ...prep, labels });
}

export function labelFor(prep: PrepRecord | null, shotIds: string[]): LabelBox | null {
  const key = [...shotIds].sort().join(",");
  return prep?.labels.find((item) => [...item.shotIds].sort().join(",") === key)?.box ?? null;
}
