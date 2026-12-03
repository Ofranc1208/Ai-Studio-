import Link from "next/link";
import { Empty, fmtET } from "@/components/ui";
import { inspectHealth } from "@/lib/health/inspect";
import { formatBytes } from "@/lib/format";
import { projectProgress, STEP_LABELS, type ProjectProgress } from "@/lib/projects/progress";
import type { Project } from "@/lib/projects/schema";
import { listProjects } from "@/lib/projects/store";

export const dynamic = "force-dynamic";

const SEG = { done: "bg-emerald-400", progress: "bg-brass-400", todo: "bg-ink-600" } as const;

/** Home: every project as a card (thumbnail, progress through the five steps, what's next) and New project. */
export default async function HomePage() {
  const [health, projects] = await Promise.all([inspectHealth().catch(() => null), listProjects().catch(() => [] as Project[])]);
  const sorted = [...projects].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  const progress = await Promise.all(sorted.map((p) => projectProgress(p).catch(() => null)));
  return (
    <div className="space-y-10">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="eyebrow">Studio</p>
          <h1 className="mt-1 text-3xl font-semibold tracking-tight text-zinc-50">Projects</h1>
          <p className="mt-1 max-w-2xl text-sm text-zinc-400">Each project goes Cast → Story → Storyboard → Production → Render, and opens at the step that needs you next. Everything runs on this PC; nothing is approved for you.</p>
        </div>
        <Link href="/projects/new" className="btn-primary px-4 py-2 hover:text-ink-950">＋ New project</Link>
      </header>

      {sorted.length === 0 ? (
        <Empty>No projects yet. <Link href="/projects/new" className="text-brass-400">Start one from a brief</Link>.</Empty>
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {sorted.map((p, i) => <ProjectCard key={p.id} p={p} g={progress[i] ?? null} />)}
          <Link href="/projects/new" className="group flex min-h-[280px] flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-ink-600 text-zinc-500 hover:border-brass-500 hover:text-brass-300">
            <span className="grid h-12 w-12 place-items-center rounded-full border border-ink-600 text-2xl group-hover:border-brass-500">＋</span>
            <span className="text-sm">New project</span>
          </Link>
        </div>
      )}

      <section className="space-y-3">
        <p className="eyebrow">Studio status</p>
        <div className="grid gap-3 md:grid-cols-3">
          <Link href="/health" className="panel block px-4 py-3 hover:border-brass-500">
            <p className="text-xs text-zinc-500">ComfyUI engine</p>
            {health?.comfy.reachable ? <p className="text-sm text-emerald-300">Connected · core {health.comfy.version}</p> : <p className="text-sm text-red-300">Unreachable{health ? ` · ${health.comfy.error}` : ""}</p>}
            <p className="text-xs text-zinc-500">{health?.comfy.gpu ?? "No GPU reported"}</p>
          </Link>
          <Link href="/health" className="panel block px-4 py-3 hover:border-brass-500">
            <p className="text-xs text-zinc-500">VRAM</p>
            <p className="text-sm text-zinc-200">{formatBytes(health?.comfy.vramFreeBytes ?? null)} free of {formatBytes(health?.comfy.vramTotalBytes ?? null)}</p>
          </Link>
          <Link href="/assets" className="panel block px-4 py-3 hover:border-brass-500">
            <p className="text-xs text-zinc-500">Library</p>
            <p className="truncate text-sm text-zinc-200">{health?.storage.available ? health.storage.libraryRoot : "Storage unavailable"}</p>
          </Link>
        </div>
      </section>
    </div>
  );
}

function ProjectCard({ p, g }: { p: Project; g: ProjectProgress | null }) {
  const last = p.renders.at(-1);
  const next = g?.steps.find((s) => s.id === g.next);
  const done = g?.steps.filter((s) => s.state === "done").length ?? 0;
  return (
    <Link href={`/projects/${p.id}`} className="group panel block overflow-hidden p-0 transition hover:-translate-y-0.5 hover:border-brass-500/70 hover:text-zinc-100">
      <div className="relative aspect-[4/5] overflow-hidden bg-ink-800">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {g?.thumb ? <img src={g.thumb} alt="" className="h-full w-full object-cover object-top transition duration-500 group-hover:scale-[1.03]" /> : <div className="grid h-full place-items-center text-sm text-zinc-600">No images yet</div>}
        <div className="absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-ink-950 to-transparent" />
        <div className="absolute left-3 top-3 flex gap-1.5">
          {last ? <span className={`rounded-full bg-black/75 px-2 py-0.5 text-[11px] font-medium backdrop-blur ${last.preview ? "text-sky-200" : "text-emerald-200"}`}>▶ render v{last.version}{last.preview ? " · preview" : " · final"}</span> : null}
        </div>
        <p className="absolute bottom-3 left-3 right-3 text-xs text-zinc-300">{p.shots.length} shots · {p.format.durationS}s · {p.format.width}×{p.format.height}</p>
      </div>
      <div className="space-y-2.5 p-4">
        <div>
          <h2 className="line-clamp-2 font-semibold text-zinc-50">{p.displayName}</h2>
          <p className="text-xs text-zinc-500">Updated {fmtET(p.updatedAt)}</p>
        </div>
        <div className="flex gap-1">{(g?.steps ?? []).map((s) => <span key={s.id} title={`${s.label}: ${s.summary}`} className={`h-1.5 flex-1 rounded-full ${SEG[s.state]}`} />)}</div>
        <p className="text-xs text-zinc-400">
          {done === 5 ? <span className="text-emerald-300">Final render done</span> : next ? <>Next: <span className="text-brass-300">{STEP_LABELS[next.id]}</span> · {next.summary}</> : "—"}
        </p>
      </div>
    </Link>
  );
}
