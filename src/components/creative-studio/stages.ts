/**
 * Creative Studio stage map: Story → Master Brief → Content → Review.
 * Purpose: decide which stage can open, from state the studio already holds.
 * Pure and read-only: it never fetches, saves, approves, or calls a model.
 * Consumers: start-project.tsx, stage-tabs.tsx, workspace-footer.tsx.
 */

export const STAGES = [
  { id: "story", label: "Story", context: "Story development" },
  { id: "brief", label: "Master Brief", context: "Master Content Brief" },
  { id: "content", label: "Content", context: "Platform content" },
  { id: "review", label: "Review", context: "Review" },
] as const;

export type StageId = (typeof STAGES)[number]["id"];

export type StageState = {
  id: StageId;
  /** The stage's inputs exist, so its workspace can open. */
  open: boolean;
  /** The stage's existing approval or confirmation is recorded. */
  done: boolean;
  /** Short status under the tab label. */
  note: string;
  /** Why the stage cannot open yet, in plain words. Empty when open. */
  needs: string;
};

export type StageInputs = {
  /** A project exists for the confirmed story and selected title. */
  storyConfirmed: boolean;
  /** Status of the current (not draft) Master Content Brief, or null. */
  briefStatus: string | null;
};

export function stageStates({ storyConfirmed, briefStatus }: StageInputs): StageState[] {
  const briefApproved = storyConfirmed && briefStatus === "approved";
  return [
    { id: "story", open: true, done: storyConfirmed, note: storyConfirmed ? "Confirmed" : "In progress", needs: "" },
    {
      id: "brief",
      open: storyConfirmed,
      done: briefApproved,
      note: briefApproved ? "Approved" : storyConfirmed ? "Not approved" : "Locked",
      needs: storyConfirmed ? "" : "Select and confirm a story title first.",
    },
    {
      id: "content",
      open: briefApproved,
      done: false,
      note: briefApproved ? "Ready" : "Locked",
      needs: briefApproved ? "" : storyConfirmed ? "Approve the Master Content Brief first." : "Confirm a story and approve its Master Content Brief first.",
    },
    {
      id: "review",
      open: storyConfirmed,
      done: false,
      note: storyConfirmed ? "Status" : "Locked",
      needs: storyConfirmed ? "" : "Select and confirm a story title first.",
    },
  ];
}

/** The stage after `id`, or null on the last stage. */
export function nextStage(id: StageId): StageId | null {
  const i = STAGES.findIndex((s) => s.id === id);
  return STAGES[i + 1]?.id ?? null;
}

/** Arrow / Home / End movement inside a horizontal tab row. Returns the new index or null. */
export function tabKeyIndex(key: string, current: number, count: number): number | null {
  if (key === "ArrowRight") return (current + 1) % count;
  if (key === "ArrowLeft") return (current - 1 + count) % count;
  if (key === "Home") return 0;
  if (key === "End") return count - 1;
  return null;
}
