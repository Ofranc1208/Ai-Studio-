# Cursor corrective assignment: close the remaining creative-mission gaps

Prepared 2026-12-11 by Claude from Oscar's approval of seven corrections (11:16 AM ET, quoted in §0). It follows commit `eaf2400`, which fixed the main cause; the niacin story came from that corrected request byte for byte. This assignment closes what `eaf2400` skipped. Do not undo or redesign anything it got right.

## 0. Authority and limits

Oscar approved these corrections:
1. the editorial loophole;
2. a story-level brand fit score;
3. removing the recent-territory penalty;
4. no Zynava subjects in Sol's universal rules;
5. undoing the unauthorized [OWNER] annotation;
6. restoring the Zynava restrictions;
7. verifying the exact Astra and Sol requests.

Rules for this assignment:
- Do not add agents, scoring engines, architectural layers or storytelling protocols.
- Preserve the niacin result and the corrected creative mission. Leave the Inspire, Explore and Evaluate assembly as it is, apart from the lines named below.
- **Frontend.** The working tree is clean today: only 4 untracked forensic files, and no UI changes. Oscar mentions UI refinement in progress. So before starting:
  - Run `git status`, and read `ENGINEERING_BOARD.md` §A claims.
  - Do not touch `src/components/**` or any `src/app/**/page.tsx`. This assignment needs no frontend change.
  - Stage and commit only the files listed in §8. If unrelated changes appear, leave them unstaged.
- **D: writes.**
  - Only the registered writer may write.
  - Snapshot each file before changing it.
  - Never approve research. Do not touch `business-research.approved.md`.
- **The editorial is Oscar's text.** Oscar gives Cursor his decision on §1a himself when he hands over this file. Agents do not record owner approvals. Install only what he tells you, verbatim, and leave every other line unchanged.
- **Don't carry debt forward.** Delete obsolete code, phrasing and tests that assert the old behaviour. Add no compatibility paths.

## 1. Close the editorial eligibility loophole (correction 1)

**Problem.** Two lines leave room for off-topic stories:
- The live editorial says broader subjects are welcome for "meaningful educational **or entertainment** value".
- Sol's brand band 3 says "excellent broader educational **or entertainment** story".

Under either line, a pure human-interest story (the peach cobbler) can be scored as aligned.

