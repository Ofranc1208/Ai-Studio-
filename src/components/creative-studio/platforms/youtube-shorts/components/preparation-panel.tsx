"use client";

import { useEffect, useState } from "react";
import { dedupeById, pictureDecision } from "@/lib/platforms/youtube-shorts/production-manager/picture-action";
import type { ProductionTab } from "./youtube-shorts-workspace-files/types";

type Requirement = {
  id: string;
  kind: "person" | "place" | "wardrobe" | "object";
  text: string;
  need: string;
  continuity: string;
  shotIds: string[];
  motion: "still" | "motion" | "both";
  relation: string;
  relationNote: string;
  lettering: boolean;
  multiPerson: boolean;
  chosen: boolean;
  chosenId: string | null;
  assignment: "selected" | "partial" | "none";
};

type Group = { id: "cast" | "environment" | "wardrobe" | "props" | "graphics"; label: string; rows: Requirement[] };

type Inspection = {
  shotIds: string[];
  stillOrMotion: string;
  limits: string[];
  recipe: { id: string; version: string; fingerprint: string; modelIds: string[]; why: string } | null;
  references: Array<{ key: string; source: string; id: string; label: string }>;
  dropped?: Array<{ source: string; id: string; why: string }>;
  prompt: string;
  negative: string;
  negativeSupported: boolean;
  seed: number | null;
  resolution: { width: number; height: number };
  values: Record<string, unknown>;
};

type PictureCard = {
  shotIds: string[];
  intent: string;
  framing: string;
  stillOrMotion: string;
  status: "not-generated" | "awaiting-review" | "approved" | "rejected" | "stale";
  action?: "generate" | "regenerate" | "create-reference" | "review" | "none";
  blocked?: string | null;
  imageFile: string | null;
  promptId?: string | null;
  history: Array<{ takeId: string; at: string; recipeId: string | null; seed: number | null; promptId?: string | null }>;
  inspection: Inspection | null;
};

type Offer = {
  kind: "actor" | "location" | "wardrobe" | "prop";
  approved: Array<{ id: string; why: string }>;
  awaiting: Array<{ id: string; why: string }>;
  held: string[];
  rejected: string[];
  missing: boolean;
  note: string;
};

function tabIndex(key: string, current: number, count: number): number | null {
  if (key === "ArrowRight") return (current + 1) % count;
  if (key === "ArrowLeft") return (current - 1 + count) % count;
  if (key === "Home") return 0;
  if (key === "End") return count - 1;
  return null;
}

const KIND: Record<Requirement["kind"], Offer["kind"]> = { person: "actor", place: "location", wardrobe: "wardrobe", object: "prop" };
const CLEAR: Record<Exclude<Group["id"], "graphics">, "person" | "place" | "wardrobe" | "object"> = { cast: "person", environment: "place", wardrobe: "wardrobe", props: "object" };
const STATUS: Record<PictureCard["status"], string> = {
  "not-generated": "Not generated",
  "awaiting-review": "Awaiting review",
  approved: "Approved",
  rejected: "Rejected",
  stale: "Stale",
};

type RoleNote = { id: string; kind: string; text: string; shotIds: string[]; standing: string; libraryId: string | null; reason: string; by: string; ownerOverride: boolean };

/**
 * Resource review, one card per picture, and the motion handoff.
 * Opening this panel does not search, assign, generate, or approve.
 */
