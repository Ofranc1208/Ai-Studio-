/**
 * Optional Director LLM: SUBJECT + FACTS -> STUDIO BLOCKS, using the prompt in
 * docs/06-production/DIRECTOR_PROMPT.md, then a separate 0-100 scoring pass
 * (one revision when the total is under 90 or a critical failure is found).
 * Off unless the owner enables a key: STUDIO_OPENAI_ENABLED=true + OPENAI_API_KEY,
 * or STUDIO_GEMINI_ENABLED=true + GEMINI_API_KEY. The output is only text: it
 * goes through the same Preview / Apply as a manual paste. Nothing is sent but
 * the subject, the facts and the prompt (no actor media).
 */
import { readFile } from "node:fs/promises";
import path from "node:path";
import { StudioError } from "@/lib/comfy/errors";
import { isOpenAiEnabled } from "@/lib/openai";
import { parseDirector } from "./parse";

export type DirectorLlm = { provider: "openai" | "gemini"; model: string };
export type Scores = { scores: Record<string, number>; total: number; criticalFailures: string[]; fixes: string[] };
export type DirectorDraft = { provider: string; model: string; text: string; rounds: { scores: Scores | null }[]; errors: string[]; warnings: string[] };

export function directorLlm(): DirectorLlm | null {
  if (isOpenAiEnabled()) return { provider: "openai", model: process.env.STUDIO_DIRECTOR_MODEL?.trim() || "gpt-4.1" };
  if (process.env.STUDIO_GEMINI_ENABLED === "true" && process.env.GEMINI_API_KEY) return { provider: "gemini", model: process.env.STUDIO_DIRECTOR_GEMINI_MODEL?.trim() || "gemini-2.5-pro" };
  return null;
}

export async function directorPrompt(): Promise<string> {
  const md = await readFile(path.join(process.cwd(), "docs", "06-production", "DIRECTOR_PROMPT.md"), "utf8");
  const m = md.match(/\*\*PROMPT START\*\*([\s\S]*?)\*\*PROMPT END\*\*/);
  if (!m) throw new StudioError("validation", "DIRECTOR_PROMPT.md has no PROMPT START/END section.");
  return m[1]!.trim();
}

type Chat = (system: string, user: string) => Promise<string>;

function chatFor(llm: DirectorLlm): Chat {
  return async (system, user) => {
    const ctl = AbortSignal.timeout(300_000);
    if (llm.provider === "openai") {
      const r = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        signal: ctl,
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${process.env.OPENAI_API_KEY}` },
        body: JSON.stringify({ model: llm.model, messages: [{ role: "system", content: system }, { role: "user", content: user }] }),
      });
      const j = (await r.json().catch(() => ({}))) as { choices?: { message?: { content?: string } }[]; error?: { message?: string } };
      if (!r.ok) throw new StudioError("validation", `OpenAI ${r.status}: ${j.error?.message ?? "request failed"}`);
      return j.choices?.[0]?.message?.content ?? "";
    }
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(llm.model)}:generateContent`, {
      method: "POST",
      signal: ctl,
      headers: { "Content-Type": "application/json", "x-goog-api-key": process.env.GEMINI_API_KEY ?? "" },
      body: JSON.stringify({ systemInstruction: { parts: [{ text: system }] }, contents: [{ role: "user", parts: [{ text: user }] }] }),
    });
    const j = (await r.json().catch(() => ({}))) as { candidates?: { content?: { parts?: { text?: string }[] } }[]; error?: { message?: string } };
    if (!r.ok) throw new StudioError("validation", `Gemini ${r.status}: ${j.error?.message ?? "request failed"}`);
    return (j.candidates?.[0]?.content?.parts ?? []).map((x) => x.text ?? "").join("");
  };
}

/** The text between the marker lines (markers included), or the whole reply when they are missing. */
export function extractBlocks(reply: string): string {
  const m = reply.match(/BEGIN STUDIO BLOCKS[\s\S]*?END STUDIO BLOCKS/);
  return m ? m[0] : reply.trim();
}

export function parseScores(reply: string): Scores | null {
  const m = reply.match(/\{[\s\S]*\}/);
  if (!m) return null;
  try {
    const j = JSON.parse(m[0]) as Partial<Scores>;
    if (typeof j.total !== "number") return null;
    return { scores: j.scores ?? {}, total: j.total, criticalFailures: j.criticalFailures ?? [], fixes: j.fixes ?? [] };
  } catch {
    return null;
  }
}

const SCORE_SYSTEM = `You are the RED-TEAM reviewer for a 9:16 educational short storyboard written in STUDIO BLOCKS.
Score 0-100 each: hook, storyLogic, claims, visualVariety, presenterTime, feasibility. total = the average, rounded.
Critical failures: an unverified claim spoken or shown; no payoff; a presenter cut over 3 s; two adjacent cuts with the same setup; text asked for inside generated images.
Reply with JSON only: {"scores":{...},"total":n,"criticalFailures":["..."],"fixes":["specific fix", ...]}`;

export async function generateDirector(input: { subject: string; facts: string }, chat?: Chat): Promise<DirectorDraft> {
  const llm = directorLlm();
  if (!llm && !chat) throw new StudioError("validation", "Director LLM is off. Enable STUDIO_OPENAI_ENABLED + OPENAI_API_KEY or STUDIO_GEMINI_ENABLED + GEMINI_API_KEY in .env.local.");
  const ask = chat ?? chatFor(llm!);
  const system = await directorPrompt();
  const user = `SUBJECT: ${input.subject}\nAPPROVED FACTS / ASSETS: ${input.facts || "NONE"}\n\nThe owner pre-approves Phase 1: do it silently, run the red-team gate, and reply with the Phase 2 blocks only (BEGIN STUDIO BLOCKS ... END STUDIO BLOCKS).`;
  let text = extractBlocks(await ask(system, user));
  const rounds: DirectorDraft["rounds"] = [];
  for (let i = 0; i < 2; i++) {
    const scores = parseScores(await ask(SCORE_SYSTEM, text));
    rounds.push({ scores });
    if (!scores || (scores.total >= 90 && scores.criticalFailures.length === 0) || i === 1) break;
    const fixes = [...scores.criticalFailures, ...scores.fixes].map((f) => `- ${f}`).join("\n");
    text = extractBlocks(await ask(system, `${user}\n\nYour previous blocks scored ${scores.total}/100. Fix these and return the full corrected blocks only:\n${fixes}\n\n${text}`));
  }
  const doc = parseDirector(text);
  return { provider: llm?.provider ?? "test", model: llm?.model ?? "test", text, rounds, errors: doc.errors, warnings: doc.warnings };
}
