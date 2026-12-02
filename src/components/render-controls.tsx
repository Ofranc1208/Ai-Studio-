"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

type Progress = { outS: number; totalS: number; state: "running" | "done" | "failed"; error?: string } | null;
type DryRun = { file: string; unapproved: string[]; edl: { totalS: number; totalFrames: number; cuts: unknown[] } };

/** Dry-run, preview and final render buttons with live encode progress. */
export function RenderControls({ projectId, finalBlocked }: { projectId: string; finalBlocked: string | null }) {
  const endpoint = `/api/projects/${projectId}/render`;
  const router = useRouter();
  const [busy, setBusy] = useState<null | "dry" | "preview" | "final">(null);
  const [prog, setProg] = useState<Progress>(null);
  const [dry, setDry] = useState<DryRun | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    if (busy !== "preview" && busy !== "final") return;
    const t = setInterval(() => { fetch(endpoint, { cache: "no-store" }).then((r) => r.json()).then((j: { progress: Progress }) => setProg(j.progress)).catch(() => {}); }, 1000);
    return () => clearInterval(t);
  }, [busy, endpoint]);

  async function run(kind: "dry" | "preview" | "final") {
    setBusy(kind);
    setMsg(null);
    setProg(null);
    const body = kind === "dry" ? { dryRun: true, preview: true } : kind === "preview" ? { preview: true } : {};
    const r = await fetch(endpoint, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const j = (await r.json().catch(() => ({}))) as { error?: string; render?: { version: number; validation?: { ok: boolean } } } & Partial<DryRun>;
    setBusy(null);
    if (!r.ok) { setMsg({ ok: false, text: j.error ?? "Render failed." }); return; }
    if (kind === "dry") { setDry(j as DryRun); setMsg({ ok: true, text: "Dry run: the edit resolves. Nothing was encoded." }); return; }
    setMsg({ ok: Boolean(j.render?.validation?.ok), text: `Rendered v${j.render?.version}${j.render?.validation ? (j.render.validation.ok ? " · all checks pass" : " · some checks failed") : ""}.` });
    router.push(`/projects/${projectId}/render?v=${j.render?.version ?? ""}`);
    router.refresh();
  }

  const pct = prog && prog.totalS ? Math.min(100, Math.round((prog.outS / prog.totalS) * 100)) : 0;
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <button disabled={Boolean(busy)} onClick={() => run("preview")} className="btn-primary">{busy === "preview" ? "Rendering preview…" : "▶ Render preview"}</button>
        <button disabled={Boolean(busy) || Boolean(finalBlocked)} onClick={() => run("final")} className="btn-ok" title={finalBlocked ?? ""}>{busy === "final" ? "Rendering final…" : "Render final"}</button>
        <button disabled={Boolean(busy)} onClick={() => run("dry")} className="btn-ghost">{busy === "dry" ? "Checking…" : "Dry run"}</button>
      </div>
      {finalBlocked ? <p className="text-xs text-amber-300">Final render locked: {finalBlocked}. Previews may use unapproved inputs and are marked _preview.</p> : <p className="text-xs text-emerald-300">Every input is approved: the final render is unlocked.</p>}
      {busy === "preview" || busy === "final" ? (
        <div>
          <div className="h-2 overflow-hidden rounded-full bg-ink-800"><div className="h-full bg-brass-400 transition-all" style={{ width: `${pct}%` }} /></div>
          <p className="mt-1 text-xs text-zinc-500">{prog ? `${prog.outS.toFixed(1)}s / ${prog.totalS.toFixed(1)}s encoded` : "Preparing inputs…"}</p>
        </div>
      ) : null}
      {msg ? <p className={`text-xs ${msg.ok ? "text-emerald-300" : "text-red-300"}`}>{msg.text}</p> : null}
      {dry ? <p className="text-xs text-zinc-400">{dry.edl.cuts.length} cuts · {dry.edl.totalS.toFixed(2)}s · {dry.edl.totalFrames} frames → {dry.file} · {dry.unapproved.length ? `${new Set(dry.unapproved).size} unapproved inputs (preview only)` : "no unapproved inputs"}</p> : null}
    </div>
  );
}
