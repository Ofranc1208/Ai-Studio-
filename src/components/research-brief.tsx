"use client";

import { useState, type ReactNode } from "react";

type Claim = { id: string; text: string; sourceId: string; quote: string; quoteMatched: boolean; support: string };
type Source = { id: string; url: string; title: string; publisher: string; retrievedAt: string; freshUntil: string; kind: string; excerpt: string };
export type BriefView = {
  status: string;
  note: string;
  topic: string;
  originalTopic: string;
  storyApproved?: boolean;
  centralMessage: string;
  audience: string;
  whyTheyCare: string;
  discoveries: { text: string; whyInteresting: string; creativeUse: string; type: string; sourceIds: string[] }[];
  questions: string[];
  opportunities: string[];
  comparisons: { text: string; illustration: boolean }[];
  before: string;
  after: string;
  engagement: string[];
  claims: Claim[];
  limits: string[];
  disclaimer: string;
  restrictions: string;
  topicReviewRequired: boolean;
  sources: Source[];
  approval: { by: string; at: string } | null;
};

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-1">
      <h3 className="text-xs font-semibold uppercase tracking-wide text-zinc-500">{title}</h3>
      <div className="space-y-1 text-sm leading-relaxed text-zinc-200">{children}</div>
    </section>
  );
}

