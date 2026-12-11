"use client";

import { useRef, type KeyboardEvent } from "react";
import { STAGES, tabKeyIndex, type StageId, type StageState } from "./stages";

/**
 * Four equal block tabs for the Creative Studio stages.
 * Navigation only: switching stages never fetches, saves, or calls a model.
 */
export function StageTabs({ active, states, onSelect }: { active: StageId; states: StageState[]; onSelect: (id: StageId) => void }) {
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const activeIndex = STAGES.findIndex((s) => s.id === active);

  function onKey(e: KeyboardEvent<HTMLDivElement>) {
    const next = tabKeyIndex(e.key, activeIndex, STAGES.length);
    if (next === null) return;
    e.preventDefault();
    onSelect(STAGES[next]!.id);
    refs.current[next]?.focus();
  }

  return (
    <div role="tablist" aria-label="Creative Studio stages" onKeyDown={onKey} className="grid grid-cols-4 gap-1.5 sm:gap-3">
      {STAGES.map((s, i) => {
        const state = states[i]!;
        const selected = s.id === active;
        return (
          <button
            key={s.id}
            ref={(el) => { refs.current[i] = el; }}
            type="button"
            role="tab"
            id={`stage-tab-${s.id}`}
            aria-selected={selected}
            tabIndex={selected ? 0 : -1}
            onClick={() => onSelect(s.id)}
            className={`relative flex min-w-0 flex-col items-center justify-center gap-0.5 rounded-xl border px-1.5 py-2.5 text-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brass-500/60 sm:py-3 ${
              selected
                ? "border-brass-500/60 bg-brass-500/15 text-brass-300 after:absolute after:inset-x-4 after:bottom-0 after:border-b-2 after:border-brass-400"
                : "border-ink-700 bg-ink-800/70 text-zinc-100 hover:border-brass-500/40 hover:text-brass-300"
            }`}
          >
            <span className="truncate text-xs font-semibold tracking-tight sm:text-sm">
              {state.done ? <span aria-hidden="true" className="mr-1 text-emerald-300">✓</span> : null}
              {s.label}
            </span>
            <span className={`hidden text-[11px] sm:block ${selected ? "text-brass-300/80" : state.open ? "text-zinc-500" : "text-zinc-600"}`}>
              {state.note}
            </span>
            {state.done ? <span className="sr-only"> (done)</span> : !state.open ? <span className="sr-only"> (locked)</span> : null}
          </button>
        );
      })}
    </div>
  );
}
