/**
 * Director paste blocks -> a structured storyboard. Pure: no LLM, no I/O.
 *
 * Ported from MarketMonth's deterministic labelled-scene parser
 * (src/brain/channels/youtube-short/parse-labeled-scene-prompt.ts, read-only
 * reference) and widened from one scene to a whole document:
 *   - a heading is a whole line (optional trailing colon, any case), so words
 *     like "narration" inside a prompt never start a section;
 *   - single-value fields are `UPPERCASE KEY: value` at the start of a line;
 *   - unknown sections are reported and their text is dropped, never merged;
 *   - CHARACTER sub-heads inside an open field stay in that field;
 *   - validation fails closed (missing duration, video without motion...).
 * MarketMonth's own SCENE N blocks (VISUAL PROMPT / NARRATION / ON-SCREEN TEXT
 * / ASSET TYPE) are accepted too. Format reference: docs/06-production/DIRECTOR_PROMPT.md.
 */
import { SHOT_LINKS, type ShotLink, type ShotState, type StoryScene } from "@/lib/production/contract";
import { TECHNIQUES, type Technique } from "@/lib/projects/schema";

export type ClaimStatus = "VERIFIED" | "QUALIFIED" | "UNVERIFIED";
export type ParsedClaim = { id: string; text: string; source: string; status: ClaimStatus };
export type ParsedLine = { id: string; speaker: string | null; narration: string; voiceDirection: string };
export type ParsedRef = { kind: "scene" | "file"; id: string | null; file: string | null };
export type ParsedShot = {
  order: number;
  id: string;
  /** "SHOT" (Studio format) or "SCENE" (MarketMonth paste block). */
  source: "SHOT" | "SCENE";
  beat: string;
  technique: Technique | null;
  durationS: number | null;
  lineIds: string[];
  claimIds: string[];
  onScreenText: string;
  camera: { size: string; angle: string; move: string };
  refs: { characterId: string | null; voiceId: string | null; masterIds: string[] };
  imagePrompt: string;
  motionPrompt: string;
  negativePrompt: string;
  notes: string;
  startImage: ParsedRef | null;
  recipeId: string | null;
  seed: number | null;
  /** Project-relative reference image for an edit recipe (recipe input `image`). */
  referenceFile: string | null;
  motionRecipeId: string | null;
  mustKeep: string[];
  mustNotAppear: string[];
  /** Continuity locks the paste names (WARDROBE, PROPS, SET, LIGHTING, POSE, CAMERA STYLE); a key is present only when the paste gives it. */
  lock: ParsedLock;
  /** Contract fields the paste names (STORY SCENE, LINK, START/END STATE, PERFORMANCE, CLIP LENGTH); absent keys keep the shot's value. */
  contract: ParsedShotContract;
};
export type ParsedShotContract = Partial<{ sceneId: string | null; link: ShotLink; start: ShotState; end: ShotState; performance: string; clipS: number | null }>;
/** A STORY SCENE block: one place and time its shots share (the master shot is named by id). */
export type ParsedStoryScene = Omit<StoryScene, "order"> & { order: number };
export type ParsedLock = Partial<{ wardrobe: string; props: string[]; setId: string | null; lighting: string; pose: string; cameraStyle: "" | "handheld-selfie" | "tripod" }>;
export type ParsedCut = { shotId: string; inS: number; durationS: number; zoom: [number, number]; focus: [number, number]; focusTo: [number, number] | null; text: string };
export type DirectorProject = Partial<{ id: string; displayName: string; brandId: string; objective: string; durationS: number; width: number; height: number; fps: number; maxCutS: number; topic: string; audience: string; hook: string; takeaway: string; cta: string; disclaimer: string }>;

export type DirectorDoc = {
  project: DirectorProject;
  hookOptions: string[];
  claims: ParsedClaim[];
  lines: ParsedLine[];
  shots: ParsedShot[];
  /** STORY SCENE blocks in paste order; empty = the paste does not change the project's scenes. */
  storyScenes: ParsedStoryScene[];
  /** Narrative beats from a structured plan. A paste leaves this empty and the project's beats stay. */
  beats: Array<{ id: string; purpose: string; change: string; question: string; reveal: string; withhold: string; lineIds: string[] }>;
  /** Null when the paste has no EDIT block (keep the project's edit). */
  cuts: ParsedCut[] | null;
  errors: string[];
  warnings: string[];
  /** Labelled sections or fields that were not understood (their text was dropped). */
  unknown: string[];
  /** Non-empty lines outside any block (research notes, scores...). */
  ignoredLines: number;
};

// ----------------------------------------------------------------- headings

type BlockKind = "PROJECT" | "HOOKS" | "CLAIM" | "LINE" | "SHOT" | "SCENE" | "STORY" | "EDIT";
type Block = { kind: BlockKind; label: string; inline: Record<string, string>; sections: Record<string, string[]>; order: number };

