/**
 * One-time import of the Dec 2026 Godnose session from creative-studio.jsonl into the Story Library.
 * Idempotent: skips when GODNOSE_STORY_ID already exists.
 */
import { readFile } from "node:fs/promises";
import { creativeStudioTracePath } from "@/lib/projects/start/trace";
import { evalResultFromLedgerSheet, type LedgerEvalSheetRow } from "./ledger-eval";
import { GODNOSE_STORY_ID, type SavedStory } from "./schema";
import { patchStory, readStory, storyExists, writeStory } from "./store";

const STORY_MARKER = "Albert Szent-Györgyi had isolated a substance from adrenal glands";

type LedgerRow = Record<string, unknown>;

function asTopics(raw: unknown): [string, string, string] | null {
  if (!Array.isArray(raw) || raw.length !== 3) return null;
  if (raw.some((t) => typeof t !== "string" || !t.trim())) return null;
  return [raw[0] as string, raw[1] as string, raw[2] as string];
}

function parseLedgerFile(text: string): { inspire: LedgerRow; explore: LedgerRow; evaluate: LedgerRow } | null {
  const lines = text.split(/\r?\n/).filter((l) => l.trim().startsWith("{"));
  let inspire: LedgerRow | null = null;
  let explore: LedgerRow | null = null;
  let evaluate: LedgerRow | null = null;
  for (const line of lines) {
    let row: LedgerRow;
    try {
      row = JSON.parse(line) as LedgerRow;
    } catch {
      continue;
    }
    if (row.brandId !== "zynava") continue;
    const kind = row.kind;
    if (kind === "inspire" && typeof row.direction === "string" && row.direction.includes("Godnose")) {
      inspire = row;
    }
    if (kind === "explore" && typeof row.source === "string" && row.source.includes(STORY_MARKER)) {
      explore = row;
    }
    if (kind === "evaluate" && typeof row.source === "string" && row.source.includes(STORY_MARKER)) {
      evaluate = row;
    }
  }
  if (!inspire || !explore || !evaluate) return null;
  return { inspire, explore, evaluate };
}

function ledgerRefsFrom(bundle: { inspire: LedgerRow; explore: LedgerRow; evaluate: LedgerRow }) {
  return {
    inspireAt: typeof bundle.inspire.at === "string" ? bundle.inspire.at : undefined,
    exploreAt: typeof bundle.explore.at === "string" ? bundle.explore.at : undefined,
    evaluateAt: typeof bundle.evaluate.at === "string" ? bundle.evaluate.at : undefined,
  };
}

/** Fill titles, model origin, and Sol's recommendation from the saved evaluation. Does not set the owner's pick or rewrite the story. */
export function godnoseLibraryPatch(existing: {
  source: string;
  topics: string[];
  exploreSource: string;
  storyOrigin: string;
  solRecommendedId: string | null;
  pick: number | null;
  evaluation: { recommendedId: string | null; topics: { topic: string }[] } | null;
}, ledgerTopics: [string, string, string] | null): Record<string, unknown> | null {
  const patch: Record<string, unknown> = {};
  const fromEval = existing.evaluation?.topics.map((t) => t.topic.trim()) ?? [];
  const titles = existing.topics.length === 3 && existing.topics.every((t) => t.trim())
    ? null
    : fromEval.length === 3 && fromEval.every(Boolean)
      ? fromEval
      : ledgerTopics;
  if (titles && existing.topics.length !== 3) {
    patch.topics = [...titles];
    if (!existing.exploreSource) patch.exploreSource = "model";
  }
  if (!existing.solRecommendedId && existing.evaluation?.recommendedId) {
    patch.solRecommendedId = existing.evaluation.recommendedId;
  }
  if (!existing.storyOrigin && existing.source.includes(STORY_MARKER)) patch.storyOrigin = "model";
  return Object.keys(patch).length ? patch : null;
}

