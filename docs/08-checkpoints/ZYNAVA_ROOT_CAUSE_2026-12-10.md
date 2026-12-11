# Zynava Creative Intelligence: root cause of off-company stories

Date: 2026-12-10. Investigator: Claude (read-only, with three parallel code sweeps). Nothing in `src/`, `docs/reference/` or `D:` was changed. Cursor's uncommitted work was not touched.

## The short answer

Astra is doing what it is told. The company's business facts reach Astra intact. The *creative instructions* that come with them describe a company whose story universe is everyday objects, measurements, household rituals, family conversations and puzzles. None of the runtime text names vitamins, minerals, nutrition, biology, nutritional history, misconceptions or consumer psychology as subjects. Several lines also tell Astra explicitly that a strong story needs no supplement at all.

The peach cobbler story qualifies under approved Section D's Pillar 3, "Everyday Humans: household rituals, family conversations", and under the D.5 territory "Everyday measurements". Sol receives the same text, so it honestly scores the story's brand fit at 5/5. Nothing in code checks company fit.

This is mainly a **business intelligence problem**: the *approved creative mission is wrong*, not missing. Two **prompt-assembly problems** make it worse. A smaller **evaluation problem** means nothing catches it.

## 1. What is running (verified 23:40 local)

| Item | Value |
|---|---|
| Commit | `d8f0330` on master, plus 42 modified and 8 untracked files (Cursor's corrections, uncommitted) |
| Dev server | port 5000, PID 35292, started 18:32. The cobbler run at 23:32 was served by it, and its recorded prompt matches the working tree. |
| Astra (Inspire and Explore) | `gpt-6.2-astra` via `STUDIO_DIRECTOR_TOPICS_MODEL`. Low effort, 2,000-token cap (Inspire) and 6,000 (Explore). No fallback. |
| Sol (Evaluate) | `gpt-6.2-sol`, low effort, 4,000 tokens |
| Approved research | `D:\…\brands\zynava\business-research.approved.md`, 09:14. Runtime reads only this file. |
| Pending research | `business-research.pending.md`, 16:56. **Not active.** It names supplements, vitamins and nutrition as owner territories. |
| `business-research.previous.md` | Byte-identical to approved, so a rollback would restore nothing. |
| Live editorial | `D:\…\brands\zynava\topic-editorial.md`, 9 Dec 23:26. This is the file sent. The repo seed (uncommitted rewrite) is not installed. |
| Unused config | `STUDIO_DIRECTOR_STORY_MODEL=gpt-6.2-sol` is read by no code |

## 2. What Astra actually receives (recorded, not reconstructed)

Cursor's latest change records full prompts. The cobbler request is line 69 of `D:\AI-Movie-Studio\_library\ai-ledger\creative-studio.jsonl` (23:32:49Z, promptSha256 `5174e34f…`). A copy is in the evidence folder as `cobbler-inspire.system.txt` (16,658 chars) and `cobbler-inspire.user.txt` (3,713 chars). Spend row: 3,764 input tokens, 353 output, 0 reasoning, $0.044.

**System message, in order** (`src/lib/projects/start/inspire-files/brief.ts:21-34`):
1. `BRAND IDENTITY` (`brandTopicRulesText`, `src/lib/brands/brands.ts:118`). Correct: "A free price-comparison site, focused today on supplements". The **Audience** line, however, says: "Stories are for people who enjoy discovering something new. Adults who compare supplements on the site are the shoppers; they are not the only audience for a story."
2. `BRAND TOPIC EDITORIAL` (live D: file). This is the only anchor: "welcome when they connect to supplements, wellness literacy, consumer awareness… It cannot be general knowledge that would fit any channel… do not leave the company's world."
3. Assignment: "A fascinating fact may be the whole piece… Do not force a commercial connection."
4. `CRAFT` (145 chars) and `FACTUAL RESPONSIBILITY`. The storytelling method is already gone from Inspire.
5. `APPROVED BUSINESS KNOWLEDGE`: Section D, 12,639 chars, not truncated. It opens with "Creative opportunities and pillars here **may widen topic territory**."

**User message:** brand, then "PRIOR CREATIVE WORK", then the task. Prior work holds the barcode title as "owner-confirmed", the **full text** of the last two Inspire stories (oatmeal-bag letters, rummage-sale bookcase) and the last two Explore title sets. The header is "Recent suggestions (not banned subjects — **choose a different opportunity**)".

**Word count of the owner's universe in the whole request:** supplement 13 · vitamin 0 · mineral 0 · nutrition 0 · biology 0 · misconception 0 · psychology 0 · "Everyday" 11.

## 3. What is missing, contradictory or overcomplicated

**Confirmed defects**

- **C1. The approved creative mission does not contain the owner's universe.** Section D.5 lists nine territories: Everyday measurements, Hidden design, Consumer history, Human misunderstandings, Logic, Consumer mathematics, Information literacy, Offer comparison, Everyday human experiences. D.6 lists six pillars: Science of Everyday Things, Hidden History and Design, Everyday Humans, Play/Puzzles, Understanding Information, Smarter Everyday Value. Only one of them (Pillar 6, price maths) is about the business. All are tagged `[PROPOSED]`: the research model proposed them, and the file was approved as a whole. (`approved.md` lines 348-525)
- **C2. Section D tells Astra to leave the core.** "A strong idea may contain no supplement, no offer and no website reference" (D.5). "Do not assume that every viewer has a supplement-related problem", "Create for the human being first" (D.2). "Do not reduce them all to price comparison or supplement-label instruction" (D.6). Then the preamble says "may widen topic territory" (`src/lib/brands/business-knowledge/parse.ts:114`).
- **C3. The audience field points away from supplement people** (`D:\…\brands.json`, zynava `audience`).
- **C4. Contradiction.** The editorial says "cannot be general knowledge that would fit any channel". Sol's protocol says "A topic can suit other channels; score on this company's mission, not exclusivity" (`docs/reference/12-topic-evaluation.md`, brand criterion). Section D's 12.6k chars of everyday pillars outweigh the editorial's 1.5k.
- **C5. The history loop pushes Astra off the core.** The two most recent stories (accepted or not) go back in with "choose a different opportunity" (`src/lib/brands/used-topics.ts:79-124`). The recorded sequence: 15:53–19:23 stories were supplement stories (sheep's-wool vitamin D, B8 on a label, a protein scoop). At 19:25 both recent stories were supplement stories, and the next was pineapple juice. Off-topic stories then became the "recent" examples: bookcase, oatmeal, cobbler. Mechanism in the text is confirmed. That it *caused* the drift is a hypothesis; test A0 checks it.
- **C6. Sol has no company-fit gate.** Brand is weighted 10%, so brand 0 with 5s everywhere else still scores 90 (`src/lib/projects/start/evaluate-files/scoring.ts:14-40`). Eligibility is only Sol's own boolean. No code reads the brand score.
- **C7. The anchoring sentence was moved out of runtime.** "Creative freedom is not unrelated general knowledge" in `docs/reference/05-topic-selection.md` is now under a "(reference)" heading in Cursor's uncommitted change, so it is never sent.
- **C8. Staged risk.** The uncommitted repo seed `docs/reference/seeds/topic-editorial/zynava.md` says the company "is not a fence around the stories" and lists "general knowledge, humor, or puzzles". If it is ever installed, it would remove the last anchor. It is not live today.
- **C9. The owner's own earlier instruction is stored as a "used title".** The barcode project's story text is the instruction "…something they encounter in everyday life… enjoyable even for someone who is not currently shopping for supplements… human behavior, relatable situations…". Sol sees it under "Titles already used".

**Downstream (does not cause the subject choice; listed for completeness)**
- After a page refresh the story is lost and only the title goes to the writer (`decision-memory.ts:15-23`, `start-project.tsx:55-66,304`).
- The writer and Mode B never get the brand identity. Mode B also never gets the editorial.
- Writer, scoring and Mode B prompts are not traced.
- `apply.ts:196` and `orchestrator.ts:332` overwrite the title.

**Ruled out**
- Truncation: Section D is under its 16k cap.
- Missing company facts: D.1 is present and correct.
- Wrong model: Astra is the configured model.
- Hidden fallback: none exists.

## 4. Why the peach cobbler story qualifies

Quoting the approved knowledge Astra received:
- D.5 "Everyday measurements: units, scale, quantities".
- D.5 "Everyday human experiences: emotion, empathy and small victories".
- Pillar 3 "household rituals, family conversations, misplaced assumptions… quiet emotional resolutions".
- Pillar 1 "measurement systems".
- D.5 "may contain no supplement".

A recipe written in tomato-paste-can units fits these word for word. The editorial's "fit any channel" line is the only text against it, and it is outweighed.

Astra *was* told Zynava is a supplement comparison site, in three places. It was never told the stories should be *about* supplements, vitamins, nutrition or biology. The writing instructions do not outrank relevance: there are almost none left in Inspire. The company mission is not treated as optional. **The mission itself says this.**

## 5. Why Sol gave 100/100

The recorded request is line 71 of the same file (`cobbler-evaluate.system.txt`, `cobbler-evaluate.user.txt`). Sol sees the full story, all company text and 12. Its sheet gives title 03 a 5 on all six criteria. Recalculated with `WEIGHTS` (25/20/20/15/10/10): 03 = 100, 01 = 97, 02 = 85. The arithmetic is correct.

Sol's brand note: "It links careful reading to a recognizable human attachment, extending Zynava's editorial approach beyond consumer advice". That follows the D.2/D.5/D.6 wording. Sol scores the *story plus title*: curiosity, audience, engagement, novelty and value are craft criteria, and brand is the only relevance criterion. Its only reference point for brand is the same approved mission. The eligibility rule ("no meaningful value to this company's intended audience… per approved knowledge") cannot reject a story the approved knowledge invites.

## 6. Which kind of problem

1. **Business intelligence (primary, confirmed).** The approved Section D creative mission (D.2 audience, D.5, D.6) and the brands.json audience field describe a general everyday-curiosity channel.
2. **Prompt assembly (secondary, confirmed).** The "may widen" preamble, the history loop, the removed anchor sentence, and Section D being sent whole as creative instruction.
3. **Evaluation (amplifier, confirmed).** No company-fit gate, 10% weight, and a protocol line that accepts general topics.
4. **Model configuration: not the cause.** Astra followed the text. Low effort with 0 reasoning tokens is a separate quality question.

## 7. Controlled tests

Prepared and approved by Oscar. **Waiting for Oscar to run the script**, because the sandbox may not read the API key. Exact requests are in `rc/tests/`: A (recorded cobbler request), B (same company text with Oscar's simple assignment), C (concise Zynava plus Oscar's universe), D (C plus one craft paragraph), A0 (A without the history block). The user message, model, effort, cap and history are identical (except A0). There are 25 calls, about $1.10. Results will be added here.

## 8. What to delete from runtime (keep the files on disk)

- Section D's D.5 territory table, D.6 pillars and the "may widen topic territory" preamble, from every Astra/Sol prompt.
- The two full recent stories and "choose a different opportunity" in the Inspire history.
- The protocol-12 line "A topic can suit other channels; … not exclusivity".
- The Audience sentence "…they are not the only audience for a story".
- The unused `STUDIO_DIRECTOR_STORY_MODEL` line.

## 9. What to preserve

- The business facts: D.1 company, D.7 restrictions and the profile's What it is, Tone and Don't.
- The factual-responsibility block.
- The JSON contract.
- Prompt tracing, the most useful recent addition.
- The whole reference library: 05 reference sections, research files, pending research and pillars stay on disk as human reference.

## 10. Simplest effective correction

1. **Owner content (no code):** write the owner's creative mission (the universe list from the assignment, with "most stories come from the core; breadth must not displace it") into the live `topic-editorial.md`. Change the zynava `audience` in Business Profiles to "curious adults, many of whom take or are considering supplements".
2. **One small code change, prompt assembly:** Astra, Luna and Sol get the profile, the editorial (mission), D.1 and D.7 only, not D.2–D.6 and not the preamble.
3. **History:** keep only the confirmed titles, as "do not repeat these". Drop unaccepted story texts and "choose a different opportunity".
4. **Sol:** one line in `pickRecommendation`, so a title is ineligible when `brand < 3`. One rubric edit in 12: brand is scored against the core universe, and delete "can suit other channels". This adds no new engine.
5. **Do not install** the staged repo seed as written.

Steps 1–3 decide the subject. Step 4 makes sure a drift cannot win. Whether a concise mission (test C) beats the long one (test A/B) will be confirmed by the test.

## Evidence

- Recorded prompts: `creative-studio.jsonl` lines 69-71. Spend: `studio.jsonl`, last 6 rows.
- Copies, test requests and the runner: `C:\Users\oscar\AppData\Local\Temp\claude\s\134229115766\scratchpad\rc\`
- The earlier harness (mocked provider): `…\scratchpad\forensic\`
