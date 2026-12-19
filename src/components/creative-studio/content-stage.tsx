"use client";

import { PlatformMenu } from "./platforms/platform-menu";
import type { PlatformSlug } from "./platforms/platform-list";
import { PLATFORM_WORKSPACES } from "./platforms/registry";
import type { PlatformContext } from "./platforms/shared/types";

/**
 * Content stage: one platform workspace at a time, chosen from the horizontal platform tabs.
 * Every platform receives the same read-only approved Master Content Brief.
 */
export function ContentStage({
  context,
  platform,
  onPlatform,
  projectId = null,
  continueSignal = 0,
  onVisualHandoff,
}: {
  context: PlatformContext;
  platform: PlatformSlug;
  onPlatform: (slug: PlatformSlug) => void;
  projectId?: string | null;
  continueSignal?: number;
  onVisualHandoff?: (current: boolean) => void;
}) {
  const Workspace = PLATFORM_WORKSPACES[platform];
  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div className="space-y-1">
          <h2 className="text-xl font-medium tracking-tight text-zinc-100">Content</h2>
          <p className="text-sm text-zinc-400">YouTube Shorts develops its own story from the approved Master Brief.</p>
        </div>
        <PlatformMenu active={platform} onSelect={onPlatform} />
      </header>
      <div className="min-w-0">
        <Workspace key={platform} context={context} projectId={projectId} continueSignal={continueSignal} onVisualHandoff={onVisualHandoff} />
      </div>
    </div>
  );
}
