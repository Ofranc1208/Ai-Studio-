/**
 * Knowledge cards: small, focused rule sets (docs/knowledge/cards/*.md) that an intelligence task
 * receives instead of the whole reference library. Selection is deterministic: the layer and the
 * task pick the cards, priority then id order them, and a character budget caps them. No embeddings,
 * no vector store, no model call. The exact cards a task saw (id and hash) are recorded with its run.
 *
 * Card format: a front-matter block (id, title, layers, tasks, priority, source, license) and a short
 * body in the studio's own words. `tasks: *` means every task. Priority 0-9 cards are mandatory for
 * their layers: they are never dropped for budget (a budget too small for them is an error).
 */
import { createHash } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { z } from "zod";
import { StudioError } from "@/lib/comfy/errors";

export const LAYERS = ["sol", "terra", "luna"] as const;
export type Layer = (typeof LAYERS)[number];
export const KNOWLEDGE_TASKS = ["concept", "story", "scenes", "shots", "references", "storyboard", "voice", "edit", "qc"] as const;
export type KnowledgeTask = (typeof KNOWLEDGE_TASKS)[number];

/** Longest card body: a card is a focused rule set, not a chapter. */
export const MAX_CARD_CHARS = 1600;
/** Default prompt budget per layer (characters of card text). */
export const LAYER_BUDGET: Record<Layer, number> = { sol: 6000, terra: 7000, luna: 4500 };

const list = (v: string) => v.split(",").map((x) => x.trim()).filter(Boolean);

export const CardSchema = z.object({
  id: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  title: z.string().min(1),
  layers: z.array(z.enum(LAYERS)).min(1),
  tasks: z.array(z.union([z.enum(KNOWLEDGE_TASKS), z.literal("*")])).min(1),
  priority: z.number().int().min(0),
  sources: z.array(z.string().min(1)).min(1),
  license: z.string().min(10),
  body: z.string().min(1).max(MAX_CARD_CHARS),
  sha256: z.string(),
});
export type Card = z.infer<typeof CardSchema>;

export function cardsDir(): string {
  return path.join(process.cwd(), "docs", "knowledge", "cards");
}

/** Parse one card file (throws with the file name on any problem). */
export function parseCard(text: string, file = "card"): Card {
  const m = text.replace(/\r\n?/g, "\n").match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/);
  if (!m) throw new StudioError("validation", `${file}: no front-matter block.`);
  const meta = Object.fromEntries(m[1]!.split("\n").filter((l) => l.trim()).map((l) => { const i = l.indexOf(":"); return [l.slice(0, i).trim(), l.slice(i + 1).trim()]; }));
  const body = m[2]!.trim();
  const parsed = CardSchema.safeParse({
    id: meta.id,
    title: meta.title,
    layers: list(meta.layers ?? ""),
    tasks: list(meta.tasks ?? ""),
    priority: Number(meta.priority),
    sources: list(meta.source ?? ""),
    license: meta.license ?? "",
    body,
    sha256: createHash("sha256").update(text.replace(/\r\n?/g, "\n")).digest("hex"),
  });
  if (!parsed.success) throw new StudioError("validation", `${file}: ${parsed.error.issues.map((x) => `${x.path.join(".")}: ${x.message}`).join("; ")}`);
  return parsed.data;
}

let cache: { dir: string; cards: Card[] } | null = null;

/** Every card, sorted by id. Duplicate ids are an error. */
export function loadCards(dir = cardsDir()): Card[] {
  if (cache?.dir === dir) return cache.cards;
  const cards = readdirSync(dir).filter((f) => f.endsWith(".md")).sort().map((f) => parseCard(readFileSync(path.join(dir, f), "utf8"), f));
  const ids = cards.map((c) => c.id);
  const dup = ids.find((x, i) => ids.indexOf(x) !== i);
  if (dup) throw new StudioError("validation", `Duplicate knowledge card id ${dup}.`);
  cache = { dir, cards };
  return cards;
}

export type CardSelection = {
  layer: Layer;
  task: KnowledgeTask;
  budget: number;
  cards: Card[];
  /** What the task was given, for its run record. */
  manifest: Array<{ id: string; sha256: string }>;
  skipped: Array<{ id: string; why: string }>;
  /** The prompt text: one titled section per card. */
  text: string;
};

const render = (c: Card) => `## ${c.title}\n${c.body}`;

/** The cards one task of one layer receives, in a fixed order, within the budget. */
export function selectCards(layer: Layer, task: KnowledgeTask, opts: { budget?: number; cards?: Card[] } = {}): CardSelection {
  const budget = opts.budget ?? LAYER_BUDGET[layer];
  const all = opts.cards ?? loadCards();
  const fit = all.filter((c) => c.layers.includes(layer) && (c.tasks.includes("*") || c.tasks.includes(task))).sort((a, b) => a.priority - b.priority || a.id.localeCompare(b.id));
  const chosen: Card[] = [];
  const skipped: CardSelection["skipped"] = [];
  let used = 0;
  for (const c of fit) {
    const size = render(c).length + 2;
    if (c.priority < 10) {
      chosen.push(c);
      used += size;
      if (used > budget) throw new StudioError("validation", `Knowledge budget ${budget} is too small for the mandatory ${layer} cards.`);
    } else if (used + size <= budget) {
      chosen.push(c);
      used += size;
    } else skipped.push({ id: c.id, why: `over the ${budget}-character budget` });
  }
  return { layer, task, budget, cards: chosen, manifest: chosen.map((c) => ({ id: c.id, sha256: c.sha256 })), skipped, text: chosen.map(render).join("\n\n") };
}
