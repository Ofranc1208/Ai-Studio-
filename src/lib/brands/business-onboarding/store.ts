import { mkdir, readFile, unlink } from "node:fs/promises";
import { StudioError } from "@/lib/comfy/errors";
import { writeJsonAtomic } from "@/lib/storage/atomic";
import type { FetchedPage, PageFetchAttempt, SkippedPage } from "./fetch-pages";
import { CompanyOverviewDoc, type CompanyOverviewDoc as Overview } from "./overview";
import {
  onboardingDir,
  overviewConfirmedPath,
  overviewPendingPath,
  pagesSnapshotPath,
  researchAssignmentPath,
} from "./paths";

export type ResearchAssignment = {
  fullPromptMarkdown: string;
  researchFocus: string[];
  generatedAt: string;
};

export async function savePagesSnapshot(
  brandId: string,
  pages: FetchedPage[],
  audit?: { skipped?: SkippedPage[]; attempted?: PageFetchAttempt[] },
): Promise<void> {
  await mkdir(onboardingDir(brandId), { recursive: true });
  await writeJsonAtomic(pagesSnapshotPath(brandId), {
    pages,
    skipped: audit?.skipped ?? [],
    attempted: audit?.attempted ?? [],
  });
}

export async function readPagesSnapshot(brandId: string): Promise<FetchedPage[] | null> {
  try {
    const j = JSON.parse(await readFile(pagesSnapshotPath(brandId), "utf8")) as { pages?: FetchedPage[] };
    return j.pages ?? null;
  } catch {
    return null;
  }
}

export async function savePendingOverview(brandId: string, overview: Overview): Promise<void> {
  await mkdir(onboardingDir(brandId), { recursive: true });
  await writeJsonAtomic(overviewPendingPath(brandId), overview);
}

export async function readPendingOverview(brandId: string): Promise<Overview | null> {
  try {
    return CompanyOverviewDoc.parse(JSON.parse(await readFile(overviewPendingPath(brandId), "utf8")));
  } catch {
    return null;
  }
}

export async function confirmOverview(brandId: string): Promise<Overview> {
  const pending = await readPendingOverview(brandId);
  if (!pending) throw new StudioError("validation", "There is no company overview waiting for confirmation.");
  await mkdir(onboardingDir(brandId), { recursive: true });
  await writeJsonAtomic(overviewConfirmedPath(brandId), pending);
  await unlink(overviewPendingPath(brandId)).catch(() => undefined);
  return pending;
}

export async function readConfirmedOverview(brandId: string): Promise<Overview | null> {
  try {
    return CompanyOverviewDoc.parse(JSON.parse(await readFile(overviewConfirmedPath(brandId), "utf8")));
  } catch {
    return null;
  }
}

export async function discardPendingOverview(brandId: string): Promise<void> {
  await unlink(overviewPendingPath(brandId)).catch(() => undefined);
}

export async function saveResearchAssignment(brandId: string, assignment: ResearchAssignment): Promise<void> {
  await mkdir(onboardingDir(brandId), { recursive: true });
  await writeJsonAtomic(researchAssignmentPath(brandId), assignment);
}

export async function readResearchAssignment(brandId: string): Promise<ResearchAssignment | null> {
  try {
    const j = JSON.parse(await readFile(researchAssignmentPath(brandId), "utf8")) as ResearchAssignment;
    if (!j.fullPromptMarkdown?.trim()) return null;
    return j;
  } catch {
    return null;
  }
}