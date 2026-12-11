# Cursor assignment: one creative mission for Creative Studio

Prepared 2026-12-10 by Claude for Oscar's approval. Status: **Implemented 2026-12-11** (Cursor). Owner §3 editorial installed on D:; code and tests per this handoff. Commit: `efbc86c` on `master`. 12-call compare **not** run.

Evidence and reasoning: `docs/08-checkpoints/ZYNAVA_FINAL_VERIFICATION_2026-12-10.md`. The verbatim recorded requests are in that file's Appendices A and C.

## Rules for this assignment

- Implement only what is below. Do not add agents, layers, protocols or evaluators.
- Read `AGENTS.md` and claim your paths on `ENGINEERING_BOARD.md` §A–B before editing.
- **D: writes:**
  - Only the registered writer writes to D:.
  - Snapshot every file before you change it.
  - Never approve research. Leave `business-research.approved.md` and `business-research.pending.md` untouched.
- **Old logic:** delete it. Do not keep compatibility paths, flags or a "legacy" branch.
- **Engine code:** no company names or subjects hard-coded. Zynava wording lives only in Zynava's data files and in test fixtures.
- **Done means:** `npm test`, `npm run typecheck` and `npm run lint` all pass.

## 1. Root cause (recorded evidence)

The peach cobbler request is `D:\AI-Movie-Studio\_library\ai-ledger\creative-studio.jsonl` line 69. The request the Studio sends today is byte-for-byte the same; I checked it with the mocked harness at 7:33 PM.

The request carries two creative missions:

1. **Live editorial** (`brands/zynava/topic-editorial.md`), about 1.5k characters. It only says what is out of bounds, with a condition ("welcome when they connect to supplements… cannot be general knowledge that would fit any channel"). It names no subjects.
2. **Approved research Section D**, 12.6k characters, sent whole by `approvedKnowledgeBlock()`:
   - D.2 "Create for the human being first… Do not assume that every viewer has a supplement-related problem".
   - D.5 "Everyday measurements… Everyday human experiences…" and "A strong idea may contain no supplement".
   - D.6 pillars "Science of Everyday Things", "Hidden History and Design", "Everyday Humans: household rituals, family conversations", "Play, Puzzles", "Understanding Information".
   - All of these are tagged `[PROPOSED]`, meaning a research model wrote them.
   - The code preamble labels all of this as permission to "widen topic territory".

Vitamins, minerals, nutrition, biology, misconceptions and psychology appear 0 times as subjects in the request. Astra wrote the cobbler story from Pillar 3. Sol read the same text and gave brand 5/5, so the title scored 100/100.

Three things amplify the drift:
- The audience field says supplement shoppers "are not the only audience for a story".
- The Inspire history tells Astra to "choose a different opportunity" and feeds back the full text of the last two stories.
- Sol's rubric accepts "general knowledge" and "other channels", and penalises a "repeat of recent creative territory". No code checks fit.

## 2. Ownership principle (general, for every company)

| Owner | Supplies | Never supplies |
|---|---|---|
| Approved business research | Facts: company and offering, audience, positioning and voice, restrictions. **Only paragraphs tagged `[OWNER]` or `[OFFICIAL]` in D.1, D.2, D.4 and D.7** reach any runtime prompt | Creative direction. D.3, D.5 and D.6, and every `[PROPOSED]`, `[INFERENCE]`, `[EXTERNAL]` or untagged paragraph, stay on disk as reference only |
| Business Profile (`brands.json`) | Name, what it is, audience, tone, don'ts | Creative direction |
| Approved topic editorial (`brands/<id>/topic-editorial.md`) | **The one creative mission**: subject universe, priorities, what not to do, voice | Facts that contradict research |
| Writing knowledge (protocol 05 runtime sections, the CRAFT note) | How to write | What to write about |

The rule is enforced in one place, `approvedKnowledgeBlock()`. Every consumer goes through it: Inspire, Explore, Evaluate, the research brief, the writer and Mode B via `directorContext`. So no research file, approved or pending, can bring creative direction back under any heading name.

