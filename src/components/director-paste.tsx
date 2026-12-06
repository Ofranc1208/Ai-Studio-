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
  const [tab, setTab] = useState<"brief" | "paste">("brief");
  const [copied, setCopied] = useState<string | null>(null);
  const projectId = endpoint.match(/^\/api\/projects\/([^/]+)\/director$/)?.[1];
  async function copyPrompt() {
    setCopied("Building the prompt…");
    const r = await fetch("/api/director/prompt", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ projectId, subject, facts }) });
    const j = (await r.json().catch(() => ({}))) as { text?: string; profile?: string; maxCutS?: number; error?: string };
    if (!r.ok || !j.text) { setCopied(j.error ?? "Could not build the prompt."); return; }
    try {
      await navigator.clipboard.writeText(j.text);
      setCopied(`Copied (${Math.round(j.text.length / 1000)}k characters, profile ${j.profile}, max cut ${j.maxCutS}s). Paste it into ChatGPT, then paste its STUDIO BLOCKS in the paste tab.`);
    } catch {
      setCopied("The browser blocked the clipboard. Allow clipboard access and try again.");
    }
  }
  useEffect(() => { fetch("/api/director/generate").then((r) => r.json()).then(setLlm).catch(() => setLlm(null)); }, []);
  async function generate() {
    setBusy(true);
    setDraft("Writing with the Director (a few minutes)…");
    const r = await fetch("/api/director/generate", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ subject: subject.trim() || undefined, facts, projectId }) });
    const j = (await r.json().catch(() => ({ error: "Bad response." }))) as { text?: string; rounds?: { scores: { total: number; criticalFailures: string[] } | null }[]; error?: string };
    setBusy(false);
    if (!r.ok || !j.text) { setDraft(j.error ?? "Director failed."); return; }
    setText(j.text);
    setPreviewed(null);
    setTab("paste");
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
      if (mode === "create" && j.summary) router.push(`/projects/${j.summary.projectId}/story`);
      else router.refresh();
    }
  }
  const d = res?.doc;
  const s = res?.summary;
  const tabCls = (t: typeof tab) => `rounded-lg px-3 py-1.5 text-sm transition ${tab === t ? "bg-ink-700 text-zinc-50" : "text-zinc-400 hover:text-zinc-100"}`;
  return (
    <div className="space-y-3 text-xs">
      <div className="inline-flex gap-1 rounded-xl border border-ink-700 bg-ink-950 p-1">
        <button type="button" className={tabCls("brief")} onClick={() => setTab("brief")}>✦ Generate from brief</button>
        <button type="button" className={tabCls("paste")} onClick={() => setTab("paste")}>Paste from Director{text.trim() ? " •" : ""}</button>
      </div>
      {tab === "brief" ? (
        <div className="space-y-2">
          <p className="text-zinc-500">Director LLM: {llm?.enabled ? <span className="text-emerald-300">{llm.provider} · {llm.model}</span> : <span className="text-amber-300">off</span>}. It drafts the story and storyboard, scores it and revises anything under 90. The draft lands in the paste tab for Preview.</p>
          <input className="field" placeholder={projectId ? "Subject (optional: the project's own description is used when empty)" : "Subject: product, category or topic (e.g. Vitamin D guessing game for a 45 s short)"} value={subject} onChange={(e) => setSubject(e.target.value)} />
          <textarea className="field h-24" placeholder="Approved facts and assets (optional): brand facts, actor id, existing images, restrictions" value={facts} onChange={(e) => setFacts(e.target.value)} />
          <div className="flex flex-wrap items-center gap-3">
            {llm?.enabled ? <button disabled={busy || (!projectId && subject.trim().length < 3)} onClick={generate} className="btn-primary">{busy && draft?.startsWith("Writing") ? "Writing…" : "Generate draft"}</button> : null}
            <button type="button" onClick={copyPrompt} className="btn-secondary">Copy full Director prompt for ChatGPT</button>
            {draft ? <p className="text-zinc-400">{draft}</p> : null}
          </div>
          {copied ? <p className="text-zinc-400">{copied}</p> : null}
          {llm?.enabled ? null : <p className="rounded-lg border border-ink-700 bg-ink-950 p-3 text-zinc-400">The API Director is off (it needs a paid key in .env.local). Use the copy button: it gives ChatGPT the same Director prompt, writer pack, production profile, brand rules and project facts the API would get.</p>}
        </div>
      ) : (
        <div className="space-y-2">
          <textarea className="field h-72 font-mono text-xs" placeholder="Paste the Director's STUDIO BLOCKS here (PROJECT, HOOK OPTIONS, CLAIM, LINE, SHOT, EDIT). MarketMonth SCENE blocks also work." value={text} onChange={(e) => { setText(e.target.value); setPreviewed(null); }} spellCheck={false} />
          <div className="flex flex-wrap items-center gap-2">
            <button disabled={busy || !text.trim()} onClick={() => run(true)} className="btn-secondary">{busy ? "…" : "1 · Preview"}</button>
            <button disabled={busy || previewed !== text} onClick={() => run(false)} className="btn-ok">{mode === "create" ? "2 · Create project" : "2 · Apply to this project"}</button>
            <span className="text-zinc-500">Apply unlocks after a clean preview. Images, clips, approvals and your hand edits are kept. Nothing is generated.</span>
          </div>
        </div>
      )}
      {res && !d ? <p className="text-red-400">{res.error ?? "Request failed."}</p> : null}
      {d ? (
        <div className="space-y-1 rounded-lg border border-ink-700 bg-ink-950 p-3">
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
