/**
 * Public entry for suggestions. Routes, draft, and tests import this file.
 * It delegates. Eligibility, ranking, lines, and the model call live in ./suggest/.
 */
export { suggestCast } from "./suggest/cast";
export { suggestLocations } from "./suggest/locations";
export { suggestProps } from "./suggest/props";
export { suggestOutfits, type WardrobeContext } from "./suggest/wardrobe";
export { parsePicks, rankByMatch } from "./suggest/rank";
export type { Pick3 } from "./suggest/rank";
export type { FallbackKind, SuggestResult } from "./suggest/ask";
export { allowedCuts, cutsForActor, explicitCuts, requestedPlaces, requestedStyles } from "./suggest/rules";
