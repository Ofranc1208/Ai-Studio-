# Architecture audit — responsibilities

**Later the same day:** the uncommitted actor page, cards, GPU file lock, cinema runner, and library scripts named below were committed. The unfinished `library/continue/` folder was not integrated. It was copied to `%LOCALAPPDATA%\AI-Production-Studio-snapshots\2026-12-08-2301` and removed from the tree. `library/continue.ts` remains the only continuation entry. `projects/suggest.ts` remains the only suggestion entry. This audit's findings are otherwise unchanged.

**Date:** 2026-12-08 (America/New_York)
**HEAD:** `f9d8a80` on `master`
**Scope:** read of the committed tree, plus the uncommitted actor-page, GPU-lock, cinema-runner, and enrichment files left in the worktree. No production code was changed. No GPU job. No paid call. `.env` was not read.

**Evidence:** **VERIFIED** means the behavior is in the cited file at this HEAD. **RECOMMENDATION** is a proposed change, not a defect by itself.

RepoBrain (`find_reference_solution`) returned **vault-lacks** for splitting a suggestion module into an orchestrator and specialists. It said not to import a framework. The pattern to follow is already in this studio: `intelligence/orchestrator.ts` coordinates, `intelligence/tasks.ts` owns each task, and `production/plan.ts` coordinates `resolve.ts`, `references.ts`, and `compiler.ts`. Do not add a second orchestrator framework.

The 2026-12-07 audit still describes the generation path. This audit does not replace it. It covers responsibility boundaries and the suggestion defects found after the readiness pass.

## 1. What is confirmed

The studio is still one app, one generation path, and one reference planner.

| Path | Owner | What it coordinates |
|---|---|---|
| Keyframe and clip | `production/plan.ts` then `projects/generate.ts` | Resolve, references, compile, then one ComfyUI run |
| Story plan, mode B | `intelligence/orchestrator.ts` | Tasks, budget, then the same Director apply path as a paste |
| Story plan, mode A1 | `director/llm.ts` | One writer call plus scoring |
| Draft my video | `projects/draft.ts` | Cast, locations, story, stills, voice, clips, preview. It calls the same queues |
| Asset suggestion | `projects/suggest.ts` | Eligibility, shortlist, Luna or word match, ready flag |

`draft.ts` is a reasonable orchestrator: the steps are a list, and each step calls an existing function. `suggest.ts` is not. One file owns intent rules, ranking, library reads, vision notes, the Luna prompt, reply parsing, and the ready/unavailable result.

Approved wardrobe photos and prop sheets still enter a shot only through `production/references.ts` (`refFile`, `sheetFile`). That file was not edited. Suggestion still does not set `sheetFile`.

## 2. Suggestion defects (VERIFIED)

These are in `src/lib/projects/suggest.ts`. Tests do not cover them. The gym test ranks `"workout"`, which is longer than three letters, so it does not show that `"gym"` itself is ignored.

| ID | Tag | What the code does |
|---|---|---|
| SUG-1 | REPAIR | `poolOf` ranks, then returns items in library order (`items.filter`), not score order. The shortlist Luna sees can put the best match last. |
| SUG-2 | REPAIR | `rankByMatch` always returns `limit` rows. A score of 0 is still a pick, with the reason "Closest available match". That reason is false: the tie break is alphabetical id. |
| SUG-3 | REPAIR | Query words and prop-name tokens of 3 letters or fewer are dropped (`length > 3`). `mug`, `pen`, `cup`, `bag`, and `gym` never count. A brief that only names a mug does not restrict the prop list, so other stills are offered. |
| SUG-4 | REPAIR | A held prop is reported only when no usable prop token matched (`!named.length && heldNamed.length`). "Keys and a plate" returns the plate and does not say that keys are held. |
| SUG-5 | REPAIR | `rankByMatch` uses `text.includes(word)`, not a whole word. Every outfit line contains the label `formality`, so the query word `formal` scores every outfit. Place rules use a word boundary. The two interpreters disagree. |
| SUG-6 | REPAIR | A brand id with no hyphen is counted twice (`zynava` matches both checks), so brand boost is +6 instead of +3. |
| SUG-7 | REPAIR | `ask` swallows every failure, including a budget refusal, and returns `source: "match"` with the same sentence used when the model is off. The log does not say which one happened. |
| SUG-8 | REPAIR | The location prompt always says the list is already limited to the named place. That sentence is sent even when `requestedPlaces` is empty and the list is the whole library. |
| SUG-9 | CONSOLIDATE | Clothing keywords live in two places. `wardrobeIdsFor` (`actors/packs.ts`) maps kitchen, food, lesson, and supplement onto boards. `requestedStyles` does not. The same brief can mean different clothes depending on which function runs. |
| SUG-10 | REPAIR | `evening` forces the formal category. That matched the drama brief. It also treats a time of day as a dress code. |

