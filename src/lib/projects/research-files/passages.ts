/**
 * Selects the passages a brief should read from a long page.
 * Purpose: keep the strongest material on a page, not only the sentences that repeat the search words, and say when the page was only partly read.
 * Inputs: the retrieved text, the words of the searches, and the words of the approved story.
 * Outputs: passages in document order, with their original offsets.
 * Dependencies: none.
 * Side effects: none.
 * Consumers: retrieval.ts.
 * Must not: call a model, embed the text, hide a partial read, or cut a word in half.
 * Tests: passages.test.ts.
 */

export type Passage = { index: number; start: number; end: number; text: string };

/** Search words find what was asked. Story words find the material the story is about, which the searches may not name. */
export type PassageTerms = { query: string[]; story?: string[] };

const DEFAULT_SIZE = 1_500;
const DUPLICATE_WINDOW = 120;

type Span = { start: number; end: number };

/** Sentence ends inside one line, so a long line is cut between sentences, not mid-word. */
function sentenceSpans(text: string, start: number, end: number, size: number): Span[] {
  const out: Span[] = [];
  const line = text.slice(start, end);
  const ends = /[.!?]["”’)\]]*\s+/g;
  let from = 0;
  let match: RegExpExecArray | null;
  while ((match = ends.exec(line))) {
    const to = match.index + match[0].length;
    out.push({ start: start + from, end: start + to });
    from = to;
  }
  if (from < line.length) out.push({ start: start + from, end });
  // A single sentence longer than a passage is cut at the last space that fits.
  return out.flatMap((span) => {
    const parts: Span[] = [];
    let at = span.start;
    while (span.end - at > size) {
      const window = text.slice(at, at + size);
      const space = window.lastIndexOf(" ");
      const cut = space > size * 0.5 ? at + space + 1 : at + size;
      parts.push({ start: at, end: cut });
      at = cut;
    }
    parts.push({ start: at, end: span.end });
    return parts;
  });
}

/**
 * Passages never cross a blank line. Inside a paragraph, lines and sentences are packed
 * up to `size` characters, so text with single line breaks is not cut every `size` characters.
 */
export function splitPassages(text: string, size = DEFAULT_SIZE): Passage[] {
  const out: Passage[] = [];
  const push = (start: number, end: number) => {
    const slice = text.slice(start, end);
    if (!slice.trim()) return;
    out.push({ index: out.length, start, end, text: slice });
  };
  const paragraphs = /[^\n]+(?:\n(?!\s*\n)[^\n]*)*/g;
  let paragraph: RegExpExecArray | null;
  while ((paragraph = paragraphs.exec(text))) {
    const pStart = paragraph.index;
    const pEnd = pStart + paragraph[0].length;
    const units: Span[] = [];
    const lines = /[^\n]+/g;
    const body = text.slice(pStart, pEnd);
    let line: RegExpExecArray | null;
    while ((line = lines.exec(body))) {
      const start = pStart + line.index;
      const end = start + line[0].length;
      if (end - start <= size) units.push({ start, end });
      else units.push(...sentenceSpans(text, start, end, size));
    }
    let current: Span | null = null;
    for (const unit of units) {
      if (current && unit.end - current.start <= size) {
        current.end = unit.end;
        continue;
      }
      if (current) push(current.start, current.end);
      current = { ...unit };
    }
    if (current) push(current.start, current.end);
  }
  if (!out.length && text.trim()) push(0, text.length);
  return out;
}

function hits(hay: string, terms: string[]): number {
  return terms.reduce((sum, term) => sum + (hay.includes(term) ? 1 : 0), 0);
}

function clean(terms: string[] | undefined): string[] {
  return [...new Set((terms ?? []).map((term) => term.toLowerCase().trim()).filter((term) => term.length >= 4))];
}

const REFERENCE_LINE = /(\bdoi\b|\bvol\.|\bpp\.|\bisbn\b|retrieved from|accessed (on )?\w+|et al\.|^\s*(\[\d+\]|\d+\.)\s+[A-Z][a-z]+,)/i;

/** A reference list, a bibliography tail, or a run of links. Most of its lines cite rather than say. */
export function isCitationBlock(text: string): boolean {
  const lines = text.split(/\n/).map((line) => line.trim()).filter(Boolean);
  if (lines.length < 3) return false;
  const citing = lines.filter((line) => REFERENCE_LINE.test(line) || /^(https?:\/\/|www\.)\S+$/.test(line)).length;
  return citing / lines.length >= 0.4;
}

/** Menus and link lists: mostly short lines and almost no sentences. */
export function isNavigation(text: string): boolean {
  const lines = text.split(/\n/).map((line) => line.trim()).filter(Boolean);
  if (lines.length < 5) return false;
  const short = lines.filter((line) => line.length < 40 && !/[.!?]$/.test(line)).length;
  return short / lines.length >= 0.7;
}

function squash(text: string): string {
  return text.replace(/\s+/g, " ").trim().toLowerCase();
}

/** True when `text` repeats a 120-character stretch of a passage already kept. Some pages print the same article twice. */
function repeats(text: string, kept: string[]): boolean {
  const a = squash(text);
  if (a.length < DUPLICATE_WINDOW) return kept.some((b) => b.includes(a));
  for (let i = 0; i + DUPLICATE_WINDOW <= a.length; i += 40) {
    const window = a.slice(i, i + DUPLICATE_WINDOW);
    if (kept.some((b) => b.includes(window))) return true;
  }
  return false;
}

/**
 * Picks the strongest passages up to a character budget.
 * A passage is scored by the distinct search words and the distinct story words it contains.
 * The best story passage is kept even when it shares no search word, so material the searches did not name still reaches the brief.
 * A passage needs two words to compete. Reference lists, menus, and repeated text are left out.
 * The following passage is added when it fits and shares at least one search or story word, because a finding often continues there.
 * The result is in document order.
 */
export function selectPassages(passages: Passage[], terms: string[] | PassageTerms, budgetChars = 12_000): Passage[] {
  if (!passages.length) return [];
  const query = clean(Array.isArray(terms) ? terms : terms.query);
  const story = clean(Array.isArray(terms) ? [] : terms.story);
  const rows = passages.map((passage) => {
    const hay = passage.text.toLowerCase();
    const q = hits(hay, query);
    const s = hits(hay, story);
    const junk = isCitationBlock(passage.text) || isNavigation(passage.text);
    return { passage, query: q, story: s, score: q + s, junk };
  });
  const usable = rows.filter((row) => !row.junk);
  const strong = usable.filter((row) => row.score >= 2);
  const pool = strong.length ? strong : usable.filter((row) => row.score >= 1);
  const order = [...pool].sort((a, b) => b.score - a.score || a.passage.index - b.passage.index);
  const bestStory = [...pool].sort((a, b) => b.story - a.story || b.score - a.score)[0];
  if (bestStory && bestStory.story > 0) order.unshift(bestStory);
  const chosen: Passage[] = [];
  const kept: string[] = [];
  let used = 0;
  for (const row of order) {
    if (chosen.some((passage) => passage.index === row.passage.index)) continue;
    if (chosen.length && used + row.passage.text.length > budgetChars) continue;
    if (repeats(row.passage.text, kept)) continue;
    chosen.push(row.passage);
    kept.push(squash(row.passage.text));
    used += row.passage.text.length;
  }
  if (!chosen.length) {
    const first = usable[0]?.passage ?? passages[0]!;
    chosen.push(first);
    kept.push(squash(first.text));
    used += first.text.length;
  }
  const picked = new Set(chosen.map((passage) => passage.index));
  const byIndex = new Map(rows.map((row) => [row.passage.index, row]));
  for (const passage of [...chosen].sort((a, b) => a.index - b.index)) {
    const next = byIndex.get(passage.index + 1);
    if (!next || picked.has(next.passage.index) || next.junk || next.score < 1) continue;
    if (used + next.passage.text.length > budgetChars) continue;
    if (repeats(next.passage.text, kept)) continue;
    picked.add(next.passage.index);
    kept.push(squash(next.passage.text));
    used += next.passage.text.length;
  }
  return passages.filter((passage) => picked.has(passage.index));
}

/**
 * Joins the selected passages and marks the gaps so a later reader can see what was skipped.
 * Passages that were next to each other on the page are one run with one marker, so a sentence across their edge still matches a quotation.
 * A quotation that skips an unselected passage still fails, because the gap is marked.
 */
export function assembleExcerpt(selected: Passage[], total: number): string {
  const runs: Passage[][] = [];
  for (const passage of selected) {
    const run = runs[runs.length - 1];
    const last = run?.[run.length - 1];
    if (run && last && passage.index === last.index + 1) run.push(passage);
    else runs.push([passage]);
  }
  const partial = total > selected.length;
  return runs.map((run, i) => {
    const first = run[0]!;
    const last = run[run.length - 1]!;
    const label = run.length > 1 ? `passages ${first.index + 1}–${last.index + 1}` : `passage ${first.index + 1}`;
    const marker = partial ? `[${label} of ${total}, characters ${first.start}–${last.end}]` : "";
    const body = run.map((passage) => passage.text.trim()).join("\n");
    return [marker, body, i < runs.length - 1 && partial ? "[…]" : ""].filter(Boolean).join("\n");
  }).join("\n\n");
}
