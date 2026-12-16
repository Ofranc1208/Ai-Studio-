/**
 * Slug → platform workspace component. The only file that knows every platform module.
 * The Record type makes a missing platform a type error. Platforms never import this file.
 */
import type { ComponentType } from "react";
import type { PlatformSlug } from "./platform-list";
import type { PlatformWorkspaceProps } from "./shared/types";
import { YouTubeShortsWorkspace } from "./youtube-shorts/components/youtube-shorts-workspace";
import { YouTubeLongWorkspace } from "./youtube-long/components/youtube-long-workspace";
import { TikTokWorkspace } from "./tiktok/components/tiktok-workspace";
import { InstagramWorkspace } from "./instagram/components/instagram-workspace";
import { FacebookWorkspace } from "./facebook/components/facebook-workspace";
import { RedditWorkspace } from "./reddit/components/reddit-workspace";
import { XWorkspace } from "./x/components/x-workspace";
import { QuoraWorkspace } from "./quora/components/quora-workspace";
import { MediumWorkspace } from "./medium/components/medium-workspace";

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
