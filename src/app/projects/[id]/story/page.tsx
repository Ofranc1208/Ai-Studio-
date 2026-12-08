import { DirectorPaste } from "@/components/director-paste";
import { IntelligencePanel } from "@/components/intelligence-panel";
import { ActionButton, PlanEditor, ReviewerField } from "@/components/project-actions";
import { StoryEditor } from "@/components/story-editor";
import { StorySheet } from "@/components/story-sheet";
import { Chip, Empty, StepIntro } from "@/components/ui";
import { storySheet } from "@/lib/projects/story-sheet";
import { scriptChecks } from "@/lib/projects/script-review";
import { scriptText } from "@/lib/projects/story";
import { readVoice } from "@/lib/voices/store";
import { loadProject } from "../data";

async function voiceSeconds(p: Awaited<ReturnType<typeof loadProject>>): Promise<Map<string, number>> {
  const ids = [...new Set(p.shots.map((s) => (s.audio?.kind === "voiceTake" ? s.audio.id : null)).filter((x): x is string => Boolean(x)))];
  const voices = await Promise.all(ids.map(async (id) => {
    try { return await readVoice(id); } catch { return null; }
  }));
  const out = new Map<string, number>();
  for (const voice of voices) {
    if (!voice) continue;
    for (const sample of voice.samples) if (sample.file && typeof sample.durationS === "number") out.set(sample.file, sample.durationS);
  }
  return out;
}

export const dynamic = "force-dynamic";

/** Step 2 · Story: describe the video, get or write the script. Director paste, claims and JSON live under Advanced. */
export default async function StoryPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const p = await loadProject(id);
  const { schema: _s, renders: _r, history: _h, createdAt: _c, updatedAt: _u, ...plan } = p;
  const scriptGate = scriptChecks(p)[0] ?? null;
  const groups = storySheet(p, await voiceSeconds(p));
  return (
    <div>
      <StepIntro step="Step 4 of 7 · Story" title="Describe your video">
        Say what you want to make and press <b className="text-zinc-200">Write the story</b>, or just type or paste your own script. You can change any line afterwards. Next you will turn the script into pictures.
      </StepIntro>
      {scriptGate ? (
        <section className="mb-4 flex flex-wrap items-center gap-3 rounded-xl border border-ink-700 bg-ink-950/60 px-3 py-2.5 text-sm">
          <Chip tone={scriptGate.ok ? "ok" : p.script.approval.status === "rejected" ? "bad" : "warn"}>{scriptGate.ok ? `Script approved by ${p.script.approval.by}` : `Script ${scriptGate.reason?.replace(/_/g, " ")}`}</Chip>
          <span className="text-zinc-500">The final render needs your approval of the script as it is now; changing any line resets it.</span>
          {!scriptGate.ok ? <><ReviewerField /><ActionButton endpoint={`/api/projects/${p.id}/script/review`} body={{ decision: "approve" }} label="Approve script" needsReviewer /><ActionButton endpoint={`/api/projects/${p.id}/script/review`} body={{ decision: "reject" }} label="Reject" needsReviewer /></> : null}
        </section>
      ) : null}
      <StorySheet projectId={p.id} groups={groups} />
      <StoryEditor projectId={p.id} hasShots={p.shots.length > 0} initial={{ topic: p.brief.topic, script: scriptText(p.script.lines), hook: p.brief.hook, notes: p.objective }}>
        <section>
          <h4 className="mb-2 text-sm font-semibold text-zinc-200">Paste from the Director (ChatGPT) or draft blocks</h4>
          <DirectorPaste endpoint={`/api/projects/${p.id}/director`} mode="update" />
        </section>
        <section>
          <h4 className="mb-2 text-sm font-semibold text-zinc-200">Plan in steps (concept, story, scenes, shots, review)</h4>
          <IntelligencePanel projectId={p.id} />
        </section>
        <section>
          <h4 className="mb-2 text-sm font-semibold text-zinc-200">Claims and sources</h4>
          {p.brief.claims.length ? (
            <ul className="space-y-2">
              {p.brief.claims.map((c) => (
                <li key={c.id || c.text} className="rounded-xl border border-ink-700 bg-ink-950/60 px-3 py-2.5 text-sm">
                  <div className="flex items-start justify-between gap-3"><p className="text-zinc-200">{c.id ? <span className="mr-2 text-xs text-zinc-500">{c.id}</span> : null}{c.text}</p><Chip tone={c.verified ? "ok" : "warn"}>{c.verified ? "✓ verified" : "unverified"}</Chip></div>
                  {c.source || c.note ? <p className="mt-1 text-xs text-zinc-500">{c.source}{c.note ? ` · ${c.note}` : ""}</p> : null}
                </li>
              ))}
            </ul>
          ) : <Empty>No claims listed.</Empty>}
          {p.brief.hookOptions.length ? <div className="mt-3 space-y-1.5"><p className="eyebrow">Hook options from the Director</p>{p.brief.hookOptions.map((h) => <p key={h} className="rounded-lg border border-ink-700 px-3 py-2 text-sm text-zinc-400">{h}</p>)}</div> : null}
        </section>
        <section>
          <h4 className="mb-2 text-sm font-semibold text-zinc-200">Edit the whole plan as JSON</h4>
          <PlanEditor endpoint={`/api/projects/${p.id}`} method="PUT" initial={JSON.stringify(plan, null, 2)} />
        </section>
      </StoryEditor>
    </div>
  );
}
