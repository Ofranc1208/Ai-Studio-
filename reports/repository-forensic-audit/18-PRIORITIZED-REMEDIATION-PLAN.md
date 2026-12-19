# 18 — Prioritized remediation plan

For Claude Code, after the owner authorizes implementation. Do not start from the audit session. Do not revert the dirty Master Brief files. Do not add a compatibility layer, a second lock, or a legacy adapter.

Each phase is one root cause. Finding cards with line numbers are in [02-FILE-BY-FILE-ANALYSIS.md](02-FILE-BY-FILE-ANALYSIS.md). If a cited line has moved in a dirty file, re-read it and keep the behavior described on the card.

## Phase 0 — One idle check, one path check

**Objective.** A failed queue probe does not look idle. An id or an image path cannot leave its root.

**IDs.** `AUD-011`, `AUD-084`, `AUD-032`, `AUD-006`, `AUD-067`, `AUD-077`, `AUD-014`, `AUD-033`, `AUD-048`. Then the scripts: `AUD-043`, `AUD-079`.

**Boundaries.** `src/lib/projects/gpu-lock.ts`, `src/lib/finish/kandinsky.ts`, `src/lib/brands/business-knowledge/paths.ts`, `src/lib/brands/business-knowledge/store.ts`, `src/lib/ugc/inputs.ts`, `src/lib/storage/paths.ts`. Call the helpers. Do not fork them.

**Work.**

- `comfyHasWork`: the `catch` returns busy (`true`), or the caller refuses to clear a lock when the probe throws. Missing `curl.exe` holds the lock. That is the accepted risk on the card.
- `assertGpuReady`: a thrown `probe.queue()` throws `StudioError`. Do not substitute an empty queue. Keep the VRAM checks.
- `holdGpu`: a second owner does not get a no-op release. Queue work and the shot inside it need one explicit re-entry, not a prefix test on `"ugc "` and `"pack "`.
- Voice library generate and design take the same lock as project voice takes (`AUD-006`).
- `brandDir` and every brand file path use `assertSafeId` and `resolveUnder` before `mkdir`.
- `imagePath` on a talking request must resolve under an allowed root or be rejected.
- Recipe ids and actor document ids use `assertSafeId` (`AUD-014`, `AUD-033`).
- Outfit vision paths use the category directory the boards actually use (`AUD-048`).
- Scripts: a probe failure is busy, and the wait has a limit (`AUD-043`, `AUD-079`). Do not run the scripts against the live GPU as the test.

**Remove.** The empty-queue `catch` in `kandinsky.ts`. The `return false` in `comfyHasWork`. Do not leave both behaviors behind a flag.

**Tests.** Library fixture only. A thrown queue probe refuses Finish and does not clear the lock. `assertSafeId("../secret")` already throws; the brand route must use it. Update `kandinsky.test.ts` line 36, which currently requires the fail-open result.

**Acceptance.** A probe error never returns an empty queue. A brand id outside the safe pattern never creates a directory. A second direct GPU owner in-process still throws.

**Rollback.** Revert the functions. No data migration. Locks already on disk expire by the existing pid check.

**Gate.** The new tests fail on the old catch blocks, and `npm test` for the touched files passes. Do not require the dirty `research.test.ts` to pass in this phase.

## Phase 1 — Do not replace a record you could not read

**Objective.** A parse failure or an omitted field does not write defaults over owner data.

**IDs.** `AUD-074`, `AUD-019`, `AUD-038`, `AUD-062`, `AUD-069`, `AUD-045`, `AUD-046`, `AUD-034`, `AUD-070`.

**Boundaries.** `src/lib/brands/topic-history.ts`, `src/lib/projects/store.ts`, `src/app/api/projects/[id]/route.ts`, `src/lib/projects/write-story.ts`, `src/lib/director/apply.ts`, `src/app/api/actors/[id]/route.ts`, `src/lib/provenance/store.ts`, `src/lib/storage/atomic.ts`, `src/lib/projects/claims.ts`, `src/app/api/brands/route.ts`.

**Work.**

- `readRaw`: if the file exists and JSON or the schema fails, throw. Do not return an empty brands map and do not call `writeJsonAtomic` (`AUD-074`).
- `updateProject`: apply only keys present on the body. Omitted `shots` and `brandId` stay as saved (`AUD-019`). A full-file replace without a revision check should refuse when the on-disk project changed (`AUD-038`).
- `writeStory`: do not restore `locations` from the pre-call snapshot over a list saved during the call (`AUD-062`). Do not copy a paste `TOPIC` onto `brief.topic` unless that is the explicit edit.
- Actor `PATCH`: validate the casting patch before renaming (`AUD-069`).
- Provenance copy: if the destination exists, hash it or refuse. Do not skip the hash (`AUD-045`).
- `writeBufferExclusive`: keep the refuse-if-present behavior. Close the two-creator race with a create flag, not a second writer (`AUD-046`).
- Claim ids are unique per project, or review updates one row (`AUD-034`).
- Brand list: a failed project index is an error, not `[]` (`AUD-070`).

