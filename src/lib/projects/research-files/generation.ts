/**
 * One local record of a Master Brief run.
 * Purpose: keep the observable requests, decisions, and validation changes for the latest generation.
 * Inputs: the project id and one step's fields. No model reasoning text.
 * Outputs: master-brief.generation.json, plus one row in the creative-studio trace.
 * Dependencies: the existing creative trace and atomic JSON write.
 * Side effects: those two files. A previous generation file is copied aside before a new run replaces it.
 * Consumers: research.ts and synthesize.ts.
 * Must not: call a model, approve a brief, or stop the run when the record cannot be written.
 */
import { readFile } from "node:fs/promises";
import { writeJsonAtomic } from "@/lib/storage/atomic";
import { appendCreativeTrace } from "../start/trace";
import { projectFile } from "../store";

const FILE = "master-brief.generation.json";

type GenerationRecord = {
  schema: "studio.briefGeneration.v1";
  projectId: string;
  startedAt: string;
  story: string;
  title: string;
  decisionId: string;
  storyApproved: boolean;
  protocolSha256: string;
  searchPromptSha256: string;
  followPromptSha256: string;
  editorialReview: "not enabled";
  steps: Array<Record<string, unknown>>;
};

function emptyRecord(projectId: string): GenerationRecord {
  return {
    schema: "studio.briefGeneration.v1",
    projectId,
    startedAt: new Date().toISOString(),
    story: "",
    title: "",
    decisionId: "",
    storyApproved: false,
    protocolSha256: "",
    searchPromptSha256: "",
    followPromptSha256: "",
    editorialReview: "not enabled",
    steps: [],
  };
}

async function readRecord(projectId: string): Promise<GenerationRecord | null> {
  try {
    const parsed = JSON.parse(await readFile(projectFile(projectId, FILE), "utf8")) as GenerationRecord;
    if (parsed?.schema !== "studio.briefGeneration.v1" || !Array.isArray(parsed.steps)) return null;
    return parsed;
  } catch {
    return null;
  }
}

async function writeRecord(projectId: string, record: GenerationRecord): Promise<void> {
  await writeJsonAtomic(projectFile(projectId, FILE), record);
}

/** Opens a new generation record. The previous file is kept under a revision name. */
export async function startBriefGeneration(projectId: string, opened: Omit<GenerationRecord, "schema" | "projectId" | "startedAt" | "editorialReview" | "steps">): Promise<void> {
  try {
    const previous = await readRecord(projectId);
    if (previous) {
      const stamp = previous.startedAt.replace(/[:.]/g, "-");
      await writeJsonAtomic(projectFile(projectId, `master-brief.generation.rev.${stamp}.json`), previous);
    }
    const record: GenerationRecord = { ...emptyRecord(projectId), ...opened, editorialReview: "not enabled", steps: [] };
    await writeRecord(projectId, record);
    await appendCreativeTrace({ kind: "brief-generation", projectId, step: "opened", protocolSha256: opened.protocolSha256, decisionId: opened.decisionId }).catch(() => undefined);
  } catch {
    // The brief still runs when the diagnostic file cannot be written.
  }
}

/** Adds one observable step. Missing usage stays null. This does not store hidden model reasoning. */
export async function noteBriefGeneration(projectId: string, step: string, fields: Record<string, unknown>): Promise<void> {
  try {
    const record = (await readRecord(projectId)) ?? emptyRecord(projectId);
    record.steps.push({ step, at: new Date().toISOString(), ...fields });
    await writeRecord(projectId, record);
    await appendCreativeTrace({ kind: "brief-generation", projectId, step, ...fields }).catch(() => undefined);
  } catch {
    // A trace failure is not a brief failure.
  }
}
