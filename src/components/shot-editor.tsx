"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export type ShotEditable = {
  beat: string;
  durationS: number;
  technique: string;
  onScreenText: string;
  camera: { size: string; angle: string; move: string };
  imagePrompt: string;
  negativePrompt: string;
  motionPrompt: string;
  movement: "calm" | "natural" | "expressive";
  notes: string;
  recipe: { id: string; inputs: Record<string, unknown> } | null;
};

const cls = "field text-xs";

/** Edit one shot's prompts, camera, timing and motion; saves with PATCH (other shots untouched). */
export function ShotEditor({ endpoint, initial, techniques, recipes, edited = [], hasDirector = false }: { endpoint: string; initial: ShotEditable; techniques: readonly string[]; recipes: string[]; edited?: string[]; hasDirector?: boolean }) {
  const router = useRouter();
  const [s, setS] = useState(initial);
  const [seed, setSeed] = useState(String(initial.recipe?.inputs.seed ?? ""));
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const set = <K extends keyof ShotEditable>(k: K, v: ShotEditable[K]) => setS((x) => ({ ...x, [k]: v }));
  const cam = (k: keyof ShotEditable["camera"], v: string) => setS((x) => ({ ...x, camera: { ...x.camera, [k]: v } }));
  async function save() {
    const recipe = s.recipe ? { id: s.recipe.id, inputs: { ...s.recipe.inputs, ...(seed.trim() ? { seed: Number(seed) } : {}) } } : null;
    const res = await fetch(endpoint, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...s, durationS: Number(s.durationS), recipe }) });
    const j = (await res.json().catch(() => ({}))) as { error?: string; issues?: { warnings: string[] } };
    setMsg({ ok: res.ok, text: res.ok ? `Saved.${j.issues?.warnings.length ? ` Project warnings: ${j.issues.warnings.length}` : ""}` : j.error ?? "Save failed." });
    if (res.ok) router.refresh();
  }
  async function reset(field: string) {
    const res = await fetch(endpoint, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ reset: [field] }) });
    const j = (await res.json().catch(() => ({}))) as { error?: string };
    setMsg({ ok: res.ok, text: res.ok ? `Reset ${field} to the Director's version.` : j.error ?? "Reset failed." });
    if (res.ok) router.refresh();
  }
  /** "edited · reset" next to a field whose value differs from the Director import. */
  const mark = (field: string) =>
    edited.includes(field) ? <span className="ml-2 text-sky-300">edited · <button type="button" className="underline" onClick={() => reset(field)}>reset to Director</button></span> : hasDirector ? <span className="ml-2 text-zinc-600">Director</span> : null;
  const area = (k: "imagePrompt" | "negativePrompt" | "motionPrompt" | "notes", label: string, rows: number) => (
    <label className="block space-y-1"><span className="text-zinc-500">{label}</span>{mark(k)}<textarea rows={rows} className={cls} value={s[k]} onChange={(e) => set(k, e.target.value)} /></label>
  );
  return (
    <div className="space-y-2 text-xs">
      {area("imagePrompt", "Image prompt (used by Regenerate image)", 7)}
      <div className="grid grid-cols-3 gap-2">
        <label className="space-y-1"><span className="text-zinc-500">Recipe</span>
          <select className={cls} value={s.recipe?.id ?? ""} onChange={(e) => set("recipe", e.target.value ? { id: e.target.value, inputs: s.recipe?.inputs ?? {} } : null)}>
            <option value="">— none (no model) —</option>
            {recipes.map((r) => <option key={r} value={r}>{r}</option>)}
          </select>
        </label>
        <label className="space-y-1"><span className="text-zinc-500">Seed</span><input className={cls} value={seed} onChange={(e) => setSeed(e.target.value)} /></label>
        <label className="space-y-1"><span className="text-zinc-500">Duration (s)</span>{mark("durationS")}<input className={cls} type="number" step="0.1" value={s.durationS} onChange={(e) => set("durationS", Number(e.target.value))} /></label>
      </div>
      {area("negativePrompt", "Negative / must avoid", 2)}
      <div className="grid grid-cols-3 gap-2">
        <label className="space-y-1"><span className="text-zinc-500">Framing</span><input className={cls} value={s.camera.size} onChange={(e) => cam("size", e.target.value)} /></label>
        <label className="space-y-1"><span className="text-zinc-500">Angle</span><input className={cls} value={s.camera.angle} onChange={(e) => cam("angle", e.target.value)} /></label>
        <label className="space-y-1"><span className="text-zinc-500">Technique</span>{mark("technique")}
          <select className={cls} value={s.technique} onChange={(e) => set("technique", e.target.value)}>{techniques.map((t) => <option key={t} value={t}>{t}</option>)}</select>
        </label>
      </div>
      {edited.includes("camera") ? <p className="text-sky-300">Framing / angle / move edited · <button type="button" className="underline" onClick={() => reset("camera")}>reset camera to Director</button></p> : null}
      <label className="block space-y-1"><span className="text-zinc-500">Camera move</span><input className={cls} value={s.camera.move} onChange={(e) => cam("move", e.target.value)} /></label>
      {area("motionPrompt", "Motion instructions", 3)}
      {s.technique === "talking" ? (
        <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Presenter movement">
          <span className="text-zinc-500">Presenter movement</span>
          {(["calm", "natural", "expressive"] as const).map((m) => (
            <button key={m} type="button" onClick={() => set("movement", m)} className={`rounded-full border px-2.5 py-1 capitalize ${s.movement === m ? "border-brass-400 bg-brass-500/15 text-brass-200" : "border-ink-700 text-zinc-400 hover:text-zinc-200"}`}>{m}</button>
          ))}
        </div>
      ) : null}
      <label className="block space-y-1"><span className="text-zinc-500">On-screen text</span>{mark("onScreenText")}<textarea rows={2} className={cls} value={s.onScreenText} onChange={(e) => set("onScreenText", e.target.value)} /></label>
      <label className="block space-y-1"><span className="text-zinc-500">Beat</span>{mark("beat")}<input className={cls} value={s.beat} onChange={(e) => set("beat", e.target.value)} /></label>
      {area("notes", "Notes / QC", 5)}
      <button onClick={save} className="btn-primary">Save shot</button>
      {msg ? <span className={`ml-2 ${msg.ok ? "text-emerald-400" : "text-red-400"}`}>{msg.text}</span> : null}
    </div>
  );
}

