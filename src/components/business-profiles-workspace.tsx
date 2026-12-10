"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useState } from "react";
import type { BrandProfile } from "@/lib/brands/brands";
import { BrandEditor } from "@/components/brand-editor";
import { BusinessProfileIntelligence, type ResearchMeta } from "@/components/business-profile-intelligence";
import { BusinessProfileOverview } from "@/components/business-profile-overview";
import { Chip } from "@/components/ui";

export type BusinessTab = "overview" | "intelligence" | "settings";

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) return `${parts[0]![0] ?? ""}${parts[1]![0] ?? ""}`.toUpperCase();
  return name.trim().slice(0, 2).toUpperCase();
}

function tagline(profile: BrandProfile): string {
  const line = profile.whatItIs.trim().split(/\n/)[0] ?? "";
  return line.length > 120 ? `${line.slice(0, 117)}…` : line;
}

const TABS: { id: BusinessTab; label: string }[] = [
  { id: "overview", label: "Overview" },
  { id: "intelligence", label: "Business intelligence" },
  { id: "settings", label: "Settings" },
];

export type DiscoveryState = {
  status: "none" | "pending" | "confirmed";
  overview: import("@/lib/brands/business-onboarding").CompanyOverviewDoc | null;
  pending: boolean;
};

export function BusinessProfilesWorkspace({
  profiles,
  selectedId,
  tab,
  researchMeta,
  discovery,
}: {
  profiles: BrandProfile[];
  selectedId: string;
  tab: BusinessTab;
  researchMeta?: ResearchMeta;
  discovery?: DiscoveryState;
}) {
  const router = useRouter();
  const profile = profiles.find((p) => p.id === selectedId) ?? profiles[0];
  const [adding, setAdding] = useState(false);
  const [newName, setNewName] = useState("");
  const [addErr, setAddErr] = useState("");

  const go = useCallback(
    (id: string, nextTab: BusinessTab = tab) => {
      const q = new URLSearchParams({ id, tab: nextTab });
      router.push(`/business-profiles?${q}`);
    },
    [router, tab],
  );

  async function addBusiness() {
    setAddErr("");
    const r = await fetch("/api/brands", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name: newName }) });
    const j = (await r.json().catch(() => ({}))) as { brand?: { id: string }; error?: string };
    if (!r.ok || !j.brand) {
      setAddErr(j.error ?? "Could not add.");
      return;
    }
    setNewName("");
    setAdding(false);
    router.push(`/business-profiles?id=${j.brand.id}&tab=settings`);
    router.refresh();
  }

  if (!profile) {
    return (
      <div className="space-y-4">
        <header>
          <h1 className="text-2xl font-semibold text-zinc-50">Business Profiles</h1>
          <p className="mt-1 text-sm text-zinc-400">Add a business to manage its profile and intelligence.</p>
        </header>
        <AddRow adding={adding} setAdding={setAdding} newName={newName} setNewName={setNewName} addErr={addErr} onAdd={() => void addBusiness()} />
      </div>
    );
  }

  const intelligenceChips = researchMeta ? (
    <>
      {researchMeta.hasApproved ? <Chip tone="ok">Intelligence approved</Chip> : null}
      {researchMeta.hasPending ? <Chip tone="warn">Replacement pending review</Chip> : null}
      {!researchMeta.hasApproved && !researchMeta.hasPending && profile.businessResearch?.status === "pending" ? (
        <Chip tone="warn">Pending review</Chip>
      ) : null}
    </>
  ) : profile.businessResearch?.status === "approved" ? (
    <Chip tone="ok">Intelligence approved</Chip>
  ) : profile.businessResearch?.status === "pending" ? (
    <Chip tone="warn">Pending review</Chip>
  ) : null;

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-zinc-50">Business Profiles</h1>
          <p className="mt-1 max-w-xl text-sm text-zinc-400">Select a company, review its profile, and hand off Deep Research once per business.</p>
        </div>
        <button type="button" onClick={() => setAdding((v) => !v)} className="btn-secondary h-9 shrink-0 px-3 text-sm">
          + Add business
        </button>
      </header>

      {adding ? (
        <AddRow adding={adding} setAdding={setAdding} newName={newName} setNewName={setNewName} addErr={addErr} onAdd={() => void addBusiness()} />
      ) : null}

      <div className="flex flex-wrap items-center gap-3">
        <label className="sr-only" htmlFor="business-select">
          Select business
        </label>
        <select
          id="business-select"
          value={profile.id}
          onChange={(e) => go(e.target.value, "overview")}
          className="field h-10 max-w-xs text-sm"
        >
          {profiles.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>
      </div>

      <section className="panel p-5">
        <div className="flex flex-wrap items-start gap-4">
          <LogoOrInitials profile={profile} />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-xl font-semibold text-zinc-50">{profile.name}</h2>
              <Chip tone={profile.status === "confirmed" ? "ok" : "warn"}>{profile.status === "confirmed" ? "Confirmed profile" : "Draft profile"}</Chip>
              {intelligenceChips}
            </div>
            <p className="mt-1 text-sm text-zinc-400">{tagline(profile)}</p>
            {profile.website?.trim() ? (
              <a href={profile.website.startsWith("http") ? profile.website : `https://${profile.website}`} className="mt-1 inline-block text-sm text-brass-300 hover:underline" target="_blank" rel="noreferrer">
                {profile.website.replace(/^https?:\/\//, "")}
              </a>
            ) : (
              <p className="mt-1 text-xs text-zinc-500">Official website not set — add it in Settings before copying the research prompt.</p>
            )}
          </div>
        </div>

        <nav className="mt-6 flex gap-1 border-b border-ink-700" aria-label="Company sections">
          {TABS.map((t) => {
            const active = tab === t.id;
            return (
              <Link
                key={t.id}
                href={`/business-profiles?id=${profile.id}&tab=${t.id}`}
                className={`rounded-t-lg px-4 py-2 text-sm font-medium transition ${active ? "border border-b-0 border-ink-600 bg-ink-900 text-zinc-50" : "text-zinc-400 hover:text-zinc-100"}`}
                aria-current={active ? "page" : undefined}
              >
                {t.label}
              </Link>
            );
          })}
        </nav>

        <div className="pt-6">
          {tab === "overview" ? (
            <BusinessProfileOverview
              profile={profile}
              initialDiscovery={
                discovery ?? { status: "none", overview: null, pending: false }
              }
            />
          ) : null}
          {tab === "intelligence" && researchMeta ? (
            <BusinessProfileIntelligence
              key={profile.id}
              profile={profile}
              initialMeta={researchMeta}
              overviewConfirmed={discovery?.status === "confirmed"}
            />
          ) : null}
          {tab === "settings" ? (
            <div className="space-y-3">
              <p className="text-xs text-zinc-500">These rules are authoritative for every prompt. Deep Research supplements them; it does not replace CTA, don&apos;t rules, or topic editorial.</p>
              <BrandEditor key={profile.id} profile={profile} embedded />
            </div>
          ) : null}
        </div>
      </section>
    </div>
  );
}

function LogoOrInitials({ profile }: { profile: BrandProfile }) {
  const src = profile.logoPath?.trim().replace(/^public\//, "");
  if (src) {
    // Local brand asset from D: library path; skip next/image optimization.
    return <img src={`/${src}`} alt="" className="h-14 w-14 rounded-full border border-ink-600 bg-ink-800 object-contain p-1" />;
  }
  return <span className="flex h-14 w-14 items-center justify-center rounded-full bg-ink-800 text-lg font-semibold text-brass-300">{initials(profile.name)}</span>;
}

function AddRow({
  adding,
  setAdding,
  newName,
  setNewName,
  addErr,
  onAdd,
}: {
  adding: boolean;
  setAdding: (v: boolean) => void;
  newName: string;
  setNewName: (v: string) => void;
  addErr: string;
  onAdd: () => void;
}) {
  if (!adding) return null;
  return (
    <p className="panel flex flex-wrap items-center gap-2 p-3 text-sm">
      <input value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="Business name" className="field h-9 min-w-[12rem] flex-1 text-sm" />
      <button type="button" onClick={onAdd} disabled={newName.trim().length < 2} className="btn-primary h-9 px-3 text-sm">
        Create
      </button>
      <button type="button" onClick={() => setAdding(false)} className="btn-ghost h-9 px-3 text-sm">
        Cancel
      </button>
      {addErr ? <span className="text-xs text-red-400">{addErr}</span> : null}
    </p>
  );
}
