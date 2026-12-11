/**
 * One resolved shot specification from the production contract: the only place where scene,
 * location, wardrobe, lighting, props and the previous shot's end state are combined. The prompt
 * compiler, the reference resolver, freshness and the Generation Inspector all read this result,
 * so they can never disagree. Pure: the library records come in through `ResolveFacts`.
 *
 * Precedence (each value records where it came from):
 *   wardrobe  shot override (lock.wardrobe) > scene cast entry > project default (no scenes yet)
 *   lighting  shot (lock.lighting) > scene > location profile
 *   set       shot (lock.setId) > scene location
 *   start     the shot's own start state; for connected links (same scene, continuous) each empty
 *             field follows the previous shot's end state
 */
import type { Actor } from "@/lib/actors/schema";
import type { Location } from "@/lib/locations/store";
import { actorLockOn, CAMERA_STYLE_LABEL, identityOnly, lockedActorId, type LockTag } from "@/lib/projects/continuity";
import type { Project, Shot } from "@/lib/projects/schema";
import { CONNECTED_LINKS, emptyState, type ShotLink, type ShotState, type StoryScene, type WardrobeItem } from "./contract";

export type From = "shot" | "scene" | "location" | "project" | "actor" | "previous-shot" | "none";
export type Sourced<T> = { value: T; from: From };

export type ResolvedCast = {
  actorId: string;
  name: string;
  /** Permanent identity words (no clothing or accessories; those are wardrobe). */
  identity: string;
  lead: boolean;
  wardrobe: Sourced<string>;
  /** The wardrobe item when the resolved wardrobe is one (its reference photo may be used). */
  wardrobeItem: WardrobeItem | null;
  appearance: string;
  position: string;
};

export type ResolvedProp = { id: string; name: string; note: string; sheetFile: string | null; start: string; end: string };

export type ResolvedLocation = { id: string; name: string; layout: string; lighting: string; palette: string; watchOut: string; angleGuide: string; plateAngle: string | null };

export type ResolvedShot = {
  shotId: string;
  order: number;
  technique: Shot["technique"];
  role: Shot["role"];
  link: ShotLink;
  beat: string;
  scene: { id: string; title: string; purpose: string; implicit: boolean; masterShotId: string | null };
  lines: Array<{ id: string; speaker: string | null; narration: string; voiceDirection: string }>;
  location: ResolvedLocation | null;
  setting: string;
  timeOfDay: string;
  environment: string;
  blocking: string;
  lighting: Sourced<string>;
  /** The actor lock is on: the lead is rendered from their approved master portrait. */
  actorLock: boolean;
  cast: ResolvedCast[];
  props: ResolvedProp[];
  camera: { size: string; angle: string; move: string; style: Shot["lock"]["cameraStyle"] };
  pose: string;
  start: ShotState;
  end: ShotState;
  /** Start-state fields taken from the previous shot's end state. */
  inherited: Array<keyof ShotState>;
  previous: { shotId: string; sceneId: string | null; end: ShotState } | null;
  performance: string;
  mustKeep: string[];
  mustNotAppear: string[];
  /** The shot's own words, as written (the compiler adds the structure around them). */
  text: { image: string; motion: string; negative: string };
  durationS: number;
  clipS: number;
  /** Advisory continuity notes (never block on their own: discontinuities can be deliberate). */
  issues: string[];
};

export type ResolveFacts = { actors: Actor[]; locations: Location[] };

type ContractProject = Pick<Project, "cast" | "shots" | "continuity" | "locations" | "storyScenes" | "script">;

const LOCATION_ANGLE_WORDS: Record<string, string[]> = {
  master_wide: ["wide", "establish"], front: ["front", "straight on"], side: ["side view", "from the side", "profile"], left45: ["45° left", "left 45", "three-quarter left"], right45: ["45° right", "right 45", "three-quarter right"],
  reverse: ["reverse", "over the shoulder"], medium: ["medium"], detail: ["detail", "close-up", "close up", "insert"], low: ["low angle"], high: ["high angle", "overhead"], evening: ["evening", "night"],
};

/** The set's plate angle matching the shot's explicit camera fields (size and angle, never the prose), or null. */
export function plateAngleFor(l: Location, camera: { size: string; angle: string }): string | null {
  const want = `${camera.size} ${camera.angle}`.toLowerCase();
  const hit = l.plates.find((p) => (LOCATION_ANGLE_WORDS[p.angle] ?? [p.angle.toLowerCase()]).some((w) => want.includes(w)));
  return hit ? hit.angle : null;
}

/** Shots in story order (scene masters included). */
export const inOrder = (shots: Shot[]): Shot[] => [...shots].sort((a, b) => a.order - b.order);

/** The story scene of a shot, or null for the implicit scene. */
export function sceneOf(p: Pick<Project, "storyScenes">, s: Pick<Shot, "sceneId">): StoryScene | null {
  return s.sceneId ? p.storyScenes.find((x) => x.id === s.sceneId) ?? null : null;
}