export async function ensureGodnoseStoryImported(): Promise<{ id: string; created: boolean }> {
  const text = await readFile(creativeStudioTracePath(), "utf8");
  const bundle = parseLedgerFile(text);
  if (!bundle) throw new Error("Godnose inspire/explore/evaluate rows were not found in creative-studio.jsonl.");
  if (await storyExists(GODNOSE_STORY_ID)) {
    const existing = await readStory(GODNOSE_STORY_ID);
    const refs = ledgerRefsFrom(bundle);
    const needsRefs = !existing.ledgerRefs.inspireAt && refs.inspireAt;
    const needsEval = !existing.evaluation?.explanation || existing.evaluation.explanation.includes("recovered from the local ledger");
    const topics = asTopics(bundle.explore.topics);
    const sheet = bundle.evaluate.sheet as LedgerEvalSheetRow[] | undefined;
    const patch: Record<string, unknown> = godnoseLibraryPatch(existing, topics) ?? {};
    if (needsRefs) patch.ledgerRefs = refs;
    if (needsEval && topics && sheet) {
      patch.evaluation = evalResultFromLedgerSheet(topics, sheet, {
        recommendedId: (bundle.evaluate.recommendedId as "01" | "02" | "03" | undefined) ?? "01",
        protocolSha256: typeof bundle.evaluate.protocolSha256 === "string" ? bundle.evaluate.protocolSha256 : undefined,
        model: typeof bundle.evaluate.model === "string" ? bundle.evaluate.model : undefined,
      });
    }
    if (Object.keys(patch).length) await patchStory(GODNOSE_STORY_ID, patch);
    return { id: GODNOSE_STORY_ID, created: false };
  }
  const storyText = String(bundle.inspire.direction ?? bundle.explore.source);
  const topics = asTopics(bundle.explore.topics);
  if (!topics) throw new Error("Godnose explore row is missing three titles.");
  const sheet = bundle.evaluate.sheet as LedgerEvalSheetRow[] | undefined;
  if (!sheet || sheet.length !== 3) throw new Error("Godnose evaluate row is missing the score sheet.");
  const evaluation = evalResultFromLedgerSheet(topics, sheet, {
    recommendedId: (bundle.evaluate.recommendedId as "01" | "02" | "03" | undefined) ?? "01",
    protocolSha256: typeof bundle.evaluate.protocolSha256 === "string" ? bundle.evaluate.protocolSha256 : undefined,
    model: typeof bundle.evaluate.model === "string" ? bundle.evaluate.model : undefined,
  });
  const at = String(bundle.evaluate.at ?? new Date().toISOString());
  await writeStory({
    schema: "studio.story.v1",
    id: GODNOSE_STORY_ID,
    brandId: "zynava",
    label: topics[0]!.slice(0, 200),
    source: storyText,
    storyOrigin: "model",
    ownerDirection: "",
    topics: [...topics],
    exploreSource: "model",
    evaluation,
    pick: null,
    solRecommendedId: evaluation?.recommendedId ?? "01",
    decisionId: null,
    projectId: null,
    stage: "story",
    titleViewIndex: 0,
    ledgerRefs: ledgerRefsFrom(bundle),
    archived: false,
    createdAt: at,
    updatedAt: at,
  });
  return { id: GODNOSE_STORY_ID, created: true };
}

/** For tests: build from fixture text instead of live D: ledger. */
export async function importGodnoseFromLedgerText(text: string, id = GODNOSE_STORY_ID): Promise<SavedStory> {
  if (await storyExists(id)) return readStory(id);
  const bundle = parseLedgerFile(text);
  if (!bundle) throw new Error("Fixture is missing Godnose rows.");
  const storyText = String(bundle.inspire.direction ?? bundle.explore.source);
  const topics = asTopics(bundle.explore.topics)!;
  const sheet = bundle.evaluate.sheet as LedgerEvalSheetRow[];
  const evaluation = evalResultFromLedgerSheet(topics, sheet, {
    recommendedId: (bundle.evaluate.recommendedId as "01" | "02" | "03") ?? "01",
  })!;
  const at = new Date().toISOString();
  return writeStory({
    schema: "studio.story.v1",
    id,
    brandId: "zynava",
    label: topics[0]!.slice(0, 200),
    source: storyText,
    storyOrigin: "model",
    ownerDirection: "",
    topics: [...topics],
    exploreSource: "model",
    evaluation,
    pick: null,
    solRecommendedId: evaluation.recommendedId,
    decisionId: null,
    projectId: null,
    stage: "story",
    titleViewIndex: 0,
    ledgerRefs: {},
    archived: false,
    createdAt: at,
    updatedAt: at,
  });
}
