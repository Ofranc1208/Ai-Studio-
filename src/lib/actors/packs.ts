import path from "node:path";
import type { Actor, AngleRecord } from "./schema";
import { currentVersion } from "./angles";
import { effectiveApproval } from "@/lib/quality/approval";
import { sha256FileOrMissing } from "@/lib/media/hash";
import { actorDir } from "./store";

/**
 * Supplemental actor tiles. The eight approved angles stay the identity set.
 * Standing relaxed is that full-body angle, so it is not a pack id.
 * Nothing here calls ComfyUI. Generation waits for a GPU window and the owner's approval.
 */
export const PACK_NAMES = ["expression", "performance", "interaction", "outfit"] as const;
export type PackName = (typeof PACK_NAMES)[number];

/** Hannah's first pack. Thirteen tiles. Standing is omitted on purpose. */
export const EXPRESSION_IDS = ["gentle-smile", "broad-smile", "laughter", "serious", "concerned", "surprised"] as const;
export const PERFORMANCE_IDS = ["seated", "gesturing", "listening", "talking"] as const;
export const INTERACTION_IDS = ["bottle", "phone", "mug"] as const;

export const PACK_IDS: Record<Exclude<PackName, "outfit">, readonly string[]> = {
  expression: EXPRESSION_IDS,
  performance: PERFORMANCE_IDS,
  interaction: INTERACTION_IDS,
};

export const PACK_LABEL: Record<string, string> = {
  "gentle-smile": "Gentle smile",
  "broad-smile": "Broad smile",
  laughter: "Laughter",
  serious: "Serious",
  concerned: "Concerned",
  surprised: "Surprised or attentive",
  seated: "Seated, relaxed",
  gesturing: "Conversational gesture",
  listening: "Listening",
  talking: "Talking to camera",
  bottle: "Holding a plain bottle",
  phone: "Holding a phone",
  mug: "Holding a mug",
};

/**
 * Outfit and accessory kits, chosen by casting.categories. Defined so a fitness
 * actor can gain training clothes later. No files are generated with the pack.
 */
export const OUTFIT_KITS: Record<string, { id: string; label: string }[]> = {
  fitness: [
    { id: "training-top", label: "Training top" },
    { id: "training-shoes", label: "Training shoes" },
  ],
  everyday: [
    { id: "daily-top", label: "Everyday top" },
    { id: "daily-shoes", label: "Everyday shoes" },
  ],
};

const KEEP = "Keep exactly the same person: same face, skin, hair and plain light-grey studio background, same soft even lighting. Keep the real skin texture, pores, freckles, age lines and under-eye shadows exactly as in the reference; do not smooth, retouch, de-age or beautify. Photorealistic, no text, no logos.";

/** Prompt for one allowlisted tile. The master image is the only reference. Unknown ids are refused. */
export function packPrompt(pack: PackName, id: string): string {
  if (pack === "outfit") {
    const known = Object.values(OUTFIT_KITS).some((kit) => kit.some((item) => item.id === id));
    if (!known) throw new Error(`Unknown outfit tile ${id}.`);
    return `Show this person in the same framing as the reference, wearing ${id.replace(/-/g, " ")} instead of the reference clothes. Same face and body. ${KEEP}`;
  }
  if (!PACK_IDS[pack].includes(id)) throw new Error(`Unknown ${pack} tile ${id}.`);
  const line: Record<string, string> = {
    "gentle-smile": "Head and shoulders, looking into the lens, a small closed-mouth smile.",
    "broad-smile": "Head and shoulders, looking into the lens, a broad natural smile with teeth visible, not a laugh.",
    laughter: "Head and shoulders, looking into the lens, a genuine laugh, mouth open, eyes slightly narrowed.",
    serious: "Head and shoulders, looking into the lens, a serious calm expression, mouth closed, no smile.",
    concerned: "Head and shoulders, looking into the lens, a concerned thoughtful expression, brows slightly drawn, mouth closed.",
    surprised: "Head and shoulders, looking into the lens, attentive and mildly surprised, eyes open, mouth slightly parted, not afraid.",
    seated: "Full body, seated in a simple chair, relaxed, hands on the thighs, facing the camera.",
    gesturing: "Waist up, one hand raised in a small conversational gesture, the other arm relaxed, looking into the lens.",
    listening: "Head and shoulders, head turned slightly, eyes off to one side as if listening, mouth closed.",
    talking: "Head and shoulders, looking into the lens, mouth open mid-word as if talking to camera, no smile required.",
    bottle: "Waist up, one hand holding a plain unbranded white bottle at chest height. No label text.",
    phone: "Waist up, one hand holding a plain dark phone, screen turned away. No readable screen.",
    mug: "Waist up, one hand holding a plain ceramic mug. No logo.",
  };
  return `${line[id]} ${KEEP}`;
}

