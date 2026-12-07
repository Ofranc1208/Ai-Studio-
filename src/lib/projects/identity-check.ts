/**
 * Advisory identity check after a keyframe render: is the cast member in the
 * still the locked actor of the approved master portrait? The small vision
 * model (Luna) gets the portrait, then the still, and judges only permanent
 * identity (face, hair, build) plus what this shot itself says about
 * accessories: glasses are checked only when the shot's MUST KEEP, MUST NOT
 * APPEAR or wardrobe names them. The report is saved on the candidate; it never
 * rejects, approves or remakes anything (generate.ts).
 */
import { openAiResponse, visionJpeg } from "@/lib/cost/providers";
import { JOB_LIMITS, modelForJob } from "@/lib/director/llm";
import { isOpenAiEnabled } from "@/lib/openai";
import { identityOnly, type ShotLocks } from "./continuity";

export type GlassesExpectation = "on" | "off" | "either";
export type IdentityExpect = { identity: string; glasses: GlassesExpectation };
export type IdentityVerdict = { ok: boolean; why: string; error?: boolean };
export type IdentityJudge = (portraitFile: string, stillFile: string, expect: IdentityExpect, projectId: string) => Promise<IdentityVerdict>;

const GLASSES = /\b(eye)?glasses|spectacles\b/i;
const NO_GLASSES = /\b(no|without|not wearing|takes? off|removed?)\s+(her |his |their |the )?((eye)?glasses|spectacles)\b/i;

/** What the shot itself says about glasses: MUST NOT APPEAR glasses or "no glasses" = off; MUST KEEP or wardrobe glasses = on; otherwise not judged. */
export function glassesExpectation(L: Pick<ShotLocks, "mustKeep" | "mustNotAppear" | "wardrobe">): GlassesExpectation {
  const said = [...L.mustKeep, L.wardrobe];
  if (L.mustNotAppear.some((x) => GLASSES.test(x)) || said.some((x) => NO_GLASSES.test(x))) return "off";
  if (said.some((x) => GLASSES.test(x))) return "on";
  return "either";
}

export function identityExpect(promptIdentity: string, L: Pick<ShotLocks, "mustKeep" | "mustNotAppear" | "wardrobe">): IdentityExpect {
  return { identity: identityOnly(promptIdentity), glasses: glassesExpectation(L) };
}

export function identityAsk(e: IdentityExpect): string {
  return [
    "Image 1 is the approved master portrait of the cast member. Image 2 is a new still that must show the SAME person.",
    e.identity ? `Permanent identity: ${e.identity}` : "",
    "Judge only permanent identity: face shape, eyes, nose, eyebrows, skin tone and marks, age, build, hairstyle and hair length/colour. Ignore clothing, accessories, pose, expression, lighting, set and camera angle.",
    e.glasses === "on" ? "This shot asks for the person to wear glasses." : e.glasses === "off" ? "This shot asks for the person WITHOUT glasses." : "",
    "castAppearances = how many times this person appears in image 2 (0 if absent; count reflections, screens or posters of them too). Other people are not judged here.",
    'Reply with JSON only: {"samePerson": bool, "hairMatches": bool, "wearsGlasses": bool, "castAppearances": <number>, "note": "<short reason>"}',
  ].filter(Boolean).join("\n");
}

export function parseIdentity(reply: string, glasses: GlassesExpectation = "either"): IdentityVerdict {
  const m = reply.match(/\{[\s\S]*\}/);
  if (!m) return { ok: false, why: "identity check gave no answer", error: true };
  try {
    const j = JSON.parse(m[0]) as Record<string, unknown>;
    const n = typeof j.castAppearances === "number" ? j.castAppearances : null;
    const fails = [
      n === 0 ? "the cast member is not in the still" : n !== null && n > 1 ? `the cast member appears ${n} times` : "",
      n !== 0 && j.samePerson !== true ? "a different person" : "",
      j.hairMatches === false ? "hair changed" : "",
      glasses === "on" && j.wearsGlasses === false ? "glasses missing (the shot asks for them)" : "",
      glasses === "off" && j.wearsGlasses === true ? "glasses worn (the shot asks for none)" : "",
    ].filter(Boolean);
    const note = j.note ? String(j.note) : "";
    return { ok: fails.length === 0, why: fails.length ? `${fails.join(", ")}${note ? `: ${note}` : ""}` : note };
  } catch {
    return { ok: false, why: "identity check gave no answer", error: true };
  }
}

export const openAiIdentityJudge: IdentityJudge = async (portraitFile, stillFile, expect, projectId) => {
  const { maxOutputTokens, effort } = JOB_LIMITS.scoring;
  const reply = await openAiResponse({
    scope: { projectId },
    task: "identity-check",
    model: modelForJob("scoring", "openai"),
    instructions: "You are a strict casting continuity checker. Judge only what is visible.",
    text: identityAsk(expect),
    images: await Promise.all([visionJpeg(portraitFile), visionJpeg(stillFile)]),
    maxOutputTokens: Math.min(maxOutputTokens, 2_000),
    effort,
  });
  return parseIdentity(reply.text, expect.glasses);
};

/** The judge to use, or null when the vision check is off. */
export function defaultIdentityJudge(): IdentityJudge | null {
  return isOpenAiEnabled() ? openAiIdentityJudge : null;
}
