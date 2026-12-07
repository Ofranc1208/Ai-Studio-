"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

type Cast = { actorId: string; wardrobeId: string | null; wardrobe: string; appearance: string; position: string };
export type ScenePlanScene = { id: string; order: number; title: string; purpose: string; locationId: string | null; setting: string; timeOfDay: string; lighting: string; environment: string; cast: Cast[]; props: string[]; blocking: string; masterShotId: string | null };
export type ScenePlanOptions = {
  locations: { id: string; name: string }[];
  cast: { id: string; name: string }[];
  props: { id: string; name: string }[];
  shots: { id: string; order: number; sceneId: string | null }[];
};

const slug = (v: string) => v.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const blank = (n: number): ScenePlanScene => ({ id: `scene-${n}`, order: n, title: "", purpose: "", locationId: null, setting: "", timeOfDay: "", lighting: "", environment: "", cast: [], props: [], blocking: "", masterShotId: null });

/**
 * The story scenes: one place and time each, with who is there in what, the props, the light and
 * the blocking. Shots join a scene on their shot page. A scene's master shot is generated first and,
 * once approved, establishes the set for the scene's other shots. Saving is refused (with the reason)
 * when a scene names something the project does not have.
 */
export function ScenePlan({ projectId, initial, options, issues }: { projectId: string; initial: ScenePlanScene[]; options: ScenePlanOptions; issues: string[] }) {
  const router = useRouter();
  const [scenes, setScenes] = useState(initial);
  const [open, setOpen] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const dirty = JSON.stringify(scenes) !== JSON.stringify(initial);

  const put = (k: number, patch: Partial<ScenePlanScene>) => setScenes(scenes.map((x, n) => (n === k ? { ...x, ...patch } : x)));
  const putCast = (k: number, j: number, patch: Partial<Cast>) => setScenes(scenes.map((x, n) => (n === k ? { ...x, cast: x.cast.map((c, m) => (m === j ? { ...c, ...patch } : c)) } : x)));

  async function save() {
    setBusy(true);
    setMsg(null);
    const body = { storyScenes: scenes.map((x, k) => ({ ...x, order: k + 1 })) };
    const r = await fetch(`/api/projects/${projectId}/plan`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const j = (await r.json().catch(() => ({}))) as { error?: string };
    setBusy(false);
    setMsg(r.ok ? { ok: true, text: "Saved." } : { ok: false, text: j.error ?? `Save failed (${r.status}).` });
    if (r.ok) router.refresh();
  }

  return (
    <div className="space-y-3 text-xs text-zinc-400">
      {scenes.length ? null : <p className="text-zinc-500">No story scenes yet: the whole video is one scene. Add scenes when the story moves between places or times, or when several shots should share one established set.</p>}
      {scenes.map((sc, k) => {
        const inScene = options.shots.filter((s) => s.sceneId === sc.id);
        const isOpen = open === k;
        return (
          <div key={k} className="rounded-xl border border-ink-700 bg-ink-950">
            <button type="button" onClick={() => setOpen(isOpen ? null : k)} className="flex w-full flex-wrap items-center gap-2 px-3 py-2 text-left">
              <span className="font-semibold tabular-nums text-brass-400">{k + 1}</span>
              <span className="text-sm text-zinc-100">{sc.title || sc.id}</span>
              <span className="text-zinc-500">{[sc.timeOfDay, sc.lighting, options.locations.find((l) => l.id === sc.locationId)?.name].filter(Boolean).join(" · ")}</span>
              <span className="ml-auto text-zinc-500">{inScene.length} shot{inScene.length === 1 ? "" : "s"}{sc.masterShotId ? ` · master ${sc.masterShotId}` : ""}</span>
            </button>
            {isOpen ? (
              <div className="space-y-2 border-t border-ink-700 p-3">
                <div className="grid gap-2 sm:grid-cols-3">
                  <label className="block">Id<input value={sc.id} readOnly={inScene.length > 0} title={inScene.length ? "Shots use this id; move them to another scene first to rename it" : undefined} onChange={(e) => put(k, { id: slug(e.target.value) || sc.id })} className="field mt-0.5 text-xs" /></label>
                  <label className="block sm:col-span-2">Title<input value={sc.title} placeholder="Parking lot" onChange={(e) => put(k, { title: e.target.value })} className="field mt-0.5 text-xs" /></label>
                </div>
                <label className="block">What changes in the story here<input value={sc.purpose} onChange={(e) => put(k, { purpose: e.target.value })} className="field mt-0.5 text-xs" /></label>
                <div className="grid gap-2 sm:grid-cols-3">
                  <label className="block">
                    Location
                    <select value={sc.locationId ?? ""} onChange={(e) => put(k, { locationId: e.target.value || null })} className="field mt-0.5 text-xs">
                      <option value="">— described in words —</option>
                      {options.locations.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
                    </select>
                  </label>
                  <label className="block">Time of day<input value={sc.timeOfDay} placeholder="midday" onChange={(e) => put(k, { timeOfDay: e.target.value })} className="field mt-0.5 text-xs" /></label>
                  <label className="block">Lighting<input value={sc.lighting} placeholder="hard sun" onChange={(e) => put(k, { lighting: e.target.value })} className="field mt-0.5 text-xs" /></label>
                </div>
                {sc.locationId ? null : <label className="block">Setting<input value={sc.setting} placeholder="a supermarket car park, two identical silver hatchbacks" onChange={(e) => put(k, { setting: e.target.value })} className="field mt-0.5 text-xs" /></label>}
                <label className="block">Environment (weather, atmosphere, set dressing)<input value={sc.environment} onChange={(e) => put(k, { environment: e.target.value })} className="field mt-0.5 text-xs" /></label>
                <label className="block">Blocking (who and what is where)<textarea rows={2} value={sc.blocking} onChange={(e) => put(k, { blocking: e.target.value })} className="field mt-0.5 text-xs" /></label>
                <div className="space-y-1">
                  <p className="text-zinc-300">Cast in this scene</p>
                  {sc.cast.map((c, j) => (
                    <div key={j} className="grid gap-1.5 sm:grid-cols-[10rem_1fr_1fr_auto]">
                      <select value={c.actorId} onChange={(e) => putCast(k, j, { actorId: e.target.value })} className="field text-xs">
                        {options.cast.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
                      </select>
                      <input value={c.wardrobe} placeholder={c.wardrobeId ? `wardrobe item ${c.wardrobeId}` : "what they wear here"} onChange={(e) => putCast(k, j, { wardrobe: e.target.value })} className="field text-xs" />
                      <input value={c.position} placeholder="where they are at the start" onChange={(e) => putCast(k, j, { position: e.target.value })} className="field text-xs" />
                      <button type="button" onClick={() => put(k, { cast: sc.cast.filter((_, n) => n !== j) })} className="px-1 text-red-300 hover:underline">remove</button>
                    </div>
                  ))}
                  {options.cast.length ? <button type="button" onClick={() => put(k, { cast: [...sc.cast, { actorId: options.cast[0]!.id, wardrobeId: null, wardrobe: "", appearance: "", position: "" }] })} className="text-brass-300 hover:underline">+ add cast member</button> : <p className="text-zinc-500">Add actors to the project&apos;s cast first.</p>}
                </div>
                {options.props.length ? (
                  <div className="flex flex-wrap items-center gap-3">
                    <span className="text-zinc-300">Props here</span>
                    {options.props.map((p) => (
                      <label key={p.id} className="flex items-center gap-1">
                        <input type="checkbox" checked={sc.props.includes(p.id)} onChange={(e) => put(k, { props: e.target.checked ? [...sc.props, p.id] : sc.props.filter((x) => x !== p.id) })} />
                        {p.name}
                      </label>
                    ))}
                  </div>
                ) : null}
                <label className="block">
                  Scene master (generated first; its approved image establishes the set for the other shots)
                  <select value={sc.masterShotId ?? ""} onChange={(e) => put(k, { masterShotId: e.target.value || null })} className="field mt-0.5 text-xs">
                    <option value="">— none —</option>
                    {inScene.map((s) => <option key={s.id} value={s.id}>{String(s.order).padStart(2, "0")} {s.id}</option>)}
                  </select>
                  {inScene.length ? null : <span className="text-zinc-500">Assign shots to this scene on their shot page first.</span>}
                </label>
                <button type="button" onClick={() => { setScenes(scenes.filter((_, n) => n !== k)); setOpen(null); }} className="text-red-300 hover:underline">Remove scene</button>
              </div>
            ) : null}
          </div>
        );
      })}
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" onClick={() => { let n = scenes.length + 1; while (scenes.some((x) => x.id === `scene-${n}`)) n++; setScenes([...scenes, blank(n)]); setOpen(scenes.length); }} className="btn-secondary px-3 py-1.5 text-xs">+ Add scene</button>
        <button type="button" disabled={busy || !dirty} onClick={save} className="btn-primary px-3 py-1.5 text-xs">Save scenes</button>
        {msg ? <span className={msg.ok ? "text-emerald-300" : "text-red-300"}>{msg.text}</span> : null}
      </div>
      {issues.length ? <ul className="space-y-0.5 text-amber-300">{issues.map((x) => <li key={x}>• {x}</li>)}</ul> : null}
    </div>
  );
}
