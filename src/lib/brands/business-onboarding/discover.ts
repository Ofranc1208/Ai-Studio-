import { StudioError } from "@/lib/comfy/errors";
import { readBrandProfile, saveBrandProfile } from "@/lib/brands/store";
import type { Chat } from "@/lib/director/llm";
import { fetchCompanyPages } from "./fetch-pages";
import { synthesizeCompanyOverview } from "./overview";
import { confirmOverview, discardPendingOverview, readConfirmedOverview, readPendingOverview, savePagesSnapshot, savePendingOverview } from "./store";

/** Run website discovery: fetch pages, Luna overview, save pending (does not change confirmed profile). */
export async function runCompanyDiscovery(brandId: string, website: string, chat?: Chat) {
  const profile = await readBrandProfile(brandId);
  const site = website.trim() || profile.website?.trim() || "";
  if (!site) throw new StudioError("validation", "Enter the official company website first.");
  const { pages, skipped, attempted } = await fetchCompanyPages(site);
  const overview = await synthesizeCompanyOverview(profile, site, pages, chat);
  await savePagesSnapshot(brandId, pages, { skipped, attempted });
  await savePendingOverview(brandId, overview);
  await saveBrandProfile(brandId, { website: site });
  return {
    pages: pages.map((p) => ({ url: p.url, title: p.title, textLength: p.text.length })),
    skipped,
    attempted,
    overview,
    status: "pending" as const,
  };
}

export async function getCompanyDiscoveryState(brandId: string) {
  const confirmed = await readConfirmedOverview(brandId);
  const pending = await readPendingOverview(brandId);
  return {
    status: confirmed ? ("confirmed" as const) : pending ? ("pending" as const) : ("none" as const),
    overview: confirmed ?? pending,
    pending: Boolean(pending && !confirmed),
  };
}

export async function confirmCompanyOverview(brandId: string) {
  const overview = await confirmOverview(brandId);
  return { overview, status: "confirmed" as const };
}

export async function discardCompanyOverview(brandId: string) {
  await discardPendingOverview(brandId);
  return { status: "none" as const };
}

export { readConfirmedOverview };