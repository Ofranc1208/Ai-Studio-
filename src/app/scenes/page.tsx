import { LocationLibrary } from "@/components/location-library";
import { ScenePicker } from "@/components/scene-picker";
import { locationBrief } from "@/lib/locations/brief";
import { ANGLE_LABEL } from "@/lib/locations/schema";
import { listLocations } from "@/lib/locations/store";
import { loadSceneContext, sceneChecks } from "@/lib/scenes/approval";
import { listScenes } from "@/lib/scenes/store";

export const dynamic = "force-dynamic";
export const metadata = { title: "Scenes" };

/** Location library (same layout as Actors) plus the production stills registered per project. */
export default async function ScenesPage() {
  const locations = await listLocations();
  const scenes = await listScenes();
  const rows = await Promise.all(scenes.map(async (s) => ({ s, usable: sceneChecks(await loadSceneContext(s)).every((c) => c.ok) })));
  return (
    <div className="space-y-8">
      <header className="max-w-2xl">
        <h2 className="text-2xl font-semibold text-zinc-50">Scenes</h2>
        <p className="mt-1 text-sm text-zinc-400">Places to set a video in. Move your pointer over a card to flip through its angles. Click one to see every angle, what it is good for, how it is lit, and to add props, time of day, weather or mood that go into the prompt. New pictures are pending review until you approve them.</p>
      </header>
      {locations.length === 0 ? <p className="text-sm text-zinc-500">No locations yet.</p> : (
        <LocationLibrary
          locations={locations.map((l) => ({
            id: l.profile.id,
            name: l.profile.displayName,
            category: l.profile.category,
            mood: l.profile.mood,
            goodFor: l.profile.goodFor,
            bestFormats: l.profile.bestFormats,
            lighting: l.profile.lighting,
            layoutNote: l.profile.layoutNote,
            tags: l.profile.tags,
            whyItWorks: l.profile.whyItWorks,
            brandFit: l.profile.brandFit,
            angleGuide: l.profile.angleGuide,
            watchOut: l.profile.watchOut,
            plates: l.plates.map((p) => ({ angle: p.angle, label: ANGLE_LABEL[p.angle] ?? p.angle, file: p.file, status: p.status })),
            elements: l.profile.elements,
            brief: locationBrief(l),
          }))}
        />
      )}
      <section className="space-y-3">
        <h3 className="text-lg font-semibold text-zinc-50">Production stills</h3>
        <p className="text-sm text-zinc-400">Each still is reviewed against the master portrait and approved on its own. Open one to compare at full resolution.</p>
        {rows.length === 0 ? <p className="text-sm text-zinc-500">No scene stills yet. Stills made inside a project show up here.</p> : (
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
      </section>
    </div>
  );
}
