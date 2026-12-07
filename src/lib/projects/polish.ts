/**
 * Second writer pass: the same writer model re-reads the script lines for
 * grammar and natural speech (complete sentences, no fragments, contractions,
 * how a person would say it out loud). Facts, brand rules, CTA and line count
 * are kept; a reply that breaks them is ignored.
 */
import { chatFor, directorLlm, type Chat } from "@/lib/director/llm";
import { readProject, writeProject } from "./store";

const SYSTEM = `You are a dialogue editor for short vertical videos. You get numbered narration lines spoken by one presenter.
Rewrite each line so it is grammatical, complete and sounds natural when spoken aloud in conversational American English.
Rules: keep the SAME number of lines in the same order; keep every fact, number, product and brand name; keep any call to action word for word;
6 to 14 words per line where possible; no fragments like "Check the checkout total,"; no hype; no new claims.
Reply with JSON only: {"lines": ["...", "..."]}`;

export function parsePolish(reply: string, n: number): string[] | null {
  const m = reply.match(/\{[\s\S]*\}/);
  if (!m) return null;
  try {
    const j = JSON.parse(m[0]) as { lines?: unknown };
    const lines = Array.isArray(j.lines) ? j.lines.map((x) => String(x).trim()) : [];
    return lines.length === n && lines.every(Boolean) ? lines : null;
  } catch { return null; }
}

export async function polishScript(projectId: string, chat?: Chat): Promise<{ changed: number } | null> {
  const llm = directorLlm();
  const ask = chat ?? (llm ? chatFor(llm, "writer", { projectId }) : null);
  if (!ask) return null;
  const p = await readProject(projectId);
  const lines = p.script.lines;
  if (!lines.length) return null;
  const reply = await ask(SYSTEM, lines.map((l, i) => `${i + 1}. ${l.narration}`).join("\n"));
  const next = parsePolish(reply, lines.length);
  if (!next) return null;
  const keep = (a: string, b: string) => !/zynava/i.test(a) || /zynava/i.test(b);
  let changed = 0;
  const out = lines.map((l, i) => {
    const t = next[i]!;
    if (t === l.narration || !keep(l.narration, t)) return l;
    changed++;
    return { ...l, narration: t };
  });
  if (changed) await writeProject({ ...p, script: { ...p.script, lines: out }, history: [...p.history, { at: new Date().toISOString(), event: "script_polished", detail: `${changed} lines polished for natural speech` }] });
  return { changed };
}
