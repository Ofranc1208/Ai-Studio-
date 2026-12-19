"use client";

import { useEffect, useRef, useState } from "react";
import { PreparationPanel } from "./preparation-panel";
import { createProductionRead } from "./story-read";
import type { ProductionTab } from "./youtube-shorts-workspace-files/types";
import { reviewingVisualProposal } from "./youtube-shorts-workspace-files/status";

export type ShortPanel = "visual" | "production" | "motion" | "final";

type StoryShot = {
  id: string;
  order: number;
  beat: string;
  durationS: number;
  clipS: number | null;
  technique: string;
  lineIds: string[];
  onScreenText: string;
  imagePrompt: string;
  motionPrompt: string;
  motionWarning?: string;
  notes: string;
  actorId: string | null;
  setId: string | null;
  propIds: string[];
  hasMedia: boolean;
  imageStatus: string;
};

type StoryView = {
  mock: boolean;
  fresh: boolean;
  publicationBlocked: boolean;
  approval: { status: string; reason?: string };
  lines: Array<{ id: string; narration: string; authorizationIds: string[] }>;
  beats: Array<{ id: string; purpose: string; question: string; reveal: string; withhold: string; lineIds: string[] }>;
  shots: StoryShot[];
  cuts: Array<{ shotId: string; inS: number; durationS: number; text: string; overCut?: boolean }>;
  animatic?: { kind: string; voiceReady: boolean; stillReady: boolean; note: string };
  spokenS: number;
  timelineS: number;
  maxCutS: number;
  targetS: number;
  headline: string;
  storyTitle: string;
  props: Array<{ id: string; name: string }>;
  cast: Array<{ actorId: string }>;
  requirements?: Array<{ id: string; kind: "person" | "place" | "wardrobe" | "object"; text: string; need: string; continuity: string; shotIds: string[]; motion: "still" | "motion" | "both"; relation: string; relationNote: string; lettering: boolean; multiPerson: boolean; chosen: boolean; chosenId: string | null; assignment: "selected" | "partial" | "none" }>;
  groups?: Array<{ id: "cast" | "environment" | "wardrobe" | "props" | "graphics"; label: string; rows: NonNullable<StoryView["requirements"]> }>;
  pictures?: Array<{ shotIds: string[]; intent: string; framing: string; stillOrMotion: string; status: "not-generated" | "awaiting-review" | "approved" | "rejected" | "stale"; action?: "generate" | "regenerate" | "create-reference" | "review" | "none"; blocked?: string | null; imageFile: string | null; history: Array<{ takeId: string; at: string; recipeId: string | null; seed: number | null }>; inspection: { shotIds: string[]; stillOrMotion: string; limits: string[]; recipe: { id: string; version: string; fingerprint: string; modelIds: string[]; why: string } | null; references: Array<{ key: string; source: string; id: string; label: string }>; prompt: string; negative: string; negativeSupported: boolean; seed: number | null; resolution: { width: number; height: number }; values: Record<string, unknown> } | null }>;
  motionHandoff?: { handed: number; waiting: number; reasons?: string[] };
  modelWaiting?: boolean;
  reserveUsd?: number;
  preparation?: { stale: boolean; modelId: string | null; roles: Array<{ id: string; kind: string; text: string; shotIds: string[]; standing: string; libraryId: string | null; reason: string; by: string; ownerOverride: boolean }> } | null;
  recoverable?: { shotIds: string[]; sceneId: string } | null;
  openError?: string;
  replaceNote?: string;
  hand?: { handed: string[]; waiting: string[] };
  visualProposal?: {
    fresh: boolean;
    staleReason: string | null;
    applied?: boolean;
    handedOff?: boolean;
    representation: string;
    proposal: { pictures: Array<{ beatId: string; shotIds: string[]; intent: string; framing: string; stillOrMotion: string; person: string; place: string; wardrobe: string; object: string; personNeed: string; placeNeed: string; wardrobeNeed: string; objectNeed: string }> };
  } | null;
  error?: string;
};

type ActorCard = { id: string; name: string; master: string | null; approval: string };

