/**
 * The Master Content Brief record and the evidence checks.
 * Purpose: one JSON shape, and a check that a quotation is only a string match.
 * Inputs: Sol's creative JSON and the source excerpts stored by the coordinator.
 * Outputs: a brief whose quotes and support labels have been checked.
 * Dependencies: zod. No network. No model.
 * Side effects: none.
 * Consumers: research.ts, the brief review screen.
 * Must not: set owner approval, invent a source id, or treat a matching sentence as proof.
 * Tests: research.test.ts.
 */
import { z } from "zod";

export const SUPPORT = ["direct", "partial", "conflict", "unsupported"] as const;

export const SourceSchema = z.object({
  id: z.string(),
  url: z.string(),
  title: z.string(),
  publisher: z.string(),
  retrievedAt: z.string(),
  publishedAt: z.string().nullable(),
  excerpt: z.string(),
  sha256: z.string(),
  kind: z.enum(["price", "regulation", "general"]),
  freshUntil: z.string(),
  /** page = extracted text. snippet = the search result only. Older briefs omit this and read as page. */
  coverage: z.enum(["page", "snippet"]).default("page"),
  passages: z.array(z.number()).optional(),
  totalPassages: z.number().optional(),
  fullSha256: z.string().optional(),
  /** Project-relative file holding the retrieved text. Absent on older briefs. */
  fullTextFile: z.string().optional(),
});

export const BriefSchema = z.object({
  schema: z.literal("studio.masterBrief.v1"),
  status: z.enum(["incomplete", "pending_review", "approved", "rejected"]),
  note: z.string(),
  decisionId: z.string(),
  topic: z.string(),
  originalTopic: z.string(),
  storyApproved: z.boolean().default(false),
  lunaTopics: z.array(z.string()),
  solRecommendedId: z.string().nullable(),
  selectedDiffersFromRecommendation: z.boolean(),
  protocolSha256: z.string(),
  queries: z.tuple([z.string(), z.string()]),
  sources: z.array(SourceSchema),
  centralMessage: z.string(),
  audience: z.string(),
  whyTheyCare: z.string(),
  discoveries: z.array(z.object({
    text: z.string(),
    whyInteresting: z.string(),
    creativeUse: z.string(),
    type: z.enum(["from_source", "inference", "illustration"]),
    sourceIds: z.array(z.string()),
  })),
  questions: z.array(z.string()),
  opportunities: z.array(z.string()),
  comparisons: z.array(z.object({ text: z.string(), illustration: z.boolean() })),
  before: z.string(),
  after: z.string(),
  engagement: z.array(z.string()),
  claims: z.array(z.object({
    id: z.string(),
    text: z.string(),
    line: z.string().optional(),
    attribution: z.string().optional(),
    sourceId: z.string(),
    quote: z.string(),
    quoteMatched: z.boolean(),
    support: z.enum(SUPPORT),
    conflictsWith: z.array(z.string()).optional(),
  })),
  limits: z.array(z.string()),
  disclaimer: z.string(),
  restrictions: z.string(),
  topicReviewRequired: z.boolean(),
  approval: z.object({ status: z.enum(["approved", "rejected"]), by: z.string(), at: z.string(), notes: z.string() }).nullable(),
});

export type MasterBrief = z.infer<typeof BriefSchema>;
export type ResearchSource = z.infer<typeof SourceSchema>;

export const CreativeSchema = z.object({
  centralMessage: z.string().min(1),
  audience: z.string().min(1),
  whyTheyCare: z.string().min(1),
  discoveries: BriefSchema.shape.discoveries,
  questions: z.array(z.string()),
  opportunities: z.array(z.string()),
  comparisons: BriefSchema.shape.comparisons,
  before: z.string().min(1),
  after: z.string().min(1),
  engagement: z.array(z.string()),
  claims: z.array(z.object({
    id: z.string(),
    text: z.string().min(1),
    line: z.string().optional(),
    attribution: z.string().optional(),
    sourceId: z.string(),
    quote: z.string(),
    support: z.enum(SUPPORT),
    conflictsWith: z.array(z.string()).optional(),
  })),
  limits: z.array(z.string()),
  topicReviewRequired: z.boolean(),
});

