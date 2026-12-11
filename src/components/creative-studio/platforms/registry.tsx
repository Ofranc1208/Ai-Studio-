/**
 * Slug → platform workspace component. The only file that knows every platform module.
 * The Record type makes a missing platform a type error. Platforms never import this file.
 */
import type { ComponentType } from "react";
import type { PlatformSlug } from "./platform-list";
import type { PlatformWorkspaceProps } from "./shared/types";
import { YouTubeShortsWorkspace } from "./youtube-shorts/youtube-shorts-workspace";
import { YouTubeLongWorkspace } from "./youtube-long/youtube-long-workspace";
import { TikTokWorkspace } from "./tiktok/tiktok-workspace";
import { InstagramWorkspace } from "./instagram/instagram-workspace";
import { FacebookWorkspace } from "./facebook/facebook-workspace";
import { RedditWorkspace } from "./reddit/reddit-workspace";
import { XWorkspace } from "./x/x-workspace";
import { QuoraWorkspace } from "./quora/quora-workspace";
import { MediumWorkspace } from "./medium/medium-workspace";

export const PLATFORM_WORKSPACES: Record<PlatformSlug, ComponentType<PlatformWorkspaceProps>> = {
  "youtube-shorts": YouTubeShortsWorkspace,
  "youtube-long": YouTubeLongWorkspace,
  tiktok: TikTokWorkspace,
  instagram: InstagramWorkspace,
  facebook: FacebookWorkspace,
  reddit: RedditWorkspace,
  x: XWorkspace,
  quora: QuoraWorkspace,
  medium: MediumWorkspace,
};
