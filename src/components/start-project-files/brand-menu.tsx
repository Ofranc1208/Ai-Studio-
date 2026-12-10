"use client";

import { useEffect, useRef, useState } from "react";
import type { Brand } from "@/lib/brands/brands";

/** Company menu and the new-company field. Open state stays here. It does not fetch. */
export function BrandMenu({
  brands,
  brandId,
  brandName,
  onPick,
  onAdd,
}: {
  brands: Brand[];
  brandId: string;
  brandName: string;
  onPick: (id: string) => void;
  onAdd: (name: string) => Promise<boolean>;
}) {
  const [open, setOpen] = useState(false);
  const [adding, setAdding] = useState("");
  const pop = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const close = (e: MouseEvent) => { if (pop.current && !pop.current.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("click", close);
    return () => document.removeEventListener("click", close);
  }, []);

  async function submit() {
    if (!adding.trim()) return;
    const ok = await onAdd(adding);
    if (ok) setAdding("");
  }

  return (
    <div ref={pop} className="relative">
      <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} className="inline-flex h-9 items-center rounded-lg px-2.5 text-sm text-zinc-300 hover:bg-ink-800">
        {brandName} <span className="ml-1 text-zinc-500">▾</span>
      </button>
      {open ? (
        <div className="absolute right-0 bottom-11 z-10 w-60 rounded-xl border border-ink-600 bg-ink-900 p-1.5 shadow-2xl">
          {brands.map((b) => (
            <button key={b.id} type="button" onClick={() => { setOpen(false); onPick(b.id); }} className={`block w-full rounded-lg px-3 py-1.5 text-left text-sm hover:bg-ink-800 ${b.id === brandId ? "text-brass-300" : "text-zinc-200"}`}>{b.name}{b.id === brandId ? " ✓" : ""}</button>
          ))}
          <div className="mt-1 flex gap-1 border-t border-ink-700 p-1.5 pt-2">
            <input value={adding} onChange={(e) => setAdding(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); void submit(); } }} className="field !py-1 text-xs" placeholder="＋ New brand name" />
            <button type="button" onClick={() => void submit()} className="btn-secondary px-2 text-xs">Add</button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
