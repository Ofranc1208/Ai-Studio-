import { notFound } from "next/navigation";
import { readActor } from "@/lib/actors/store";
import { ActorActions } from "@/components/actor-actions";
import { actorReferencePins } from "@/lib/actors/approval";
import { effectiveApproval } from "@/lib/quality/approval";

export const dynamic = "force-dynamic";

export default async function ActorDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  let actor;
  try {
    actor = await readActor(id);
  } catch {
    notFound();
  }
  const portrait = actor.references.masterPortrait;
  const effective = effectiveApproval(actor.approval, await actorReferencePins(actor));
  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,320px)_1fr]">
      <div className="space-y-3">
        <div className="aspect-[9/16] overflow-hidden rounded-xl border border-ink-700 bg-ink-900">
          {portrait ? (
            <a href={`/api/actors/${actor.id}/media/${portrait}`} target="_blank" rel="noreferrer" title="Open the original at full resolution">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={`/api/actors/${actor.id}/media/${portrait}`}
                alt={`${actor.displayName} pending or approved portrait`}
                className="h-full w-full object-cover"
              />
            </a>
          ) : (
            <div className="flex h-full items-center justify-center text-sm text-zinc-500">No portrait yet</div>
          )}
        </div>
        <p className="text-xs text-zinc-500">
          Additional angles (front, side, three-quarter, waist-up, full-body, voice) are part of the schema and will
          be filled after the first portrait is proven.
        </p>
      </div>
      <div className="space-y-5">
        <header>
          <h2 className="text-2xl font-semibold text-zinc-50">{actor.displayName}</h2>
          <p className="text-sm text-zinc-500">{actor.id}</p>
        </header>
        <dl className="space-y-2 text-sm">
          <Item label="Approval" value={`${effective.status.replace("_", " ")}${effective.reason ? ` (${effective.reason})` : ""}${actor.approval.by ? ` · by ${actor.approval.by}` : ""}`} />
          <Item label="Master reference" value={portrait ? `${portrait} — click the image for full resolution` : "—"} />
          <Item label="Appearance" value={actor.appearance || "—"} />
          <Item label="Personality" value={actor.personality || "—"} />
          <Item label="License" value={`${actor.license.model} (${actor.license.status})`} />
          <Item
            label="Source"
            value={actor.source ? `${actor.source.recipeId} seed ${actor.source.seed ?? "—"}` : "—"}
          />
        </dl>
        <ActorActions actor={actor} effectiveStatus={effective.status} />
        <section>
          <h3 className="text-sm uppercase tracking-wide text-zinc-500">History</h3>
          <ul className="mt-2 space-y-1 text-xs text-zinc-400">
            {actor.productionHistory.map((event, i) => (
              <li key={i}>
                {event.at} — {event.event}
                {event.detail ? ` (${event.detail})` : ""}
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}

function Item({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-zinc-500">{label}</dt>
      <dd className="text-zinc-200 whitespace-pre-wrap">{value}</dd>
    </div>
  );
}
