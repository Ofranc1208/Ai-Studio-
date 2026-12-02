import Link from "next/link";
import { LegacyNote } from "@/components/legacy-note";
import { loadSceneContext, sceneChecks } from "@/lib/scenes/approval";
import { listScenes } from "@/lib/scenes/store";

export const dynamic = "force-dynamic";

/** Scene stills grouped by project, with live approval state. */
export default async function ScenesPage() {
  const scenes = await listScenes();
  const rows = await Promise.all(scenes.map(async (s) => ({ s, usable: sceneChecks(await loadSceneContext(s)).every((c) => c.ok) })));
  const groups = new Map<string, typeof rows>();
  for (const r of rows) groups.set(r.s.projectId ?? "(no project)", [...(groups.get(r.s.projectId ?? "(no project)") ?? []), r]);
  return (
    <div className="space-y-8">
      <header>
        <h2 className="text-2xl font-semibold text-zinc-50">Scenes</h2>
        <LegacyNote kind="library" />
        <p className="text-sm text-zinc-400">Each scene is reviewed against the master portrait and approved on its own. Open one to compare at full resolution.</p>
      </header>
      {rows.length === 0 ? <p className="text-sm text-zinc-500">No scenes registered yet (POST /api/scenes).</p> : null}
      {[...groups].map(([project, items]) => (
        <section key={project} className="space-y-3">
          <h3 className="text-sm uppercase tracking-wide text-zinc-500">{project}</h3>
          <div className="grid gap-4 sm:grid-cols-3 lg:grid-cols-5">
            {items.map(({ s, usable }) => (
              <Link key={s.id} href={`/scenes/${s.id}`} className="rounded-xl border border-ink-700 bg-ink-900 p-2 text-xs hover:border-brass-500">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={`/api/scenes/${s.id}/media/${s.image.file}`} alt={s.displayName} className="aspect-[9/16] w-full rounded object-cover" />
                <p className="mt-1 text-zinc-200">{s.displayName}</p>
                <p className="text-zinc-500">
                  v{s.version} · {s.approval.status}
                  {s.experimental ? " · experimental" : ""}
                  {s.pendingRegeneration ? ` · regen v${s.pendingRegeneration.version} requested` : ""}
                </p>
                <p className={usable ? "text-emerald-400" : "text-amber-400"}>{usable ? "usable" : "not usable"}</p>
              </Link>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
