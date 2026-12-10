/**
 * Sol evaluation brief.
 * Owns the protocol load and the one system and user message pair.
 * Inputs: brand, source, and the three original topics. Output: the messages and the full SHA-256 of the system message.
 * Dependencies: 12-topic-evaluation.md, brand topic editorial, used-topics, sha256.
 * Side effects: reads the protocol file and, when present, the brand editorial and topic history.
 * Consumers: evaluate.ts.
 * Must not call a model, score a sheet, or accept a second protocol body.
 * Tests: evaluate.test.ts.
 */
import { readFile } from "node:fs/promises";
import path from "node:path";
import { approvedKnowledgeBlock } from "@/lib/brands/business-knowledge";
import { readBrandTopicEditorial } from "@/lib/brands/topic-editorial";
import { usedTopicsForBrand } from "@/lib/brands/used-topics";
import { StudioError } from "@/lib/comfy/errors";
import { sha256 } from "@/lib/media/hash";
import { STORY_CONCEPT_MIN } from "../text";

const PROTOCOL = "docs/reference/12-topic-evaluation.md";

export async function loadEvalProtocol(): Promise<string> {
  try {
    const text = await readFile(path.join(process.cwd(), PROTOCOL), "utf8");
    if (!text.trim()) throw new StudioError("validation", `The topic evaluation protocol is empty: ${PROTOCOL}`);
    return text;
  } catch (error) {
    if (error instanceof StudioError) throw error;
    const code = (error as NodeJS.ErrnoException).code;
    throw new StudioError("validation", code === "ENOENT" ? `The topic evaluation protocol is missing: ${PROTOCOL}` : `The topic evaluation protocol could not be read: ${PROTOCOL}`);
  }
}

export async function assembleEvalBrief(input: {
  idea: string;
  brandName: string;
  brandId: string;
  brandIdentityText: string;
  topics: [string, string, string];
}): Promise<{ system: string; user: string; protocolSha256: string }> {
  const protocol = await loadEvalProtocol();
  const editorial = input.brandId ? await readBrandTopicEditorial(input.brandId) : "";
  const knowledge = input.brandId ? await approvedKnowledgeBlock(input.brandId) : null;
  const used = await usedTopicsForBrand(input.brandId);
  const system = `You evaluate three existing topic ideas. Do not rewrite them or invent replacements.

${protocol}`;
  const identity = input.brandIdentityText.trim();
  const story = input.idea.trim().length >= STORY_CONCEPT_MIN;
  const sourceLabel = story
    ? "STORY CONCEPT (creative guidance, not verified evidence; read the whole story)"
    : "SOURCE MATERIAL (information only)";
  const user = `Brand: ${input.brandName}
${identity ? `BRAND IDENTITY\n${identity}\n` : ""}
${editorial.trim() ? `BRAND TOPIC EDITORIAL\n${editorial.trim()}\n` : ""}
${knowledge?.trim() ? `APPROVED BUSINESS KNOWLEDGE\n${knowledge.trim()}\n` : ""}
Topics already used for this brand:
${used.length ? used.map((topic) => `- ${topic}`).join("\n") : "(none yet)"}

${sourceLabel}:
"""
${input.idea}
"""

TOPICS TO JUDGE (wording is fixed):
01 — ${input.topics[0]}
02 — ${input.topics[1]}
03 — ${input.topics[2]}`;
  return { system, user, protocolSha256: sha256(system) };
}
