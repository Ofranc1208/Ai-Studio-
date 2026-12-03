"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { MadeWith } from "@/components/made-with";
import { MediaPicker, type PickerItem, type PickerTab } from "@/components/media-picker";
import { Chip } from "@/components/ui";
import { ANGLE_LABEL } from "@/lib/locations/schema";

export type LocationCardData = {
  id: string;
  name: string;
  category: string;
  mood: string;
  goodFor: string[];
  bestFormats: string[];
  lighting: string;
  layoutNote: string;
  tags: string[];
  whyItWorks: string;
  brandFit: string[];
  angleGuide: Record<string, string>;
  watchOut: string;
  plates: { angle: string; label: string; file: string; status: string }[];
  elements: { props: string[]; timeOfDay: string; weather: string; mood: string; extraDressing: string };
  /** Plain-text brief the prompts use (includes the user's elements). */
  brief: string;
};

const media = (id: string, file: string, w?: number) => `/api/locations/${id}/media/${file}${w ? `?w=${w}` : ""}`;
const CATEGORIES = ["Home", "Work", "Commercial", "Outdoor", "Public", "Studio"];

export const LOCATION_FACETS = [
  { key: "goodFor", label: "Good for" },
  { key: "format", label: "Best format" },
  { key: "mood", label: "Mood" },
];

/** Scene library: same grid, search, filters, hover and right-hand profile as the Actors page. */
export function LocationLibrary({ locations }: { locations: LocationCardData[] }) {
  const byId = new Map(locations.map((l) => [l.id, l]));
  const cats = CATEGORIES.filter((c) => locations.some((l) => l.category === c));
  const tabs: PickerTab[] = [{ id: "all", label: "All locations", test: () => true }, ...cats.map((c) => ({ id: c, label: c, test: (id: string) => byId.get(id)?.category === c }))];
  const items: PickerItem[] = locations.map((l) => ({
    id: l.id,
    name: l.name,
    thumb: l.plates[0] ? media(l.id, l.plates[0].file, 480) : null,
    altThumbs: l.plates.slice(1).map((p) => media(l.id, p.file, 480)),
    meta: `${l.category} · ${l.plates.length} ${l.plates.length === 1 ? "angle" : "angles"}`,
    facets: { goodFor: l.goodFor.join(" | "), format: l.bestFormats.join(" | "), mood: l.mood.split(",").map((m) => m.trim()).join(" | ") },
    search: `${l.id} ${l.category} ${l.mood} ${l.goodFor.join(" ")} ${l.tags.join(" ")} ${l.lighting} ${l.brandFit.join(" ")}`,
  }));
  return (
    <MediaPicker
      items={items}
      tabs={tabs}
      facets={LOCATION_FACETS}
      searchPlaceholder="Search locations"
      renderDetail={(i) => <LocationDetail key={i.id} l={byId.get(i.id)!} />}
    />
  );
}

function LocationDetail({ l }: { l: LocationCardData }) {
  const [angle, setAngle] = useState(l.plates[0]?.file ?? "");
  const current = l.plates.find((p) => p.file === angle) ?? l.plates[0];
  return (
    <div className="space-y-3 text-sm">
      {current ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={media(l.id, current.file, 720)} alt={`${l.name}: ${current.label}`} className="mx-auto aspect-[9/16] w-full max-w-[240px] rounded-xl border border-ink-700 object-cover" />
      ) : null}
      {l.plates.length > 1 ? (
        <div className="grid grid-cols-5 gap-1.5" aria-label="Angles">
          {l.plates.map((p) => (
            <button key={p.file} type="button" title={p.label} onClick={() => setAngle(p.file)} className={`overflow-hidden rounded-md border ${p.file === current?.file ? "border-brass-400" : "border-ink-700 hover:border-zinc-500"}`}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={media(l.id, p.file, 160)} alt={p.label} loading="lazy" className="aspect-[9/16] w-full object-cover" />
            </button>
          ))}
        </div>
      ) : <p className="text-xs text-zinc-500">Preview only: one wide picture so far. The full angle set is built later.</p>}
      {current ? <p className="text-xs text-zinc-400">{current.label} · {current.status.replace("_", " ")}</p> : null}
      {current ? <MadeWith key={current.file} lookup={{ root: "locations", rel: `${l.id}/cinematic/${current.file}`, kind: "scene-plate", label: `${l.name} · ${current.label}` }} /> : null}
      <p className="font-semibold text-zinc-50">{l.name}</p>
      <div className="flex flex-wrap gap-1.5"><Chip tone="info">{l.category}</Chip>{l.mood ? <Chip>{l.mood}</Chip> : null}</div>
      {l.goodFor.length ? <p><span className="text-zinc-500">Good for: </span><span className="text-zinc-200">{l.goodFor.join(", ")}</span></p> : null}
      {l.bestFormats.length ? <p><span className="text-zinc-500">Best formats: </span><span className="text-zinc-200">{l.bestFormats.join(", ")}</span></p> : null}
      {l.brandFit.length ? <p><span className="text-zinc-500">Brand fit: </span><span className="text-zinc-200">{l.brandFit.join("; ")}</span></p> : null}
      {l.lighting ? <p><span className="text-zinc-500">Lighting: </span><span className="text-zinc-200">{l.lighting}</span></p> : null}
      {l.whyItWorks ? <p><span className="text-zinc-500">Why it works: </span><span className="text-zinc-200">{l.whyItWorks}</span></p> : null}
      {Object.keys(l.angleGuide).length ? (
        <details className="text-xs text-zinc-400">
          <summary className="cursor-pointer text-zinc-300">Which angle for which shot</summary>
          <ul className="mt-1 space-y-0.5">{Object.entries(l.angleGuide).map(([a, t]) => <li key={a}><span className="text-zinc-300">{a === "wide" ? "Wide" : ANGLE_LABEL[a] ?? a}: </span>{t}</li>)}</ul>
        </details>
      ) : null}
      {l.watchOut ? <p className="text-xs text-amber-300/90">Watch out: {l.watchOut}</p> : null}
      {l.layoutNote ? <details className="text-xs text-zinc-400"><summary className="cursor-pointer text-zinc-300">Where things are</summary><p className="mt-1">{l.layoutNote}</p></details> : null}
      <ElementsEditor l={l} />
    </div>
  );
}

