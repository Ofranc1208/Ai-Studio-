"use client";

import { useState, type ReactNode } from "react";
import { CLAIM_DECISION_DISTINCTION, claimPublicationLine, decisionForSentence, factualSupportLine, researchModeOf, type ClaimDecision } from "@/lib/projects/research-files/document";
import { shownBrief } from "./start-project-files/brief-status";
import { Collapsible } from "./start-project-files/collapsible";

type Claim = { id: string; text: string; sourceId: string; quote: string; quoteMatched: boolean; support: string };
type Source = { id: string; url: string; title: string; publisher: string; retrievedAt: string; freshUntil: string; kind: string; excerpt: string; coverage?: string };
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
  restrictions?: string;
  topicReviewRequired: boolean;
  sources: Source[];
  queries?: string[];
  approval: { status?: string; by: string; at: string; notes?: string } | null;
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
  claimDecisions,
  locked = false,
  onChange,
}: {
  projectId: string;
  brief: BriefView | null;
  draft: BriefView | null;
  claimDecisions: ClaimDecision[];
  locked?: boolean;
  onChange: (next: { current: BriefView | null; draft: BriefView | null; claims?: ClaimDecision[] }) => void;
}) {
  const shown = shownBrief(brief, draft);
  const claimsOpen = !(draft?.status === "pending_review" && brief?.status === "approved");
  const by = "Owner";
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  if (!shown) return null;

  async function claim(claimId: string, decision: "approve" | "reject", text: string) {
    if (locked) return;
    setBusy(true);
    setErr(null);
    try {
      const r = await fetch(`/api/projects/${projectId}/claims`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ claimId, decision, by, text }) });
      const j = (await r.json()) as { claims?: ClaimDecision[]; error?: string };
      if (!r.ok || !j.claims) { setErr(j.error ?? "Could not review the claim."); return; }
      onChange({ current: brief, draft, claims: j.claims });
    } catch {
      setErr("Could not review the claim.");
    } finally {
      setBusy(false);
    }
  }

  const mode = researchModeOf(shown);
  const evidence = Boolean(shown.claims.length || shown.limits.length || shown.sources.length);
  const audienceTakeaway = Boolean(shown.audience || shown.whyTheyCare || shown.before);
  const creative = Boolean(shown.opportunities.length || shown.comparisons.length || shown.engagement.length);

  return (
    <article className="space-y-4" aria-label="Master Content Brief">
      <div className="space-y-1.5">
        {draft?.status === "pending_review" && brief?.status === "approved" ? (
          <p className="text-xs text-zinc-500">Draft. The approved brief is kept until you approve this draft.</p>
        ) : null}
        <p className="text-sm text-zinc-300">{mode.summary}</p>
        {shown.note ? <p className={`text-sm ${shown.status === "incomplete" || mode.id === "external-not-run" ? "text-amber-200/90" : "text-zinc-400"}`}>{shown.note}</p> : null}
        {shown.topicReviewRequired ? <p className="text-sm text-amber-200/90">The sources may undermine the approved topic. The topic was not changed.</p> : null}
      </div>

      {shown.centralMessage ? (
        <Section title="Core discovery">
          <p className="text-base leading-relaxed text-zinc-50">{shown.centralMessage}</p>
        </Section>
      ) : null}

      {shown.discoveries.length ? (
        <Section title="Research and discoveries">
          <ul className="space-y-2">
            {shown.discoveries.map((d) => (
              <li key={d.text} className="rounded-lg border border-ink-700/80 bg-ink-950/40 px-3 py-2">
                <p><span className="text-brass-300">{d.type}. </span>{d.text}</p>
                {d.whyInteresting || d.creativeUse ? <p className="mt-0.5 text-xs leading-relaxed text-zinc-400">{d.whyInteresting} {d.creativeUse}</p> : null}
              </li>
            ))}
          </ul>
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

      {evidence ? (
        <section className="border-t border-ink-700/80 pt-4">
          <Collapsible label="Factual evidence" meta={<span className="text-xs tabular-nums text-zinc-500">{shown.claims.length} claims · {shown.sources.length} sources</span>}>
            <div className="space-y-3">
              <p className="text-xs leading-relaxed text-zinc-500">{CLAIM_DECISION_DISTINCTION}</p>
              {shown.claims.map((c) => (
                <div key={c.id} className="space-y-1 rounded-lg border border-ink-700/80 bg-ink-950/40 px-3 py-2">
                  <p>{c.id}. {c.text}</p>
                  <p className="text-xs text-zinc-400">{factualSupportLine(c)}</p>
                  <p className="text-xs text-zinc-300">{claimPublicationLine(decisionForSentence(claimDecisions, c))}</p>
                  {c.quote ? <p className="text-xs text-zinc-500">{c.quote}</p> : null}
                  {claimsOpen ? (
                    <div className="flex gap-2 pt-1">
                      <button type="button" disabled={busy || locked} onClick={() => void claim(c.id, "approve", c.text)} className="btn-secondary h-8 px-2 text-xs">Allow in our videos</button>
                      <button type="button" disabled={busy || locked} onClick={() => void claim(c.id, "reject", c.text)} className="btn-secondary h-8 px-2 text-xs">Reject</button>
                    </div>
                  ) : <p className="text-xs text-zinc-500">Approve this draft before allowing its claims. The approved brief stays in place until then.</p>}
                </div>
              ))}
              {shown.limits.length ? <Sub title="Limitations"><Items items={shown.limits} /></Sub> : null}
              {shown.sources.length ? (
                <Sub title="Sources">
                  <ul className="space-y-1">
                    {shown.sources.map((s) => (
                      <li key={s.id} className="text-xs text-zinc-400">{s.id}. {s.publisher} · {s.kind} · {s.coverage === "snippet" ? "search snippet, not a full page" : "extracted page"} · retrieved {s.retrievedAt.slice(0, 10)} · fresh until {s.freshUntil.slice(0, 10)} · {s.title}</li>
                    ))}
                  </ul>
                </Sub>
              ) : null}
            </div>
          </Collapsible>
        </section>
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
      {shown.approval ? (
        <p className="text-xs text-zinc-400">{shown.status === "approved" ? "Approved" : "Revision requested"} by {shown.approval.by}.</p>
      ) : null}
      {err ? <p role="alert" className="text-sm text-red-400">{err}</p> : null}
    </article>
  );
}
