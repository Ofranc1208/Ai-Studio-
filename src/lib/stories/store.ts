import { mkdir, readdir, readFile, rm } from "node:fs/promises";
import path from "node:path";
import { StudioError } from "@/lib/comfy/errors";
import { writeJsonAtomic } from "@/lib/storage/atomic";
import { assertSafeId, resolveUnder } from "@/lib/storage/paths";
import { storiesRoot } from "@/lib/storage/roots";
import { StoryPatchSchema, StorySchema, type SavedStory } from "./schema";

export function storyDir(id: string): string {
  return resolveUnder(storiesRoot(), assertSafeId(id, "story id"));
}

const metaPath = (id: string) => path.join(storyDir(id), "story.json");

export async function storyExists(id: string): Promise<boolean> {
  try {
    await readFile(metaPath(id), "utf8");
    return true;
  } catch {
    return false;
  }
}

export async function readStory(id: string): Promise<SavedStory> {
  const raw = JSON.parse(await readFile(metaPath(id), "utf8"));
  return StorySchema.parse(raw);
}

export async function writeStory(story: SavedStory): Promise<SavedStory> {
  const parsed = StorySchema.parse(story);
  await mkdir(storyDir(parsed.id), { recursive: true });
  await writeJsonAtomic(metaPath(parsed.id), parsed);
  return parsed;
}

export async function patchStory(id: string, patch: unknown, at = new Date().toISOString()): Promise<SavedStory> {
  const current = await readStory(id);
  const parsed = StoryPatchSchema.parse(patch);
  const incoming = patch && typeof patch === "object" && !Array.isArray(patch) ? patch as Record<string, unknown> : {};
  const overlay: Record<string, unknown> = {};
  for (const key of Object.keys(incoming)) {
    if (Object.prototype.hasOwnProperty.call(parsed, key)) overlay[key] = (parsed as Record<string, unknown>)[key];
  }
  const merged = StorySchema.parse({
    ...current,
    ...overlay,
    schema: "studio.story.v1",
    id: current.id,
    createdAt: current.createdAt,
    updatedAt: at,
  });
  return writeStory(merged);
}

export type StoryListItem = {
  id: string;
  brandId: string;
  label: string;
  stage: SavedStory["stage"];
  pick: number | null;
  projectId: string | null;
  topOverall: number | null;
  updatedAt: string;
  archived: boolean;
  ledgerRefs: SavedStory["ledgerRefs"];
};

function topOverall(story: SavedStory): number | null {
  if (!story.evaluation?.topics.length) return null;
  let best: number | null = null;
  for (const row of story.evaluation.topics) {
    if (row.overall != null && (best === null || row.overall > best)) best = row.overall;
  }
  return best;
}

export async function listStories(opts: { includeArchived?: boolean; brandId?: string } = {}): Promise<StoryListItem[]> {
  const root = storiesRoot();
  try {
    await mkdir(root, { recursive: true });
  } catch {
    return [];
  }
  const out: StoryListItem[] = [];
  for (const e of await readdir(root, { withFileTypes: true })) {
    if (!e.isDirectory()) continue;
    try {
      const story = await readStory(e.name);
      if (!opts.includeArchived && story.archived) continue;
      if (opts.brandId && story.brandId !== opts.brandId) continue;
      out.push({
        id: story.id,
        brandId: story.brandId,
        label: story.label,
        stage: story.stage,
        pick: story.pick,
        projectId: story.projectId,
        topOverall: topOverall(story),
        updatedAt: story.updatedAt,
        archived: story.archived,
        ledgerRefs: story.ledgerRefs,
      });
    } catch {
      // skip unreadable
    }
  }
  return out.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

/** Sol's factual note for the title linked to this project. Empty when the library has none. */
export async function credibilityNoteForProject(projectId: string, title: string): Promise<string> {
  const root = storiesRoot();
  let names: string[] = [];
  try {
    names = (await readdir(root, { withFileTypes: true })).filter((e) => e.isDirectory()).map((e) => e.name);
  } catch {
    return "";
  }
  const wanted = title.replace(/\s+/g, " ").trim();
  for (const name of names) {
    let story: SavedStory;
    try {
      story = await readStory(name);
    } catch {
      continue;
    }
    if (story.projectId !== projectId) continue;
    const row = story.evaluation?.topics.find((t) => t.topic.replace(/\s+/g, " ").trim() === wanted)
      ?? (story.pick != null ? story.evaluation?.topics[story.pick] : undefined);
    return row?.credibilityNote?.trim() ?? "";
  }
  return "";
}

/** Removes the story folder only. Does not delete linked projects or ledger lines. */
export async function deleteStory(id: string): Promise<void> {
  if (!(await storyExists(id))) throw new StudioError("validation", `Story "${id}" was not found.`);
  await rm(storyDir(id), { recursive: true, force: true });
}