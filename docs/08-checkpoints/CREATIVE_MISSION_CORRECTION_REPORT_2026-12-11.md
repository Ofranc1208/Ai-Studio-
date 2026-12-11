# Creative mission correction: implementation report

**Date:** 2026-12-11.
**Implemented by:** Claude, at Oscar's request ("Can you go ahead and make the 7 corrections…", 7:36 AM ET). The assignment followed was `CURSOR_CORRECTIVE_ASSIGNMENT_2026-12-11.md`.
**Starting point:** commit `eaf2400`.
**Status:** all seven corrections are implemented and verified locally with mocked providers. The paid acceptance test has not been run yet; Oscar runs it.

## What changed

| # | Correction | Change | Where |
|---|---|---|---|
| 1 | Editorial loophole | The two editorial sentences Oscar approved were installed word for word, and the rest of the editorial is untouched. Inspire's assignment sentence now reads: "…whose subject comes from the creative mission above: its core subjects by default, or a broader subject that teaches something real." Sol's brand bands are rewritten, and "Entertainment value alone never earns 3." | D: `topic-editorial.md`; `docs/reference/seeds/topic-editorial/zynava.md`; `inspire-files/brief.ts`; `12-topic-evaluation.md` |
| 2 | Story-level brand fit | Sol is told to judge brand once, on the story, and to give all three titles the same score. The code enforces it: every title gets the lowest brand mark Sol gave, and every title is ineligible when that mark is below 3. Each title is still judged on its own for everything else. A new rule makes a title ineligible when it is checkably wrong (a count, a name, a date). | `12-topic-evaluation.md`; `evaluate-files/scoring.ts` |
| 3 | Recent-territory penalty | Novelty now scores 0 only for the same story, discovery or treatment as a used title. "A different story on a subject already covered is not a repeat and is not penalised." | `12-topic-evaluation.md` |
| 4 | No company subjects in universal rules | Zynava's subject list and "supplement" were removed from protocol 12. Protocols 05, 12, 13 and WRITER_PACK now contain no company name, "supplement" or "vitamin", and a test enforces this. | `12-topic-evaluation.md`; `mission-governance.test.ts` |
| 5 | Unauthorized [OWNER] annotation | Pending research Section D was restored from the 2026-12-10 backup. It is now byte-for-byte identical to the backup. The AI-written [OWNER] note and the HTML comment are gone, and the two deleted paragraphs are back. The rest of the file is unchanged, and the file shrank by exactly 75 bytes. Nothing was approved. | D: `business-research.pending.md` |
| 6 | Zynava restrictions | Four lines were added under `## BRAND zynava`: never imply Zynava sells, ships, stocks, fulfils or discounts; no sponsored or best-product rankings and no unsupported superiority claims; never invent prices, savings, retailers, coupons, product details, statistics, testimonials or research; a recorded price is a dated observation; goal pages only when the source names the goal. | `docs/reference/PROFILES.md` |
| 7 | Exact requests, and no return path | There are six golden request files, covering the system and user messages for Inspire, Explore and Evaluate. A forbidden-phrase gate checks both companies' requests and the universal files. A second-company isolation test uses Biznuvita. A single-loader guard is in place. | `mission-governance.test.ts`; `src/lib/projects/__golden__/` |

**Deviation from the assignment wording.**
- The assignment proposed "its primary creative universe by default" for the Inspire sentence and "the editorial's primary creative universe" for Sol's band 5. Both are universal text that every company receives, and the isolation test showed that "primary creative universe" is Zynava's own phrase.
- So the universal wording became "core subjects", and Sol's band 5 now reads "core subjects (its primary creative universe, where it names one)".
- The meaning is the same, and no Zynava wording leaks to other companies.

**Not changed.**
- I did not touch the screen redesign that is in progress: `src/app/page.tsx`, `src/components/**`, and the board and developer-guide edits that come with it. None of it is in my commit.
- There are no new agents, scoring layers or protocols.
- No paid calls and no GPU.

