/**
 * studio.actor.v1 -> studio.actor.v2, and the approval-authority reconciliation of actor and voice
 * records. Pure functions: scripts/actors-migrate-v2.ts reads, backs up, validates and writes.
 *
 * What it does:
 *  - identity comes from the audit's visual observations of the master (rehabilitation data), plus
 *    the gender and ethnicity the owner recorded; no personality, qualification or experience;
 *  - casting keeps formats, fictional roles, direction, cautions, settings and categories; the
 *    persona fields (bio, vibe, why, good-for, how-to-use) and testimonial wording are dropped;
 *  - the twelve face-and-hair crops leave packs.detail and are kept as retired history (files stay);
 *  - each approval gets the authority its reviewer label records, without inventing history:
 *    "Oscar" is the owner; a label naming Oscar's delegation is delegated (and stays effective);
 *    an automated label is automated (no longer counts as approval); anything else stays unrecorded.
 */
import { ActorSchema, FORMATS, type Actor, type Format } from "./schema";
import { VoiceProfileSchema, type VoiceProfile } from "@/lib/voices/schema";

type Json = Record<string, unknown>;
type ApprovalLike = { status?: string; by?: string | null; authority?: string; delegation?: string; [k: string]: unknown };

const CROP_RETIRED_REASON = "Cut from an angle with a fixed box, so most crops missed the feature (audit 2026-12-11). Never sent to a model; shown and counted only. Removed from the reference set; the file is kept.";

/** The v1 face-and-hair crop ids. Only this migration knows them. */
export const CROP_DETAIL_IDS = ["face-front", "face-side", "eyes", "eyebrows", "nose", "lips", "skin", "hairline", "hair-front", "hair-side", "hair-back", "hair-texture"] as const;

export type RehabEntry = {
  identity: { apparentAge?: string; face?: string; hair?: string; eyes?: string; skin?: string; build?: string; distinguishing?: string[]; baseWardrobe?: string };
  formats: string[];
  potentialRoles: string[];
  direction: string;
  cautions: string[];
  limitations: Array<{ ref: string; kind: string; note: string; avoidUse: boolean }>;
  doNotPairWith: Array<{ actorId: string; reason: string }>;
};

export type VoiceMeasurementInput = { file: string; text: string; wordsPerMinute: number | null; medianPitchHz: number | null; pitchVariationSemitones: number | null; wordErrorRate: number | null; clippedSamples: number | null };

const AUTOMATED = [/^studio auto-check$/i, /\bgate\)$/i, /^grok bot \(plan-v\d+ gate\)$/i];
const OWNER = /^(oscar|owner)$/i;
const DELEGATION = /\(([^)]*\boscar\b[^)]*)\)/i;

/** The authority a stored reviewer label supports. Never upgrades anything to the owner. */
export function classifyApproval<T extends ApprovalLike>(rec: T): T {
  if (!rec || rec.authority || rec.status === "pending_review" || rec.status === "draft" || !rec.by) return rec;
  const by = rec.by.trim();
  if (AUTOMATED.some((re) => re.test(by))) return { ...rec, authority: "automated" };
  if (OWNER.test(by)) return { ...rec, authority: "owner" };
  const d = DELEGATION.exec(by);
  if (d) return { ...rec, authority: "delegated", delegation: d[1]!.trim().slice(0, 200) };
  return rec;
}

const TESTIMONIAL = /\btestimonials?\b|\bhelped (?:him|her|them|me)\b|\bI (?:use|tried|swear by)\b|\bpersonal(?:ly)? (?:experience|story)\b/i;

/** Drops sentences that speak as a customer with personal product experience. */
export function withoutTestimonial(text: string): string {
  return text.split(/(?<=[.;])\s+/).filter((s) => !TESTIMONIAL.test(s)).join(" ").trim();
}

const clip = (s: string | undefined, n: number) => (s ?? "").trim().slice(0, n);

function promptIdentityOf(v1: Json, casting: Json): string {
  const own = typeof casting.promptIdentity === "string" ? casting.promptIdentity.trim() : "";
  if (own) return own.slice(0, 500);
  const appearance = typeof v1.appearance === "string" ? v1.appearance : "";
  return appearance.replace(/^Original fictional adult presenter,\s*/i, "").replace(/\s*Synthetic \([^)]*\)[^.]*\.?/i, "").trim().slice(0, 500);
}

function classifyRecords(records: Record<string, unknown> | undefined): Record<string, unknown> {
  return Object.fromEntries(Object.entries(records ?? {}).map(([k, r]) => [k, { ...(r as Json), approval: classifyApproval((r as { approval: ApprovalLike }).approval) }]));
}

