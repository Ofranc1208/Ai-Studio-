import { access, mkdir, readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { StudioError } from "@/lib/comfy/errors";
import { writeJsonAtomic } from "@/lib/storage/atomic";
import { assertSafeId, resolveUnder } from "@/lib/storage/paths";
import { projectsRoot } from "@/lib/storage/roots";
import { ProjectInputSchema, ProjectSchema, type Project } from "./schema";
import { projectIssues } from "./shots";

export function projectDir(id: string): string {
  return resolveUnder(projectsRoot(), assertSafeId(id));
}

/** A file inside one project folder (never outside it). */
export function projectFile(id: string, rel: string): string {
  return resolveUnder(projectDir(id), rel);
}

const metaPath = (id: string) => path.join(projectDir(id), "project.json");

export async function projectExists(id: string): Promise<boolean> {
  try {
    await access(metaPath(id));
    return true;
  } catch {
    return false;
  }
}

export async function readProject(id: string): Promise<Project> {
  return ProjectSchema.parse(JSON.parse(await readFile(metaPath(id), "utf8")));
}

/** Validates and writes; structural errors (duplicate ids, cuts pointing at unknown shots...) are refused. */
export async function writeProject(p: Project): Promise<Project> {
  const parsed = ProjectSchema.parse(p);
  const { errors } = projectIssues(parsed);
  if (errors.length) throw new StudioError("validation", `Project ${parsed.id}: ${errors.join("; ")}`);
  await mkdir(projectDir(parsed.id), { recursive: true });
  await writeJsonAtomic(metaPath(parsed.id), parsed);
  return parsed;
}

/** Create a project from a plan (typed in the app or pasted from the Director prompt). Never overwrites. */
export async function createProject(raw: unknown, at = new Date().toISOString()): Promise<Project> {
  const input = ProjectInputSchema.parse(raw);
  if (await projectExists(input.id)) throw new StudioError("validation", `Project "${input.id}" already exists.`);
  return writeProject({ ...input, schema: "studio.project.v1", renders: [], history: [{ at, event: "created" }], createdAt: at, updatedAt: at });
}

/** Replace the plan fields of an existing project; renders and history are kept. */
export async function updateProject(id: string, raw: unknown, at = new Date().toISOString()): Promise<Project> {
  const current = await readProject(id);
  const input = ProjectInputSchema.parse({ ...(raw as object), id });
  return writeProject({ ...current, ...input, history: [...current.history, { at, event: "plan_updated" }], updatedAt: at });
}

export async function listProjects(): Promise<Project[]> {
  const root = projectsRoot();
  try {
    await mkdir(root, { recursive: true });
  } catch {
    return [];
  }
  const out: Project[] = [];
  for (const e of await readdir(root, { withFileTypes: true })) {
    if (!e.isDirectory()) continue;
    try {
      out.push(await readProject(e.name));
    } catch {
      // Skip unreadable folders.
    }
  }
  return out.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}
