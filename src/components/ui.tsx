/** Small presentational building blocks for the studio UI (server-safe, no hooks). */
import type { ReactNode } from "react";

export type Tone = "ok" | "warn" | "bad" | "info" | "muted" | "brass";

const TONES: Record<Tone, string> = {
  ok: "border-emerald-500/40 bg-emerald-500/10 text-emerald-300",
  warn: "border-amber-500/40 bg-amber-500/10 text-amber-300",
  bad: "border-red-500/40 bg-red-500/10 text-red-300",
  info: "border-sky-500/40 bg-sky-500/10 text-sky-300",
  muted: "border-ink-600 bg-ink-800 text-zinc-400",
  brass: "border-brass-500/50 bg-brass-500/10 text-brass-300",
};

export function Chip({ tone = "muted", children, title }: { tone?: Tone; children: ReactNode; title?: string }) {
  return (
    <span title={title} className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full border px-2 py-0.5 text-[11px] font-medium leading-4 ${TONES[tone]}`}>
      {children}
    </span>
  );
}

export function Dot({ tone = "muted" }: { tone?: Tone }) {
  const c = { ok: "bg-emerald-400", warn: "bg-amber-400", bad: "bg-red-400", info: "bg-sky-400", muted: "bg-zinc-600", brass: "bg-brass-400" }[tone];
  return <span className={`inline-block h-2 w-2 shrink-0 rounded-full ${c}`} />;
}

export function Panel({ title, subtitle, actions, children, className = "" }: { title?: ReactNode; subtitle?: ReactNode; actions?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={`panel p-5 ${className}`}>
      {title || actions ? (
        <header className="mb-4 flex flex-wrap items-start justify-between gap-3">
          <div>
            {title ? <h3 className="text-base font-semibold text-zinc-50">{title}</h3> : null}
            {subtitle ? <p className="mt-0.5 text-xs text-zinc-500">{subtitle}</p> : null}
          </div>
          {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
        </header>
      ) : null}
      {children}
    </section>
  );
}

export function Stat({ label, value, hint, tone }: { label: string; value: ReactNode; hint?: ReactNode; tone?: Tone }) {
  const color = tone === "ok" ? "text-emerald-300" : tone === "warn" ? "text-amber-300" : tone === "bad" ? "text-red-300" : "text-zinc-50";
  return (
    <div className="panel px-4 py-3">
      <p className="eyebrow">{label}</p>
      <p className={`mt-1 text-2xl font-semibold tabular-nums ${color}`}>{value}</p>
      {hint ? <p className="mt-0.5 text-xs text-zinc-500">{hint}</p> : null}
    </div>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <div className="rounded-xl border border-dashed border-ink-600 px-4 py-8 text-center text-sm text-zinc-500">{children}</div>;
}

/** Status chips for one shot (image, audio, clip). */
export function imageChip(state: "missing" | "draft" | "approved") {
  return state === "approved" ? <Chip tone="ok">✓ Image approved</Chip> : state === "draft" ? <Chip tone="warn">Image to review</Chip> : <Chip tone="muted">No image</Chip>;
}
export function audioChip(state: "n/a" | "missing" | "draft" | "approved") {
  if (state === "n/a") return null;
  return state === "approved" ? <Chip tone="ok">✓ Voice</Chip> : state === "draft" ? <Chip tone="warn">Voice to review</Chip> : <Chip tone="bad">No voice</Chip>;
}
export function clipChip(state: "n/a" | "missing" | "experimental" | "draft" | "approved") {
  if (state === "n/a") return null;
  return state === "approved" ? <Chip tone="ok">✓ Clip</Chip> : state === "experimental" ? <Chip tone="info">Experimental clip</Chip> : state === "draft" ? <Chip tone="warn">Clip to review</Chip> : <Chip tone="muted">No clip</Chip>;
}

export const TECHNIQUE_LABEL: Record<string, string> = { talking: "Talking", "broll-i2v": "B-roll motion", "still-motion": "Still + move", graphic: "Graphic" };
export const TECHNIQUE_COLOR: Record<string, string> = { talking: "bg-brass-500", "broll-i2v": "bg-sky-500", "still-motion": "bg-emerald-600", graphic: "bg-fuchsia-500" };

export function fmtET(iso: string): string {
  return `${new Date(iso).toLocaleString("en-US", { timeZone: "America/New_York", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })} ET`;
}

/** Plain-language lead-in at the top of each step: where you are, what to do, what comes next. */
export function StepIntro({ step, title, children, next }: { step: string; title: string; children: ReactNode; next?: ReactNode }) {
  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
      <div className="max-w-3xl">
        <p className="eyebrow">{step}</p>
        <h2 className="mt-1 text-2xl font-semibold tracking-tight text-zinc-50">{title}</h2>
        <p className="mt-1 text-sm leading-6 text-zinc-400">{children}</p>
      </div>
      {next ? <div>{next}</div> : null}
    </div>
  );
}
