"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 50);

/** New video: just a name. The project opens on the Cast step. */
export function NewProjectForm() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  async function create(e: React.FormEvent) {
    e.preventDefault();
    const base = slug(name);
    if (!base) { setErr("Give your video a name."); return; }
    setBusy(true);
    setErr(null);
    for (let n = 1; n <= 9; n++) {
      const id = n === 1 ? base : `${base}-${n}`;
      const r = await fetch("/api/projects", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id, displayName: name.trim(), format: { durationS: 45, width: 1080, height: 1920, fps: 30, maxCutS: 3 }, script: { lines: [] }, shots: [] }) });
      const j = (await r.json().catch(() => ({}))) as { error?: string };
      if (r.ok) { router.push(`/projects/${id}/cast`); return; }
      if (!/already exists/.test(j.error ?? "")) { setErr(j.error ?? "Could not create the project."); break; }
    }
    setBusy(false);
  }
  return (
    <form onSubmit={create} className="panel space-y-4 p-6">
      <label className="block text-sm text-zinc-300">What is this video called?
        <input value={name} onChange={(e) => setName(e.target.value)} className="field mt-2 text-base" placeholder="For example: Vitamin D guessing game" autoFocus />
      </label>
      <div className="flex items-center gap-3">
        <button type="submit" disabled={busy} className="btn-primary px-5 py-2.5">{busy ? "Creating…" : "Create video"}</button>
        <p className="text-xs text-zinc-500">Vertical 1080×1920, about 45 seconds. Next you choose who is in it.</p>
      </div>
      {err ? <p className="text-sm text-red-400">{err}</p> : null}
    </form>
  );
}
