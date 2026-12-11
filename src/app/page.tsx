import { StartProject } from "@/components/start-project";
import { listBrands } from "@/lib/brands/store";
import { defaultBrandId, isHiddenProject, LAST_BRAND_COOKIE } from "@/lib/projects/home";
import { listProjects } from "@/lib/projects/store";
import { cookies } from "next/headers";

export const dynamic = "force-dynamic";

/** Creative Studio: Story → Master Brief → Content → Review (docs/03-studios/creative-studio.md). Productions live at /projects. */
export default async function HomePage({ searchParams }: { searchParams: Promise<{ brand?: string }> }) {
  const sp = await searchParams;
  const projects = await listProjects().catch(() => []);
  const brands = await listBrands(projects.map((p) => p.brandId));
  const visible = projects.filter((p) => !isHiddenProject(p));
  const jar = await cookies();
  const startBrand = defaultBrandId(
    brands.map((b) => b.id),
    decodeURIComponent(jar.get(LAST_BRAND_COOKIE)?.value ?? ""),
    sp.brand && brands.some((b) => b.id === sp.brand) ? sp.brand : visible[0]?.brandId,
  );

  return <StartProject brands={brands} initialBrand={startBrand} />;
}
