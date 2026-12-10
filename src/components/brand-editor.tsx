"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import type { BrandProfile } from "@/lib/brands/brands";
import { useUnsavedGuard } from "@/lib/ui/unsaved";

type Form = {
  website: string;
  geography: string;
  ownerNotes: string;
  whatItIs: string;
  audience: string;
  tone: string;
  doRules: string;
  dontRules: string;
  cta: string;
  colors: string;
  logoPath: string;
};
const toForm = (p: BrandProfile): Form => ({
  website: p.website ?? "",
  geography: p.geography ?? "",
  ownerNotes: p.ownerNotes ?? "",
  whatItIs: p.whatItIs,
  audience: p.audience,
  tone: p.tone,
  doRules: p.doRules.join("\n"),
  dontRules: p.dontRules.join("\n"),
  cta: p.cta,
  colors: p.colors,
  logoPath: p.logoPath,
});
const lines = (t: string) => t.split(/\r?\n/).map((x) => x.trim()).filter(Boolean);

/** Edit one brand profile; paste brand notes and let Luna fill the fields, then confirm and save. */
export function BrandEditor({ profile, embedded = false }: { profile: BrandProfile; embedded?: boolean }) {
  const router = useRouter();
  const [f, setF] = useState<Form>(toForm(profile));
  const [saved, setSaved] = useState<Form>(toForm(profile));
  const [status, setStatus] = useState(profile.status);
  const [paste, setPaste] = useState("");
  const [busy, setBusy] = useState<"save" | "fill" | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const dirty = JSON.stringify(f) !== JSON.stringify(saved);
  useUnsavedGuard(`brand-${profile.id}`, dirty && busy !== "save");
  const set = (k: keyof Form) => (e: React.ChangeEvent<HTMLTextAreaElement | HTMLInputElement>) => setF({ ...f, [k]: e.target.value });

  async function fill() {
    setBusy("fill");
    setMsg(null);
    const r = await fetch(`/api/brands/${profile.id}/fill`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text: paste }) });
    const j = (await r.json().catch(() => ({}))) as { fields?: Partial<BrandProfile>; error?: string };
    setBusy(null);
    if (!r.ok || !j.fields) { setMsg({ ok: false, text: j.error ?? "Could not fill the fields." }); return; }
    const x = j.fields;
    setF({ ...f, ...(x.whatItIs ? { whatItIs: x.whatItIs } : {}), ...(x.audience ? { audience: x.audience } : {}), ...(x.tone ? { tone: x.tone } : {}), ...(x.cta ? { cta: x.cta } : {}), ...(x.colors ? { colors: x.colors } : {}), ...(x.doRules?.length ? { doRules: x.doRules.join("\n") } : {}), ...(x.dontRules?.length ? { dontRules: x.dontRules.join("\n") } : {}) });
    setMsg({ ok: true, text: `Filled ${Object.keys(x).length} fields from your notes. Check them, then press Save and confirm.` });
  }
  async function save(confirm: boolean) {
    setBusy("save");
    setMsg(null);
    const body = {
      website: f.website,
      geography: f.geography,
      ownerNotes: f.ownerNotes,
      whatItIs: f.whatItIs,
      audience: f.audience,
      tone: f.tone,
      doRules: lines(f.doRules),
      dontRules: lines(f.dontRules),
      cta: f.cta,
      colors: f.colors,
      logoPath: f.logoPath,
      status: confirm ? "confirmed" : status,
    };
    const r = await fetch(`/api/brands/${profile.id}`, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const j = (await r.json().catch(() => ({}))) as { profile?: BrandProfile; error?: string };
    setBusy(null);
    if (!r.ok || !j.profile) { setMsg({ ok: false, text: j.error ?? "Could not save." }); return; }
    setSaved(f);
    setStatus(j.profile.status);
    setMsg({ ok: true, text: confirm ? "Saved and confirmed. Every new story and prompt for this brand follows these rules." : "Saved." });
    router.refresh();
  }

  const field = (k: keyof Form, label: string, rows = 2, hint = "") => (
    <label className="block text-sm">
      <span className="font-semibold text-zinc-200">{label}</span>{hint ? <span className="ml-2 text-xs text-zinc-500">{hint}</span> : null}
      {rows === 1 ? <input value={f[k]} onChange={set(k)} className="field mt-1" /> : <textarea value={f[k]} onChange={set(k)} rows={rows} className="field mt-1" />}
    </label>
  );
  return (
    <div className="space-y-4" data-testid="brand-editor">
      {embedded ? null : (
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="text-lg font-semibold text-zinc-50">{profile.name}</h3>
          <span className={`rounded px-2 py-0.5 text-xs font-semibold ${status === "confirmed" ? "bg-emerald-500/15 text-emerald-300" : "bg-amber-500/15 text-amber-300"}`}>{status === "confirmed" ? "Confirmed" : "Draft, please confirm"}</span>
        </div>
      )}
      <p className="text-xs font-medium uppercase tracking-wide text-zinc-500">Research handoff</p>
      <div className="grid gap-4 md:grid-cols-2">
        {field("website", "Official website", 1)}
        {field("geography", "Geographic market (optional)", 1)}
      </div>
      {field(
        "ownerNotes",
        "Additional creative direction for Deep Research (optional)",
        3,
        "pasted into the research prompt only; also editable on Business intelligence",
      )}
      <details className="panel p-3">
        <summary className="cursor-pointer text-sm font-semibold text-zinc-200">Paste brand info and let Luna fill the fields</summary>
        <textarea value={paste} onChange={(e) => setPaste(e.target.value)} rows={5} className="field mt-2" placeholder="Paste your brand notes, website About text, style guide or rules here." />
        <button type="button" onClick={fill} disabled={busy !== null || paste.trim().length < 10} className="btn-secondary mt-2 px-3 py-1.5 text-xs">{busy === "fill" ? "Reading…" : "✦ Fill the fields"}</button>
      </details>
      {field("whatItIs", "What it is", 2)}
      {field("audience", "Audience", 2)}
      {field("tone", "Tone", 2)}
      <div className="grid gap-4 md:grid-cols-2">
        {field("doRules", "Do", 5, "one rule per line")}
        {field("dontRules", "Don't", 5, "one rule per line")}
      </div>
      <div className="grid gap-4 md:grid-cols-3">
        {field("cta", "Call to action", 1)}
        {field("colors", "Colors (optional)", 1)}
        {field("logoPath", "Logo file (optional)", 1)}
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <button type="button" onClick={() => save(true)} disabled={busy !== null} className="btn-primary">{busy === "save" ? "Saving…" : "Save and confirm"}</button>
        <button type="button" onClick={() => save(false)} disabled={busy !== null || !dirty} className="btn-ghost text-xs">Save as draft</button>
        {msg ? <p className={`text-xs ${msg.ok ? "text-emerald-300" : "text-red-300"}`}>{msg.text}</p> : null}
      </div>
    </div>
  );
}