export function PreparationPanel({
  projectId,
  handedOff,
  groups,
  pictures,
  preparation,
  modelWaiting,
  reserveUsd,
  recoverable,
  openError = "",
  replaceNote = "",
  motionHandoff,
  productionTab,
  onSelectTab,
  busy,
  onAction,
}: {
  projectId: string;
  handedOff: boolean;
  groups: Group[];
  pictures: PictureCard[];
  preparation: { stale: boolean; modelId: string | null; roles: RoleNote[] } | null;
  modelWaiting: boolean;
  reserveUsd?: number;
  recoverable: { shotIds: string[]; sceneId: string } | null;
  openError?: string;
  replaceNote?: string;
  motionHandoff: { handed: number; waiting: number; reasons?: string[] };
  productionTab: ProductionTab;
  onSelectTab: (tab: ProductionTab) => void;
  busy: boolean;
  onAction: (body: unknown) => Promise<void>;
}) {
  const [offers, setOffers] = useState<Record<string, Offer>>({});
  const [offerError, setOfferError] = useState("");
  const [pendingPicture, setPendingPicture] = useState("");
  const [failed, setFailed] = useState<Record<string, string>>({});
  const [selectedPicture, setSelectedPicture] = useState<string | null>(null);
  const [inspecting, setInspecting] = useState(false);
  function choosePicture(step: number | string) {
    if (pictures.length === 0) return;
    const index = pictures.findIndex((picture) => picture.shotIds.join(",") === selectedPicture);
    const current = index < 0 ? -1 : index;
    const next = step === "Home" ? 0 : step === "End" ? pictures.length - 1 : step === "ArrowLeft" || step === -1 ? Math.max(0, current - 1) : Math.min(pictures.length - 1, current + 1);
    setInspecting(false);
    setSelectedPicture(pictures[next]!.shotIds.join(","));
  }
  useEffect(() => {
    if (!inspecting) return;
    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === "Escape") setInspecting(false);
    }
    window.addEventListener("keydown", closeOnEscape);
    document.getElementById("picture-preview-close")?.focus();
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [inspecting]);

  async function findMatches(requirement: Requirement) {
    setOfferError("");
    const response = await fetch(`/api/projects/${projectId}/youtube-shorts/story`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ action: "offer", kind: KIND[requirement.kind], query: requirement.text }),
    });
    const payload = await response.json() as Offer & { error?: string };
    if (!response.ok) {
      setOfferError(payload.error ?? "The library could not be searched.");
      return;
    }
    setOffers((current) => ({ ...current, [requirement.id]: payload }));
  }

  async function act(picture: PictureCard, body: unknown) {
    const key = picture.shotIds.join(",");
    setPendingPicture(key);
    setFailed((current) => ({ ...current, [key]: "" }));
    try {
      await onAction(body);
    } catch (cause) {
      setFailed((current) => ({ ...current, [key]: cause instanceof Error ? cause.message : "The picture was not saved." }));
    } finally {
      setPendingPicture("");
    }
  }

  if (!handedOff) {
    return <p className="text-sm text-zinc-400">Accept the visual direction before preparation can begin.</p>;
  }

  const counts = pictures.reduce((sum, picture) => ({ ...sum, [picture.status]: (sum[picture.status] ?? 0) + 1 }), {} as Partial<Record<PictureCard["status"], number>>);
  const tabs: Array<{ id: ProductionTab; label: string }> = [
    ...groups.map((group) => ({ id: group.id, label: group.label })),
    { id: "storyboard", label: "Storyboard" },
    { id: "readiness", label: "Readiness" },
  ];
  const selected = tabs.some((tab) => tab.id === productionTab) ? productionTab : "storyboard";
  const selectedIndex = Math.max(0, tabs.findIndex((tab) => tab.id === selected));
  const activeGroup = groups.find((group) => group.id === selected) ?? null;
  const activePicture = pictures.find((picture) => picture.shotIds.join(",") === selectedPicture) ?? pictures[0] ?? null;

  return (
    <div className="space-y-4">
      <p className="text-sm text-zinc-400">The visual direction is accepted. That does not approve resources, images, clips, or the finished film. Changing tabs does not search the library or start a job.</p>
      <div role="tablist" aria-label="Production Manager" className="flex gap-1 overflow-x-auto" onKeyDown={(event) => {
        const next = tabIndex(event.key, selectedIndex, tabs.length);
        if (next === null) return;
        event.preventDefault();
        const tab = tabs[next]!;
        onSelectTab(tab.id);
        requestAnimationFrame(() => document.getElementById(`production-tab-${tab.id}`)?.focus());
      }}>
        {tabs.map((tab) => (
          <button key={tab.id} type="button" role="tab" id={`production-tab-${tab.id}`} aria-selected={tab.id === selected} aria-controls={`production-panel-${tab.id}`} tabIndex={tab.id === selected ? 0 : -1} className={`h-8 shrink-0 rounded-md border px-3 text-xs focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brass-400 ${tab.id === selected ? "border-brass-500 bg-ink-900 text-brass-300" : "border-transparent text-zinc-400 hover:bg-ink-800 hover:text-zinc-100"}`} onClick={() => { setInspecting(false); onSelectTab(tab.id); }}>{tab.label}</button>
        ))}
      </div>
      <div role="tabpanel" id={`production-panel-${selected}`} aria-labelledby={`production-tab-${selected}`} className="space-y-3">
        {offerError ? <p className="text-sm text-red-300">{offerError}</p> : null}
        {replaceNote ? <p className="text-sm text-amber-200">{replaceNote}</p> : null}
        {activeGroup ? <GroupRows group={activeGroup} offers={offers} busy={busy} onFind={findMatches} onAction={onAction} /> : null}
        {selected === "storyboard" ? (
          <>
            <div className="flex flex-wrap items-center gap-2">
              <p className="text-sm text-zinc-400">{pictures.length} {pictures.length === 1 ? "picture" : "pictures"}. One still covers every shot named on the card.</p>
              <button type="button" className="btn-secondary h-8 px-3 text-xs" disabled={busy || !handedOff} onClick={() => void onAction({ action: "prepare" })}>Prepare storyboard</button>
              {modelWaiting ? <button type="button" className="btn-secondary h-8 px-3 text-xs" disabled={busy} onClick={() => void onAction({ action: "prepare", confirmModel: true })}>Run preparation reasoning{typeof reserveUsd === "number" ? ` (about $${reserveUsd.toFixed(2)})` : ""}</button> : null}
              {recoverable ? <button type="button" className="btn-secondary h-8 px-3 text-xs" disabled={busy} onClick={() => void onAction({ action: "adopt-picture" })}>Adopt recovered picture {recoverable.shotIds.join(", ")}</button> : null}
            </div>
            <div className="flex items-center gap-2">
              <button type="button" className="btn-secondary h-8 px-2 text-xs" aria-label="Previous picture" onClick={() => choosePicture(-1)}>Previous</button>
              <div role="listbox" aria-label="Storyboard" tabIndex={0} className="flex min-w-0 flex-1 gap-2 overflow-x-auto" onKeyDown={(event) => { if (event.key === "ArrowLeft" || event.key === "ArrowRight" || event.key === "Home" || event.key === "End") { event.preventDefault(); choosePicture(event.key); } }}>
                {pictures.map((picture) => {
                  const key = picture.shotIds.join(",");
                  const running = pendingPicture === key;
                  const error = failed[key] ?? "";
                  const status = running ? "Generating" : error ? "Failed" : STATUS[picture.status];
                  const chosen = activePicture?.shotIds.join(",") === key;
                  return (
                    <button key={key} type="button" role="option" aria-selected={chosen} className={`w-36 shrink-0 rounded-lg border p-1.5 text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brass-400 ${chosen ? "border-brass-400 bg-ink-900" : "border-ink-700 hover:border-ink-500"}`} onClick={() => { setInspecting(false); setSelectedPicture(key); }}>
                      {picture.imageFile ? <img src={`/api/projects/${projectId}/media/${picture.imageFile}`} alt="" className="aspect-[9/16] w-full rounded object-contain" /> : <div className="grid aspect-[9/16] place-items-center rounded bg-ink-800 text-[11px] text-zinc-500">No image yet</div>}
                      <span className="mt-1 block truncate text-xs font-medium text-zinc-100">{picture.shotIds.join(", ")}</span>
                      <span className="block truncate text-[11px] text-zinc-400">{status}</span>
                    </button>
                  );
                })}
              </div>
              <button type="button" className="btn-secondary h-8 px-2 text-xs" aria-label="Next picture" onClick={() => choosePicture(1)}>Next</button>
            </div>
            {activePicture ? (
              <article className="rounded-lg border border-ink-700 p-3 text-sm">
                <h4 className="font-medium text-zinc-100">{activePicture.shotIds.join(", ")} · {activePicture.stillOrMotion} · {STATUS[activePicture.status]}</h4>
                {activePicture.imageFile ? (
                  <div className="mt-2 flex items-end gap-3">
                    <img src={`/api/projects/${projectId}/media/${activePicture.imageFile}`} alt="" className="aspect-[9/16] w-40 rounded border border-ink-700 object-contain" />
                    <button type="button" className="btn-secondary h-8 px-3 text-xs" onClick={() => setInspecting(true)}>View this image</button>
                  </div>
                ) : null}
                <p className="mt-2 text-zinc-200">{activePicture.intent}</p>
                <p className="text-zinc-400">{activePicture.framing}</p>
                <PictureResources picture={activePicture} groups={groups} />
                {failed[activePicture.shotIds.join(",")] ? <p className="text-red-300">{failed[activePicture.shotIds.join(",")]}</p> : null}
                <PictureRoles picture={activePicture} roles={preparation?.roles ?? []} />
                {activePicture.inspection?.limits.some((limit) => limit.startsWith("Confirm the label box")) ? <LabelBoxForm shotIds={activePicture.shotIds} busy={busy} onAction={onAction} /> : null}
                <PictureAction picture={activePicture} groups={groups} offers={offers} busy={busy || pendingPicture === activePicture.shotIds.join(",")} onAct={(body) => act(activePicture, body)} />
                <button type="button" className="btn-secondary mt-2 h-8 px-3 text-xs" disabled={busy} onClick={() => void onAction({ action: "inspect-picture", shotIds: activePicture.shotIds })}>Inspect in ComfyUI</button>
                {openError ? <p className="mt-1 text-sm text-amber-200">{openError}</p> : null}
                {activePicture.promptId ? <p className="mt-1 text-xs text-zinc-500">ComfyUI prompt {activePicture.promptId}</p> : null}
                <details className="mt-2">
                  <summary className="cursor-pointer text-xs text-zinc-400">Prompt and workflow</summary>
                  <PlanDetails projectId={projectId} picture={activePicture} />
                </details>
              </article>
            ) : <p className="text-sm text-zinc-400">Select a picture to review its framing and prepare one still.</p>}
            {inspecting && activePicture?.imageFile ? (
              <div className="fixed inset-0 z-50 grid place-items-center bg-ink-950/80 p-6" role="dialog" aria-modal="true" aria-label="Picture preview" onClick={() => setInspecting(false)}>
                <button id="picture-preview-close" type="button" className="btn-secondary absolute right-6 top-6 h-8 px-3 text-xs" onClick={() => setInspecting(false)}>Close</button>
                <img src={`/api/projects/${projectId}/media/${activePicture.imageFile}`} alt="" className="max-h-[85vh] w-auto rounded border border-brass-500 object-contain" onClick={(event) => event.stopPropagation()} />
              </div>
            ) : null}
          </>
        ) : null}
        {selected === "readiness" ? (
          <>
            <p className="text-sm text-zinc-300">{pictures.length} pictures. {counts["not-generated"] ?? 0} not generated. {counts["awaiting-review"] ?? 0} awaiting review. {counts.approved ?? 0} approved. {counts.stale ?? 0} stale. {counts.rejected ?? 0} rejected.</p>
            <p className="text-sm text-zinc-300">Motion pictures waiting for an approved still: {motionHandoff.waiting}. Handed to Motion: {motionHandoff.handed}. Motion is not complete.</p>
            {(motionHandoff.reasons ?? []).map((reason) => <p key={reason} className="text-sm text-amber-200">{reason}</p>)}
            <button type="button" className="btn-secondary h-8 px-3 text-xs" disabled={busy} onClick={() => void onAction({ action: "hand-motion" })}>Hand approved motion stills to Motion</button>
          </>
        ) : null}
      </div>
    </div>
  );
}

