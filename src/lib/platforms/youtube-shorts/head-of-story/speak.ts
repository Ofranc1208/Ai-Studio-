/**
 * Spoken story generation for the Head of Story.
 * Purpose: turn an owner click into pending lines and beats.
 * Inputs: an approved content brief and a chat function. Tests pass a fake chat.
 * Outputs: the saved lines and beats. Shots that used a changed line are marked pending. Takes stay.
 * Dependencies: this department's instruction, the spoken-story contract, and the cost reserve.
 * Side effects: writes project.script and project.beats.
 * Consumers: the story route.
 * Must not: call the visual, motion, or production departments, or start a GPU job.
 * Tests: independence.test.ts and the cross-department fixture.
 */
import { StudioError } from "@/lib/comfy/errors";
import { assertUnderCeiling, textReserveUsd } from "@/lib/cost/reserve";
import { chatFor, directorLlm, JOB_LIMITS, SHORTS_BRIEF_MAX_USD, SHORTS_BRIEF_MODEL, type Chat } from "@/lib/director/llm";
import { pendingApproval } from "@/lib/quality/approval";
import { readProject, writeProject } from "@/lib/projects/store";
import { refreshShortsBrief } from "./freshness";
import { loadSpokenStoryInstruction } from "./instructions";
import { parseSpokenStory, storyProblems } from "./spoken";
import { readShortsStory } from "./story";

export async function writeSpokenStory(projectId: string, opts: { chat?: Chat; reserveUsd?: number } = {}) {
  if ((opts.reserveUsd ?? 0) > SHORTS_BRIEF_MAX_USD) {
    throw new StudioError("validation", "This spoken story would cost more than $0.10. No model call was sent.");
  }
  const project = await readProject(projectId);
  const brief = await refreshShortsBrief(projectId);
  if (!brief || brief.status !== "approved" || brief.publicationBlocked) {
    throw new StudioError("validation", "Approve the YouTube Shorts content brief before writing the story.");
  }
  const knowledge = await loadSpokenStoryInstruction();
  const user = JSON.stringify({ brief: brief.creative, facts: brief.facts });
  if (!opts.chat) {
    const reserve = opts.reserveUsd ?? textReserveUsd("openai", SHORTS_BRIEF_MODEL, knowledge.text, user, JOB_LIMITS.shortsStory.maxOutputTokens);
    assertUnderCeiling(reserve, SHORTS_BRIEF_MAX_USD, "YouTube Shorts spoken story");
  }
  const llm = opts.chat ? null : directorLlm("shortsStory");
  if (!opts.chat && !llm) throw new StudioError("validation", "The spoken story uses Luna. The model is off. No model call was sent.");
  const chat = opts.chat ?? chatFor(llm!, "shortsStory", { projectId });
  const story = parseSpokenStory(await chat(knowledge.text, user));
  const allowed = new Set(brief.facts.allowed.map((fact) => fact.authorizationId));
  const problems = storyProblems(story, allowed);
  if (problems.length) throw new StudioError("validation", `${problems[0]} Nothing was saved.`);
  const changed = new Set(story.lines.filter((line) => project.script.lines.find((old) => old.id === line.id)?.narration !== line.narration).map((line) => line.id));
  const shots = project.shots.map((shot) => shot.lineIds.some((id) => changed.has(id))
    ? { ...shot, imageApproval: pendingApproval(), approval: pendingApproval() }
    : shot);
  await writeProject({
    ...project,
    script: {
      ...project.script,
      lines: story.lines.map((line) => ({ id: line.id, speaker: null, narration: line.narration, voiceDirection: "", authorizationIds: line.authorizationIds })),
      approval: pendingApproval(),
      source: "youtube-shorts",
      parentBriefRevision: brief.revision,
      mock: false,
    },
    beats: story.beats,
    shots,
    history: [...project.history, { at: new Date().toISOString(), event: "shorts_story", detail: "Spoken story saved. Shots that used a changed line are pending. Takes were kept." }],
    updatedAt: new Date().toISOString(),
  });
  return readShortsStory(projectId);
}
