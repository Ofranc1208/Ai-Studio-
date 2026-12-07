import { cookies } from "next/headers";
import Link from "next/link";
import { ArchiveButton } from "@/components/home/archive-button";
import { StartProject } from "@/components/start-project";
import { STEP_DOT, StepLegend } from "@/components/step-status";
import { listBrands } from "@/lib/brands/store";
import { brandName, type Brand } from "@/lib/brands/brands";
import { ago, defaultBrandId, groupByBrand, isHiddenProject, LAST_BRAND_COOKIE, LAST_PROJECT_COOKIE } from "@/lib/projects/home";
import { projectProgress, STEP_LABELS, STEP_STATE_LABEL, type ProjectProgress } from "@/lib/projects/progress";
import type { Project } from "@/lib/projects/schema";
import { listProjects } from "@/lib/projects/store";

export const dynamic = "force-dynamic";

type Row = { p: Project; g: ProjectProgress | null; hidden: boolean };

/** Home: one clear "Start a new project" button, "Continue" for the last project, and a compact picker grouped by brand. */
export default async function HomePage({ searchParams }: { searchParams: Promise<{ brand?: string; tests?: string }> }) {
  const sp = await searchParams;
  const showHidden = sp.tests === "1";
  const projects = await listProjects().catch(() => [] as Project[]);
  const brands = await listBrands(projects.map((p) => p.brandId));
  const visible = projects.filter((p) => !isHiddenProject(p));
  const hiddenCount = projects.length - visible.length;
  const jar = await cookies();
  const last = decodeURIComponent(jar.get(LAST_PROJECT_COOKIE)?.value ?? "");
  const startBrand = defaultBrandId(brands.map((b) => b.id), decodeURIComponent(jar.get(LAST_BRAND_COOKIE)?.value ?? ""), visible[0]?.brandId);
  const brandFilter = brands.some((b) => b.id === sp.brand) ? sp.brand! : null;

  const shown = (showHidden ? projects : visible).filter((p) => !brandFilter || p.brandId === brandFilter);
  const rows: Row[] = await Promise.all(shown.map(async (p) => ({ p, g: await projectProgress(p).catch(() => null), hidden: isHiddenProject(p) })));
  const cont = visible.find((p) => p.id === last) ?? visible[0] ?? null;
  const contRow = cont ? (rows.find((r) => r.p.id === cont.id) ?? { p: cont, g: await projectProgress(cont).catch(() => null), hidden: false }) : null;
  const groups = brandFilter ? [{ brandId: brandFilter, items: rows }] : groupByBrand(rows.map((r) => ({ ...r, brandId: r.p.brandId })), brands.map((b) => b.id));
  const count = (id: string) => (showHidden ? projects : visible).filter((p) => p.brandId === id).length;
  const qs = (o: { brand?: string | null; tests?: boolean }) => {
    const q = new URLSearchParams();
    if (o.brand) q.set("brand", o.brand);
    if (o.tests) q.set("tests", "1");
    const s = q.toString();
    return s ? `/?${s}` : "/";
  };

  return (
    <div className="mx-auto max-w-4xl space-y-8">
      <header>
        <p className="eyebrow">Start a new project</p>
        <h1 className="mt-1 text-3xl font-semibold tracking-tight text-zinc-50">What are we making?</h1>
      </header>

      <StartProject brands={brands} initialBrand={startBrand} />

      {contRow ? <ContinueCard row={contRow} brands={brands} /> : null}

      <section className="space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="mr-2 text-sm font-semibold text-zinc-200">Your projects</h2>
          <Chip href={qs({ tests: showHidden })} on={!brandFilter}>All</Chip>
          {brands.map((b) => <Chip key={b.id} href={qs({ brand: b.id, tests: showHidden })} on={brandFilter === b.id}>{b.name} <span className="text-zinc-500">{count(b.id)}</span></Chip>)}
          {hiddenCount > 0 || showHidden ? (
            <Link href={qs({ brand: brandFilter, tests: !showHidden })} className="ml-auto text-xs text-zinc-500 hover:text-brass-300">
              {showHidden ? "Hide test projects" : `Show test projects (${hiddenCount})`}
            </Link>
          ) : null}
        </div>
        <StepLegend className="px-1" />

        {rows.length === 0 ? (
          <p className="panel px-4 py-6 text-sm text-zinc-400">
            {projects.length === 0 ? "No projects yet." : brandFilter ? `No ${brandName(brands, brandFilter)} projects yet.` : "Nothing to show."}{" "}
            <Link href={brandFilter ? `/projects/new?brand=${brandFilter}` : "/projects/new"} className="text-brass-400">Start a new project</Link>
          </p>
        ) : (
          groups.map((grp) => (
            <div key={grp.brandId ?? "none"} className="space-y-1.5">
              {!brandFilter ? <h3 className="px-1 text-xs font-semibold uppercase tracking-wider text-zinc-500">{brandName(brands, grp.brandId)}</h3> : null}
              <ul className="panel divide-y divide-ink-700 overflow-hidden p-0">
                {grp.items.map((r) => <ProjectRow key={r.p.id} row={r} brands={brands} />)}
              </ul>
            </div>
          ))
        )}
      </section>
    </div>
  );
}

