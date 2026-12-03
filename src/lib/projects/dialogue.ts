/**
 * Short spoken lines matched to the 3-second cuts. The writer is asked for
 * short lines; this makes sure: long narration is split at sentence ends,
 * then at commas or joining words, so each line is about 8 words (<= ~3 s).
 * A talking shot longer than MAX_TALK_S is split into consecutive talking
 * shots (same actor, same still) so each clip and voice take stays short and
 * the edit still shows one continuous conversation.
 */
import { pendingApproval } from "@/lib/quality/approval";
import type { Cut, Project, Shot } from "./schema";

/** Natural spoken sentences stay whole up to this many words; longer ones split at phrase boundaries. */
export const MAX_WORDS = 16;
export const MAX_TALK_S = 9;
const WPS = 2.6;

const words = (t: string) => t.split(/\s+/).filter(Boolean);
export const speechSeconds = (t: string) => Math.round((words(t).length / WPS + 0.4) * 100) / 100;

/** One narration string -> short spoken lines (no words lost, order kept). */
export function splitSpoken(text: string, max = MAX_WORDS): string[] {
  const sentences = text.replace(/\s+/g, " ").trim().match(/[^.!?]+[.!?]+["”']?|[^.!?]+$/g)?.map((s) => s.trim()).filter(Boolean) ?? [];
  const out: string[] = [];
  for (const s of sentences) {
    if (words(s).length <= max) { out.push(s); continue; }
    // split at commas/semicolons/dashes, then at joining words, then by count
    let parts = s.split(/(?<=[,;:—–])\s+/);
    parts = parts.flatMap((p) => (words(p).length <= max ? [p] : p.split(/\s+(?=(?:and|but|so|because|then|or|which|while)\b)/i)));
    const merged: string[] = [];
    for (const p of parts) {
      const last = merged.at(-1);
      if (last && words(last).length + words(p).length <= max) merged[merged.length - 1] = `${last} ${p}`;
      else merged.push(p);
    }
    for (const m of merged) {
      const w = words(m);
      if (w.length <= max + 2) { out.push(m); continue; }
      const n = Math.ceil(w.length / max);
      const size = Math.ceil(w.length / n);
      for (let i = 0; i < w.length; i += size) out.push(w.slice(i, i + size).join(" "));
    }
  }
  return out;
}

type Line = Project["script"]["lines"][number];

/** Split long script lines; shots that covered a line now cover all its parts. Returns the old->new id map. */
export function splitScript(p: Project): { project: Project; map: Record<string, string[]>; changed: boolean } {
  const lines: Line[] = [];
  const map: Record<string, string[]> = {};
  let changed = false;
  for (const l of p.script.lines) {
    const parts = splitSpoken(l.narration);
    if (parts.length <= 1) { map[l.id] = [l.id]; lines.push(l); continue; }
    changed = true;
    map[l.id] = parts.map((t, k) => { const id = `${l.id}-${k + 1}`; lines.push({ ...l, id, narration: t }); return id; });
  }
  if (!changed) return { project: p, map, changed };
  const shots = p.shots.map((s) => ({ ...s, lineIds: s.lineIds.flatMap((id) => map[id] ?? [id]) }));
  // Same words, new line breaks: the script approval stands only if nothing was approved yet anyway.
  return { project: { ...p, script: { lines, approval: { status: "pending_review", by: null, at: null } }, shots }, map, changed };
}

/** Split talking shots that run past MAX_TALK_S into consecutive parts; edit cuts are moved to the part that holds their time window. */
export function splitTalkingShots(p: Project): { project: Project; changed: string[] } {
  const lineText = new Map(p.script.lines.map((l) => [l.id, l.narration]));
  const changed: string[] = [];
  const out: Shot[] = [];
  const cutMoves: Array<{ from: string; parts: Array<{ id: string; start: number; end: number }> }> = [];
  for (const s of [...p.shots].sort((a, b) => a.order - b.order)) {
    const ids = s.lineIds.filter((id) => lineText.has(id));
    const total = ids.reduce((a, id) => a + speechSeconds(lineText.get(id)!), 0);
    if (s.technique !== "talking" || ids.length < 2 || total <= MAX_TALK_S) {
      out.push(ids.length && s.technique === "talking" && total > 0 && !s.audio ? { ...s, durationS: Math.max(1, Math.round(total * 100) / 100) } : s);
      continue;
    }
    const groups: string[][] = [[]];
    let acc = 0;
    for (const id of ids) {
      const d = speechSeconds(lineText.get(id)!);
      if (acc + d > MAX_TALK_S && groups.at(-1)!.length) { groups.push([]); acc = 0; }
      groups.at(-1)!.push(id);
      acc += d;
    }
    let start = 0;
    const parts: Array<{ id: string; start: number; end: number }> = [];
    groups.forEach((g, k) => {
      const dur = Math.round(g.reduce((a, id) => a + speechSeconds(lineText.get(id)!), 0) * 100) / 100;
      const id = k === 0 ? s.id : `${s.id}-p${k + 1}`;
      out.push({ ...s, id, lineIds: g, durationS: dur, audio: null, takes: k === 0 ? s.takes : [], candidates: k === 0 ? s.candidates : [], selectedTakeId: k === 0 ? s.selectedTakeId : null, director: k === 0 ? s.director : null, startImage: k === 0 ? s.startImage : null, imageApproval: k === 0 ? s.imageApproval : pendingApproval(), approval: k === 0 ? s.approval : pendingApproval() });
      parts.push({ id, start, end: start + dur });
      start += dur;
    });
    cutMoves.push({ from: s.id, parts });
    changed.push(`${s.id} -> ${groups.length} talking shots`);
  }
  if (!changed.length) {
    const same = out.every((s, i) => s === [...p.shots].sort((a, b) => a.order - b.order)[i]);
    return { project: same ? p : { ...p, shots: out }, changed };
  }
  const shots = out.map((s, i) => ({ ...s, order: i + 1 }));
  let cuts: Cut[] = p.edit.cuts;
  if (cuts.length) {
    cuts = cuts.flatMap((c) => {
      const mv = cutMoves.find((m) => m.from === c.shotId);
      if (!mv) return [c];
      const part = mv.parts.find((x) => c.inS >= x.start - 1e-6 && c.inS < x.end - 1e-6) ?? mv.parts.at(-1)!;
      const inS = Math.max(0, Math.round((c.inS - part.start) * 100) / 100);
      return [{ ...c, shotId: part.id, inS, durationS: Math.min(c.durationS, Math.max(0.5, part.end - part.start - inS)) }];
    });
  }
  return { project: { ...p, shots, edit: { ...p.edit, cuts } }, changed };
}

/**
 * After a voice take sets a talking shot's real length, its old cuts no longer
 * match. Replace that shot's cuts with one cut over the whole take at the place
 * of its first cut; paceProject then re-splits it into <= 3 s push/pull windows.
 */
export function refitTalkingCuts(p: Project, shotIds: readonly string[]): Project {
  if (!p.edit.cuts.length || !shotIds.length) return p;
  const want = new Set(shotIds);
  const seen = new Set<string>();
  const cuts = p.edit.cuts.flatMap((c) => {
    if (!want.has(c.shotId)) return [c];
    if (seen.has(c.shotId)) return [];
    seen.add(c.shotId);
    const shot = p.shots.find((s) => s.id === c.shotId);
    return shot ? [{ ...c, inS: 0, durationS: shot.durationS }] : [c];
  });
  return { ...p, edit: { ...p.edit, cuts } };
}

/** Seconds inside the voice track (first to last spoken word) where no take plays: B-roll put between short talking shots makes silence. */
export function voiceGaps(p: Project): number {
  const spans: [number, number][] = [];
  let t = 0;
  const seen = new Set<string>();
  for (const c of p.edit.cuts) {
    const s = p.shots.find((x) => x.id === c.shotId);
    if (s?.technique === "talking" && s.audio && !seen.has(s.id)) { seen.add(s.id); spans.push([t - c.inS, t - c.inS + s.durationS]); }
    t += c.durationS;
  }
  spans.sort((a, b) => a[0] - b[0]);
  let gap = 0;
  for (let i = 1; i < spans.length; i++) gap += Math.max(0, spans[i]![0] - Math.max(...spans.slice(0, i).map((x) => x[1])));
  return Math.round(gap * 100) / 100;
}

/**
 * Voice-first edit: the talking shots play back to back so the narration never
 * stops; inside each talking shot every second <= 3 s window becomes a B-roll
 * or card cutaway (the voice keeps playing under it, and the face comes back in
 * sync). B-roll and cards are used in the writer's order; a closing card stays last.
 */
/**
 * Split a talking take of `d` seconds into windows of at most `max` seconds,
 * cutting at speech pauses (seconds into the take) when one falls in range,
 * else evenly. Windows are at least 0.8 s; the last at least 0.6 s.
 */
export function pauseWindows(d: number, max: number, pauses: number[] = []): number[] {
  const r2 = (x: number) => Math.round(x * 100) / 100;
  const out: number[] = [];
  let t = 0;
  while (d - t > max + 1e-6) {
    const ok = pauses.filter((x) => x >= t + 0.8 && x <= t + max + 1e-6 && d - x >= 0.6);
    const even = t + (d - t) / Math.ceil((d - t) / max - 1e-6);
    const b = ok.length ? Math.max(...ok) : even;
    out.push(r2(b - t));
    t = b;
  }
  out.push(r2(d - t));
  return out;
}

/** Silence kept before the first and after the last spoken word when a take's edges are trimmed. */
export const EDGE_LEAD_S = 0.12;
export const EDGE_TAIL_S = 0.2;

export function voiceFirstCuts(p: Project, pauses: Record<string, number[]> = {}, spans: Record<string, [number, number]> = {}): Project {
  const max = p.format.maxCutS;
  const order = [...p.shots].sort((a, b) => a.order - b.order);
  const talking = order.filter((s) => s.technique === "talking");
  if (!talking.length) return p;
  const old = p.edit.cuts.length ? p.edit.cuts : order.map((s) => ({ shotId: s.id, inS: 0, durationS: s.durationS, zoom: [1, 1] as [number, number], focus: [0.5, 0.5] as [number, number], focusTo: null, text: "" }));
  const isTalk = (id: string) => talking.some((s) => s.id === id);
  const last = old.at(-1);
  const closing = last && !isTalk(last.shotId) ? last : null;
  // every cutaway shot once, in story order (re-cutting must not shrink the pool to the last edit's repeats)
  const pool = order.filter((s) => !isTalk(s.id) && s.id !== closing?.shotId).map((s) => old.find((c) => c.shotId === s.id) ?? { shotId: s.id, inS: 0, durationS: s.durationS, zoom: [1, 1] as [number, number], focus: [0.5, 0.5] as [number, number], focusTo: null, text: "" });
  let k = 0;
  const cuts: Cut[] = [];
  for (const s of talking) {
    // with heard word times, the silence at each take's head and tail is left out (the voice stays in sync: audio starts at first cut minus its inS)
    const sp = spans[s.id];
    const head = sp ? Math.max(0, Math.round((sp[0] - EDGE_LEAD_S) * 100) / 100) : 0;
    const end = sp ? Math.min(s.durationS, Math.round((sp[1] + EDGE_TAIL_S) * 100) / 100) : s.durationS;
    const wins = pauseWindows(end - head, max, (pauses[s.id] ?? []).map((x) => x - head));
    let at = head;
    for (let w = 0; w < wins.length; w++) {
      const d = wins[w]!;
      const inS = Math.round(at * 100) / 100;
      at += d;
      const away = w % 2 === 1 && pool.length > 0;
      if (away) {
        const b = pool[k++ % pool.length]!;
        const still = b.zoom[0] === 1 && b.zoom[1] === 1;
        cuts.push({ ...b, inS: 0, durationS: Math.min(d, max), text: "", ...(still ? { zoom: k % 2 ? [1, 1.08] as [number, number] : [1.08, 1] as [number, number], focusTo: k % 3 === 0 ? [0.56, 0.5] as [number, number] : null } : {}) });
      }
      else cuts.push({ shotId: s.id, inS, durationS: d, zoom: w % 4 === 0 ? [1, 1.06] : [1.06, 1], focus: [0.5, 0.42], focusTo: null, text: "" });
    }
  }
  if (closing) cuts.push(closing);
  return { ...p, edit: { ...p.edit, cuts, audio: [] } };
}

/**
 * Talking clips come back a few frames shorter than their voice take. Trim a
 * talking shot's cuts so none reads past the end of its clip (minus one frame).
 */
export function fitCutsToClips(p: Project, clipS: Record<string, number>): Project {
  const frame = 1 / p.format.fps;
  let changed = false;
  const cuts = p.edit.cuts.flatMap((c) => {
    const L = clipS[c.shotId];
    if (L === undefined) return [c];
    const room = Math.floor((L - frame - c.inS) * 100) / 100;
    if (c.durationS <= room + 1e-6) return [c];
    changed = true;
    return room >= 0.3 ? [{ ...c, durationS: room }] : [];
  });
  return changed ? { ...p, edit: { ...p.edit, cuts } } : p;
}

/** A still or card used as a longer cutaway gets its shot length raised to match (never past the 3 s cut limit). */
export function fitStillLengths(p: Project): Project {
  let changed = false;
  const shots = p.shots.map((s) => {
    if (s.technique === "talking") return s;
    const need = Math.min(p.format.maxCutS, Math.max(0, ...p.edit.cuts.filter((c) => c.shotId === s.id).map((c) => c.inS + c.durationS)));
    if (need <= s.durationS + 1e-6) return s;
    changed = true;
    return { ...s, durationS: Math.round(need * 100) / 100 };
  });
  return changed ? { ...p, shots } : p;
}

/** The prompt already says how the shot is framed (size, angle or view), so automatic framing/staging must not add a competing one. */
export const COMPOSITION_RE = /\b(close[- ]?up|closeup|macro|top[- ]down|overhead|flat[- ]lay|bird'?s[- ]eye|low[- ]angle|high[- ]angle|eye[- ]level|wide (?:shot|view|angle)|medium (?:shot|close[- ]?up|wide)|full[- ]body|waist up|chest up|head and shoulders|three[- ]quarter|profile view|side view|front view|from above|from below|view along|over[- ]the[- ]shoulder|straight on)\b/i;
export const hasComposition = (prompt: string) => COMPOSITION_RE.test(prompt);

/** Camera framings that rotate across talking shots so the face is not one repeated picture. */
export const TALK_FRAMINGS = [
  { size: "medium", text: "medium shot, waist up, facing the camera" },
  { size: "close-up", text: "close-up, head and shoulders, facing the camera" },
  { size: "medium", text: "three-quarter view from the left, chest up, eyes to camera" },
  { size: "medium close-up", text: "three-quarter view from the right, chest up, eyes to camera" },
] as const;

/**
 * Talking shots that still need a picture get a different framing each (the
 * first keeps the writer's, and so does any prompt that already names its framing). Their stills are then made from the actor's
 * approved master, so every angle stays the same person.
 */
export function varyTalkingFraming(p: Project): { project: Project; changed: string[] } {
  const changed: string[] = [];
  let i = 0;
  const byId = new Map<string, Shot>();
  for (const s of [...p.shots].sort((a, b) => a.order - b.order)) {
    if (s.technique !== "talking") continue;
    const k = i++;
    if (k === 0 || s.startImage || /Framing:/i.test(s.imagePrompt) || hasComposition(s.imagePrompt)) continue;
    const f = TALK_FRAMINGS[k % TALK_FRAMINGS.length]!;
    byId.set(s.id, { ...s, camera: { ...s.camera, size: f.size }, imagePrompt: `${s.imagePrompt.trim()}${s.imagePrompt.trim() ? " " : ""}Framing: ${f.text}.` });
    changed.push(`${s.id}: ${f.text}`);
  }
  return changed.length ? { project: { ...p, shots: p.shots.map((s) => byId.get(s.id) ?? s) }, changed } : { project: p, changed };
}

/** Product shots rotate staging so cutaways don't all look like the same table from the same angle. */
export const BROLL_STAGINGS = [
  "top-down flat lay on the light linen cloth, overhead view",
  "low angle at table height from the right, the bottle large in the foreground and the set softly blurred behind",
  "macro close-up of the bottle's cap and shoulder, very shallow depth of field",
  "wide view with the product small at the table's front edge and the set visible around it",
  "three-quarter view from above on a pale stone tray, soft side light",
] as const;

export function varyBrollStaging(p: Project): { project: Project; changed: string[] } {
  const changed: string[] = [];
  let i = 0;
  const shots = [...p.shots].sort((a, b) => a.order - b.order).map((s) => {
    if (s.technique === "talking" || s.technique === "graphic") return s;
    const k = i++;
    if (s.startImage || /Staging:/i.test(s.imagePrompt) || !s.imagePrompt.trim() || hasComposition(s.imagePrompt)) return s;
    const st = BROLL_STAGINGS[k % BROLL_STAGINGS.length]!;
    changed.push(s.id);
    return { ...s, imagePrompt: `${s.imagePrompt.trim()} Staging: ${st}.` };
  });
  return changed.length ? { project: { ...p, shots: p.shots.map((x) => shots.find((y) => y.id === x.id)!) }, changed } : { project: p, changed };
}
