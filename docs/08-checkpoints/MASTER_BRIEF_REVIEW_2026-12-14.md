# Master Content Brief review — 2026-12-14

Reviewer: Claude (read-only review). No code was changed, nothing was committed, and the D: library was only read. No model, GPU, or paid calls were made. Snapshot: `master` at `b906bb8` plus the uncommitted working tree (118 changed or untracked paths) as of 18:55 UTC.

## Executive summary

The brief module itself is in good shape. It is split into eight small files (77 to 304 lines each), with clear headers. It writes files atomically, refuses to save onto a changed topic decision, checks URLs against private networks, treats page text as untrusted, string-matches quotations, and never lets the studio approve. The 71 tests in the eight brief and Creative Studio test files pass. The live Godnose brief is careful and honest about evidence.

The problems are at the edges: what goes into the brief, and above all what comes out of it.

1. **The brief barely reaches production.** Only three fields (`centralMessage`, `discoveries`, `limits`) flow downstream, through `productionIntent`. The nine platform workspaces are 15-line placeholders. The writer never sees the brief's claims. Most of what the brief produces (audience reasoning, opportunities, comparisons, before/after, engagement, questions, sources) is shown to the owner and then dropped.
2. **Claim ids collide, and the render gate can pass the wrong sentence.** Brief claims are `C1…Cn`. Director and intelligence claims are also `C1…`. In some sequences a shot can cite `C1` with the writer's text while the gate checks the owner-allowed brief `C1` with different text. **This is the most serious correctness risk.**
3. **The claims are not sentences a video can say.** The live claims read like "Cambridge's secondary retelling says…". **Allow in our videos** is offered on sentences that no script would use.
4. **Production can use a brief the owner has not approved.** `productionIntent` reads `master-brief.v1.json` whatever its status. The intelligence path (mode B) passes `briefMessage` with no status label, and it drops `limits` entirely.
5. **Research spending counts against the $1 video budget.** The Godnose project has already recorded $0.29 across 22 settled calls before production started.
6. **The brief has no editorial mission.** That was a deliberate choice (eaf2400). The result is that its creative fields (audience, opportunities, engagement, before/after) are not anchored to the Zynava rule that a story must teach something real. You need to decide whether the brief is facts-only (then remove the creative fields) or creative (then give it the approved editorial as a labeled input).

The fix list at the end is ordered and ready for Cursor.

## 1. How the Master Brief works today (verified against source)

