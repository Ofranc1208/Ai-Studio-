/** Presentation helper: map Sol 0–5 marks to a width percentage. */
export function scorePercent(score: number): number {
  const n = Math.max(0, Math.min(5, score));
  return Math.round((n / 5) * 100);
}

export const CRITERION_LABELS: Record<string, string> = {
  curiosity: "Curiosity",
  audience: "Audience",
  engagement: "Engagement",
  novelty: "Novelty",
  value: "Value",
  brand: "Brand alignment",
};

export function ScoreBar({ label, score, note }: { label: string; score: number; note?: string }) {
  const pct = scorePercent(score);
  return (
    <div className="space-y-0.5">
      <div className="flex items-baseline justify-between gap-2 text-xs">
        <span className="text-zinc-300">{label}</span>
        <span className="tabular-nums text-zinc-400">{score}/5</span>
      </div>
      <div className="h-1.5 overflow-hidden rounded-full bg-ink-800" role="meter" aria-valuenow={score} aria-valuemin={0} aria-valuemax={5} aria-label={`${label}: ${score} out of 5`}>
        <div className="h-full rounded-full bg-brass-500/80 transition-[width]" style={{ width: `${pct}%` }} />
      </div>
      {note?.trim() ? <p className="text-[11px] leading-snug text-zinc-500">{note}</p> : null}
    </div>
  );
}