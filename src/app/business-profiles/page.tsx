import { redirect } from "next/navigation";
import { BusinessProfilesWorkspace, type BusinessTab } from "@/components/business-profiles-workspace";
import { businessResearchMeta } from "@/lib/brands/business-knowledge/meta";
import { getCompanyDiscoveryState } from "@/lib/brands/business-onboarding";
import { listBrandProfiles, readBrandProfile } from "@/lib/brands/store";
import { listProjects } from "@/lib/projects/store";

export const dynamic = "force-dynamic";

const TABS = new Set<BusinessTab>(["overview", "intelligence", "settings"]);

/** Company profiles and one-time Deep Research handoff for Luna and Sol. */
export default async function BusinessProfilesPage({ searchParams }: { searchParams: Promise<{ id?: string; tab?: string }> }) {
  const { id, tab: tabRaw } = await searchParams;
  const projects = await listProjects().catch(() => []);
  const profiles = await listBrandProfiles(projects.map((p) => p.brandId));
  const tab: BusinessTab = TABS.has(tabRaw as BusinessTab) ? (tabRaw as BusinessTab) : "overview";

  if (!profiles.length) {
    return <BusinessProfilesWorkspace profiles={[]} selectedId="" tab={tab} />;
  }

  const selectedId = id && profiles.some((p) => p.id === id) ? id : profiles[0]!.id;
  if (id !== selectedId || (tabRaw && !TABS.has(tabRaw as BusinessTab))) {
    redirect(`/business-profiles?id=${encodeURIComponent(selectedId)}&tab=${tab}`);
  }

  const selected = await readBrandProfile(selectedId);
  const researchMeta = await businessResearchMeta(selected);
  const discovery = await getCompanyDiscoveryState(selectedId);

  return (
    <BusinessProfilesWorkspace
      profiles={profiles}
      selectedId={selectedId}
      tab={tab}
      researchMeta={researchMeta}
      discovery={discovery}
    />
  );
}