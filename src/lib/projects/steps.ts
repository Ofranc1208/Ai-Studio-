/**
 * The guided steps and their owner-facing statuses. Pure constants and types only: client
 * components import this file, so it must never import server code (projects/progress.ts reads disk).
 */
export const STEPS = ["brand", "cast", "scenes", "story", "storyboard", "production", "render"] as const;
export type StepId = (typeof STEPS)[number];
/**
 * Owner-facing step status. A file existing is not completion: "done" means approved by the owner
 * (or, for the render step, a validated final render). Brand, cast and scenes are choices: done once made.
 */
export type StepState = "todo" | "not-required" | "progress" | "review" | "blocked" | "ready" | "done";
export const STEP_STATE_LABEL: Record<StepState, string> = { todo: "Not started", "not-required": "Not required", progress: "Generated or in progress", review: "Awaiting review", blocked: "Stale or blocked", ready: "Ready for final production", done: "Approved" };
export type StepStatus = { id: StepId; label: string; state: StepState; summary: string; blockers: string[] };
export const STEP_LABELS: Record<StepId, string> = { brand: "Brand", cast: "Cast", scenes: "Scenes", story: "Story", storyboard: "Storyboard", production: "Production", render: "Render" };