/** Strip markdown decoration ChatGPT adds around headings: #, >, **, list bullets. */
function undecorate(line: string): string {
  return line.trim().replace(/^[#>*_\s]+/, "").replace(/[*_\s]+$/, "").trim();
}

/** Whole-line heading core (MarketMonth headerCore): upper-cased, single spaces, optional trailing colon. */
function headerCore(line: string): string | null {
  const t = undecorate(line);
  if (!t) return null;
  return t.replace(/\s*:\s*$/, "").replace(/\s+/g, " ").toUpperCase();
}

function matchBlock(line: string): { kind: BlockKind; label: string; order: number } | null {
  const core = headerCore(line);
  if (!core) return null;
  if (core === "PROJECT") return { kind: "PROJECT", label: "", order: 0 };
  if (core === "HOOK OPTIONS" || core === "HOOKS") return { kind: "HOOKS", label: "", order: 0 };
  if (core === "EDIT" || core === "CUTS") return { kind: "EDIT", label: "", order: 0 };
  let m = core.match(/^CLAIM\s+([A-Z0-9][A-Z0-9_-]*)$/);
  if (m) return { kind: "CLAIM", label: m[1]!, order: 0 };
  m = core.match(/^LINE\s+([A-Z0-9][A-Z0-9_-]*)$/);
  if (m) return { kind: "LINE", label: m[1]!, order: 0 };
  // "STORY SCENE lot" is a narrative scene; "SCENE 3" stays MarketMonth's name for a shot.
  m = core.match(/^STORY SCENE\s+([A-Z0-9][A-Z0-9-]*)$/);
  if (m) return { kind: "STORY", label: m[1]!.toLowerCase(), order: 0 };
  m = core.match(/^(SHOT|SCENE)\s+(\d{1,3})(?:\s*[:\-–—]\s*([A-Z0-9][A-Z0-9-]*))?$/);
  if (m) return { kind: m[1] as "SHOT" | "SCENE", label: (m[3] ?? "").toLowerCase(), order: Number(m[2]) };
  return null;
}

/** Multi-line sections per block (heading alias -> canonical name). */
const SECTIONS: Partial<Record<BlockKind, Record<string, string>>> = {
  CLAIM: { TEXT: "text", CLAIM: "text", SOURCE: "source", SOURCES: "source" },
  LINE: { NARRATION: "narration", "VOICE DIRECTION": "voiceDirection", "VOICEOVER DIRECTION": "voiceDirection", "PERFORMANCE DIRECTION": "voiceDirection" },
  SHOT: {
    "IMAGE PROMPT": "imagePrompt", "VISUAL PROMPT": "imagePrompt",
    "MOTION PROMPT": "motionPrompt", "VIDEO PROMPT": "motionPrompt", "MOTION INSTRUCTIONS": "motionPrompt",
    "NEGATIVE PROMPT": "negativePrompt", "MUST AVOID": "negativePrompt",
    "ON-SCREEN TEXT": "onScreenText", "ON SCREEN TEXT": "onScreenText",
    NARRATION: "narration", "VOICE DIRECTION": "voiceDirection", "VOICEOVER DIRECTION": "voiceDirection", "PERFORMANCE DIRECTION": "voiceDirection",
    NOTES: "notes", "DIRECTOR NOTES": "notes", "ASSET TYPE": "assetType",
    "START STATE": "startState", "END STATE": "endState", PERFORMANCE: "performance",
  },
  STORY: { CAST: "cast", BLOCKING: "blocking", SETTING: "setting", ENVIRONMENT: "environment", PURPOSE: "purpose" },
};
SECTIONS.SCENE = SECTIONS.SHOT;

/** Single-value `KEY: value` fields per block (written in upper case). */
const INLINE: Partial<Record<BlockKind, string[]>> = {
  PROJECT: ["ID", "TITLE", "BRAND", "OBJECTIVE", "DURATION", "SIZE", "FPS", "MAX CUT", "TOPIC", "AUDIENCE", "HOOK", "TAKEAWAY", "CTA", "DISCLAIMER"],
  CLAIM: ["STATUS", "SOURCE", "TEXT"],
  LINE: ["SPEAKER", "NARRATION", "VOICE DIRECTION"],
  SHOT: ["ID", "BEAT", "PURPOSE", "STORY PURPOSE", "EMOTIONAL BEAT", "TRANSITION", "TEXT-SAFE AREA", "TECHNIQUE", "ASSET TYPE", "DURATION", "LINES", "CLAIMS", "CHARACTER", "VOICE", "MASTERS", "FRAMING", "SHOT SIZE", "ANGLE", "MOVE", "CAMERA MOVE", "START IMAGE", "RECIPE", "REFERENCE", "SEED", "MOTION RECIPE", "MUST KEEP", "MUST NOT APPEAR", "WARDROBE", "PROPS", "SET", "LIGHTING", "POSE", "CAMERA STYLE", "STORY SCENE", "LINK", "CLIP LENGTH", "START STATE", "END STATE", "PERFORMANCE"],
  STORY: ["TITLE", "PURPOSE", "LOCATION", "SETTING", "TIME", "TIME OF DAY", "LIGHTING", "ENVIRONMENT", "PROPS", "BLOCKING", "MASTER", "CAST"],
};
INLINE.SCENE = INLINE.SHOT;

/** Sections that are reported and dropped (MarketMonth: OVERLAY DESIGN NOTES never contaminates fields). */
const DROP_SECTIONS = new Set(["OVERLAY DESIGN NOTES", "SOURCE NOTES", "CITATIONS", "CHARACTER", "CHARACTER PROMPT", "CHARACTER IDENTITY", "CHARACTER CONTINUITY", "CHARACTER CONTINUITY PROMPT", "CHARACTER NAME"]);
/** Of those, these never interrupt an open field (MarketMonth: CHARACTER sub-heads stay inside MOTION/VISUAL). */
const SOFT_DROP = new Set([...DROP_SECTIONS].filter((s) => s.startsWith("CHARACTER")));

const isRule = (line: string) => /^\s*(```.*|[-=_*~]{3,})\s*$/.test(line);
const isEnd = (line: string) => /^(END|END OF BLOCKS|END STUDIO BLOCKS)$/.test(headerCore(line) ?? "");
const isBegin = (line: string) => headerCore(line) === "BEGIN STUDIO BLOCKS";

function inlineMatch(line: string, keys: string[] | undefined): { key: string; value: string } | null {
  const t = undecorate(line.replace(/^\s*[-•]\s+/, ""));
  const m = t.match(/^([A-Z][A-Z0-9 \-/]*?)\s*:\s*(.*)$/);
  if (!m || !keys?.includes(m[1]!)) return null;
  // Drop a trailing template comment: "DURATION: 6.2     (seconds of media)".
  return { key: m[1]!, value: m[2]!.replace(/\s{2,}\([^)]*\)\s*$/, "").trim() };
}

// -------------------------------------------------------------------- split

function splitBlocks(text: string): { blocks: Block[]; unknown: string[]; ignoredLines: number } {
  let lines = text.replace(/\r\n?/g, "\n").split("\n");
  const begin = lines.findIndex(isBegin);
  if (begin >= 0) {
    const endRel = lines.slice(begin + 1).findIndex((l) => headerCore(l) === "END STUDIO BLOCKS");
    lines = lines.slice(begin + 1, endRel >= 0 ? begin + 1 + endRel : undefined);
  }
  const blocks: Block[] = [];
  const unknown: string[] = [];
  let ignoredLines = 0;
  let block: Block | null = null;
  let active: { kind: "section"; name: string } | { kind: "drop" } | null = null;
  const note = (u: string) => { if (!unknown.includes(u)) unknown.push(u); };

  for (const line of lines) {
    if (isRule(line)) continue;
    if (isEnd(line)) { block = null; active = null; continue; }
    const b = matchBlock(line);
    if (b) {
      block = { ...b, inline: {}, sections: {} };
      blocks.push(block);
      active = null;
      continue;
    }
    if (!block) { if (line.trim()) ignoredLines++; continue; }

    if (block.kind === "HOOKS" || block.kind === "EDIT") {
      (block.sections.items ??= []).push(line);
      continue;
    }
    const core = headerCore(line);
    const sec = core ? SECTIONS[block.kind]?.[core] : undefined;
    if (sec) {
      active = { kind: "section", name: sec };
      block.sections[sec] ??= [];
      continue;
    }
    if (core && DROP_SECTIONS.has(core) && !(SOFT_DROP.has(core) && active?.kind === "section")) {
      note(`${block.kind} ${block.label || block.order}: ${core}`);
      active = { kind: "drop" };
      continue;
    }
    const kv = inlineMatch(line, INLINE[block.kind]);
    if (kv) {
      const asSection = SECTIONS[block.kind]?.[kv.key];
      if (asSection) {
        // "NARRATION: Hello" starts the section with text on the same line.
        active = { kind: "section", name: asSection };
        (block.sections[asSection] ??= []).push(kv.value);
      } else {
        block.inline[kv.key] = kv.value;
        active = null;
      }
      continue;
    }
    if (active?.kind === "section") block.sections[active.name]!.push(line);
    else if (active?.kind === "drop") continue;
    else if (line.trim()) {
      const looksLabel = /^[A-Z][A-Z0-9 \-/]{2,40}\s*:/.exec(undecorate(line));
      if (looksLabel) note(`${block.kind} ${block.label || block.order}: ${looksLabel[0].replace(/\s*:$/, "")}`);
      else ignoredLines++;
    }
  }
  return { blocks, unknown, ignoredLines };
}

const body = (b: Block, name: string): string | undefined => (b.sections[name] ? b.sections[name]!.join("\n").replace(/^\s+|\s+$/g, "") : undefined);
const list = (v: string | undefined) => (v ? v.split(/[;,]/).map((x) => x.trim()).filter(Boolean) : []);
const num = (v: string | undefined) => (v === undefined || v === "" ? null : Number(v.replace(/s$/i, "")));
const slug = (v: string) => v.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

// -------------------------------------------------------------------- parse

export function parseDirector(text: string): DirectorDoc {
  const { blocks, unknown, ignoredLines } = splitBlocks(text);
  const errors: string[] = [];
  const warnings: string[] = [];
  const doc: DirectorDoc = { project: {}, hookOptions: [], claims: [], lines: [], shots: [], storyScenes: [], beats: [], cuts: null, errors, warnings, unknown, ignoredLines };
  if (!blocks.length) {
    errors.push("No Director blocks found (PROJECT, CLAIM, LINE, SHOT or SCENE headings on their own line).");
    return doc;
  }

  for (const b of blocks) {
    if (b.kind === "PROJECT") projectBlock(b, doc);
    else if (b.kind === "HOOKS") doc.hookOptions.push(...(b.sections.items ?? []).map((l) => l.trim().replace(/^(\d+[.)]|[-•*])\s*/, "").trim()).filter(Boolean));
    else if (b.kind === "CLAIM") {
      const status = (b.inline.STATUS ?? "UNVERIFIED").toUpperCase();
      if (!["VERIFIED", "QUALIFIED", "UNVERIFIED"].includes(status)) errors.push(`CLAIM ${b.label}: STATUS must be VERIFIED, QUALIFIED or UNVERIFIED (got ${status}).`);
      const text = body(b, "text") ?? b.inline.TEXT ?? "";
      if (!text) errors.push(`CLAIM ${b.label}: TEXT is required.`);
      doc.claims.push({ id: b.label, text, source: body(b, "source") ?? b.inline.SOURCE ?? "", status: status as ClaimStatus });
    } else if (b.kind === "LINE") {
      const narration = body(b, "narration") ?? "";
      if (!narration) errors.push(`LINE ${b.label}: NARRATION is required.`);
      doc.lines.push({ id: b.label, speaker: b.inline.SPEAKER || null, narration, voiceDirection: body(b, "voiceDirection") ?? "" });
    } else if (b.kind === "EDIT") doc.cuts = editBlock(b, errors);
    else if (b.kind === "STORY") storyBlock(b, doc);
    else shotBlock(b, doc);
  }
  validateDirectorDoc(doc);
  return doc;
}

function projectBlock(b: Block, doc: DirectorDoc) {
  const i = b.inline;
  const p = doc.project;
  if (i.ID) p.id = slug(i.ID);
  if (i.TITLE) p.displayName = i.TITLE;
  if (i.BRAND) p.brandId = slug(i.BRAND);
  if (i.OBJECTIVE) p.objective = i.OBJECTIVE;
  for (const [k, f] of [["DURATION", "durationS"], ["FPS", "fps"], ["MAX CUT", "maxCutS"]] as const) {
    if (i[k] !== undefined) {
      const n = num(i[k]);
      if (n === null || !Number.isFinite(n) || n <= 0) doc.errors.push(`PROJECT: ${k} must be a positive number (got "${i[k]}").`);
      else p[f] = n;
    }
  }
  if (i.SIZE) {
    const m = i.SIZE.match(/^(\d{3,5})\s*[x×]\s*(\d{3,5})$/i);
    if (m) { p.width = Number(m[1]); p.height = Number(m[2]); } else doc.errors.push(`PROJECT: SIZE must look like 1080x1920 (got "${i.SIZE}").`);
  }
  for (const [k, f] of [["TOPIC", "topic"], ["AUDIENCE", "audience"], ["HOOK", "hook"], ["TAKEAWAY", "takeaway"], ["CTA", "cta"], ["DISCLAIMER", "disclaimer"]] as const) if (i[k]) p[f] = i[k];
}

function editBlock(b: Block, errors: string[]): ParsedCut[] {
  const cuts: ParsedCut[] = [];
  for (const raw of b.sections.items ?? []) {
    const line = raw.trim().replace(/^(\d+[.)]|[-•*])\s*/, "");
    if (!line) continue;
    const m = line.match(/^([a-z0-9][a-z0-9-]*)\s+(\d+(?:\.\d+)?)\s*-\s*(\d+(?:\.\d+)?)\b(.*)$/i);
    if (!m) { errors.push(`EDIT: cannot read "${line}" (expected: <shot-id> <in>-<out> [zoom a-b] [pan x,y-x,y] [text: ...]).`); continue; }
    const [, shotId, a, z, rest = ""] = m;
    const inS = Number(a), outS = Number(z);
    if (!(outS > inS)) { errors.push(`EDIT: ${shotId} ${a}-${z}: out must be after in.`); continue; }
    const textAt = rest.search(/\btext\s*:/i);
    const opts = textAt >= 0 ? rest.slice(0, textAt) : rest;
    const text = textAt >= 0 ? rest.slice(textAt).replace(/^text\s*:\s*/i, "").trim().replace(/^"|"$/g, "").replace(/\s*\/\s*/g, "\n") : "";
    const zm = opts.match(/zoom\s+(\d+(?:\.\d+)?)\s*-\s*(\d+(?:\.\d+)?)/i);
    const pm = opts.match(/pan\s+([\d.]+)\s*,\s*([\d.]+)\s*-\s*([\d.]+)\s*,\s*([\d.]+)/i);
    const fm = opts.match(/focus\s+([\d.]+)\s*,\s*([\d.]+)/i);
    cuts.push({
      shotId: shotId!.toLowerCase(),
      inS,
      durationS: Math.round((outS - inS) * 1000) / 1000,
      zoom: zm ? [Number(zm[1]), Number(zm[2])] : [1, 1],
      focus: pm ? [Number(pm[1]), Number(pm[2])] : fm ? [Number(fm[1]), Number(fm[2])] : [0.5, 0.5],
      focusTo: pm ? [Number(pm[3]), Number(pm[4])] : null,
      text,
    });
  }
  return cuts;
}

function parseRef(v: string): ParsedRef | null {
  const m = v.trim().match(/^(scene|file)\s*[: ]\s*(\S+)$/i);
  if (!m) return null;
  return m[1]!.toLowerCase() === "scene" ? { kind: "scene", id: m[2]!, file: null } : { kind: "file", id: null, file: m[2]! };
}

function shotBlock(b: Block, doc: DirectorDoc) {
  const i = b.inline;
  const where = `${b.kind} ${b.order}`;
  const id = slug(i.ID || b.label || `s${String(b.order).padStart(2, "0")}`);
  const asset = (i["ASSET TYPE"] ?? body(b, "assetType") ?? "").trim().toLowerCase();
  let technique: Technique | null = null;
  const t = (i.TECHNIQUE ?? "").trim().toLowerCase();
  if (t) {
    if ((TECHNIQUES as readonly string[]).includes(t)) technique = t as Technique;
    else doc.errors.push(`${where}: TECHNIQUE must be one of ${TECHNIQUES.join(", ")} (got "${t}").`);
  } else if (asset) {
    if (asset === "image") technique = "still-motion";
    else if (asset === "video") technique = i.CHARACTER ? "talking" : "broll-i2v";
    else doc.errors.push(`${where}: ASSET TYPE must be "image" or "video" (got ${JSON.stringify(asset)}).`);
  } else doc.errors.push(`${where}: TECHNIQUE (or ASSET TYPE) is required.`);

  const lineIds = list(i.LINES).map((x) => x.toUpperCase());
  const narration = body(b, "narration");
  if (narration) {
    // MarketMonth SCENE block: the scene's spoken words become its own script line.
    const lid = `L-${id.toUpperCase()}`;
    doc.lines.push({ id: lid, speaker: i.CHARACTER || null, narration, voiceDirection: body(b, "voiceDirection") ?? "" });
    lineIds.push(lid);
  }
  let durationS = num(i.DURATION);
  if (durationS !== null && (!Number.isFinite(durationS) || durationS <= 0)) {
    doc.errors.push(`${where}: DURATION must be a positive number of seconds (got "${i.DURATION}").`);
    durationS = null;
  }
  if (durationS === null) {
    if (b.kind === "SCENE") {
      durationS = narration ? Math.max(2, Math.round((narration.split(/\s+/).length / 2.5) * 10) / 10) : 3;
      doc.warnings.push(`${where}: no DURATION; ${narration ? `estimated ${durationS}s from the narration (2.5 words/s)` : "using 3s"}.`);
    } else if (!i.DURATION) doc.errors.push(`${where}: DURATION is required.`);
  }
  let startImage: ParsedRef | null = null;
  if (i["START IMAGE"]) {
    startImage = parseRef(i["START IMAGE"]);
    if (!startImage) doc.errors.push(`${where}: START IMAGE must be "scene <id>" or "file <project-relative path>" (got "${i["START IMAGE"]}").`);
  }
  let referenceFile: string | null = null;
  if (i.REFERENCE) {
    const r = parseRef(i.REFERENCE.match(/^(scene|file)\b/i) ? i.REFERENCE : `file ${i.REFERENCE}`);
    if (r?.kind === "file") referenceFile = r.file;
    else doc.errors.push(`${where}: REFERENCE must be "file <project-relative path>" (got "${i.REFERENCE}").`);
  }
  const seed = num(i.SEED);
  if (seed !== null && !Number.isInteger(seed)) doc.errors.push(`${where}: SEED must be a whole number.`);
  const extraNotes = (["PURPOSE", "STORY PURPOSE", "EMOTIONAL BEAT", "TRANSITION", "TEXT-SAFE AREA"] as const).filter((k) => i[k] && !(k.endsWith("PURPOSE") && !i.BEAT)).map((k) => `${k[0]}${k.slice(1).toLowerCase()}: ${i[k]}`);
  const notes = [body(b, "notes") ?? "", ...extraNotes].filter(Boolean).join("\n");

  doc.shots.push({
    order: b.order,
    id,
    source: b.kind as "SHOT" | "SCENE",
    beat: i.BEAT || i.PURPOSE || i["STORY PURPOSE"] || "",
    technique,
    durationS,
    lineIds,
    claimIds: list(i.CLAIMS).map((x) => x.toUpperCase()).filter((x) => x && x !== "NONE" && x !== "NA" && x !== "N/A" && x !== "-"),
    onScreenText: body(b, "onScreenText") ?? "",
    camera: { size: i.FRAMING || i["SHOT SIZE"] || "", angle: i.ANGLE || "", move: i.MOVE || i["CAMERA MOVE"] || "" },
    refs: { characterId: i.CHARACTER ? slug(i.CHARACTER) : null, voiceId: i.VOICE ? slug(i.VOICE) : null, masterIds: list(i.MASTERS) },
    imagePrompt: body(b, "imagePrompt") ?? "",
    motionPrompt: body(b, "motionPrompt") ?? "",
    negativePrompt: body(b, "negativePrompt") ?? "",
    notes,
    startImage,
    recipeId: i.RECIPE ? slug(i.RECIPE) : null,
    seed: seed !== null && Number.isInteger(seed) ? seed : null,
    referenceFile,
    motionRecipeId: i["MOTION RECIPE"] ? slug(i["MOTION RECIPE"]) : null,
    mustKeep: list(i["MUST KEEP"]),
    mustNotAppear: list(i["MUST NOT APPEAR"]),
    lock: shotLock(i, where, doc),
    contract: shotContract(b, where, doc),
  });
}

/** STORY SCENE <id>: CAST lines are "actor-id | wardrobe | position" (wardrobe and position optional). */
function storyBlock(b: Block, doc: DirectorDoc) {
  const i = b.inline;
  const where = `STORY SCENE ${b.label}`;
  const text = (k: string, sec: string) => body(b, sec) ?? i[k] ?? "";
  const castLines = (body(b, "cast") ?? "").split("\n").map((l) => l.trim().replace(/^(\d+[.)]|[-•*])\s*/, "")).filter(Boolean);
  const cast = castLines.map((l) => {
    const [actor = "", wardrobe = "", position = ""] = l.split("|").map((x) => x.trim());
    return { actorId: slug(actor), wardrobeId: null, wardrobe, appearance: "", position };
  });
  for (const c of cast) if (!c.actorId) doc.errors.push(`${where}: a CAST line has no actor id.`);
  const master = (i.MASTER ?? "").trim();
  doc.storyScenes.push({
    id: b.label,
    order: doc.storyScenes.length + 1,
    title: i.TITLE ?? "",
    purpose: text("PURPOSE", "purpose"),
    locationId: i.LOCATION && !NONE.test(i.LOCATION.trim()) ? slug(i.LOCATION) : null,
    setting: text("SETTING", "setting"),
    timeOfDay: i["TIME OF DAY"] ?? i.TIME ?? "",
    lighting: i.LIGHTING ?? "",
    environment: text("ENVIRONMENT", "environment"),
    cast,
    props: i.PROPS && !NONE.test(i.PROPS.trim()) ? list(i.PROPS).map(slug).filter(Boolean) : [],
    blocking: text("BLOCKING", "blocking"),
    masterShotId: master && !NONE.test(master) ? slug(master) : null,
  });
}

/**
 * START STATE / END STATE: lines "Action: ...", "Position: ...", "Expression: ...", "Prop <id>: where";
 * a line without a key is the action.
 */
function parseState(text: string, where: string, doc: DirectorDoc): ShotState {
  const st: ShotState = { action: "", positions: "", expression: "", props: [] };
  const add = (cur: string, v: string) => (cur ? `${cur} ${v}` : v);
  for (const raw of text.split("\n")) {
    const l = raw.trim().replace(/^[-•*]\s*/, "");
    if (!l) continue;
    const m = l.match(/^(action|positions?|blocking|expression|prop\s+([a-z0-9][a-z0-9 -]*))\s*:\s*(.*)$/i);
    if (!m) { st.action = add(st.action, l); continue; }
    const k = m[1]!.toLowerCase();
    const v = m[3]!.trim();
    if (k === "action") st.action = add(st.action, v);
    else if (k.startsWith("position") || k === "blocking") st.positions = add(st.positions, v);
    else if (k === "expression") st.expression = add(st.expression, v);
    else {
      const id = slug(m[2]!);
      if (st.props.some((p) => p.id === id)) doc.errors.push(`${where}: prop ${id} is placed twice in one state.`);
      else st.props.push({ id, where: v });
    }
  }
  return st;
}

function shotContract(b: Block, where: string, doc: DirectorDoc): ParsedShotContract {
  const i = b.inline;
  const out: ParsedShotContract = {};
  if (i["STORY SCENE"] !== undefined) out.sceneId = NONE.test(i["STORY SCENE"].trim()) || !i["STORY SCENE"].trim() ? null : slug(i["STORY SCENE"]);
  if (i.LINK !== undefined) {
    const v = slug(i.LINK);
    if ((SHOT_LINKS as readonly string[]).includes(v)) out.link = v as ShotLink;
    else doc.errors.push(`${where}: LINK must be one of ${SHOT_LINKS.join(", ")} (got "${i.LINK}").`);
  }
  const start = body(b, "startState");
  if (start !== undefined) out.start = parseState(start, where, doc);
  const end = body(b, "endState");
  if (end !== undefined) out.end = parseState(end, where, doc);
  const perf = body(b, "performance");
  if (perf !== undefined) out.performance = perf;
  if (i["CLIP LENGTH"] !== undefined) {
    const n = NONE.test(i["CLIP LENGTH"].trim()) ? null : num(i["CLIP LENGTH"]);
    if (n !== null && (!Number.isFinite(n) || n <= 0)) doc.errors.push(`${where}: CLIP LENGTH must be a positive number of seconds (got "${i["CLIP LENGTH"]}").`);
    else out.clipS = n;
  }
  return out;
}

const NONE = /^(none|no|n\/a|na|-)$/i;

/** The continuity lock fields a SHOT names (absent keys keep the shot's current value on a re-import). */
function shotLock(i: Record<string, string>, where: string, doc: DirectorDoc): ParsedLock {
  const out: ParsedLock = {};
  if (i.WARDROBE !== undefined) out.wardrobe = i.WARDROBE.trim();
  if (i.PROPS !== undefined) out.props = NONE.test(i.PROPS.trim()) ? [] : list(i.PROPS).map(slug).filter(Boolean);
  if (i.SET !== undefined) out.setId = NONE.test(i.SET.trim()) || !i.SET.trim() ? null : slug(i.SET);
  if (i.LIGHTING !== undefined) out.lighting = i.LIGHTING.trim();
  if (i.POSE !== undefined) out.pose = i.POSE.trim();
  if (i["CAMERA STYLE"] !== undefined) {
    const v = i["CAMERA STYLE"].trim().toLowerCase();
    if (!v || NONE.test(v)) out.cameraStyle = "";
    else if (/selfie|handheld/.test(v)) out.cameraStyle = "handheld-selfie";
    else if (/tripod|locked/.test(v)) out.cameraStyle = "tripod";
    else doc.errors.push(`${where}: CAMERA STYLE must be "handheld selfie", "tripod" or "none" (got "${i["CAMERA STYLE"]}").`);
  }
  return out;
}

// ----------------------------------------------------------------- validate

/** Same setup = same technique, framing and subject (presenter or start image). */
export function setupKey(s: Pick<ParsedShot, "technique" | "camera" | "refs" | "startImage">): string {
  const subject = s.refs.characterId ?? (s.startImage ? `${s.startImage.kind}:${s.startImage.id ?? s.startImage.file}` : "");
  return [s.technique, s.camera.size.toLowerCase().trim(), subject].join("|");
}

/** The checks a paste gets after parsing; also run on a plan assembled from structured task outputs. */
export function validateDirectorDoc(doc: DirectorDoc) {
  const { errors, warnings } = doc;
  const dup = (xs: string[]) => [...new Set(xs.filter((x, k) => xs.indexOf(x) !== k))];
  for (const d of dup(doc.shots.map((s) => s.id))) errors.push(`Duplicate shot id ${d}.`);
  for (const d of dup(doc.shots.map((s) => String(s.order)))) errors.push(`Duplicate shot number ${d}.`);
  for (const d of dup(doc.lines.map((l) => l.id))) errors.push(`Duplicate line id ${d}.`);
  for (const d of dup(doc.claims.map((c) => c.id))) errors.push(`Duplicate claim id ${d}.`);
  for (const d of dup(doc.storyScenes.map((c) => c.id))) errors.push(`Duplicate story scene ${d}.`);
  const sceneIds = new Set(doc.storyScenes.map((x) => x.id));
  for (const sc of doc.storyScenes) {
    const m = sc.masterShotId ? doc.shots.find((x) => x.id === sc.masterShotId) : undefined;
    if (sc.masterShotId && !m) errors.push(`STORY SCENE ${sc.id}: MASTER ${sc.masterShotId} is not a shot in this paste.`);
    else if (m && m.contract.sceneId !== sc.id) errors.push(`STORY SCENE ${sc.id}: MASTER ${m.id} must name STORY SCENE: ${sc.id}.`);
  }
  for (const s of doc.shots) if (s.contract.sceneId && doc.storyScenes.length && !sceneIds.has(s.contract.sceneId)) errors.push(`${s.source} ${s.order} (${s.id}): STORY SCENE ${s.contract.sceneId} is not one of the paste's STORY SCENE blocks.`);
  const lineIds = new Set(doc.lines.map((l) => l.id));
  const claimIds = new Set(doc.claims.map((c) => c.id));
  for (const s of doc.shots) {
    const where = `${s.source} ${s.order} (${s.id})`;
    for (const l of s.lineIds) if (!lineIds.has(l)) errors.push(`${where}: unknown line ${l}.`);
    for (const c of s.claimIds) if (!claimIds.has(c)) errors.push(`${where}: unknown claim ${c}.`);
    if ((s.technique === "talking" || s.technique === "broll-i2v") && !s.motionPrompt) errors.push(`${where}: a ${s.technique} shot needs a MOTION PROMPT.`);
    if ((s.technique === "still-motion" || s.technique === "graphic") && !s.imagePrompt && !s.startImage) errors.push(`${where}: a ${s.technique} shot needs an IMAGE PROMPT or a START IMAGE.`);
    if (s.technique === "talking" && !s.refs.characterId) warnings.push(`${where}: talking shot has no CHARACTER (attach an actor before generating).`);
    if (s.technique === "talking" && !s.lineIds.length) warnings.push(`${where}: talking shot has no LINES.`);
  }
  // Craft checks (warnings): hooks, claims, pacing, variety.
  if (doc.hookOptions.length < 3) warnings.push(`HOOK OPTIONS: ${doc.hookOptions.length} given; the Director method asks for 3.`);
  for (const c of doc.claims) if (c.status !== "VERIFIED") warnings.push(`CLAIM ${c.id} is ${c.status}${c.source ? "" : " and has no SOURCE"}: keep it out of the script until verified.`);
  for (const c of doc.claims) if (c.status === "VERIFIED" && !c.source) warnings.push(`CLAIM ${c.id} is VERIFIED but has no SOURCE.`);
  const maxCut = doc.project.maxCutS ?? 3;
  const byId = new Map(doc.shots.map((s) => [s.id, s]));
  if (doc.cuts) {
    let t = 0;
    const firstAt = new Map<string, { at: number; inS: number }>();
    doc.cuts.forEach((c, k) => {
      const s = byId.get(c.shotId);
      const n = `EDIT cut ${k + 1} (${c.shotId})`;
      if (!s) { errors.push(`${n}: unknown shot.`); t += c.durationS; return; }
      if (s.durationS !== null && c.inS + c.durationS > s.durationS + 1e-6) warnings.push(`${n}: runs past the shot's ${s.durationS}s.`);
      if (c.durationS > maxCut + 1e-6) warnings.push(`${n}: ${c.durationS}s on screen; pacing limit is ${maxCut}s.`);
      if (s.technique === "talking") {
        if (c.durationS > maxCut + 1e-6) warnings.push(`${n}: presenter on screen ${c.durationS}s; keep each on-screen stretch under ${maxCut} s and cover the rest with B-roll over the speaker's audio.`);
        const f = firstAt.get(s.id);
        if (!f) firstAt.set(s.id, { at: t, inS: c.inS });
        else {
          const expected = Math.round((f.inS + (t - f.at)) * 100) / 100;
          if (Math.abs(expected - c.inS) > 0.05) warnings.push(`${n}: in ${c.inS}s, but the speaker's audio is at ${expected}s here; the lips will drift (use in ${expected}).`);
        }
      }
      const prev = k > 0 ? byId.get(doc.cuts![k - 1]!.shotId) : undefined;
      if (prev && s.id !== prev.id && setupKey(prev) === setupKey(s)) warnings.push(`${n}: same setup as the cut before (${setupKey(s)}); change framing or subject.`);
      t += c.durationS;
    });
    if (doc.project.durationS && Math.abs(t - doc.project.durationS) > 0.5) warnings.push(`EDIT runs ${t.toFixed(2)}s; PROJECT DURATION is ${doc.project.durationS}s.`);
  } else {
    const ordered = [...doc.shots].sort((a, b) => a.order - b.order);
    ordered.forEach((s, k) => {
      const prev = ordered[k - 1];
      if (prev && setupKey(prev) === setupKey(s)) warnings.push(`SHOT ${s.order} (${s.id}): same setup as shot ${prev.order}; change framing or subject.`);
      if (s.technique === "talking" && s.durationS !== null && s.durationS > maxCut) warnings.push(`SHOT ${s.order} (${s.id}): presenter on screen ${s.durationS}s with no EDIT block; add an EDIT block with B-roll cuts over the speaker's audio.`);
    });
  }
}
