"use client";

import { useEffect, useState } from "react";
import { Chip } from "@/components/ui";
import type { ShortsCreative } from "@/lib/platforms/youtube-shorts/head-of-story/contract";
import { BriefReference } from "../../shared/brief-reference";
import type { PlatformWorkspaceProps } from "../../shared/types";
import { SHORT_STEPS, ShortsProduction, type ShortStep } from "./production-board";

type BriefRecord = {
  revision: string;
  status: "pending_review" | "approved" | "rejected" | "stale";
  publicationBlocked: boolean;
  blockReason: string;
  creative: ShortsCreative;
  facts: {
    allowed: Array<{ id: string; text: string; support: string; attribution: string }>;
    undecided: Array<{ id: string; text: string }>;
    refused: Array<{ id: string; text: string }>;
  };
  approval: { by: string; at: string } | null;
};

type Workspace = {
  brief: BriefRecord | null;
  previous: { creative: ShortsCreative; updatedAt: string } | null;
  estimate: { usd: number; ceilingUsd: number } | null;
  summary: string;
};

const EMPTY: ShortsCreative = {
  angle: "",
  audience: "",
  takeaway: "",
  opening: "",
  progression: "",
  develop: [],
  exclude: [],
  education: "",
  visual: [],
  duration: "",
  brand: "",
  qualifications: [],
  decisions: [],
};

function money(value: number): string {
  return value < 0.01 ? `$${value.toFixed(4)}` : `$${value.toFixed(2)}`;
}

function lines(value: string): string[] {
  return value.split("\n").map((line) => line.trim()).filter(Boolean);
}

function Field({ label, value, onChange, rows = 3 }: { label: string; value: string; onChange: (value: string) => void; rows?: number }) {
  return (
    <label className="block space-y-1">
      <span className="eyebrow">{label}</span>
      <textarea value={value} rows={rows} onChange={(event) => onChange(event.target.value)} className="field min-h-0 w-full text-sm" />
    </label>
  );
}

/**
 * YouTube Shorts content brief.
 * Opening this workspace only reads the saved brief and the cost estimate.
 * Generation starts when the owner presses the button.
 */
