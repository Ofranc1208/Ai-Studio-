"use client";

import { useEffect, useState } from "react";
import { COMFY_URL } from "@/components/open-comfy-link";

/** What identifies the asset: a ComfyUI prompt id, and/or a file (and saved graph file) under a library root. */
export type MadeWithLookup = { kind?: "actor-portrait" | "actor-angle" | "scene-plate" | "keyframe" | "broll-clip" | "talking-clip"; label?: string; promptId?: string | null; root?: "actors" | "scenes" | "locations" | "projects" | "ugc"; rel?: string; graphRel?: string };

type Ref = { nodeId: string; input: string; kind: "image" | "mask" | "audio" | "video"; role: string; ref: string; available: boolean; url: string | null };
type NegativeState = "text" | "empty" | "zeroed" | "none";
type Stage = { node: string; sampler: string | null; scheduler: string | null; steps: number | null; cfg: number | null; seed: number | null; denoise: number | null };
type View = {
  found: true;
  source: "recorded" | "comfy-history" | "saved-graph" | "png-metadata" | "video-metadata";
  promptId: string | null;
  kindLabel: string;
  label: string;
  submittedAt: string | null;
  recipe: { id: string; version: string; title: string; inferred: boolean } | null;
  summary: { positive: string; negative: string; negativeState: NegativeState; stages: Stage[]; seed: number | null; steps: number | null; cfg: number | null; sampler: string | null; width: number | null; height: number | null; frames: number | null; fps: number | null; models: Array<{ role: string; file: string }>; nodeCount: number };
  references: Ref[];
  graphUrl: string;
  elapsedMs: number | null;
};
type State = { q: string; s: "none"; reason: string } | { q: string; s: "ok"; v: View };
type OpenState = { s: "idle" } | { s: "working" } | { s: "done"; name: string; note: string } | { s: "error"; text: string };

/** What the graph that ran did with a negative prompt (it is never shown as active when the graph ignores it). */
const NEGATIVE_NOTE: Record<Exclude<NegativeState, "text">, string> = {
  empty: "Negative prompt: empty in this graph (this recipe has no negative input).",
  zeroed: "Negative prompt: none. This graph zeroes the negative conditioning, so negative text would have no effect.",
  none: "Negative prompt: this graph has no negative input.",
};

const SOURCE: Record<View["source"], string> = {
  recorded: "recorded by the studio when it was submitted",
  "comfy-history": "read from the saved ComfyUI history",
  "saved-graph": "saved next to the file",
  "png-metadata": "read from the PNG file's own metadata",
  "video-metadata": "read from the video file's own metadata",
};

function query(l: MadeWithLookup): string {
  const p = new URLSearchParams();
  if (l.kind) p.set("kind", l.kind);
  if (l.label) p.set("label", l.label);
  if (l.promptId) p.set("promptId", l.promptId);
  if (l.root) p.set("root", l.root);
  if (l.rel) p.set("rel", l.rel);
  if (l.graphRel) p.set("graphRel", l.graphRel);
  return p.toString();
}

/**
 * "How this was made" + "Open in ComfyUI" for one generated image or clip. Shows the recipe, models, prompt, seed and
 * settings, and each reference with the role it played, so a flaw (wrong reference, weak prompt) is visible without
 * leaving the studio; the button loads the exact graph into the ComfyUI editor.
 */
