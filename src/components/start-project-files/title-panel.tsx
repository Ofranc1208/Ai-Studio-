"use client";

/** Full title text for the active tab. */
export function TitlePanel({
  viewIndex,
  title,
  pick,
  onSelect,
}: {
  viewIndex: number;
  title: string;
  pick: number | null;
  onSelect: () => void;
}) {
  const id = String(viewIndex + 1).padStart(2, "0");
  const selected = pick === viewIndex;
  return (
    <div
      role="tabpanel"
      id={`title-panel-${id}`}
      aria-labelledby={`title-tab-${id}`}
      className="panel space-y-3 p-4"
    >
      <p className="text-sm leading-relaxed text-zinc-100">{title}</p>
      <p className="text-xs text-zinc-500">
        Viewing title {id}. Sol&apos;s recommendation and your selection are separate until you confirm.
      </p>
      <SelectTitleAction selected={selected} onSelect={onSelect} id={id} />
    </div>
  );
}

function SelectTitleAction({ selected, onSelect, id }: { selected: boolean; onSelect: () => void; id: string }) {
  if (selected) {
    return <p className="text-xs text-emerald-300">Selected {id} for confirmation.</p>;
  }
  return (
    <button type="button" onClick={onSelect} className="btn-secondary h-9 px-3 text-sm">
      Select title {id}
    </button>
  );
}