`requestedStyles` checks `WARDROBE_CATEGORIES.includes(style.category)` on values that are already that type. The check is redundant. It is not an unreachable branch.

Public names to keep: `suggestCast`, `suggestLocations`, `suggestOutfits`, `suggestProps`, `parsePicks`, `rankByMatch`, `explicitCuts`, `cutsForActor`, `allowedCuts`, `requestedPlaces`. `collection.test.ts` imports `rankByMatch`.

## 3. Other files

Line count is context. The tag is about responsibilities.

| File | Lines | Tag | Why |
|---|---|---|---|
| `projects/suggest.ts` | 246 | REFACTOR | Eight responsibilities. First split, after review. |
| `library/continue.ts` | 277 | REFACTOR | Wardrobe boards, fitted looks, location masters, and prop stills. Each is a generation entry. Callers are scripts. Split by asset only when the next edit touches it. |
| `director/parse.ts` | 536 | PROTECTED | One job: the paste format. Already DEBT-007. Split only with the existing parse tests kept green. |
| `intelligence/tasks.ts` | 280 | HEALTHY | One module, five task definitions. The orchestrator is the neighbor, not more code inside this file. |
| `intelligence/orchestrator.ts` | 312 | HEALTHY | Coordinates runs, repair, budget, and apply. It does not invent a second planner. |
| `projects/draft.ts` | 261 | HEALTHY | Step list over existing functions. |
| `projects/generate.ts` | 287 | PROTECTED | The GPU entry. It should stay the only keyframe and clip submitter. |
| `production/references.ts` | 248 | PROTECTED | The reference planner. Do not edit in the suggestion split. |
| `production/plan.ts` | — | HEALTHY | Thin coordinator. |
| `production/compiler.ts` | 187 | HEALTHY | Prompts only. |
| `production/resolve.ts` | 218 | HEALTHY | Shot facts only. Not the same module as `provenance/resolve.ts` (generation records for the Inspector routes). |
| `director/llm.ts` | 199 | HEALTHY | Prompt assembly and `chatFor`. Provider calls stay in `cost/providers.ts`. |
| `cost/ledger.ts` | 173 | PROTECTED | Budget guard. Suggestion must keep using `chatFor`. |
| `projects/schema.ts`, `store.ts`, `quality/approval.ts` | — | PROTECTED | Contract and gates. |
| `actors/packs.ts` | 186 | REFACTOR | Tile prompts, expression matching, and `wardrobeIdsFor`. The keyword list should not grow a third copy. Move the shared clothing words when suggestion is split. |
| `projects/gpu-lock.ts` | uncommitted delta | PROTECTED | Another agent's file lock. Not part of this split. |

UI routes for cast and locations are thin: they call `suggestCast` and `suggestLocations`. That boundary is healthy.

## 4. Duplication and coupling (VERIFIED)

- Two clothing-keyword tables (SUG-9).
- Two word matchers: `rankByMatch` (substring, drops short words) and the place/cut/style regexes (word boundaries).
- `provenance/resolve.ts` and `production/resolve.ts` share a name and do different jobs. Leave both. A rename is not worth the import churn.
- RepoBrain's project card lists Remotion. This workspace's `package.json` and `src/` do not. The card is stale. Do not add Remotion.

