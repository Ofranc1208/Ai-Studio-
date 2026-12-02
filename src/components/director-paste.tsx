"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

type Result = {
  ok: boolean;
  doc?: { errors: string[]; warnings: string[]; unknown: string[]; ignoredLines: number; shots: unknown[]; lines: unknown[]; claims: unknown[]; hookOptions: unknown[] };
  summary?: { projectId: string; created: boolean; shots: { added: string[]; updated: string[]; keptNotInPaste: string[]; editsKept: Record<string, string[]> }; cuts: number | null; scriptApprovalReset: boolean } | null;
  projectWarnings?: string[];
  error?: string;
};

/** Paste Director blocks (or draft them with the optional Director LLM): Preview (dry run, nothing written), then Apply. */
export function DirectorPaste({ endpoint, mode }: { endpoint: string; mode: "create" | "update" }) {
  const router = useRouter();
  const [text, setText] = useState("");
  const [previewed, setPreviewed] = useState<string | null>(null);
  const [res, setRes] = useState<Result | null>(null);
  const [busy, setBusy] = useState(false);
  const [llm, setLlm] = useState<{ enabled: boolean; provider: string | null; model: string | null } | null>(null);
  const [subject, setSubject] = useState("");
  const [facts, setFacts] = useState("");
  const [draft, setDraft] = useState<string | null>(null);
  useEffect(() => { fetch("/api/director/generate").then((r) => r.json()).then(setLlm).catch(() => setLlm(null)); }, []);
  async function generate() {
    setBusy(true);
    setDraft("Writing with the Director (a few minutes)…");
    const r = await fetch("/api/director/generate", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ subject, facts }) });
    const j = (await r.json().catch(() => ({ error: "Bad response." }))) as { text?: string; rounds?: { scores: { total: number; criticalFailures: string[] } | null }[]; error?: string };
    setBusy(false);
    if (!r.ok || !j.text) { setDraft(j.error ?? "Director failed."); return; }
    setText(j.text);
    setPreviewed(null);
    setDraft(`Draft ready · scores: ${(j.rounds ?? []).map((x) => (x.scores ? `${x.scores.total}/100${x.scores.criticalFailures.length ? ` (${x.scores.criticalFailures.length} critical)` : ""}` : "n/a")).join(" → ")}. Preview it below.`);
  }
  async function run(dryRun: boolean) {
    setBusy(true);
    const r = await fetch(endpoint, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text, dryRun }) });
    const j = (await r.json().catch(() => ({ ok: false, error: "Bad response." }))) as Result;
    setBusy(false);
    setRes(j);
    setPreviewed(j.ok && dryRun ? text : null);
    if (j.ok && !dryRun) {
      if (mode === "create" && j.summary) router.push(`/projects/${j.summary.projectId}#story`);
      else router.refresh();
    }
  }
  const d = res?.doc;
  const s = res?.summary;
  return (
    <div className="space-y-2 text-xs">
      <details className="rounded border border-ink-700 p-2">
        <summary className="cursor-pointer text-brass-400">Generate story/storyboard from a brief (Director LLM{llm?.enabled ? ` · ${llm.provider} ${llm.model}` : " · off"})</summary>
        {llm?.enabled ? (
          <div className="mt-2 space-y-1">
            <input className="w-full rounded bg-ink-800 p-1 text-zinc-200" placeholder="SUBJECT: product, category or topic" value={subject} onChange={(e) => setSubject(e.target.value)} />
            <textarea className="h-20 w-full rounded bg-ink-800 p-1 text-zinc-200" placeholder="APPROVED FACTS / ASSETS (optional): brand facts, actor id, existing images, restrictions" value={facts} onChange={(e) => setFacts(e.target.value)} />
            <button disabled={busy || subject.trim().length < 3} onClick={generate} className="rounded border border-brass-500 px-3 py-1 text-brass-400 disabled:opacity-50">Generate draft (scored, revised under 90)</button>
            {draft ? <p className="text-zinc-400">{draft}</p> : null}
          </div>
        ) : <p className="mt-1 text-zinc-500">Off. Set STUDIO_OPENAI_ENABLED=true with OPENAI_API_KEY, or STUDIO_GEMINI_ENABLED=true with GEMINI_API_KEY, in .env.local and restart. Or run the prompt in ChatGPT and paste below.</p>}
      </details>
      <textarea className="h-64 w-full rounded bg-ink-800 p-2 font-mono text-xs text-zinc-200" placeholder="Paste the Director's STUDIO BLOCKS here (PROJECT, HOOK OPTIONS, CLAIM, LINE, SHOT, EDIT). MarketMonth SCENE blocks also work." value={text} onChange={(e) => { setText(e.target.value); setPreviewed(null); }} spellCheck={false} />
      <div className="flex gap-2">
        <button disabled={busy || !text.trim()} onClick={() => run(true)} className="rounded border border-brass-500 px-3 py-1 text-brass-400 disabled:opacity-50">{busy ? "…" : "Preview"}</button>
        <button disabled={busy || previewed !== text} onClick={() => run(false)} className="rounded border border-emerald-500 px-3 py-1 text-emerald-400 disabled:opacity-40">{mode === "create" ? "Create project" : "Apply to this project"}</button>
        <span className="self-center text-zinc-500">Preview first; Apply unlocks when the preview has no errors. Nothing is generated.</span>
      </div>
      {res && !d ? <p className="text-red-400">{res.error ?? "Request failed."}</p> : null}
      {d ? (
        <div className="space-y-1 rounded border border-ink-700 bg-ink-900 p-2">
          <p className={res!.ok ? "text-emerald-400" : "text-red-400"}>{res!.ok ? (previewed ? "Preview OK" : "Applied") : "Not applied"} · {d.shots.length} shots · {d.lines.length} lines · {d.claims.length} claims · {d.hookOptions.length} hook options{d.ignoredLines ? ` · ${d.ignoredLines} lines outside blocks ignored` : ""}</p>
          {s ? <p className="text-zinc-300">{s.created ? `New project ${s.projectId}` : `Project ${s.projectId}`}: {s.shots.added.length} added, {s.shots.updated.length} updated{s.shots.keptNotInPaste.length ? `, kept (not in paste): ${s.shots.keptNotInPaste.join(", ")}` : ""}{s.cuts !== null ? ` · edit: ${s.cuts} cuts` : " · edit unchanged"}{s.scriptApprovalReset ? " · script approval resets (lines changed)" : ""}</p> : null}
          {s && Object.keys(s.shots.editsKept).length ? <p className="text-amber-300">Your edits kept: {Object.entries(s.shots.editsKept).map(([k, v]) => `${k} (${v.join(", ")})`).join("; ")}</p> : null}
          {d.errors.length ? <ul className="list-disc pl-5 text-red-400">{d.errors.map((e) => <li key={e}>{e}</li>)}</ul> : null}
          {d.warnings.length ? <ul className="list-disc pl-5 text-amber-400">{d.warnings.map((e) => <li key={e}>{e}</li>)}</ul> : null}
          {d.unknown.length ? <p className="text-zinc-500">Not understood (dropped): {d.unknown.join("; ")}</p> : null}
          {res!.projectWarnings?.length ? <ul className="list-disc pl-5 text-zinc-400">{res!.projectWarnings.map((e) => <li key={e}>{e}</li>)}</ul> : null}
        </div>
      ) : null}
    </div>
  );
}