**Remove.** The "new file" branch that runs when a file was present but unreadable.

**Tests.** A fixture history file with broken JSON is left in place and the append throws. A project PUT that omits `shots` does not empty `shots`. Use the library fixture.

**Rollback.** Revert the writers. Do not run a migration over D:.

**Gate.** The two fixture tests above pass. No production library file is opened.

## Phase 2 — Approval matches the current asset

**Objective.** A changed script, a replaced still, or a generated clip cannot keep a status the owner did not give the new bytes.

**IDs.** `AUD-064`, `AUD-078`, `AUD-065`, `AUD-068`, `AUD-073`, `AUD-075`, `AUD-026`, `AUD-012`, `AUD-018`, `AUD-028`, `AUD-029`, `AUD-036`, `AUD-056`, `AUD-080`, `AUD-027`, `AUD-047`, `AUD-040`.

**Boundaries.** `src/lib/projects/story.ts`, `src/lib/scenes/register.ts`, `src/lib/projects/locations.ts`, `src/app/projects/[id]/advanced/page.tsx`, `src/lib/ugc/plan.ts`, `src/lib/production/plan-edit.ts`, `src/lib/comfy/jobs.ts`, `src/lib/quality/gates.ts`, approve routes, `src/lib/ugc/promote.ts`.

**Work.**

- When narration changes, clear shot approval and the shot's audio binding, or refuse the save until that is explicit (`AUD-064`).
- Replacing a scene image keeps `experimental` unless the request sets it (`AUD-078`).
- `setLocations` checks approved plates, matching its error text (`AUD-065`).
- Advanced Generate clip sends the proven benchmark id and seed, or it is labeled experimental (`AUD-068`).
- `scene-master` is set and cleared, not only set (`AUD-073`).
- Output prefix match requires a boundary so `board` does not consume `board-v2` (`AUD-075`).
- Reviewer name `Studio auto-check` is refused on every review path, including clip approval (`AUD-026`). Defaults of `"Oscar"` and `"owner"` are not filled in by the server (`AUD-012`, `AUD-018`).
- Keyframe references use the pin-aware approval (`AUD-028`). B-roll uses the same image approval talking clips use (`AUD-029`).
- Promotion reads technical status (`AUD-036`) and checks the stored workflow name with `resolveUnder` (`AUD-080`).
- Document promotion as the exception to "experimental is never approved" in the one handbook sentence (`AUD-056`), in Phase 4 if the code lands here.
- A clip id whose media exists and whose `clip.json` does not is recoverable or rejected with a clear error (`AUD-027`). A png without its json sidecar is not skipped as done (`AUD-047`).
- `apply_qa.py` is not run. If it stays in the tree, it must not write `approved` (`AUD-040`).

**Remove.** The one-way `scene-master` assignment. The server-side default reviewer names.

**Tests.** A script edit leaves the shot unapproved. An experimental scene stays experimental when the form field is omitted. Advanced clip either carries `b1-cp3b-official-two-stage` and seed 42 or is experimental.

**Rollback.** Revert the modules. Existing approved files on D: stay approved. This phase must not walk the library clearing flags.

**Gate.** The three tests above pass on the fixture. No asset is marked approved by the change.

## Phase 3 — Words and evidence

**Objective.** The label on a claim, the health section, and the picture prompt follow one rule each.

**IDs.** `AUD-024`, `AUD-022`, `AUD-023`, `AUD-009`, `AUD-025`, `AUD-061`, `AUD-063`, `AUD-008`, `AUD-010`, `AUD-057`, `AUD-058`, `AUD-072`, `AUD-076`, `AUD-002`, `AUD-003`, `AUD-037`.

**Boundaries.** Research contract and `reviewBrief` (dirty: re-read), `scoring.ts`, `profiles.ts`, `headline.ts`, `production-intent.ts`, `polish.ts`, `compiler.ts`, `angles.ts`, `generate-pack.ts`, wardrobe store, the prompt markdown files.

**Work.**

- A quote match does not store `support: "direct"` unless a person verified it (`AUD-024`). Update the test that requires `direct`.
- `reviewBrief` does not copy the central message into the takeaway, and it keeps the unverified note (`AUD-022`).
- A credibility note that records a factual failure makes the row ineligible (`AUD-023`).
- Narrow the health word list or require a clearer subject signal. Pass the topic into headline context (`AUD-009`, `AUD-025`). Remove `HEALTH_BRANDS` from the profile doc.
- Unapproved brief discoveries and limits stay labeled (`AUD-061`).
- Polish either checks digits or stops saying facts are kept (`AUD-063`).
- Empty motion text does not drop the framing line (`AUD-072`).
- One rule for quoted speech: voice track, not burned-in text (`AUD-008`).
- One Zynava rule for product mentions (`AUD-010`). Owner chooses the sentence.
- One frame size and fps (`AUD-057`). One cinematic sentence (`AUD-058`). Owner chooses.
- Identity angles do not bake the outfit (`AUD-002`). Unpinned tiles do not block the pin (`AUD-003`).
- `listOutfits` does not write starter files, or the write is a separate seed command (`AUD-037`). Update `store.test.ts` in the same change.
- Credibility notes do not stop at the first matching folder (`AUD-076`).

