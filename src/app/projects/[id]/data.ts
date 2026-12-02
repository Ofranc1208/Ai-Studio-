import { notFound } from "next/navigation";
import { cache } from "react";
import { projectProgress } from "@/lib/projects/progress";
import type { Project } from "@/lib/projects/schema";
import { readProject } from "@/lib/projects/store";

/** One read of the project and its progress per request (layout + page share it). */
export const loadProject = cache(async (id: string): Promise<Project> => {
  try {
    return await readProject(id);
  } catch {
    notFound();
  }
});

export const loadProgress = cache(async (id: string) => projectProgress(await loadProject(id)));
