"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

type State = { action: string; positions: string; expression: string; props: { id: string; where: string }[] };
export type ShotStoryView = {
  sceneId: string | null;
  link: string;
  role: "shot" | "scene-master";
  performance: string;
  clipS: number | null;
  start: State;
  end: State;
  /** What the shot starts with after inheritance (previous shot's end state on connected links). */
  resolvedStart: State;
  inherited: string[];
  previous: { shotId: string; end: State } | null;
  issues: string[];
};
export type ShotStoryOptions = { scenes: { id: string; title: string; masterShotId: string | null }[]; links: { id: string; label: string }[]; props: { id: string; name: string }[]; durationS: number };

const FIELDS = [
  ["action", "Action", "what is happening at this moment"],
  ["positions", "Positions", "where people and props are relative to each other"],
  ["expression", "Expression", "face and emotional state"],
] as const;

/**
 * Scene & continuity on the shot page: which story scene the shot belongs to, how it follows the
 * shot before, and its start and end states. An empty start field on a connected link is filled
 * from the previous shot's end (shown as the placeholder), so the owner only writes what changes.
 */
export function ShotStory({ endpoint, view, options }: { endpoint: string; view: ShotStoryView; options: ShotStoryOptions }) {
  const router = useRouter();
  const [f, setF] = useState(() => ({ sceneId: view.sceneId, link: view.link, performance: view.performance, clipS: view.clipS, start: view.start, end: view.end }));
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const scene = options.scenes.find((x) => x.id === f.sceneId);

  const setState = (which: "start" | "end", k: keyof State, v: string) => setF({ ...f, [which]: { ...f[which], [k]: v } });
  const setProp = (which: "start" | "end", id: string, where: string) => {
    const rest = f[which].props.filter((p) => p.id !== id);
    setF({ ...f, [which]: { ...f[which], props: where.trim() ? [...rest, { id, where }] : rest } });
  };

  async function save() {
    setBusy(true);
    setMsg(null);
    const body = { sceneId: f.sceneId, link: f.link, performance: f.performance.trim(), clipS: f.clipS, state: { start: f.start, end: f.end } };
    const r = await fetch(endpoint, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const j = (await r.json().catch(() => ({}))) as { error?: string };
    setBusy(false);
    setMsg(r.ok ? { ok: true, text: "Saved." } : { ok: false, text: j.error ?? `Save failed (${r.status}).` });
    if (r.ok) router.refresh();
  }

  const stateBox = (which: "start" | "end") => (
    <fieldset className="space-y-1.5 rounded-lg border border-ink-700 p-2">
      <legend className="px-1 text-zinc-300">{which === "start" ? "First frame" : "Last frame"}</legend>
      {FIELDS.map(([k, label, hint]) => {
        const inheritedValue = which === "start" && view.inherited.includes(k) ? view.resolvedStart[k] : "";
        return (
          <label key={k} className="block">
            {label}
            <input value={f[which][k]} placeholder={inheritedValue ? `from ${view.previous?.shotId}: ${inheritedValue}` : hint} onChange={(e) => setState(which, k, e.target.value)} className="field mt-0.5 text-xs" />
          </label>
        );
      })}
      {options.props.length ? (
        <div className="space-y-1">
          <p>Props (where each one is; empty = not placed)</p>
          {options.props.map((p) => {
            const inherited = which === "start" && view.inherited.includes("props") ? view.resolvedStart.props.find((x) => x.id === p.id)?.where ?? "" : "";
            return (
              <label key={p.id} className="flex items-center gap-2">
                <span className="w-24 shrink-0 truncate text-zinc-300" title={p.name}>{p.name}</span>
                <input value={f[which].props.find((x) => x.id === p.id)?.where ?? ""} placeholder={inherited ? `from ${view.previous?.shotId}: ${inherited}` : "e.g. in her right hand"} onChange={(e) => setProp(which, p.id, e.target.value)} className="field text-xs" />
              </label>
            );
          })}
        </div>
      ) : null}
    </fieldset>
  );

  return (
    <div className="space-y-3 text-xs text-zinc-400">
      <div className="grid gap-2 sm:grid-cols-3">
        <label className="block">
          Story scene
          <select value={f.sceneId ?? ""} onChange={(e) => setF({ ...f, sceneId: e.target.value || null })} className="field mt-0.5 text-xs">
            <option value="">— none (the whole video is one scene) —</option>
            {options.scenes.map((s) => <option key={s.id} value={s.id}>{s.title || s.id}</option>)}
          </select>
        </label>
        <label className="block">
          Follows the shot before as
          <select value={f.link} onChange={(e) => setF({ ...f, link: e.target.value })} className="field mt-0.5 text-xs">
            {options.links.map((l) => <option key={l.id} value={l.id}>{l.label}</option>)}
          </select>
        </label>
        <label className="block">
          Clip length (s)
          <input type="number" min={1} max={60} step={0.5} value={f.clipS ?? ""} placeholder={`${options.durationS} (shot length)`} onChange={(e) => setF({ ...f, clipS: e.target.value ? Number(e.target.value) : null })} className="field mt-0.5 text-xs" />
        </label>
      </div>
      {view.role === "scene-master" ? <p className="text-sky-300">This is the scene master: its approved image establishes the set, light and wardrobe for the scene&apos;s other shots. It is not in the default edit.</p> : scene?.masterShotId ? <p className="text-zinc-500">The scene master is {scene.masterShotId}; once its image is approved, this shot is built on it.</p> : null}
      <div className="grid gap-2 md:grid-cols-2">{stateBox("start")}{stateBox("end")}</div>
      <label className="block">
        Performance (motion only: the emotional change during the shot)
        <input value={f.performance} placeholder="e.g. a beat of disbelief, then embarrassment" onChange={(e) => setF({ ...f, performance: e.target.value })} className="field mt-0.5 text-xs" />
      </label>
      {view.issues.length ? <ul className="space-y-0.5 text-amber-300">{view.issues.map((x) => <li key={x}>• {x}</li>)}</ul> : null}
      <div className="flex items-center gap-2">
        <button type="button" disabled={busy} onClick={save} className="btn-primary px-3 py-1.5 text-xs">Save</button>
        {msg ? <span className={msg.ok ? "text-emerald-300" : "text-red-300"}>{msg.text}</span> : null}
      </div>
    </div>
  );
}
