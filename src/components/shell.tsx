import Link from "next/link";
import { NavLinks, SystemPill } from "@/components/shell-client";

/**
 * Studio chrome: one top bar. Projects are the main path; libraries and
 * system health sit in a menu. Legacy pages (Productions, Lab) keep their
 * routes and data but are no longer in the navigation.
 */
export function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-30 border-b border-ink-700/80 bg-ink-950/85 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-[1400px] items-center gap-6 px-6">
          <Link href="/" className="flex items-center gap-2.5 text-zinc-50 hover:text-zinc-50">
            <span className="grid h-8 w-8 place-items-center rounded-lg bg-gradient-to-br from-brass-400 to-brass-600 text-[13px] font-black text-ink-950">AP</span>
            <span className="leading-tight">
              <span className="block text-sm font-semibold">AI Production Studio</span>
              <span className="block text-[10px] uppercase tracking-[0.18em] text-zinc-500">Local · RTX · ComfyUI</span>
            </span>
          </Link>
          <NavLinks />
          <div className="ml-auto"><SystemPill /></div>
        </div>
      </header>
      <main className="mx-auto max-w-[1400px] px-6 py-8">{children}</main>
    </div>
  );
}
