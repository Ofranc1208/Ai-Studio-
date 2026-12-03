import Link from "next/link";
import { ProjectNextBar, ProjectStepper } from "@/components/project-stepper";
import { Chip } from "@/components/ui";
import { loadProgress, loadProject } from "./data";

export const dynamic = "force-dynamic";

/** Project frame: title, format, the five-step bar with what blocks the next step, and one Next-step button at the top and bottom of every step page. */
export default async function ProjectLayout({ children, params }: { children: React.ReactNode; params: Promise<{ id: string }> }) {
  const { id } = await params;
  const p = await loadProject(id);
  const g = await loadProgress(id);
  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <p className="eyebrow"><Link href="/" className="text-zinc-500 hover:text-brass-400">Projects</Link> / {p.brandId ?? "no brand"}</p>
          <h1 className="mt-1 truncate text-2xl font-semibold tracking-tight text-zinc-50">{p.displayName}</h1>
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            <Chip>{p.format.width}×{p.format.height}</Chip>
            <Chip>{p.format.fps} fps</Chip>
            <Chip>target {p.format.durationS}s</Chip>
            <Chip>max cut {p.format.maxCutS}s</Chip>
            <Chip>{p.shots.length} shots</Chip>
          </div>
        </div>
        <Link href={`/projects/${p.id}/advanced`} className="btn-ghost text-xs">All-in-one view (advanced)</Link>
      </header>
      <ProjectStepper projectId={p.id} steps={g.steps} next={g.next} />
      <div>{children}</div>
      <ProjectNextBar projectId={p.id} steps={g.steps} next={g.next} />
    </div>
  );
}
