"use client";

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";

/**
 * Library picker modelled on HeyGen's avatar and background pickers: tabs, a search box and filter
 * dropdowns above a dense grid of 9:16 tiles (name on the picture, sample plays on hover), and a
 * sticky detail panel for the focused item on the right.
 */
export type PickerItem = {
  id: string;
  name: string;
  thumb: string | null;
  /** Short muted video shown while the pointer is over the tile. */
  preview?: string | null;
  /** Further pictures of the same item (other angles): the tile flips through them while the pointer is over it. */
  altThumbs?: string[];
  /** One short line under the name (e.g. "late 20s · warm, steady"). */
  meta?: string;
  /** Facet values used by the dropdown filters (key → value; several values with " | "). */
  facets: Record<string, string>;
  /** Free text the search box matches. */
  search: string;
};

export type PickerTab = { id: string; label: string; test: (id: string) => boolean };

const ALL = "";

export function MediaPicker({
  items,
  tabs,
  facets,
  selected = [],
  badgeFor,
  renderDetail,
  initialFocus,
  searchPlaceholder = "Search",
  emptyText = "Nothing matches these filters.",
}: {
  items: PickerItem[];
  tabs?: PickerTab[];
  facets: { key: string; label: string; order?: string[] }[];
  selected?: string[];
  badgeFor?: (id: string) => string | undefined;
  renderDetail: (item: PickerItem) => ReactNode;
  initialFocus?: string;
  searchPlaceholder?: string;
  emptyText?: string;
}) {
  const [tab, setTab] = useState(tabs?.[0]?.id ?? ALL);
  const [q, setQ] = useState("");
  const [filters, setFilters] = useState<Record<string, string>>({});
  const [focus, setFocus] = useState<string | undefined>(initialFocus ?? selected[0] ?? items[0]?.id);

  const options = useMemo(
    () =>
      Object.fromEntries(
        facets.map((f) => {
          const vals = [...new Set(items.flatMap((i) => (i.facets[f.key] ?? "").split(" | ").filter(Boolean)))];
          const rank = (v: string) => (f.order?.indexOf(v) ?? -1) >= 0 ? f.order!.indexOf(v) : 999;
          return [f.key, vals.sort((a, b) => rank(a) - rank(b) || a.localeCompare(b))];
        }),
      ) as Record<string, string[]>,
    [items, facets],
  );
  const activeTab = tabs?.find((t) => t.id === tab);
  const needle = q.trim().toLowerCase();
  const shown = items.filter(
    (i) =>
      (!activeTab || activeTab.test(i.id)) &&
      (!needle || `${i.name} ${i.search}`.toLowerCase().includes(needle)) &&
      Object.entries(filters).every(([k, v]) => !v || (i.facets[k] ?? "").split(" | ").includes(v)),
  );
  const focused = items.find((i) => i.id === focus) ?? shown[0];
  const filtered = Boolean(needle) || Object.values(filters).some(Boolean);

  return (
    <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
      <div className="min-w-0 space-y-3">
        {tabs?.length ? (
          <div className="flex flex-wrap gap-1 border-b border-ink-700" role="tablist">
            {tabs.map((t) => (
              <button key={t.id} type="button" role="tab" aria-selected={tab === t.id} onClick={() => setTab(t.id)} className={`-mb-px border-b-2 px-3 py-2 text-sm ${tab === t.id ? "border-brass-400 text-zinc-50" : "border-transparent text-zinc-400 hover:text-zinc-200"}`}>
                {t.label} <span className="text-xs text-zinc-500">{items.filter((i) => t.test(i.id)).length}</span>
              </button>
            ))}
          </div>
        ) : null}
        <div className="flex flex-wrap items-center gap-2">
          <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={searchPlaceholder} aria-label={searchPlaceholder} className="field h-9 w-56" />
          {facets.map((f) =>
            options[f.key]?.length ? (
              <select key={f.key} aria-label={f.label} value={filters[f.key] ?? ALL} onChange={(e) => setFilters((x) => ({ ...x, [f.key]: e.target.value }))} className={`field h-9 w-auto pr-8 ${filters[f.key] ? "border-brass-400 text-brass-200" : ""}`}>
                <option value={ALL}>{f.label}: all</option>
                {options[f.key]!.map((v) => <option key={v} value={v}>{v}</option>)}
              </select>
            ) : null,
          )}
          {filtered ? <button type="button" onClick={() => { setQ(""); setFilters({}); }} className="btn-ghost px-2 py-1 text-xs">Clear filters</button> : null}
          <span className="ml-auto text-xs text-zinc-500">{shown.length} shown</span>
        </div>
        {shown.length ? (
          <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-4 md:grid-cols-5 xl:grid-cols-6 2xl:grid-cols-8">
            {shown.map((i) => <Tile key={i.id} item={i} focused={focused?.id === i.id} selected={selected.includes(i.id)} badge={badgeFor?.(i.id)} onFocus={() => setFocus(i.id)} />)}
          </div>
        ) : <p className="rounded-xl border border-dashed border-ink-700 p-6 text-center text-sm text-zinc-500">{emptyText}</p>}
      </div>
      <aside className="panel space-y-3 p-4 lg:sticky lg:top-4 lg:max-h-[calc(100vh-2rem)] lg:overflow-y-auto">{focused ? renderDetail(focused) : <p className="text-sm text-zinc-500">Pick something on the left to see it here.</p>}</aside>
    </div>
  );
}

