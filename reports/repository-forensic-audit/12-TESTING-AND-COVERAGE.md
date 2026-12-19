# 12 — Testing and coverage

## The run on this working tree

Recorded once in `verification-results.json`. Not re-run in the consolidation pass.

| Command | Result |
|---|---|
| `npm test` | Exit 1. 132 files: 130 passed, 1 failed, 1 skipped. 671 tests: 665 passed, 5 failed, 1 skipped. |
| `npm run typecheck` | Exit 2. Three errors, all in dirty research files. |
| `npm run lint` | Exit 0. Six warnings, including the nested `actor-studio` worktree and `vitest.forensic.config.mts`. |

The five failures are `src/lib/projects/research.test.ts`: the subject and audience search, a search that should stay incomplete, a failed search that must not become a model brief, a later page failure, and a second research run that should keep an approved brief. The last throws "There is no completed brief to review." Typecheck: `researchQueries` is no longer exported, and two arguments are `string | null`.

Those failures are the Master Brief work in the working tree. They are not defects of `b906bb86`, and they are not fixed by the forensic phases. Finish that work, then run this file, `tsc --noEmit`, and lint.

## What the suite actually exercises

| Kind | Examples | If the production check is removed |
|---|---|---|
| Real function, locks a defect | `research.test.ts` lines 115–119 (`AUD-024`); `store.test.ts` lines 12–15 (`AUD-037`); `profiles.test.ts` (`AUD-009`); `kandinsky.test.ts` line 36 (`AUD-084`) | The test fails. It also fails if you correct the defect, until the assertion is updated. |
| Copy of the production logic | `workflow-guards.test.ts` `simulateConfirm` (`AUD-085`) | Deleting the check inside `confirmTopic` leaves this file green. Emptying `confirmStillValid` does fail the tests, because the copy calls the real helper. |
| Mock replaces the safeguard | `identity-flow.test.ts` mocks `assertQueueIdle` and `assertModelFiles` (`AUD-086`) | Deleting `await assertQueueIdle()` in `generateKeyframe` leaves the test green. |
| Assumption skips the branch | `gpu-lock.file.test.ts` sets `STUDIO_GPU_LOCK_ASSUME_QUEUE` | The curl `catch` in `comfyHasWork` never runs. |

## Proposed mutations

Do not apply these to the active suite as part of the audit. Run each as a throwaway edit on a copy, expect the result below, then restore the file.

| Mutation | Expected result | What it proves |
|---|---|---|
| In `confirmTopic`, stop calling `still()` / `confirmStillValid` | `workflow-guards.test.ts` still passes | `AUD-085` |
| In `generateKeyframe`, delete `await assertQueueIdle()` | `identity-flow.test.ts` still passes | `AUD-086` |
| In `comfyHasWork`, change the `catch` to return `true` | Existing GPU file tests still pass if they set `STUDIO_GPU_LOCK_ASSUME_QUEUE` | The fail-open is untested |
| In `assertGpuReady`, rethrow the queue error | `kandinsky.test.ts` fails on line 36 | The test requires the fail-open (`AUD-084`) |
| In `applyEvidence`, set `support` to `unsupported` when `quoteMatched` is true | `research.test.ts` lines 115–119 fail | The test locks `direct` (`AUD-024`) |
| Remove `ensureStarterOutfits()` from `listOutfits` | `store.test.ts` lines 12–15 fail | The test requires the write (`AUD-037`) |

## Coverage that is still missing

Recorded by the test pack and not given new IDs, because each one repeats a product finding:

- No test that a curl failure keeps the GPU lock (`AUD-011`).
- No test that an automated reviewer name is refused (`AUD-026`).
- No fixture with `production_approved` while technical status is pending (`AUD-036`).
- No scoring fixture that pairs a factual-failure note with `eligible: true` (`AUD-023`).
- `generate-pack` does not assert a null outfit hash (`AUD-003`). `looks.test.ts` does.
- Designed-voice tests pin the stored sha256 and do not hash the WAV bytes (`AUD-013`).

## False confidence

665 passing tests are real. They do not show that the queue probe, the confirm click, or the brand path are safe. Phase 5 is two test changes. The tests that lock `AUD-024`, `AUD-037`, `AUD-009`, and `AUD-084` must be updated in the same change as the product fix, or the fix will not land.