/** Readable view of one brief. The JSON file remains the record. */
export function ResearchBrief({
  projectId,
  brief,
  draft,
  onChange,
}: {
  projectId: string;
  brief: BriefView | null;
  draft: BriefView | null;
  onChange: (next: { current: BriefView | null; draft: BriefView | null }) => void;
}) {
  const shown = draft?.status === "pending_review" ? draft : brief;
  const claimsOpen = !(draft?.status === "pending_review" && brief?.status === "approved");
  const [by, setBy] = useState("Owner");
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  if (!shown) return null;

  async function review(decision: "approve" | "reject") {
    setBusy(true);
    setErr(null);
    try {
      const r = await fetch(`/api/projects/${projectId}/brief`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ decision, by }) });
      const j = (await r.json()) as { error?: string };
      if (!r.ok) { setErr(j.error ?? "Could not review the brief."); return; }
      const again = await fetch(`/api/projects/${projectId}/research`);
      const saved = (await again.json()) as { current: BriefView | null; draft: BriefView | null; error?: string };
      if (!again.ok) { setErr(saved.error ?? "Could not reload the brief."); return; }
      onChange(saved);
    } catch {
      setErr("Could not review the brief.");
    } finally {
      setBusy(false);
    }
  }

  async function claim(claimId: string, decision: "approve" | "reject") {
    setBusy(true);
    setErr(null);
    try {
      const r = await fetch(`/api/projects/${projectId}/claims`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ claimId, decision, by }) });
      const j = (await r.json()) as { error?: string };
      if (!r.ok) setErr(j.error ?? "Could not review the claim.");
    } catch {
      setErr("Could not review the claim.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4 rounded-lg border border-ink-700 p-3">
      <p className="text-xs text-zinc-500">{shown.status.replaceAll("_", " ")}{draft?.status === "pending_review" && brief?.status === "approved" ? " · draft, approved brief kept" : ""}</p>
      {shown.sources.length ? (
        <p className="text-sm text-zinc-300">Includes public pages retrieved for this brief. A quotation match is not approval.</p>
      ) : shown.status !== "incomplete" ? (
        <p className="text-sm text-zinc-300">From the topic and the model&apos;s knowledge. No external pages were read. Claims still need review.</p>
      ) : null}
      {shown.note ? <p className="text-sm text-amber-200/90">{shown.note}</p> : null}
      {shown.topicReviewRequired ? <p className="text-sm text-amber-200/90">The sources may undermine the approved topic. The topic was not changed.</p> : null}
      <Section title={shown.storyApproved ? "Approved story" : "Story on file"}>{shown.originalTopic ? <p>{shown.originalTopic}</p> : null}<p className="text-zinc-400">Title: {shown.topic}</p></Section>
      {shown.centralMessage ? <Section title="Central message"><p>{shown.centralMessage}</p></Section> : null}
      {shown.audience ? <Section title="Audience"><p>{shown.audience}</p><p>{shown.whyTheyCare}</p></Section> : null}
      {shown.discoveries.length ? (
        <Section title="Discoveries">
          {shown.discoveries.map((d) => (
            <p key={d.text}><span className="text-zinc-500">{d.type}. </span>{d.text} {d.whyInteresting} {d.creativeUse}</p>
          ))}
        </Section>
      ) : null}
      {shown.questions.length ? <Section title="Questions and misconceptions">{shown.questions.map((q) => <p key={q}>{q}</p>)}</Section> : null}
      {shown.opportunities.length ? <Section title="Creative opportunities">{shown.opportunities.map((q) => <p key={q}>{q}</p>)}</Section> : null}
      {shown.comparisons.length ? <Section title="Comparisons">{shown.comparisons.map((c) => <p key={c.text}>{c.text}{c.illustration ? " (illustration)" : ""}</p>)}</Section> : null}
      {shown.before ? <Section title="Audience outcome"><p>Before: {shown.before}</p><p>After: {shown.after}</p></Section> : null}
      {shown.engagement.length ? <Section title="Why someone might stay with it">{shown.engagement.map((e) => <p key={e}>{e}</p>)}</Section> : null}
      {shown.claims.length ? (
        <Section title="Claims">
          {shown.claims.map((c) => (
            <div key={c.id} className="space-y-1 border-t border-ink-700 pt-2">
              <p>{c.id}. {c.text}</p>
              <p className="text-xs text-zinc-400">{c.sourceId ? `Source ${c.sourceId}. Quotation ${c.quoteMatched ? "found in the page" : "not in the retrieved text"}. ` : "No external source. "}Assessment: {c.support}. {c.quoteMatched ? "A match is not proof." : "Not verified."}</p>
              {c.quote ? <p className="text-xs text-zinc-500">{c.quote}</p> : null}
              {claimsOpen ? (
                <div className="flex gap-2">
                  <button type="button" disabled={busy} onClick={() => void claim(c.id, "approve")} className="btn-secondary h-8 px-2 text-xs">Allow in our videos</button>
                  <button type="button" disabled={busy} onClick={() => void claim(c.id, "reject")} className="btn-secondary h-8 px-2 text-xs">Reject</button>
                </div>
              ) : <p className="text-xs text-zinc-500">Approve this draft before allowing its claims. The approved brief stays in place until then.</p>}
            </div>
          ))}
        </Section>
      ) : null}
      {shown.limits.length ? <Section title="Limits">{shown.limits.map((l) => <p key={l}>{l}</p>)}</Section> : null}
      {shown.sources.length ? (
        <Section title="Sources">
          {shown.sources.map((s) => (
            <p key={s.id} className="text-xs text-zinc-400">{s.id}. {s.publisher} · {s.kind} · retrieved {s.retrievedAt.slice(0, 10)} · fresh until {s.freshUntil.slice(0, 10)} · {s.title}</p>
          ))}
        </Section>
      ) : null}
      <p className="text-xs text-zinc-500">{shown.disclaimer}</p>
      {shown.status === "pending_review" ? (
        <div className="flex flex-wrap items-center gap-2">
          <input value={by} onChange={(e) => setBy(e.target.value)} className="field !py-1 text-xs" aria-label="Reviewed by" />
          <button type="button" disabled={busy} onClick={() => void review("approve")} className="btn-primary h-9 px-3 text-sm">Approve brief</button>
          <button type="button" disabled={busy} onClick={() => void review("reject")} className="btn-secondary h-9 px-3 text-sm">Ask for a revision</button>
        </div>
      ) : null}
      {err ? <p role="alert" className="text-sm text-red-400">{err}</p> : null}
    </div>
  );
}
