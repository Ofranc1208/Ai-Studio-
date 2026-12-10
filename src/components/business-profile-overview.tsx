"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import type { BrandProfile } from "@/lib/brands/brands";
import type { CompanyOverviewDoc } from "@/lib/brands/business-onboarding";

type DiscoveryState = {
  status: "none" | "pending" | "confirmed";
  overview: CompanyOverviewDoc | null;
  pending: boolean;
};

const OVERVIEW_KEYS = [
  "identity",
  "valueProposition",
  "businessModel",
  "productsAndServices",
  "intendedAudience",
  "brandPositioning",
  "businessObjective",
] as const;

const LABELS: Record<(typeof OVERVIEW_KEYS)[number], string> = {
  identity: "Business identity",
  valueProposition: "Value proposition",
  businessModel: "Business model",
  productsAndServices: "Products and services",
  intendedAudience: "Intended audience",
  brandPositioning: "Brand positioning",
  businessObjective: "Business objective",
};

function basisTag(basis: string): string {
  if (basis === "website") return "Website";
  if (basis === "inference") return "Inference";
  return "Proposed";
}

function OverviewFields({ overview }: { overview: CompanyOverviewDoc }) {
  return (
    <div className="mt-4 divide-y divide-ink-800 rounded-lg border border-ink-700">
      {OVERVIEW_KEYS.map((key) => {
        const f = overview[key];
        if (!f?.text) return null;
        return (
          <div key={key} className="p-4">
            <div className="flex flex-wrap items-center gap-2">
              <p className="text-xs font-medium uppercase tracking-wide text-zinc-500">{LABELS[key]}</p>
              <span className="rounded bg-ink-800 px-2 py-0.5 text-[10px] uppercase text-zinc-400">{basisTag(f.basis)}</span>
            </div>
            <p className="mt-1 text-sm leading-relaxed text-zinc-200">{f.text}</p>
            {f.sourceUrl ? (
              <a href={f.sourceUrl} target="_blank" rel="noreferrer" className="mt-1 inline-block text-xs text-brass-300 hover:underline">
                Source
              </a>
            ) : null}
          </div>
        );
      })}
    </div>
  );
}