No import cycle was required to explain the suggestion bugs. `suggest.ts` depends on actors, locations, wardrobe, vision notes, brands, and `director/llm`. Those libraries do not import `suggest.ts`, except tests and `wardrobe/collection.test.ts`.

## 5. Recommended split (RECOMMENDATION)

Do this as one subsystem, after review. No new package. No new agent. No change to `references.ts`.

| Module | Owns | Does not own |
|---|---|---|
| `projects/suggest.ts` | The four public functions. Calls rules, then rank, then `chatFor`, then stamps `ready`. | Regex tables, scoring |
| `projects/suggest-rules.ts` | Cuts, styles, places, prop tokens, held-prop reporting. Pure functions. | I/O, Luna |
| `projects/suggest-rank.ts` | `parsePicks`, `rankByMatch`, shortlist in score order, zero-score rows omitted, word-boundary match, one brand boost | Library reads |

Diagnostics stay on the result the caller already has: `source` (`luna` or `match`), `unavailable`, and `ready` on each pick. When the model call fails, `unavailable` or the pick reason should name the failure class (budget, bad JSON, model off) without the response body and without secrets. Use the existing ledger for cost. Do not add a logger service.

`continue.ts` is the second split, later, and only if a generation change needs it. One file per asset kind, same function names re-exported so scripts keep working.

## 6. Tests to add before changing behavior

Write these first. They should fail on today's code, then pass after the repair. Run `npm test`, `tsc --noEmit`, and `npm run lint` before the checkpoint.

1. Shortlist order: a high score precedes a zero score in the text sent to the chat.
2. Zero score: a query that matches nothing returns no picks, not an alphabetical filler, and the reason does not say "closest".
3. `suggestProps("a plain mug")` with a mug and a handbag returns the mug only.
4. `suggestProps("keys and a plate")` with keys held returns the plate and says keys are held.
5. `rankByMatch` on two outfits does not treat the label `formality` as a hit for the word `formal`.
6. A thrown chat records a match fallback whose text is different from the model-off sentence.
7. Existing tests stay: cast rejects unapproved actors, a gown override on a male actor returns the feminine board, a kitchen brief excludes a clinic, a hotel room is not replaced by a restaurant, a held key alone is not replaced.

## 7. Priority

| Order | Change | Risk if done now |
|---|---|---|
| 1 | Suggestion split and SUG-1 through SUG-8, SUG-10 | Medium. Public results change (fewer filler picks, different shortlist order). Callers are the cast route, the locations route, `draft.ts`, and `scripts/readiness-dry-run.ts`. |
| 2 | One clothing-keyword table used by `wardrobeIdsFor` and `requestedStyles` | Medium. Fitted-look notes and suggestions would start agreeing. Update `packs.test.ts`. |
| 3 | `continue.ts` split by asset | Low, but no behavior win. Wait for the next generation change. |
| 4 | `parse.ts` split | High. DEBT-007. Only with parse-test parity. |

## 8. Leave untouched

`production/references.ts`, `production/plan.ts`, `projects/generate.ts`, `projects/schema.ts`, `projects/store.ts`, `quality/approval.ts`, `cost/ledger.ts`, `cost/providers.ts`, recipe graphs, Blender, and the uncommitted actor page, cards, `gpu-lock.ts`, cinema runner, and enrichment scripts.

QA-001 and QA-002 stay open. They are approval evidence, not a structure problem.

## 9. Worktree not in this HEAD

These files are modified or untracked and were not treated as the committed design: actor page and directory route, `actor-card.tsx`, `shot-locks.tsx`, card types, `gpu-lock.ts` and its file tests, `cinema_runner_pro.py`, `gpu_lock.py`, `enrich-actors.ts`, `brief-shortlist.ts`, `refresh-suitability.ts`, `vision-library.ts`, `casting-profile.ts`, `detail-crops.ts`, `profile-facts.ts`, `prop-notes.ts`, `tsconfig.json`. Do not fold them into the suggestion checkpoint.
