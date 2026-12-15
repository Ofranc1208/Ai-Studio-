/**
 * Selects the passages a brief should read from a long page.
 * Purpose: keep a relevant sentence that is not in the opening, and say when the page was only partly read.
 * Inputs: the retrieved text and the words the investigation is using.
 * Outputs: passages in document order, with their original offsets.
 * Dependencies: none.
 * Side effects: none.
 * Consumers: retrieval.ts.
 * Must not: call a model, embed the text, or hide a partial read.
 * Tests: passages.test.ts.
 */

export type Passage = { index: number; start: number; end: number; text: string };

const DEFAULT_SIZE = 1_500;

/** Splits on paragraph boundaries, then on size, so a passage is not an arbitrary mid-word cut. */
export function splitPassages(text: string, size = DEFAULT_SIZE): Passage[] {
  const blocks = text.split(/\n{2,}/);
  const out: Passage[] = [];
  let cursor = 0;
  const push = (start: number, end: number) => {
    const slice = text.slice(start, end);
    if (!slice.trim()) return;
    out.push({ index: out.length, start, end, text: slice });
  };
  for (const block of blocks) {
    const at = text.indexOf(block, cursor);
    const start = at < 0 ? cursor : at;
    if (block.length <= size) push(start, start + block.length);
    else {
      for (let i = 0; i < block.length; i += size) push(start + i, start + Math.min(block.length, i + size));
    }
    cursor = start + block.length;
  }
  if (!out.length && text.trim()) push(0, text.length);
  return out;
}

function score(text: string, terms: string[]): number {
  const hay = text.toLowerCase();
  return terms.reduce((sum, term) => sum + (term.length >= 4 && hay.includes(term) ? 1 : 0), 0);
}

/**
 * Picks passages that overlap the investigation, up to a character budget.
 * An opening that does not overlap the terms is kept only when nothing else does.
 * The result is in document order.
 */
export function selectPassages(passages: Passage[], terms: string[], budgetChars = 8_000): Passage[] {
  if (!passages.length) return [];
  const normalized = terms.map((term) => term.toLowerCase()).filter((term) => term.length >= 4);
  const ranked = passages.map((passage) => ({ passage, score: score(passage.text, normalized) }));
  const any = ranked.some((row) => row.score > 0);
  const pool = any ? ranked.filter((row) => row.score > 0) : ranked;
  pool.sort((a, b) => b.score - a.score || a.passage.index - b.passage.index);
  const chosen: Passage[] = [];
  let used = 0;
  for (const row of pool) {
    if (chosen.length && used + row.passage.text.length > budgetChars) continue;
    chosen.push(row.passage);
    used += row.passage.text.length;
  }
  if (!chosen.length) chosen.push(passages[0]!);
  const picked = new Set(chosen.map((passage) => passage.index));
  for (const passage of [...chosen]) {
    const previous = passages.find((item) => item.index === passage.index - 1);
    const next = passages.find((item) => item.index === passage.index + 1);
    for (const neighbor of [previous, next]) {
      if (!neighbor || picked.has(neighbor.index)) continue;
      const relevantPrevious = neighbor.index < passage.index && score(neighbor.text, normalized) > 0;
      const following = neighbor.index > passage.index;
      if (!relevantPrevious && !following) continue;
      if (used + neighbor.text.length > budgetChars) continue;
      picked.add(neighbor.index);
      used += neighbor.text.length;
    }
  }
  return passages.filter((passage) => picked.has(passage.index));
}

/** Joins the selected passages and marks the gaps so a later reader can see what was skipped. */
export function assembleExcerpt(selected: Passage[], total: number): string {
  return selected.map((passage, i) => {
    const marker = total > selected.length ? `[passage ${passage.index + 1} of ${total}, characters ${passage.start}–${passage.end}]` : "";
    return [marker, passage.text.trim(), i < selected.length - 1 && total > selected.length ? "[…]" : ""].filter(Boolean).join("\n");
  }).join("\n\n");
}
