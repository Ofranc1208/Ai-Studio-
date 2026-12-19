import Link from "next/link";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { MadeWithList } from "@/components/made-with";
import { Chip, Panel } from "@/components/ui";
import { candidateInUse } from "@/lib/projects/edit-shot";
import { orderedShots } from "@/lib/projects/shots";
import { compareRecords, inspectShot, type ExecutedVersion, type PlannedStage } from "@/lib/production/inspect";
import type { GenerationRecord } from "@/lib/production/record";
import { readScene } from "@/lib/scenes/store";
import { loadProject } from "../../../data";
import { madeWithItems } from "../made-items";

export const dynamic = "force-dynamic";

const NEG_USE: Record<string, string> = {
  applied: "applied (the graph's negative encoder runs with CFG above 1)",
  "no-effect": "sent but has no effect (the guider runs at CFG 1)",
  zeroed: "not used (the graph zeroes the negative conditioning)",
  fixed: "fixed inside the recipe (not editable)",
  unmapped: "the graph has a negative encoder but the recipe does not expose it",
  none: "the recipe has no negative input",
  "n/a": "n/a",
};

const SOURCE_TAG: Record<string, string> = { shot: "set on the shot", scene: "from the story scene", location: "from the location", project: "project default", none: "not set" };

/**
 * Generation Inspector: one shot's lifecycle. "Now" is the dry run of the next generation from the
 * current contract; a version is its generation record exactly as written when it ran. Approvals are
 * shown live from the project (they are decisions about the file, not part of the record).
 */
export default async function InspectPage({ params, searchParams }: { params: Promise<{ id: string; shotId: string }>; searchParams: Promise<{ v?: string }> }) {
  const { id, shotId } = await params;
  const { v } = await searchParams;
  const p = await loadProject(id);
  const s = orderedShots(p).find((x) => x.id === shotId);
  if (!s) notFound();
  const view = await inspectShot(p.id, s.id);
  const selected = view.versions.find((x) => x.versionId === v) ?? null;
  const scene = s.startImage?.kind === "scene" && s.startImage.id ? await readScene(s.startImage.id).catch(() => null) : null;
  const inUse = (x: ExecutedVersion) => (x.kind === "clip" ? s.selectedTakeId === x.versionId : candidateInUse(s, s.candidates.find((c) => c.takeId === x.versionId)!, scene?.image.sha256 ?? null));
  const planned = selected?.kind === "clip" ? view.planned.clip : view.planned.keyframe;
  const changes = selected?.record && planned?.record ? compareRecords(selected.record, planned.record) : null;
  const madeItem = selected ? madeWithItems(p, s, s.candidates.map((c) => ({ label: c.takeId, inUse: false }))).find((x) => x.id === selected.versionId) : null;
  const base = `/projects/${p.id}/shots/${s.id}`;

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs text-zinc-500"><Link href={base} className="hover:text-brass-300">← Shot {s.id}</Link></p>
          <h2 className="text-xl font-semibold text-zinc-50">Generation inspector</h2>
          <p className="text-xs text-zinc-500">Contract {view.contract} · “Now” is a dry run of the next generation (nothing is submitted); a version shows what its run recorded when it ran.</p>
        </div>
      </header>

      <nav className="flex flex-wrap gap-1.5" aria-label="Versions">
        <Tab href={`${base}/inspect`} active={!selected}>Now (dry run)</Tab>
        {view.versions.map((x) => (
          <Tab key={x.versionId} href={`${base}/inspect?v=${x.versionId}`} active={selected?.versionId === x.versionId}>
            {x.kind === "clip" ? "Clip" : "Image"} {x.versionId}{inUse(x) ? " · in use" : ""}{x.record ? "" : " · no record"}
          </Tab>
        ))}
      </nav>

      {selected ? (
        <>
          <Panel title={`${selected.kind === "clip" ? "Clip" : "Image"} ${selected.versionId} as made`} subtitle={`Made ${selected.at.replace("T", " ").slice(0, 16)}${selected.recipeId ? ` with ${selected.recipeId}` : ""}${selected.seed != null ? `, seed ${selected.seed}` : ""}. ${inUse(selected) ? "In use now." : "Not in use."}`}>
            {selected.record ? (
              changes && changes.length === 0 ? <p className="text-sm text-emerald-300">A run now would be submitted the same way (only the seed can differ).</p>
              : changes ? (
                <div className="space-y-2">
                  <p className="text-sm text-amber-300">Changed since this version was made:</p>
                  <ul className="space-y-2 text-xs">{changes.map((c) => <li key={c.field}><b className="text-zinc-200">{c.field}</b><Diff then={c.then} now={c.now} /></li>)}</ul>
                </div>
              ) : <p className="text-xs text-zinc-500">{planned?.blocked ? `A run now would be refused: ${planned.blocked}` : "There is no comparable plan now."}</p>
            ) : <p className="text-sm text-zinc-400">{selected.missing}</p>}
          </Panel>
          {selected.record ? <RecordView r={selected.record} /> : null}
          {madeItem ? (
            <Panel title="As ComfyUI received it" subtitle="The exact graph, prompt and input files of this run, read from the provenance store or the file itself. Open it in ComfyUI from here.">
              <MadeWithList items={[madeItem]} initialId={madeItem.id} />
            </Panel>
          ) : null}
        </>
      ) : (
        <>
          <PlannedView title="Next image" stage={view.planned.keyframe} />
          {view.planned.clip ? <PlannedView title="Next clip" stage={view.planned.clip} /> : null}
        </>
      )}
    </div>
  );
}

