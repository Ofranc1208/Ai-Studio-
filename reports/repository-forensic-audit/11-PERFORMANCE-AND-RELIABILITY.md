# 11 — Performance and reliability

No hot path was timed. The reliability defects are waits and probes, not a large bundle.

## Fail-open and fail-closed

| ID | Sev | Behavior |
|---|---|---|
| `AUD-011` | P2 | `comfyHasWork` returns false when curl throws. A stale lock can be cleared while the queue was not actually read. Voice takes and Kandinsky do not have a second `assertQueueIdle` after that. |
| `AUD-084` | P2 | `assertGpuReady` turns a thrown queue probe into `{ queue_running: [], queue_pending: [] }`. A non-empty queue is still refused. Null or low VRAM is still refused. |
| `AUD-032` | P2 | `holdGpu` returns a no-op release for `ugc ` or `pack ` while a direct owner holds the lock, and for a direct owner while a queue holds it. A second `generate`, `angle`, or `portrait` still throws. |
| `AUD-006` | P2 | Library voice routes do not take the project voice lock. The designed engine defaults to `cuda:0`. |
| `AUD-043` | P3 | `enrich-actors.ts` treats a queue-probe error as busy and then waits with no timeout, before `holdGpu`. A dead ComfyUI hangs the script. Not executed. |
| `AUD-079` | P3 | `wardrobe-after.ts` treats a thrown process probe as "still alive", so the loop never reaches `holdGpu` and the temperature stop does not run. Not executed. |
| `AUD-021` | P3 | Range responses read the whole file, then slice. |

## What does not follow from these

A failed probe does not by itself delete `project.json`. The data-loss cases are Phase 1 (`AUD-074`, `AUD-019`). Overlapping GPU work can drop one shot's later write when two callers both reach `writeProject` (`AUD-032`). That is a lost update of one shot, which Phase 0 and Phase 1 both touch. Fix the probe first so the second job does not start.

## UI that hides a failure

`AUD-050` clears the visible job when a poll throws. `AUD-053` clears the spinner on a thrown paid-confirm fetch and does not set an error. `AUD-052` leaves other buttons busy when `fetch` throws. These waste a click or hide Stop. They do not start a second GPU job. They are Phase 6 unless a paid confirm is in active use, in which case `AUD-053` moves up beside Phase 0 because the owner cannot see that the call failed after they confirmed it.

## Leave in place

One GPU lock file under the temp directory is the right design. Do not add a queue service. Do not poll faster. Give the script waits a limit and treat probe failure as busy.
