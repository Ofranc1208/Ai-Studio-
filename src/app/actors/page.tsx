import Link from "next/link";
import { ActorCard } from "@/components/actor-card";
import { actorCard } from "@/lib/actors/cards";
import { listActors } from "@/lib/actors/store";

export const dynamic = "force-dynamic";

export default async function ActorsPage() {
  const actors = await Promise.all((await listActors()).map(actorCard));
  actors.sort((a, b) => a.name.localeCompare(b.name));
  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div className="max-w-2xl">
          <h2 className="text-2xl font-semibold text-zinc-50">Actors</h2>
          <p className="mt-1 text-sm text-zinc-400">Your presenters. Each has a master picture, a voice and a sample clip (move your pointer over a card). Open one to see its full reference set from every angle. All actors are synthetic.</p>
        </div>
        <Link href="/actors/new" className="btn-primary hover:text-ink-950">+ Create a new actor</Link>
      </header>
      {actors.length === 0 ? <p className="text-sm text-zinc-500">No actors yet. Create one to start.</p> : (
        <div className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-5">{actors.map((a) => <ActorCard key={a.id} a={a}><Link href={`/actors/${a.id}`} className="btn-secondary px-3 py-1.5 text-xs">Open reference set</Link></ActorCard>)}</div>
      )}
    </div>
  );
}
