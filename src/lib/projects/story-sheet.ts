/**
 * The storytelling sheet: a read-only view of the saved project. Lines come from the script
 * (so a later human edit is what the sheet shows), shots from the shot list, and groups from
 * the narrative beats. It does not read the intelligence run files.
 */
export type SheetLine = { id: string; speaker: string | null; narration: string; voiceS: number | null };
export type SheetShot = {
  id: string;
  editorialS: number;
  sourceS: number | null;
  imagePrompt: string;
  motionPrompt: string;
  onScreenText: string;
  camera: string;
  thumb: string | null;
};
export type SheetGroup = {
  id: string;
  purpose: string;
  change: string;
  question: string;
  reveal: string;
  withhold: string;
  lines: SheetLine[];
  shots: SheetShot[];
};

type Line = { id: string; speaker: string | null; narration: string };
type Shot = {
  id: string;
  beat: string;
  durationS: number;
  clipS: number | null;
  imagePrompt: string;
  motionPrompt: string;
  onScreenText: string;
  camera: { size: string; angle: string; move: string };
  lineIds: string[];
  startImage: { kind: string; id: string | null; file: string | null } | null;
  audio: { kind: string; file: string | null } | null;
};
export type SheetSource = {
  id: string;
  beats: Array<{ id: string; purpose: string; change: string; question: string; reveal: string; withhold: string; lineIds: string[] }>;
  script: { lines: Line[] };
  shots: Shot[];
  edit: { cuts: Array<{ shotId: string; durationS: number }> };
};

function thumb(projectId: string, image: Shot["startImage"]): string | null {
  if (!image?.file) return null;
  if (image.kind === "file") return `/api/projects/${projectId}/media/${image.file}`;
  if (image.kind === "scene" && image.id) return `/api/scenes/${image.id}/media/${image.file}`;
  return null;
}

function shotRow(projectId: string, s: Shot, cuts: SheetSource["edit"]["cuts"]): SheetShot {
  const own = cuts.filter((c) => c.shotId === s.id);
  const editorial = own.length ? own.reduce((t, c) => t + c.durationS, 0) : s.durationS;
  return {
    id: s.id,
    editorialS: editorial,
    sourceS: s.clipS,
    imagePrompt: s.imagePrompt,
    motionPrompt: s.motionPrompt,
    onScreenText: s.onScreenText,
    camera: [s.camera.size, s.camera.angle, s.camera.move].filter(Boolean).join(", "),
    thumb: thumb(projectId, s.startImage),
  };
}

function linesFor(script: Line[], ids: string[], voiceS: Map<string, number>, shots: Shot[]): SheetLine[] {
  const wanted = new Set(ids);
  return script.filter((l) => wanted.has(l.id)).map((l) => {
    const file = shots.find((s) => s.lineIds.includes(l.id) && s.audio?.file)?.audio?.file ?? null;
    return { id: l.id, speaker: l.speaker, narration: l.narration, voiceS: file ? voiceS.get(file) ?? null : null };
  });
}

/** Groups in story order. Shots that match no beat stay visible in a last group. */
export function storySheet(p: SheetSource, voiceS: Map<string, number> = new Map()): SheetGroup[] {
  const row = (s: Shot) => shotRow(p.id, s, p.edit.cuts);
  if (p.beats.length) {
    const used = new Set<string>();
    const groups = p.beats.map((b) => {
      const shots = p.shots.filter((s) => s.beat === b.id);
      for (const s of shots) used.add(s.id);
      const ids = [...b.lineIds, ...shots.flatMap((s) => s.lineIds)];
      return { id: b.id, purpose: b.purpose, change: b.change, question: b.question, reveal: b.reveal, withhold: b.withhold, lines: linesFor(p.script.lines, ids, voiceS, shots), shots: shots.map(row) };
    });
    const rest = p.shots.filter((s) => !used.has(s.id));
    if (rest.length) groups.push({ id: "other", purpose: "Shots not on a beat", change: "", question: "", reveal: "", withhold: "", lines: linesFor(p.script.lines, rest.flatMap((s) => s.lineIds), voiceS, rest), shots: rest.map(row) });
    return groups;
  }
  const groups: SheetGroup[] = [];
  for (const s of p.shots) {
    const id = s.beat.trim() || "shot";
    const last = groups[groups.length - 1];
    if (last && last.id === id) last.shots.push(row(s));
    else groups.push({ id, purpose: s.beat, change: "", question: "", reveal: "", withhold: "", lines: [], shots: [row(s)] });
  }
  for (const g of groups) g.lines = linesFor(p.script.lines, p.shots.filter((s) => (s.beat.trim() || "shot") === g.id).flatMap((s) => s.lineIds), voiceS, p.shots);
  return groups;
}