export type CreativeDraft = z.infer<typeof CreativeSchema>;

const strictObject = (properties: Record<string, unknown>, required = Object.keys(properties)) => ({
  type: "object",
  additionalProperties: false,
  properties,
  required,
});

/**
 * Strict response schema for OpenAI structured output.
 * `line` is omitted so the model is not asked for a second, speakable sentence.
 * Empty attribution means unknown. It is not filled in later.
 */
export function creativeResponseSchema(): Record<string, unknown> {
  const claim = strictObject({
    id: { type: "string" },
    text: { type: "string" },
    attribution: { type: "string" },
    sourceId: { type: "string" },
    quote: { type: "string" },
    support: { type: "string", enum: [...SUPPORT] },
    conflictsWith: { type: "array", items: { type: "string" } },
  });
  return strictObject({
    centralMessage: { type: "string" },
    audience: { type: "string" },
    whyTheyCare: { type: "string" },
    discoveries: {
      type: "array",
      items: strictObject({
        text: { type: "string" },
        whyInteresting: { type: "string" },
        creativeUse: { type: "string" },
        type: { type: "string", enum: ["from_source", "inference", "illustration"] },
        sourceIds: { type: "array", items: { type: "string" } },
      }),
    },
    questions: { type: "array", items: { type: "string" } },
    opportunities: { type: "array", items: { type: "string" } },
    comparisons: { type: "array", items: strictObject({ text: { type: "string" }, illustration: { type: "boolean" } }) },
    before: { type: "string" },
    after: { type: "string" },
    engagement: { type: "array", items: { type: "string" } },
    claims: { type: "array", items: claim },
    limits: { type: "array", items: { type: "string" } },
    topicReviewRequired: { type: "boolean" },
  });
}

/** The two searches chosen before any page is read. Not a field on the brief. */
export const ResearchQuestionsSchema = z.object({
  questions: z.tuple([z.string().min(1), z.string().min(1)]),
});

