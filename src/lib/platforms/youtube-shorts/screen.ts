/**
 * The read model for the seven Shorts steps.
 * Purpose: join the story view with the production preview. It does not decide creative content.
 * Inputs: a project id.
 * Outputs: the screen payload.
 * Dependencies: the Head of Story read and the Production Manager preview.
 * Side effects: none.
 * Consumers: the story route.
 * Must not: call a model or start a GPU job.
 * Tests: the cross-department Shorts fixture.
 */
import { readProject } from "@/lib/projects/store";
import { readShortsStory } from "./head-of-story/story";
import { productionPreview } from "./production-manager/preview";

export async function readShortsScreen(projectId: string) {
  const [view, project] = await Promise.all([readShortsStory(projectId), readProject(projectId)]);
  const preview = await productionPreview(project, view.shots);
  const byId = new Map(preview.map((shot) => [shot.id, shot]));
  return {
    ...view,
    shots: view.shots.map((shot) => ({ ...shot, ...byId.get(shot.id) })),
  };
}