function GroupRows({ group, offers, busy, onFind, onAction }: { group: Group; offers: Record<string, Offer>; busy: boolean; onFind: (row: Requirement) => Promise<void>; onAction: (body: unknown) => Promise<void> }) {
  const seen = new Set<string>();
  const rows = group.rows.flatMap((row) => {
    if (row.assignment === "selected" && row.chosenId) {
      if (seen.has(row.chosenId)) return [];
      seen.add(row.chosenId);
      const shared = group.rows.filter((item) => item.assignment === "selected" && item.chosenId === row.chosenId);
      return [{ ...row, shotIds: [...new Set(shared.flatMap((item) => item.shotIds))], text: shared.map((item) => item.text).join(" · ") }];
    }
    return [row];
  });
  return (
    <ul className="mt-3 space-y-3">
      {rows.map((row) => {
        const offer = offers[row.id];
        return (
          <li key={row.id} className="border-t border-ink-800 pt-2">
            <p className="text-zinc-200">{row.text}</p>
            <p className="text-xs text-zinc-500">{row.shotIds.join(", ")} · {row.motion === "both" ? "still and motion" : row.motion} · {row.assignment === "selected" ? `Selected ${row.chosenId}` : row.assignment === "partial" ? "Selected on some of these shots" : row.relation === "unresolved" ? "Unresolved" : "Not reviewed"}</p>
            {row.relationNote ? <p className="text-xs text-amber-200">{row.relationNote}</p> : null}
            {row.lettering ? <p className="text-xs text-zinc-400">Exact lettering uses the text card, not the image model.</p> : null}
            {group.id !== "graphics" && row.assignment === "none" ? <button type="button" className="btn-secondary mt-2 h-8 px-3 text-xs" disabled={busy} onClick={() => void onFind(row)}>Find matches</button> : null}
            {group.id !== "graphics" && row.assignment !== "none" ? <ClearAssignment groupId={group.id} shotIds={row.shotIds} busy={busy} onAction={onAction} /> : null}
            {offer ? <OfferList requirement={row} offer={offer} busy={busy} onAction={onAction} /> : null}
          </li>
        );
      })}
    </ul>
  );
}

