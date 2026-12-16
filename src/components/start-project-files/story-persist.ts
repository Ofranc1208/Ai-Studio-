import type { ExploreResult } from "@/lib/projects/start/discover";
import type { EvalResult } from "@/lib/projects/start/evaluate";
import type { SavedStory } from "@/lib/stories/schema";
import type { StageId } from "../creative-studio/stages";

export const ACTIVE_STORY_SESSION_KEY = "studio.activeStoryId.v1";

export type StoryWorkspaceSnapshot = {
  activeStoryId: string | null;
  brandId: string;
  source: string;
  storyOrigin: "" | "model" | "owner";
  ownerDirection: string;
  explore: ExploreResult | null;
  exploredFor: string | null;
  evaluation: EvalResult | null;
  evalFor: string | null;
  pick: number | null;
  titleViewIndex: number;
  savedDecisionId: string | null;
  projectId: string | null;
  stage: StageId;
  solRecommendedId: string | null;
};

export function storyLabel(snapshot: StoryWorkspaceSnapshot): string {
  if (snapshot.pick !== null && snapshot.explore?.topics[snapshot.pick]) {
    return snapshot.explore.topics[snapshot.pick]!.slice(0, 200);
  }
  if (snapshot.explore?.topics[0]) return snapshot.explore.topics[0].slice(0, 200);
  const line = snapshot.source.trim().split(/\n/)[0] ?? "";
  return (line || "Untitled story").slice(0, 200);
}

export function snapshotToPatch(snapshot: StoryWorkspaceSnapshot): Partial<SavedStory> {
  const topics = snapshot.explore?.topics.length === 3 ? snapshot.explore.topics : [];
  return {
    brandId: snapshot.brandId,
    label: storyLabel(snapshot),
    source: snapshot.source,
    storyOrigin: snapshot.storyOrigin || "",
    ownerDirection: snapshot.ownerDirection,
    topics,
    exploreSource: snapshot.explore?.source ?? "",
    evaluation: snapshot.evaluation,
    pick: snapshot.pick,
    solRecommendedId: snapshot.solRecommendedId as SavedStory["solRecommendedId"],
    decisionId: snapshot.savedDecisionId,
    projectId: snapshot.projectId,
    stage: snapshot.stage,
    titleViewIndex: snapshot.titleViewIndex,
  };
}

export function applySavedStory(story: SavedStory): {
  brandId: string;
  source: string;
  storyOrigin: "" | "model" | "owner";
  direction: string;
  explore: ExploreResult | null;
  exploredFor: string | null;
  evaluation: EvalResult | null;
  evalFor: string | null;
  pick: number | null;
  titleViewIndex: number;
  projectId: string | null;
  savedDecisionId: string | null;
  stage: StageId;
  activeStoryId: string;
} {
  const savedTopics = story.topics.length === 3
    ? story.topics
    : story.evaluation?.topics.length === 3
      ? story.evaluation.topics.map((t) => t.topic)
      : [];
  const explore =
    savedTopics.length === 3
      ? { topics: savedTopics as [string, string, string], source: (story.exploreSource || "model") as ExploreResult["source"] }
      : null;
  const exploredFor =
    explore && story.source.trim()
      ? `${story.brandId}|${story.source.replace(/\s+/g, " ").trim().toLowerCase()}`
      : null;
  const evalFor =
    explore && story.evaluation
      ? `${exploredFor}|${savedTopics.join("\n")}`
      : null;
  return {
    brandId: story.brandId,
    source: story.source,
    storyOrigin: story.storyOrigin === "model" || story.storyOrigin === "owner" ? story.storyOrigin : "",
    direction: story.ownerDirection,
    explore,
    exploredFor,
    evaluation: story.evaluation as EvalResult | null,
    evalFor,
    pick: story.pick,
    titleViewIndex: story.titleViewIndex,
    projectId: story.projectId,
    savedDecisionId: story.decisionId,
    stage: story.stage,
    activeStoryId: story.id,
  };
}