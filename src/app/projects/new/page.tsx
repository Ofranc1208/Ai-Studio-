import Link from "next/link";
import { cookies } from "next/headers";
import { DirectorPaste } from "@/components/director-paste";
import { PlanEditor } from "@/components/project-actions";
import { StartProject } from "@/components/start-project";
import { listBrands } from "@/lib/brands/store";
import { defaultBrandId, isHiddenProject, LAST_BRAND_COOKIE } from "@/lib/projects/home";
import { listProjects } from "@/lib/projects/store";

export const dynamic = "force-dynamic";
export const metadata = { title: "New project" };

const STARTER = {
  id: "new-project",
  displayName: "New project",
  brandId: null,
  format: { durationS: 45, width: 1080, height: 1920, fps: 30, maxCutS: 3 },
  brief: { topic: "", hook: "", takeaway: "", claims: [], disclaimer: "", cta: "" },
  script: { lines: [{ id: "l1", speaker: null, narration: "", voiceDirection: "" }] },
  masters: [],
  shots: [{ id: "s1", order: 1, durationS: 3, technique: "talking", lineIds: ["l1"], imagePrompt: "", motionPrompt: "" }],
};

/** New project: one sentence about the video, Start. Cast comes next. */
export default async function NewProjectPage({ searchParams }: { searchParams: Promise<{ brand?: string }> }) {
  const sp = await searchParams;
  const projects = await listProjects().catch(() => []);
  const brands = await listBrands(projects.map((p) => p.brandId));
  const ids = brands.map((b) => b.id);
  const newest = projects.find((p) => !isHiddenProject(p))?.brandId;
  const last = decodeURIComponent((await cookies()).get(LAST_BRAND_COOKIE)?.value ?? "");
  const initial = sp.brand && ids.includes(sp.brand) ? sp.brand : defaultBrandId(ids, last, newest);
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <header>
        <p className="eyebrow"><Link href="/" className="text-zinc-500 hover:text-brass-400">Projects</Link> / New</p>
        <h1 className="mt-1 text-3xl font-semibold tracking-tight text-zinc-50">Start a new project</h1>
        <p className="mt-1 text-sm text-zinc-400">Say what it is about; the title is automatic and you can rename it any time. Then pick the cast, write the story, make the storyboard, produce, render.</p>
      </header>
      <StartProject brands={brands} initialBrand={initial} />
      <details className="panel p-5">
        <summary className="cursor-pointer text-sm text-zinc-400 hover:text-brass-300">Advanced: start from Director blocks or a JSON plan</summary>
        <div className="mt-4 space-y-6">
          <DirectorPaste endpoint="/api/projects/director" mode="create" />
          <PlanEditor endpoint="/api/projects" method="POST" initial={JSON.stringify(STARTER, null, 2)} />
        </div>
      </details>
    </div>
  );
}
