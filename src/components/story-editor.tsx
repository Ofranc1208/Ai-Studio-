"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

type Fields = { topic: string; script: string; hook: string; notes: string };

/** Story step: one box for what you want to make, one plain-text script you can type, paste or let the AI writer fill. */
export function StoryEditor({ projectId, initial, hasShots, children }: { projectId: string; initial: Fields; hasShots: boolean; children?: React.ReactNode }) {
  const router = useRouter();
  const api = `/api/projects/${projectId}/story`;
  const base = JSON.stringify(initial);
  const [edit, setEdit] = useState<{ base: string; f: Fields } | null>(null);
  const f = edit && edit.base === base ? edit.f : initial;
  const saved = initial;
  const setF = (next: Fields) => setEdit({ base, f: next });
  const [llm, setLlm] = useState<boolean | null>(null);
  const [busy, setBusy] = useState<"save" | "write" | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  useEffect(() => { fetch("/api/director/generate").then((r) => r.json()).then((j: { enabled: boolean }) => setLlm(Boolean(j.enabled))).catch(() => setLlm(false)); }, []);

  const dirty = f.topic !== saved.topic || f.script !== saved.script || f.hook !== saved.hook || f.notes !== saved.notes;
  const lines = f.script.split(/\r?\n/).filter((l) => l.trim()).length;
  const words = f.script.split(/\s+/).filter(Boolean).length;
  const set = (k: keyof Fields) => (e: React.ChangeEvent<HTMLTextAreaElement | HTMLInputElement>) => setF({ ...f, [k]: e.target.value });

  async function save(): Promise<boolean> {
    setBusy("save");
    setMsg(null);
    const r = await fetch(api, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(f) });
    const j = (await r.json().catch(() => ({}))) as { error?: string };
    setBusy(null);
    if (!r.ok) { setMsg({ ok: false, text: j.error ?? "Could not save." }); return false; }
    setMsg({ ok: true, text: "Saved." });
    router.refresh();
    return true;
  }
  async function write() {
    if (f.script.trim() && hasShots && !window.confirm("The writer will rebuild the story and shots around your script. Your approved pictures stay. Continue?")) return;
    if (!(await save())) return;
    setBusy("write");
    setMsg({ ok: true, text: "Writing your story… this can take a few minutes. You can leave this page open." });
    const r = await fetch(api, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "write" }) });
    const j = (await r.json().catch(() => ({}))) as { error?: string; scores?: { total: number } | null };
    setBusy(null);
    setMsg(r.ok ? { ok: true, text: `Done. The story, script and shots are filled in${j.scores ? ` (the writer scored it ${j.scores.total}/100)` : ""}. Read it below, change anything, then go to the storyboard.` } : { ok: false, text: j.error ?? "The writer failed." });
    router.refresh();
  }

  return (
    <div className="space-y-5">
      <section className="panel space-y-3 p-5">
        <label className="block">
          <span className="text-lg font-semibold text-zinc-50">What do you want to make?</span>
          <textarea value={f.topic} onChange={set("topic")} rows={4} className="field mt-2 text-base leading-7" placeholder="For example: A 45-second vertical video that shows how to check whether you are getting enough vitamin D, in a friendly guessing-game style." />
        </label>
        <div className="flex flex-wrap items-center gap-3">
          <button type="button" onClick={write} disabled={busy !== null || llm !== true || f.topic.trim().length < 3} className="btn-primary px-5 py-2.5 text-sm">{busy === "write" ? "Writing…" : "✦ Write the story"}</button>
          {llm === false ? <p className="text-xs text-zinc-400">The AI writer isn&apos;t switched on for this computer. No problem: type or paste your own script below.</p> : <p className="text-xs text-zinc-500">The writer drafts the script and the shots. If you already wrote a script below, it keeps your words.</p>}
        </div>
      </section>

      <section className="panel space-y-3 p-5">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h3 className="text-lg font-semibold text-zinc-50">Your script</h3>
          <p className="text-xs text-zinc-500">{lines} line{lines === 1 ? "" : "s"} · about {words} words · about {Math.round(words / 2.6)} seconds spoken</p>
        </div>
        <textarea value={f.script} onChange={set("script")} rows={Math.min(22, Math.max(8, lines + 3))} className="field text-[15px] leading-7" placeholder={"Type or paste what will be said. One spoken line per row, for example:\nMost people guess wrong about vitamin D.\nLet's play a quick game."} spellCheck />
        <div className="grid gap-3 md:grid-cols-2">
          <label className="block text-xs text-zinc-400">Opening hook (the first thing viewers hear or see)
            <input value={f.hook} onChange={set("hook")} className="field mt-1 text-sm" placeholder="Optional" />
          </label>
          <label className="block text-xs text-zinc-400">Notes for you and the writer (tone, things to avoid)
            <input value={f.notes} onChange={set("notes")} className="field mt-1 text-sm" placeholder="Optional" />
          </label>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <button type="button" onClick={save} disabled={busy !== null || !dirty} className="btn-secondary">{busy === "save" ? "Saving…" : dirty ? "Save script" : "Saved ✓"}</button>
          <Link href={`/projects/${projectId}/storyboard`} className={`btn-primary hover:text-ink-950 ${dirty ? "pointer-events-none opacity-40" : ""}`}>Next: Storyboard →</Link>
          {dirty ? <span className="text-xs text-amber-300">Save before moving on.</span> : null}
          {msg ? <span className={`text-xs ${msg.ok ? "text-emerald-300" : "text-red-300"}`}>{msg.text}</span> : null}
        </div>
      </section>

      <details className="panel p-5">
        <summary className="cursor-pointer text-sm text-zinc-400 hover:text-brass-300">Advanced: Director paste, claims and the full plan</summary>
        <div className="mt-4 space-y-6">{children}</div>
      </details>
    </div>
  );
}
