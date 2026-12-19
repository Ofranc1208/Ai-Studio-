/**
 * The Production Manager story read.
 * Purpose: keep one successful screen for the open project, retry one transient failure, and ignore a response that belongs to an earlier request.
 * Inputs: a fetch implementation and the project id being opened.
 * Outputs: the visible story and a readable error.
 * Dependencies: none.
 * Side effects: one or two GET requests. No model call and no GPU job.
 * Consumers: production-board.tsx.
 * Must not: show one project's story while another project is open, or clear a successful story because a later read of that same project failed.
 * Tests: story-read.test.ts.
 */

export type StoryFetch = (input: string, init?: { signal?: AbortSignal }) => Promise<Response>;

export type StorySnapshot<T> = {
  projectId: string | null;
  story: T | null;
  error: string;
};

type ReadOutcome<T> =
  | { kind: "success"; story: T }
  | { kind: "failure"; status: number; message: string; transient: boolean }
  | { kind: "cancelled" };

export function isTransientStatus(status: number): boolean {
  return status === 0 || status === 408 || status === 429 || status >= 500;
}

export function storyReadFailure(status: number, message: string): string {
  const detail = message.trim() || "The response had no error text.";
  if (status > 0) return `The story could not be read (HTTP ${status}). ${detail}`;
  return `The story could not be read. ${detail}`;
}

export async function requestStory<T>(projectId: string, fetchImpl: StoryFetch, signal: AbortSignal): Promise<ReadOutcome<T>> {
  if (signal.aborted) return { kind: "cancelled" };
  try {
    const response = await fetchImpl(`/api/projects/${projectId}/youtube-shorts/story`, { signal });
    const text = await response.text();
    if (signal.aborted) return { kind: "cancelled" };
    if (!text.trim()) {
      return {
        kind: "failure",
        status: response.status,
        message: response.ok ? "The response was empty." : "",
        transient: response.ok || isTransientStatus(response.status),
      };
    }
    let body: { error?: string } = {};
    try {
      body = JSON.parse(text) as { error?: string };
    } catch {
      return { kind: "failure", status: response.status, message: "The response was not JSON.", transient: true };
    }
    if (!response.ok) {
      return {
        kind: "failure",
        status: response.status,
        message: typeof body.error === "string" ? body.error : "",
        transient: isTransientStatus(response.status),
      };
    }
    return { kind: "success", story: body as T };
  } catch (cause) {
    if (signal.aborted || (cause instanceof Error && cause.name === "AbortError")) return { kind: "cancelled" };
    const message = cause instanceof Error ? cause.message : "";
    return { kind: "failure", status: 0, message, transient: true };
  }
}

export function createProductionRead<T>(fetchImpl: StoryFetch) {
  let projectId: string | null = null;
  let story: T | null = null;
  let error = "";
  let ticket = 0;
  let controller: AbortController | null = null;
  const listeners = new Set<() => void>();

  function emit() {
    for (const listener of listeners) listener();
  }

  function snapshot(): StorySnapshot<T> {
    return { projectId, story, error };
  }

  async function attempt(id: string, current: number, signal: AbortSignal, tryNumber: number): Promise<void> {
    const outcome = await requestStory<T>(id, fetchImpl, signal);
    if (current !== ticket || projectId !== id) return;
    if (outcome.kind === "cancelled") return;
    if (outcome.kind === "failure" && outcome.transient && tryNumber === 0) {
      await attempt(id, current, signal, 1);
      return;
    }
    if (outcome.kind === "failure") {
      error = storyReadFailure(outcome.status, outcome.message);
      emit();
      return;
    }
    story = outcome.story;
    error = "";
    emit();
  }

  return {
    snapshot,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    /** Read this project. A different project drops the previous story. The same project keeps it until a newer read succeeds. */
    open(id: string) {
      ticket += 1;
      const current = ticket;
      controller?.abort();
      controller = new AbortController();
      if (projectId !== id) story = null;
      projectId = id;
      error = "";
      emit();
      void attempt(id, current, controller.signal, 0);
    },
    /** Drop an in-flight read without clearing a story that already belongs to the open project. */
    cancel() {
      ticket += 1;
      controller?.abort();
    },
    /** A save for the open project replaces the story and clears the read error. */
    replace(next: T) {
      if (!projectId) return;
      story = next;
      error = "";
      emit();
    },
  };
}
