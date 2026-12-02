import Link from "next/link";
import { StoryboardBoard, type BoardShot } from "@/components/storyboard-board";
import type { CardApprove, CardVersion } from "@/components/shot-card";
import { StepIntro } from "@/components/ui";
import { candidateInUse } from "@/lib/projects/edit-shot";
import { orderedShots } from "@/lib/projects/shots";
import type { Shot, Take } from "@/lib/projects/schema";
import { requiredSceneChecks } from "@/lib/scenes/approval";
import { readScene } from "@/lib/scenes/store";
import { loadProgress, loadProject } from "../data";

export const dynamic = "force-dynamic";

const candSrc = (projectId: string, c: Take) => (c.kind === "scene" ? `/api/scenes/${c.id}/media/${c.file}` : `/api/projects/${projectId}/media/${c.file}`);

async function approveOf(s: Shot): Promise<{ approve: CardApprove; sceneSha: string | null }> {
  const ref = s.startImage;
  if (!ref) return { approve: { kind: "none" }, sceneSha: null };
  if (ref.kind === "file") return { approve: { kind: "file" }, sceneSha: null };
  const scene = ref.id ? await readScene(ref.id).catch(() => null) : null;
  if (!scene) return { approve: { kind: "none" }, sceneSha: null };
  return { approve: { kind: "scene", sceneId: scene.id, ownerChecks: [...requiredSceneChecks(scene)], current: scene.qc.checks, notes: scene.approval.notes ?? "", experimental: scene.experimental, needsEvidence: scene.qc.evidence.length === 0 && Boolean(scene.actorId) }, sceneSha: scene.image.sha256 };
}

/** Step 3 · Storyboard: every shot as a card you can edit, regenerate, compare, approve or replace without leaving the page. */
export default async function StoryboardPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const p = await loadProject(id);
  const g = await loadProgress(id);
  const lines = new Map(p.script.lines.map((l) => [l.id, l.narration]));
  const byId = new Map(orderedShots(p).map((s) => [s.id, s]));
  const shots: BoardShot[] = await Promise.all(
    g.shots.map(async (st) => {
      const s = byId.get(st.id)!;
      const { approve, sceneSha } = await approveOf(s);
      const versions: CardVersion[] = s.candidates.map((c, k) => ({ takeId: c.takeId, label: `${k + 1}`, src: candSrc(p.id, c), inUse: candidateInUse(s, c, sceneSha), source: c.source ?? null }));
      return { ...st, line: s.lineIds.map((l) => lines.get(l) ?? "").join(" "), onScreenText: s.onScreenText, prompt: s.imagePrompt, recipe: s.recipe?.id ?? null, versionList: versions, approve };
    }),
  );
  const n = shots.length;
  const approved = shots.filter((s) => s.image === "approved").length;
  return (
    <div className="space-y-2">
      <StepIntro
        step="Step 3 of 5 · Storyboard"
        title="Make a picture for every shot"
        next={n && approved === n ? <Link className="btn-primary hover:text-ink-950" href={`/projects/${p.id}/production`}>Next: Production →</Link> : null}
      >
        Press <b className="text-zinc-200">Create storyboard</b> and each line of your story becomes a shot with a picture. On every card you can change the prompt and press <b className="text-zinc-200">Regenerate</b> for a new version, flip between versions with the arrows, or <b className="text-zinc-200">Replace image</b> with your own. Approve the pictures you like ({approved} of {n} so far); only approved pictures move on to Production.
      </StepIntro>
      <StoryboardBoard projectId={p.id} shots={shots} hasScript={p.script.lines.length > 0} />
    </div>
  );
}
