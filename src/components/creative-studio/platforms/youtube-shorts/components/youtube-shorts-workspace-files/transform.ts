import type { ShortsCreative } from "@/lib/platforms/youtube-shorts/head-of-story/contract";
import type { FailureRecord, ListDraft, SpokenView } from "./types";

export const EMPTY_CREATIVE: ShortsCreative = {
  strategy: "",
  opening: "",
  progression: "",
  payoff: "",
  targetDurationSeconds: 1,
  exclude: [],
  claimPlan: [],
  headlineOptions: ["", "", ""],
  recommendedHeadline: "",
  headlineReason: "",
};

export function money(value: number): string {
  return value < 0.01 ? `$${value.toFixed(4)}` : `$${value.toFixed(2)}`;
}

function textLines(value: string): string[] {
  return value.split("\n").map((line) => line.trim()).filter(Boolean);
}

export function listsFromCreative(creative: ShortsCreative): ListDraft {
  return {
    exclude: creative.exclude.join("\n"),
    claimPlan: creative.claimPlan.map((item) => `${item.id}: ${item.use}`).join("\n"),
  };
}

function claimPlanFrom(value: string): ShortsCreative["claimPlan"] {
  return value.split("\n").map((line) => line.trim()).filter(Boolean).flatMap((line) => {
    const split = line.indexOf(":");
    if (split < 0) return [{ id: line, use: line }];
    const use = line.slice(split + 1).trim();
    if (!use) return [];
    return [{ id: line.slice(0, split).trim(), use }];
  });
}

export function assembleCreative(draft: ShortsCreative, lists: ListDraft): ShortsCreative {
  return {
    ...draft,
    exclude: textLines(lists.exclude),
    claimPlan: claimPlanFrom(lists.claimPlan),
  };
}

export function resultsMarkdown(title: string, creative: ShortsCreative, selectedHeadline: string, spoken: SpokenView | null): string {
  const titles = creative.headlineOptions.map((line, index) => `${index + 1}. ${line}`).join("\n");
  const list = (items: string[]) => items.length ? items.map((item) => `- ${item}`).join("\n") : "";
  const claims = creative.claimPlan.map((item) => `- ${item.id}: ${item.use}`).join("\n");
  const narration = spoken?.lines.map((line) => line.narration).join("\n\n") ?? "";
  return [
    `# ${title}`,
    "## YouTube titles",
    titles,
    `**Recommended:** ${creative.recommendedHeadline}`,
    `**Selected:** ${selectedHeadline}`,
    `**Why:** ${creative.headlineReason}`,
    "## Content brief",
    `### Strategy\n${creative.strategy}`,
    `### Opening\n${creative.opening}`,
    `### Progression\n${creative.progression}`,
    `### Payoff\n${creative.payoff}`,
    `### Planned duration\n${creative.targetDurationSeconds} seconds`,
    `### Exclude\n${list(creative.exclude)}`,
    `### Claim plan\n${claims}`,
    "## Spoken story",
    narration || "Not written yet.",
  ].join("\n\n");
}

export function diagnosticReport(failure: FailureRecord): string {
  return [
    "# YouTube Shorts generation diagnostic",
    `Stage: ${failure.stage}`,
    `When: ${failure.at}`,
    "## Problems",
    failure.issues.map((issue) => `- ${issue}`).join("\n"),
    failure.reply ? `## Reply\n${failure.reply}` : "",
  ].filter(Boolean).join("\n\n");
}
