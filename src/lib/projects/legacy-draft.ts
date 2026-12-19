/**
 * Shared refusal for Draft my video and the legacy story writer.
 * Purpose: stop those operations before they change an approved YouTube Short or call a model.
 * Inputs: the project script.
 * Outputs: a refusal sentence, or null when the project is not a protected Short.
 * Dependencies: none.
 * Side effects: none.
 * Consumers: startDraft and writeStory.
 * Must not: hide a button instead of refusing, or treat a stale approval as permission to draft.
 * Tests: draft-guard.test.ts.
 */
import type { Project } from "./schema";

export function legacyDraftRefusal(project: Pick<Project, "script">): string | null {
  if (project.script.source !== "youtube-shorts") return null;
  if (project.script.mock) return null;
  if (!project.script.lines.some((line) => line.narration.trim())) return null;
  if (project.script.approval.status !== "approved") return null;
  return "This approved YouTube Short cannot be replaced by Draft my video.";
}
