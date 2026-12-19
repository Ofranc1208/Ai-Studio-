/**
 * Create one missing library reference and leave it pending.
 * Purpose: call the existing builder for a prepared role.
 * Inputs: the role id and a builder. Tests pass the builder.
 * Outputs: the pending asset id, prompt, workflow, and file.
 * Dependencies: the preparation record.
 * Side effects: the builder writes the asset. This file only marks the role pending.
 * Consumers: the story route.
 * Must not: approve the asset or generate the picture.
 * Tests: prep.test.ts.
 */
import { StudioError } from "@/lib/comfy/errors";
import { createActor } from "@/lib/actors/store";
import { generateActorPortrait } from "@/lib/actors/generate-portrait";
import { generateLocationMaster, generatePropReference, generateWardrobeBoard } from "@/lib/library/continue";
import { markRolePending, readPrep, type PrepRole } from "./prep";

export type BuiltReference = { id: string; prompt: string; workflowId: string; file: string };

function slug(text: string): string {
  const id = text.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40);
  return id || "reference";
}

/** The live builder. Tests do not call this. */
export async function buildMissingReference(role: PrepRole): Promise<BuiltReference> {
  const prompt = role.adaptations[0] || role.occurrences.map((item) => item.text).join(" ");
  const id = slug(role.occurrences[0]?.text || role.id);
  if (role.kind === "person") {
    await createActor({ id, displayName: id, appearance: prompt, personality: "Prepared for this picture." }).catch(() => undefined);
    const made = await generateActorPortrait({ actorId: id, prompt });
    return { id, prompt, workflowId: "z-image-turbo-portrait", file: made.file };
  }
  if (role.kind === "place") {
    await generateLocationMaster({ id, name: id, category: "interior", prompt });
    return { id, prompt, workflowId: "z-image-turbo-portrait", file: `${id}_master_wide_v1.png` };
  }
  if (role.kind === "wardrobe") {
    await generateWardrobeBoard(id);
    return { id, prompt, workflowId: "z-image-turbo-portrait", file: "board_v1.png" };
  }
  if (role.kind === "lettering") throw new StudioError("validation", "Lettering is drawn on the picture. It is not a library reference.");
  await generatePropReference({ id, name: id, prompt });
  return { id, prompt, workflowId: "z-image-turbo-portrait", file: "ref_v1.png" };
}

export async function createReference(projectId: string, roleId: string, build: (role: PrepRole) => Promise<BuiltReference> = buildMissingReference) {
  const prep = await readPrep(projectId);
  const role = prep?.roles.find((item) => item.id === roleId);
  if (!role) throw new StudioError("validation", "That role is not in the preparation record. Nothing was created.");
  const made = await build(role);
  await markRolePending(projectId, roleId, made.prompt);
  return { ...made, status: "pending_review" as const, workflowId: made.workflowId };
}