function ClearAssignment({ groupId, shotIds, busy, onAction }: { groupId: Exclude<Group["id"], "graphics">; shotIds: string[]; busy: boolean; onAction: (body: unknown) => Promise<void> }) {
  return <button type="button" className="btn-secondary mt-2 h-8 px-3 text-xs" disabled={busy} onClick={() => void onAction({ action: "assign", shotIds, clear: CLEAR[groupId] })}>Clear this assignment</button>;
}

function OfferList({ requirement, offer, busy, onAction }: { requirement: Requirement; offer: Offer; busy: boolean; onAction: (body: unknown) => Promise<void> }) {
  return (
    <div className="mt-2 space-y-1">
      {offer.approved.map((pick) => (
        <p key={pick.id} className="flex flex-wrap items-center gap-2 text-zinc-200">
          <span>{pick.id}. {pick.why}</span>
          <button type="button" className="btn-secondary h-7 px-2 text-xs" disabled={busy} onClick={() => void onAction({ action: "accept", kind: offer.kind, id: pick.id, shotIds: requirement.shotIds, role: requirement.text.slice(0, 80) })}>Use this match</button>
        </p>
      ))}
      {offer.awaiting.map((pick) => (
        <p key={pick.id} className="flex flex-wrap items-center gap-2 text-amber-200">
          <span>{pick.id} is waiting for approval. It cannot be a generation input.</span>
          <button type="button" className="btn-secondary h-7 px-2 text-xs" disabled={busy} onClick={() => void onAction({ action: "review-asset", kind: offer.kind, id: pick.id, decision: "approved", by: "Owner" })}>Approve</button>
          <button type="button" className="btn-secondary h-7 px-2 text-xs" disabled={busy} onClick={() => void onAction({ action: "review-asset", kind: offer.kind, id: pick.id, decision: "rejected", by: "Owner" })}>Reject</button>
          {offer.kind !== "actor" ? <button type="button" className="btn-secondary h-7 px-2 text-xs" disabled={busy} onClick={() => void onAction({ action: "replace-asset", kind: offer.kind, id: pick.id })}>Replace and render a new file</button> : null}
        </p>
      ))}
      {offer.held.map((id) => <p key={id} className="text-amber-200">{id} is held. It was not offered as a substitute.</p>)}
      {offer.rejected.map((id) => <p key={id} className="text-amber-200">{id} is rejected.</p>)}
      {offer.missing ? <p className="text-zinc-400">{offer.note || "No library resource matches. Nothing else was substituted."}</p> : null}
    </div>
  );
}

