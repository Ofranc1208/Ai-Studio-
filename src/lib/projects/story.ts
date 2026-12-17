/**
 * Story step logic that does not need the Director format: save the brief and
 * a plain-text script, and add a quick one-picture-per-line shot list. The
 * Director paste/LLM path (lib/director) remains the way to get a full plan
 * with talking shots, hooks and claims.
 */
import { StudioError } from "@/lib/comfy/errors";
import { applyCast } from "./cast";
import { ShotSchema, type Project, type Shot } from "./schema";
import { orderedShots } from "./shots";
import { readProject, writeProject } from "./store";

export type StoryFields = { topic?: string; hook?: string; notes?: string; script?: string };
type Line = Project["script"]["lines"][number];

export const scriptText = (lines: Line[]): string => lines.map((l) => l.narration).join("\n");

/** Plain text -> script lines, one per non-empty line. Ids follow the text (same text keeps its id; an edited line keeps the id at its position). */
export function linesFromText(text: string, existing: Line[]): Line[] {
  const texts = text.split(/\r?\n/).map((t) => t.trim()).filter(Boolean);
  const used = new Set<number>();
  const match = texts.map((t) => {
    const i = existing.findIndex((l, k) => !used.has(k) && l.narration.trim() === t);
    if (i >= 0) used.add(i);
    return i;
  });
  const taken = new Set<string>();
  const nextId = () => {
    let n = 1;
    while (existing.some((l) => l.id === `L${n}`) || taken.has(`L${n}`)) n++;
    taken.add(`L${n}`);
    return `L${n}`;
  };
  return texts.map((t, k) => {
    let i = match[k]!;
    if (i < 0 && existing[k] && !used.has(k)) { i = k; used.add(k); }
    const old = i >= 0 ? existing[i]! : null;
    return { id: old?.id ?? nextId(), speaker: old?.speaker ?? null, narration: t, voiceDirection: old?.voiceDirection ?? "", authorizationIds: old?.authorizationIds ?? [] };
  });
}

export async function saveStory(projectId: string, f: StoryFields, at = new Date().toISOString()): Promise<Project> {
  const p = await readProject(projectId);
  let script = p.script;
  const detail: string[] = [];
  if (f.script !== undefined) {
    const lines = linesFromText(f.script, p.script.lines);
    if (JSON.stringify(lines.map((l) => [l.id, l.narration])) !== JSON.stringify(p.script.lines.map((l) => [l.id, l.narration]))) {
      script = { ...p.script, lines, approval: { status: "pending_review", by: null, at: null } };
      detail.push("script");
    }
  }
  const ids = new Set(script.lines.map((l) => l.id));
  const shots = p.shots.map((s) => (s.lineIds.every((i) => ids.has(i)) ? s : { ...s, lineIds: s.lineIds.filter((i) => ids.has(i)) }));
  const brief = { ...p.brief, ...(f.topic !== undefined ? { topic: f.topic.trim() } : {}), ...(f.hook !== undefined ? { hook: f.hook.trim() } : {}) };
  if (f.topic !== undefined && f.topic.trim() !== p.brief.topic) detail.push("topic");
  if (f.hook !== undefined && f.hook.trim() !== p.brief.hook) detail.push("hook");
  const objective = f.notes !== undefined ? f.notes.trim() : p.objective;
  if (objective !== p.objective) detail.push("notes");
  if (!detail.length) return p;
  return writeProject({ ...p, brief, objective, script, shots, history: [...p.history, { at, event: "story_saved", detail: detail.join(", ") }], updatedAt: at });
}

const wordsOf = (t: string) => t.split(/\s+/).filter(Boolean).length;
const IMAGE_RECIPE = "z-image-turbo-portrait";

function quickPrompt(line: string, topic: string): string {
  const subject = line.replace(/["“”]/g, "").slice(0, 220);
  return `Photorealistic vertical 9:16 photograph that illustrates: ${subject}${topic ? ` (video topic: ${topic.slice(0, 120)})` : ""}. Natural light, realistic detail, clean composition with room for a caption, no text, no logos, no watermark.`;
}

/**
 * Add a quick still-and-move shot for every script line no shot covers yet,
 * placed after the shot of the line before it. Existing shots are untouched.
 */
export async function addMissingShots(projectId: string, at = new Date().toISOString()): Promise<{ project: Project; added: string[] }> {
  const p = await readProject(projectId);
  if (!p.script.lines.length) throw new StudioError("validation", "Write or paste the script first.");
  const covered = new Set(p.shots.flatMap((s) => s.lineIds));
  const frame = { width: Math.ceil(p.format.width / 16) * 16, height: Math.ceil(p.format.height / 16) * 16 };
  let n = p.shots.reduce((m, s) => Math.max(m, Number(/^s(\d+)/.exec(s.id)?.[1] ?? 0)), 0);
  const ordered: Shot[] = [...orderedShots(p)];
  const added: string[] = [];
  p.script.lines.forEach((l, i) => {
    if (covered.has(l.id)) return;
    const id = `s${String(++n).padStart(2, "0")}-line`;
    const shot = ShotSchema.parse({
      id,
      order: 0,
      beat: l.narration.slice(0, 120),
      durationS: Math.min(p.format.maxCutS, Math.max(2, Math.round((wordsOf(l.narration) / 2.6 + 0.5) * 10) / 10)),
      technique: "still-motion",
      lineIds: [l.id],
      imagePrompt: quickPrompt(l.narration, p.brief.topic),
      negativePrompt: "text, watermark, logo, distorted hands, extra fingers",
      recipe: { id: IMAGE_RECIPE, inputs: frame },
      camera: { size: "", angle: "", move: "slow push-in" },
    });
    // After the last shot that covers an earlier line, else at the start.
    let at0 = -1;
    ordered.forEach((s, k) => { if (s.lineIds.some((x) => p.script.lines.findIndex((y) => y.id === x) < i)) at0 = Math.max(at0, k); });
    ordered.splice(at0 + 1, 0, shot);
    added.push(id);
  });
  if (!added.length) return { project: p, added };
  const shots = ordered.map((s, k) => ({ ...s, order: k + 1 }));
  const next = applyCast({ ...p, shots, history: [...p.history, { at, event: "shots_added", detail: added.join(", ") }], updatedAt: at }, at).project;
  return { project: await writeProject(next), added };
}
