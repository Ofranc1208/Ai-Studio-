import type { ShortsCreative } from "@/lib/platforms/youtube-shorts/head-of-story/contract";

export type BriefRecord = {
  revision: string;
  status: "pending_review" | "approved" | "rejected" | "stale";
  publicationBlocked: boolean;
  blockReason: string;
  updatedAt?: string;
  creative: ShortsCreative;
  selectedHeadline: string;
  facts: {
    allowed: Array<{ id: string; text: string; support: string; attribution: string; authorizationId?: string }>;
    undecided: Array<{ id: string; text: string }>;
    refused: Array<{ id: string; text: string }>;
  };
  approval: { by: string; at: string } | null;
};

export type FoundationItem = { label: string; text: string; state: "available" | "missing" | "not-sent" | "not-authorized" };

export type FailureRecord = {
  at: string;
  stage: "contract" | "rules" | "provider";
  summary: string;
  issues: string[];
  reply: string;
};

export type Workspace = {
  brief: BriefRecord | null;
  previous: { creative: ShortsCreative; selectedHeadline: string; updatedAt: string } | null;
  estimate: { usd: number; ceilingUsd: number } | null;
  foundation: { ready: boolean; note: string; items: FoundationItem[] } | null;
  failure: FailureRecord | null;
  summary: string;
};

export type SpokenView = {
  lines: Array<{ id: string; narration: string }>;
  mock: boolean;
  fresh?: boolean;
  approval: { status: string };
  shots?: Array<{ id: string }>;
  visualProposal?: { fresh: boolean; staleReason: string | null; applied: boolean; handedOff?: boolean } | null;
  preparationStarted?: boolean;
  motionHandoff?: { handed: number; waiting: number };
};

export type DepartmentId = "story" | "visual" | "production" | "motion" | "final";
export type ProductionTab = "cast" | "environment" | "wardrobe" | "props" | "graphics" | "storyboard" | "readiness";

export type ListDraft = {
  exclude: string;
  claimPlan: string;
};

export type ShortsSnapshot = {
  workspace: Workspace | null;
  spoken: SpokenView | null;
  draft: ShortsCreative & { selectedHeadline: string };
  lists: ListDraft;
  department: DepartmentId;
  productionTab: ProductionTab;
  expanded: boolean;
  busy: boolean;
  operation: "brief" | "spoken" | "save" | "review" | "outline" | "visual" | null;
  copied: boolean;
  error: string;
  boardEpoch: number;
};

export type TextField =
  | "strategy"
  | "opening"
  | "progression"
  | "payoff"
  | "headlineReason"
  | "selectedHeadline";

export const DEPARTMENTS: Array<{ id: DepartmentId; title: string; duty: string }> = [
  { id: "story", title: "Head of Story", duty: "Creative direction, title and spoken narrative" },
  { id: "visual", title: "Visual Director", duty: "Scenes and visual direction" },
  { id: "production", title: "Production Manager", duty: "Resources and preparation" },
  { id: "motion", title: "Motion Director", duty: "Movement and performance" },
  { id: "final", title: "Final Production", duty: "Timeline, audio, captions, and assembly" },
];

export const STATE_LABEL: Record<FoundationItem["state"], string> = {
  available: "Available",
  missing: "Missing",
  "not-sent": "Not sent",
  "not-authorized": "Not authorized",
};