function Tile({ item, focused, selected, badge, onFocus }: { item: PickerItem; focused: boolean; selected: boolean; badge?: string; onFocus: () => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const [playing, setPlaying] = useState(false);
  const [armed, setArmed] = useState(false);
  const [alt, setAlt] = useState(0);
  const flipping = !item.preview && Boolean(item.altThumbs?.length);
  const play = () => {
    if (flipping) { setPlaying(true); return; }
    if (!item.preview) return;
    setArmed(true);
    setPlaying(true);
  };
  const stop = () => { setPlaying(false); setAlt(0); video.current?.pause(); };
  useEffect(() => {
    if (!flipping || !playing) return;
    const n = (item.altThumbs?.length ?? 0) + 1;
    const t = setInterval(() => setAlt((a) => (a + 1) % n), 800);
    return () => clearInterval(t);
  }, [flipping, playing, item.altThumbs]);
  useEffect(() => {
    const el = video.current;
    if (!playing || !el || !item.preview) return;
    el.currentTime = 0;
    void el.play().catch(() => setPlaying(false));
  }, [playing, armed, item.preview]);
  return (
    <button
      type="button"
      onClick={onFocus}
      onMouseEnter={play}
      onMouseLeave={stop}
      aria-pressed={focused}
      title={item.name}
      className={`group relative aspect-[9/16] overflow-hidden rounded-xl border bg-ink-800 text-left transition ${focused ? "border-brass-400 ring-2 ring-brass-400/50" : selected ? "border-brass-500/70" : "border-ink-700 hover:border-zinc-500"}`}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {item.thumb ? <img src={alt > 0 && item.altThumbs?.[alt - 1] ? item.altThumbs[alt - 1] : item.thumb} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover" /> : <span className="absolute inset-0 grid place-items-center text-[11px] text-zinc-600">no picture yet</span>}
      {item.preview && armed ? <video ref={video} src={item.preview} muted loop playsInline preload="none" onLoadedData={() => { if (playing) void video.current?.play().catch(() => undefined); }} className={`absolute inset-0 h-full w-full object-cover transition-opacity ${playing ? "opacity-100" : "opacity-0"}`} /> : null}
      {item.preview && !playing ? <span className="absolute right-1.5 top-1.5 rounded-full bg-black/60 px-1.5 py-0.5 text-[9px] text-zinc-200">▶</span> : null}
      {badge ? <span className="absolute left-1.5 top-1.5 rounded-md bg-brass-500 px-1.5 py-0.5 text-[10px] font-bold text-ink-950">{badge}</span> : null}
      {selected && !badge ? <span className="absolute left-1.5 top-1.5 grid h-5 w-5 place-items-center rounded-full bg-brass-500 text-[11px] font-bold text-ink-950">✓</span> : null}
      <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 via-black/45 to-transparent px-2 pb-1.5 pt-6">
        <span className="block truncate text-xs font-semibold text-white">{item.name}</span>
        {item.meta ? <span className="block truncate text-[10px] text-zinc-300">{item.meta}</span> : null}
      </span>
    </button>
  );
}
