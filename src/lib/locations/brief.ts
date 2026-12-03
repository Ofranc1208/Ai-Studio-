import { ANGLE_LABEL } from "./schema";
import type { Location } from "./store";
import type { LocationElements } from "./schema";

/** The user's add-ons as one prompt sentence (empty string when nothing was added). */
export function elementsLine(e: LocationElements): string {
  const parts = [
    e.timeOfDay && `time of day: ${e.timeOfDay}`,
    e.weather && `weather: ${e.weather}`,
    e.mood && `mood: ${e.mood}`,
    e.props.length ? `props in the set: ${e.props.join(", ")}` : "",
    e.extraDressing && `extra set dressing: ${e.extraDressing}`,
  ].filter(Boolean);
  return parts.length ? `Add to the set: ${parts.join("; ")}.` : "";
}

/** Plain-text brief for the LLM writer and the image/video prompts: what the place is, where things are, how it is lit, what was added. */
export function locationBrief(l: Location): string {
  const p = l.profile;
  return [
    `LOCATION: ${p.displayName} (${p.category || "location"}). Mood: ${p.mood}.`,
    p.goodFor.length ? `Good for: ${p.goodFor.join("; ")}. Best formats: ${p.bestFormats.join("; ")}.` : "",
    p.whyItWorks ? `Why it works: ${p.whyItWorks}` : "",
    p.brandFit.length ? `Brand fit: ${p.brandFit.join("; ")}.` : "",
    `Layout: ${p.layoutNote}`,
    `Lighting: ${p.lighting}`,
    p.palette ? `Palette: ${p.palette}.` : "",
    `Available angles: ${l.plates.map((x) => ANGLE_LABEL[x.angle] ?? x.angle).join(", ")}.`,
    Object.keys(p.angleGuide).length ? `Angle guide: ${Object.entries(p.angleGuide).filter(([a]) => l.plates.some((x) => x.angle === a || (a === "wide" && x.angle === "master_wide"))).map(([a, t]) => `${ANGLE_LABEL[a === "wide" ? "master_wide" : a] ?? a} = ${t}`).join(" | ")}.` : "",
    p.watchOut ? `Watch out: ${p.watchOut}` : "",
    elementsLine(p.elements),
    "Keep the same layout, light direction and palette across angles. No people unless the shot adds an actor.",
  ].filter(Boolean).join("\n");
}
