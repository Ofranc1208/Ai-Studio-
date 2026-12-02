import { readTechnicalReport } from "@/lib/ugc/store";
import type { UgcClip } from "@/lib/ugc/schema";
import { LabReviewForm } from "./review-form";

type Report = {
  video?: { width: number; height: number; frames: number; fps: number; durationS: number } | null;
  audio?: { codec: string; sampleRate: number; channels: number; durationS: number } | null;
  audioTracks?: number;
  correlation?: { lagMs: number; r: number; windows: Array<{ lagMs: number }> } | null;
  final?: { peak: number; clippedSamples: number };
};

/** One take: source vs final, technical report, repro metadata, owner review. */
export async function ClipPanel({ clip }: { clip: UgcClip }) {
  const report = (await readTechnicalReport(clip)) as Report | null;
  const lags = report?.correlation?.windows.map((w) => w.lagMs) ?? [];
  return (
    <article className="rounded-xl border border-ink-700 bg-ink-900 p-5 space-y-4 text-sm">
      <header>
        <h4 className="text-zinc-100 font-medium">{clip.displayName}</h4>
        <p className="text-zinc-500">{clip.id} · {clip.quality.technical.status} · {clip.quality.production.status}</p>
      </header>
      <video controls preload="metadata" src={`/api/ugc/${clip.id}/media/${encodeURIComponent(clip.videoFile)}`} className="w-full max-w-xs rounded-lg bg-black" />
      <div>
        <p className="text-zinc-500">Source take ({clip.takeFile})</p>
        <audio controls preload="none" src={`/api/voices/${clip.voiceId}/media/${encodeURIComponent(clip.takeFile)}`} className="w-full" />
      </div>
      <section>
        <p className="text-zinc-500">Technical report</p>
        {report ? (
          <ul className="text-zinc-300">
            <li>Video: {report.video?.width}×{report.video?.height}, {report.video?.frames} frames @ {report.video?.fps} fps, {report.video?.durationS}s</li>
            <li>Audio: {report.audioTracks} track · {report.audio?.codec} {report.audio?.sampleRate} Hz × {report.audio?.channels} · {report.audio?.durationS}s</li>
            <li>Final vs source: r = {report.correlation?.r} · offset {report.correlation?.lagMs} ms · window lags {lags.length ? `${Math.min(...lags)}..${Math.max(...lags)} ms` : "—"}</li>
            <li>Peak {report.final?.peak} · clipped samples {report.final?.clippedSamples}</li>
          </ul>
        ) : (
          <p className="text-zinc-500">Not measured yet.</p>
        )}
        {clip.quality.technical.failures.length ? (
          <p className="text-red-400">{clip.quality.technical.failures.join("; ")}</p>
        ) : null}
        <p className="text-xs text-zinc-500">Lip articulation is not scored by a machine here; judge it by eye.</p>
      </section>
      <details>
        <summary className="cursor-pointer text-zinc-400">Reproduction metadata</summary>
        <pre className="mt-2 max-h-72 overflow-auto rounded bg-ink-950 p-2 text-xs text-zinc-400">
          {JSON.stringify({ engine: clip.engineId, recipe: clip.recipeId, fingerprint: clip.recipeFingerprint, promptId: clip.promptId, seed: clip.seed, prompt: clip.prompt, negative: clip.negative, ...clip.repro }, null, 2)}
        </pre>
      </details>
      <LabReviewForm id={clip.id} checks={clip.quality.checks} production={clip.quality.production} experimental={clip.experimental} />
    </article>
  );
}
