"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { useReviewer } from "@/components/review/use-post";

async function send(method: "POST" | "PUT", path: string, body: unknown): Promise<{ ok: boolean; json: unknown }> {
  const res = await fetch(path, { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  return { ok: res.ok, json: await res.json().catch(() => ({})) };
}

/** One API action; shows the JSON result (dry runs) or the error, and refreshes the page on success. */
export function ActionButton({ endpoint, body, label, method = "POST", needsReviewer = false }: { endpoint: string; body: Record<string, unknown>; label: string; method?: "POST" | "PUT"; needsReviewer?: boolean }) {
  const router = useRouter();
  const [by] = useReviewer();
  const [busy, setBusy] = useState(false);
  const [out, setOut] = useState<{ ok: boolean; text: string } | null>(null);
  async function run() {
    setBusy(true);
    const r = await send(method, endpoint, needsReviewer ? { ...body, by } : body);
    setBusy(false);
    const err = (r.json as { error?: string }).error;
    setOut({ ok: r.ok, text: r.ok ? JSON.stringify(r.json, null, 2).slice(0, 6000) : err ?? "Request failed." });
    if (r.ok) router.refresh();
  }
  return (
    <span className="inline-flex flex-col gap-1 align-top">
      <button disabled={busy || (needsReviewer && !by.trim())} onClick={run} className="rounded border border-brass-500 px-2 py-0.5 text-xs text-brass-400 disabled:opacity-50">{busy ? "…" : label}</button>
      {out ? (
        <details className={`max-w-xl text-xs ${out.ok ? "text-zinc-400" : "text-red-400"}`} open={!out.ok}>
          <summary>{out.ok ? "result" : "error"}</summary>
          <pre className="max-h-64 overflow-auto whitespace-pre-wrap">{out.text}</pre>
        </details>
      ) : null}
    </span>
  );
}

/** Reviewer name used for decisions (remembered in this browser). */
export function ReviewerField() {
  const [by, setBy] = useReviewer();
  return <input className="bg-ink-800 rounded px-2 py-1 text-sm" placeholder="Reviewer (required to approve)" value={by} onChange={(e) => setBy(e.target.value)} />;
}

/** Edit the plan as JSON (brief, script, masters, shots, edit), or paste a plan from the Director prompt. */
export function PlanEditor({ endpoint, initial, method }: { endpoint: string; initial: string; method: "POST" | "PUT" }) {
  const router = useRouter();
  const [text, setText] = useState(initial);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  async function save() {
    let body: unknown;
    try {
      body = JSON.parse(text);
    } catch {
      setMsg({ ok: false, text: "Not valid JSON." });
      return;
    }
    const r = await send(method, endpoint, body);
    const j = r.json as { error?: string; project?: { id: string }; issues?: { warnings: string[] } };
    setMsg({ ok: r.ok, text: r.ok ? `Saved.${j.issues?.warnings.length ? ` Warnings: ${j.issues.warnings.join("; ")}` : ""}` : j.error ?? "Request failed." });
    if (r.ok && method === "POST" && j.project) router.push(`/projects/${j.project.id}`);
    else if (r.ok) router.refresh();
  }
  return (
    <div className="space-y-2">
      <textarea className="h-80 w-full rounded bg-ink-800 p-2 font-mono text-xs" value={text} onChange={(e) => setText(e.target.value)} spellCheck={false} />
      <button onClick={save} className="rounded border border-brass-500 px-3 py-1 text-sm text-brass-400">{method === "POST" ? "Create project" : "Save plan"}</button>
      {msg ? <p className={`text-xs ${msg.ok ? "text-emerald-400" : "text-red-400"}`}>{msg.text}</p> : null}
    </div>
  );
}

export type AttachOptions = { actors: string[]; voices: { id: string; takes: string[] }[]; scenes: string[]; clips: string[] };

/** Attach library assets to a shot: actor, voice, start image (scene), dialogue (voice take), or an existing clip as a take. */
export function AttachForm({ endpoint, options }: { endpoint: string; options: AttachOptions }) {
  const router = useRouter();
  const [field, setField] = useState("character");
  const [value, setValue] = useState("");
  const [take, setTake] = useState("");
  const [file, setFile] = useState("");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const voice = options.voices.find((v) => v.id === value);
  const choices = field === "character" ? options.actors : field === "voice" || field === "audio" ? options.voices.map((v) => v.id) : field === "startImage" ? options.scenes : field === "take" ? options.clips : [];
  async function submit() {
    const body =
      field === "character" || field === "voice" ? { field, id: value || null }
      : file ? { field, ref: { kind: "file", file } }
      : field === "audio" ? { field, ref: { kind: "voiceTake", id: value, file: take } }
      : { field, ref: { kind: field === "take" ? "ugc" : "scene", id: value } };
    const r = await send("POST", endpoint, body);
    setMsg({ ok: r.ok, text: r.ok ? "Attached." : (r.json as { error?: string }).error ?? "Failed." });
    if (r.ok) router.refresh();
  }
  const cls = "rounded border border-ink-700 bg-ink-950 px-1 py-0.5 text-xs text-zinc-200";
  return (
    <div className="flex flex-wrap items-center gap-2 text-xs">
      <select className={cls} value={field} onChange={(e) => { setField(e.target.value); setValue(""); setTake(""); }}>
        <option value="character">actor</option><option value="voice">voice</option><option value="startImage">start image (scene)</option><option value="audio">dialogue audio</option><option value="take">existing clip as take</option>
      </select>
      <select className={cls} value={value} onChange={(e) => setValue(e.target.value)}>
        <option value="">{field === "character" || field === "voice" ? "— none —" : "— choose —"}</option>
        {choices.map((c) => <option key={c} value={c}>{c}</option>)}
      </select>
      {field === "audio" && voice ? (
        <select className={cls} value={take} onChange={(e) => setTake(e.target.value)}>
          <option value="">— take —</option>
          {voice.takes.map((t) => <option key={t} value={t}>{t}</option>)}
        </select>
      ) : null}
      {field === "startImage" || field === "audio" || field === "take" ? <input className={cls} placeholder="or project file (e.g. refs/a.png)" value={file} onChange={(e) => setFile(e.target.value)} /> : null}
      <button onClick={submit} className="rounded border border-brass-500 px-2 py-0.5 text-brass-400">Attach</button>
      {msg ? <span className={msg.ok ? "text-emerald-400" : "text-red-400"}>{msg.text}</span> : null}
    </div>
  );
}
