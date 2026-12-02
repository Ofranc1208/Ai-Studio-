import Link from "next/link";
import { listActors } from "@/lib/actors/store";
import { ensureActorsRoot } from "@/lib/actors/store";
import { MODEL_REGISTRY } from "@/lib/models/registry";
import { libraryRoot } from "@/lib/storage/paths";

export const dynamic = "force-dynamic";

export default async function AssetsPage() {
  const storage = await ensureActorsRoot();
  const actors = storage.ok ? await listActors() : [];
  return (
    <div className="space-y-8">
      <header>
        <h2 className="text-2xl font-semibold text-zinc-50">Asset Library</h2>
        <p className="text-sm text-zinc-400">
          Permanent libraries live on D:. This checkpoint lists actors and registered model capabilities.
          Voice, product and brand libraries are planned.
        </p>
      </header>
      <section className="rounded-xl border border-ink-700 bg-ink-900 p-5 text-sm">
        <div className="text-zinc-500">Library root</div>
        <div className="break-all text-zinc-200">{libraryRoot()}</div>
        <div className="mt-2">{storage.ok ? "Writable" : `Unavailable: ${storage.error}`}</div>
      </section>
      <section>
        <div className="flex items-baseline justify-between">
          <h3 className="text-sm uppercase tracking-wide text-zinc-500">Actors</h3>
          <Link href="/actors" className="text-sm text-brass-400">
            Open Actor Studio
          </Link>
        </div>
        {actors.length === 0 ? (
          <p className="mt-3 text-sm text-zinc-500">No actors saved yet.</p>
        ) : (
          <ul className="mt-3 space-y-2">
            {actors.map((actor) => (
              <li key={actor.id}>
                <Link href={`/actors/${actor.id}`} className="text-sm">
                  {actor.displayName}{" "}
                  <span className="text-zinc-500">({actor.approval.status})</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
      <section>
        <h3 className="text-sm uppercase tracking-wide text-zinc-500">Registered models</h3>
        <ul className="mt-3 space-y-2 text-sm text-zinc-300">
          {MODEL_REGISTRY.map((model) => (
            <li key={model.id}>
              {model.family} — {model.license.status}
              {model.license.status === "restricted" ? " (blocked from this app)" : ""}
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
