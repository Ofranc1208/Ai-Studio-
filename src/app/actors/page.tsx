import Link from "next/link";
import { listActors } from "@/lib/actors/store";

export const dynamic = "force-dynamic";

export default async function ActorsPage() {
  const actors = await listActors();
  return (
    <div className="space-y-8">
      <header className="flex items-end justify-between">
        <div>
          <h2 className="text-2xl font-semibold text-zinc-50">Actor Studio</h2>
          <p className="text-sm text-zinc-400">
            Fully synthetic presenters only. Generated portraits stay pending until you approve them.
          </p>
        </div>
        <Link href="/actors/new" className="rounded-md bg-brass-500 px-3 py-2 text-sm text-ink-950 hover:bg-brass-400">
          New actor
        </Link>
      </header>
      {actors.length === 0 ? (
        <p className="text-sm text-zinc-500">No actors yet. Create one to start a portrait recipe.</p>
      ) : (
        <ul className="grid gap-4 md:grid-cols-2">
          {actors.map((actor) => (
            <li key={actor.id} className="rounded-xl border border-ink-700 bg-ink-900 p-5">
              <Link href={`/actors/${actor.id}`} className="block">
                <div className="text-lg text-zinc-50">{actor.displayName}</div>
                <div className="text-xs text-zinc-500">{actor.id}</div>
                <div className="mt-2 text-sm text-zinc-400">{actor.approval.status.replace("_", " ")}</div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