function rowsFor(picture: PictureCard, groups: Group[]): Requirement[] {
  return dedupeById(groups.flatMap((group) => group.rows).filter((row) => row.shotIds.some((id) => picture.shotIds.includes(id))));
}

function PictureAction({ picture, groups, offers, busy, onAct }: { picture: PictureCard; groups: Group[]; offers: Record<string, Offer>; busy: boolean; onAct: (body: unknown) => Promise<void> }) {
  const decision = pictureDecision(picture.status, rowsFor(picture, groups), offers, picture.inspection?.limits ?? []);
  const label = decision.action === "create-reference" ? "Create the missing reference" : decision.action === "generate" ? "Generate this picture" : "Regenerate this picture";
  return (
    <div className="mt-2 space-y-2">
      {decision.notes.map((note) => <p key={note.id} className="text-amber-200">{note.text}</p>)}
      {decision.action === "none" && picture.status !== "approved" && decision.blocked && !decision.notes.some((note) => note.text === decision.blocked) ? <p className="text-amber-200">{decision.blocked}</p> : null}
      {picture.blocked && picture.action === "none" && picture.blocked !== decision.blocked && !decision.notes.some((note) => note.text === picture.blocked) ? <p className="text-amber-200">{picture.blocked}</p> : null}
      {picture.status === "approved" ? <p className="text-zinc-300">This still is approved for the current visual revision.</p> : null}
      {decision.action === "review" ? (
        <div className="flex flex-wrap gap-2">
          <button type="button" className="btn-secondary h-8 px-3 text-xs" disabled={busy} onClick={() => void onAct({ action: "review-picture", shotIds: picture.shotIds, decision: "approve", by: "Owner" })}>Approve this picture</button>
          <button type="button" className="btn-secondary h-8 px-3 text-xs" disabled={busy} onClick={() => void onAct({ action: "review-picture", shotIds: picture.shotIds, decision: "reject", by: "Owner" })}>Reject this picture</button>
        </div>
      ) : null}
      {decision.action === "create-reference" ? (
        <button type="button" className="btn-secondary h-8 px-3 text-xs" disabled={busy} onClick={() => void onAct({ action: "create-reference", shotIds: picture.shotIds })}>Create the missing reference</button>
      ) : null}
      {decision.action === "generate" || decision.action === "regenerate" ? (
        <button type="button" className="btn-secondary h-8 px-3 text-xs" disabled={busy} onClick={() => void onAct({ action: "generate-picture", shotIds: picture.shotIds, regenerate: decision.action !== "generate", createMissing: decision.createMissing })}>
          {label}
        </button>
      ) : null}
    </div>
  );
}