/** One v1 actor record to v2. Already-v2 records are returned unchanged. */
export function migrateActor(v1: Json, rehab: RehabEntry | undefined, at: string): Actor {
  if (v1.schema === "studio.actor.v2") return ActorSchema.parse(v1);
  if (v1.schema !== "studio.actor.v1") throw new Error(`${String(v1.id)}: unknown schema ${String(v1.schema)}`);
  const casting = (v1.casting ?? {}) as Json;
  const profile = (casting.profile ?? {}) as Json;
  const refs = (v1.references ?? {}) as Json;
  const packs = (v1.packs ?? {}) as Record<string, Record<string, Json>>;
  const r = rehab?.identity ?? {};
  const str = (x: unknown) => (typeof x === "string" ? x : "");

  const retired: Actor["retired"] = [];
  const detail: Record<string, unknown> = {};
  for (const [id, rec] of Object.entries(packs.detail ?? {})) {
    if (!(CROP_DETAIL_IDS as readonly string[]).includes(id)) {
      detail[id] = rec;
      continue;
    }
    for (const v of (rec.versions ?? []) as Array<{ file: string; sha256?: string }>) retired.push({ file: v.file, sha256: v.sha256 ?? null, kind: "detail-crop", reason: CROP_RETIRED_REASON, at });
  }

  const formats = (rehab?.formats ?? []).filter((f): f is Format => (FORMATS as readonly string[]).includes(f));
  const avoid = [withoutTestimonial(str(casting.avoid)), ...(rehab?.cautions ?? [])].filter(Boolean).join("; ");
  const tags = ((casting.tags ?? []) as string[]).filter((t) => !/testimonial/i.test(t));
  const sample = v1.sample ? { ...(v1.sample as Json), review: (v1.sample as Json).review ? classifyApproval((v1.sample as Json).review as ApprovalLike) : undefined } : null;

  const next = {
    schema: "studio.actor.v2",
    id: v1.id,
    displayName: v1.displayName,
    references: { masterPortrait: refs.masterPortrait ?? null, voiceProfile: refs.voiceProfile ?? null, localVoiceProfile: refs.localVoiceProfile ?? null },
    identity: {
      apparentAge: clip(r.apparentAge || str(casting.ageRange), 60),
      gender: clip(str(casting.gender), 40),
      ethnicity: clip(str(casting.ethnicity), 80),
      face: clip(r.face, 300),
      hair: clip(r.hair || str(profile.hair), 200),
      eyes: clip(r.eyes || str(profile.eyes), 80),
      skin: clip(r.skin || str(profile.skin), 160),
      build: clip(r.build || str(profile.body), 120),
      height: clip(str(profile.height), 40),
      distinguishing: (r.distinguishing ?? []).map((d) => d.slice(0, 120)).slice(0, 12),
      baseWardrobe: clip(r.baseWardrobe, 300),
      promptIdentity: promptIdentityOf(v1, casting),
    },
    angles: classifyRecords(v1.angles as Record<string, unknown>),
    packs: {
      expression: classifyRecords(packs.expression),
      performance: classifyRecords(packs.performance),
      interaction: classifyRecords(packs.interaction),
      outfit: classifyRecords(packs.outfit),
      detail: classifyRecords(detail),
    },
    sample,
    referenceVideo: v1.referenceVideo ?? null,
    casting: {
      formats,
      potentialRoles: (rehab?.potentialRoles ?? []).map((p) => p.slice(0, 80)).slice(0, 12),
      direction: clip(rehab?.direction, 600),
      avoid: avoid.slice(0, 300),
      bestSettings: casting.bestSettings ?? [],
      categories: casting.categories ?? [],
      tags: tags.slice(0, 20),
    },
    limitations: rehab?.limitations ?? [],
    doNotPairWith: rehab?.doNotPairWith ?? [],
    retired,
    presentation: v1.presentation,
    source: v1.source,
    createdAt: v1.createdAt,
    updatedAt: at,
    license: v1.license,
    approval: classifyApproval(v1.approval as ApprovalLike),
    productionHistory: [...((v1.productionHistory ?? []) as unknown[]), { at, event: "migrated_v2", detail: `identity from the 2026-12-11 audit; ${retired.length} crop files retired (kept on disk); approval authority recorded from reviewer labels` }],
  };
  return ActorSchema.parse(next);
}

/** Authority on the voice profile and every take, and the audit's technical measurements. */
export function migrateVoice(v: Json, measurements: VoiceMeasurementInput[], method: string, at: string): VoiceProfile {
  const samples = ((v.samples ?? []) as Json[]).map((s) => (s.approval ? { ...s, approval: classifyApproval(s.approval as ApprovalLike) } : s));
  const have = new Set(((v.measurements ?? []) as Array<{ file: string; method: string }>).map((m) => `${m.file}|${m.method}`));
  const added = measurements.filter((m) => !have.has(`${m.file}|${method}`)).map((m) => ({ ...m, at, method }));
  return VoiceProfileSchema.parse({ ...v, approval: classifyApproval(v.approval as ApprovalLike), samples, measurements: [...((v.measurements ?? []) as unknown[]), ...added] });
}
