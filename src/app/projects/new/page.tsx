import Link from "next/link";
import { DirectorPaste } from "@/components/director-paste";
import { NewProjectForm } from "@/components/new-project-form";
import { PlanEditor } from "@/components/project-actions";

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

/** New video: name it, then Cast → Story → Storyboard → Production → Render. */
export default function NewProjectPage() {
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <header>
        <p className="eyebrow"><Link href="/" className="text-zinc-500 hover:text-brass-400">Projects</Link> / New</p>
        <h1 className="mt-1 text-3xl font-semibold tracking-tight text-zinc-50">Make a new video</h1>
        <p className="mt-1 text-sm text-zinc-400">Five short steps: pick the cast, write the story, make the storyboard, produce the clips, render. Start by naming it.</p>
      </header>
      <NewProjectForm />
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
