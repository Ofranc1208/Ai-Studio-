import Link from "next/link";
import { BrandEditor } from "@/components/brand-editor";
import { AddBrand } from "@/components/add-brand";
import { listBrandProfiles } from "@/lib/brands/store";
import { listProjects } from "@/lib/projects/store";

export const dynamic = "force-dynamic";

/** Brand profiles: the rules the writer, topic ideas and every prompt follow. */
export default async function BrandsPage({ searchParams }: { searchParams: Promise<{ id?: string }> }) {
  const { id } = await searchParams;
  const projects = await listProjects().catch(() => []);
  const profiles = await listBrandProfiles(projects.map((p) => p.brandId));
  const cur = profiles.find((p) => p.id === id) ?? profiles[0]!;
  return (
    <div className="space-y-6">
      <header>
        <p className="eyebrow">Libraries</p>
        <h1 className="text-2xl font-semibold text-zinc-50">Brands</h1>
        <p className="mt-1 text-sm text-zinc-400">Each brand&apos;s rules go into the story writer, topic ideas and every shot prompt. Profiles marked draft were filled in by the studio: please check and confirm them.</p>
      </header>
      <div className="grid gap-6 md:grid-cols-[220px_1fr]">
        <nav className="space-y-1">
          {profiles.map((p) => (
            <Link key={p.id} href={`/brands?id=${p.id}`} className={`flex items-center justify-between rounded-lg px-3 py-2 text-sm ${p.id === cur.id ? "bg-ink-800 text-zinc-50" : "text-zinc-400 hover:bg-ink-800/60"}`}>
              {p.name}
              <span className={`text-[10px] uppercase ${p.status === "confirmed" ? "text-emerald-300" : "text-amber-300"}`}>{p.status === "confirmed" ? "ok" : "draft"}</span>
            </Link>
          ))}
          <AddBrand />
        </nav>
        <section className="panel p-5"><BrandEditor key={cur.id} profile={cur} /></section>
      </div>
    </div>
  );
}
