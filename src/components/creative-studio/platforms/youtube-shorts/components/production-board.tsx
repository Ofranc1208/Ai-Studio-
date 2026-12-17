"use client";

import { useEffect, useState } from "react";

export type ShortStep = "brief" | "script" | "scenes" | "resources" | "prompts" | "generate" | "timeline";

export const SHORT_STEPS: Array<{ id: ShortStep; label: string }> = [
  { id: "brief", label: "Content brief" },
  { id: "script", label: "Script" },
  { id: "scenes", label: "Scenes" },
  { id: "resources", label: "Resources" },
  { id: "prompts", label: "Prompts" },
  { id: "generate", label: "Generate" },
  { id: "timeline", label: "Timeline" },
];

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
  compiledImage?: string;
  compiledMotion?: string;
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
export function ShortsProduction({ projectId, step }: { projectId: string; step: ShortStep }) {
  const [story, setStory] = useState<StoryView | null>(null);
  const [actors, setActors] = useState<ActorCard[]>([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let gone = false;
    void fetch(`/api/projects/${projectId}/youtube-shorts/story`).then(async (response) => {
      const body = await response.json() as StoryView & { error?: string };
      if (gone) return;
      if (!response.ok) {
        setError(body.error ?? "The story could not be read.");
        return;
      }
      setStory(body);
    }).catch(() => {
      if (!gone) setError("The story could not be read.");
    });
    void fetch("/api/actors/directory").then(async (response) => {
      if (!response.ok || gone) return;
      const body = await response.json() as { actors?: ActorCard[] };
      if (!gone) setActors(body.actors ?? []);
    }).catch(() => undefined);
    return () => { gone = true; };
  }, [projectId]);

  async function run(body: unknown) {
    setBusy(true);
    setError("");
    try {
      setStory(await postStory(projectId, body));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "The story was not saved.");
    } finally {
      setBusy(false);
    }
  }

  if (!story) return <p className="text-sm text-zinc-400">{error || "Reading the story…"}</p>;

  const actorName = (id: string | null) => actors.find((actor) => actor.id === id)?.name ?? id ?? "No person";
  const actorImage = (id: string | null) => actors.find((actor) => actor.id === id)?.master ?? null;

  return (
    <div className="space-y-4">
      {story.mock ? <p className="rounded-lg border border-amber-400/40 bg-amber-400/10 px-3 py-2 text-sm text-amber-100">Mock draft. These lines are not a production script and cannot be approved until you replace them.</p> : null}
      {story.publicationBlocked ? <p className="text-sm text-amber-200">Publication is blocked. The story text is kept, and a finished video cannot be approved.</p> : null}
      <p className="text-sm text-zinc-400">Spoken about {story.spokenS}s. Timeline {story.timelineS}s. No cut longer than {story.maxCutS}s. This first Short aims at about {story.targetS}s. Title: {story.storyTitle || "Untitled"}. YouTube headline: {story.headline || "Not set"}.</p>
      {error ? <p className="text-sm text-red-300" role="alert">{error}</p> : null}

      {step === "script" ? (
        <section className="panel space-y-3 p-4">
          <h3 className="text-sm font-semibold text-zinc-50">Spoken story</h3>
          {story.lines.length === 0 ? <p className="text-sm text-zinc-400">No spoken story yet. A mock draft copies the approved brief into labeled lines so the rest of the path can be checked without a model call.</p> : null}
          {story.lines.map((line) => (
            <label key={line.id} className="block space-y-1">
              <span className="eyebrow">{line.id}</span>
              <textarea className="field min-h-0 w-full text-sm" rows={3} value={line.narration} onChange={(event) => {
                const narration = event.target.value;
                setStory({ ...story, lines: story.lines.map((item) => item.id === line.id ? { ...item, narration } : item) });
              }} />
            </label>
          ))}
          <div className="flex flex-wrap gap-2">
            <button type="button" className="btn-secondary h-10 px-4 text-sm" disabled={busy} onClick={() => void run({ action: "mock" })}>Write mock draft</button>
            <button type="button" className="btn-secondary h-10 px-4 text-sm" disabled={busy} onClick={() => void run({ action: "speak" })}>Write with Luna</button>
            <button type="button" className="btn-secondary h-10 px-4 text-sm" disabled={busy || story.lines.length === 0} onClick={() => void run({ action: "save", lines: story.lines, beats: story.beats })}>Save story</button>
            <button type="button" className="btn-primary h-10 px-4 text-sm" disabled={busy || story.mock} onClick={() => void run({ action: "review", decision: "approve", by: "Owner" })}>Approve story</button>
          </div>
          <p className="text-xs text-zinc-500">Luna, $0.10 ceiling, inside the $1 video cap. A mock cannot be approved. Approval status: {story.approval.status}{story.approval.reason ? ` — ${story.approval.reason}` : ""}.</p>
        </section>
      ) : null}

      {step === "scenes" ? (
        <section className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-zinc-50">Scene board</h3>
            <button type="button" className="btn-secondary h-9 px-3 text-xs" disabled={busy} onClick={() => void run({ action: "outline" })}>Rebuild outline</button>
          </div>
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
          {story.beats.length === 0 ? <p className="text-sm text-zinc-400">Approve a story, then rebuild the outline. Each beat can hold several pictures. Each picture stays within the cut maximum.</p> : null}
        </section>
      ) : null}

      {step === "resources" ? (
        <section className="panel space-y-3 p-4">
          <h3 className="text-sm font-semibold text-zinc-50">Resources already on this project</h3>
          <p className="text-sm text-zinc-400">A shot can stay without a person. Choosing someone uses the cast already on the project. This does not generate an actor, a room, or a prop.</p>
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {story.shots.map((shot) => (
              <li key={shot.id} className="rounded-lg border border-ink-700 p-3 text-sm">
                <p className="font-medium text-zinc-100">{shot.id}</p>
                <label className="mt-2 block space-y-1">
                  <span className="eyebrow">Actor</span>
                  <select className="field h-9 w-full text-sm" value={shot.actorId ?? ""} onChange={(event) => void run({ action: "assign", shotId: shot.id, actorId: event.target.value || null, setId: shot.setId, propIds: shot.propIds })}>
                    <option value="">No person</option>
                    {story.cast.map((member) => <option key={member.actorId} value={member.actorId}>{actorName(member.actorId)}</option>)}
                  </select>
                </label>
                {actorImage(shot.actorId) ? <img src={actorImage(shot.actorId)!} alt="" className="mt-2 h-24 w-16 rounded object-cover" /> : null}
                {shot.propIds.length ? <p className="mt-2 text-xs text-zinc-400">Props: {shot.propIds.join(", ")}</p> : null}
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {step === "prompts" ? (
        <section className="space-y-3">
          {story.shots.map((shot) => (
            <article key={shot.id} className="panel space-y-1 p-4 text-sm">
              <h3 className="font-semibold text-zinc-50">{shot.id}</h3>
              <p className="text-zinc-400">{shot.notes || "No visual note yet."}</p>
              <p className="text-zinc-300">Image: {shot.compiledImage || shot.imagePrompt || "The production compiler writes this when the shot is generated. Nothing has been sent."}</p>
              <p className="text-zinc-300">Motion: {shot.compiledMotion || shot.motionPrompt || "No motion prompt. A still can hold for this cut."}</p>
              <p className="text-xs text-zinc-500">Nothing has been sent to ComfyUI from this screen.</p>
              {shot.motionWarning ? <p className="text-amber-200">{shot.motionWarning}</p> : null}
            </article>
          ))}
        </section>
      ) : null}

      {step === "generate" ? (
        <section className="panel space-y-3 p-4 text-sm">
          <h3 className="font-semibold text-zinc-50">Generation</h3>
          <p className="text-zinc-400">This screen does not start a GPU job. Open the existing inspector to see the recipe, the seed, and the workflow that was actually submitted. ComfyUI stays at 127.0.0.1:8188.</p>
          <a className="text-brass-300 hover:underline" href="http://127.0.0.1:8188" target="_blank" rel="noreferrer">Open ComfyUI</a>
          <ul className="space-y-2">
            {story.shots.map((shot) => (
              <li key={shot.id} className="flex flex-wrap items-center justify-between gap-2">
                <span>{shot.id} · {shot.hasMedia ? "Media on file" : "No media"} · image {shot.imageStatus}</span>
                <a className="text-brass-300 hover:underline" href={`/projects/${projectId}/shots/${shot.id}/inspect`}>Inspect {shot.id}</a>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {step === "timeline" ? (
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
          <a className="text-sm text-brass-300 hover:underline" href={`/projects/${projectId}/render`}>Open the existing render step</a>
        </section>
      ) : null}
    </div>
  );
}
