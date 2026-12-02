/**
 * Import a master reference image for an actor (e.g. a still made outside the
 * studio). Versioned (master_v1.png, master_v2.png, ...), never overwrites, and
 * resets the actor's approval: every downstream approval pinned to the old
 * portrait becomes invalid at its next gate.
 */
import { readdir } from "node:fs/promises";
import path from "node:path";
import { StudioError } from "@/lib/comfy/errors";
import { sha256 } from "@/lib/media/hash";
import { IMAGE_EXTENSIONS, readImageSize } from "@/lib/media/image";
import { pendingApproval } from "@/lib/quality/approval";
import { writeBufferExclusive, writeJsonAtomic } from "@/lib/storage/atomic";
import type { Actor } from "./schema";
import { actorDir, readActor, writeActor } from "./store";

export type ReferenceSource = { provider: string; modelId?: string; license: string; licenseStatus?: "cleared" | "restricted" | "unknown"; notes?: string };

async function nextVersion(dir: string): Promise<number> {
  const files = await readdir(dir).catch(() => [] as string[]);
  const versions = files.map((f) => /^master_v(\d+)\./.exec(f)?.[1]).filter(Boolean).map(Number);
  return versions.length ? Math.max(...versions) + 1 : 1;
}

export async function importMasterReference(
  actorId: string,
  upload: { bytes: Buffer; name: string },
  input: { by: string; source: ReferenceSource },
  at = new Date().toISOString(),
): Promise<Actor> {
  if (!input.by.trim()) throw new StudioError("validation", "Importer name is required.");
  const ext = path.extname(upload.name).toLowerCase();
  if (!(IMAGE_EXTENSIONS as readonly string[]).includes(ext)) throw new StudioError("validation", `Reference images must be ${IMAGE_EXTENSIONS.join(", ")}.`);
  const size = readImageSize(upload.bytes);
  if (!size) throw new StudioError("validation", "The uploaded reference is not a readable PNG or JPEG.");
  const actor = await readActor(actorId);
  const dir = actorDir(actorId);
  const version = await nextVersion(dir);
  const file = `master_v${version}${ext}`;
  const hash = sha256(upload.bytes);
  await writeBufferExclusive(path.join(dir, file), upload.bytes);
  await writeJsonAtomic(path.join(dir, `master_v${version}.json`), {
    schema: "studio.actor-reference.v1",
    file,
    sha256: hash,
    width: size.width,
    height: size.height,
    originalName: path.basename(upload.name),
    importedBy: input.by,
    importedAt: at,
    source: { kind: "import", ...input.source },
    previous: actor.references.masterPortrait,
  });
  const prior = actor.approval.status === "approved" ? "; previous approval reset" : "";
  return writeActor({
    ...actor,
    references: { ...actor.references, masterPortrait: file },
    source: undefined,
    license: { model: input.source.modelId ?? input.source.provider, status: input.source.licenseStatus ?? "unknown", notes: input.source.license },
    approval: pendingApproval(),
    updatedAt: at,
    productionHistory: [...actor.productionHistory, { at, event: "master_reference_imported", detail: `${file} sha ${hash.slice(0, 12)} from ${input.source.provider}${prior}` }],
  });
}
