"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import type { PlatformWorkspaceProps } from "../../shared/types";
import { ShortsProduction, type ShortPanel } from "./production-board";
import { DepartmentRow } from "./youtube-shorts-workspace-files/department-row";
import { createShortsSession } from "./youtube-shorts-workspace-files/session";
import { departmentRows, storyStatus } from "./youtube-shorts-workspace-files/status";
import { StoryResults } from "./youtube-shorts-workspace-files/story-results";
import { DEPARTMENTS } from "./youtube-shorts-workspace-files/types";

/**
 * YouTube Shorts Head of Story.
 * Opening this workspace only reads the saved brief, the spoken lines, and the cost estimate.
 * Generation starts when the owner presses the button.
 * The session in youtube-shorts-workspace-files/ is the only workflow state.
 */
export function YouTubeShortsWorkspace({ context, projectId, continueSignal = 0, onVisualHandoff }: PlatformWorkspaceProps) {
  const [session] = useState(createShortsSession);
  const snap = useSyncExternalStore(session.subscribe, session.snapshot, session.snapshot);

  useEffect(() => {
    if (!projectId) return;
    return session.open(projectId);
  }, [projectId, session]);

  useEffect(() => {
    onVisualHandoff?.(Boolean(snap.spoken?.visualProposal?.handedOff));
  }, [onVisualHandoff, snap.spoken?.visualProposal?.handedOff]);

  useEffect(() => {
    if (!continueSignal) return;
    session.requestProduction();
  }, [continueSignal, session]);

  const statusInput = {
    operation: snap.operation,
    brief: snap.workspace?.brief ?? null,
    spoken: snap.spoken,
    failure: snap.workspace?.failure ?? null,
    estimate: snap.workspace?.estimate ?? null,
  };
  const status = storyStatus(statusInput);
  const rows = departmentRows(statusInput);

  return (
    <div className="space-y-2" aria-label="YouTube Shorts departments">
      {DEPARTMENTS.map((item, index) => {
        const open = snap.department === item.id && snap.expanded;
        const row = rows[item.id];
        return (
          <DepartmentRow
            key={item.id}
            index={index}
            item={item}
            selected={open}
            expanded={open}
            detail={row.detail}
            stateLabel={row.stateLabel}
            tone={row.tone}
            actionLabel={row.actionLabel}
            actionDisabled={row.actionDisabled}
            onSelect={() => session.selectDepartment(item.id)}
            onAction={() => {
              if (row.action === "spoken") void session.generateSpoken();
              else if (row.action === "approve-story") void session.approveSpoken();
              else if (row.action === "outline") void session.rebuildOutline();
              else if (row.action === "visual") void session.generateVisual();
              else if (row.action === "review") session.openDepartment("visual");
              else void session.generate();
            }}
          >
            {item.id === "visual" && open && snap.spoken?.visualProposal?.handedOff ? (
              <button type="button" className="btn-primary h-9 px-3 text-xs" onClick={() => session.openDepartment("production")}>Continue</button>
            ) : null}
            {item.id !== "story" && open && projectId ? <ShortsProduction key={`${projectId}:${snap.boardEpoch}`} projectId={projectId} panel={item.id as ShortPanel} productionTab={snap.productionTab} onSelectTab={(tab) => session.selectProductionTab(tab)} onChanged={() => void session.refresh()} /> : null}
            {item.id === "story" && open ? (
              <StoryResults
                context={context}
                snap={snap}
                status={status}
                onGenerate={() => void session.generate()}
                onCopy={() => void session.copyAll(context.title)}
                onSave={() => void session.save()}
                onReview={(decision) => void session.review(decision)}
                onField={(key, value) => session.editField(key, value)}
                onDuration={(value) => session.editDuration(value)}
                onHeadline={(index, value) => session.editHeadline(index, value)}
                onUseTitle={(option) => session.useTitle(option)}
                onList={(key, value) => session.editList(key, value)}
              />
            ) : null}
          </DepartmentRow>
        );
      })}
    </div>
  );
}
