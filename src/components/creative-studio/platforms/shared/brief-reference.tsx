"use client";

import { Collapsible } from "@/components/start-project-files/collapsible";
import { Chip } from "@/components/ui";
import type { PlatformContext } from "./types";

/** Collapsible, read-only view of the approved Master Content Brief for any platform workspace. */
export function BriefReference({ context }: { context: PlatformContext }) {
  const { brief, title, brandName } = context;
  return (
    <Collapsible
      framed
      label="Master Content Brief (read-only)"
      meta={
        <>
          <Chip tone="ok">Approved</Chip>
          <span className="text-xs text-zinc-500">{brandName}</span>
        </>
      }
    >
      <dl className="grid gap-4 text-sm md:grid-cols-2">
        <div className="space-y-1 md:col-span-2">
          <dt className="eyebrow">Title</dt>
          <dd className="font-medium text-zinc-100">{title}</dd>
        </div>
        <div className="space-y-1 md:col-span-2">
          <dt className="eyebrow">Central message</dt>
          <dd className="leading-relaxed text-zinc-200">{brief.centralMessage || "—"}</dd>
        </div>
        <div className="space-y-1">
          <dt className="eyebrow">Audience</dt>
          <dd className="leading-relaxed text-zinc-300">{brief.audience || "—"}</dd>
        </div>
        <div className="space-y-1">
          <dt className="eyebrow">Why they care</dt>
          <dd className="leading-relaxed text-zinc-300">{brief.whyTheyCare || "—"}</dd>
        </div>
        {brief.restrictions ? (
          <div className="space-y-1 md:col-span-2">
            <dt className="eyebrow">Restrictions</dt>
            <dd className="whitespace-pre-wrap leading-relaxed text-zinc-300">{brief.restrictions}</dd>
          </div>
        ) : null}
        <div className="space-y-1 md:col-span-2">
          <dt className="eyebrow">Evidence</dt>
          <dd className="text-zinc-400">
            {brief.discoveries.length} discoveries · {brief.claims.length} claims · {brief.sources.length} sources
          </dd>
        </div>
      </dl>
    </Collapsible>
  );
}
