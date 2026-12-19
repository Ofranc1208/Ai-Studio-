"use client";

import { Chip } from "@/components/ui";
import { BriefReference } from "../../../shared/brief-reference";
import type { PlatformContext } from "../../../shared/types";
import type { StoryStatus } from "./status";
import { diagnosticReport, money } from "./transform";
import type { ListDraft, ShortsSnapshot, TextField } from "./types";
import { STATE_LABEL } from "./types";

function Field({ label, value, onChange, rows = 3 }: { label: string; value: string; onChange: (value: string) => void; rows?: number }) {
  return (
    <label className="block space-y-1">
      <span className="eyebrow">{label}</span>
      <textarea value={value} rows={rows} onChange={(event) => onChange(event.target.value)} className="field min-h-0 w-full text-sm" />
    </label>
  );
}

/** The expanded Head of Story form. Status and requests come from the session. */
export function StoryResults({
  context,
  snap,
  status,
  onGenerate,
  onCopy,
  onSave,
  onReview,
  onField,
  onDuration,
  onHeadline,
  onUseTitle,
  onList,
}: {
  context: PlatformContext;
  snap: ShortsSnapshot;
  status: StoryStatus;
  onGenerate: () => void;
  onCopy: () => void;
  onSave: () => void;
  onReview: (decision: "approve" | "reject") => void;
  onField: (key: TextField, value: string) => void;
  onDuration: (value: string) => void;
  onHeadline: (index: number, value: string) => void;
  onUseTitle: (option: string) => void;
  onList: (key: keyof ListDraft, value: string) => void;
}) {
  const brief = snap.workspace?.brief ?? null;
  const failure = snap.workspace?.failure ?? null;
  const draft = snap.draft;
  const lists = snap.lists;
  return (
    <div className="space-y-4">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-lg font-semibold tracking-tight text-zinc-50">Head of Story — Results</h3>
          <p className="mt-0.5 text-sm text-zinc-400">
            {snap.workspace?.estimate
              ? `Estimated maximum for this brief: ${money(snap.workspace.estimate.usd)}. Generation stops if it would pass ${money(snap.workspace.estimate.ceilingUsd)}.`
              : "The estimate appears after the Master Brief is approved."}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Chip tone={status.tone}>{status.stateLabel}</Chip>
          <button type="button" className="btn-secondary h-10 px-4 text-sm" disabled={status.copyDisabled} onClick={onCopy}>{snap.copied ? "Copied" : "Copy all"}</button>
          {status.retryVisible ? <button type="button" className="btn-primary h-10 px-4 text-sm" disabled={status.generateDisabled} onClick={onGenerate}>Retry</button> : null}
          {status.regenerateVisible ? <button type="button" className="btn-secondary h-10 px-4 text-sm" disabled={status.generateDisabled} onClick={onGenerate}>{status.generateLabel}</button> : null}
        </div>
      </header>

      {status.stale && brief?.blockReason ? <p className="text-sm text-amber-200">{brief.blockReason} The text is kept, and it is not approved for use.</p> : null}
      {status.failed && failure ? <p className="text-sm text-red-300" role="alert">{snap.error || `${failure.summary} Nothing was saved.`}</p> : null}
      {!status.failed && snap.error ? <p className="text-sm text-red-300" role="alert">{snap.error}</p> : null}
      {status.failed && failure ? (
        <details className="rounded-xl border border-ink-700 px-4 py-3">
          <summary className="cursor-pointer text-sm font-medium text-zinc-200">Generation diagnostic</summary>
          <ul className="mt-3 space-y-1 text-sm text-zinc-200">
            {failure.issues.map((issue) => <li key={issue}>{issue}</li>)}
          </ul>
          <button type="button" className="btn-secondary mt-3 h-9 px-3 text-xs" onClick={() => void navigator.clipboard.writeText(diagnosticReport(failure))}>Copy diagnostic</button>
          {failure.reply ? <pre className="mt-3 max-h-64 overflow-auto whitespace-pre-wrap text-xs text-zinc-400">{failure.reply}</pre> : null}
        </details>
      ) : null}

      <section className="panel space-y-3 p-4">
        <h4 className="text-sm font-semibold text-zinc-50">01 — YouTube Shorts titles</h4>
        {brief ? (
          <div className="grid gap-4 md:grid-cols-2">
            {draft.headlineOptions.map((option, index) => (
              <div key={index} className="space-y-1">
                <Field label={`Title ${index + 1}${option === draft.recommendedHeadline ? " · recommended" : ""}`} value={option} onChange={(value) => onHeadline(index, value)} rows={2} />
                <button type="button" className="text-xs text-brass-300" onClick={() => onUseTitle(option)}>Use this title</button>
              </div>
            ))}
            <Field label="Why this title" value={draft.headlineReason} onChange={(headlineReason) => onField("headlineReason", headlineReason)} rows={2} />
            <Field label="Selected YouTube title" value={draft.selectedHeadline} onChange={(selectedHeadline) => onField("selectedHeadline", selectedHeadline)} rows={2} />
          </div>
        ) : (
          <p className="text-sm text-zinc-400">Three generated title options and the recommendation appear here.</p>
        )}
      </section>

      <section className="panel space-y-4 p-4">
        <h4 className="text-sm font-semibold text-zinc-50">02 — Creative strategy</h4>
        {brief ? (
          <>
            <div className="grid gap-4 md:grid-cols-2">
              <div className="md:col-span-2">
                <Field label="Strategy" value={draft.strategy} onChange={(strategy) => onField("strategy", strategy)} rows={5} />
              </div>
              <Field label="Opening" value={draft.opening} onChange={(opening) => onField("opening", opening)} />
              <Field label="Payoff" value={draft.payoff} onChange={(payoff) => onField("payoff", payoff)} />
              <div className="md:col-span-2">
                <Field label="Progression" value={draft.progression} onChange={(progression) => onField("progression", progression)} rows={4} />
              </div>
              <label className="block space-y-1">
                <span className="eyebrow">Planned duration</span>
                <input
                  type="number"
                  min={1}
                  max={50}
                  value={draft.targetDurationSeconds}
                  onChange={(event) => onDuration(event.target.value)}
                  className="field h-10 w-full text-sm"
                />
                <span className="text-xs text-zinc-500">{draft.targetDurationSeconds} seconds</span>
              </label>
              <Field label="Material to exclude" value={lists.exclude} onChange={(exclude) => onList("exclude", exclude)} />
              <div className="md:col-span-2">
                <Field label="Claim plan" value={lists.claimPlan} onChange={(claimPlan) => onList("claimPlan", claimPlan)} rows={4} />
                <p className="text-xs text-zinc-500">One claim per line: id: how the brief uses it.</p>
              </div>
            </div>
          </>
        ) : (
          <p className="text-sm text-zinc-400">The generated Content Brief appears here.</p>
        )}
      </section>

      <section className="panel space-y-3 p-4" aria-label="Spoken narrative">
        <h4 className="text-sm font-semibold text-zinc-50">Spoken narrative</h4>
        <p className="text-xs text-zinc-500">These are the spoken lines. They are separate from the creative strategy above.</p>
        {snap.spoken && snap.spoken.lines.length > 0 ? (
          <div className="space-y-2">
            {snap.spoken.mock ? <p className="text-sm text-amber-100">Mock draft. These lines are not a production script.</p> : null}
            {snap.spoken.lines.map((line) => <p key={line.id} className="whitespace-pre-wrap text-sm text-zinc-100">{line.narration}</p>)}
            <p className="text-xs text-zinc-500">{snap.spoken.approval.status === "approved" ? "Spoken narrative approved." : "Spoken narrative awaiting approval. The creative strategy stays as approved."}</p>
          </div>
        ) : (
          <p className="text-sm text-zinc-400">{brief?.status === "approved" ? "Spoken narrative not generated." : "Available after the content brief is approved."}</p>
        )}
      </section>

      <details className="rounded-xl border border-ink-700 px-4 py-3">
        <summary className="cursor-pointer text-sm font-medium text-zinc-200">View Foundation and input diagnostics</summary>
        <p className="mt-3 text-sm text-zinc-400">{snap.workspace?.foundation?.note ?? "Reading the Master Brief handoff…"}</p>
        <ul className="mt-3 space-y-3">
          {(snap.workspace?.foundation?.items ?? []).map((item) => (
            <li key={item.label} className="border-t border-ink-800 pt-2">
              <p className="text-xs uppercase tracking-wide text-zinc-500">{item.label} · {STATE_LABEL[item.state]}</p>
              <p className="mt-1 whitespace-pre-wrap text-sm text-zinc-200">{item.text}</p>
            </li>
          ))}
        </ul>
      </details>

      {brief ? (
        <div className="flex flex-wrap gap-2">
          <button type="button" className="btn-secondary h-10 px-4 text-sm" disabled={status.saveDisabled} onClick={onSave}>Save edits</button>
          <button type="button" className="btn-primary h-10 px-4 text-sm" disabled={status.approveDisabled} onClick={() => onReview("approve")}>Approve Content Brief</button>
          <button type="button" className="btn-secondary h-10 px-4 text-sm" disabled={status.rejectDisabled} onClick={() => onReview("reject")}>Reject</button>
        </div>
      ) : null}

      {snap.workspace?.previous ? (
        <section className="rounded-xl border border-ink-700/80 px-4 py-3 text-sm text-zinc-400">
          <p className="font-medium text-zinc-200">Previous version kept</p>
          <p className="mt-1">{snap.workspace.previous.creative.strategy}</p>
        </section>
      ) : null}

      <BriefReference context={context} />
    </div>
  );
}
