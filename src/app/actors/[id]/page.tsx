import Link from "next/link";
import path from "node:path";
import { notFound } from "next/navigation";
import { ActorActions } from "@/components/actor-actions";
import { ReferenceSet, type Tile } from "@/components/reference-set";
import { ReferenceVideoUpload } from "@/components/reference-video-upload";
import { Chip, Panel } from "@/components/ui";
import { actorReferencePins } from "@/lib/actors/approval";
import { angleStatus, currentVersion } from "@/lib/actors/angles";
import { EXPRESSION_IDS, GENERATED_DETAIL_IDS, INTERACTION_IDS, PACK_LABEL, PERFORMANCE_IDS, type PackName } from "@/lib/actors/packs";
import { recordedProfile } from "@/lib/actors/profile-facts";
import { ANGLES, ANGLE_LABEL, type Actor } from "@/lib/actors/schema";
import { actorDir, readActor } from "@/lib/actors/store";
import { sha256FileOrMissing } from "@/lib/media/hash";
import { effectiveApproval } from "@/lib/quality/approval";
import { readVoice } from "@/lib/voices/store";
import { noteByRole, readVision } from "@/lib/library/vision-notes";
import { lookCaption, lookState } from "@/lib/wardrobe/looks";
import { outfitFile, readOutfit } from "@/lib/wardrobe/store";

export const dynamic = "force-dynamic";