const split = (s: string) => s.split(",").map((x) => x.trim()).filter(Boolean);

/** Add-ons (props, time of day, weather, mood, extra dressing). Saved on the location; every non-empty field is added to the prompt. */
function ElementsEditor({ l }: { l: LocationCardData }) {
  const router = useRouter();
  const [props, setProps] = useState(l.elements.props.join(", "));
  const [timeOfDay, setTime] = useState(l.elements.timeOfDay);
  const [weather, setWeather] = useState(l.elements.weather);
  const [mood, setMood] = useState(l.elements.mood);
  const [extraDressing, setExtra] = useState(l.elements.extraDressing);
  const [state, setState] = useState<"idle" | "saving" | "saved" | string>("idle");
  async function save() {
    setState("saving");
    const res = await fetch(`/api/locations/${l.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ elements: { props: split(props), timeOfDay, weather, mood, extraDressing } }) });
    if (!res.ok) return setState(((await res.json().catch(() => null)) as { error?: string } | null)?.error ?? "Could not save.");
    setState("saved");
    router.refresh();
  }
  return (
    <div className="space-y-2 rounded-xl border border-ink-700 p-3">
      <p className="text-xs font-semibold text-zinc-200">Add to this scene</p>
      <p className="text-[11px] text-zinc-500">Whatever you fill in is added to the picture and video prompts for this location.</p>
      <label className="block text-xs text-zinc-400">Props (comma separated)<input className="field mt-1 h-8" value={props} onChange={(e) => setProps(e.target.value)} placeholder="laptop, houseplant, notebook" /></label>
      <div className="grid grid-cols-3 gap-2">
        <label className="block text-xs text-zinc-400">Time of day<input className="field mt-1 h-8" value={timeOfDay} onChange={(e) => setTime(e.target.value)} placeholder="golden hour" /></label>
        <label className="block text-xs text-zinc-400">Weather<input className="field mt-1 h-8" value={weather} onChange={(e) => setWeather(e.target.value)} placeholder="light rain" /></label>
        <label className="block text-xs text-zinc-400">Mood<input className="field mt-1 h-8" value={mood} onChange={(e) => setMood(e.target.value)} placeholder="calm" /></label>
      </div>
      <label className="block text-xs text-zinc-400">Extra set dressing<textarea className="field mt-1" rows={2} value={extraDressing} onChange={(e) => setExtra(e.target.value)} placeholder="a vase of tulips on the desk" /></label>
      <div className="flex items-center gap-2">
        <button type="button" onClick={save} disabled={state === "saving"} className="btn-secondary px-3 py-1.5 text-xs">{state === "saving" ? "Saving..." : "Save"}</button>
        {state === "saved" ? <span className="text-xs text-emerald-400">Saved</span> : state !== "idle" && state !== "saving" ? <span className="text-xs text-red-400">{state}</span> : null}
      </div>
      <details className="text-[11px] text-zinc-500"><summary className="cursor-pointer">Brief the prompts read</summary><pre className="mt-1 whitespace-pre-wrap">{l.brief}</pre></details>
    </div>
  );
}
