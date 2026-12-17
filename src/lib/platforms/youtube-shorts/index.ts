/**
 * Public entry for the YouTube Shorts Content Brief.
 * The spoken story, visual plan, motion plan, and resource picks are imported
 * by the story route from their own departments. This file does not call them.
 */
export type { ShortsBrief, ShortsCreative } from "./head-of-story/contract";
export {
  editShortsBrief,
  estimateShortsBrief,
  generateShortsBrief,
  readShortsWorkspace,
  reviewShortsBrief,
  shortsSummary,
} from "./head-of-story/brief";
