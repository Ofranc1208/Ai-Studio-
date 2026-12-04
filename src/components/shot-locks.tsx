"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export type LockTagView = { key: string; label: string; value: string; missing: boolean };
export type CameraStyle = "" | "handheld-selfie" | "tripod";
export type ShotLockRaw = { actor: boolean | null; wardrobe: string | null; setId: string | null; props: string[] | null; lighting: string; pose: string; cameraStyle: CameraStyle };
export type ShotLockView = { tags: LockTagView[]; issues: string[]; raw: ShotLockRaw; actorOn: boolean; actorName: string | null; camera: { size: string; angle: string; move: string } };
export type LockOptions = { sets: { id: string; name: string }[]; props: { id: string; name: string }[]; wardrobe: string };

/** Tag strip under a shot card: the shot's continuity locks at a glance; "Edit" opens the small lock form. */
export function ShotLockStrip({ api, lock, options }: { api: string; lock: ShotLockView; options: LockOptions }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [f, setF] = useState(() => ({ ...lock.raw, actorOn: lock.actorOn, size: lock.camera.size, angle: lock.camera.angle }));
  const propSel = f.props ?? options.props.map((p) => p.id);

  async function save() {
    setBusy(true);
    setErr(null);
    const body = {
      lock: { actor: f.actorOn, wardrobe: f.wardrobe?.trim() ? f.wardrobe.trim() : null, setId: f.setId, props: f.props, lighting: f.lighting.trim(), pose: f.pose.trim(), cameraStyle: f.cameraStyle },
      camera: { ...lock.camera, size: f.size.trim(), angle: f.angle.trim() },
    };
    const r = await fetch(api, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const j = (await r.json().catch(() => ({}))) as { error?: string };
    setBusy(false);
    if (!r.ok) { setErr(j.error ?? `Save failed (${r.status}).`); return; }
    setOpen(false);
    router.refresh();
  }

  return (
    <div className="space-y-1.5 border-t border-ink-700 pt-2">
      <div className="flex flex-wrap items-center gap-1" aria-label="Shot locks">
        {lock.tags.map((t) => (
          <span key={t.key} title={`${t.label}: ${t.value}`} className={`inline-flex max-w-full items-center gap-1 truncate rounded-md border px-1.5 py-0.5 text-[10px] leading-4 ${t.missing ? "border-red-500/40 bg-red-500/10 text-red-200" : t.key === "actor" && lock.actorOn ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-200" : "border-ink-600 bg-ink-800 text-zinc-300"}`}>
            {t.key === "actor" && lock.actorOn ? "🔒 " : ""}<b className="font-semibold text-zinc-400">{t.label}</b> <span className="truncate">{t.value}</span>
          </span>
        ))}
        <button type="button" onClick={() => setOpen((x) => !x)} className="rounded-md px-1.5 py-0.5 text-[10px] text-brass-300 hover:underline">{open ? "Close" : "Edit locks"}</button>
      </div>
      {lock.issues.length ? <p className="text-[11px] leading-4 text-red-300">⚠ {lock.issues.join(" ")}</p> : null}
      {open ? (
        <div className="space-y-2 rounded-lg border border-ink-700 bg-ink-950 p-2 text-[11px] text-zinc-400">
          <label className="flex items-center gap-2 text-zinc-200">
            <input type="checkbox" checked={f.actorOn} onChange={(e) => setF({ ...f, actor: e.target.checked, actorOn: e.target.checked })} />
            Actor lock{lock.actorName ? ` (${lock.actorName})` : ""}: made from the approved portrait, face checked after
          </label>
          {f.actorOn ? (
            <>
              <label className="block">Wardrobe<input value={f.wardrobe ?? ""} placeholder={options.wardrobe || "as in the portrait"} onChange={(e) => setF({ ...f, wardrobe: e.target.value })} className="field mt-0.5 text-[11px]" /></label>
              <label className="block">Pose / facing<input value={f.pose} placeholder="e.g. three-quarter left, holding the bottle at chest height" onChange={(e) => setF({ ...f, pose: e.target.value })} className="field mt-0.5 text-[11px]" /></label>
            </>
          ) : null}
          <div className="grid grid-cols-2 gap-2">
            <label className="block">Shot size<input value={f.size} placeholder="medium close-up" onChange={(e) => setF({ ...f, size: e.target.value })} className="field mt-0.5 text-[11px]" /></label>
            <label className="block">Camera angle<input value={f.angle} placeholder="three-quarter left" onChange={(e) => setF({ ...f, angle: e.target.value })} className="field mt-0.5 text-[11px]" /></label>
          </div>
          <label className="block">Camera style
            <select value={f.cameraStyle} onChange={(e) => setF({ ...f, cameraStyle: e.target.value as CameraStyle })} className="field mt-0.5 text-[11px]">
              <option value="">Not set</option>
              <option value="handheld-selfie">Handheld selfie (phone front camera)</option>
              <option value="tripod">Locked-off tripod</option>
            </select>
          </label>
          <label className="block">Set
            <select value={f.setId === null ? "__auto" : f.setId === "" ? "__own" : f.setId} onChange={(e) => setF({ ...f, setId: e.target.value === "__auto" ? null : e.target.value === "__own" ? "" : e.target.value })} className="field mt-0.5 text-[11px]">
              <option value="__auto">Automatic (named in the prompt, else the main set)</option>
              <option value="__own">Own scene (no project set)</option>
              {options.sets.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          </label>
          {options.props.length ? (
            <div>Props
              <div className="mt-0.5 flex flex-wrap gap-2">
                {options.props.map((p) => (
                  <label key={p.id} className="flex items-center gap-1 text-zinc-200">
                    <input type="checkbox" checked={propSel.includes(p.id)} onChange={(e) => setF({ ...f, props: e.target.checked ? [...propSel, p.id] : propSel.filter((x) => x !== p.id) })} />{p.name}
                  </label>
                ))}
              </div>
            </div>
          ) : null}
          <label className="block">Lighting<input value={f.lighting} placeholder="set default" onChange={(e) => setF({ ...f, lighting: e.target.value })} className="field mt-0.5 text-[11px]" /></label>
          <div className="flex items-center gap-2">
            <button type="button" disabled={busy} onClick={save} className="btn-secondary px-2 py-1 text-xs">{busy ? "Saving…" : "Save locks"}</button>
            {err ? <span className="text-red-300">{err}</span> : null}
          </div>
        </div>
      ) : null}
    </div>
  );
}

/** Project defaults for the continuity bible (top of the storyboard). */
type PropLock = { id: string; name: string; note: string; sheetFile: string | null };
type CastSheet = { file: string | null; note: string };
export function ContinuityPanel({ projectId, actorLock, actorLockAuto, castNames, castIds, castSheets, wardrobe, props, sets }: { projectId: string; actorLock: boolean; actorLockAuto: boolean; castNames: string[]; castIds: string[]; castSheets: Record<string, CastSheet>; wardrobe: string; props: PropLock[]; sets: string[] }) {
  const router = useRouter();
  const [f, setF] = useState({ actorLock, wardrobe, props, castSheets });
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [open, setOpen] = useState(false);
  const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "prop";

  async function save() {
    setBusy(true);
    const body = {
      actorLock: f.actorLock,
      wardrobe: f.wardrobe.trim(),
      props: f.props.filter((p) => p.name.trim()).map((p) => ({ id: p.id || slug(p.name), name: p.name.trim(), note: p.note.trim(), sheetFile: p.sheetFile?.trim() || null })),
      castSheets: Object.fromEntries(Object.entries(f.castSheets).map(([k, v]) => [k, { file: v.file?.trim() || null, note: v.note.trim() }])),
    };
    const r = await fetch(`/api/projects/${projectId}/continuity`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const j = (await r.json().catch(() => ({}))) as { error?: string };
    setBusy(false);
    setMsg(r.ok ? { ok: true, text: "Saved." } : { ok: false, text: j.error ?? "Save failed." });
    router.refresh();
  }

  return (
    <section className="rounded-2xl border border-ink-700 bg-ink-900 p-3 text-xs text-zinc-400">
      <div className="flex flex-wrap items-center gap-2">
        <b className="text-zinc-200">Continuity bible</b>
        <span>🔒 Cast: {castNames.length ? castNames.join(", ") : "none"}</span>
        <span>· Wardrobe: {wardrobe || "as in the portrait"}</span>
        <span>· Character sheet: {castIds.some((id) => castSheets[id]?.file) ? "saved" : "not made yet"}</span>
        <span>· Props: {props.length ? props.map((p) => `${p.name}${p.sheetFile ? " (sheet)" : ""}`).join(", ") : "none"}</span>
        <span>· Sets: {sets.length ? sets.join(", ") : "none"}</span>
        <span>· Actor lock by default: {actorLock ? "on" : "off"}{actorLockAuto ? " (automatic)" : ""}</span>
        <button type="button" onClick={() => setOpen((x) => !x)} className="text-brass-300 hover:underline">{open ? "Close" : "Edit"}</button>
      </div>
      {open ? (
        <div className="mt-2 space-y-2">
          <label className="flex items-center gap-2 text-zinc-200"><input type="checkbox" checked={f.actorLock} onChange={(e) => setF({ ...f, actorLock: e.target.checked })} />New and unset shots use the actor lock (each shot can still turn it off)</label>
          <label className="block">Wardrobe (default for every actor shot)<input value={f.wardrobe} onChange={(e) => setF({ ...f, wardrobe: e.target.value })} placeholder="plain mustard-yellow crew-neck sweater" className="field mt-0.5 text-xs" /></label>
          <div className="space-y-1">Props
            {f.props.map((p, i) => (
              <div key={i} className="flex gap-1">
                <input value={p.name} onChange={(e) => setF({ ...f, props: f.props.map((x, k) => (k === i ? { ...x, name: e.target.value } : x)) })} placeholder="Name" className="field w-40 text-xs" />
                <input value={p.note} onChange={(e) => setF({ ...f, props: f.props.map((x, k) => (k === i ? { ...x, note: e.target.value } : x)) })} placeholder="How it looks (labels stay blank; the clean name label is added in the edit)" className="field flex-1 text-xs" />
                <input value={p.sheetFile ?? ""} onChange={(e) => setF({ ...f, props: f.props.map((x, k) => (k === i ? { ...x, sheetFile: e.target.value } : x)) })} placeholder="Product sheet file (refs/…png)" className="field w-44 text-xs" />
                <button type="button" onClick={() => setF({ ...f, props: f.props.filter((_, k) => k !== i) })} className="px-1 text-zinc-500 hover:text-red-300" aria-label="Remove prop">×</button>
              </div>
            ))}
            <button type="button" onClick={() => setF({ ...f, props: [...f.props, { id: "", name: "", note: "", sheetFile: null }] })} className="text-brass-300 hover:underline">+ Add prop</button>
          </div>
          <div className="space-y-1">Character sheets (flat shadowless light, plain gray background; three panels: headless full body for the outfit, back view, tight face close-up; keep real moles and skin texture)
            {castIds.map((id, i) => (
              <div key={id} className="flex gap-1">
                <span className="w-40 truncate pt-1 text-zinc-300">{castNames[i]?.split(" (")[0] ?? id}</span>
                <input value={f.castSheets[id]?.file ?? ""} onChange={(e) => setF({ ...f, castSheets: { ...f.castSheets, [id]: { file: e.target.value, note: f.castSheets[id]?.note ?? "" } } })} placeholder="Sheet file (refs/…png), not made yet" className="field flex-1 text-xs" />
              </div>
            ))}
            <p className="text-zinc-500">Sheets are not rendered automatically; how to make them: docs/06-production/CONTINUITY_BIBLE.md.</p>
          </div>
          <p>The actor and sets come from the Cast and Scenes steps (Actors and Locations library). Each shot card shows its locks; missing ones block Regenerate.</p>
          <div className="flex items-center gap-2"><button type="button" disabled={busy} onClick={save} className="btn-secondary px-2 py-1 text-xs">{busy ? "Saving…" : "Save"}</button>{msg ? <span className={msg.ok ? "text-emerald-300" : "text-red-300"}>{msg.text}</span> : null}</div>
        </div>
      ) : null}
    </section>
  );
}
