import type { BriefRecord, DepartmentId, FailureRecord, SpokenView } from "./types";

export type StoryTone = "ok" | "warn" | "brass" | "muted";

export type StoryStatus = {
  blocked: boolean;
  stale: boolean;
  spokenReady: boolean;
  failed: boolean;
  stateLabel: string;
  tone: StoryTone;
  generateLabel: string;
  generateDisabled: boolean;
  copyDisabled: boolean;
  saveDisabled: boolean;
  approveDisabled: boolean;
  rejectDisabled: boolean;
  retryVisible: boolean;
  regenerateVisible: boolean;
};

function generationFailed(brief: BriefRecord | null, failure: FailureRecord | null): boolean {
  return Boolean(failure && (!brief || (failure.at && brief.updatedAt && failure.at > brief.updatedAt) || !brief.updatedAt));
}

export type StoryOperation = "brief" | "spoken" | "save" | "review" | "outline" | "visual" | null;

/** A saved proposal can be replaced or accepted. The department row still says Review until the handoff is current. */
export function reviewingVisualProposal(proposal: { fresh: boolean; handedOff?: boolean } | null | undefined): boolean {
  return Boolean(proposal?.fresh && !proposal.handedOff);
}

/** Status of the Content Brief itself. A spoken-story operation does not change this label. */
export function storyStatus(input: {
  operation: StoryOperation;
  brief: BriefRecord | null;
  failure: FailureRecord | null;
  estimate: { usd: number; ceilingUsd: number } | null;
}): StoryStatus {
  const brief = input.brief;
  const blocked = Boolean(brief?.publicationBlocked);
  const stale = brief?.status === "stale" || blocked;
  const spokenReady = Boolean(brief && brief.status === "approved" && !blocked);
  const failed = generationFailed(brief, input.failure);
  const writingBrief = input.operation === "brief";
  const stateLabel = writingBrief
    ? "Generating"
    : failed
      ? "Generation failed"
      : !brief
        ? "Not generated"
        : stale
          ? "Stale"
          : brief.status === "approved"
            ? "Content Brief approved"
            : brief.status === "rejected"
              ? "Rejected"
              : "Content Brief awaiting approval";
  const tone: StoryTone = stateLabel === "Content Brief approved"
    ? "ok"
    : stateLabel === "Stale" || stateLabel === "Generation failed"
      ? "warn"
      : stateLabel === "Content Brief awaiting approval"
        ? "brass"
        : "muted";
  const occupied = input.operation !== null;
  return {
    blocked,
    stale,
    spokenReady,
    failed,
    stateLabel,
    tone,
    generateLabel: writingBrief
      ? "Generating…"
      : failed
        ? "Retry"
        : brief
          ? "Regenerate Content Brief"
          : "Generate Content Brief",
    generateDisabled: occupied || !input.estimate,
    copyDisabled: occupied || !brief,
    saveDisabled: occupied,
    approveDisabled: occupied || stale,
    rejectDisabled: occupied,
    retryVisible: failed,
    regenerateVisible: Boolean(brief) && !failed,
  };
}

export type DepartmentAction = "brief" | "spoken" | "approve-story" | "outline" | "visual" | "review";

export type DepartmentRowState = {
  detail: string;
  stateLabel: string;
  tone: StoryTone;
  action: DepartmentAction | null;
  actionLabel: string | null;
  actionDisabled: boolean;
};

function narrationComplete(brief: BriefRecord | null, spoken: SpokenView | null): boolean {
  return Boolean(
    brief
    && brief.status === "approved"
    && !brief.publicationBlocked
    && spoken
    && spoken.lines.length > 0
    && !spoken.mock
    && spoken.approval.status === "approved"
    && spoken.fresh,
  );
}