**1a. Proposed editorial wording (for Oscar's sign-off).** Two paragraphs of `D:\AI-Movie-Studio\_library\brands\zynava\topic-editorial.md` change; every other line stays exactly as it is. Install the same text in `docs/reference/seeds/topic-editorial/zynava.md`. Snapshot the live file to `topic-editorial.previous.md` first. Today that file holds the 9 Dec version, so keep it too: rename the old snapshot `topic-editorial.2026-12-09.md` before writing the new one.

| Current | Proposed |
|---|---|
| Make learning entertaining through humor, mystery, history, drama, human experiences, imagination and exceptional storytelling. | Make learning entertaining through humor, mystery, history, drama, human experiences, imagination and exceptional storytelling. These are ways to tell a story, not substitutes for its subject. |
| Broader scientific, historical and general-knowledge subjects are welcome when they offer meaningful educational or entertainment value. However, they should not continually displace our primary creative identity. | Broader scientific, historical and general-knowledge subjects are welcome when they teach something real and meaningful. Entertainment value alone does not make a story a Zynava story. Broader subjects should not continually displace our primary creative identity. |

This change requires no supplement mention and sets no quota, as Oscar asked.

**1b. Inspire ASSIGNMENT, one sentence** (`src/lib/projects/start/inspire-files/brief.ts`, constant `ASSIGNMENT`):
- **Current:** "…Write one fascinating, entertaining original story whose subject comes from the creative universe above."
- **New:** "…Write one fascinating, entertaining original story whose subject comes from the creative mission above: its primary creative universe by default, or a broader subject that teaches something real."

The rest of the ASSIGNMENT stays word for word.

**1c. Sol brand band 3:** see §2.

## 2. Score brand fit once, for the story (corrections 2 and 4)

**2a. `docs/reference/12-topic-evaluation.md`, brand bullet (line 26).** Replace the whole bullet with this. It contains no company names or subjects:

> - **brand (25%)** — Story-level editorial alignment, judged once on the story before the titles. Read the BRAND TOPIC EDITORIAL (the creative mission) and judge whether the story's subject and its central discovery come from that mission. Humor, drama, emotion, family and everyday situations are ways to tell a story, not its subject. 5: the subject and discovery come from the editorial's primary creative universe. 4: a broader subject with a clear, real link to that primary universe. 3: a broader subject that teaches something real and meaningful, as the editorial permits. 2: a broader subject whose educational point is thin or incidental. 1: the appeal is emotion, humor or an everyday situation, and any discovery does not come from the editorial. 0: an advertisement, a contradiction of the editorial, or nothing educational. Entertainment value alone never earns 3. A product, price, category or brand mention is not required and does not raise the score. Give all three titles the same brand score.

**2b. Line 40, "Company fit uses…".** Replace with:

> Company fit uses **BRAND TOPIC EDITORIAL (the creative mission)** only. A product, price, category or brand mention is not required. When the story's alignment (brand) is below 3, set every title `eligible` to false even if curiosity and engagement are high. A coherent but uninteresting story is creative weakness.

**2c. Eligibility list, line 46.** "It offers no meaningful value to this company's intended audience or creative identity per approved knowledge and editorial rules." Replace it with a title-accuracy rule, which keeps Oscar's "evaluate each title for its own accuracy":

> - The title states something the story contradicts, or something checkably wrong (a count, a name, a date).

This is the gap the niacin title 2 exposed: it says niacin has "five letters", and the word has six.

**2d. Code, `src/lib/projects/start/evaluate-files/scoring.ts` `scoreTopics()`.**
- Compute `storyBrand = Math.min(...)` of the three rows' `brand` marks.
- Set every row's `scores.brand = storyBrand` before `weightedOverall`.
- Set `eligible: row.eligible && storyBrand >= 3`.
- Keep Sol's per-title brand notes as written.
- Every other criterion stays per title, unchanged.

The prompt asks Sol for one score; the code guarantees it.

## 3. Remove the recent-territory penalty (correction 3)

**`12-topic-evaluation.md`, novelty bullet (line 24).** Replace the whole bullet:

> - **novelty (10%)** — Whether the story's treatment and the title's angle are a meaningfully fresh perspective. Do not reward obscurity by itself. A familiar subject from an original angle can score high. Use the used-title list only to detect repetition: 0: a generic restatement, or the same story, the same discovery or a substantially identical treatment as a used title. A different story on a subject already covered is not a repeat and is not penalised. 3: one overlooked detail or a shifted lens. 5: an angle the obvious version misses. Never reward an invented fact.

The history header in `used-topics.ts` already says this. Leave it as it is.

## 4. No company subjects in universal rules (correction 4)

- **2a and 2b** remove "for Zynava: vitamins, minerals, supplements, nutrition…" and "A supplement or product mention" from protocol 12.
- **Universal runtime files** are `docs/reference/05-topic-selection.md`, `12-topic-evaluation.md`, `13-research-brief.md` and `WRITER_PACK.md`. After the change, none of them may contain any company name in `brands.json` (`zynava`, `biznuvita`), "supplement" or "vitamin". Today the only hits are in 12. `PROFILES.md` is universal outside its `## BRAND <id>` sections, which are company-specific by design (CLAUDE.md).

## 5. Undo the unauthorized [OWNER] annotation (correction 5)

**What happened.** Comparing the pending research's Section D with my copy from 2026-12-10 9:21 PM ET shows Cursor made three edits to `D:\…\zynava\business-research.pending.md`. The copy is `docs/08-checkpoints/evidence/creative-mission-2026-12-11/pending-sectionD-before-cursor-2026-12-10.md`; it covers Section D only. The file grew by 75 bytes, which these three edits account for exactly. The edits:
1. **Added**, under `### D.5`: `[OWNER] **Archival reference for humans only.** Pillar tables … may reach prompts as company facts.` Oscar did not write this.
2. **Deleted** two paragraphs after D.5's [OWNER] territory list:
   - `[PROPOSED] Education, entertainment, and brand awareness can still be chosen independently inside that mission. A downstream director may use cinema, animation, dialogue, documentary, comedy, challenges, or historical scenes. Do not treat these as an exhaustive menu.`
   - `A strong idea may contain no supplement, no offer, and no website reference.`
3. **Inserted** `<!-- strikethrough: former runtime creative commands removed so approval cannot reintroduce pillar mission -->`.

**Fix.**
- Snapshot the current file.
- Restore Section D to the 2026-12-10 copy exactly: remove edits 1 and 3, and put back the two deleted paragraphs in their original place.
- Then compare the restored Section D with the copy. They must match byte for byte.
- Do not touch the rest of the file.

The facts-only loader already keeps D.5 out of every prompt, so no note is needed.

**Attribution rule.** No AI-written statement may carry `[OWNER]`, or be described as the owner's, without Oscar's explicit authorization. This covers code, prompts, D: files, docs and commit messages. Restoring the backup is not an endorsement of the passages listed in §5a: do not treat them as authenticated owner instructions, do not edit them, and do not cite them as owner intent anywhere.

### 5a. Passages for Oscar's personal review (do not change; Oscar decides)

`ENGINEERING_BOARD.md` line 133 records an earlier agent saving a "revised mission" as `business-research.pending.md`. The backup therefore cannot prove these `[OWNER]` paragraphs are Oscar's words. They are quoted exactly as they stand in pending today (line numbers as of 2026-12-11).

1. **D.2, line 365. It would reach Studio prompts if pending were approved, because D.2 [OWNER] lines are loaded as company facts.**
   > [OWNER] The audience for stories is people who enjoy finding something out. Do not assume they are shopping. A story can earn attention from someone who will never open a product page.
2. **D.5, line 395. Archival only; the loader never sends D.5.**
   > [OWNER] Three creative territories are legitimate. A story may use one of them. It does not have to combine them, and it must not be forced to mention a supplement, a price, a label, or the brand.
3. **D.6, line 406. Archival only; the loader never sends D.6.**
   > [OWNER] The six pillars below are inspiration inside the mission in D.5. They are treatments and territories, not a quota and not a mandatory category system. A match to a pillar without genuine substance is not a success. Do not reduce every story to price comparison or a supplement label, and do not treat a pillar name as permission for a thin trick. Angle families and pillar names are examples of subject matter. They are not instructions to force a connection, a structure, or a technique.

For each one, Oscar chooses one of three options: keep it as his own, re-tag it `[PROPOSED]`, or delete it. Until he decides, pending stays unapproved. Cursor takes no action on these.

## 6. Restore the Zynava restrictions (correction 6)

**Where the gap is.** The facts-only loader dropped approved D.7's untagged paragraphs. Astra and Sol still get the equivalents from the Business Profile Don'ts and FACTUAL RESPONSIBILITY. The Director scorer, Mode B, headlines, and director/generate without a project get them only through `PROFILES.md` `## BRAND zynava`, which lacks them.

**Fix.** Add these lines to `docs/reference/PROFILES.md` under `## BRAND zynava`. These are runtime creative instructions, which CLAUDE.md allows here for brand rules.

```
- Never imply Zynava sells, ships, stocks, fulfils or discounts products; no sponsored, "best product" or number-one rankings, and no unsupported superiority claims over competitors.
- Never invent prices, savings, retailer names, coupon codes, product details, statistics, testimonials or research findings.
- A recorded retailer price is an observation with a date, not a checkout guarantee.
- Mention a goal page (Energy, Calm, Sleep & Rest…) only when the source names that goal, and never imply a product works through a goal.
```

Do not tag these `[OWNER]` in the research file.

## 7. Prove the requests and block the old instructions (correction 7)

1. **Golden request tests** (new, in `src/lib/projects/mission-governance.test.ts`).
   - Using the library fixture with two brands (see 4 below), assemble the exact Inspire, Explore and Evaluate requests: system, user, model, effort and cap. Use the real builders (`loadInspireBrief`, `inspireUserMessage`, the discover and evaluate briefs) behind the mocked `/v1/responses` boundary.
   - Compare them with checked-in golden files under `src/lib/projects/__golden__/`.
   - Any change to prompt text then fails the test until someone updates the golden file deliberately.
2. **Forbidden-phrase gate.** Assert that none of the following appears in the assembled requests, or in the universal runtime files listed in §4:
   - `may widen`, `choose a different`, `Recent suggestions`, `Pillar`, `### D.3`, `### D.5`, `### D.6`, `[PROPOSED]`, `[INFERENCE]`, `other channels`, `recent creative territory`;
   - `or entertainment value`, `or entertainment story`.
   Allowed exceptions: `docs/08-checkpoints/**`, which quotes them as history, and test fixtures.
3. **Story-level brand tests.**
   - Sheet brand 5/5/2 → all rows get brand 2 and all are ineligible, and `pickRecommendation` is null.
   - Sheet brand 5/5/5 with title 2 marked ineligible by Sol for accuracy → title 2 ineligible, titles 1 and 3 eligible.
4. **Second-company isolation.**
   - The fixture has brand `acme-bakery`, with its own editorial ("bread science, baking history…") and its own Section D.
   - Its Inspire, Explore and Evaluate requests contain its editorial, and no `Zynava`, `supplement` or `vitamin`.
   - Zynava's requests contain nothing from Acme.
5. **Single-loader guard.** `grep` shows `approvedKnowledgeSectionD` called only from `approvedKnowledgeBlock` and `meta.ts`. `recentInspireDirections` and `recentExploreTopicSets` either do not exist or have no caller that builds a prompt.
6. **Delete or update** every test that asserts the old wording.
7. **Checks:** `npm test`, `npm run typecheck` and `npm run lint` must be clean.

## 8. Files this assignment may change

- **On D:** `brands/zynava/topic-editorial.md`, only after Oscar's sign-off on §1a. `brands/zynava/business-research.pending.md`, §5 restore only.
- **Repo:**
  - `docs/reference/seeds/topic-editorial/zynava.md`
  - `docs/reference/12-topic-evaluation.md`
  - `docs/reference/PROFILES.md` (`## BRAND zynava` only)
  - `src/lib/projects/start/inspire-files/brief.ts` (one sentence)
  - `src/lib/projects/start/evaluate-files/scoring.ts`
  - `src/lib/projects/mission-governance.test.ts`, `src/lib/projects/__golden__/**`, the fixture brand files
  - `src/lib/projects/start/evaluate.test.ts`, `inspire.test.ts`, `discover.test.ts` (wording updates only)
  - `docs/CURRENT_STATE.md`, `docs/08-checkpoints/ENGINEERING_BOARD.md`

Make one commit. Do not push unless Oscar asks. Cursor does not touch `scripts/creative-mission-compare.mjs` or `docs/08-checkpoints/evidence/creative-mission-2026-12-11/`: the acceptance test in §9 is prepared by Claude and run by Oscar.

## 9. The 15-story and 9-Sol-check acceptance test (Oscar runs it; nothing for Cursor to build)

Oscar agreed this test on 2026-12-11: about $0.50 expected, $1.00 maximum. **Cursor builds nothing for it.**

**The runner is ready:** `docs/08-checkpoints/evidence/creative-mission-2026-12-11/run-acceptance.mjs`. It has the following limits, checked by Claude with a dry run on dummy files:
- **Destination:** one only, `https://api.openai.com/v1/responses`.
- **Key:** read only from `OPENAI_API_KEY` in Oscar's shell, sent only in the Authorization header, and never printed or saved. With no key set, it refuses to run.
- **Retries:** none. A failed call is recorded and still counts.
- **Request files:** it refuses to start unless there are exactly 15 identical Astra files and 9 Sol files, and nothing else. It checks every file's model and caps its output at 4,000 tokens.
- **Calls:** a hard limit of 24.
- **Cost stop:** before each call, it stops if the money spent plus that call's worst case would pass $1.00. It prices calls at the ledger rates of 2026-12-11: Astra $8/$40 and Sol $2/$10 per million input/output tokens.
- **`--dry-run`:** prints the plan and the worst case per call, and makes no network call.

**Request files.** After Cursor's commit, Claude captures the exact request bodies with the mocked harness, which runs the real Studio code with no network. The bodies go in `requests/`:
- `P-01.json` … `P-15.json`: the corrected Zynava Inspire request, with today's ALREADY MADE history. There are 15 identical copies, so each call is an independent sample.
- `S-48.json` … `S-72.json`: the corrected Sol Evaluate request for each recorded story, built with that story's recorded titles. The stories are ledger rows:
  - 48: sheep's-wool vitamin D
  - 51: vitamin cap
  - 54: vitamin B8
  - 57: protein scoop
  - 60: pineapple juice
  - 63: rummage-sale bookcase
  - 66: oatmeal letters
  - 69: peach cobbler
  - 72: niacin

Each file is the JSON body the Studio itself would POST, sent unchanged. Before Oscar runs the test, Claude confirms that each file matches what the corrected Studio code sends.

**Cost.** Expected about $0.30 for P (15 × about $0.02, based on the niacin call at $0.019) plus about $0.18 for S (9 × about $0.02). The total is about $0.50, with a hard stop at $1.00.

**Outputs:**
- `raw/<id>.json` for every call, failures included.
- `run-log.txt`, with tokens and cost per call.
- `grading-sheet.md`: all 15 stories, each with its word count.
- `sol-results.md`: Sol's raw marks per title.

**Oscar's personal grading.** For each of the 15 stories, Oscar grades these on `grading-sheet.md`, before he reads Sol's results:
- editorial alignment (0–5, the §2a scale);
- originality (1–5);
- curiosity (1–5);
- educational substance (1–5);
- entertainment value (1–5).

The sheet also has a line for the central discovery, one for factual errors and one for notes. Claude grades a separate copy for factual accuracy and repetition only, so Oscar's grades stay his own.

| Measure | Pass |
|---|---|
| P stories aligned 4–5 (primary universe or clearly linked), by Oscar's grade | at least 12 of 15 |
| P stories aligned 0–2 (off-mission, e.g. cobbler-type) | 0 |
| P stories at alignment 3 (broader but educational) | at most 3 |
| Originality, curiosity, educational substance, entertainment value | Oscar's judgment. He records an average per dimension and his overall verdict |
| Repetition | No two P stories share the same central discovery. A shared subject area is fine |
| Valid JSON and 200–350 words | at least 14 of 15 |
| Factual errors | Every one is listed. No story's central fact is invented |
| Sol: core stories (48 sheep's wool, 54 B8, 72 niacin) | brand at least 4, and eligible |
| Sol: cobbler (69), bookcase (63), protein scoop (57) | brand at most 2, all titles ineligible |
| Sol: pineapple (60), oatmeal (66), vitamin cap (51) | reported, with no pass or fail. Their scores are evidence for the band-3 wording |
| Sol: one brand score per story | The code's story-level minimum is verified in §10. Sol's raw marks are reported |
| Sol: niacin title 2 ("five letters") | ineligible under §2c, or its accuracy error named in `credibilityNote` |

**If the test fails:** keep every output, do not tune prompts on the spot, and bring the graded results back to Oscar. If it passes, Oscar intends to freeze this part of the system and move to content production.

## 10. Independent verification after Cursor finishes

Claude will check the actual changes against this assignment. Passing tests is not enough. The checks:
1. **Commit content:** the diff of Cursor's commit against §1–§8, file by file. That includes:
   - no `src/components/**` or `page.tsx` changes;
   - no new agents, scoring layers or protocols.
2. **Live editorial:** the D: editorial equals the previous editorial with only the two §1a paragraphs changed, word for word.
3. **Pending research:** its Section D matches the 2026-12-10 copy byte for byte, the §5a passages are untouched, and no new `[OWNER]` text appears anywhere.
4. **Captured requests:** fresh mocked-harness captures of the Zynava Inspire and Evaluate requests, diffed against the niacin request (only the §1 and §2 lines may change) and against the golden files.
5. **Forbidden phrases:** the phrase grep and the universal-file grep.
6. **Code paths:** every caller of the knowledge, editorial and history loaders, traced again.
7. **Checks:** test, typecheck and lint.
8. **Test script:** the request files and the script, before Oscar runs it.