export function BusinessProfileOverview({ profile, initialDiscovery }: { profile: BrandProfile; initialDiscovery: DiscoveryState }) {
  const router = useRouter();
  const [website, setWebsite] = useState(profile.website ?? "");
  const [discovery, setDiscovery] = useState(
    initialDiscovery ?? { status: "none", overview: null, pending: false },
  );
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  async function discover() {
    setBusy("discover");
    setErr(null);
    setMsg(null);
    try {
      const r = await fetch(`/api/brands/${profile.id}/discover`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ website }),
      });
      const j = (await r.json()) as { overview?: CompanyOverviewDoc; error?: string };
      if (!r.ok) {
        setErr(j.error ?? "Discovery failed.");
        return;
      }
      setDiscovery({ status: "pending", overview: j.overview ?? null, pending: true });
      setMsg("Review the overview below, then confirm or discard.");
      router.refresh();
    } catch {
      setErr("Discovery failed.");
    } finally {
      setBusy(null);
    }
  }

  async function review(action: "confirm" | "discard") {
    setBusy(action);
    setErr(null);
    try {
      const r = await fetch(`/api/brands/${profile.id}/discover`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      const j = (await r.json()) as { overview?: CompanyOverviewDoc; status?: string; error?: string };
      if (!r.ok) {
        setErr(j.error ?? "Could not update overview.");
        return;
      }
      if (action === "confirm") {
        setDiscovery({ status: "confirmed", overview: j.overview ?? discovery.overview, pending: false });
        setMsg("Company overview confirmed. Continue to business intelligence when ready.");
      } else {
        setDiscovery({ status: "none", overview: null, pending: false });
        setMsg("Pending overview discarded.");
      }
      router.refresh();
    } catch {
      setErr("Could not update overview.");
    } finally {
      setBusy(null);
    }
  }

  const showOverview = discovery.overview;
  const reviewRequired = discovery.status === "pending";

  return (
    <div className="grid gap-8 lg:grid-cols-[1fr_280px]">
      <div className="space-y-6">
        <section className="rounded-lg border border-ink-700 p-4">
          <h3 className="text-sm font-semibold text-zinc-200">Discover your business</h3>
          <p className="mt-1 text-xs text-zinc-500">Enter the official website. We read a few public pages and organize a concise overview. Confirmed brand rules in Settings are not changed automatically.</p>
          <Display className="mt-3 flex flex-wrap gap-2">
            <input value={website} onChange={(e) => setWebsite(e.target.value)} className="field h-10 min-w-[16rem] flex-1 text-sm" placeholder="https://zynava.com" />
            <button type="button" disabled={busy !== null || website.trim().length < 8} onClick={() => void discover()} className="btn-primary h-10 px-4 text-sm">
              {busy === "discover" ? "Discovering…" : "Discover business"}
            </button>
          </Display>
        </section>

        {showOverview ? (
          <section>
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-sm font-semibold text-zinc-200">{profile.name} — Company overview</h3>
              {discovery.status === "confirmed" ? (
                <span className="rounded bg-emerald-500/15 px-2 py-0.5 text-xs text-emerald-300">Confirmed</span>
              ) : reviewRequired ? (
                <span className="rounded bg-amber-500/15 px-2 py-0.5 text-xs text-amber-300">Review required</span>
              ) : null}
            </div>
            <OverviewFields overview={showOverview} />
            {reviewRequired ? (
              <div className="mt-4 flex flex-wrap gap-2">
                <button type="button" disabled={busy !== null} onClick={() => void review("confirm")} className="btn-primary h-9 px-3 text-sm">
                  {busy === "confirm" ? "Saving…" : "Confirm overview"}
                </button>
                <button type="button" disabled={busy !== null} onClick={() => void review("discard")} className="btn-ghost h-9 px-3 text-sm">
                  Discard
                </button>
              </div>
            ) : null}
            <p className="mt-4 text-xs text-zinc-500">
              <Link href={`/business-profiles?id=${profile.id}&tab=settings`} className="text-brass-300 hover:underline">
                Edit brand profile
              </Link>
              {" "}for writer rules, CTA, and don&apos;t rules.
            </p>
            {discovery.status === "confirmed" ? (
              <Link href={`/business-profiles?id=${profile.id}&tab=intelligence`} className="btn-secondary mt-4 inline-flex h-9 items-center px-3 text-sm">
                Continue to business intelligence
              </Link>
            ) : null}
          </section>
        ) : (
          <p className="text-sm text-zinc-500">No discovery overview yet. Run discovery above or fill the profile in Settings.</p>
        )}
      </div>

      <aside className="rounded-lg border border-ink-700 bg-ink-900/40 p-4">
        <h3 className="text-sm font-semibold text-zinc-200">Business intelligence</h3>
        <p className="mt-2 text-xs text-zinc-500">
          {discovery.status === "confirmed"
            ? "Overview ready — generate a personalized Deep Research assignment on the Business intelligence tab."
            : "Confirm your company overview before deep research."}
        </p>
        <Link href={`/business-profiles?id=${profile.id}&tab=intelligence`} className="btn-secondary mt-4 flex h-9 w-full items-center justify-center px-3 text-sm">
          Business intelligence
        </Link>
      </aside>

      {msg ? <p className="text-sm text-emerald-300 lg:col-span-2">{msg}</p> : null}
      {err ? <p role="alert" className="text-sm text-red-400 lg:col-span-2">{err}</p> : null}
    </div>
  );
}

function Display({ className, children }: { className?: string; children: React.ReactNode }) {
  return <div className={className}>{children}</div>;
}