/** Row status for every Shorts department, derived from the saved brief and spoken story. */
export function departmentRows(input: {
  operation: StoryOperation;
  brief: BriefRecord | null;
  spoken: SpokenView | null;
  failure: FailureRecord | null;
  estimate: { usd: number; ceilingUsd: number } | null;
}): Record<DepartmentId, DepartmentRowState> {
  const story = storyStatus(input);
  const spoken = input.spoken;
  const lines = spoken?.lines.length ?? 0;
  const complete = narrationComplete(input.brief, spoken);
  const awaitingApproval = Boolean(
    input.brief?.status === "approved"
    && !input.brief.publicationBlocked
    && spoken
    && lines > 0
    && !spoken.mock
    && spoken.approval.status !== "approved",
  );
  const storyDetail = complete
    ? "Creative strategy and narration approved."
    : awaitingApproval
      ? "Content Brief approved. Spoken narrative awaiting approval."
      : input.brief?.status === "approved" && !input.brief.publicationBlocked
        ? "Content Brief approved. Spoken narrative not generated."
        : !input.brief
          ? "Content Brief not generated."
          : input.brief.status === "stale" || input.brief.publicationBlocked
            ? "Content Brief is stale."
            : input.brief.status === "rejected"
              ? "Content Brief rejected."
              : "Content Brief awaiting approval.";
  const storyAction: DepartmentAction | null = complete ? null : awaitingApproval ? "approve-story" : story.spokenReady ? "spoken" : "brief";
  const storyLabel = complete
    ? null
    : awaitingApproval
      ? "Approve Spoken Story"
      : story.spokenReady
        ? "Generate Spoken Story"
        : story.generateLabel;
  const occupied = input.operation !== null;
  const head: DepartmentRowState = {
    detail: storyDetail,
    stateLabel: input.operation === "spoken"
      ? "Writing spoken story"
      : input.operation === "brief"
        ? "Generating"
        : complete
          ? "Complete"
          : story.failed
            ? story.stateLabel
            : story.stale
              ? "Stale"
              : input.brief?.status === "approved"
                ? "In progress"
                : story.stateLabel,
    tone: complete ? "ok" : input.operation === "spoken" ? "brass" : story.tone === "ok" ? "brass" : story.tone,
    action: storyAction,
    actionLabel: storyLabel,
    actionDisabled: occupied || (storyAction === "brief" && story.generateDisabled),
  };
  const shotCount = spoken?.shots?.length ?? 0;
  const proposal = spoken?.visualProposal ?? null;
  const visual: DepartmentRowState = !complete
    ? {
      detail: "Waiting for approved spoken narrative.",
      stateLabel: "Waiting",
      tone: "muted",
      action: null,
      actionLabel: null,
      actionDisabled: true,
    }
    : input.operation === "outline"
      ? { detail: "Creating the shot outline.", stateLabel: "Creating shot outline", tone: "brass", action: "outline", actionLabel: "Create shot outline", actionDisabled: true }
      : input.operation === "visual"
        ? { detail: "Generating visual direction.", stateLabel: "Generating visual direction", tone: "brass", action: "visual", actionLabel: proposal && !proposal.fresh ? "Regenerate visual direction" : "Generate visual direction", actionDisabled: true }
        : shotCount === 0
          ? { detail: "Approved narration is ready for a shot outline.", stateLabel: "Ready", tone: "brass", action: "outline", actionLabel: "Create shot outline", actionDisabled: false }
          : !proposal
            ? { detail: "The shot outline is ready for visual direction.", stateLabel: "Ready", tone: "brass", action: "visual", actionLabel: "Generate visual direction", actionDisabled: false }
            : !proposal.fresh
              ? { detail: proposal.staleReason || "The visual proposal is out of date.", stateLabel: "Stale", tone: "warn", action: "visual", actionLabel: "Regenerate visual direction", actionDisabled: false }
              : !proposal.handedOff
                ? { detail: "A visual proposal is ready to review.", stateLabel: "Ready", tone: "brass", action: "review", actionLabel: "Review visual direction", actionDisabled: false }
                : { detail: "Visual direction is accepted.", stateLabel: "Complete", tone: "ok", action: null, actionLabel: null, actionDisabled: true };
  const later = (detail: string): DepartmentRowState => ({
    detail,
    stateLabel: "Later",
    tone: "muted",
    action: null,
    actionLabel: null,
    actionDisabled: true,
  });
  const handedOff = Boolean(proposal?.handedOff);
  const production: DepartmentRowState = !complete
    ? later("Resources and preparation")
    : handedOff
      ? {
        detail: spoken?.preparationStarted ? "Resources are selected for this visual revision. That does not approve images or the film." : "Preparation has not started.",
        stateLabel: spoken?.preparationStarted ? "In progress" : "Not started",
        tone: "brass",
        action: null,
        actionLabel: null,
        actionDisabled: true,
      }
      : later("Waiting for accepted visual direction.");
  const motionHand = spoken?.motionHandoff;
  const motion: DepartmentRowState = !handedOff
    ? later("Movement and performance")
    : motionHand && motionHand.handed > 0
      ? { detail: "Motion requirements are on the timeline. Motion is not complete.", stateLabel: "Not started", tone: "brass", action: null, actionLabel: null, actionDisabled: true }
      : motionHand && motionHand.waiting > 0
        ? { detail: "A motion picture is waiting for an approved still.", stateLabel: "Not started", tone: "brass", action: null, actionLabel: null, actionDisabled: true }
        : later("Movement and performance");
  return {
    story: head,
    visual,
    production,
    motion,
    final: later("Timeline, audio, captions, and assembly"),
  };
}
