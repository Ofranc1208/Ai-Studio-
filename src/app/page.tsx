import Link from "next/link";
import { StartProject } from "@/components/start-project";
import { listBrands } from "@/lib/brands/store";
import { defaultBrandId, isHiddenProject, LAST_BRAND_COOKIE } from "@/lib/projects/home";
import { listProjects } from "@/lib/projects/store";
import { cookies } from "next/headers";

export const dynamic = "force-dynamic";

/** Creative home: brand, topic, explore, confirm — no project list here. */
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

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <header>
        <p className="eyebrow">Creative studio</p>
        <h1 className="mt-1 text-3xl font-semibold tracking-tight text-zinc-50">What are we making?</h1>
        <p className="mt-2 text-sm text-zinc-400">Explore your idea with the brand in mind, refine the topic, then confirm to start production.</p>
      </header>

      <StartProject brands={brands} initialBrand={startBrand} />

      <p className="text-center text-sm text-zinc-500">
        <Link href="/projects" className="text-brass-400 hover:text-brass-300">All projects →</Link>
      </p>
    </div>
  );
}