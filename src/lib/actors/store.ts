import type { z } from "zod";
import { access, mkdir, readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { ActorSchema, CastingSchema, type Actor } from "./schema";
import { actorsRoot, assertSafeId, resolveUnder } from "@/lib/storage/paths";
import { writeJsonAtomic } from "@/lib/storage/atomic";
import { StudioError } from "@/lib/comfy/errors";

export function actorDir(id: string): string {
  return resolveUnder(actorsRoot(), assertSafeId(id));
}

export function actorMetaPath(id: string): string {
  return path.join(actorDir(id), "actor.json");
}

export async function ensureActorsRoot(): Promise<{ ok: boolean; path: string; error?: string }> {
  const root = actorsRoot();
  try {
    await mkdir(root, { recursive: true });
    await access(root);
    return { ok: true, path: root };
  } catch (error) {
    return { ok: false, path: root, error: error instanceof Error ? error.message : String(error) };
  }
}

export async function listActors(): Promise<Actor[]> {
  const ready = await ensureActorsRoot();
  if (!ready.ok) return [];
  const entries = await readdir(ready.path, { withFileTypes: true });
  const actors: Actor[] = [];
  for (const entry of entries) {
    if (!entry.isDirectory()) continue;
    try {
      actors.push(await readActor(entry.name));
    } catch {
      // Skip unreadable folders rather than failing the library browser.
    }
  }
  return actors.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export async function readActor(id: string): Promise<Actor> {
  const raw = await readFile(actorMetaPath(id), "utf8");
  return ActorSchema.parse(JSON.parse(raw));
}

export async function writeActor(actor: Actor): Promise<Actor> {
  const parsed = ActorSchema.parse(actor);
  const dest = actorMetaPath(parsed.id);
  try {
    await access(dest);
    // Never overwrite unless we are updating the same actor record in place.
  } catch {
    await mkdir(actorDir(parsed.id), { recursive: true });
  }
  await writeJsonAtomic(dest, parsed);
  return parsed;
}

export async function createActor(input: {
  id: string;
  displayName: string;
  appearance: string;
  personality: string;
  casting?: Partial<z.input<typeof CastingSchema>>;
  presentation?: { subject: string; pronoun: "His" | "Her" | "Their" };
}): Promise<Actor> {
  const id = assertSafeId(input.id);
  const ready = await ensureActorsRoot();
  if (!ready.ok) {
    throw new StudioError("unknown", `Actor library is unavailable: ${ready.error}`);
  }
  try {
    await access(actorMetaPath(id));
    throw new StudioError("validation", `Actor "${id}" already exists.`);
  } catch (error) {
    if (error instanceof StudioError) throw error;
  }
  const now = new Date().toISOString();
  const actor: Actor = {
    schema: "studio.actor.v1",
    id,
    displayName: input.displayName,
    appearance: input.appearance,
    personality: input.personality,
    presentation: input.presentation ?? { subject: "presenter", pronoun: "Their" },
    references: {
      masterPortrait: null,
      front: null,
      side: null,
      threeQuarter: null,
      waistUp: null,
      fullBody: null,
      voiceProfile: null,
      localVoiceProfile: null,
    },
    angles: {},
    packs: { expression: {}, performance: {}, interaction: {}, outfit: {}, detail: {} },
    sample: null,
    referenceVideo: null,
    casting: CastingSchema.parse(input.casting ?? {}),
    createdAt: now,
    updatedAt: now,
    license: { model: "unassigned", status: "unknown" },
    approval: { status: "draft", by: null, at: null },
    productionHistory: [{ at: now, event: "created" }],
  };
  return writeActor(actor);
}

/** Update the casting notes (good for, tags, recommended voice). Merges with what is there. */
export async function updateCasting(id: string, patch: Partial<z.input<typeof CastingSchema>>, at = new Date().toISOString()): Promise<Actor> {
  const actor = await readActor(id);
  const casting = CastingSchema.parse({ ...actor.casting, ...patch });
  return writeActor({ ...actor, casting, updatedAt: at, productionHistory: [...actor.productionHistory, { at, event: "casting_updated", detail: casting.goodFor.slice(0, 120) }] });
}

/** Rename an actor or rewrite the looks text (no effect on images or approvals). */
export async function updateActorText(id: string, patch: { displayName?: string; appearance?: string; personality?: string }, at = new Date().toISOString()): Promise<Actor> {
  const actor = await readActor(id);
  const next = { ...actor, ...Object.fromEntries(Object.entries(patch).filter(([, v]) => typeof v === "string")) };
  if (next.displayName === actor.displayName && next.appearance === actor.appearance && next.personality === actor.personality) return actor;
  return writeActor({ ...next, updatedAt: at, productionHistory: [...actor.productionHistory, { at, event: "details_updated", detail: Object.keys(patch).join(", ") }] });
}