/** The shot played before this one in the edit (scene masters are not played). */
export function previousShot(p: Pick<Project, "shots">, s: Shot): Shot | null {
  const played = inOrder(p.shots).filter((x) => x.role === "shot");
  const i = played.findIndex((x) => x.id === s.id);
  return i > 0 ? played[i - 1]! : null;
}

function inheritStart(own: ShotState, prev: ShotState | null): { start: ShotState; inherited: Array<keyof ShotState> } {
  if (!prev) return { start: own, inherited: [] };
  const start = { ...own };
  const inherited: Array<keyof ShotState> = [];
  for (const k of ["action", "positions", "expression"] as const) if (!own[k] && prev[k]) { start[k] = prev[k]; inherited.push(k); }
  if (!own.props.length && prev.props.length) { start.props = prev.props; inherited.push("props"); }
  return { start, inherited };
}

/** Resolve one shot of the contract. */
export function resolveShot(p: ContractProject, shot: Shot, facts: ResolveFacts): ResolvedShot {
  const issues: string[] = [];
  const scene = sceneOf(p, shot);
  if (shot.sceneId && !scene) issues.push(`Scene "${shot.sceneId}" is not in the plan.`);
  const prevShot = shot.role === "shot" ? previousShot(p, shot) : null;
  const connected = CONNECTED_LINKS.includes(shot.link) && prevShot !== null && (prevShot.sceneId ?? null) === (shot.sceneId ?? null);
  if (CONNECTED_LINKS.includes(shot.link) && prevShot && (prevShot.sceneId ?? null) !== (shot.sceneId ?? null)) {
    issues.push(`Linked as "${shot.link}" but the previous shot ${prevShot.id} is in another scene; its end state is not carried over.`);
  }
  // A people-free insert does not inherit the previous person's action, expression or props.
  const peopleFree = shot.technique !== "talking" && shot.technique !== "graphic" && !actorLockOn(shot) && !shot.refs.characterId && shot.refs.with.length === 0;
  const { start, inherited } = peopleFree ? { start: shot.state.start, inherited: [] as Array<keyof ShotState> } : inheritStart(shot.state.start, connected ? prevShot!.state.end : null);

  // set and location
  const setId = shot.lock.setId || scene?.locationId || null;
  if (scene?.locationId && shot.lock.setId && shot.lock.setId !== scene.locationId) issues.push(`The shot's set ${shot.lock.setId} differs from its scene's location ${scene.locationId}.`);
  const lib = setId ? facts.locations.find((l) => l.profile.id === setId) ?? null : null;
  if (setId && !lib) issues.push(`Location ${setId} has no approved plates in the library; it is described in words only.`);
  const plateAngle = lib ? plateAngleFor(lib, shot.camera) : null;
  const guideKey = plateAngle === "master_wide" ? "wide" : plateAngle;
  const location: ResolvedLocation | null = lib
    ? { id: lib.profile.id, name: lib.profile.displayName, layout: lib.profile.layoutNote, lighting: lib.profile.lighting, palette: lib.profile.palette, watchOut: lib.profile.watchOut, angleGuide: (guideKey && lib.profile.angleGuide[guideKey]) || "", plateAngle }
    : null;
  const lighting: Sourced<string> = shot.lock.lighting ? { value: shot.lock.lighting, from: "shot" } : scene?.lighting ? { value: scene.lighting, from: "scene" } : location?.lighting ? { value: location.lighting, from: "location" } : { value: "", from: "none" };

  // cast: the locked lead, then the other people the shot names
  const actorLock = actorLockOn(shot);
  const leadId = lockedActorId(p, shot);
  const ids = [...new Set([leadId, ...shot.refs.with].filter((x): x is string => Boolean(x)))];
  const cast: ResolvedCast[] = ids.map((id) => {
    const a = facts.actors.find((x) => x.id === id) ?? null;
    if (!a) issues.push(`Actor ${id} is not in the Actors library.`);
    const entry = scene?.cast.find((c) => c.actorId === id) ?? null;
    if (scene && !entry) issues.push(`${a?.displayName ?? id} is in shot ${shot.id} but not in the cast of scene ${scene.id}.`);
    const item = entry?.wardrobeId ? p.continuity.wardrobes.find((w) => w.id === entry.wardrobeId) ?? null : null;
    if (entry?.wardrobeId && !item) issues.push(`Wardrobe item ${entry.wardrobeId} is not in the plan.`);
    const lead = id === leadId;
    const wardrobe: Sourced<string> =
      lead && shot.lock.wardrobe !== null ? { value: shot.lock.wardrobe, from: "shot" }
      : item ? { value: item.description, from: "scene" }
      : entry?.wardrobe ? { value: entry.wardrobe, from: "scene" }
      : !scene && p.continuity.wardrobe ? { value: p.continuity.wardrobe, from: "project" }
      : a?.identity.baseWardrobe ? { value: a.identity.baseWardrobe, from: "actor" }
      : { value: "", from: "none" };
    // a wardrobe photo is only used when it is the wardrobe this shot resolves to (never against a text override)
    const wardrobeItem = item && wardrobe.from === "scene" && wardrobe.value === item.description ? item : null;
    return { actorId: id, name: a?.displayName ?? id, identity: identityOnly(a?.identity.promptIdentity ?? ""), lead, wardrobe, wardrobeItem, appearance: entry?.appearance ?? "", position: entry?.position ?? "" };
  });

  // props: the ones the shot names, plus any its start or end state places
  const named = new Set([...(shot.lock.props ?? []), ...start.props.map((x) => x.id), ...shot.state.end.props.map((x) => x.id)]);
  const props: ResolvedProp[] = [];
  for (const id of named) {
    const def = p.continuity.props.find((x) => x.id === id);
    if (!def) { issues.push(`Prop ${id} is not in the plan.`); continue; }
    if (scene && !scene.props.includes(id)) issues.push(`Prop ${def.name} is in shot ${shot.id} but not listed in scene ${scene.id}.`);
    props.push({ id, name: def.name, note: def.note, sheetFile: def.sheetFile, start: start.props.find((x) => x.id === id)?.where ?? "", end: shot.state.end.props.find((x) => x.id === id)?.where ?? "" });
  }
  if (connected && shot.link === "continuous") {
    for (const pe of prevShot!.state.end.props) {
      const now = shot.state.start.props.find((x) => x.id === pe.id);
      if (now && pe.where && now.where && now.where !== pe.where) issues.push(`Continuity: ${pe.id} ends shot ${prevShot!.id} "${pe.where}" but starts shot ${shot.id} "${now.where}".`);
    }
  }
  if (scene?.masterShotId && !p.shots.some((x) => x.id === scene.masterShotId)) issues.push(`Scene ${scene.id}'s master shot ${scene.masterShotId} does not exist.`);

  return {
    shotId: shot.id,
    order: shot.order,
    technique: shot.technique,
    role: shot.role,
    link: shot.link,
    beat: shot.beat,
    scene: scene ? { id: scene.id, title: scene.title, purpose: scene.purpose, implicit: false, masterShotId: scene.masterShotId } : { id: "", title: "", purpose: "", implicit: true, masterShotId: null },
    lines: p.script.lines.filter((l) => shot.lineIds.includes(l.id)),
    location,
    setting: scene?.setting ?? "",
    timeOfDay: scene?.timeOfDay ?? "",
    environment: scene?.environment ?? "",
    blocking: scene?.blocking ?? "",
    lighting,
    actorLock,
    cast,
    props,
    camera: { ...shot.camera, style: shot.lock.cameraStyle },
    pose: actorLock ? shot.lock.pose : "",
    start,
    end: shot.state.end ?? emptyState(),
    inherited,
    previous: prevShot ? { shotId: prevShot.id, sceneId: prevShot.sceneId, end: prevShot.state.end } : null,
    performance: shot.performance,
    mustKeep: shot.continuity.mustKeep,
    mustNotAppear: shot.continuity.mustNotAppear,
    text: { image: shot.imagePrompt, motion: shot.motionPrompt, negative: shot.negativePrompt },
    durationS: shot.durationS,
    clipS: shot.clipS ?? shot.durationS,
    issues,
  };
}

