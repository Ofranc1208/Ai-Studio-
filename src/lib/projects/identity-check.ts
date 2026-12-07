/**
 * Identity check after a keyframe render: is the person in the still the
 * locked actor of the approved master portrait? Uses the existing still-check
 * vision judge (the small "scoring" model, the same call and key the still
 * check already uses) with two images: the portrait, then the still. No new
 * models, nodes or local installs. A drifted still is rejected with the
 * reason; generate.ts remakes it once within the still-check hard cap.
 */
import { openAiResponse, visionJpeg } from "@/lib/cost/providers";
import { JOB_LIMITS, modelForJob } from "@/lib/director/llm";
import { isOpenAiEnabled } from "@/lib/openai";

export type IdentityVerdict = { ok: boolean; why: string };
export type IdentityJudge = (portraitFile: string, stillFile: string, identity: string, projectId: string) => Promise<IdentityVerdict>;

export function identityAsk(identity: string): string {
  return [
    "Image 1 is the approved master portrait of the locked actor. Image 2 is a new still that must show the SAME person.",
    identity ? `Locked identity: ${identity}` : "",
    "Judge only the person's identity: face shape, eyes, nose, eyebrows, skin tone, age, build, hairstyle and hair length/colour, and glasses. Ignore clothing, pose, expression, lighting, set and camera angle.",
    "Fail it (sameperson false) when the person is a different individual, the hairstyle or hair length clearly changed (for example a short pixie cut became long hair), glasses appeared or disappeared, or there is no person or more than one person.",
    'Reply with JSON only: {"samePerson": bool, "hairMatches": bool, "glassesMatch": bool, "people": <number of people visible>, "note": "<short reason>"}',
  ].filter(Boolean).join("\n");
}

export function parseIdentity(reply: string): IdentityVerdict {
  const m = reply.match(/\{[\s\S]*\}/);
  if (!m) return { ok: false, why: "identity check gave no answer" };
  try {
    const j = JSON.parse(m[0]) as Record<string, unknown>;
    const fails = [
      j.samePerson !== true ? "a different person" : "",
      j.hairMatches === false ? "hair changed" : "",
      j.glassesMatch === false ? "glasses changed" : "",
      typeof j.people === "number" && j.people !== 1 ? `${j.people} people in frame` : "",
    ].filter(Boolean);
    const note = j.note ? String(j.note) : "";
    return { ok: fails.length === 0, why: fails.length ? `${fails.join(", ")}${note ? `: ${note}` : ""}` : note };
  } catch {
    return { ok: false, why: "identity check gave no answer" };
  }
}

export const openAiIdentityJudge: IdentityJudge = async (portraitFile, stillFile, identity, projectId) => {
  const { maxOutputTokens, effort } = JOB_LIMITS.scoring;
  const reply = await openAiResponse({
    scope: { projectId },
    task: "identity-check",
    model: modelForJob("scoring", "openai"),
    instructions: "You are a strict casting continuity checker. Judge only what is visible.",
    text: identityAsk(identity),
    images: await Promise.all([visionJpeg(portraitFile), visionJpeg(stillFile)]),
    maxOutputTokens: Math.min(maxOutputTokens, 2_000),
    effort,
  });
  return parseIdentity(reply.text);
};

/** The judge to use, or null when the vision check is off. */
export function defaultIdentityJudge(): IdentityJudge | null {
  return isOpenAiEnabled() ? openAiIdentityJudge : null;
}
