/**
 * Cast: the actors chosen for a project (Cast step). Shots take their actor
 * and voice from the cast when they have none; shots that already name an
 * actor keep it (their scenes were made against that actor's master).
 */
import { readActor } from "@/lib/actors/store";
import { StudioError } from "@/lib/comfy/errors";
import { readVoice } from "@/lib/voices/store";
import type { Project } from "./schema";
import { orderedShots } from "./shots";
import { updateLocked } from "./store";

export type CastMember = { actorId: string; voiceId: string | null; role: string };

/** The project's cast; projects made before the Cast step derive it from their shots. */
export function castOf(p: Pick<Project, "cast" | "shots">): CastMember[] {
  if (p.cast.length) return p.cast;
  const seen = new Map<string, CastMember>();
  for (const s of orderedShots(p as Project)) {
    const id = s.refs.characterId;
    if (id && !seen.has(id)) seen.set(id, { actorId: id, voiceId: s.refs.voiceId, role: "" });
  }
  return [...seen.values()];
}

/** Pure: fill empty actor/voice on shots from the cast's lead (first member). Never changes a shot that already names an actor. */
export function applyCast(p: Project, at = new Date().toISOString()): { project: Project; changed: string[] } {
  const cast = castOf(p);
  const lead = cast[0];
  if (!lead) return { project: p, changed: [] };
  const changed: string[] = [];
  const shots = p.shots.map((s) => {
    if (s.technique !== "talking") return s;
    const actorId = s.refs.characterId ?? lead.actorId;
    const voiceId = s.refs.voiceId ?? (cast.find((c) => c.actorId === actorId)?.voiceId ?? null);
    if (actorId === s.refs.characterId && voiceId === s.refs.voiceId) return s;
    changed.push(s.id);
    return { ...s, refs: { ...s.refs, characterId: actorId, voiceId } };
  });
  return { project: changed.length ? { ...p, shots, history: [...p.history, { at, event: "cast_applied", detail: changed.join(", ") }], updatedAt: at } : p, changed };
}

/** Set the project's cast. `apply: false` records the member and does not fill talking shots. */
export async function setCast(projectId: string, members: Array<{ actorId: string; voiceId?: string | null; role?: string }>, at = new Date().toISOString(), opts: { apply?: boolean } = {}): Promise<{ project: Project; changed: string[] }> {
  if (new Set(members.map((m) => m.actorId)).size !== members.length) throw new StudioError("validation", "An actor can only be in the cast once.");
  const cast: CastMember[] = [];
  for (const m of members) {
    const actor = await readActor(m.actorId).catch(() => null);
    if (!actor) throw new StudioError("validation", `Actor ${m.actorId} not found.`);
    const voiceId = m.voiceId === undefined ? actor.references.voiceProfile : m.voiceId;
    if (voiceId) await readVoice(voiceId).catch(() => { throw new StudioError("validation", `Voice ${voiceId} not found.`); });
    cast.push({ actorId: m.actorId, voiceId: voiceId ?? null, role: m.role ?? "" });
  }
  let changed: string[] = [];
  const project = await updateLocked(projectId, (current) => {
    const base = { ...current, cast, history: [...current.history, { at, event: "cast_set", detail: cast.map((member) => member.actorId).join(", ") }], updatedAt: at };
    const applied = opts.apply === false ? { project: base, changed: [] as string[] } : applyCast(base, at);
    changed = applied.changed;
    return applied.project;
  });
  return { project, changed };
}
