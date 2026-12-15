import Link from "next/link";
import { ProjectNextBar, ProjectStepper } from "@/components/project-stepper";
import { RememberProject } from "@/components/home/remember-project";
import { ProjectTitle } from "@/components/project-title";
import { Chip } from "@/components/ui";
import { DraftVideo } from "@/components/draft-video";
import { brandName } from "@/lib/brands/brands";
import { listBrands } from "@/lib/brands/store";
import { loadProgress, loadProject } from "./data";

export const dynamic = "force-dynamic";

/** Project frame: title, format, the seven-step bar with what blocks the next step, and one Next-step button at the top and bottom of every step page. */
export default async function ProjectLayout({ children, params }: { children: React.ReactNode; params: Promise<{ id: string }> }) {
  const { id } = await params;
  const p = await loadProject(id);
  const g = await loadProgress(id);
  const brands = await listBrands([p.brandId]);
  return (
    <div className="space-y-6">
      <RememberProject id={p.id} />
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <p className="eyebrow"><Link href="/" className="text-zinc-500 hover:text-brass-400">Projects</Link> / {brandName(brands, p.brandId)}</p>
          <ProjectTitle id={p.id} name={p.displayName} />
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
      <DraftVideo projectId={p.id} ready={Boolean(p.brandId && p.brief.topic.trim().length >= 3 && p.briefLocked)} why={!p.brandId ? "Pick a brand first, then Draft my video can do the rest." : !p.briefLocked ? "Approve the Master Content Brief first." : "Describe the video idea on the Story step first."} />
      <div>{children}</div>
      <ProjectNextBar projectId={p.id} steps={g.steps} next={g.next} />
    </div>
  );
}