function Tab({ href, active, children }: { href: string; active: boolean; children: ReactNode }) {
  return <Link href={href} className={`rounded-full border px-3 py-1 text-xs transition ${active ? "border-brass-500 bg-brass-500/15 text-brass-200" : "border-ink-600 text-zinc-400 hover:text-zinc-100"}`}>{children}</Link>;
}

function Diff({ then, now }: { then: string; now: string }) {
  return (
    <div className="mt-1 grid gap-2 md:grid-cols-2">
      <pre className="max-h-40 overflow-auto whitespace-pre-wrap rounded-lg bg-ink-950 p-2 text-[11px] text-zinc-400"><span className="text-zinc-600">then </span>{then || "—"}</pre>
      <pre className="max-h-40 overflow-auto whitespace-pre-wrap rounded-lg bg-ink-950 p-2 text-[11px] text-zinc-200"><span className="text-zinc-600">now </span>{now || "—"}</pre>
    </div>
  );
}

function PlannedView({ title, stage }: { title: string; stage: PlannedStage }) {
  return (
    <>
      {stage.blocked ? (
        <Panel title={title} subtitle="What a run would do now.">
          <p className="text-sm text-amber-300">A run now would be refused: {stage.blocked}</p>
          {stage.blocked === "No image recipe on this shot." ? <p className="mt-2 text-sm text-zinc-400">This page reads the shot as saved. Generate writes the still recipe when you ask for the picture. Opening this page does not.</p> : null}
          {stage.clip ? <ClipSummary c={stage.clip} /> : null}
        </Panel>
      ) : null}
      {stage.record ? <RecordView r={stage.record} title={title} /> : !stage.blocked && stage.clip ? <Panel title={title} subtitle="The lip-sync engine builds this graph at run time; its inputs are planned here."><ClipSummary c={stage.clip} /></Panel> : null}
    </>
  );
}

function ClipSummary({ c }: { c: NonNullable<PlannedStage["clip"]> }) {
  return (
    <dl className="mt-2 grid gap-1 text-xs text-zinc-400">
      <Row k="Recipe">{c.recipeId}</Row>
      <Row k="Clip length">{c.clipS}s (the edit decides how much is on screen)</Row>
      <Row k="Motion prompt"><pre className="whitespace-pre-wrap text-zinc-200">{c.motion || "—"}</pre></Row>
      <Row k="Negative">{c.negative || "—"} <span className="text-zinc-500">({NEG_USE[c.negativeUse] ?? c.negativeUse})</span></Row>
    </dl>
  );
}

