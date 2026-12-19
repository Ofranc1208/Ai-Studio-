/**
 * The production contract: the shared, versioned plan every creative layer writes and the
 * deterministic engine reads. It lives inside project.json (there is no second editable copy);
 * this file holds its schema pieces and the ownership table that says who decides what.
 *
 *  - Reusable physical locations: the Locations library (profile + plates), picked in project.locations.
 *  - Narrative story scenes: project.storyScenes (place, time, light, environment, who wears what, props, blocking).
 *  - Camera shots: project.shots (camera, start and end state, link to the previous shot, performance, timing).
 *  - Actor identity: the Actors library (approved master portrait and angles), never the project.
 *  - Changeable appearance, wardrobe, accessories: the scene's cast entry; a shot may override wardrobe
 *    explicitly (a costume change mid-scene); wardrobe items with reference photos: project.continuity.wardrobes.
 *  - Prop instances: project.continuity.props; where each one is at a moment: the shot's start/end state.
 *  - Editorial timing: project.edit (cuts); a shot's clipS is the generated source length, durationS its planned cut.
 *  - Reference assignments: shot.references (planned) -> resolved per generation (references.ts) -> recorded on the take.
 *  - Approval and execution state: approvals, candidates and takes (unchanged), task runs (intelligence layer).
 */
import { createHash } from "node:crypto";
import { z } from "zod";

/** Version of the contract's shape. Bump when a field changes meaning; old files must still parse. */
export const CONTRACT_VERSION = 2;

const ID = z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);

/** The physical state at one moment of a shot: what happens, who and what is where, the face, the props. */
export const ShotStateSchema = z.object({
  action: z.string().max(400).default(""),
  /** Blocking: positions and spatial relationships ("she stands at the driver's door, the second car to her right"). */
  positions: z.string().max(400).default(""),
  expression: z.string().max(200).default(""),
  /** Where each prop is at this moment (in her right hand, on the bench...). */
  props: z.array(z.object({ id: ID, where: z.string().max(160).default("") })).max(12).default([]),
});
export type ShotState = z.infer<typeof ShotStateSchema>;
export const emptyState = (): ShotState => ({ action: "", positions: "", expression: "", props: [] });
export const stateIsEmpty = (s: ShotState): boolean => !s.action && !s.positions && !s.expression && !s.props.length;

/**
 * How a shot relates to the one before it. Continuous and same-scene shots start where the previous
 * one ended (an empty start inherits its end state); the others are deliberate discontinuities.
 */
export const SHOT_LINKS = ["same-scene", "continuous", "new-scene", "time-jump", "montage", "flashback", "parallel", "pov"] as const;
export type ShotLink = (typeof SHOT_LINKS)[number];
export const LINK_LABEL: Record<ShotLink, string> = {
  "same-scene": "Same scene, new angle",
  continuous: "Continuous action",
  "new-scene": "New scene",
  "time-jump": "Time jump",
  montage: "Montage",
  flashback: "Flashback",
  parallel: "Parallel action",
  pov: "Point of view",
};
/** Links whose start state should follow the previous shot's end state. */
export const CONNECTED_LINKS: readonly ShotLink[] = ["same-scene", "continuous"];

/** One cast member in a story scene: appearance and wardrobe for the whole scene. */
export const SceneCastSchema = z.object({
  actorId: ID,
  /** A wardrobe item (project.continuity.wardrobes) or null with `wardrobe` text. */
  wardrobeId: z.string().nullable().default(null),
  wardrobe: z.string().max(400).default(""),
  /** Changeable appearance: hair state, make-up, a bandage, wet clothes. Identity stays with the actor. */
  appearance: z.string().max(300).default(""),
  /** Where they are at the start of the scene. */
  position: z.string().max(300).default(""),
});

/** A narrative story scene: one place and time, the world state its shots share. */
export const StorySceneSchema = z.object({
  id: ID,
  order: z.number().int().nonnegative(),
  title: z.string().max(120).default(""),
  /** What changes in the story in this scene. */
  purpose: z.string().max(400).default(""),
  /** One of project.locations (library location id), or null for a set described in words only. */
  locationId: z.string().nullable().default(null),
  /** The set in words when there is no library location, or what is special about it in this scene. */
  setting: z.string().max(600).default(""),
  timeOfDay: z.string().max(80).default(""),
  lighting: z.string().max(300).default(""),
  /** Weather, atmosphere, set dressing state. */
  environment: z.string().max(400).default(""),
  cast: z.array(SceneCastSchema).max(6).default([]),
  /** Prop ids (project.continuity.props) present in this scene. */
  props: z.array(z.string()).max(20).default([]),
  /** The spatial layout: where people and props are relative to each other and the camera. */
  blocking: z.string().max(600).default(""),
  /** The shot (role "scene-master") whose approved image establishes this scene for later shots; null = none. */
  masterShotId: z.string().nullable().default(null),
});
export type StoryScene = z.infer<typeof StorySceneSchema>;