function PictureResources({ picture, groups }: { picture: PictureCard; groups: Group[] }) {
  const named = groups.map((group) => {
    const rows = group.rows.filter((row) => row.shotIds.some((id) => picture.shotIds.includes(id)));
    if (rows.length === 0) return null;
    return `${group.label}: ${rows.map((row) => row.chosenId ? `${row.text} (${row.chosenId})` : `${row.text} is not selected`).join("; ")}`;
  }).filter((line): line is string => Boolean(line));
  if (named.length === 0) return null;
  return <div className="mt-2 space-y-1 text-xs text-zinc-300">{named.map((line) => <p key={line}>{line}</p>)}</div>;
}

function LabelBoxForm({ shotIds, busy, onAction }: { shotIds: string[]; busy: boolean; onAction: (body: unknown) => Promise<void> }) {
  const [box, setBox] = useState({ xFrac: 0.18, yFrac: 0.62, wFrac: 0.64, hFrac: 0.08 });
  const field = (key: keyof typeof box, label: string) => (
    <label key={key} className="text-xs text-zinc-400">{label}
      <input className="ml-1 w-16 rounded border border-ink-700 bg-ink-900 px-1 py-0.5 text-zinc-100" type="number" min={0} max={1} step={0.01} value={box[key]} onChange={(event) => setBox((current) => ({ ...current, [key]: Number(event.target.value) }))} />
    </label>
  );
  return (
    <form className="mt-2 flex flex-wrap items-end gap-2" onSubmit={(event) => { event.preventDefault(); void onAction({ action: "confirm-label", shotIds, box }); }}>
      <p className="w-full text-xs text-zinc-400">Confirm the label box as fractions of the output frame.</p>
      {field("xFrac", "X")}
      {field("yFrac", "Y")}
      {field("wFrac", "Width")}
      {field("hFrac", "Height")}
      <button type="submit" className="btn-secondary h-8 px-3 text-xs" disabled={busy}>Confirm label box</button>
    </form>
  );
}

