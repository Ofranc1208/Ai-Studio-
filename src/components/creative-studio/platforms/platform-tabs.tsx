"use client";

import { useRef, type KeyboardEvent } from "react";
import { tabKeyIndex } from "../stages";
import { PLATFORMS, type PlatformSlug } from "./platform-list";

/** One horizontal, scrollable row of platform tabs. Selecting a tab only changes the visible workspace. */
export function PlatformTabs({ active, onSelect }: { active: PlatformSlug; onSelect: (slug: PlatformSlug) => void }) {
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const activeIndex = PLATFORMS.findIndex((p) => p.slug === active);

  function select(index: number, focus: boolean) {
    onSelect(PLATFORMS[index]!.slug);
    const el = refs.current[index];
    if (focus) el?.focus();
    el?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }

  function onKey(e: KeyboardEvent<HTMLDivElement>) {
    const next = tabKeyIndex(e.key, activeIndex, PLATFORMS.length);
    if (next === null) return;
    e.preventDefault();
    select(next, true);
  }

  return (
    <div
      role="tablist"
      aria-label="Platforms"
      onKeyDown={onKey}
      className="-mx-1 flex snap-x snap-proximity gap-1 overflow-x-auto border-b border-ink-700/80 px-1 [scrollbar-width:none]"
    >
      {PLATFORMS.map((p, i) => {
        const selected = p.slug === active;
        return (
          <button
            key={p.slug}
            ref={(el) => { refs.current[i] = el; }}
            type="button"
            role="tab"
            id={`platform-tab-${p.slug}`}
            aria-selected={selected}
            tabIndex={selected ? 0 : -1}
            onClick={() => select(i, false)}
            className={`relative flex-none snap-start whitespace-nowrap rounded-t-lg px-3.5 py-2.5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brass-500/60 ${
              selected
                ? "text-brass-300 after:absolute after:inset-x-2 after:bottom-0 after:border-b-2 after:border-brass-400"
                : "text-zinc-400 hover:bg-ink-800/70 hover:text-zinc-100"
            }`}
          >
            {p.label}
          </button>
        );
      })}
    </div>
  );
}