**Verified on today's files:**
- The facts-only extraction gives 1,573 characters from approved and 1,775 from pending.
- The only difference is that pending adds two `[OWNER]` audience lines: "core audience for the website…" and "The audience for stories is people who enjoy finding something out. Do not assume they are shopping…".
- Neither line chooses subjects. Approving pending later cannot change the creative mission.

## 3. Proposed Zynava topic editorial (needs Oscar's explicit approval)

This replaces `D:\AI-Movie-Studio\_library\brands\zynava\topic-editorial.md` and the repo seed `docs/reference/seeds/topic-editorial/zynava.md`. The text is identical in both.

```markdown
# Zynava topic editorial

## What Zynava is

Zynava is a free supplement search and price-comparison website. It never sells, ships, stocks or discounts products; people buy from retailers.

## What the stories are for

Fascinating, entertaining educational stories that people enjoy watching and sharing, and that build organic awareness of Zynava. They are not advertisements.

## Creative universe (the subject comes from here)

Core subjects. Most stories come from these:
- Vitamins, minerals and supplements: what they are, where they come from, how they are made, named and labeled.
- The history of vitamins and nutritional discoveries, and the people behind them.
- Why people take supplements: the beliefs, habits, hopes and decisions around them.
- Nutrition, nutritional science and human biology.
- Historical beliefs and misconceptions about food, nutrition and the body.
- Consumer psychology and human behavior around supplements, labels and choosing.
- Fascinating educational facts from any of the above.

Broader subjects: fascinating facts and wider science, history and educational subjects are allowed. They are the exception, not the default, and must not continually displace the core.

Inside this universe you have real creative freedom: choose the subject, the angle, the form and the tone.

## Subject and storytelling approach are different things

Humor, family, emotion, mystery, history, characters and everyday situations are ways to tell a story. They are not subjects. A family scene, a kitchen or a shop is welcome when the discovery inside it comes from the creative universe. A story whose discovery has nothing to do with the creative universe is not a Zynava story, however well it is written.

## What not to do

- No advertisements, repetitive price comparisons, shopping lessons, purchase prompts, or forced product or Zynava mentions. A story does not need to name Zynava, a price or a product.
- Never imply Zynava sells, ships, stocks, or discounts.
- No medical or therapeutic promises (disease, cure, treat, prevent, detox).
- No sponsored "best product" or "#1" framing.
- No made-up prices, savings, retailer names, or coupon codes.
- No invented studies, statistics, or personal experiences.

## Voice

Friendly, clear, and calm. Short plain sentences. No hype, no fear, no clickbait.
```

**Business Profile audience for zynava.** Change the `brands.json` field and the matching `DEFAULT_PROFILES` entry in `src/lib/brands/store.ts`.
- Old: "Stories are for people who enjoy discovering something new. Adults who compare supplements on the site are the shoppers; they are not the only audience for a story."
- New: "Curious adults. Many take supplements or are thinking about it; a story should also delight someone who is not shopping."

## 4. Files, functions and exact changes

