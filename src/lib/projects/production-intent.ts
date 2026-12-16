/**
 * One reading of what a project is actually making.
 * The title, the story, the owner's direction, and the brief stay distinct.
 * Older projects with no storyOrigin keep their stored text and are not treated as an approved narrative.
 */
import { briefHandoff } from "./research-files/handoff";
import { readProject } from "./store";
import type { Project } from "./schema";

export type StoryState = {
  title: string;
  /** Stored narrative text, approved or not. Never shortened. */
  story: string;
  approved: boolean;
  ownerDirection: string;
};

export type ProductionIntent = StoryState & {
  centralMessage: string;
  briefApproved: boolean;
  discoveries: string[];
  limits: string[];
};

export function storyState(p: { brief: { topic: string }; topicDecision?: { originalTopic?: string; storyOrigin?: "model" | "owner"; ownerDirection?: string } | null }): StoryState {
  const title = p.brief.topic.trim();
  const story = p.topicDecision?.originalTopic?.trim() ?? "";
  const origin = p.topicDecision?.storyOrigin;
  return {
    title,
    story,
    approved: (origin === "model" || origin === "owner") && story.length > 0,
    ownerDirection: p.topicDecision?.ownerDirection?.trim() ?? "",
  };
}

export async function productionIntent(projectId: string): Promise<ProductionIntent> {
  const project = await readProject(projectId);
  const state = storyState(project);
  // The same approved package every platform reads. A pending or rejected brief gives nothing here.
  const handoff = await briefHandoff(projectId).catch(() => null);
  return {
    ...state,
    centralMessage: handoff?.centralMessage ?? "",
    briefApproved: Boolean(handoff),
    discoveries: handoff?.moments.map((moment) => moment.text) ?? [],
    limits: handoff?.limits ?? [],
  };
}

/** Labels each input. Does not drop or shorten the story. */
export function intentBlock(intent: ProductionIntent, editorial = ""): string {
  const blocks = [
    intent.title && intent.story && intent.title !== intent.story ? `TITLE (do not treat this as a new story): ${intent.title}` : "",
    intent.approved ? `APPROVED STORY (produce this narrative; do not replace it):\n${intent.story}` : "",
    !intent.approved && intent.story ? `STORY ON FILE (not approved; do not treat this text as the narrative until the owner marks it as the story):\n${intent.story}` : "",
    intent.ownerDirection ? `OWNER DIRECTION (not the story):\n${intent.ownerDirection}` : "",
    intent.centralMessage ? `${intent.briefApproved ? "APPROVED BRIEF (model-written, owner-approved)" : "BRIEF (model-written; not notes from the owner)"}: ${intent.centralMessage}` : "",
    intent.discoveries.length ? `DISCOVERIES:\n${intent.discoveries.map((d) => `- ${d}`).join("\n")}` : "",
    intent.limits.length ? `FACTUAL LIMITS:\n${intent.limits.map((d) => `- ${d}`).join("\n")}` : "",
    editorial.trim() ? `EDITORIAL MISSION:\n${editorial.trim()}` : "",
  ];
  return blocks.filter(Boolean).join("\n\n");
}

export function subjectForWriter(p: Project): string {
  const state = storyState(p);
  return (state.approved ? state.story : "") || state.title;
}