/** Same text, ignoring case, spacing, and typographic quote marks, apostrophes, and dashes. */
export function normalizePassage(s: string): string {
  return s
    .replace(/[\u2018\u2019\u201A\u2032`]/g, "'")
    .replace(/[\u201C\u201D\u201E\u2033]/g, '"')
    .replace(/[\u2010-\u2015\u2212]/g, "-")
    .replace(/\u00A0|\u00AD/g, (c) => (c === "\u00AD" ? "" : " "))
    // Markdown escapes from page extraction ("\[1\]", "U\.S\.") are not part of the words.
    .replace(/\\([\\`*_{}\[\]()#+\-.!|>~])/g, "$1")
    // A word broken across a line ("vari-\nous") or hyphenated differently in a copy ("var-ious").
    .replace(/(\p{L})-\s*(\p{Ll})/gu, "$1$2")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

/**
 * A quotation match is a string check. It is not a judgment that the claim is true.
 * A quotation shortened with an ellipsis matches when every part appears in the page, in order.
 */
export function quoteInSource(quote: string, excerpt: string): boolean {
  const page = normalizePassage(excerpt);
  const parts = normalizePassage(quote).split(/\s*(?:\[\s*(?:\.\.\.|\u2026)\s*\]|\.\.\.|\u2026)\s*/).map((part) => part.trim()).filter(Boolean);
  const total = parts.reduce((n, part) => n + part.length, 0);
  if (!parts.length || total < 24 || parts.some((part) => part.length < 8)) return false;
  let from = 0;
  for (const part of parts) {
    const at = page.indexOf(part, from);
    if (at < 0) return false;
    from = at + part.length;
  }
  return true;
}

export type CheckedCreative = Omit<CreativeDraft, "claims"> & {
  claims: Array<CreativeDraft["claims"][number] & { quoteMatched: boolean }>;
};

function asText(value: unknown): string {
  if (typeof value === "string") return value.trim();
  if (value && typeof value === "object" && !Array.isArray(value)) {
    const row = value as Record<string, unknown>;
    for (const key of ["text", "summary", "description", "name"]) {
      if (typeof row[key] === "string" && row[key].trim()) return row[key].trim();
    }
    const parts = Object.values(row).filter((v): v is string => typeof v === "string" && v.trim().length > 0);
    if (parts.length) return parts.join(". ");
  }
  return "";
}

/**
 * The one recorded brief reply used an object for audience, a string for illustration,
 * and a string for engagement. Coerce those three shapes. Anything else still fails the schema.
 */
export function coerceCreativeReply(raw: unknown): unknown {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return raw;
  const o = { ...(raw as Record<string, unknown>) };
  if (typeof o.audience !== "string") o.audience = asText(o.audience);
  if (typeof o.engagement === "string") o.engagement = o.engagement.trim() ? [o.engagement.trim()] : [];
  if (Array.isArray(o.comparisons)) {
    o.comparisons = o.comparisons.map((item) => {
      if (!item || typeof item !== "object") return item;
      const row = { ...(item as Record<string, unknown>) };
      if (typeof row.illustration === "string") {
        const s = row.illustration.trim();
        const negative = /^(false|no)$/i.test(s);
        const flag = /^(true|yes)$/i.test(s);
        row.illustration = !negative;
        if (!flag && !negative && s) {
          const text = typeof row.text === "string" ? row.text.trim() : "";
          row.text = text && !text.includes(s) ? `${text} ${s}` : text || s;
        }
      }
      return row;
    });
  }
  return o;
}

/** A year in the claim that the quotation does not contain. String matching still does not prove the claim. */
function claimYearMissingFromQuote(claim: string, quote: string): boolean {
  const years = claim.match(/\b(?:1[5-9]\d{2}|20\d{2})\b/g) ?? [];
  return years.some((year) => !quote.includes(year));
}

/**
 * A later sentence that names a person or a number the quotation does not contain.
 * A name that only says who gives the account (the attribution, the page title, or the publisher) is not new content.
 */
function laterClauseOutsideQuote(claim: string, quote: string, whoSays: string[] = []): boolean {
  const parts = claim.split(/(?<=[.!?])\s+/).map((part) => part.trim()).filter(Boolean);
  if (parts.length < 2) return false;
  const quoteNorm = normalizePassage(quote);
  const speaker = normalizePassage(whoSays.join(" "));
  return parts.slice(1).some((part) => {
    const marks = part.match(/\b(?:[A-Z][a-z]{3,}|\d{3,})\b/g) ?? [];
    return marks.some((mark) => {
      const m = normalizePassage(mark);
      return !quoteNorm.includes(m) && !speaker.includes(m);
    });
  });
}

export function applyEvidence(creative: CreativeDraft, sources: ResearchSource[]): CheckedCreative {
  const byId = new Map(sources.map((s) => [s.id, s]));
  return {
    ...creative,
    discoveries: creative.discoveries.map((d) => {
      const sourceIds = d.sourceIds.filter((id) => byId.has(id));
      return { ...d, sourceIds, type: d.type === "from_source" && sourceIds.length === 0 ? "inference" as const : d.type };
    }),
    claims: creative.claims.map((c) => {
      const source = byId.get(c.sourceId);
      const quoteMatched = Boolean(source) && quoteInSource(c.quote, source?.excerpt ?? "");
      let support = quoteMatched ? c.support : "unsupported" as const;
      if (quoteMatched && support === "direct") {
        if (source?.coverage === "snippet" || claimYearMissingFromQuote(c.text, c.quote) || laterClauseOutsideQuote(c.text, c.quote, [c.attribution ?? "", source?.title ?? "", source?.publisher ?? ""])) support = "partial";
      }
      const attribution = c.attribution?.trim() ?? "";
      const conflictsWith = (c.conflictsWith ?? []).map((id) => id.trim()).filter(Boolean);
      const { attribution: _attribution, conflictsWith: _conflicts, ...rest } = c;
      return { ...rest, quoteMatched, support, ...(attribution ? { attribution } : {}), ...(conflictsWith.length ? { conflictsWith } : {}) };
    }),
  };
}