function Chip({ href, on, children }: { href: string; on: boolean; children: React.ReactNode }) {
  return <Link href={href} className={`rounded-full border px-3 py-1 text-xs transition ${on ? "border-brass-500 bg-brass-500/10 text-brass-200" : "border-ink-600 text-zinc-400 hover:border-ink-500 hover:text-zinc-100"}`}>{children}</Link>;
}

function nextText(g: ProjectProgress | null): { label: string; detail: string; done: boolean } {
  const done = g?.steps.every((s) => s.state === "done") ?? false;
  const next = g?.steps.find((s) => s.id === g.next);
  return { done, label: done ? "Final render done" : next ? `Next: ${STEP_LABELS[next.id]}` : "—", detail: done ? "" : next?.summary ?? "" };
}

function ContinueCard({ row, brands }: { row: Row; brands: Brand[] }) {
  const n = nextText(row.g);
  return (
    <Link href={`/projects/${row.p.id}`} className="panel group flex flex-wrap items-center justify-between gap-3 px-5 py-4 transition hover:border-brass-500/70">
      <div className="min-w-0">
        <p className="eyebrow">Continue</p>
        <p className="mt-0.5 truncate text-lg font-semibold text-zinc-50">{row.p.displayName}</p>
        <p className="text-xs text-zinc-500">{brandName(brands, row.p.brandId)} · <span className={n.done ? "text-emerald-300" : "text-brass-300"}>{n.label}</span>{n.detail ? ` · ${n.detail}` : ""}</p>
      </div>
      <span className="btn-secondary px-4 py-2 text-sm group-hover:border-brass-500">Continue →</span>
    </Link>
  );
}

function ProjectRow({ row, brands }: { row: Row; brands: Brand[] }) {
  const { p, g, hidden } = row;
  const n = nextText(g);
  return (
    <li className="flex items-center gap-2 pr-2 hover:bg-ink-800/50">
      <Link href={`/projects/${p.id}`} className="flex min-w-0 flex-1 items-center gap-4 px-4 py-2.5">
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium text-zinc-100">{p.displayName}{hidden ? <span className="ml-2 rounded bg-ink-700 px-1.5 py-0.5 text-[10px] font-normal uppercase tracking-wide text-zinc-400">hidden</span> : null}</p>
          <p className="truncate text-xs text-zinc-500">{brandName(brands, p.brandId)} · <span className={n.done ? "text-emerald-300" : "text-zinc-300"}>{n.label}</span>{n.detail ? <span> · {n.detail}</span> : null}</p>
        </div>
        <div className="hidden gap-1 sm:flex" aria-hidden>{(g?.steps ?? []).map((s) => <span key={s.id} title={`${s.label}: ${STEP_STATE_LABEL[s.state]} · ${s.summary}`} className={`h-1.5 w-5 rounded-full ${STEP_DOT[s.state]}`} />)}</div>
        <span className="hidden w-24 shrink-0 text-right text-xs text-zinc-500 sm:block">{ago(p.updatedAt)}</span>
      </Link>
      <ArchiveButton id={p.id} archived={hidden} />
    </li>
  );
}