async function postStory(projectId: string, body: unknown): Promise<StoryView> {
  const response = await fetch(`/api/projects/${projectId}/youtube-shorts/story`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  const payload = await response.json() as StoryView & { error?: string };
  if (!response.ok) throw new Error(payload.error ?? "The story was not saved.");
  return payload;
}

/**
 * Script, scene board, resources, prompts, generation status, and timeline.
 * Reads the project. A mock is labeled. This component never starts a GPU job.
 */
export function ShortsProduction({ projectId, panel, productionTab = "storyboard", onSelectTab, onChanged }: { projectId: string; panel: ShortPanel; productionTab?: ProductionTab; onSelectTab?: (tab: ProductionTab) => void; onChanged?: () => void }) {
  const readerRef = useRef<ReturnType<typeof createProductionRead<StoryView>> | null>(null);
  if (!readerRef.current) readerRef.current = createProductionRead(fetch);
  const reader = readerRef.current;
  const [snap, setSnap] = useState(() => reader.snapshot());
  const [actors, setActors] = useState<ActorCard[]>([]);
  const [saveError, setSaveError] = useState("");
  const [busy, setBusy] = useState(false);
  const story = snap.projectId === projectId ? snap.story : null;
  const error = saveError || (snap.projectId === projectId ? snap.error : "");

  useEffect(() => reader.subscribe(() => setSnap(reader.snapshot())), [reader]);

  useEffect(() => {
    let gone = false;
    setSaveError("");
    reader.open(projectId);
    void fetch("/api/actors/directory").then(async (response) => {
      if (!response.ok || gone) return;
      const body = await response.json() as { actors?: ActorCard[] };
      if (!gone) setActors(body.actors ?? []);
    }).catch(() => undefined);
    return () => {
      gone = true;
      reader.cancel();
    };
  }, [projectId, reader]);

  async function run(body: unknown) {
    setBusy(true);
    setSaveError("");
    try {
      const saved = await postStory(projectId, body);
      if (reader.snapshot().projectId === projectId) reader.replace(saved);
      onChanged?.();
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : "The story was not saved.";
      setSaveError(message);
      throw cause instanceof Error ? cause : new Error(message);
    } finally {
      setBusy(false);
    }
  }

  if (!story) return <p className="text-sm text-zinc-400">{error || "Reading the story…"}</p>;

  const productionOpen = story.approval.status === "approved" && !story.mock;

  const actorName = (id: string | null) => actors.find((actor) => actor.id === id)?.name ?? id ?? "No person";
  const actorImage = (id: string | null) => actors.find((actor) => actor.id === id)?.master ?? null;

  return (
    <div className="space-y-4">
      {story.mock ? <p className="rounded-lg border border-amber-400/40 bg-amber-400/10 px-3 py-2 text-sm text-amber-100">Mock draft. These lines are not a production script and cannot be approved until you replace them.</p> : null}
      {story.publicationBlocked ? <p className="text-sm text-amber-200">Publication is blocked. The story text is kept, and a finished video cannot be approved.</p> : null}
      <p className="text-sm text-zinc-400">Spoken about {story.spokenS}s. Timeline {story.timelineS}s. No cut longer than {story.maxCutS}s. This first Short aims at about {story.targetS}s. Title: {story.storyTitle || "Untitled"}. YouTube headline: {story.headline || "Not set"}.</p>
      {error ? <p className="text-sm text-red-300" role="alert">{error}</p> : null}

      {!productionOpen ? (
        <section className="panel space-y-2 p-4">
          <h3 className="text-sm font-semibold text-zinc-50">Waiting for an approved spoken story</h3>
          <p className="text-sm text-zinc-400">This department stays closed until the spoken story is approved. A mock cannot open it. Nothing here starts a generation.</p>
          {story.shots.length ? <p className="text-sm text-zinc-300">{story.shots.length} existing shots stay on the project and can be read below.</p> : null}
        </section>
      ) : null}

      {panel === "visual" && (productionOpen || story.shots.length > 0) ? (
        <section className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-zinc-50">Scene board</h3>
            {productionOpen && reviewingVisualProposal(story.visualProposal) ? (
              <div className="flex flex-wrap gap-2">
                <button type="button" className="btn-secondary h-9 px-3 text-xs" disabled={busy} onClick={() => void run({ action: "visual" }).catch(() => undefined)}>Regenerate visual direction</button>
                <button type="button" className="btn-secondary h-9 px-3 text-xs" disabled={busy} onClick={() => void run({ action: "apply-plan", kind: "visual", decision: "approve", by: "Owner", proposal: story.visualProposal?.proposal }).catch(() => undefined)}>Approve & apply visual direction</button>
              </div>
            ) : null}
          </div>
          <p className="text-sm text-zinc-400">Opening this step does not write a proposal and does not approve one. {story.visualProposal?.representation ?? "One picture can cover several cuts. That is one held picture."}</p>
          {story.visualProposal?.staleReason ? <p className="text-sm text-amber-200">{story.visualProposal.staleReason} Generate again before applying.</p> : null}
          {story.visualProposal ? (
            <ul className="space-y-2">
              {story.visualProposal.proposal.pictures.map((picture) => (
                <li key={`${picture.beatId}-${picture.shotIds.join("-")}`} className="panel space-y-1 p-3 text-sm">
                  <p className="font-medium text-zinc-100">{picture.shotIds.join(", ")} · {picture.stillOrMotion}</p>
                  <p className="text-zinc-200">{picture.intent}</p>
                  <p className="text-zinc-400">{picture.framing}</p>
                  <p className="text-xs text-zinc-500">Person {picture.personNeed}. Place {picture.placeNeed}. Wardrobe {picture.wardrobeNeed}. Object {picture.objectNeed}.</p>
                </li>
              ))}
            </ul>
          ) : <p className="text-sm text-zinc-400">No visual proposal yet.</p>}
          <div className="grid gap-3 lg:grid-cols-3">
            {story.beats.map((beat) => {
              const beatShots = story.shots.filter((shot) => shot.beat === beat.id);
              const narration = beat.lineIds.map((id) => story.lines.find((line) => line.id === id)?.narration ?? "").join(" ");
              return (
                <article key={beat.id} className="panel space-y-2 p-3">
                  <header className="flex items-baseline justify-between gap-2">
                    <h4 className="text-sm font-semibold text-zinc-50">{beat.purpose || beat.id}</h4>
                    <span className="text-xs text-zinc-500">{beatShots.reduce((sum, shot) => sum + shot.durationS, 0).toFixed(1)}s</span>
                  </header>
                  <p className="text-sm text-zinc-300">{narration || "No spoken line on this beat."}</p>
                  <div className="grid grid-cols-2 gap-2">
                    {beatShots.map((shot) => (
                      <div key={shot.id} className="rounded-lg border border-ink-700 p-2">
                        {actorImage(shot.actorId) ? <img src={actorImage(shot.actorId)!} alt="" className="mb-2 aspect-[9/16] w-full rounded object-cover" /> : <div className="mb-2 grid aspect-[9/16] place-items-center rounded bg-ink-800 text-[11px] text-zinc-500">{shot.hasMedia ? "Media on file" : "No image yet"}</div>}
                        <p className="text-xs text-zinc-200">{shot.id} · {shot.durationS}s · {shot.technique === "still-motion" ? "Still" : shot.technique}</p>
                        {shot.motionWarning ? <p className="text-[11px] text-amber-200">{shot.motionWarning}</p> : null}
                        <p className="text-[11px] text-zinc-500">{actorName(shot.actorId)}</p>
                      </div>
                    ))}
                  </div>
                </article>
              );
            })}
          </div>
          {story.beats.length === 0 ? <p className="text-sm text-zinc-400">Approve a story, then rebuild the outline. Each picture names the shots it covers. Several shots on one picture are one held picture.</p> : null}
        </section>
      ) : null}

      {panel === "production" && (productionOpen || story.shots.length > 0) ? (
        <section className="panel space-y-3 p-4">
          <PreparationPanel projectId={projectId} handedOff={Boolean(story.visualProposal?.handedOff)} groups={story.groups ?? []} pictures={story.pictures ?? []} preparation={story.preparation ?? null} modelWaiting={Boolean(story.modelWaiting)} reserveUsd={story.reserveUsd} recoverable={story.recoverable ?? null} openError={story.openError ?? ""} replaceNote={story.replaceNote ?? ""} motionHandoff={story.motionHandoff ?? { handed: 0, waiting: 0, reasons: [] }} productionTab={productionTab} onSelectTab={onSelectTab ?? (() => undefined)} busy={busy} onAction={run} />
        </section>
      ) : null}

      {panel === "motion" && (productionOpen || story.shots.some((shot) => shot.motionWarning || shot.motionPrompt)) ? (
        <section className="panel space-y-2 p-4 text-sm">
          <h3 className="font-semibold text-zinc-50">Motion notes already on the project</h3>
          {story.shots.map((shot) => (
            <p key={shot.id} className="text-zinc-300">{shot.id}. {shot.motionPrompt || "No motion note."}{shot.motionWarning ? ` ${shot.motionWarning}` : ""}</p>
          ))}
        </section>
      ) : null}

      {panel === "final" && (productionOpen || story.cuts.length > 0) ? (
        <section className="panel space-y-3 p-4">
          <h3 className="text-sm font-semibold text-zinc-50">Timeline</h3>
          <div className="flex flex-wrap gap-1">
            {story.cuts.map((cut, index) => (
              <div key={`${cut.shotId}-${index}`} className="rounded-md border border-brass-500/40 bg-brass-500/10 px-2 py-1 text-xs text-brass-200">
                {index + 1} · {cut.shotId} · {cut.durationS}s
              </div>
            ))}
          </div>
          <p className="text-sm text-zinc-400">{story.animatic?.note} Voice timing replaces these lengths when a voice file is attached.</p>
          {story.cuts.some((cut) => cut.overCut) ? <p className="text-sm text-amber-200">A cut is longer than the maximum. Shorten it before a final render.</p> : null}
          <a className="text-sm text-brass-300 hover:underline" href={`/projects/${projectId}/render`}>Advanced: Open the render step</a>
        </section>
      ) : null}
    </div>
  );
}