| Step | File / function | Change |
|---|---|---|
| 1 | `D:\…\brands\zynava\topic-editorial.md` | After Oscar approves §3: snapshot to `topic-editorial.previous.md`, then write §3. This is a one-time data change, not runtime logic |
| 2 | `docs/reference/seeds/topic-editorial/zynava.md` | Replace with §3. This drops "It is not a fence around the stories" and the meta sentence about installing |
| 3 | `D:\…\brands\brands.json` zynava `audience`, `src/lib/brands/store.ts` `DEFAULT_PROFILES` | The §3 audience text |
| 4 | `src/lib/brands/business-knowledge/loader.ts` `approvedKnowledgeBlock()` | Return the facts-only block: D.1, D.2, D.4, D.7, keeping only blank-line-separated paragraphs that begin `[OWNER]` or `[OFFICIAL`, each under its `###` heading. Header: `COMPANY FACTS (owner-confirmed and official research only. The creative mission is the BRAND TOPIC EDITORIAL.)`. Return null when nothing qualifies |
| 5 | `src/lib/brands/business-knowledge/parse.ts` | **Delete** `KNOWLEDGE_PREAMBLE`, `BOUNDED_D_ORDER` and the D.5/D.6-first priority in `boundedKnowledgeText` (the block is now about 1.6k characters). Keep a plain length cap. Update `meta.ts:25` (UI preview) to show the same facts-only block |
| 6 | `src/lib/projects/start/inspire-files/brief.ts` | Order the system message: BRAND IDENTITY → `BRAND TOPIC EDITORIAL (the creative mission)` → new ASSIGNMENT → CRAFT and FACTUAL (unchanged) → COMPANY FACTS. ASSIGNMENT text is in §6. Task line becomes `Task: Write one story.` |
| 7 | `src/lib/projects/start/discover-files/brief.ts`, `evaluate-files/brief.ts` | Use the same editorial label. They receive COMPANY FACTS automatically through step 4 |
| 8 | `src/lib/brands/used-topics.ts` `inspireHistoryBlock()` | **Delete** the "Recent suggestions… choose a different opportunity" section and its recent-Inspire and recent-Explore inputs. **Delete** `recentInspireDirections` and `recentExploreTopicSets` if nothing else uses them. The block becomes `ALREADY MADE FOR THIS BRAND (do not repeat the same story, the same discovery, or a substantially identical treatment; a different story on the same subject is welcome):` followed by the confirmed and production titles. Remove "choose a different" from every prompt. Run `grep -rn "choose a different" src docs/reference` and expect 0 hits |
| 9 | `docs/reference/12-topic-evaluation.md` | Sol changes in §5 |
| 10 | `src/lib/projects/start/evaluate-files/scoring.ts` | `WEIGHTS` and the eligibility condition in §5 |
| 11 | `docs/reference/prompts/business-deep-research-prompt.md` | One sentence in the Section D instructions: "Only `[OWNER]` and `[OFFICIAL]` paragraphs in D.1, D.2, D.4 and D.7 are used by the Studio at runtime; D.3, D.5 and D.6 are reference for people." Future research then knows the rule |
| 12 | Tests | §7 |

These stay untouched: the approved and pending research files, `05` reference sections, `onboarding/overview.confirmed.json`, Mode B task prompts, and the writer prompts apart from what step 4 changes.

## 5. Sol: alignment before recommendation (existing mechanism only)

Sol already scores the story first. Map the four concerns onto what exists:

| Concern | Where it lives |
|---|---|
| Editorial alignment | `brand`, plus `audience` |
| Story quality | `curiosity`, `engagement`, `novelty`, `value` |
| Factual credibility | `credibilityNote` labels |
| Title quality | The title-level eligibility rules |

**12, brand bullet. Replace the whole bullet:**

> **brand (25%)** — Editorial alignment of the story, judged before the titles: does the story's discovery come from this company's creative universe in the BRAND TOPIC EDITORIAL? Humor, family, emotion, mystery and everyday situations are storytelling approaches, not subjects; judge the discovery the story is about. 5: a core subject made genuinely fascinating. 4: a broader subject with a clear, real link to the core. 3: an excellent broader educational subject of real substance (science, history, a fascinating fact) without a direct link. 1: the story's appeal is emotion, humor or an everyday situation without a real educational discovery from the universe. 0: an advertisement, a contradiction, or nothing educational. A brand, product, price or supplement mention is not required and does not raise the score. Name the level in the note.

**12, novelty bullet. Replace the scale sentence:**

> 0: a generic restatement, or the same story or discovery as a used title. A different story on a subject already covered is not a repeat. 3: one overlooked detail or a shifted lens. 5: an angle the obvious version misses.

**12, other edits:**
- **Delete** "General knowledge can belong when that mission includes it" and "A topic can suit other channels; score on this company's mission, not exclusivity."
- **Add to the eligibility list:** "- The story's editorial alignment is below 3. A well-written story outside the creative universe is not eligible."
- Update the percentages in 12 to the new weights.