export default async function ActorDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  let actor;
  try {
    actor = await readActor(id);
  } catch {
    notFound();
  }
  const portrait = actor.references.masterPortrait;
  const media = (f: string) => `/api/actors/${actor.id}/media/${f}`;
  const effective = effectiveApproval(actor.approval, await actorReferencePins(actor));
  const voice = actor.references.voiceProfile ? await readVoice(actor.references.voiceProfile).catch(() => null) : null;
  const localVoice = actor.references.localVoiceProfile ? await readVoice(actor.references.localVoiceProfile).catch(() => null) : null;
  const recorded = recordedProfile(actor);
  const seen = noteByRole(await readVision("actor", actor.id), "master");
  const lookNotes: Record<string, string> = {};
  const masterSha = portrait ? await sha256FileOrMissing(path.join(actorDir(actor.id), portrait)) : "missing";
  for (const id of Object.keys(actor.packs?.outfit ?? {})) {
    const cur = currentVersion(actor.packs?.outfit?.[id]);
    if (!cur) continue;
    const outfit = await readOutfit(id);
    const clothes = outfit ? outfitFile(outfit) : null;
    const outfitSha = clothes ? await sha256FileOrMissing(clothes) : "missing";
    lookNotes[id] = lookCaption(lookState(cur, masterSha === "missing" ? null : masterSha, outfitSha === "missing" ? null : outfitSha));
  }
  const sheet = (key: keyof typeof recorded) => actor.casting.profile[key] || (recorded[key] ? `${recorded[key]} (from the existing text)` : "Not recorded");
  const tiles: Tile[] = await Promise.all(
    ANGLES.map(async (a) => {
      const st = await angleStatus(actor, a);
      const rec = actor.angles[a];
      return { angle: a, label: ANGLE_LABEL[a], state: st.state, reason: st.reason, versions: (rec?.versions ?? []).map((v) => ({ version: v.version, src: media(v.file), current: v.version === currentVersion(rec)?.version, file: v.file, promptId: v.promptId })) };
    }),
  );
  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="eyebrow"><Link href="/actors" className="text-zinc-500 hover:text-brass-400">Actors</Link> / {actor.id}</p>
          <h2 className="mt-1 text-2xl font-semibold text-zinc-50">{actor.displayName}</h2>
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            <Chip tone={effective.status === "approved" ? "ok" : effective.status === "rejected" || effective.status === "invalidated" ? "bad" : "warn"}>Master {effective.status.replace("_", " ")}</Chip>
            <Chip tone={voice ? "info" : "muted"}>{voice ? <>Voice: <Link href={`/voices/${voice.id}`} className="underline">{voice.displayName}</Link></> : "No voice linked yet"}</Chip>
            {localVoice ? <Chip tone="info">Local voice: <Link href={`/voices/${localVoice.id}`} className="underline">{localVoice.displayName}</Link></Chip> : null}
          </div>
        </div>
        <p className="max-w-md text-xs text-zinc-500">The master picture is the identity for everything. The reference set below shows the same person from every side, so you can check the face holds up before using them in a video.</p>
      </header>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,300px)_1fr]">
        <div className="space-y-3">
          <div className="aspect-[9/16] overflow-hidden rounded-xl border border-ink-700 bg-ink-900">
            {portrait ? (
              <a href={media(portrait)} target="_blank" rel="noreferrer" title="Open the original at full resolution">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={media(portrait)} alt={`${actor.displayName} master portrait`} className="h-full w-full object-cover" />
              </a>
            ) : <div className="flex h-full items-center justify-center text-sm text-zinc-500">No master picture yet</div>}
          </div>
          {actor.sample ? (
            <div className="space-y-1">
              <video src={media(actor.sample.file)} controls playsInline preload="metadata" className="w-full rounded-xl border border-ink-700" />
              <p className="text-xs text-zinc-500">Sample clip{actor.sample.text ? `: “${actor.sample.text}”` : ""}</p>
            </div>
          ) : <p className="text-xs text-zinc-500">No sample clip yet.</p>}
          <div className="space-y-1 rounded-xl border border-ink-700 p-2">
            <p className="text-xs font-semibold text-zinc-400">Reference video <span className="font-normal text-zinc-500">(optional, a few seconds of the person moving and talking; stored for later use)</span></p>
            {actor.referenceVideo ? <video src={media(actor.referenceVideo.file)} controls playsInline preload="metadata" className="w-full rounded-lg border border-ink-700" /> : null}
            <ReferenceVideoUpload actorId={actor.id} has={Boolean(actor.referenceVideo)} />
          </div>
        </div>
        <div className="space-y-5">
          <div className="rounded-xl border border-brass-500/30 bg-brass-500/5 p-4">
            <p className="eyebrow text-brass-300">Casting</p>
            <p className="mt-1 text-base font-semibold text-zinc-50">{actor.casting.goodFor ? <>Good for: {actor.casting.goodFor}</> : <span className="text-zinc-500">No casting note yet</span>}</p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {actor.casting.ethnicity ? <Chip>{actor.casting.ethnicity}</Chip> : null}
              {actor.casting.ageRange ? <Chip>{actor.casting.ageRange}</Chip> : null}
              {actor.casting.tags.map((t) => <Chip key={t} tone="info">{t}</Chip>)}
            </div>
            {actor.casting.vibe ? <p className="mt-1 text-sm text-zinc-300">Vibe: <b className="text-zinc-100">{actor.casting.vibe}</b></p> : null}
            {actor.casting.bio ? <p className="mt-2 text-sm leading-6 text-zinc-300">{actor.casting.bio}</p> : null}
            {actor.casting.bestFormats.length ? <p className="mt-2 text-sm text-zinc-300">Best formats: <span className="text-zinc-100">{actor.casting.bestFormats.join(" · ")}</span></p> : null}
            <p className="mt-2 text-sm text-zinc-300">{voice ? <>Voice: <Link href={`/voices/${voice.id}`} className="underline">{voice.displayName}</Link>{actor.casting.voice ? " · " : ""}</> : null}{actor.casting.voice ? <>Recommended voice: <b className="text-zinc-100">{actor.casting.voice.provider} “{actor.casting.voice.voice}”</b>{actor.casting.voice.style ? <span className="text-zinc-400"> — {actor.casting.voice.style}</span> : null}</> : !voice ? <span className="text-zinc-500">No voice yet</span> : null}</p>
          </div>
          <dl className="grid gap-3 text-sm md:grid-cols-2">
            <Item label="Looks" value={actor.appearance || "—"} />
            <Item label="Manner" value={actor.personality || "—"} />
            <Item label="Licence" value={`${actor.license.model} (${actor.license.status})`} />
            <Item label="How the master was made" value={actor.source ? `${actor.source.recipeId}, seed ${actor.source.seed ?? "—"}` : "Imported or from an earlier test"} />
          </dl>
          <Panel title="Master picture" subtitle="Approve it once you are happy; every other step is pinned to this exact file.">
            <ActorActions actor={actor} effectiveStatus={effective.status} />
          </Panel>
        </div>
      </div>

      <Panel title="Reference set" subtitle="Front, three-quarter left and right, profile, back, full body front and both full-body sides. Approve each one you trust; regenerate any angle on its own.">
        <ReferenceSet actorId={actor.id} master={portrait ? media(portrait) : null} masterFile={portrait} tiles={tiles} />
      </Panel>

      <Panel title="Facial expressions" subtitle="Pictures made from this actor's master. Pending review means you can look at them here. They are not approved.">
        <PackPictures actor={actor} pack="expression" ids={EXPRESSION_IDS} media={media} />
      </Panel>

      <Panel title="Face and hair" subtitle="Close-ups cut from the existing front, side and back angles. Three-quarter back views are separate stills and stay pending review.">
        <PackPictures actor={actor} pack="detail" ids={["face-front", "face-side", "eyes", "eyebrows", "nose", "lips", "skin"]} media={media} title="Face" />
        <PackPictures actor={actor} pack="detail" ids={["hairline", "hair-front", "hair-side", "hair-back", "hair-texture"]} media={media} title="Hair" />
        <PackPictures actor={actor} pack="detail" ids={GENERATED_DETAIL_IDS} media={media} title="Three-quarter back" />
      </Panel>

      <Panel title="Performance and interactions" subtitle="Poses and plain unbranded objects. Pending review is not approval.">
        <PackPictures actor={actor} pack="performance" ids={PERFORMANCE_IDS} media={media} />
        <PackPictures actor={actor} pack="interaction" ids={INTERACTION_IDS} media={media} />
      </Panel>

      <Panel title="Character profile" subtitle="Sheet facts for this person. Empty until filled. They describe the actor; they do not replace the master portrait.">
        <dl className="grid gap-3 text-sm md:grid-cols-2">
          <Item label="Height" value={sheet("height")} />
          <Item label="Body" value={sheet("body")} />
          <Item label="Hair" value={sheet("hair")} />
          <Item label="Eyes" value={sheet("eyes")} />
          <Item label="Skin" value={sheet("skin")} />
          <Item label="Style" value={sheet("style")} />
          <Item label="Occupation" value={sheet("occupation")} />
          <Item label="Personality" value={actor.personality || "Not recorded"} />
        </dl>
        {seen ? <div className="mt-3 space-y-1 text-sm text-zinc-300"><p><span className="text-zinc-500">Seen in the portrait: </span>{seen.seen || "Not recorded"}</p><p><span className="text-zinc-500">Suitability from the record: </span>{seen.suitability || "Not recorded"}</p>{seen.limits ? <p><span className="text-zinc-500">Limits: </span>{seen.limits}</p> : null}</div> : null}
        <div className="mt-3 flex flex-wrap gap-1.5">
          {actor.casting.categories.length ? actor.casting.categories.map((c) => <Chip key={c} tone="info">{c}</Chip>) : <p className="text-sm text-zinc-500">No role category yet. Outfits are chosen in Wardrobe.</p>}
        </div>
      </Panel>

      <Panel title="Fitted looks" subtitle="Made when this actor needs an outfit. Wardrobe keeps the clothes. A look here is for this production, and it stays pending until you review it.">
        {Object.keys(actor.packs?.outfit ?? {}).length ? (
          <PackPictures actor={actor} pack="outfit" ids={Object.keys(actor.packs?.outfit ?? {})} media={media} title="On demand" notes={lookNotes} />
        ) : <p className="text-sm text-zinc-500">No fitted look yet. Choose an outfit in Wardrobe.</p>}
      </Panel>

      <details className="panel p-5">
        <summary className="cursor-pointer text-sm text-zinc-400 hover:text-brass-300">History</summary>
        <ul className="mt-3 space-y-1 text-xs text-zinc-400">{actor.productionHistory.map((e, i) => <li key={i}>{e.at} — {e.event}{e.detail ? ` (${e.detail})` : ""}</li>)}</ul>
      </details>
    </div>
  );
}

