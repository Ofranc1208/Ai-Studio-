/**
 * Next owner step on the Story stage.
 * Purpose: name the one action that is still required before Master Brief can open.
 * Pure and read-only: it never selects, confirms, saves, or approves.
 * Consumers: start-project.tsx. Tests: story-step.test.ts.
 */

export type StoryStep = "need-titles" | "select" | "confirm" | "continue";

export function storyStep(input: {
  titlesReady: boolean;
  pick: number | null;
  confirmed: boolean;
}): StoryStep {
  if (input.confirmed) return "continue";
  if (!input.titlesReady) return "need-titles";
  if (input.pick === null) return "select";
  return "confirm";
}

/** Why Continue cannot open Master Brief yet. Empty once the story and title are confirmed. */
export function storyStepHint(step: StoryStep): string | undefined {
  if (step === "select") {
    return "Viewing a title does not select it. Use Select title, then Confirm story and title.";
  }
  if (step === "confirm") {
    return "Confirm story and title. Continue opens the Master Brief after that save.";
  }
  return undefined;
}

/** Label for the footer primary action, or null when the existing Continue control applies. */
export function storyStepLabel(step: StoryStep, titleId: string): string | null {
  if (step === "select") return `Select title ${titleId}`;
  if (step === "confirm") return "Confirm story and title";
  return null;
}
