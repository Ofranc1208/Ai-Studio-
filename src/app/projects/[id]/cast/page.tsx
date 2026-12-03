import Link from "next/link";
import { CastPicker } from "@/components/cast-picker";
import { StepIntro } from "@/components/ui";
import { actorCard } from "@/lib/actors/cards";
import { listActors } from "@/lib/actors/store";
import { castOf } from "@/lib/projects/cast";
import { listVoices } from "@/lib/voices/store";
import { loadProject } from "../data";

export const dynamic = "force-dynamic";

/** Step 1 · Cast: choose who is in this video. Their master picture and voice are used for the whole project. */
export default async function CastPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const p = await loadProject(id);
  const actors = await Promise.all((await listActors()).map(actorCard));
  actors.sort((a, b) => a.name.localeCompare(b.name));
  const voices = (await listVoices().catch(() => [])).map((v) => ({ id: v.id, name: v.displayName, actorId: v.actorId ?? null }));
  const cast = castOf(p);
  return (
    <div>
      <StepIntro step="Step 1 of 5 · Cast" title="Who is in your video?" next={<Link href="/actors" className="btn-ghost text-xs">Manage actors</Link>}>
        Pick one or more actors with <b className="text-zinc-200">Use in this project</b>. Move your pointer over a card to see and hear a short sample. The first actor is the lead: every talking shot uses their face and voice automatically, so you never have to set it per shot.
      </StepIntro>
      <CastPicker projectId={p.id} actors={actors} initial={cast.map((c) => c.actorId)} voices={voices} initialVoices={Object.fromEntries(cast.map((c) => [c.actorId, c.voiceId]))} />
    </div>
  );
}
