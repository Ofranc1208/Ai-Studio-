"use client";

import { PlatformTabs } from "./platforms/platform-tabs";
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
}: {
  context: PlatformContext;
  platform: PlatformSlug;
  onPlatform: (slug: PlatformSlug) => void;
  projectId?: string | null;
}) {
  const Workspace = PLATFORM_WORKSPACES[platform];
  return (
    <div className="space-y-5">
      <header className="space-y-1">
        <h2 className="text-xl font-medium tracking-tight text-zinc-100">Content</h2>
        <p className="text-sm text-zinc-400">
          Each platform develops its own content from the same approved Master Content Brief.
        </p>
      </header>
      <PlatformTabs active={platform} onSelect={onPlatform} />
      <div role="tabpanel" aria-labelledby={`platform-tab-${platform}`} className="min-w-0">
        <Workspace key={platform} context={context} projectId={projectId} />
      </div>
    </div>
  );
}