/** A wardrobe item: what a person wears, optionally with a reference photo of the clothing (project-relative). */
export const WardrobeItemSchema = z.object({
  id: ID,
  actorId: z.string().nullable().default(null),
  description: z.string().min(1).max(400),
  refFile: z.string().nullable().default(null),
});
export type WardrobeItem = z.infer<typeof WardrobeItemSchema>;

/** Where a planned reference may come from. */
export const REFERENCE_SOURCES = ["actor-master", "actor-angle", "actor-pack", "wardrobe", "location-plate", "prop", "scene-master", "previous-shot"] as const;
export type ReferenceSource = (typeof REFERENCE_SOURCES)[number];
/** A planned reference: the production layer's choice, resolved to a file by the engine. */
export const PlannedReferenceSchema = z.object({
  source: z.enum(REFERENCE_SOURCES),
  /** actor id, angle name, wardrobe id, plate angle, prop id; empty for scene-master / previous-shot. */
  id: z.string().max(80).default(""),
  why: z.string().max(200).default(""),
});
export type PlannedReference = z.infer<typeof PlannedReferenceSchema>;

/** Shot roles: a normal shot, or a scene master (establishes the scene; not cut into the edit by default). */
export const SHOT_ROLES = ["shot", "scene-master"] as const;

/** Who decides each contract field (shown in the inspector; the intelligence tasks may write only their own). */
export const CONTRACT_OWNERS = {
  "brief.*": "Sol (creative)",
  "script.lines": "Sol (creative)",
  "storyScenes.*": "Terra (production)",
  "continuity.wardrobes": "Terra (production)",
  "continuity.props": "Terra (production)",
  "shots.camera": "Terra (production)",
  "shots.state": "Terra (production)",
  "shots.link": "Terra (production)",
  "shots.performance": "Terra (production)",
  "shots.imagePrompt": "Terra (production)",
  "shots.motionPrompt": "Terra (production)",
  "shots.references": "Terra (production)",
  "edit.cuts": "Editor (deterministic timeline; owner)",
  "approvals": "Owner only",
} as const;

/** The fields that make up the contract (everything a generation reads from the project). */
export type ContractFields = {
  format: unknown;
  brief: unknown;
  script: { lines: unknown };
  cast: unknown;
  locations: unknown;
  storyScenes: unknown;
  beats?: unknown;
  continuity: unknown;
  shots: Array<Record<string, unknown>>;
  edit: { cuts: unknown; audio?: unknown; captionsFile?: unknown; fontFile?: unknown; textStyle?: unknown; videoFilter?: unknown; encode?: unknown; maxZoom?: unknown };
};

/** Execution fields of a shot (versions, approvals, bookkeeping): not part of the plan. */
const SHOT_EXECUTION = new Set(["candidates", "takes", "selectedTakeId", "approval", "imageApproval", "startImage", "endImage", "audio", "director"]);

type ShotMedia = Record<string, unknown>;

function takeSha(s: ShotMedia): unknown {
  const selected = s.selectedTakeId;
  const takes = s.takes;
  if (typeof selected !== "string" || !Array.isArray(takes)) return null;
  const take = takes.find((t) => t && typeof t === "object" && (t as { takeId?: string }).takeId === selected) as { sha256?: unknown; file?: unknown; id?: unknown } | undefined;
  return take ? { takeId: selected, sha256: take.sha256 ?? null, file: take.file ?? null, id: take.id ?? null } : selected;
}

function stable(v: unknown): string {
  if (Array.isArray(v)) return `[${v.map(stable).join(",")}]`;
  if (v && typeof v === "object") return `{${Object.keys(v as object).sort().map((k) => `${JSON.stringify(k)}:${stable((v as Record<string, unknown>)[k])}`).join(",")}}`;
  return JSON.stringify(v ?? null);
}

