/**
 * The picture file.
 * Purpose: copy one keyframe, draw a flat label, or draw a text card.
 * Inputs: the shot, the revision, and an optional draw stand-in.
 * Outputs: the project-relative file and its hash.
 * Dependencies: generate.ts for the keyframe, and commit.ts for the card save.
 * Side effects: one image file under the project. The card also commits the project.
 * Consumers: stills.ts.
 * Must not: import stills.ts or queue a second job.
 */
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { StudioError } from "@/lib/comfy/errors";
import { resolveFfmpeg, runProcess, systemFont } from "@/lib/editor/media";
import { sha256 } from "@/lib/media/hash";
import { readBrandProfile } from "@/lib/brands/store";
import { generateShot } from "@/lib/projects/generate";
import { cardArgs, cardColors, wrapCard } from "@/lib/projects/cards";
import type { Project, Shot, Take } from "@/lib/projects/schema";
import { projectFile } from "@/lib/projects/store";
import { sceneFile } from "@/lib/scenes/store";
import { labelDrawArgs } from "../picture-fit";
import { quotedText, stillRevisionNote, type Requirement } from "../requirements";
import { commitStill, type SaveProject } from "./commit";

export type StillFile = { file: string; sha256: string };

export async function renderPictureFile(projectId: string, primary: string, shotIds: string[], revision: string, options?: {
  blankLabel?: boolean;
  label?: { text: string; box: { xFrac: number; yFrac: number; wFrac: number; hFrac: number }; width: number; height: number };
  render?: (args: string[]) => Promise<void>;
}): Promise<StillFile & { candidate: Take; recipe: Shot["recipe"]; imagePrompt: string; sceneId: string }> {
  const rendered = await generateShot(projectId, primary, { step: "keyframe", visualRevision: revision, sharedShotIds: shotIds }, { picture: true, blankLabel: options?.blankLabel });
  if (!rendered || typeof rendered !== "object" || !("deferred" in rendered) || !rendered.deferred) {
    throw new StudioError("validation", "The still did not produce an image. Nothing was shared.");
  }
  const bytes = await readFile(sceneFile(rendered.scene.id, rendered.scene.image.file));
  const hash = sha256(bytes);
  const rel = `stills/${primary}-${hash.slice(0, 12)}.png`;
  const out = projectFile(projectId, rel);
  await mkdir(path.dirname(out), { recursive: true });
  await writeFile(out, bytes);
  let finalHash = hash;
  if (options?.label?.text) {
    const labeled = `${out}.labeled.png`;
    const font = systemFont();
    if (!font) throw new StudioError("validation", "The label could not be drawn. Nothing was generated.");
    const draw = options.render ?? (async (args: string[]) => {
      const result = await runProcess(resolveFfmpeg().path, args, 60_000);
      if (result.code !== 0) throw new StudioError("validation", "The label could not be drawn. Nothing was generated.");
    });
    await draw(labelDrawArgs({ text: options.label.text, box: options.label.box, width: options.label.width, height: options.label.height, font, source: out, dest: labeled }));
    const labeledBytes = await readFile(labeled);
    await writeFile(out, labeledBytes);
    finalHash = sha256(labeledBytes);
  }
  return { file: rel, sha256: finalHash, candidate: rendered.candidate, recipe: rendered.recipe ?? null, imagePrompt: rendered.imagePrompt ?? "", sceneId: rendered.scene.id };
}

export async function composeCard(project: Project, shotIds: string[], revision: string, requirements: Requirement[], save: SaveProject, render?: (args: string[]) => Promise<void>) {
  const text = requirements.filter((row) => row.lettering).map((row) => quotedText(row.text)).filter(Boolean).join(" ") || requirements.find((row) => row.lettering)?.text || "";
  const font = systemFont();
  if (!text.trim() || !font) throw new StudioError("validation", "The text card has no lettering to draw. Nothing was generated.");
  const primary = shotIds[0]!;
  const rel = `cards/${primary}-picture.png`;
  const out = projectFile(project.id, rel);
  await mkdir(path.dirname(out), { recursive: true });
  const brand = project.brandId ? await readBrandProfile(project.brandId).catch(() => null) : null;
  const draw = render ?? (async (args: string[]) => {
    const result = await runProcess(resolveFfmpeg().path, args, 60_000);
    if (result.code !== 0) throw new StudioError("validation", "The text card could not be drawn. Nothing was generated.");
  });
  await draw(cardArgs(wrapCard(text), cardColors(brand?.colors ?? ""), project.format.width, project.format.height, font, out));
  const hash = sha256(await readFile(out));
  const at = new Date().toISOString();
  const ref = { kind: "file" as const, id: null, file: rel, sha256: hash, version: 1, note: stillRevisionNote(revision) };
  const candidate: Take = { ...ref, takeId: "cand-picture", recipeId: "text-card", recipeFingerprint: null, promptId: null, seed: null, experimental: false, source: null, sourceHash: null, at };
  const graphic: { candidate: Take; recipe: null; technique: "graphic"; event: "picture_card" } = { candidate, recipe: null, technique: "graphic", event: "picture_card" };
  await commitStill(project.id, shotIds, revision, text, rel, hash, graphic, save);
}