function PictureRoles({ picture, roles }: { picture: PictureCard; roles: RoleNote[] }) {
  const rows = roles.filter((role) => role.shotIds.some((id) => picture.shotIds.includes(id)));
  if (rows.length === 0) return null;
  return (
    <div className="mt-2 space-y-1 text-xs text-zinc-300">
      {rows.map((role) => <p key={role.id}>{role.kind}: {role.text}. {role.ownerOverride ? "Owner override." : role.standing} {role.libraryId ? `· ${role.libraryId}` : ""} {role.reason}</p>)}
    </div>
  );
}

function PlanDetails({ projectId, picture }: { projectId: string; picture: PictureCard }) {
  const plan = picture.inspection;
  if (!plan?.recipe) return <p className="mt-2 text-zinc-400">The compiler has not prepared a workflow for this picture.</p>;
  const parameters = Object.entries(plan.values).filter(([key]) => key !== "prompt" && key !== "negative");
  return (
    <div className="mt-2 space-y-1 text-zinc-300">
      <p>Prepared for Generate. This recipe is not saved until you generate.</p>
      <p>Workflow {plan.recipe.id} {plan.recipe.version}. Model {plan.recipe.modelIds.join(", ") || "not named"}.</p>
      <p className="text-xs text-zinc-500">{plan.recipe.why} Fingerprint {plan.recipe.fingerprint}.</p>
      <p>Resolution {plan.resolution.width}×{plan.resolution.height}. Seed {plan.seed ?? "chosen when the job runs"}.</p>
      {parameters.length ? <p className="text-xs text-zinc-400">{parameters.map(([key, value]) => `${key} ${String(value)}`).join(" · ")}</p> : null}
      <p>{plan.prompt || "No compiled prompt yet."}</p>
      {plan.negativeSupported ? <p>Negative: {plan.negative || "empty"}</p> : <p className="text-xs text-zinc-500">This recipe has no negative prompt.</p>}
      {plan.references.length ? <p className="text-xs text-zinc-400">Filled slots: {plan.references.map((ref) => `${ref.key} ${ref.label || ref.id}`).join("; ")}</p> : <p className="text-xs text-zinc-500">No image slot is filled.</p>}
      {plan.dropped?.length ? <p className="text-xs text-amber-200">Blocked slots: {plan.dropped.map((ref) => `${ref.source} ${ref.id} (${ref.why})`).join("; ")}</p> : null}
      {picture.history.length ? <ul className="text-xs text-zinc-400">{picture.history.map((item) => <li key={item.takeId}>{item.takeId} · {item.recipeId ?? "no recipe"} · seed {item.seed ?? "none"} · {item.at}</li>)}</ul> : <p className="text-xs text-zinc-500">No generation record yet.</p>}
      <a className="text-brass-300 hover:underline" href={`/projects/${projectId}/shots/${picture.shotIds[0]}/inspect`}>Saved shot record</a>
    </div>
  );
}
