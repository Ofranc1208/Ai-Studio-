"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

/** Add a new brand by name, then open its profile. */
export function AddBrand() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [err, setErr] = useState("");
  async function add() {
    setErr("");
    const r = await fetch("/api/brands", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name }) });
    const j = (await r.json().catch(() => ({}))) as { brand?: { id: string }; error?: string };
    if (!r.ok || !j.brand) { setErr(j.error ?? "Could not add."); return; }
    setName("");
    router.push(`/business-profiles?id=${j.brand.id}`);
    router.refresh();
  }
  return (
    <div className="space-y-1 pt-2">
      <div className="flex gap-1">
        <input value={name} onChange={(e) => setName(e.target.value)} placeholder="New brand name" className="field h-8 text-xs" />
        <button type="button" onClick={add} disabled={name.trim().length < 2} className="btn-secondary px-2 text-xs">Add</button>
      </div>
      {err ? <p className="text-xs text-red-300">{err}</p> : null}
    </div>
  );
}