export function MadeWith({ lookup, defaultOpen = false }: { lookup: MadeWithLookup; defaultOpen?: boolean }) {
  const q = query(lookup);
  const [loaded, setState] = useState<State | null>(null);
  const [open, setOpen] = useState(defaultOpen);
  const [op, setOp] = useState<OpenState>({ s: "idle" });

  useEffect(() => {
    let stop = false;
    fetch(`/api/provenance?${q}`, { cache: "no-store" })
      .then((r) => r.json())
      .then((j: View | { found: false; reason: string }) => { if (!stop) setState(j.found ? { q, s: "ok", v: j } : { q, s: "none", reason: j.reason }); })
      .catch(() => { if (!stop) setState({ q, s: "none", reason: "Could not read the generation record." }); });
    return () => { stop = true; };
  }, [q]);

  async function openInComfy() {
    // Open the tab synchronously (popup blockers), then point it at ComfyUI once the workflow is saved there.
    const tab = window.open("about:blank", "_blank");
    setOp({ s: "working" });
    try {
      const r = await fetch("/api/provenance/open", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(lookup) });
      const j = (await r.json().catch(() => ({}))) as { error?: string; url?: string; workflowName?: string; howTo?: string; missing?: string[]; restored?: string[] };
      if (!r.ok) {
        tab?.close();
        setOp({ s: "error", text: j.error ?? "Could not open ComfyUI." });
        return;
      }
      if (tab) tab.location.href = j.url ?? COMFY_URL;
      else window.open(j.url ?? COMFY_URL, "_blank");
      const extra = [j.restored?.length ? `${j.restored.length} reference file(s) put back in ComfyUI's input folder.` : "", j.missing?.length ? `Missing reference file(s): ${j.missing.join(", ")}.` : ""].filter(Boolean).join(" ");
      setOp({ s: "done", name: j.workflowName ?? "", note: `${j.howTo ?? ""} ${extra}`.trim() });
    } catch (e) {
      tab?.close();
      setOp({ s: "error", text: e instanceof Error ? e.message : "Could not open ComfyUI." });
    }
  }

  const state = loaded && loaded.q === q ? loaded : null;
  if (!state) return <p className="text-[11px] text-zinc-600">Checking how this was made…</p>;
  if (state.s === "none") return <p className="text-[11px] text-zinc-600" title={state.reason}>No recorded graph (made before recording)</p>;
  const v = state.v;
  const s = v.summary;
  const title = v.label.toLowerCase().startsWith(v.kindLabel.split(" ")[0]!.toLowerCase()) ? v.label : v.label === v.kindLabel ? v.label : `${v.kindLabel} · ${v.label}`;
  const size = s.width && s.height ? `${s.width}×${s.height}${s.frames ? `, ${s.frames} frames${s.fps ? ` @ ${s.fps} fps` : ""}` : ""}` : null;
  return (
    <div className="space-y-2 text-xs">
      <div className="flex flex-wrap items-center gap-1.5">
        <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} className="btn-ghost px-2 py-1 text-[11px]">{open ? "▾" : "▸"} How this was made</button>
        <button type="button" onClick={openInComfy} disabled={op.s === "working"} className="btn-secondary px-2 py-1 text-[11px]" title="Load the exact graph, references, prompt and seed into the ComfyUI editor">
          {op.s === "working" ? "Preparing… (first time a few seconds)" : "Open in ComfyUI ↗"}
        </button>
      </div>
      {op.s === "done" ? <p className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-2 py-1.5 text-emerald-200">Saved to ComfyUI as <b>studio/{op.name}</b>. {op.note}</p> : null}
      {op.s === "error" ? <p className="rounded-lg border border-red-500/30 bg-red-500/10 px-2 py-1.5 text-red-200">{op.text}</p> : null}
      {open ? (
        <div className="space-y-3 rounded-xl border border-ink-700 bg-ink-950 p-3">
          <p className="text-zinc-500">{title} · graph {SOURCE[v.source]}{v.promptId ? ` · prompt ${v.promptId.slice(0, 8)}` : ""}</p>
          <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1">
            <dt className="text-zinc-500">Recipe</dt>
            <dd className="text-zinc-200">{v.recipe ? `${v.recipe.id} v${v.recipe.version}${v.recipe.inferred ? " (matched from the graph)" : ""}` : "not recorded"}</dd>
            <dt className="text-zinc-500">Seed</dt><dd className="text-zinc-200">{s.seed ?? "—"}</dd>
            <dt className="text-zinc-500">Settings</dt>
            <dd className="text-zinc-200">
              {s.stages.length > 1 ? s.stages.map((st, i) => `stage ${i + 1}: ${st.steps ?? "?"} steps, cfg ${st.cfg ?? "?"}, ${st.sampler ?? "?"}`).join(" · ") : `${s.steps ?? "?"} steps, cfg ${s.cfg ?? "?"}, ${s.sampler ?? "?"}`}
              {size ? ` · ${size}` : ""}
            </dd>
            <dt className="text-zinc-500">Models</dt>
            <dd className="text-zinc-200">{s.models.map((m) => m.file.replace(/\.safetensors$/, "")).join(" · ") || "—"}</dd>
            {v.elapsedMs ? (<><dt className="text-zinc-500">Took</dt><dd className="text-zinc-200">{Math.round(v.elapsedMs / 1000)} s</dd></>) : null}
          </dl>
          <div>
            <p className="mb-1 text-zinc-500">Prompt</p>
            <p className="max-h-40 overflow-auto whitespace-pre-wrap rounded-lg bg-ink-900 px-2.5 py-2 text-zinc-200">{s.positive || "—"}</p>
            {s.negativeState === "text" ? <details className="mt-1"><summary className="cursor-pointer text-zinc-500">Negative prompt</summary><p className="mt-1 whitespace-pre-wrap text-zinc-400">{s.negative}</p></details> : <p className="mt-1 text-zinc-500">{NEGATIVE_NOTE[s.negativeState]}</p>}
          </div>
          <div>
            <p className="mb-1 text-zinc-500">References: what went in, and the job each one did</p>
            {v.references.length === 0 ? <p className="text-zinc-400">None: this was made from the prompt alone.</p> : (
              <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-4">
                {v.references.map((r) => (
                  <li key={`${r.nodeId}:${r.input}`} className="space-y-1 rounded-lg border border-ink-700 p-1.5">
                    {r.url && r.kind !== "audio" ? (
                      <a href={r.url} target="_blank" rel="noreferrer" title="Open the original file">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={`${r.url}&w=320`} alt={r.role} loading="lazy" className="aspect-[3/4] w-full rounded-md bg-ink-800 object-cover" />
                      </a>
                    ) : r.url ? <audio src={r.url} controls preload="none" className="w-full" /> : <div className="grid aspect-[3/4] place-items-center rounded-md bg-ink-800 px-1 text-center text-[10px] text-zinc-600">file no longer on disk</div>}
                    <p className="text-zinc-200">{r.role}</p>
                    <p className="break-all text-[10px] text-zinc-600">node {r.nodeId} · {r.ref.split("/").pop()}</p>
                  </li>
                ))}
              </ul>
            )}
          </div>
          <p className="flex flex-wrap gap-3 text-[11px] text-zinc-500">
            <a className="text-brass-400" href={v.graphUrl}>Download the exact graph (API JSON)</a>
            <a className="text-brass-400" href={COMFY_URL} target="_blank" rel="noreferrer">Open ComfyUI</a>
            <span>{s.nodeCount} nodes</span>
          </p>
        </div>
      ) : null}
    </div>
  );
}
export type MadeWithItem = { id: string; label: string; lookup: MadeWithLookup };

/** Pick one of several generated items (versions, angles, takes) and see how that one was made. */
export function MadeWithList({ items, initialId }: { items: MadeWithItem[]; initialId?: string }) {
  const [id, setId] = useState(initialId && items.some((i) => i.id === initialId) ? initialId : items[0]?.id);
  const cur = items.find((i) => i.id === id);
  if (!cur) return <p className="text-xs text-zinc-500">Nothing generated yet.</p>;
  return (
    <div className="space-y-2">
      {items.length > 1 ? (
        <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Pick an item">
          {items.map((i) => (
            <button key={i.id} type="button" role="tab" aria-selected={i.id === id} onClick={() => setId(i.id)} className={`rounded-full border px-2.5 py-0.5 text-[11px] ${i.id === id ? "border-brass-400 bg-brass-500/10 text-brass-200" : "border-ink-700 text-zinc-400 hover:border-zinc-500"}`}>{i.label}</button>
          ))}
        </div>
      ) : null}
      <MadeWith key={cur.id} lookup={cur.lookup} defaultOpen />
    </div>
  );
}