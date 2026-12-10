/**
 * Read and write approved business research on D:.
 * Purpose: one pending file, one approved file, one previous backup. No extra derivatives.
 */
import { access, mkdir, readFile, unlink, writeFile } from "node:fs/promises";
import { StudioError } from "@/lib/comfy/errors";
import { sha256 } from "@/lib/media/hash";
import { readBrandProfile, saveBrandProfile } from "../store";
import type { BrandProfile } from "../brands";
import { approvedPath, brandDir, pendingPath, previousPath } from "./paths";
import { extractSectionD, validateResearchMarkdown } from "./parse";

export type ResearchStatus = "none" | "pending" | "approved";

export async function researchStatus(profile: BrandProfile): Promise<ResearchStatus> {
  return profile.businessResearch?.status ?? "none";
}

async function exists(file: string): Promise<boolean> {
  try {
    await access(file);
    return true;
  } catch {
    return false;
  }
}

export async function savePendingResearch(brandId: string, markdown: string): Promise<BrandProfile> {
  const profile = await readBrandProfile(brandId);
  validateResearchMarkdown(markdown, profile);
  await mkdir(brandDir(brandId), { recursive: true });
  await writeFile(pendingPath(brandId), markdown.replace(/^\uFEFF/, "").trim(), "utf8");
  const at = new Date().toISOString();
  return saveBrandProfile(brandId, {
    businessResearch: { status: "pending", uploadedAt: at, approvedAt: profile.businessResearch?.approvedAt },
  }, at);
}

export async function readPendingResearch(brandId: string): Promise<string | null> {
  try {
    return await readFile(pendingPath(brandId), "utf8");
  } catch {
    return null;
  }
}

/** Last owner-approved report on disk. Stays readable while a newer upload is pending review. */
export async function readApprovedResearch(brandId: string): Promise<string | null> {
  const profile = await readBrandProfile(brandId);
  if (!profile.businessResearch?.approvedAt) return null;
  try {
    return await readFile(approvedPath(brandId), "utf8");
  } catch {
    return null;
  }
}

export async function approvePendingResearch(brandId: string, by: string): Promise<BrandProfile> {
  const reviewer = by.trim();
  if (!reviewer) throw new StudioError("validation", "A person must approve business research.");
  const pending = await readPendingResearch(brandId);
  if (!pending) throw new StudioError("validation", "There is no pending research to approve.");
  const profile = await readBrandProfile(brandId);
  validateResearchMarkdown(pending, profile);
  await mkdir(brandDir(brandId), { recursive: true });
  if (await exists(approvedPath(brandId))) {
    await writeFile(previousPath(brandId), await readFile(approvedPath(brandId), "utf8"), "utf8");
  }
  await writeFile(approvedPath(brandId), pending.trim(), "utf8");
  await unlink(pendingPath(brandId)).catch(() => undefined);
  const at = new Date().toISOString();
  return saveBrandProfile(brandId, {
    businessResearch: {
      status: "approved",
      uploadedAt: profile.businessResearch?.uploadedAt ?? at,
      approvedAt: at,
      approvedBy: reviewer,
      reportSha256: sha256(pending),
    },
  }, at);
}

export async function rejectPendingResearch(brandId: string): Promise<BrandProfile> {
  const profile = await readBrandProfile(brandId);
  if (!(await exists(pendingPath(brandId)))) throw new StudioError("validation", "There is no pending research to reject.");
  await unlink(pendingPath(brandId));
  const status = profile.businessResearch?.approvedAt ? "approved" : "none";
  return saveBrandProfile(brandId, {
    businessResearch: {
      status,
      uploadedAt: profile.businessResearch?.uploadedAt,
      approvedAt: profile.businessResearch?.approvedAt,
      approvedBy: profile.businessResearch?.approvedBy,
      reportSha256: profile.businessResearch?.reportSha256,
    },
  });
}

export async function approvedKnowledgeSectionD(brandId: string): Promise<string | null> {
  const raw = await readApprovedResearch(brandId);
  if (!raw) return null;
  try {
    return extractSectionD(raw);
  } catch {
    return null;
  }
}