**Remove.** The starter write inside list, once a seed command exists. Do not keep both.

**Tests.** Quote match stores a non-verified support value and the old assertion is updated. Health rules do not fire on a topic whose only hit is a loose token the owner agrees to drop. List on an empty fixture does not create `outfit.json` unless the test calls the seed.

**Rollback.** Revert the modules. Existing briefs on disk keep their stored support values until a person re-runs research. Do not rewrite D: briefs in this phase.

**Gate.** Touched tests pass. Prompt edits that need an owner sentence are skipped, not guessed, and the phase gate lists them as owner-blocked rather than done.

## Phase 4 — Handbook

**Objective.** An agent that reads the standing files does not learn a CLI that is not the product, a 30 fps master, or a provider ban the standing rule does not state.

**IDs.** `AUD-005`, `AUD-016`, `AUD-055`, `AUD-059`, `AUD-060`, `AUD-071`, `AUD-081`, `AUD-082`, `AUD-083`.

**Boundaries.** The files in [16-PROPOSED-DOCUMENTATION-ARCHITECTURE.md](16-PROPOSED-DOCUMENTATION-ARCHITECTURE.md). `CURRENT_STATE.md` and `ENGINEERING_BOARD.md` are dirty.

**Work.** Follow report 16. `AUD-055` and `AUD-058` wait for the owner. `AUD-082` is edited with the Master Brief docs, not twice.

**Remove.** Status rows that say recipes and the CLI are unbuilt. Do not delete checkpoint history.

**Tests.** None beyond a doc link check if one already exists. Do not add a documentation framework.

**Gate.** `ARCHITECTURE.md` no longer says the recipe folder is empty. `DEVELOPER_GUIDE.md` names the two-stage recipe. The board citation resolves as an ancestor of `HEAD`.

## Phase 5 — Tests watch the real function

**Objective.** Removing the confirm check or the queue-idle check turns a test red.

**IDs.** `AUD-085`, `AUD-086`. Also update the locking tests inside Phases 0 and 3 rather than here.

**Work.**

- Delete `simulateConfirm` or make it call the same function `confirmTopic` calls. The test imports that function.
- The identity test that claims queue behavior does not mock `assertQueueIdle` away. A dry-run test may. A test named for the queue must fail when the call is removed.
- Add one GPU test that does not set `STUDIO_GPU_LOCK_ASSUME_QUEUE` and expects a probe failure to look busy. This can live in Phase 0 instead. Do not do it twice.

**Remove.** The copied confirm helper.

**Gate.** The mutation "delete the production call" fails the test. Restore nothing: the production call stays, and the test is what changed.

## Phase 6 — Leave or do later

**IDs.** The Phase 6 list in [09-TECHNICAL-DEBT-REGISTER.md](09-TECHNICAL-DEBT-REGISTER.md).

**Do not do these as cleanup.** `AUD-049` (keep `storiesRoot`), `AUD-044` (do not delete the image), `AUD-017` (do not commit and do not delete the scratch files), `AUD-001` (do not build platform adapters).

**Worth doing when the screen is touched.** `AUD-050` through `AUD-054`: a failed fetch sets an error and does not clear a running job. `AUD-053` is the one to pull forward if paid confirm is in use.

**Leave the Blender scripts unwired.** `AUD-039`, `AUD-041`. Do not import them from `src/`.

## Dependency order

```
Phase 0  path and GPU
   ↓
Phase 1  writes
   ↓
Phase 2  approval and generation identity
   ↓
Phase 5  tests for 0 and 2 (start the test with the phase, do not wait)
   ↓
Phase 3  evidence and prompts (owner sentences may stall)
   ↓
Phase 4  handbook
```

Phase 5 starts inside Phase 0. It is listed alone so the copied test is not forgotten.

## Master Brief work, beside this plan

The dirty research files are not a phase. Before more brief features: export or stop importing `researchQueries`, fix the `string | null` calls, and make `research.test.ts` pass. That is the open Master Brief implementation, not forensic remediation.

## Completion of the whole plan

Every P2 in Phases 0–2 is either fixed or explicitly deferred by the owner in `DECISIONS.md`. The suite for the touched files passes on the fixture. No file under `D:\AI-Movie-Studio` was deleted. No asset was marked approved by the agent.
