"use client";

import { useRef, type KeyboardEvent } from "react";
import { tabKeyIndex } from "../stages";
import { PLATFORMS, type PlatformSlug } from "./platform-list";

/** One platform at a time. The other platforms stay in the list and stay reserved. */
export function PlatformMenu({ active, onSelect }: { active: PlatformSlug; onSelect: (slug: PlatformSlug) => void }) {
  const ref = useRef<HTMLSelectElement>(null);

  function onKey(event: KeyboardEvent<HTMLSelectElement>) {
    const index = PLATFORMS.findIndex((platform) => platform.slug === active);
    const next = tabKeyIndex(event.key, index, PLATFORMS.length);
    if (next === null) return;
    event.preventDefault();
    onSelect(PLATFORMS[next]!.slug);
  }

  return (
    <label className="flex items-center gap-2 text-sm text-zinc-300">
      <span className="eyebrow">Platform</span>
      <select
        ref={ref}
        aria-label="Platform"
        className="field h-9 max-w-xs text-sm"
        value={active}
        onKeyDown={onKey}
        onChange={(event) => onSelect(event.target.value as PlatformSlug)}
      >
        {PLATFORMS.map((platform) => (
          <option key={platform.slug} value={platform.slug}>{platform.label}</option>
        ))}
      </select>
    </label>
  );
}
