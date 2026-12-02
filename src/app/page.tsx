import Link from "next/link";
import { inspectHealth } from "@/lib/health/inspect";
import { formatBytes } from "@/lib/format";
import { listProjects } from "@/lib/projects/store";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const [health, projects] = await Promise.all([inspectHealth(), listProjects().catch(() => [])]);
  return (
    <div className="space-y-8">
      <header>
        <h2 className="text-2xl font-semibold text-zinc-50">Dashboard</h2>
        <p className="mt-1 text-sm text-zinc-400">
          Private local production studio. Every production is a project: story and storyboard first, then images, then clips, then the edit.
          ComfyUI on this PC is the generation engine.
        </p>
      </header>
      <section className="space-y-2 rounded-xl border border-brass-500/50 bg-ink-900 p-5">
        <div className="flex items-baseline justify-between">
          <h3 className="text-lg font-semibold text-zinc-50"><Link href="/projects" className="text-brass-400">Projects</Link></h3>
          <Link href="/projects" className="text-sm text-brass-400">New project from a Director paste →</Link>
        </div>
        {projects.length ? (
          <ul className="space-y-1 text-sm">{projects.slice(0, 6).map((p) => <li key={p.id}><Link className="text-brass-400" href={`/projects/${p.id}`}>{p.displayName}</Link> <span className="text-zinc-500">{p.shots.length} shots · updated {new Date(p.updatedAt).toLocaleString("en-US", { timeZone: "America/New_York" })} ET</span></li>)}</ul>
        ) : <p className="text-sm text-zinc-500">No projects yet.</p>}
      </section>
      <section className="grid gap-4 md:grid-cols-3">
        <Card title="ComfyUI" href="/health">
          {health.comfy.reachable ? (
            <p className="text-emerald-400">Connected · core {health.comfy.version}</p>
          ) : (
            <p className="text-red-400">Unreachable · {health.comfy.error}</p>
          )}
          <p className="text-xs text-zinc-500">{health.comfy.gpu ?? "No GPU reported"}</p>
        </Card>
        <Card title="Library" href="/assets">
          <p>{health.storage.available ? `${health.storage.actors} actor(s)` : "Storage unavailable"}</p>
          <p className="text-xs text-zinc-500 break-all">{health.storage.libraryRoot}</p>
        </Card>
        <Card title="VRAM" href="/health">
          <p>
            {formatBytes(health.comfy.vramFreeBytes)} free / {formatBytes(health.comfy.vramTotalBytes)}
          </p>
          <p className="text-xs text-zinc-500">Checked {new Date(health.checkedAt).toLocaleString("en-US", { timeZone: "America/New_York" })} ET</p>
        </Card>
      </section>
      <section>
        <h3 className="text-sm uppercase tracking-wide text-zinc-500">Libraries used by projects</h3>
        <p className="mt-2 text-sm text-zinc-400">
          <Link href="/actors" className="text-brass-400">Actors</Link> · <Link href="/voices" className="text-brass-400">Voices</Link> · <Link href="/scenes" className="text-brass-400">Images</Link> · <Link href="/ugc" className="text-brass-400">Talking clips</Link> · <Link href="/assets" className="text-brass-400">Asset library</Link> · <Link href="/health" className="text-brass-400">System health</Link>
        </p>
      </section>
    </div>
  );
}

function Card({ title, href, children }: { title: string; href: string; children: React.ReactNode }) {
  return (
    <Link href={href} className="block rounded-xl border border-ink-700 bg-ink-900 p-5 hover:border-brass-500">
      <h3 className="text-xs uppercase tracking-wide text-zinc-500">{title}</h3>
      <div className="mt-2 space-y-1 text-sm text-zinc-200">{children}</div>
    </Link>
  );
}
