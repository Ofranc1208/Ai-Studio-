import { access, mkdir, readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { StudioError } from "@/lib/comfy/errors";
import { writeJsonAtomic } from "@/lib/storage/atomic";
import { assertSafeId, resolveUnder } from "@/lib/storage/paths";
import { projectsRoot } from "@/lib/storage/roots";
import { ProjectInputSchema, ProjectSchema, type Project } from "./schema";
import { acquireLockFile } from "./project-lock";
import { projectIssues } from "./shots";

const queues = new Map<string, Promise<unknown>>();

function enqueue<T>(key: string, job: () => Promise<T>): Promise<T> {
  const previous = queues.get(key) ?? Promise.resolve();
  const run = previous.then(job, job);
  queues.set(key, run.then(() => undefined, () => undefined));
  return run;
}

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

function checked(project: Project): Project {
  const parsed = ProjectSchema.parse(project);
  const { errors } = projectIssues(parsed);
  if (errors.length) throw new StudioError("validation", `Project ${parsed.id}: ${errors.join("; ")}`);
  return parsed;
}

async function persist(project: Project): Promise<Project> {
  const dir = projectDir(project.id);
  await mkdir(dir, { recursive: true });
  const release = await acquireLockFile(path.join(dir, "project.json.lock"));
  try {
    await writeJsonAtomic(metaPath(project.id), project);
    return project;
  } finally {
    await release();
  }
}

/** Validates and writes; structural errors (duplicate ids, cuts pointing at unknown shots...) are refused. The lock is only this write. */
export async function writeProject(p: Project): Promise<Project> {
  const parsed = checked(p);
  return enqueue(projectDir(parsed.id), () => persist(parsed));
}

/** Read, check, and write while holding project.json.lock. The mutate function must not call writeProject. */
export async function updateLocked(id: string, mutate: (project: Project) => Project | Promise<Project>): Promise<Project> {
  return enqueue(projectDir(id), async () => {
    const dir = projectDir(id);
    await mkdir(dir, { recursive: true });
    const release = await acquireLockFile(path.join(dir, "project.json.lock"));
    try {
      const next = checked(await mutate(await readProject(id)));
      await writeJsonAtomic(metaPath(id), next);
      return next;
    } finally {
      await release();
    }
  });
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
