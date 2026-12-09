/**
 * Suggestion entry point. Each asset file decides eligibility, then this
 * package's ranker and the guarded model call. Callers import from here.
 */
export { suggestCast } from "./cast";
export { suggestLocations } from "./locations";
export { suggestProps } from "./props";
export { suggestOutfits, type WardrobeContext } from "./wardrobe";
export { parsePicks, rankByMatch } from "./rank";
export type { Pick3 } from "./rank";
export type { FallbackKind, SuggestResult } from "./ask";
export { allowedCuts, cutsForActor, explicitCuts, requestedPlaces, requestedStyles } from "./rules";
