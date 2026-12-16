/**
 * What a Mode B task reads from the project. Owner-verified claims keep their attribution and support.
 * Must not: call a model, store a run, or assemble the Director document.
 */
import { directorContext } from "@/lib/director/profiles";
import { loadFacts } from "@/lib/production/plan";
import type { Project } from "@/lib/projects/schema";
import { scriptPins } from "@/lib/projects/script-review";
import { productionIntent } from "@/lib/projects/production-intent";
import { effectiveApproval } from "@/lib/quality/approval";
import type { PlanContext } from "../tasks";

/** Keep a note only when it says something. An empty note must not change an older plan's size. */
function noted(fields: Record<string, string>): Record<string, string> {
  return Object.fromEntries(Object.entries(fields).filter(([, v]) => v.trim().length > 0));
}

function factLine(claim: { text: string; note?: string; attribution?: string; support?: string }): string {
  const tagged = claim.note?.match(/support:(direct|partial|conflict|unsupported)/)?.[1];
  const support = claim.support || tagged;
  const parts = [claim.attribution?.trim(), support && support !== "direct" ? support : ""].filter(Boolean);
  return parts.length ? `${claim.text} (${parts.join("; ")})` : claim.text;
}

/** Mode B is not a Director paste. Drop the instruction to write a PROJECT block. */
function modeBRules(text: string): string {
  return text.replace(/ \(write "MAX CUT: [^"]+" in the PROJECT block\)/g, ". Do not write a PROJECT block");
}

/** What the tasks read from the project (cast, locations, props, brief, format, rules). */
export async function planContext(p: Project): Promise<PlanContext> {
  const facts = await loadFacts(p);
  const intent = await productionIntent(p.id);
  const rules = await directorContext({ brandId: p.brandId, topic: [intent.title, intent.story].filter(Boolean).join("\n"), profile: p.style.profile ?? null });
  const role = new Map(p.cast.map((c) => [c.actorId, c.role]));
  return {
    brief: {
      topic: p.brief.topic,
      ...(intent.approved ? { story: intent.story } : {}),
      ...(!intent.approved && intent.story ? { unreviewedStory: intent.story } : {}),
      ...(intent.ownerDirection ? { ownerDirection: intent.ownerDirection } : {}),
      ...(intent.discoveries.length ? { discoveries: intent.discoveries } : {}),
      ...(intent.centralMessage ? { briefMessage: intent.centralMessage } : {}),
      ...(intent.limits.length ? { limits: intent.limits } : {}),
      audience: p.brief.audience,
      objective: p.objective,
      takeaway: p.brief.takeaway,
      cta: p.brief.cta,
      disclaimer: p.brief.disclaimer,
      facts: p.brief.claims.filter((c) => c.verified === true && c.provenance === "owner").map((c) => ({ id: c.id ?? "", text: factLine(c), source: c.source, verified: true })),
    },
    format: { durationS: p.format.durationS, maxCutS: p.format.maxCutS, width: p.format.width, height: p.format.height },
    cast: facts.actors.filter((a) => p.cast.some((c) => c.actorId === a.id)).map((a) => ({ id: a.id, name: a.displayName, identity: a.casting.promptIdentity, role: role.get(a.id) ?? "", ...noted({ vibe: a.casting.vibe, goodFor: a.casting.goodFor, why: a.casting.why, avoid: a.casting.avoid, howToUse: a.casting.howToUse }) })),
    locations: facts.locations.map((l) => ({ id: l.profile.id, name: l.profile.displayName, layout: l.profile.layoutNote, lighting: l.profile.lighting, ...noted({ mood: l.profile.mood, goodFor: l.profile.goodFor.join(", "), whyItWorks: l.profile.whyItWorks, watchOut: l.profile.watchOut }) })),
    props: p.continuity.props.map((x) => ({ id: x.id, name: x.name, note: x.note, ...noted({ purpose: x.purpose }) })),
    rules: modeBRules(rules.text),
    lockedLines: effectiveApproval(p.script.approval, scriptPins(p)).status === "approved"
      ? p.script.lines.map((l) => ({ id: l.id, speaker: l.speaker, narration: l.narration, voiceDirection: l.voiceDirection }))
      : null,
    production: {
      lines: p.script.lines.map((l) => ({ id: l.id, narration: l.narration })),
      beats: p.beats.map((b) => ({ id: b.id, purpose: b.purpose, lineIds: b.lineIds })),
      shots: p.shots.map((s) => ({ id: s.id, beat: s.beat, imagePrompt: s.imagePrompt, motionPrompt: s.motionPrompt, onScreenText: s.onScreenText, durationS: s.durationS, lineIds: s.lineIds })),
    },
  };
}