export type VersionItem = { takeId: string; label: string; src: string; inUse: boolean };

/** Two versions of one shot side by side at large size. */
export function CompareVersions({ items }: { items: VersionItem[] }) {
  const cur = items.find((i) => i.inUse) ?? items[items.length - 1];
  const prev = [...items].reverse().find((i) => i.takeId !== cur?.takeId) ?? cur;
  const [a, setA] = useState(prev?.takeId ?? "");
  const [b, setB] = useState(cur?.takeId ?? "");
  if (items.length < 2) return <p className="text-xs text-zinc-500">Compare appears once the shot has two versions.</p>;
  const pane = (id: string, setId: (v: string) => void) => {
    const it = items.find((i) => i.takeId === id);
    return (
      <div className="space-y-1">
        <select className={cls} value={id} onChange={(e) => setId(e.target.value)}>{items.map((i) => <option key={i.takeId} value={i.takeId}>{i.label}{i.inUse ? " (in use)" : ""}</option>)}</select>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {it ? <a href={it.src} target="_blank" rel="noreferrer"><img src={it.src} alt={it.label} className="w-full rounded-xl border border-ink-700" /></a> : null}
      </div>
    );
  };
  return <div className="grid grid-cols-2 gap-3">{pane(a, setA)}{pane(b, setB)}</div>;
}