function Item({ label, value }: { label: string; value: string }) {
  return <div><dt className="text-xs text-zinc-500">{label}</dt><dd className="mt-0.5 whitespace-pre-wrap text-zinc-200">{value}</dd></div>;
}

function tileState(actor: Actor, pack: PackName, id: string): string {
  const rec = actor.packs?.[pack]?.[id];
  const cur = currentVersion(rec);
  if (!cur) return "Not made yet";
  return rec?.approval.status === "approved" ? `Approved v${cur.version}` : `${(rec?.approval.status ?? "pending_review").replaceAll("_", " ")} v${cur.version}`;
}

function PackPictures({ actor, pack, ids, media, title, notes }: { actor: Actor; pack: PackName; ids: readonly string[]; media: (file: string) => string; title?: string; notes?: Record<string, string> }) {
  return (
    <div className="mb-4 last:mb-0">
      <p className="text-xs font-semibold uppercase tracking-wide text-zinc-500">{title ?? pack}</p>
      <div className="mt-2 grid grid-cols-3 gap-2 sm:grid-cols-6">
        {ids.map((id) => {
          const cur = currentVersion(actor.packs?.[pack]?.[id]);
          const label = PACK_LABEL[id] ?? id;
          return (
            <div key={id}>
              {cur ? (
                <a href={media(cur.file)} target="_blank" rel="noreferrer" title={`${label}, pending review`}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={media(cur.file)} alt={label} className="aspect-[3/4] w-full rounded-lg border border-ink-700 object-cover" />
                </a>
              ) : <div className="flex aspect-[3/4] items-center justify-center rounded-lg border border-dashed border-ink-700 px-1 text-center text-[10px] text-zinc-500">Not made yet</div>}
              <p className="mt-1 text-xs text-zinc-200">{label}</p>
              <p className="text-[10px] text-zinc-500">{[cur ? tileState(actor, pack, id) : "", notes?.[id]].filter(Boolean).join(" · ")}</p>
            </div>
          );
        })}
      </div>
    </div>
  );
}
