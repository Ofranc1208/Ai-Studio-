/** Confirmed topics per brand on D: — append-only log for explore dedup (not automated learning). */
import { mkdir, readFile } from "node:fs/promises";
import path from "node:path";
import { z } from "zod/v4";
import { StudioError } from "@/lib/comfy/errors";
import { writeJsonAtomic } from "@/lib/storage/atomic";
import { brandsRoot } from "@/lib/storage/roots";

const SCHEMA = "studio.topicHistory.v1";

const EntrySchema = z.object({
  id: z.string().min(1),
  topic: z.string().min(1),
  title: z.string().min(1),
  confirmedAt: z.string(),
  projectId: z.string().min(1),
  source: z.literal("owner-confirmed"),
});

const FileSchema = z.object({
  schema: z.literal(SCHEMA),
  updatedAt: z.string(),
  brands: z.record(z.string(), z.array(EntrySchema)),
});

export type TopicHistoryEntry = z.infer<typeof EntrySchema>;

const file = () => path.join(brandsRoot(), "topic-history.json");

export function normalizeTopicText(topic: string): string {
  return topic.replace(/\s+/g, " ").trim().toLowerCase();
}

async function readRaw(): Promise<z.infer<typeof FileSchema>> {
  try {
    const raw = JSON.parse(await readFile(file(), "utf8")) as unknown;
    const parsed = FileSchema.safeParse(raw);
    if (parsed.success) return parsed.data;
  } catch {
    // new file
  }
  return { schema: SCHEMA, updatedAt: new Date(0).toISOString(), brands: {} };
}

/** Topics already confirmed for this brand (newest first). */
export async function listConfirmedTopics(brandId: string): Promise<TopicHistoryEntry[]> {
  const data = await readRaw();
  return [...(data.brands[brandId] ?? [])].sort((a, b) => b.confirmedAt.localeCompare(a.confirmedAt));
}

/** Plain sentences for the explore prompt (history only). */
export async function topicLinesForExplore(brandId: string, limit = 20): Promise<string[]> {
  const rows = await listConfirmedTopics(brandId).then((l) => l.slice(0, limit));
  const seen = new Set<string>();
  const lines: string[] = [];
  for (const r of rows) {
    const key = normalizeTopicText(r.topic);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    lines.push(r.topic);
  }
  return lines;
}

export async function appendConfirmedTopic(
  brandId: string,
  input: { topic: string; title: string; projectId: string },
  at = new Date().toISOString(),
): Promise<TopicHistoryEntry> {
  const topic = input.topic.replace(/\s+/g, " ").trim().slice(0, 500);
  const title = input.title.replace(/\s+/g, " ").trim().slice(0, 120);
  if (!topic || !title || !input.projectId) throw new StudioError("validation", "Topic history needs a topic, title and project id.");
  const entry: TopicHistoryEntry = {
    id: `${input.projectId}-${Date.now()}`,
    topic,
    title,
    confirmedAt: at,
    projectId: input.projectId,
    source: "owner-confirmed",
  };
  const cur = await readRaw();
  const list = cur.brands[brandId] ?? [];
  const key = normalizeTopicText(topic);
  if (!list.some((e) => normalizeTopicText(e.topic) === key)) {
    cur.brands[brandId] = [entry, ...list].slice(0, 200);
  }
  cur.updatedAt = at;
  await mkdir(brandsRoot(), { recursive: true });
  await writeJsonAtomic(file(), cur);
  return entry;
}