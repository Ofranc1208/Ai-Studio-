import Link from "next/link";
import { DirectorPaste } from "@/components/director-paste";
import { PlanEditor } from "@/components/project-actions";
import { Panel } from "@/components/ui";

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

/** New project: draft the story from a brief (Director LLM) or paste Director blocks; preview, then create. */
export default function NewProjectPage() {
  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <header>
        <p className="eyebrow"><Link href="/" className="text-zinc-500 hover:text-brass-400">Projects</Link> / New</p>
        <h1 className="mt-1 text-3xl font-semibold tracking-tight text-zinc-50">New project</h1>
        <p className="mt-1 text-sm text-zinc-400">Start from a brief. The Director writes the hook, claims with sources, script lines and every shot; you preview it before anything is created. No images are generated yet.</p>
      </header>
      <Panel title="Story source" subtitle="The PROJECT block's ID names the new project.">
        <DirectorPaste endpoint="/api/projects/director" mode="create" />
      </Panel>
      <details className="panel p-5">
        <summary className="cursor-pointer text-sm text-zinc-400 hover:text-brass-300">Advanced: type a plan as JSON</summary>
        <div className="mt-3"><PlanEditor endpoint="/api/projects" method="POST" initial={JSON.stringify(STARTER, null, 2)} /></div>
      </details>
    </div>
  );
}
