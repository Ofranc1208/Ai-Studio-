import Link from "next/link";
import { ActorLibraryGrid } from "@/components/actor-card";
import { actorCard } from "@/lib/actors/cards";
import { listActors } from "@/lib/actors/store";

export const dynamic = "force-dynamic";
export const metadata = { title: "Actors" };

export default async function ActorsPage() {
  const actors = await Promise.all((await listActors()).map(actorCard));
  actors.sort((a, b) => a.name.localeCompare(b.name));
  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div className="max-w-2xl">
          <h2 className="text-2xl font-semibold text-zinc-50">Actors</h2>
          <p className="mt-1 text-sm text-zinc-400">Reusable synthetic performers. Each has a master picture, a recorded look, casting options with the evidence behind them, a voice and (for some) a sample clip. A production gives each one a character; the actor record never changes for a story.</p>
        </div>
        <div className="flex gap-2">
          <Link href="/actors/review" className="btn-secondary">Review queue</Link>
          <Link href="/actors/new" className="btn-primary hover:text-ink-950">+ Create a new actor</Link>
        </div>
      </header>
      {actors.length === 0 ? <p className="text-sm text-zinc-500">No actors yet. Create one to start.</p> : (
        <ActorLibraryGrid actors={actors} />
      )}
    </div>
  );
}
