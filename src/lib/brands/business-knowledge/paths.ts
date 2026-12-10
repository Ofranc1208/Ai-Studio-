/**
 * Approved business research files on D:, one folder per brand.
 * Purpose: paths only. Consumers: store.ts.
 */
import path from "node:path";
import { brandsRoot } from "@/lib/storage/roots";

export const APPROVED_FILE = "business-research.approved.md";
export const PENDING_FILE = "business-research.pending.md";
export const PREVIOUS_FILE = "business-research.previous.md";

export function brandDir(brandId: string): string {
  return path.join(brandsRoot(), brandId);
}

export function approvedPath(brandId: string): string {
  return path.join(brandDir(brandId), APPROVED_FILE);
}

export function pendingPath(brandId: string): string {
  return path.join(brandDir(brandId), PENDING_FILE);
}

export function previousPath(brandId: string): string {
  return path.join(brandDir(brandId), PREVIOUS_FILE);
}