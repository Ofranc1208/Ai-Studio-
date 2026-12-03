"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

/** The project title with a small rename pencil. Renaming changes the title only, never the project's folder or id. */
export function ProjectTitle({ id, name }: { id: string; name: string }) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState(name);
  const [err, setErr] = useState<string | null>(null);
  async function save(e: React.FormEvent) {
    e.preventDefault();
    const r = await fetch(`/api/projects/${id}/rename`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ displayName: value }) });
    if (!r.ok) { setErr(((await r.json().catch(() => ({}))) as { error?: string }).error ?? "Could not rename."); return; }
    setEditing(false); setErr(null); router.refresh();
  }
  if (!editing) {
    return (
      <h1 className="mt-1 flex items-center gap-2 text-2xl font-semibold tracking-tight text-zinc-50">
        <span className="truncate">{name}</span>
        <button type="button" onClick={() => { setValue(name); setEditing(true); }} aria-label="Rename project" title="Rename" className="rounded px-1.5 py-0.5 text-sm font-normal text-zinc-500 hover:bg-ink-800 hover:text-zinc-200">✎</button>
      </h1>
    );
  }
  return (
    <form onSubmit={save} className="mt-1 flex flex-wrap items-center gap-2">
      <input value={value} onChange={(e) => setValue(e.target.value)} className="field !w-[28rem] max-w-full text-lg" autoFocus aria-label="Project name" />
      <button type="submit" className="btn-primary px-3 py-1.5 text-sm">Save</button>
      <button type="button" onClick={() => setEditing(false)} className="btn-ghost text-sm">Cancel</button>
      {err ? <span className="text-xs text-red-400">{err}</span> : null}
    </form>
  );
}