**`scoring.ts`:**
- `WEIGHTS`: curiosity 20, audience 20, engagement 15, novelty 10, value 10, brand 25 (total 100).
- The eligibility line (currently `eligible: row.eligible`, line 93) becomes `row.eligible && scores.brand >= 3`.

**Results by brand score:**

| Brand score | Maximum overall | Eligible |
|---|---|---|
| 5 (core) | 100 | Yes |
| 4 (linked) | 95 | Yes |
| 3 (excellent broader) | 90 | Yes |
| 1 or 0 | — | No, so never recommended |

A well-written story outside the mission cannot score exceptional or be recommended. An excellent broader story is not rejected for leaving out supplements.

## 6. Expected corrected Astra request

The full text is in `…\scratchpad\rc\proposed\inspire.system.txt` (6,213 characters) and `inspire.user.txt` (360 characters).
- Model `gpt-6.2-astra`, effort low, 2,000 output tokens, free text. All unchanged.
- **System message:**
  - BRAND IDENTITY (with the new audience);
  - BRAND TOPIC EDITORIAL (the creative mission) from §3;
  - ASSIGNMENT;
  - CRAFT and FACTUAL RESPONSIBILITY (unchanged);
  - COMPANY FACTS (the D.1, D.2, D.4 and D.7 `[OWNER]`/`[OFFICIAL]` paragraphs).
- **ASSIGNMENT** (replaces the constant in `inspire-files/brief.ts`):

```text
ASSIGNMENT
Understand this company and its creative universe. Apply professional storytelling knowledge. Exercise creative judgment. Write one fascinating, entertaining original story whose subject comes from the creative universe above.

A fascinating fact may be the whole piece. Choose the shape. An explanation wearing a scene, superficial trivia, a predictable lecture, a weak discovery and a generic story are failures. Fictional people are allowed. Invented history, quotations, studies, and mechanisms are not.

Reply with JSON only:
{"concept":"the story concept"}

About 200–350 words when the story needs that room. Do not pad to a count. You may think internally; do not output reasoning.
```

- **User message:** `Brand: Zynava`, the optional OWNER DIRECTION, then `ALREADY MADE FOR THIS BRAND (…)` with the confirmed titles, then `Task: Write one story.`

**Compared with the cobbler request:**

| | Cobbler | Corrected |
|---|---|---|
| System message | 16,658 characters | 6,213 characters |
| User message | 3,713 characters | 360 characters |
| vitamin / nutrition / biology | 0 / 0 / 0 | 2 / 4 / 1 |
| "may widen" / "choose a different" / "no supplement" / "Pillar" / "human being first" | 1 / 1 / 1 / present / 1 | 0 / 0 / 0 / 0 / 0 |

## 7. Regression tests (on the assembled requests, library fixture only)

Add these to the existing test files with mocked fetch. Never use production D:.

1. **Same mission to Astra and Sol.** Assemble the Inspire, Explore and Evaluate requests for a fixture brand. Each contains the fixture editorial's text exactly once, and no other creative-mission section.
2. **Legacy pillars cannot return.**
   - Fixture approved research whose D.2, D.3, D.5 and D.6 contain `[PROPOSED]` pillars, plus a `[PROPOSED]`/untagged D.7 paragraph.
   - Assert that none of these appear in any of the three requests, or in `directorContext`: "Pillar", "### D.5", "### D.6", "### D.3", "may widen", "[PROPOSED]", "[INFERENCE]", or the untagged paragraph.
3. **Correct company at the provider boundary.**
   - The mocked `/v1/responses` body for Inspire contains the fixture brand's name, What it is, and D.1 `[OWNER]` text.
   - It contains no other fixture brand's name.
   - Model, effort and cap match `JOB_LIMITS`.
