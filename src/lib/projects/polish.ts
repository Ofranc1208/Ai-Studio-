/**
 * Second writer pass: the same writer model re-reads the script lines for
 * grammar and natural speech (complete sentences, no fragments, contractions,
 * how a person would say it out loud). Facts, the brand name, the CTA and the
 * line count are kept; a reply that breaks them is ignored. A changed script
 * goes back to review: an approval of the old words does not cover the new.
 */
import { readBrandProfile } from "@/lib/brands/store";
import { chatFor, directorLlm, type Chat } from "@/lib/director/llm";
import { effectiveApproval, pendingApproval } from "@/lib/quality/approval";
import { scriptPins } from "./script-review";
import { readProject, writeProject } from "./store";

const SYSTEM = `You are a dialogue editor for short vertical videos. You get numbered narration lines; each line keeps its own speaker.
Rewrite each line so it is grammatical, complete and sounds natural when spoken aloud, in the language and register the lines are already written in.
Rules: keep the SAME number of lines in the same order; keep every fact, number, product and brand name; keep any call to action word for word;
Keep each line a natural spoken sentence; do not shorten it to fit a word count; no fragments like "Check the checkout total,"; no hype; no new claims.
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

/** A rewrite may not drop a protected term (the project's brand name, its CTA) that the original line had. */
export function keepsProtected(before: string, after: string, protectedTerms: string[]): boolean {
  const has = (t: string, term: string) => t.toLowerCase().includes(term.toLowerCase());
  return protectedTerms.every((term) => !term || !has(before, term) || has(after, term));
}

export async function polishScript(projectId: string, chat?: Chat): Promise<{ changed: number } | null> {
  const llm = directorLlm();
  const ask = chat ?? (llm ? chatFor(llm, "writer", { projectId }) : null);
  if (!ask) return null;
  const p = await readProject(projectId);
  if (effectiveApproval(p.script.approval, scriptPins(p)).status === "approved") return null;
  const lines = p.script.lines;
  if (!lines.length) return null;
  const reply = await ask(SYSTEM, lines.map((l, i) => `${i + 1}. ${l.narration}`).join("\n"));
  const next = parsePolish(reply, lines.length);
  if (!next) return null;
  const brand = p.brandId ? await readBrandProfile(p.brandId).catch(() => null) : null;
  const terms = [brand?.name ?? "", p.brief.cta.trim()];
  let changed = 0;
  const out = lines.map((l, i) => {
    const t = next[i]!;
    if (t === l.narration || !keepsProtected(l.narration, t, terms)) return l;
    changed++;
    return { ...l, narration: t };
  });
  if (changed) await writeProject({ ...p, script: { ...p.script, lines: out, approval: pendingApproval() }, history: [...p.history, { at: new Date().toISOString(), event: "script_polished", detail: `${changed} lines polished for natural speech; the script is back in review` }] });
  return { changed };
}