/** Default prop fields hash the same as a prop saved before they existed. A real purpose or a branded prop still changes the plan. */
function continuityPlan(c: unknown): unknown {
  if (!c || typeof c !== "object" || !Array.isArray((c as { props?: unknown }).props)) return c;
  const src = c as { props: unknown[] };
  return {
    ...src,
    props: src.props.map((item) => {
      if (!item || typeof item !== "object") return item;
      const prop = { ...(item as Record<string, unknown>) };
      if (typeof prop.purpose !== "string" || !prop.purpose.trim()) delete prop.purpose;
      if (prop.generic === true) delete prop.generic;
      if (prop.origin === "generated" || prop.origin === undefined) delete prop.origin;
      return prop;
    }),
  };
}

/** An empty YouTube title is not part of the shot plan. A real title still changes the hash. */
function briefPlan(brief: unknown): unknown {
  if (!brief || typeof brief !== "object") return brief;
  const copy = { ...(brief as Record<string, unknown>) };
  if (typeof copy.youtubeHeadline !== "string" || !copy.youtubeHeadline.trim()) delete copy.youtubeHeadline;
  return copy;
}

/** An empty claim binding hashes the same as a line saved before the field existed. A real binding changes the plan. */
function linesPlan(lines: unknown): unknown {
  if (!Array.isArray(lines)) return lines;
  return lines.map((line) => {
    if (!line || typeof line !== "object") return line;
    const row = { ...(line as Record<string, unknown>) };
    if (!Array.isArray(row.authorizationIds) || row.authorizationIds.length === 0) delete row.authorizationIds;
    return row;
  });
}

/** A short hash of the plan as it is now (recorded on every generation; equal plans hash equally). */
export function contractRevision(p: ContractFields): string {
  const plan = {
    v: CONTRACT_VERSION,
    format: p.format,
    // An empty public title hashes the same as a project saved before the field existed.
    brief: briefPlan(p.brief),
    lines: linesPlan(p.script.lines),
    cast: p.cast,
    locations: p.locations,
    storyScenes: p.storyScenes,
    // Empty beats hash the same as a project saved before beats existed.
    ...((Array.isArray(p.beats) && p.beats.length) ? { beats: p.beats } : {}),
    continuity: continuityPlan(p.continuity),
    shots: p.shots.map((s) => {
      const row = Object.fromEntries(Object.entries(s).filter(([k, v]) => !SHOT_EXECUTION.has(k) && !(k === "supplement" && v == null)));
      if (!row.motionId) delete row.motionId;
      // An empty resource stamp hashes the same as a shot saved before the field existed.
      if (row.lock && typeof row.lock === "object") {
        const lock = { ...(row.lock as Record<string, unknown>) };
        if (!lock.visualRevision) delete lock.visualRevision;
        row.lock = lock;
      }
      return row;
    }),
    cuts: p.edit.cuts,
  };
  return `c${CONTRACT_VERSION}:${createHash("sha256").update(stable(plan)).digest("hex").slice(0, 16)}`;
}

/**
 * Identity of every material input a final encode reads: the plan, selected
 * image and clip versions, voice assets, captions, audio placements, grade,
 * encode settings and editorial timing. Stored on each render. A stored final
 * is current only while this hash still matches the project.
 */
export function renderInputsHash(p: ContractFields): string {
  const media = p.shots.map((s) => ({
    id: s.id,
    startImage: s.startImage ?? null,
    endImage: s.endImage ?? null,
    audio: s.audio ?? null,
    take: takeSha(s),
  }));
  const encode = {
    plan: contractRevision(p),
    media,
    cuts: p.edit.cuts,
    audio: p.edit.audio ?? null,
    captionsFile: p.edit.captionsFile ?? null,
    fontFile: p.edit.fontFile ?? null,
    textStyle: p.edit.textStyle ?? null,
    videoFilter: p.edit.videoFilter ?? null,
    encode: p.edit.encode ?? null,
    maxZoom: p.edit.maxZoom ?? null,
  };
  return `r${CONTRACT_VERSION}:${createHash("sha256").update(stable(encode)).digest("hex").slice(0, 16)}`;
}

export function finalMatchesInputs(
  r: { preview?: boolean; validation?: { ok?: boolean }; inputs?: string },
  p: Parameters<typeof renderInputsHash>[0],
): boolean {
  return !r.preview && Boolean(r.validation?.ok) && r.inputs === renderInputsHash(p);
}
