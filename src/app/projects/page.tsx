import Link from "next/link";
import { PlanEditor } from "@/components/project-actions";
import { listProjects } from "@/lib/projects/store";

export const dynamic = "force-dynamic";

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

/** Productions as projects: one project.json each (brief, script, masters, shots, edit). */
export default async function ProjectsPage() {
  const projects = await listProjects();
  return (
    <div className="max-w-4xl space-y-6">
      <header>
        <h2 className="text-2xl font-semibold text-zinc-50">Projects</h2>
        <p className="text-sm text-zinc-400">One authoritative plan per production. Shots reference library assets; approvals stay on the assets.</p>
      </header>
      {projects.length === 0 ? <p className="text-sm text-zinc-500">No projects yet.</p> : (
        <ul className="space-y-1 text-sm">
          {projects.map((p) => (
            <li key={p.id}><Link className="text-brass-400" href={`/projects/${p.id}`}>{p.displayName}</Link> <span className="text-zinc-500">{p.id} · {p.shots.length} shots · {p.renders.length} renders</span></li>
          ))}
        </ul>
      )}
      <section className="space-y-2">
        <h3 className="text-sm uppercase tracking-wide text-zinc-500">New project (type or paste a plan)</h3>
        <PlanEditor endpoint="/api/projects" method="POST" initial={JSON.stringify(STARTER, null, 2)} />
      </section>
    </div>
  );
}