export function packTileId(pack: PackName, id: string): string {
  return `${pack}:${id}`;
}

/** Phrases that map to one expression tile. A bare "smile" is intentionally absent. */
const EXPRESSION_PHRASES: Record<(typeof EXPRESSION_IDS)[number], string[]> = {
  "gentle-smile": ["gentle smile", "soft smile", "small smile"],
  "broad-smile": ["broad smile", "big smile", "wide smile"],
  laughter: ["laughter", "laughing", "a laugh"],
  serious: ["serious", "stern"],
  concerned: ["concerned", "thoughtful", "worried"],
  surprised: ["surprised", "attentive"],
};

export type ExpressionMatch =
  | { status: "one"; id: (typeof EXPRESSION_IDS)[number] }
  | { status: "none" }
  | { status: "ambiguous"; ids: string[] };

/** Conservative fallback. Two hits, or none, do not pick a tile. */
const PACK_PIN = "actor.pack";

/** Approved, current tiles only. A stale file (master changed, or the bytes no longer match the pin) is skipped. */
export async function approvedPackTiles(actor: Actor): Promise<{ pack: PackName; id: string; file: string; version: number }[]> {
  const masterFile = actor.references.masterPortrait;
  const masterSha = masterFile ? await sha256FileOrMissing(path.join(actorDir(actor.id), masterFile)) : "missing";
  const out: { pack: PackName; id: string; file: string; version: number }[] = [];
  for (const pack of PACK_NAMES) {
    const tiles = actor.packs?.[pack] ?? {};
    for (const [id, rec] of Object.entries(tiles) as [string, AngleRecord][]) {
      const cur = currentVersion(rec);
      if (!cur || cur.masterSha256 !== masterSha) continue;
      const fileSha = await sha256FileOrMissing(path.join(actorDir(actor.id), cur.file));
      if (fileSha === "missing") continue;
      if (effectiveApproval(rec.approval, { [PACK_PIN]: fileSha }).status !== "approved") continue;
      out.push({ pack, id, file: cur.file, version: cur.version });
    }
  }
  return out;
}

export function matchExpression(text: string): ExpressionMatch {
  const hay = text.toLowerCase();
  const hits = EXPRESSION_IDS.filter((id) => EXPRESSION_PHRASES[id].some((phrase) => hay.includes(phrase)));
  const smileWord = /\b(smile|smiling|laugh|laughing|laughter)\b/.test(hay);
  const nonSmile = hits.filter((id) => id === "serious" || id === "concerned" || id === "surprised");
  // "serious smile" names a closed expression and a smile. That is a contradiction, not a tile.
  if (smileWord && nonSmile.length > 0 && hits.length === nonSmile.length) return { status: "ambiguous", ids: [...nonSmile, "smile"] };
  if (hits.length === 1) return { status: "one", id: hits[0]! };
  if (hits.length === 0) return { status: "none" };
  return { status: "ambiguous", ids: [...hits] };
}
