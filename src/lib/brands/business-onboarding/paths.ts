import path from "node:path";
import { brandDir } from "@/lib/brands/business-knowledge/paths";

export function onboardingDir(brandId: string): string {
  return path.join(brandDir(brandId), "onboarding");
}

export function pagesSnapshotPath(brandId: string): string {
  return path.join(onboardingDir(brandId), "pages.json");
}

export function overviewPendingPath(brandId: string): string {
  return path.join(onboardingDir(brandId), "overview.pending.json");
}

export function overviewConfirmedPath(brandId: string): string {
  return path.join(onboardingDir(brandId), "overview.confirmed.json");
}

export function researchAssignmentPath(brandId: string): string {
  return path.join(onboardingDir(brandId), "research-assignment.json");
}