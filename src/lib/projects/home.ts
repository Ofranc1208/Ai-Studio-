/** Pure helpers for the home screen's project picker. */
import type { Project } from "./schema";

/** Sandbox / test / end-to-end check projects: kept, but out of the way. */
export function looksLikeTest(p: Pick<Project, "id" | "displayName">): boolean {
  return /(^|[^a-z])(sandbox|test|e2e)([^a-z]|$)/i.test(`${p.id} ${p.displayName}`);
}

/** Hidden from the picker: archived on purpose, or (unless restored) it looks like a test project. */
export function isHiddenProject(p: Pick<Project, "id" | "displayName" | "archived">): boolean {
  if (p.archived === true) return true;
  if (p.archived === false) return false;
  return looksLikeTest(p);
}

export type BrandGroup<T> = { brandId: string | null; items: T[] };

/** Group projects by brand in the given brand order (no-brand last); empty groups are left out. Keeps item order. */
export function groupByBrand<T extends { brandId: string | null }>(items: T[], brandOrder: string[]): Array<BrandGroup<T>> {
  const groups: Array<BrandGroup<T>> = [];
  for (const id of brandOrder) {
    const list = items.filter((i) => i.brandId === id);
    if (list.length) groups.push({ brandId: id, items: list });
  }
  const rest = items.filter((i) => !i.brandId || !brandOrder.includes(i.brandId));
  if (rest.length) groups.push({ brandId: null, items: rest });
  return groups;
}

/** "just now", "12 min ago", "3 h ago", "yesterday", "Dec 2". */
export function ago(iso: string, now = Date.now()): string {
  const t = Date.parse(iso);
  if (!Number.isFinite(t)) return "";
  const min = Math.round((now - t) / 60_000);
  if (min < 1) return "just now";
  if (min < 60) return `${min} min ago`;
  const h = Math.round(min / 60);
  if (h < 24) return `${h} h ago`;
  const d = Math.round(h / 24);
  if (d === 1) return "yesterday";
  if (d < 7) return `${d} days ago`;
  return new Date(t).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "America/New_York" });
}

export const LAST_PROJECT_COOKIE = "studio_last_project";
export const LAST_BRAND_COOKIE = "studio_last_brand";

/** New projects start on Zynava (the only confirmed brand for now; the others are drafts). */
export const DEFAULT_BRAND_ID = "zynava";

/** The brand the start box offers: Zynava, else the last one used, else the brand of the newest project, else the first brand. A ?brand= link still wins on the New project page. */
export function defaultBrandId(brandIds: string[], lastUsed: string | null | undefined, newestProjectBrand: string | null | undefined): string {
  if (brandIds.includes(DEFAULT_BRAND_ID)) return DEFAULT_BRAND_ID;
  if (lastUsed && brandIds.includes(lastUsed)) return lastUsed;
  if (newestProjectBrand && brandIds.includes(newestProjectBrand)) return newestProjectBrand;
  return brandIds[0] ?? "zynava";
}
