import type { ShortsCreative } from "@/lib/platforms/youtube-shorts/head-of-story/contract";
import type { SpokenView, Workspace } from "./types";

export type FetchLike = typeof fetch;

const READ_ERROR = "The YouTube Shorts brief could not be read.";

async function bodyOf<T>(response: Response): Promise<T & { error?: string }> {
  return await response.json() as T & { error?: string };
}

/** Read the saved brief, estimate, foundation, and any recorded failure. */
export async function readWorkspace(projectId: string, fetchImpl: FetchLike = fetch): Promise<Workspace> {
  const response = await fetchImpl(`/api/projects/${projectId}/youtube-shorts`);
  const body = await bodyOf<Workspace>(response);
  if (!response.ok) throw new Error(body.error ?? READ_ERROR);
  return body;
}

/** Read the spoken lines. A missing story is empty, not a workspace error. */
export async function readSpoken(projectId: string, fetchImpl: FetchLike = fetch): Promise<SpokenView | null> {
  const response = await fetchImpl(`/api/projects/${projectId}/youtube-shorts/story`);
  if (!response.ok) return null;
  return await response.json() as SpokenView;
}

/** Ask the server to write one Content Brief. This is the only brief-generation request. */
export async function generateBrief(projectId: string, fetchImpl: FetchLike = fetch): Promise<void> {
  const response = await fetchImpl(`/api/projects/${projectId}/youtube-shorts`, { method: "POST" });
  const body = await bodyOf<Record<string, never>>(response);
  if (!response.ok) throw new Error(body.error ?? "The brief was not written.");
}

/** Ask the server to write the spoken story. */
/** Ask the story route for one explicit owner action. This does not choose the action. */
export async function postStory(projectId: string, body: unknown, fetchImpl: FetchLike = fetch): Promise<void> {
  const response = await fetchImpl(`/api/projects/${projectId}/youtube-shorts/story`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  const payload = await bodyOf<Record<string, never>>(response);
  if (!response.ok) throw new Error(payload.error ?? "The story action was not saved.");
}

export async function generateSpoken(projectId: string, fetchImpl: FetchLike = fetch): Promise<void> {
  const response = await fetchImpl(`/api/projects/${projectId}/youtube-shorts/story`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ action: "speak" }),
  });
  const body = await bodyOf<Record<string, never>>(response);
  if (!response.ok) throw new Error(body.error ?? "The spoken story was not written.");
}

export async function saveCreative(projectId: string, revision: string, creative: ShortsCreative, selectedHeadline: string, fetchImpl: FetchLike = fetch): Promise<void> {
  const response = await fetchImpl(`/api/projects/${projectId}/youtube-shorts`, {
    method: "PATCH",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ revision, creative, selectedHeadline }),
  });
  const body = await bodyOf<Record<string, never>>(response);
  if (!response.ok) throw new Error(body.error ?? "The edit was not saved.");
}

export async function reviewBrief(projectId: string, decision: "approve" | "reject", revision: string, fetchImpl: FetchLike = fetch): Promise<void> {
  const response = await fetchImpl(`/api/projects/${projectId}/youtube-shorts/review`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ decision, by: "Owner", revision }),
  });
  const body = await bodyOf<Record<string, never>>(response);
  if (!response.ok) throw new Error(body.error ?? "The review was not saved.");
}
