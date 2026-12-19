import Link from "next/link";
import { StoryboardBoard, type BoardScene, type BoardShot } from "@/components/storyboard-board";
import type { CardApprove, CardVersion } from "@/components/shot-card";
import { ContinuityPanel } from "@/components/shot-locks";
import { readActor } from "@/lib/actors/store";
import { readLocation } from "@/lib/locations/store";
import { LINK_LABEL } from "@/lib/production/contract";
import { loadFacts } from "@/lib/production/plan";
import { lockTagsFromResolved, resolvePlan, type ResolvedShot } from "@/lib/production/resolve";
import { castOf } from "@/lib/projects/cast";
import { startImageApproved } from "@/lib/projects/refs";
import { approvedActorAngles } from "@/lib/projects/context";
import { lockIssues, shotLocks } from "@/lib/projects/continuity";
import { actorFacts } from "@/lib/projects/continuity-store";
import { StepIntro } from "@/components/ui";
import { candidateInUse } from "@/lib/projects/edit-shot";
import { coveredShotIds } from "@/lib/platforms/youtube-shorts/production-manager/guard";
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

/** One line of what happens: the start state, then the end state (only the parts the plan names). */
function changeOf(r: ResolvedShot): string {
  const part = (x: ResolvedShot["start"]) => [x.action, x.expression].filter(Boolean).join(", ");
  const a = part(r.start), b = part(r.end);
  return a && b ? `${a} → ${b}` : a || (b ? `→ ${b}` : "");
}

/** Step 3 · Storyboard: every shot as a card you can edit, regenerate, compare, approve or replace without leaving the page. */
export default async function StoryboardPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const p = await loadProject(id);
  const g = await loadProgress(id);
  const lines = new Map(p.script.lines.map((l) => [l.id, l.narration]));
  const byId = new Map(orderedShots(p).map((s) => [s.id, s]));
  // continuity bible: cast (Actors library), sets (project locations), props/wardrobe (project.continuity)
  const cast = castOf(p);
  const castActors = (await Promise.all(cast.map((c) => readActor(c.actorId).catch(() => null)))).filter((a) => a !== null);
  const actorNames = new Map(castActors.map((a) => [a.id, a.displayName]));
  // reference pack per cast actor: master portrait + approved angles (Qwen gets the best-matching angle and the front face)
  const castPacks = castActors.map((a) => {
    const angles = approvedActorAngles(a);
    return `${a.displayName} (${angles.length ? `portrait + ${angles.length} approved angles: ${angles.join(", ")}` : "portrait only; a turnaround pack is the next step"})`;
  });
  const sets = (await Promise.all(p.locations.map(async (l) => ({ id: l.locationId, name: (await readLocation(l.locationId).catch(() => null))?.profile.displayName ?? l.locationId })))) ;
  const resolved = new Map(resolvePlan(p, await loadFacts(p)).map((r) => [r.shotId, r]));
  const masterOk = new Map<string, boolean>();
  for (const sc of p.storyScenes) {
    const m = sc.masterShotId ? byId.get(sc.masterShotId) : undefined;
    if (m) masterOk.set(sc.id, await startImageApproved(p, m));
  }
  const scenes: BoardScene[] = [...p.storyScenes].sort((a, b) => a.order - b.order).map((x) => ({ id: x.id, title: x.title || x.id, summary: [x.timeOfDay, x.lighting, x.masterShotId ? `master ${x.masterShotId}${masterOk.get(x.id) ? " (approved)" : ""}` : ""].filter(Boolean).join(" · ") }));
  const facts = await actorFacts([...cast.map((c) => c.actorId), ...p.shots.map((s) => s.refs.characterId)]);
  const covered = await coveredShotIds(p);
  const shots: BoardShot[] = await Promise.all(
    g.shots.map(async (st) => {
      const s = byId.get(st.id)!;
      const { approve, sceneSha } = await approveOf(s);
      const versions: CardVersion[] = s.candidates.map((c, k) => ({ takeId: c.takeId, label: `${k + 1}`, src: candSrc(p.id, c), inUse: candidateInUse(s, c, sceneSha), source: c.source ?? null }));
      const L = shotLocks(p, s);
      const actorName = L.actor.actorId ? actorNames.get(L.actor.actorId) ?? L.actor.actorId : (cast[0] ? actorNames.get(cast[0].actorId) ?? null : null);
      const r = resolved.get(s.id);
      const scene = p.storyScenes.find((x) => x.id === s.sceneId);
      const setId = s.lock.setId || scene?.locationId || r?.location?.id || null;
      const setName = setId ? sets.find((x) => x.id === setId)?.name ?? setId : null;
      const lock = { tags: r ? lockTagsFromResolved(r, { actor: actorName, set: setName }) : [], issues: lockIssues(p, s, facts), raw: s.lock, actorOn: L.actor.on, actorName, camera: s.camera };
      const waits = scene?.masterShotId && scene.masterShotId !== s.id && !masterOk.get(scene.id) && st.image === "missing" ? scene.masterShotId : null;
      const story = { sceneId: s.sceneId, sceneTitle: scene?.title ?? "", link: s.link, linkLabel: LINK_LABEL[s.link], master: s.role === "scene-master", change: r ? changeOf(r) : "", waitsForMaster: waits };
      return { ...st, line: s.lineIds.map((l) => lines.get(l) ?? "").join(" "), onScreenText: s.onScreenText, prompt: s.imagePrompt, recipe: s.recipe?.id ?? null, versionList: versions, approve, lock, story, pictureCut: covered.has(s.id) };
    }),
  );
  const n = shots.length;
  const approved = shots.filter((s) => s.image === "approved").length;
  return (
    <div className="space-y-2">
      <StepIntro
        step="Step 5 of 7 · Storyboard"
        title="Make a picture for every shot"
        
      >
        Press <b className="text-zinc-200">Create storyboard</b> and each line of your story becomes a shot with a picture. On every card you can change the prompt and press <b className="text-zinc-200">Regenerate</b> for a new version, flip between versions with the arrows, or <b className="text-zinc-200">Replace image</b> with your own. Approve the pictures you like ({approved} of {n} so far); only approved pictures move on to Production.
      </StepIntro>
      <ContinuityPanel projectId={p.id} castNames={castPacks} castIds={castActors.map((a) => a.id)} castSheets={p.continuity.castSheets} wardrobe={p.continuity.wardrobe} props={p.continuity.props} sets={sets.map((x) => x.name)} />
      <StoryboardBoard projectId={p.id} shots={shots} scenes={scenes} hasScript={p.script.lines.length > 0} lockOptions={{ sets, props: p.continuity.props.map((x) => ({ id: x.id, name: x.name })), wardrobe: p.continuity.wardrobe }} />
    </div>
  );
}
