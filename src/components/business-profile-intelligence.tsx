"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import Link from "next/link";
import type { BrandProfile } from "@/lib/brands/brands";

export type ResearchMeta = {
  status: string;
  hasPending: boolean;
  hasApproved: boolean;
  hasPrevious: boolean;
  sectionDPreview: string | null;
  approvedAt: string | null;
};

export function BusinessProfileIntelligence({
  profile,
  initialMeta,
  overviewConfirmed,
}: {
  profile: BrandProfile;
  initialMeta: ResearchMeta;
  overviewConfirmed: boolean;
}) {
  const router = useRouter();
  const fileRef = useRef<HTMLInputElement>(null);
  const [meta, setMeta] = useState<ResearchMeta>(initialMeta);
  const [focus, setFocus] = useState<string[]>([]);
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [showPreview, setShowPreview] = useState(false);
  const [ownerNotes, setOwnerNotes] = useState(profile.ownerNotes ?? "");
  const [confirmRemove, setConfirmRemove] = useState(false);
  const [confirmRestoreReplace, setConfirmRestoreReplace] = useState(false);

  async function saveOwnerNotes() {
    const r = await fetch(`/api/brands/${profile.id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ownerNotes: ownerNotes.trim() || undefined }),
    });
    if (!r.ok) throw new Error("save_failed");
  }

  async function refreshMeta() {
    const r = await fetch(`/api/brands/${profile.id}/research`);
    if (r.ok) setMeta((await r.json()) as ResearchMeta);
  }

  async function generatePrompt() {
    setBusy("generate");
    setErr(null);
    setMsg(null);
    try {
      try {
        await saveOwnerNotes();
      } catch {
        setErr("Could not save creative direction notes.");
        return;
      }
      const r = await fetch(`/api/brands/${profile.id}/research-prompt`, { method: "POST" });
      const j = (await r.json()) as { fullPromptMarkdown?: string; researchFocus?: string[]; error?: string };
      if (!r.ok || !j.fullPromptMarkdown) {
        setErr(j.error ?? "Could not generate the research assignment.");
        return;
      }
      setFocus(j.researchFocus ?? []);
      setMsg("Research assignment ready — copy the full prompt below.");
    } catch {
      setErr("Could not generate the research assignment.");
    } finally {
      setBusy(null);
    }
  }

  async function copyPrompt() {
    setBusy("copy");
    setErr(null);
    try {
      const r = await fetch(`/api/brands/${profile.id}/research-prompt`);
      const j = (await r.json()) as { text?: string; researchFocus?: string[]; error?: string };
      if (!r.ok || !j.text) {
        setErr(j.error ?? "Generate the research assignment first.");
        return;
      }
      if (j.researchFocus?.length) setFocus(j.researchFocus);
      await navigator.clipboard.writeText(j.text);
      setMsg("Full prompt copied — paste it into ChatGPT Deep Research.");
    } catch {
      setErr("Could not copy the prompt.");
    } finally {
      setBusy(null);
    }
  }

  async function upload(file: File | undefined) {
    if (!file) return;
    setBusy("upload");
    setErr(null);
    setMsg(null);
    try {
      const markdown = (await file.text()).replace(/^\uFEFF/, "");
      const r = await fetch(`/api/brands/${profile.id}/research`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ markdown }),
      });
      const j = (await r.json()) as { error?: string };
      if (!r.ok) {
        setErr(j.error ?? "Upload failed.");
        return;
      }
      setMsg("Report uploaded — review section D, then approve.");
      setShowPreview(true);
      await refreshMeta();
      router.refresh();
    } catch {
      setErr("Upload failed.");
    } finally {
      setBusy(null);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  async function researchAction(action: "remove" | "restorePrevious", replacePending = false) {
    setBusy(action);
    setErr(null);
    try {
      const r = await fetch(`/api/brands/${profile.id}/research`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, replacePending }),
      });
      const j = (await r.json()) as { error?: string };
      if (!r.ok) {
        if (action === "restorePrevious" && j.error?.includes("already pending")) {
          setConfirmRestoreReplace(true);
          return;
        }
        setErr(j.error ?? "Could not update research.");
        return;
      }
      setMsg(
        action === "remove"
          ? "Approved intelligence removed. A copy was saved as the previous report for recovery. Creative Studio will not use section D until you approve research again."
          : "Previous report copied to pending — review section D and approve to activate.",
      );
      setConfirmRemove(false);
      setConfirmRestoreReplace(false);
      await refreshMeta();
      router.refresh();
    } catch {
      setErr("Could not update research.");
    } finally {
      setBusy(null);
    }
  }

  async function review(action: "approve" | "reject") {
    setBusy(action);
    setErr(null);
    try {
      const r = await fetch(`/api/brands/${profile.id}/research`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, by: "Owner" }),
      });
      const j = (await r.json()) as { error?: string };
      if (!r.ok) {
        setErr(j.error ?? "Could not update research.");
        return;
      }
      setMsg(action === "approve" ? "Approved. Luna and Sol will use section D on the next call." : "Upload rejected.");
      await refreshMeta();
      router.refresh();
    } catch {
      setErr("Could not update research.");
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <ol className="space-y-4">
        <li className="rounded-lg border border-ink-700 p-4">
          <p className="text-xs font-medium uppercase tracking-wide text-zinc-500">01 — Company understanding</p>
          {overviewConfirmed ? (
            <p className="mt-1 text-sm text-zinc-300">Company overview reviewed and ready.</p>
          ) : (
            <p className="mt-1 text-sm text-zinc-400">
              Confirm the company overview on the{" "}
              <Link href={`/business-profiles?id=${profile.id}&tab=overview`} className="text-brass-300 hover:underline">
                Overview
              </Link>{" "}
              tab first.
            </p>
          )}
        </li>

        <li className="rounded-lg border border-ink-700 p-4">
          <p className="text-xs font-medium uppercase tracking-wide text-zinc-500">02 — Personalized research assignment</p>
          <p className="mt-1 text-sm text-zinc-200">Sol prepares a Deep Research prompt for {profile.name}.</p>
          <div className="mt-3 rounded border border-ink-800 bg-ink-900/40 p-3">
            <p className="text-xs font-medium uppercase tracking-wide text-zinc-500">Studio creative objectives</p>
            <p className="mt-1 text-sm font-medium text-zinc-200">Education · Entertainment · Brand awareness</p>
            <p className="mt-1 text-xs leading-relaxed text-zinc-500">
              Deep Research investigates all three equally. Business facts and brand rules set boundaries—they do not replace creative exploration.
            </p>
          </div>
          <label className="mt-3 block text-xs font-medium text-zinc-500" htmlFor={`creative-direction-${profile.id}`}>
            Additional creative direction for Deep Research (optional)
          </label>
          <textarea
            id={`creative-direction-${profile.id}`}
            value={ownerNotes}
            onChange={(e) => setOwnerNotes(e.target.value)}
            rows={3}
            className="field mt-1 text-sm"
            placeholder="e.g. Explore wellness habits beyond price comparison; note any series ideas to avoid."
          />
          <p className="mt-1 text-[11px] text-zinc-600">Same field as Settings → Research handoff. Saved when you generate the prompt.</p>
          <button type="button" disabled={busy !== null} onClick={() => void generatePrompt()} className="btn-primary mt-3 h-9 px-3 text-sm">
            {busy === "generate" ? "Generating…" : "Generate research prompt"}
          </button>
          {focus.length ? (
            <div className="mt-3 rounded border border-ink-800 bg-ink-900/50 p-3">
              <p className="text-xs font-medium uppercase text-zinc-500">Research focus</p>
              <ul className="mt-2 list-inside list-disc text-sm text-zinc-300">
                {focus.map((line) => (
                  <li key={line}>{line}</li>
                ))}
              </ul>
            </div>
          ) : null}
          <button type="button" disabled={busy !== null} onClick={() => void copyPrompt()} className="btn-secondary mt-3 h-9 px-3 text-sm">
            {busy === "copy" ? "Copying…" : "Copy complete prompt"}
          </button>
        </li>

        <li className="rounded-lg border border-ink-700 p-4">
          <p className="text-xs font-medium uppercase tracking-wide text-zinc-500">03 — Conduct Deep Research</p>
          <p className="mt-1 text-sm text-zinc-300">Run the assignment in ChatGPT Deep Research outside the studio.</p>
        </li>

        <li className="rounded-lg border border-ink-700 p-4">
          <p className="text-xs font-medium uppercase tracking-wide text-zinc-500">04 — Upload business intelligence</p>
          <p className="mt-1 text-sm text-zinc-200">Upload the markdown report (sections A–E).</p>
          <button type="button" disabled={busy !== null} onClick={() => fileRef.current?.click()} className="btn-secondary mt-3 h-9 px-3 text-sm">
            {busy === "upload" ? "Uploading…" : meta.hasApproved ? "Upload replacement report" : "Upload research report"}
          </button>
          <input ref={fileRef} type="file" accept=".md,.markdown,text/markdown" className="sr-only" onChange={(e) => void upload(e.target.files?.[0])} />
          {meta.hasPending ? (
            <div className="mt-3 flex flex-wrap gap-2">
              <button type="button" disabled={busy !== null} onClick={() => void review("approve")} className="btn-primary h-9 px-3 text-sm">
                {busy === "approve" ? "Saving…" : "Approve research"}
              </button>
              <button type="button" disabled={busy !== null} onClick={() => void review("reject")} className="btn-ghost h-9 px-3 text-sm">
                Reject upload
              </button>
            </div>
          ) : null}
        </li>
      </ol>

      {meta.hasApproved ? (
        <div className="rounded-lg border border-ink-700 p-4">
          <p className="text-sm font-semibold text-zinc-200">Active intelligence</p>
          <p className="mt-1 text-xs text-zinc-500">
            Approved section D powers Creative Studio and Master Content Briefs. Removing it archives the current report to <span className="text-zinc-400">business-research.previous.md</span> for recovery.
          </p>
          {!confirmRemove ? (
            <button type="button" disabled={busy !== null} onClick={() => setConfirmRemove(true)} className="btn-ghost mt-3 h-9 px-3 text-sm text-red-300">
              Remove approved research…
            </button>
          ) : (
            <div className="mt-3 space-y-2 rounded border border-red-900/50 bg-red-950/20 p-3">
              <p className="text-sm text-zinc-200">Remove approved business intelligence for {profile.name}?</p>
              <p className="text-xs text-zinc-400">
                The confirmed company profile and topic editorial stay. Topic discovery will require a custom prompt until you approve research again. The current report will be kept as the previous file for recovery.
              </p>
              <div className="flex flex-wrap gap-2">
                <button type="button" disabled={busy !== null} onClick={() => void researchAction("remove")} className="btn-primary h-9 bg-red-800 px-3 text-sm hover:bg-red-700">
                  {busy === "remove" ? "Removing…" : "Confirm removal"}
                </button>
                <button type="button" disabled={busy !== null} onClick={() => setConfirmRemove(false)} className="btn-ghost h-9 px-3 text-sm">
                  Cancel
                </button>
              </div>
            </div>
          )}
        </div>
      ) : null}

      {meta.hasPrevious ? (
        <div className="rounded-lg border border-ink-700 p-4">
          <p className="text-sm font-semibold text-zinc-200">Recover previous report</p>
          <p className="mt-1 text-xs text-zinc-500">Copy the archived previous report into pending for review. It does not replace active intelligence until you approve.</p>
          {!confirmRestoreReplace ? (
            <button type="button" disabled={busy !== null} onClick={() => void researchAction("restorePrevious")} className="btn-secondary mt-3 h-9 px-3 text-sm">
              {busy === "restorePrevious" ? "Restoring…" : "Restore previous to pending"}
            </button>
          ) : (
            <div className="mt-3 space-y-2 rounded border border-amber-900/50 bg-amber-950/20 p-3">
              <p className="text-sm text-zinc-200">A replacement report is already pending. Replace it with the previous version?</p>
              <div className="flex flex-wrap gap-2">
                <button type="button" disabled={busy !== null} onClick={() => void researchAction("restorePrevious", true)} className="btn-primary h-9 px-3 text-sm">
                  Replace pending with previous
                </button>
                <button type="button" disabled={busy !== null} onClick={() => setConfirmRestoreReplace(false)} className="btn-ghost h-9 px-3 text-sm">
                  Cancel
                </button>
              </div>
            </div>
          )}
        </div>
      ) : null}

      {meta.sectionDPreview && (showPreview || meta.hasPending || meta.hasApproved) ? (
        <div className="rounded-lg border border-ink-700 p-4">
          <button type="button" onClick={() => setShowPreview((v) => !v)} className="flex w-full items-center justify-between text-left text-sm font-semibold text-zinc-200">
            What Luna and Sol will read (section D preview)
            <span className="text-xs text-zinc-500">{showPreview ? "Hide" : "Show"}</span>
          </button>
          {showPreview ? <pre className="mt-3 max-h-80 overflow-auto whitespace-pre-wrap text-xs leading-relaxed text-zinc-400">{meta.sectionDPreview}</pre> : null}
        </div>
      ) : null}

      {msg ? <p className="text-sm text-emerald-300">{msg}</p> : null}
      {err ? <p role="alert" className="text-sm text-red-400">{err}</p> : null}
    </div>
  );
}