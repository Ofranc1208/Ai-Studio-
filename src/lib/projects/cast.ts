/**
 * Cast: the production characters of a project (Cast step). Each names the reusable actor that
 * plays it, the character's own name and description for this production, and the voice locked to
 * it. Shots take their actor and voice from the cast when they have none; shots that already name
 * an actor keep it (their scenes were made against that actor's master).
 */
import { readActor } from "@/lib/actors/store";
import { StudioError } from "@/lib/comfy/errors";
import type { VoiceProfile } from "@/lib/voices/schema";
import { readVoice } from "@/lib/voices/store";
import type { CastMemberRecord, Project } from "./schema";
import { orderedShots } from "./shots";
import { readProject, writeProject } from "./store";
import { assertLockable, lockVoice, sharedVoiceConflicts } from "./voice-lock";

export type CastMember = CastMemberRecord;
const EMPTY = { character: { name: "", description: "" }, voiceLock: null };

/** The project's cast; projects made before the Cast step derive it from their shots. */
export function castOf(p: Pick<Project, "cast" | "shots">): CastMember[] {
  if (p.cast.length) return p.cast;
  const seen = new Map<string, CastMember>();
  for (const s of orderedShots(p as Project)) {
    const id = s.refs.characterId;
    if (id && !seen.has(id)) seen.set(id, { actorId: id, voiceId: s.refs.voiceId, role: "", ...EMPTY });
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

export type CastInput = { actorId: string; voiceId?: string | null; role?: string; character?: { name?: string; description?: string } };
/** Needed to give a character a different voice than the one locked to it. */
export type VoiceChange = { by: string; reason: string };

/**
 * Set the project's cast (first member leads) and fill the shots that have no actor yet.
 * A new character's voice is locked now. A character keeps its locked voice unless `voiceChange`
 * names who changes it and why; the change is kept in history. Two characters may not share a
 * voice, and an actor's never-pair list is respected.
 */
export async function setCast(projectId: string, members: CastInput[], opts: { by?: string; voiceChange?: VoiceChange } = {}, at = new Date().toISOString()): Promise<{ project: Project; changed: string[] }> {
  if (new Set(members.map((m) => m.actorId)).size !== members.length) throw new StudioError("validation", "An actor can only be in the cast once.");
  const p = await readProject(projectId);
  const before = new Map(p.cast.map((c) => [c.actorId, c]));
  const by = opts.by?.trim() || "cast step";
  const cast: CastMember[] = [];
  const voices: Array<{ actorId: string; voice: VoiceProfile | null }> = [];
  const events: Project["history"] = [];
  const actorIds = new Set(members.map((m) => m.actorId));
  for (const m of members) {
    const actor = await readActor(m.actorId).catch(() => null);
    if (!actor) throw new StudioError("validation", `Actor ${m.actorId} not found.`);
    const clash = actor.doNotPairWith.find((d) => actorIds.has(d.actorId));
    if (clash) throw new StudioError("validation", `${actor.displayName} cannot be cast with ${clash.actorId}: ${clash.reason}`);
    const prev = before.get(m.actorId);
    const voiceId = m.voiceId === undefined ? prev?.voiceLock?.voiceId ?? prev?.voiceId ?? actor.references.voiceProfile : m.voiceId;
    const voice = voiceId ? await readVoice(voiceId).catch(() => { throw new StudioError("validation", `Voice ${voiceId} not found.`); }) : null;
    let voiceLock = prev?.voiceLock ?? null;
    if (voiceLock && voiceLock.voiceId !== (voiceId ?? null)) {
      if (!opts.voiceChange?.by.trim() || !opts.voiceChange.reason.trim()) throw new StudioError("validation", `${actor.displayName}'s character speaks with the locked voice ${voiceLock.voiceId}. Changing it to ${voiceId ?? "no voice"} needs a named person and a reason.`);
      events.push({ at, event: "voice_changed", detail: `${m.actorId}: ${voiceLock.voiceId} -> ${voiceId ?? "none"} by ${opts.voiceChange.by.trim()}: ${opts.voiceChange.reason.trim()}` });
      voiceLock = null;
    }
    if (voice && !voiceLock) {
      assertLockable(voice);
      voiceLock = lockVoice(voice, by, at);
      events.push({ at, event: "voice_locked", detail: `${m.actorId}: ${voice.id} (${voiceLock.provider} ${voiceLock.model} "${voiceLock.speaker}")` });
    }
    const character = { name: m.character?.name?.trim() ?? prev?.character.name ?? "", description: m.character?.description?.trim() ?? prev?.character.description ?? "" };
    cast.push({ actorId: m.actorId, voiceId: voiceId ?? null, role: m.role ?? prev?.role ?? "", character, voiceLock });
    voices.push({ actorId: m.actorId, voice });
  }
  const shared = sharedVoiceConflicts(voices);
  if (shared.length) throw new StudioError("validation", `Two characters would share one voice: ${shared.join("; ")}. Give each character its own voice.`);
  const { project, changed } = applyCast({ ...p, cast, history: [...p.history, { at, event: "cast_set", detail: cast.map((c) => c.actorId).join(", ") }, ...events], updatedAt: at }, at);
  return { project: await writeProject(project), changed };
}