export function YouTubeShortsWorkspace({ context, projectId }: PlatformWorkspaceProps) {
  const [workspace, setWorkspace] = useState<Workspace | null>(null);
  const [draft, setDraft] = useState<ShortsCreative>(EMPTY);
  const [lists, setLists] = useState({ develop: "", exclude: "", visual: "", qualifications: "", decisions: "" });
  const [step, setStep] = useState<ShortStep>("brief");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  function adopt(next: Workspace) {
    setWorkspace(next);
    const creative = next.brief?.creative ?? EMPTY;
    setDraft(creative);
    setLists({
      develop: creative.develop.join("\n"),
      exclude: creative.exclude.join("\n"),
      visual: creative.visual.join("\n"),
      qualifications: creative.qualifications.join("\n"),
      decisions: creative.decisions.join("\n"),
    });
  }

  useEffect(() => {
    if (!projectId) return;
    let gone = false;
    void fetch(`/api/projects/${projectId}/youtube-shorts`).then(async (response) => {
      const body = await response.json() as Workspace & { error?: string };
      if (gone) return;
      if (!response.ok) {
        setError(body.error ?? "The YouTube Shorts brief could not be read.");
        return;
      }
      adopt(body);
    }).catch(() => {
      if (!gone) setError("The YouTube Shorts brief could not be read.");
    });
    return () => { gone = true; };
  }, [projectId]);

  const brief = workspace?.brief ?? null;
  const blocked = Boolean(brief?.publicationBlocked);
  const stale = brief?.status === "stale" || blocked;
  const next = !brief
    ? "Next: generate the YouTube Shorts content brief."
    : stale
      ? "Next: generate again from the current Master Brief. This version cannot be approved."
      : brief.status === "pending_review"
        ? "Next: edit if you need to, then approve or reject."
        : brief.status === "approved"
          ? "Approved. Continue to the spoken story."
          : "Rejected. Generate again when you want another brief.";

  async function reload() {
    if (!projectId) return;
    const response = await fetch(`/api/projects/${projectId}/youtube-shorts`);
    const body = await response.json() as Workspace & { error?: string };
    if (!response.ok) throw new Error(body.error ?? "The YouTube Shorts brief could not be read.");
    adopt(body);
  }

  async function generate() {
    if (!projectId || busy) return;
    setBusy(true);
    setError("");
    try {
      const response = await fetch(`/api/projects/${projectId}/youtube-shorts`, { method: "POST" });
      const body = await response.json() as { error?: string };
      if (!response.ok) throw new Error(body.error ?? "The brief was not written.");
      await reload();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "The brief was not written.");
    } finally {
      setBusy(false);
    }
  }

  function creative(): ShortsCreative {
    return {
      ...draft,
      develop: lines(lists.develop),
      exclude: lines(lists.exclude),
      visual: lines(lists.visual),
      qualifications: lines(lists.qualifications),
      decisions: lines(lists.decisions),
    };
  }

  async function save() {
    if (!projectId || !brief || busy) return;
    setBusy(true);
    setError("");
    try {
      const response = await fetch(`/api/projects/${projectId}/youtube-shorts`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ revision: brief.revision, creative: creative() }),
      });
      const body = await response.json() as { error?: string };
      if (!response.ok) throw new Error(body.error ?? "The edit was not saved.");
      await reload();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "The edit was not saved.");
    } finally {
      setBusy(false);
    }
  }

  async function review(decision: "approve" | "reject") {
    if (!projectId || !brief || busy) return;
    setBusy(true);
    setError("");
    try {
      const response = await fetch(`/api/projects/${projectId}/youtube-shorts/review`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ decision, by: "Owner", revision: brief.revision }),
      });
      const body = await response.json() as { error?: string };
      if (!response.ok) throw new Error(body.error ?? "The review was not saved.");
      await reload();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "The review was not saved.");
    } finally {
      setBusy(false);
    }
  }

  const tone = brief?.status === "approved" && !blocked ? "ok" : stale ? "warn" : brief?.status === "pending_review" ? "brass" : "muted";

  return (
    <div className="space-y-4">
      <div role="tablist" aria-label="YouTube Shorts steps" className="flex flex-wrap gap-1">
        {SHORT_STEPS.map((item, index) => (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={step === item.id}
            className={`rounded-lg border px-2.5 py-1 text-xs font-medium ${step === item.id ? "border-brass-500/60 bg-brass-500/15 text-brass-300" : "border-ink-700 text-zinc-400 hover:text-zinc-100"}`}
            onClick={() => setStep(item.id)}
          >
            {index + 1} {item.label}
          </button>
        ))}
      </div>
      {step !== "brief" && projectId ? <ShortsProduction projectId={projectId} step={step} /> : null}
      {step !== "brief" ? null : (
    <div className="space-y-5">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-lg font-semibold tracking-tight text-zinc-50">YouTube Shorts</h3>
          <p className="mt-0.5 text-sm text-zinc-400">Vertical short-form video for YouTube Shorts.</p>
        </div>
        <Chip tone={tone}>{workspace?.summary ?? "Not started"}</Chip>
      </header>

      <p className="text-sm text-zinc-300">{next}</p>
      {stale && brief?.blockReason ? <p className="text-sm text-amber-200">{brief.blockReason} The text is kept, and it is not approved for use.</p> : null}
      {error ? <p className="text-sm text-red-300" role="alert">{error}</p> : null}

      <section className="panel space-y-3 p-4">
        <h4 className="text-sm font-semibold text-zinc-50">Generation</h4>
        <p className="text-sm text-zinc-400">
          {workspace?.estimate
            ? `Estimated maximum for this brief: ${money(workspace.estimate.usd)}. Generation stops if it would pass ${money(workspace.estimate.ceilingUsd)}.`
            : "The estimate appears after the Master Brief is approved."}
          {" "}Luna writes one brief. There is no search and no second pass.
        </p>
        <button type="button" className={`${brief && !stale ? "btn-secondary" : "btn-primary"} h-10 px-4 text-sm`} disabled={busy || !workspace?.estimate} onClick={() => void generate()}>
          {busy ? "Working…" : brief ? "Generate again" : "Generate Content Brief"}
        </button>
      </section>

      {brief ? (
        <section className="panel space-y-4 p-4">
          <h4 className="text-sm font-semibold text-zinc-50">YouTube Shorts Content Brief</h4>
          <div className="grid gap-4 md:grid-cols-2">
            <Field label="Creative angle" value={draft.angle} onChange={(angle) => setDraft({ ...draft, angle })} />
            <Field label="Intended audience" value={draft.audience} onChange={(audience) => setDraft({ ...draft, audience })} />
            <Field label="Central takeaway" value={draft.takeaway} onChange={(takeaway) => setDraft({ ...draft, takeaway })} />
            <Field label="Opening strategy" value={draft.opening} onChange={(opening) => setDraft({ ...draft, opening })} />
            <div className="md:col-span-2">
              <Field label="Narrative progression" value={draft.progression} onChange={(progression) => setDraft({ ...draft, progression })} rows={4} />
            </div>
            <Field label="Discoveries to develop" value={lists.develop} onChange={(develop) => setLists({ ...lists, develop })} />
            <Field label="Material to exclude" value={lists.exclude} onChange={(exclude) => setLists({ ...lists, exclude })} />
            <Field label="Educational objective" value={draft.education} onChange={(education) => setDraft({ ...draft, education })} />
            <Field label="Visual opportunities" value={lists.visual} onChange={(visual) => setLists({ ...lists, visual })} />
            <Field label="Intended duration" value={draft.duration} onChange={(duration) => setDraft({ ...draft, duration })} rows={2} />
            <Field label="Brand relevance" value={draft.brand} onChange={(brand) => setDraft({ ...draft, brand })} />
            <Field label="Factual qualifications" value={lists.qualifications} onChange={(qualifications) => setLists({ ...lists, qualifications })} />
            <Field label="Owner decisions" value={lists.decisions} onChange={(decisions) => setLists({ ...lists, decisions })} />
          </div>
          <div className="space-y-2 text-sm text-zinc-400">
            <p>Allowed facts stay qualified. Undecided facts are not authorized. Refused claims are not usable.</p>
            {brief.facts.allowed.length ? <p>Allowed: {brief.facts.allowed.map((fact) => fact.text).join(" ")}</p> : null}
            {brief.facts.undecided.length ? <p>Needs authorization: {brief.facts.undecided.map((fact) => fact.text).join(" ")}</p> : null}
            {brief.facts.refused.length ? <p>Not usable: {brief.facts.refused.map((fact) => fact.text).join(" ")}</p> : null}
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="button" className="btn-secondary h-10 px-4 text-sm" disabled={busy} onClick={() => void save()}>Save edits</button>
            <button type="button" className="btn-primary h-10 px-4 text-sm" disabled={busy || stale} onClick={() => void review("approve")}>Approve brief</button>
            <button type="button" className="btn-secondary h-10 px-4 text-sm" disabled={busy} onClick={() => void review("reject")}>Reject</button>
          </div>
        </section>
      ) : null}

      {workspace?.previous ? (
        <section className="rounded-xl border border-ink-700/80 px-4 py-3 text-sm text-zinc-400">
          <p className="font-medium text-zinc-200">Previous version kept</p>
          <p className="mt-1">{workspace.previous.creative.angle}</p>
        </section>
      ) : null}

      <BriefReference context={context} />
    </div>
      )}
    </div>
  );
}
