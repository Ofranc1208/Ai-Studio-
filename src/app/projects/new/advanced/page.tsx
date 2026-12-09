import Link from "next/link";
import { DirectorPaste } from "@/components/director-paste";
import { PlanEditor } from "@/components/project-actions";

export const dynamic = "force-dynamic";
export const metadata = { title: "Advanced new project" };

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

export default function AdvancedNewProjectPage() {
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <header>
        <p className="eyebrow">
          <Link href="/projects" className="text-zinc-500 hover:text-brass-400">Projects</Link>
          {" / "}
          <Link href="/" className="text-zinc-500 hover:text-brass-400">New</Link>
          {" / Advanced"}
        </p>
        <h1 className="mt-1 text-3xl font-semibold tracking-tight text-zinc-50">Advanced start</h1>
        <p className="mt-1 text-sm text-zinc-400">Director blocks or a JSON plan. For guided topic development, use the creative home.</p>
      </header>
      <div className="panel space-y-6 p-5">
        <DirectorPaste endpoint="/api/projects/director" mode="create" />
        <PlanEditor endpoint="/api/projects" method="POST" initial={JSON.stringify(STARTER, null, 2)} />
      </div>
      <p className="text-center text-sm">
        <Link href="/" className="text-brass-400 hover:text-brass-300">← Guided topic flow</Link>
      </p>
    </div>
  );
}