function Row({ k, children }: { k: string; children: ReactNode }) {
  return <div className="grid grid-cols-[9rem_1fr] gap-2"><dt className="text-zinc-500">{k}</dt><dd className="min-w-0 break-words">{children}</dd></div>;
}

/** One generation record, by lifecycle stage: contract → resolved → references → compiled → recipe → submitted. */
function RecordView({ r, title }: { r: GenerationRecord; title?: string }) {
  const res = r.resolved;
  const refs = r.references?.plan;
  const negUse = r.kind === "keyframe" ? r.compiled.negativeUse.image : r.compiled.negativeUse.motion;
  return (
    <Panel title={title ?? `${r.kind === "clip" ? "Clip" : "Image"} record`} subtitle={`${r.status === "executed" ? `Executed${r.run?.promptId ? ` · ComfyUI ${r.run.promptId}` : ""}${r.run?.elapsedMs ? ` · ${(r.run.elapsedMs / 1000).toFixed(1)}s` : ""}` : "Dry run: nothing submitted"} · contract ${r.contract} · ${r.at.replace("T", " ").slice(0, 19)}`}>
      <div className="space-y-2 text-xs">
        <Section title="1 · Story context (resolved from the contract)" open>
          <dl className="grid gap-1 text-zinc-400">
            <Row k="Scene">{res.scene.implicit ? "the whole video (no story scenes)" : `${res.scene.title || res.scene.id}${res.scene.masterShotId ? ` · master ${res.scene.masterShotId}` : ""}`}</Row>
            <Row k="Link">{res.link}{res.previous ? ` · after ${res.previous.shotId}` : ""}</Row>
            {res.location ? <Row k="Set">{res.location.name}{res.location.plateAngle ? ` · plate angle ${res.location.plateAngle}` : ""}</Row> : res.setting ? <Row k="Set">{res.setting}</Row> : null}
            <Row k="Lighting">{res.lighting.value || "—"} <Chip>{SOURCE_TAG[res.lighting.from] ?? res.lighting.from}</Chip></Row>
            {res.cast.map((c) => <Row key={c.actorId} k={c.lead ? `${c.name} (lead)` : c.name}>{c.wardrobe.value || "no wardrobe set"} <Chip>{SOURCE_TAG[c.wardrobe.from] ?? c.wardrobe.from}</Chip>{c.wardrobeItem?.refFile ? <Chip tone="info">photo {c.wardrobeItem.id}</Chip> : null}</Row>)}
            {res.props.length ? <Row k="Props">{res.props.map((x) => `${x.name}${x.start ? ` (${x.start}${x.end && x.end !== x.start ? ` → ${x.end}` : ""})` : ""}`).join("; ")}</Row> : null}
            <Row k="First frame">{[res.start.action, res.start.positions, res.start.expression].filter(Boolean).join(" · ") || "—"}{res.inherited.length ? <Chip tone="info">{res.inherited.join(", ")} from {res.previous?.shotId}</Chip> : null}</Row>
            <Row k="Last frame">{[res.end.action, res.end.positions, res.end.expression].filter(Boolean).join(" · ") || "—"}</Row>
            {res.performance ? <Row k="Performance">{res.performance}</Row> : null}
            {res.issues.length ? <Row k="Notes"><ul className="text-amber-300">{res.issues.map((x) => <li key={x}>{x}</li>)}</ul></Row> : null}
          </dl>
        </Section>
        {refs && !r.capabilities.imageSlots.length ? (
          <Section title="2 · References">
            <p className="text-zinc-400">{r.recipe.id} takes no reference images (text to image).{refs.dropped.length ? ` Not used: ${refs.dropped.map((d) => `${d.source} ${d.id}`).join("; ")}.` : ""}</p>
          </Section>
        ) : refs ? (
          <Section title={`2 · References (${refs.slots.filter((x) => x.source !== "repeat").length} used of ${refs.available.length} available)`} open>
            <table className="w-full text-left text-zinc-400">
              <thead className="text-zinc-500"><tr><th className="py-1 pr-2">Slot</th><th className="pr-2">Role</th><th className="pr-2">Image</th><th>Why</th></tr></thead>
              <tbody>{refs.slots.map((x) => <tr key={x.key} className="border-t border-ink-800 align-top"><td className="py-1 pr-2 text-zinc-200">{x.key}</td><td className="pr-2">{x.role}</td><td className="pr-2">{x.source === "repeat" ? `repeat of ${x.id}` : x.label}</td><td>{x.why}</td></tr>)}</tbody>
            </table>
            {refs.dropped.length ? <p className="mt-2 text-zinc-500">Not used: {refs.dropped.map((d) => `${d.source} ${d.id} (${d.why})`).join("; ")}</p> : null}
            {r.references?.planned ? <p className="mt-1 text-zinc-500">Chosen by the shot&apos;s own reference list.</p> : <p className="mt-1 text-zinc-500">Chosen by the default order (identity, scene master, set, prop, wardrobe, angles).</p>}
          </Section>
        ) : null}
        {r.route ? <Section title="3 · Recipe route"><p className="text-zinc-400">{r.route.recipeId}: {r.route.why}</p></Section> : null}
        <Section title="4 · Compiled prompts" open>
          {(r.kind === "keyframe" ? r.compiled.imageSections : r.compiled.motionSections).map((x) => <Row key={x.label} k={x.label}><pre className="whitespace-pre-wrap text-zinc-200">{x.text}</pre></Row>)}
          <Row k="Negative">{r.compiled.negative || "—"} <span className="text-zinc-500">({NEG_USE[String(negUse)] ?? String(negUse)})</span></Row>
          {r.compiled.notes.length ? <Row k="Compiler notes"><ul className="text-zinc-500">{r.compiled.notes.map((n) => <li key={n}>{n}</li>)}</ul></Row> : null}
        </Section>
        <Section title="5 · Recipe and sampler">
          <dl className="grid gap-1 text-zinc-400">
            <Row k="Recipe">{r.recipe.id} v{r.recipe.version} · {r.recipe.fingerprint.slice(0, 16)}</Row>
            <Row k="Models">{r.recipe.modelIds.join(", ") || "—"}</Row>
            <Row k="Sampler">cfg {r.capabilities.cfg ?? "?"} · {r.capabilities.steps ?? "?"} steps · {r.capabilities.sampler ?? "?"} / {r.capabilities.scheduler ?? "?"}</Row>
            <Row k="Seed">{r.seed}</Row>
            <Row k="Source hash">{r.sourceHash}</Row>
          </dl>
        </Section>
        <Section title={`6 · Submitted values (${r.mapping.length} patch targets)`}>
          <table className="w-full text-left text-zinc-400">
            <thead className="text-zinc-500"><tr><th className="py-1 pr-2">Key</th><th className="pr-2">Node</th><th className="pr-2">Input</th><th>Value</th></tr></thead>
            <tbody>{r.mapping.map((m) => <tr key={m.key} className="border-t border-ink-800 align-top"><td className="py-1 pr-2 text-zinc-200">{m.key}</td><td className="pr-2">{m.node} {m.nodeClass}</td><td className="pr-2">{m.input}</td><td className="max-w-[28rem] truncate" title={typeof m.value === "string" ? m.value : JSON.stringify(m.value)}>{typeof m.value === "string" ? m.value : JSON.stringify(m.value)}</td></tr>)}</tbody>
          </table>
        </Section>
      </div>
    </Panel>
  );
}

function Section({ title, open, children }: { title: string; open?: boolean; children: ReactNode }) {
  return (
    <details open={open} className="rounded-xl border border-ink-700 bg-ink-950/60 px-3 py-2">
      <summary className="cursor-pointer select-none text-zinc-200">{title}</summary>
      <div className="mt-2 space-y-1">{children}</div>
    </details>
  );
}
