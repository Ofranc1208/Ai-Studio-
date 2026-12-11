"use client";

import { useState, type ReactNode } from "react";
import { shownBrief } from "./start-project-files/brief-status";
import { Collapsible } from "./start-project-files/collapsible";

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
    <section className="space-y-2 border-t border-ink-700/80 pt-4">
      <h3 className="text-sm font-semibold tracking-tight text-zinc-50">{title}</h3>
      <div className="space-y-2 text-sm leading-relaxed text-zinc-200">{children}</div>
    </section>
  );
}

function Sub({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="space-y-1">
      <p className="eyebrow">{title}</p>
      {children}
    </div>
  );
}

function Items({ items }: { items: string[] }) {
  return (
    <ul className="list-disc space-y-1 pl-5 marker:text-zinc-600">
      {items.map((t) => <li key={t}>{t}</li>)}
    </ul>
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
  const shown = shownBrief(brief, draft);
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

  const coreDiscovery = Boolean(shown.centralMessage || shown.discoveries.length);
  const audienceTakeaway = Boolean(shown.audience || shown.whyTheyCare || shown.before);
  const creative = Boolean(shown.opportunities.length || shown.comparisons.length || shown.engagement.length);
  const verification = Boolean(shown.claims.length || shown.limits.length);

  return (
    <article className="space-y-4" aria-label="Master Content Brief">
      <div className="space-y-1.5">
        {draft?.status === "pending_review" && brief?.status === "approved" ? (
          <p className="text-xs text-zinc-500">Draft. The approved brief is kept until you approve this draft.</p>
        ) : null}
        {shown.sources.length ? (
          <p className="text-sm text-zinc-300">Includes public pages retrieved for this brief. A quotation match is not approval.</p>
        ) : shown.status !== "incomplete" ? (
          <p className="text-sm text-zinc-300">From the topic and the model&apos;s knowledge. No external pages were read. Claims still need review.</p>
        ) : null}
        {shown.note ? <p className="text-sm text-amber-200/90">{shown.note}</p> : null}
        {shown.topicReviewRequired ? <p className="text-sm text-amber-200/90">The sources may undermine the approved topic. The topic was not changed.</p> : null}
      </div>

      {coreDiscovery ? (
        <Section title="Core discovery">
          {shown.centralMessage ? <p className="text-base leading-relaxed text-zinc-50">{shown.centralMessage}</p> : null}
          {shown.discoveries.length ? (
            <Sub title="Discoveries">
              <ul className="space-y-2">
                {shown.discoveries.map((d) => (
                  <li key={d.text} className="rounded-lg border border-ink-700/80 bg-ink-950/40 px-3 py-2">
                    <p><span className="text-brass-300">{d.type}. </span>{d.text}</p>
                    {d.whyInteresting || d.creativeUse ? <p className="mt-0.5 text-xs leading-relaxed text-zinc-400">{d.whyInteresting} {d.creativeUse}</p> : null}
                  </li>
                ))}
              </ul>
            </Sub>
          ) : null}
        </Section>
      ) : null}

      {audienceTakeaway ? (
        <Section title="Audience takeaway">
          {shown.audience || shown.whyTheyCare ? <Sub title="Audience">{shown.audience ? <p>{shown.audience}</p> : null}{shown.whyTheyCare ? <p className="text-zinc-300">{shown.whyTheyCare}</p> : null}</Sub> : null}
          {shown.before ? (
            <div className="grid gap-2 sm:grid-cols-2">
              <div className="rounded-lg border border-ink-700/80 bg-ink-950/40 px-3 py-2"><p className="eyebrow">Before</p><p className="mt-1">{shown.before}</p></div>
              <div className="rounded-lg border border-ink-700/80 bg-ink-950/40 px-3 py-2"><p className="eyebrow">After</p><p className="mt-1">{shown.after}</p></div>
            </div>
          ) : null}
        </Section>
      ) : null}

      {shown.questions.length ? <Section title="Questions and misconceptions"><Items items={shown.questions} /></Section> : null}

      {creative ? (
        <Section title="Creative opportunities">
          {shown.opportunities.length ? <Items items={shown.opportunities} /> : null}
          {shown.comparisons.length ? <Sub title="Comparisons"><Items items={shown.comparisons.map((c) => `${c.text}${c.illustration ? " (illustration)" : ""}`)} /></Sub> : null}
          {shown.engagement.length ? <Sub title="Why someone might stay with it"><Items items={shown.engagement} /></Sub> : null}
        </Section>
      ) : null}

      {verification ? (
        <Section title="Factual verification">
          {shown.claims.length ? (
            <div className="space-y-2">
              {shown.claims.map((c) => (
                <div key={c.id} className="space-y-1 rounded-lg border border-ink-700/80 bg-ink-950/40 px-3 py-2">
                  <p>{c.id}. {c.text}</p>
                  <p className="text-xs text-zinc-400">{c.sourceId ? `Source ${c.sourceId}. Quotation ${c.quoteMatched ? "found in the page" : "not in the retrieved text"}. ` : "No external source. "}Assessment: {c.support}. {c.quoteMatched ? "A match is not proof." : "Not verified."}</p>
                  {c.quote ? <p className="text-xs text-zinc-500">{c.quote}</p> : null}
                  {claimsOpen ? (
                    <div className="flex gap-2 pt-1">
                      <button type="button" disabled={busy} onClick={() => void claim(c.id, "approve")} className="btn-secondary h-8 px-2 text-xs">Allow in our videos</button>
                      <button type="button" disabled={busy} onClick={() => void claim(c.id, "reject")} className="btn-secondary h-8 px-2 text-xs">Reject</button>
                    </div>
                  ) : <p className="text-xs text-zinc-500">Approve this draft before allowing its claims. The approved brief stays in place until then.</p>}
                </div>
              ))}
            </div>
          ) : null}
          {shown.limits.length ? (
            <Collapsible label="Limits" meta={<span className="text-xs tabular-nums text-zinc-500">{shown.limits.length}</span>}>
              <Items items={shown.limits} />
            </Collapsible>
          ) : null}
        </Section>
      ) : null}

      {shown.sources.length ? (
        <Section title="Research sources">
          <Collapsible label="Sources" meta={<span className="text-xs tabular-nums text-zinc-500">{shown.sources.length}</span>}>
            <ul className="space-y-1">
              {shown.sources.map((s) => (
                <li key={s.id} className="text-xs text-zinc-400">{s.id}. {s.publisher} · {s.kind} · retrieved {s.retrievedAt.slice(0, 10)} · fresh until {s.freshUntil.slice(0, 10)} · {s.title}</li>
              ))}
            </ul>
          </Collapsible>
        </Section>
      ) : null}

      <section className="border-t border-ink-700/80 pt-4">
        <Collapsible label={shown.storyApproved ? "Approved story on file" : "Story on file"} meta={<span className="text-xs text-zinc-500">as saved with this brief</span>}>
          <div className="space-y-1 text-sm leading-relaxed text-zinc-200">
            {shown.originalTopic ? <p className="whitespace-pre-wrap">{shown.originalTopic}</p> : null}
            <p className="text-zinc-400">Title: {shown.topic}</p>
          </div>
        </Collapsible>
      </section>

      <p className="text-xs text-zinc-500">{shown.disclaimer}</p>
      {shown.status === "pending_review" ? (
        <div className="flex flex-wrap items-center gap-2 rounded-lg border border-ink-700/80 bg-ink-950/40 p-3">
          <label className="text-xs text-zinc-500" htmlFor="brief-reviewer">Reviewed by</label>
          <input id="brief-reviewer" value={by} onChange={(e) => setBy(e.target.value)} className="field !w-40 !py-1 text-xs" />
          <button type="button" disabled={busy} onClick={() => void review("approve")} className="btn-primary h-9 px-3 text-sm">Approve brief</button>
          <button type="button" disabled={busy} onClick={() => void review("reject")} className="btn-secondary h-9 px-3 text-sm">Ask for a revision</button>
        </div>
      ) : null}
      {err ? <p role="alert" className="text-sm text-red-400">{err}</p> : null}
    </article>
  );
}