## Evidence

**Snapshots before changing D:** `D:\AI-Movie-Studio\_library\_snapshots\creative-mission-2026-12-11\` holds the editorial, the previous editorial and pending research as they were at 7:40 AM ET. In the brand folder:
- the 9 Dec editorial is kept as `topic-editorial.2026-12-09.md`;
- this morning's editorial is now `topic-editorial.previous.md`.

**Live editorial diff:** exactly two lines changed, the two approved paragraphs.

**Astra request (fresh mocked capture with the real D: data, compared with the niacin request):**
- Exactly three lines differ: the two editorial paragraphs and the assignment sentence.
- The user message is identical to the one the niacin story got.
- 5,595 characters, compared with 5,400 for the niacin request and 16,658 for the cobbler request.

**Sol request:**
- The system message has the new brand rule, "Entertainment value alone never earns 3", "Give all three titles the same brand score", the new novelty rule and the title-accuracy rule.
- It mentions Zynava, supplements and vitamins 0 times. The company's editorial reaches Sol only through the user message, under BRAND TOPIC EDITORIAL.

**Forbidden phrases:** none of the 13 old-mission phrases appears in any of the 24 acceptance request files, in either company's assembled requests, or in the universal protocols. They include "may widen", "choose a different", Pillar, D.5/D.6, [PROPOSED], "recent creative territory" and "or entertainment value".

**Code paths:**
- `approvedKnowledgeSectionD` is called only by the facts-only loader.
- The old history and knowledge helpers no longer exist in `src`.
- All prompt builders go through the same editorial and knowledge loaders, and the tests enforce this:
  - Inspire, Explore and Evaluate;
  - research brief;
  - director context;
  - write-story.

**Checks:**
- `npm test`: 635 passed, 1 skipped, including 10 mission tests (6 new).
- Typecheck: clean.
- Lint: 0 errors and the same 2 warnings as before.

## Acceptance test: ready for Oscar

The request files were built by running the corrected Studio code against copies of the live D: brands, project briefs and creative trace, with the network mocked:
- `requests/P-01…P-15`: the exact Astra Inspire request.
- `requests/S-48…S-72`: the exact Sol request for each of the nine recorded stories, with their recorded titles.

The niacin Sol request includes the "five letters" title, so the new accuracy rule gets tested.

**Runner dry run:**
- 24 calls, all to `https://api.openai.com/v1/responses`.
- No retries.
- The key comes from the shell only.
- It stops before any call that could take spending past $1.00.

The worst case for all 24 calls adds up to $1.89, so the $1.00 stop is what actually limits spending. Expected spend is about $0.50.

To run it in PowerShell from the project folder:

```
$env:OPENAI_API_KEY = ((Select-String -Path .env.local -Pattern '^OPENAI_API_KEY=').Line -replace '^OPENAI_API_KEY=','').Trim('"'); node docs\08-checkpoints\evidence\creative-mission-2026-12-11\run-acceptance.mjs docs\08-checkpoints\evidence\creative-mission-2026-12-11; Remove-Item Env:OPENAI_API_KEY
```

It writes `grading-sheet.md` (all 15 stories), `sol-results.md`, `run-log.txt` and `raw/`.

## Open items

1. **The paid acceptance test.** Oscar runs it and grades the 15 stories. Claude then grades factual accuracy and repetition, and checks Sol against the pass table in the assignment's §9.
2. **Three [OWNER] passages in pending research need Oscar's decision** (assignment §5a): D.2 audience, D.5 territories, D.6 pillars. Restoring the backup brought them back as they were, and they are not treated as his words. Pending stays unapproved until he decides.
3. **The niacin story's own errors stay in the trace.** The letter puzzle drops the C, and title 2 says niacin has five letters. Neither is corrected by this work, because the story is a record. The new title-accuracy rule is meant to catch errors like the second one.
4. **Board and developer guide.** They are being edited by the screen-redesign work in progress, so I left them alone. `CURRENT_STATE.md` is updated.
