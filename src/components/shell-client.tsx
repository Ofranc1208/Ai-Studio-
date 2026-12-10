"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { OpenComfyLink } from "@/components/open-comfy-link";

const LIBRARIES = [
  { href: "/actors", label: "Actors", hint: "Your presenters: faces, voices, samples" },
  { href: "/voices", label: "Voices", hint: "Voice profiles and their takes" },
  { href: "/scenes", label: "Scenes", hint: "Places to set a video in, and scene stills" },
  { href: "/wardrobe", label: "Wardrobe", hint: "Outfits any actor can wear" },
  { href: "/ugc", label: "Talking clips", hint: "Lip-synced clips of your actors" },
  { href: "/assets", label: "Asset library", hint: "Where everything is saved (D:)" },
];

export function NavLinks() {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const close = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("click", close);
    return () => document.removeEventListener("click", close);
  }, []);
  const inStudio = path === "/";
  const inProductions = path.startsWith("/projects");
  const inBusiness = path.startsWith("/business-profiles");
  const inLib = LIBRARIES.some((l) => path.startsWith(l.href));
  const tab = (active: boolean) => `rounded-lg px-3 py-1.5 text-sm transition ${active ? "bg-ink-800 text-zinc-50" : "text-zinc-400 hover:bg-ink-800/60 hover:text-zinc-100"}`;
  return (
    <nav className="flex items-center gap-1">
      <Link href="/" className={tab(inStudio)} aria-current={inStudio ? "page" : undefined}>Creative Studio</Link>
      <Link href="/projects" className={tab(inProductions)} aria-current={inProductions ? "page" : undefined}>Productions</Link>
      <Link href="/business-profiles" className={tab(inBusiness)} aria-current={inBusiness ? "page" : undefined}>Business Profiles</Link>
      <div ref={ref} className="relative">
        <button type="button" onClick={() => setOpen((o) => !o)} className={tab(inLib)} aria-expanded={open}>
          Libraries <span className="text-zinc-500">▾</span>
        </button>
        {open ? (
          <div className="absolute left-0 top-10 w-64 rounded-xl border border-ink-600 bg-ink-900 p-1.5 shadow-2xl">
            {LIBRARIES.map((l) => (
              <Link key={l.href} href={l.href} onClick={() => setOpen(false)} className="block rounded-lg px-3 py-2 hover:bg-ink-800">
                <span className="block text-sm text-zinc-100">{l.label}</span>
                <span className="block text-xs text-zinc-500">{l.hint}</span>
              </Link>
            ))}
          </div>
        ) : null}
      </div>
      <Link href="/health" className={tab(path.startsWith("/health") || path.startsWith("/system"))}>System</Link>
      <OpenComfyLink className={tab(false)}>ComfyUI ↗</OpenComfyLink>
    </nav>
  );
}

type Health = { comfy?: { reachable: boolean; gpu: string | null; vramFreeBytes: number | null; vramTotalBytes?: number | null } };

/** ComfyUI connection and free VRAM, refreshed every 30 s. */
export function SystemPill() {
  const [h, setH] = useState<Health | null>(null);
  useEffect(() => {
    let stop = false;
    const tick = () => fetch("/api/health", { cache: "no-store" }).then((r) => r.json()).then((j: Health) => { if (!stop) setH(j); }).catch(() => { if (!stop) setH({}); });
    tick();
    const t = setInterval(tick, 30_000);
    return () => { stop = true; clearInterval(t); };
  }, []);
  const ok = h?.comfy?.reachable;
  const gb = (b: number | null | undefined) => (b ? `${(b / 1024 ** 3).toFixed(1)} GB` : "—");
  return (
    <Link href="/health" className="flex items-center gap-2 rounded-full border border-ink-700 bg-ink-900 px-3 py-1 text-xs text-zinc-300 hover:border-brass-500">
      <span className={`h-2 w-2 rounded-full ${h === null ? "bg-zinc-600" : ok ? "bg-emerald-400 shadow-[0_0_8px_#34d399]" : "bg-red-400"}`} />
      {h === null ? "Checking engine…" : ok ? <>ComfyUI online <span className="text-zinc-500">· {gb(h.comfy?.vramFreeBytes)} free</span></> : "ComfyUI offline"}
    </Link>
  );
}