4. **Audience and safeguards intact.** The request contains the D.2 `[OWNER]` audience paragraph, the profile Don't rules, FACTUAL RESPONSIBILITY and the D.7 `[OWNER]` restriction.
5. **Pending cannot override the editorial.**
   - Write a pending research file with different pillars and an extra `[PROPOSED]` mission.
   - The three requests are byte-identical before and after.
   - Then approve that pending research in the fixture. The creative-mission section is still the editorial's text, and no `[PROPOSED]` text appears.
6. **One supplement story does not discourage another.**
   - Record a fixture Inspire trace about a vitamin.
   - The next Inspire user message does not contain that story text, "choose a different" or "Recent suggestions".
   - It does contain the do-not-repeat wording.
7. **Cobbler cannot be exceptional through emotion alone.**
   - Sheet with brand 1, everything else 5: `eligible` false, and `pickRecommendation` returns null.
   - Sheet with brand 3, everything else 5: overall 90.
   - Sheet with brand 5: overall 100.
8. **Relevant stories qualify without mentions.**
   - The rubric text loaded for Sol contains "A brand, product, price or supplement mention is not required".
   - Sheet with brand 5 is eligible.
9. **Other companies keep their own identity.**
   - Two fixture brands with different editorials and research.
   - Each brand's requests contain only its own editorial and facts.
   - Engine source contains no zynava-specific subject words: `grep` for "vitamin" in `src/lib/**/*.ts`, excluding tests, returns 0.
10. **No "choose a different"** in `src/` or `docs/reference/`.

## 8. Creative test (Oscar's explicit go-ahead needed: 12 paid calls, about $0.36)

**Script:** `C:\Users\oscar\AppData\Local\Temp\claude\s\134229115766\scratchpad\rc\run-tests.mjs`. I reviewed it; it is not run.

**What it calls:**
- One destination, `POST https://api.openai.com/v1/responses`.
- One model, `gpt-6.2-astra`, at low effort with a 2,000-token cap. The body has the same shape as production.
- A hard cap of 12 calls: A, P and C, 4 each.
- No retries.

**How the key is handled:**
- The key is read from `OPENAI_API_KEY` and used only in the Authorization header. It is never printed or saved.
- Saved files hold the request without the key, plus the response.

**The three configurations:**

| Config | What it is |
|---|---|
| A | The recorded cobbler request, unchanged |
| P | The §6 corrected request, with the corrected history |
| C | A short mission with the old cobbler history. It shows whether history alone still pulls stories away |

**Outputs and grading:**
- Every story is saved in `rc\raw\`, failures included.
- Oscar gets all 12 raw stories.
- I grade each story on editorial relevance (core / broader linked / broader / outside), originality, educational value, storytelling and entertainment. Sol is not the judge.

**Pass:**
- At least 3 of 4 P stories have a core subject.
- No P story is outside the universe.
- A and P differ clearly.

**Run command** (Oscar runs it from the project folder in PowerShell):
```powershell
$env:OPENAI_API_KEY = ((Select-String -Path .env.local -Pattern '^OPENAI_API_KEY=').Line -replace '^OPENAI_API_KEY=','').Trim('"'); node "C:\Users\oscar\AppData\Local\Temp\claude\s\134229115766\scratchpad\rc\run-tests.mjs" "C:\Users\oscar\AppData\Local\Temp\claude\s\134229115766\scratchpad\rc"; Remove-Item Env:OPENAI_API_KEY
```

## 9. Acceptance criteria (after Cursor's change)

1. All §7 tests pass. `npm test`, typecheck and lint are clean.
2. The mocked harness capture of today's Inspire request matches §6, apart from the history lines.
3. **Live, about $0.60.** Press Create a story 10 times on Zynava.
   - Pass: at least 7 core subjects, none outside the universe, and no two that are the same story.
   - Oscar and Claude grade the stories, not Sol.
4. **Sol check, about $0.10.** Run the corrected Sol on the recorded stories.
   - Cobbler, bookcase, pineapple juice and oatmeal letters must all be ineligible.
   - B8-on-the-label and the protein scoop must be eligible.
5. Two vitamin stories in a row are possible. The second request does not steer away from the first.
6. Approved and pending research files are unchanged on D:. No research approval happened.