/** Every shot of the plan resolved, in story order (for the plan view and the benchmark reports). */
export function resolvePlan(p: ContractProject, facts: ResolveFacts): ResolvedShot[] {
  return inOrder(p.shots).map((s) => resolveShot(p, s, facts));
}

/**
 * Storyboard lock chips from the resolved shot (same wardrobe, set, light and props the
 * Generation Inspector shows). Generate blockers still come from `lockIssues` / `shotLocks`.
 */
export function lockTagsFromResolved(r: ResolvedShot, names: { actor?: string | null; set?: string | null } = {}): LockTag[] {
  const lead = r.cast.find((c) => c.lead);
  const wardrobe = lead?.wardrobe.value ?? "";
  return [
    { key: "actor", label: "Actor", value: r.actorLock ? (names.actor ?? lead?.name ?? lead?.actorId ?? "none") : "off", missing: r.actorLock && !lead },
    { key: "wardrobe", label: "Wardrobe", value: r.actorLock ? wardrobe || "as portrait" : "—", missing: false },
    { key: "set", label: "Set", value: names.set ?? r.location?.name ?? "none", missing: false },
    { key: "props", label: "Props", value: r.props.length ? r.props.map((x) => x.name).join(", ") : "none", missing: false },
    { key: "lighting", label: "Light", value: r.lighting.value || "set default", missing: false },
    { key: "camera", label: "Camera", value: [r.camera.size, r.camera.angle, r.camera.style ? CAMERA_STYLE_LABEL[r.camera.style] : ""].filter(Boolean).join(", ") || "not set", missing: !r.camera.size && !r.camera.angle },
    { key: "pose", label: "Pose", value: r.actorLock ? r.pose || "free" : "—", missing: false },
  ];
}
