import { LegacyNote } from "@/components/legacy-note";
import { ScenePicker } from "@/components/scene-picker";
import { loadSceneContext, sceneChecks } from "@/lib/scenes/approval";
import { listScenes } from "@/lib/scenes/store";

export const dynamic = "force-dynamic";

/** Scene stills grouped by project, with live approval state. */
export default async function ScenesPage() {
  const scenes = await listScenes();
  const rows = await Promise.all(scenes.map(async (s) => ({ s, usable: sceneChecks(await loadSceneContext(s)).every((c) => c.ok) })));
  return (
    <div className="space-y-8">
      <header>
        <h2 className="text-2xl font-semibold text-zinc-50">Scenes</h2>
        <LegacyNote kind="library" />
        <p className="text-sm text-zinc-400">Each scene is reviewed against the master portrait and approved on its own. Open one to compare at full resolution.</p>
      </header>
      {rows.length === 0 ? <p className="text-sm text-zinc-500">No scenes registered yet (POST /api/scenes).</p> : (
        <ScenePicker
          scenes={rows.map(({ s, usable }) => ({
            id: s.id,
            name: s.displayName,
            thumb: `/api/scenes/${s.id}/media/${s.image.file}?w=480`,
            kind: s.kind,
            project: s.projectId ?? "(no project)",
            actor: s.actorId ?? "",
            version: s.version,
            status: s.pendingRegeneration ? `${s.approval.status}, regen v${s.pendingRegeneration.version} requested` : s.approval.status,
            usable,
            experimental: Boolean(s.experimental),
            description: s.description ?? "",
          }))}
        />
      )}
    </div>
  );
}
