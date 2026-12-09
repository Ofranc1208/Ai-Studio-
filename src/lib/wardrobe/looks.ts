import type { AngleVersion } from "@/lib/actors/schema";

export type LookState = "missing" | "current" | "outdated" | "unpinned";

/**
 * A look is current only when its generation record names this master and this outfit.
 * A missing outfit hash is not invented. That look stays unpinned and is not an approved reference.
 */
export function lookState(version: AngleVersion | null, masterSha: string | null, outfitSha: string | null): LookState {
  if (!version) return "missing";
  if (!version.outfitSha256) return "unpinned";
  if (!masterSha || !outfitSha) return "outdated";
  if (version.masterSha256 !== masterSha || version.outfitSha256 !== outfitSha) return "outdated";
  return "current";
}

/** Only a current look may be an approved production reference. Unpinned and outdated stay out. */
export function outfitReferenceOk(state: LookState, approved: boolean): boolean {
  return approved && state === "current";
}

export function lookCaption(state: LookState): string {
  if (state === "current") return "Matches this master and this outfit file";
  if (state === "unpinned") return "Unpinned — no outfit hash was recorded, so this is not an approved reference";
  if (state === "outdated") return "Outdated — the master or the outfit file has changed";
  return "";
}
