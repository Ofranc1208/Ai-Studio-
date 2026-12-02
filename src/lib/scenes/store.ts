import { access, mkdir, readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { assertSafeId, resolveUnder } from "@/lib/storage/paths";
import { scenesRoot } from "@/lib/storage/roots";
import { writeJsonAtomic } from "@/lib/storage/atomic";
import { SceneSchema, type Scene } from "./schema";

export function sceneDir(id: string): string {
  return resolveUnder(scenesRoot(), assertSafeId(id));
}

export function sceneFile(id: string, file: string): string {
  return resolveUnder(sceneDir(id), file);
}

const metaPath = (id: string) => path.join(sceneDir(id), "scene.json");

export async function sceneExists(id: string): Promise<boolean> {
  try {
    await access(metaPath(id));
    return true;
  } catch {
    return false;
  }
}

export async function readScene(id: string): Promise<Scene> {
  return SceneSchema.parse(JSON.parse(await readFile(metaPath(id), "utf8")));
}

export async function writeScene(scene: Scene): Promise<Scene> {
  const parsed = SceneSchema.parse(scene);
  await mkdir(sceneDir(parsed.id), { recursive: true });
  await writeJsonAtomic(metaPath(parsed.id), parsed);
  return parsed;
}

export async function listScenes(filter: { projectId?: string } = {}): Promise<Scene[]> {
  const root = scenesRoot();
  try {
    await mkdir(root, { recursive: true });
  } catch {
    return [];
  }
  const scenes: Scene[] = [];
  for (const entry of await readdir(root, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    try {
      const s = await readScene(entry.name);
      if (!filter.projectId || s.projectId === filter.projectId) scenes.push(s);
    } catch {
      // Skip unreadable folders.
    }
  }
  return scenes.sort((a, b) => a.id.localeCompare(b.id));
}