| Step | Where | What happens |
|---|---|---|
| Trigger | `start-project.tsx:534` → `POST /api/projects/[id]/research` (`route.ts:18`) | The UI sends `credibilityNote` (Sol's note for the picked title, only when the evaluation is fresh) and an optional `revisionNote`. The route always forces `external: true`. The `external` field the UI sends is ignored. |
| Snapshot | `research-files/context.ts:55` | It reads the title, story (`storyState`), owner direction plus revision note, Sol's concern (UI value, else a scan of `stories/` for this project, clipped to 600 characters), brand name, and owner-confirmed D.7 safeguards. It also reads protocol 13, split at `## Search questions`. |
| Search questions | `research.ts:81-93`, `brief.ts:393`, `retrieval.ts:60` | One `briefSynth` call (gpt-6.2-sol, low effort, 500 tokens) returns `{"questions":[2]}`. Each question is clipped to 240 characters and must be distinct, not the title, and not a paste of the story. |
| Retrieval | `retrieval.ts:146`, `providers.ts:170` | Two Tavily basic searches (`max_results: 3` each), at most 4 public URLs (SSRF-checked), one extract call. A missing page becomes `coverage: "snippet"`. Excerpts are capped at 8,000 characters. |
| Synthesis | `synthesize.ts:109`, `brief.ts:352` | One `briefSynth` call (8,000 output tokens). The protocol 13 body is the system message, and its hash is `protocolSha256`. The user message contains the story, title, concerns, safeguards, and sources marked untrusted. The reply goes through `JSON.parse`, `coerceCreativeReply`, and `CreativeSchema`. `applyEvidence` downgrades unmatched quotes to `unsupported`, and a `from_source` discovery with no valid source to `inference`. |
| Save | `persist.ts:247-263` | Saved to `master-brief.v1.json`, or `master-brief.draft.json` when the current brief is approved. A failure never replaces a pending, approved, or rejected brief. `stageClaims` copies claims onto `project.brief.claims` as `proposed` unless the brief is locked. |
| Owner review | `persist.ts:302`, `claims.ts:17` | Approve sets `briefLocked` and copies audience, takeaway (= centralMessage), disclaimer, and claims onto the project. **Allow in our videos** sets `verified: true, provenance: "owner"` on one project claim. |
| Consumption | `production-intent.ts:37`, `write-story.ts:23`, `orchestrator.ts:106` | The writer (mode A) gets `intentBlock`: title, story, direction, centralMessage, discoveries, limits, and the editorial mission. Intelligence (mode B) gets `briefMessage` and `discoveries` (not `limits`), plus `project.brief.claims` as `facts`. Platforms (`platforms/shared/types.ts`) receive the brief read-only but render nothing yet. Keyframes and video recipes do not read the brief. |

**Brief run on disk (read-only):** `D:\AI-Movie-Studio\_library\projects\how-did-a-chemist-s-proposed-name-godnos\master-brief.v1.json` was rewritten at 18:52 UTC today, during this review, by a run neither the coordinator nor this thread started. It is `pending_review`, with 4 extracted pages (Cambridge, EBSCO, NYRB, humansofhistory), 3 discoveries, 7 claims (all quote-matched: 5 `direct`, 2 `conflict`), and 3 limits. `briefLocked` is not set. All 7 project claims are `proposed`. CURRENT_STATE still describes the earlier 15:29 UTC brief ("two discoveries, eight claims"), so that line is out of date.

## 2. Findings

Severity: **High** means it can put a wrong or unapproved sentence into a video, or block production. **Medium** means quality, cost, or coherence. **Low** means hygiene.

### High

**H1. Claim id collision lets the render gate approve the wrong text.**
- Brief claims are renumbered `C1…Cn` (`synthesize.ts:150`). DIRECTOR_PROMPT's example and the parser use `CLAIM C1` (`DIRECTOR_PROMPT.md:74`, `parse.ts:103`).
- On a Director import with the brief locked, `apply.ts:131-134` keeps the owner claims and drops any pasted claim whose id matches one. Shots still cite the pasted id.
- `claimChecks` (`script-review.ts:22-40`) looks up only by id. A shot that says the writer's "C1" passes because the owner allowed the brief's "C1", which is a different sentence.
- On an import with the brief unlocked, `apply.ts:135` replaces all claims with the pasted ones and discards claims the owner already allowed.
- Fix:
  - Give brief claims their own prefix (for example `B1…`).
  - Hand the owner-allowed claims to both writers, with ids, and tell them to cite those ids.
  - On import, always keep owner claims, and fail the import when a pasted id matches an owner claim with different text.
  - Add a test where the brief's C1 and the Director's C1 have different text.

**H2. The writer never sees the brief's claims.** `storyFacts` (`write-story.ts:23-38`) sends `intentBlock` plus `writerContext`. Neither one includes `project.brief.claims` (I checked by grep: there are no claim references in `context.ts` or `production-intent.ts`). The writer is told only VERIFIED claims may be spoken (`DIRECTOR_PROMPT.md:25`), so it invents and self-labels its own. The brief's sourcing work does not reach the script in mode A. Mode B does pass `facts`.

**H3. Brief claims are statements about pages, not speakable facts.** Live examples:
- C1: "Cambridge's secondary retelling says the proposed names were…"
- C4: "Perutz's secondary retelling credits the editor…"

The owner is asked to **Allow in our videos** for these sentences (`document.ts:48`). This mixes two jobs: recording evidence and permitting a line in a video. Fix (protocol 13 plus contract):
- Split each claim into `statement`, the narrowed sentence a video may say, and `attribution`, the source and evidence kind (contemporary, later firsthand, secondary, inference).
- The quote check stays on the attribution.
- Owner permission applies to the statement.

**H4. Unapproved or rejected briefs flow into production.** `productionIntent` (`production-intent.ts:45-56`) reads `centralMessage`, discoveries, and limits from v1 whether it is `pending_review` or `rejected`. Mode A labels it "BRIEF (model-written; not notes from the owner)". Mode B (`orchestrator.ts:116-117`) sends `briefMessage` and `discoveries` with no status at all. A brief the owner rejected still steers the screenplay. Fix: return brief fields only when `status === "approved"`, or pass `briefApproved` into mode B and make the task instructions respect it.

**H5. Mode B drops the brief's factual limits.** `planContext` (`orchestrator.ts:111-124`) includes discoveries and briefMessage but not `intent.limits`. Mode A includes them (`production-intent.ts:72`). The Godnose limits are exactly the guardrails a writer needs, such as "Do not present reconstructed dialogue … as documented fact". Fix: add `limits` to `PlanContext.brief` (`tasks.ts:21`) and to the concept and story task instructions.

**H6. Research spending uses up the video's $1 AI budget.**
- `guardedCall` exempts `briefSynth`, `research-search`, and `research-extract` from being stopped (`ledger.ts:164`). Their spending still lands in the same project ledger.
- `ledgerTotals` does not exclude it, and every other task is stopped once spent plus reserved spending reaches $1 (`ledger.ts:167-171`).
- Godnose: 22 settled calls, $0.2944, before any writing.
- A few more regenerations could block the writer and the intelligence pipeline for that video.
- Fix: count research separately. Either `ledgerTotals` excludes the research tasks when it checks the video cap, or research goes to its own scope. Show research spending on its own line.

### Medium

**M1. The brief has no editorial mission, but most of its fields are creative.** Protocol 13 is intentionally company-neutral, and `mission-governance.test.ts:201` locks that in. The brief receives the brand name and D.7 safeguards only (`context.ts:9`). Even so, 8 of its 13 content fields are creative: audience, whyTheyCare, opportunities, comparisons, before, after, engagement, questions. They are written without the Zynava rules: nutrition science and supplement history, teach something real, no forced commercial mention. The writer later gets both the brief and `EDITORIAL MISSION`, so the two can pull in different directions. **Decision for Oscar:**
- (a) Keep protocol 13 neutral, but pass the owner-approved topic editorial as a labeled user-message input, the same way safeguards are passed. This keeps the company-isolation tests valid. Add a `learningObjective` field ("what the viewer will understand afterwards").
- (b) Make the brief truly facts-only by dropping the creative fields, and let platforms own the creative work.

I recommend (a), because the brief is meant to be the source of truth for nine platforms.

**M2. Most downstream fields are unused.** `whyTheyCare`, `questions`, `opportunities`, `comparisons`, `before`, `after`, `engagement`, and `sources` have no production consumer. `audience` only arrives through the copy into `project.brief.audience` on approval. Until the platforms are built, either pass these fields to the writer or stop generating them. They cost output tokens on every run.

**M3. Source selection favors question 1.** Each search returns 3 results (`providers.ts:170`), and `pagesFor` takes the first 4 in order (`retrieval.ts:158`). That gives 3 pages for question 1 and 1 for question 2. The protocol says question 1 covers the factual concern, and question 2 follows the lead it named. Fix: interleave the results, aiming for 2 + 2, with a test.

**M4. Strict JSON parsing with no structured output.** The question and synthesis replies go straight to `JSON.parse` (`retrieval.ts:63`, `synthesize.ts:134`). A reply wrapped in a code fence is unusable after the 8k-token synthesis has already been paid for. `openAiStructured` already exists (it is used by the orchestrator). Use a JSON schema for both `briefSynth` calls, or at least strip code fences. `extractJson` in `business-onboarding/overview.ts:73` is a second local helper for the same problem. Make one shared helper.

**M5. Dead or leftover logic in the brief path.**
- The budget "hold" (`budget.ts:28-44`) never gates anything. `researchHoldUsd` is read only by tests, and `_spentUsd` is unused. `settleSlice` re-reads the whole ledger twice per step only to drop an in-memory number. Remove the hold, keep the ledger rows, and keep a cost estimate only for display.
- The model-only path (`research.ts:41,66`, the "NO EXTERNAL PAGES" branch at `brief.ts:379`) is reachable only from tests. Protocol 13's "If no pages were retrieved…" paragraph (line 33) is sent on every live call, even though production never synthesizes without sources. Either move it out or say it applies only when the source list is empty.
- `external: true` in the UI request body is ignored by the route.

**M6. Three hand-maintained shapes for the brief.** They are `BriefSchema` (`contract.ts:142`), `BriefView` (`research-brief.tsx:10`), and `BriefDocumentSource` (`document.ts:21`). There is also an untyped parse in `production-intent.ts:45`. Fix: export a client-safe `z.infer` type from `contract.ts`, and add one `readApprovedBrief(projectId)` accessor that all server consumers use.

**M7. No history for non-approved briefs.** A successful run overwrites a pending or rejected v1. Only approved → `previous` is kept (`persist.ts:314`). The hand-made `master-brief.comparison.json` shows this is needed. Fix: write each completed run to `briefs/<timestamp>.json` and keep v1 as a pointer or copy.

**M8. Owner claim decisions drift across regenerations.**
- An allowed claim (`provenance: "owner"`) survives every later run, even when the new sources no longer support it (`persist.ts:293`).
- A rejected claim is reset to `proposed` (`claims.ts:32`), so the same sentence comes back as new.

Fix: store the decision with the claim text hash, and re-check allowed claims against the new brief's sources.

### Low

- L1. `storyApproved` is computed two ways. `blank()` uses the origin only (`persist.ts:212`). `storyState` also requires non-empty text (`production-intent.ts:32`). The saved brief records `blank()`'s value.
- L2. `selectedDiffersFromRecommendation` compares Sol's pick with `project.brief.topic` (`synthesize.ts:147`). `setProjectHeadline` can change that field and cause a false "differs".
- L3. `reviewBrief` lets the owner reject an already-approved brief with no draft pending (`persist.ts:309-312`). The file becomes `rejected` while the project stays `briefLocked` and keeps that brief's takeaway. Either refuse it, or unlock and clear.
- L4. `credibilityNoteForProject` reads every story folder on every run (`stories/store.ts:111`). This is fine now, but slow once the library grows. Store the project-to-story link on the project instead.
- L5. Zod imports are mixed: 6 files use `zod/v4` and 75 use `zod`. Pick one.
- L6. Docs drift. CURRENT_STATE line 3 says "Updated: 2026-12-11" above content dated 12-14. Line 13 is one ~1,900-character paragraph, and its Godnose counts are now out of date. The board says "nine claims" for another run.

## 3. Relationship to Actor Studio v2 (`claude/project-thread-4fpkmo`)

The branch is 9 commits ahead of `b906bb8` and unmerged, with 88 files changed. Ignoring line endings, its only overlap with the brief path is one line in `orchestrator.ts:126` (cast fields `identity`, `apparentAge`, `limitations`) and the deletion of `scripts/brief-shortlist.ts`, a word-match casting script that is unrelated to the Master Brief. Without `--ignore-cr-at-eol`, the branch rewrites all of `orchestrator.ts`, so expect a whole-file conflict unless line endings are normalized first. The brief does not feed casting today. Casting is word-matched against the project text.

## 4. Large and monolithic files

The brief module is not a problem. These are the files worth splitting, by size:

| File | Lines / KB | What to split |
|---|---|---|
| `src/components/start-project.tsx` | 792 / 31.7 | 33 `useState`, about 12 fetch flows (story library, inspire, explore, evaluate, confirm, research, brand). Move them into hooks: `useStoryLibrary`, `useTopicDiscovery`, `useEvaluation`, `useConfirmTopic`, `useMasterBrief`. Keep this file as the stage shell. This is the highest-value split, because the brief work happens here. |
| `src/lib/director/parse.ts` | 570 / 32.3 | Split the block grammar from the field tables and the per-block parsers (project, claim, line, shot, scene, edit). |
| `src/lib/intelligence/tasks.ts` | 296 / 25.7 | The task instructions are single strings of 1,000 characters or more inside the code. Move the prompts to `docs/reference` or `intelligence/prompts/` and keep the schemas in code, so prompt edits stop being code edits. |
| `src/lib/intelligence/orchestrator.ts` | 350 / 21.4 | Separate `planContext` (inputs) from run, budget, and apply. The H4 and H5 fixes land in the inputs part. |
| `src/lib/projects/schema.ts` | 334 / 20.6 | Split by domain: brief and claims, script, shots, continuity. |
| `src/lib/projects/generate.ts`, `draft.ts` | 301 / 23.1, 275 / 18.2 | Long lines (9 and 5 over 300 characters). Split by step. |
| `src/lib/wardrobe/collection.ts` | 22.7 KB | 30 lines over 300 characters. Reformat first, then split data from logic. |
| `src/lib/library/continue.ts` | 295 / 22.4 | The guide says keep it as the single public entry. Any split goes behind it. |
| `app/projects/[id]/advanced/page.tsx`, `shots/[shotId]/page.tsx` | about 17 KB each | Move the panels into components. |
| `src/lib/projects/research.test.ts` | 692 / 35.3 | Split to mirror `research-files/` (retrieval, evidence, persist, coordinator). |
| Docs: `DEVELOPER_GUIDE.md` 62 KB, `CURRENT_STATE.md` 32 KB, 70-80 KB audits | | Agents read these first. Move dated run narratives into checkpoint files, and keep CURRENT_STATE to state plus next action. |

## 5. Prioritized fix list (for Cursor, after your approval)

1. **Claim integrity (H1, H2).**
   - Prefix brief claims `B#`.
   - Include the owner-allowed claims, with ids, in `storyFacts` and in `planContext.facts`, and tell both writers to cite them.
   - In `planFromDirector`, always keep owner claims and refuse an import whose id matches an owner claim with different text.
   - Tests: collision in the locked case, discard in the unlocked case, and the gate when the text differs.
2. **Approved-only brief downstream (H4, H5).**
   - Add `readApprovedBrief()`.
   - `productionIntent` fills brief fields only when the brief is approved.
   - Add `limits` (and later the claims statements) to mode B.
   - Tests in `continuity.test.ts` and `orchestrator.test.ts`.
3. **Separate research budget (H6).** Exclude research tasks from the $1 video-cap total, and show research spending on its own line. Test: a project with $0.95 of research can still run the writer.
4. **Claim shape (H3).** Protocol 13 and `CreativeSchema` get `statement` plus `attribution` and `evidenceKind`. The quote check stays on the attribution. The UI shows the statement next to **Allow**. Bump `protocolSha256` and note the change in the 13 reference file.
5. **Your decision on M1.** Choose editorial-as-input plus `learningObjective`, or a facts-only brief. Until you decide, nothing changes.
6. **Retrieval balance and JSON robustness (M3, M4).** Interleave 2 + 2. Use structured output for both `briefSynth` calls, and one shared JSON helper.
7. **Cleanup (M5, M6, M7, M8, L1-L5).** Remove the hold and the model-only path, use one brief type, keep versioned brief history, record claim decisions by text hash, and fix L1-L3.
8. **Split `start-project.tsx`** into hooks (no behavior change; workflow-guards tests must stay green). Then tasks prompts out of code, then `parse.ts`.
9. **Docs.** Refresh CURRENT_STATE (date, Godnose counts) and move long run narratives into checkpoints.

Items 1-4 can go to Cursor as one assignment. They touch `persist.ts`, `synthesize.ts`, `production-intent.ts`, `orchestrator.ts`, `apply.ts`, `ledger.ts`, and protocol 13, and none of them overlaps the Actor Studio v2 branch except the one-line `orchestrator.ts` cast change.
