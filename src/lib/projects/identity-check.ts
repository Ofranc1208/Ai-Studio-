/**
 * Identity check after a keyframe render: is the person in the still the
 * locked actor of the approved master portrait? Uses the existing still-check
 * vision judge (the small "scoring" model, the same call and key the still
 * check already uses) with two images: the portrait, then the still. No new
 * models, nodes or local installs. A drifted still is rejected with the
 * reason; generate.ts remakes it once within the still-check hard cap.
 */
import { spawn } from "node:child_process";
import { mkdtemp, readFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { modelForJob } from "@/lib/director/llm";
import { resolveFfmpeg } from "@/lib/editor/media";
import { isOpenAiEnabled } from "@/lib/openai";

export type IdentityVerdict = { ok: boolean; why: string };
export type IdentityJudge = (portraitFile: string, stillFile: string, identity: string) => Promise<IdentityVerdict>;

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

async function smallJpeg(file: string): Promise<Buffer> {
  const dir = await mkdtemp(path.join(os.tmpdir(), "studio-id-"));
  const out = path.join(dir, "s.jpg");
  await new Promise<void>((resolve, reject) => {
    const c = spawn(resolveFfmpeg().path, ["-v", "error", "-y", "-i", file, "-vf", "scale=-2:768", "-q:v", "4", out], { windowsHide: true });
    c.on("close", (code) => (code === 0 ? resolve() : reject(new Error("could not shrink the image"))));
  });
  return readFile(out);
}

export const openAiIdentityJudge: IdentityJudge = async (portraitFile, stillFile, identity) => {
  const [a, b] = await Promise.all([smallJpeg(portraitFile), smallJpeg(stillFile)]);
  const img = (x: Buffer) => ({ type: "input_image", image_url: `data:image/jpeg;base64,${x.toString("base64")}` });
  const r = await fetch("https://api.openai.com/v1/responses", {
    method: "POST",
    signal: AbortSignal.timeout(120_000),
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${process.env.OPENAI_API_KEY}` },
    body: JSON.stringify({
      model: modelForJob("scoring", "openai"),
      instructions: "You are a strict casting continuity checker. Judge only what is visible.",
      input: [{ role: "user", content: [{ type: "input_text", text: identityAsk(identity) }, img(a), img(b)] }],
      max_output_tokens: 2_000,
      reasoning: { effort: "low" },
    }),
  });
  const j = (await r.json().catch(() => ({}))) as { output_text?: string; output?: { type?: string; content?: { text?: string }[] }[]; error?: { message?: string } };
  if (!r.ok) throw new Error(`identity check: OpenAI ${r.status}: ${j.error?.message ?? "request failed"}`);
  const text = j.output_text ?? (j.output ?? []).filter((o) => o.type === "message").flatMap((o) => o.content ?? []).map((c) => c.text ?? "").join("\n");
  return parseIdentity(text);
};

/** The judge to use, or null when the vision check is off. */
export function defaultIdentityJudge(): IdentityJudge | null {
  return isOpenAiEnabled() ? openAiIdentityJudge : null;
}
