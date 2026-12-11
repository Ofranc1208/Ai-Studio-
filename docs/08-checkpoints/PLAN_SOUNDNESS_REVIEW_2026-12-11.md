# Soundness review: final Cursor assignment for Zynava creative intelligence

2026-12-11. This was a read-only review by Claude plus three parallel sub-agents covering leak paths, story-writing knowledge, and an adversarial test against the recorded stories. Nothing was changed and no paid calls were made.

## Verdict

**The plan will work for the main cause, but not completely as written.**

The plan removes the two forces that produced the cobbler story: the research pillars, with their "may widen" preamble, and the "choose a different opportunity" history. Those removals are certain, because the plan has only one loader to change and the sub-agent traced every consumer of it.

Two openings remain. A cobbler-type story could still be written and still pass Sol:

1. The new editorial welcomes broader subjects "when they offer meaningful educational **or entertainment** value". It also says "make learning entertaining through… human experiences". It no longer has the "approach is not a subject" paragraph.
2. Sol scores brand fit per title. One cleverly framed title (say, "what size can? units") can score 3 while the story scores 1. The gate `brand >= 3` is applied per title, so the story still passes.

**Confidence.** About 65% that off-mission stories drop sharply with the plan as written. About 35% that cobbler-class stories are eliminated. About 80% for both once the corrections below are made. That last figure rests on the prompt text and the scoring code. The 12-call test is what turns it into evidence.

### Recorded stories re-judged under the new editorial and rubric

| Story | Strict judge | Lenient judge (phrase it would lean on) |
|---|---|---|
| Sheep's-wool vitamin D, rice-flour capsules, vitamin B8 | 5 | 5 |
| Push-and-turn vitamin cap | 3 | 4 ("clear link to core") |
| Protein scoop (habit and memory) | 1 | 4 ("consumer psychology") |
| Pineapple juice (gelatin clarification) | 3: eligible | 4 |
| Oatmeal bag / postal letters | 3: eligible | 3–4 ("history… remarkable facts") |
| Bookcase tape measure | 1 | 3 ("general knowledge… entertainment value"; D.1 mentions unit-conversion calculators) |
| Peach cobbler | 1 | 3–4 ("human experiences" plus "or entertainment value") |

## Story-writing knowledge

What Astra is told about writing is sound, and is enough for a 200–350 word story. It gets the new ASSIGNMENT, the CRAFT line ("A story someone would retell. Be specific. Let the discovery happen inside the telling.") and the FACTUAL RESPONSIBILITY block. Explore's title instructions have no conflicts. The 2,000-token cap is fine: recorded outputs run 270–353 tokens, so about 1,500 tokens are spare.

The problems are in how the instructions point at the mission:
- The ASSIGNMENT says "creative universe above". That was written for my draft, which had such a heading. The approved editorial instead says "primary creative universe", and a separate paragraph welcomes broader subjects, so "universe" now reads as everything.
- "A fascinating fact may be the whole piece" does not say what the fact should be about.
- "Should not continually displace" cannot be acted on. Each Create a story call sees only confirmed titles, so it has no portfolio to balance. It needs a default instead.

## Corrections before Cursor starts

### A. Mission wording (the editorial is yours verbatim, so these go in the ASSIGNMENT)

1. **ASSIGNMENT:**
   - **Current:** "Write one fascinating, entertaining original story whose subject comes from the creative universe above."
   - **Replacement:** "Write one fascinating, entertaining original story. By default its subject comes from the primary creative universe in the editorial above; choose a broader subject only when it is clearly the stronger story and still teaches something real. Humor, family, emotion and everyday scenes are ways to tell the story, not its subject."
2. **ASSIGNMENT:**
   - **Current:** "A fascinating fact may be the whole piece."
   - **Replacement:** "A fascinating fact from that universe may be the whole piece."
3. **Your choice:** in the editorial, change "meaningful educational or entertainment value" to "meaningful educational value". This is the single clearest opening. Leave it if you deliberately want purely entertaining broader stories.

### B. Sol (protocol 12 and `scoring.ts`)

4. **Make alignment a story-level score in code.** In `scoreTopics`, apply the lowest brand score of the three titles to all three, then gate with `brand >= 3`. Also add to the brand bullet: "Score brand on the story; give all three titles the same brand score unless a title drifts from the story."
5. **Rewrite brand band 1** as: "the appeal is emotion, humor or an everyday situation, and its discovery (if any) does not come from the primary creative universe". Add a 2 anchor: "a broader subject with only a thin or incidental educational point". This stops a hesitant model rounding a 1 up to a 3.
6. **Add an Off-mission label** next to "Creative weakness": "**Off mission.** A story that may be well told, but whose subject or discovery is outside BRAND TOPIC EDITORIAL. Every title is ineligible."
7. **Update all the percentages in 12**, not only brand: curiosity 20, audience 20, engagement 15, novelty 10, value 10, brand 25.
8. **Replace the whole novelty bullet.** It still says "A new wording of a recent subject… can score low" and "0: … a repeat of recent creative territory". The replacement: "0: a generic restatement, or the same story or discovery as a used title. A different story on a subject already covered is not a repeat."
9. **Fix three stale lines in 12:**
   - "Company fit uses the approved mission in the company text… a pillar name is not a pass" becomes "Company fit uses BRAND TOPIC EDITORIAL (the creative mission). A supplement, product or brand mention is not required."
   - The eligibility line "…per approved knowledge and editorial rules" becomes "Its brand score is below 3."
   - In the audience criterion, "approved audience knowledge" becomes "the BRAND IDENTITY audience line and COMPANY FACTS".

### C. Safeguards the facts-only rule would lose

10. The rule "keep only paragraphs that start with [OWNER] or [OFFICIAL]" drops several untagged research paragraphs:
    - "Never imply Zynava sells or fulfils, no sponsored or #1 rankings" (D.7)
    - "Do not invent prices, retailers, coupons, statistics, testimonials or research findings" (D.7)
    - "Never imply effectiveness through a goal page" (D.7)
    - "Recorded prices are not checkout guarantees" and the affiliate-commission caveat (D.1)
    - "No superiority claims" (D.4)

    Astra, Sol and the writer still get most of these from your Business Profile Don'ts. Mode B, the Director scorer and headlines do not.

    **Fix:** put these lines into the `## BRAND zynava` section of `PROFILES.md`, which every writer, scorer and Mode B job already receives. Keep the strict tag rule. Do not switch to "a tag governs the paragraphs after it": that would let the old "three-topic balance" line back in.

### D. Plan items to drop or fix

11. **Drop §4d,** the edit to the pending research on D:. It changes nothing at runtime, because nothing reads pending research for prompts. Worse, an agent writing an `[OWNER]` note invents your authorship, which breaks the project's "never mark anything approved for the owner" rule. If you want that note, you write it.
12. **Test 9 fails on day one.** `src/lib/director/profiles.ts:31` legitimately contains "vitamin": it is the health-safety keyword detector. Test company isolation instead: give a second fixture company its own editorial, and check that none of Zynava's mission text reaches its prompts.
13. **Scope the "choose a different" grep** to `src/` and `docs/reference/` only. The checkpoint reports contain the phrase on purpose.
14. **Strengthen the creative test:**
    - Run 10–15 samples of the corrected request (P), not 4. Four clean results still leave room for an off-mission rate of up to about 60%.
    - Add a Sol calibration run on the 9 recorded stories, which costs about $0.20. Expected brand scores: the core stories ≥ 4, and cobbler, bookcase and protein scoop ≤ 1.

### E. Outside this assignment (flag only, not blocking)

- **Missing mission downstream.** Mode B, the Director scorer, headlines and "director generate without a project" will get no creative mission at all. The story is already fixed by then, so the risk is low.
- **Writer pulls back toward shopping.** The writer and headlines still get your Business Profile "Do" rules: "Lead with… same supplement, better price", "End with the CTA: find the best price at Zynava", and PROFILES.md's CTA in the last beat. These contradict "do not force commercial messaging" and may pull scripts back toward shopping content. That is your call.
- **Health rules.** Cursor's uncommitted change removed Zynava from the always-health brands. Health rules and the "educational only" footer now load only when a title or story contains a health keyword. A story about scurvy, rickets or iodine with no keyword would miss them. Recommend restoring the brand-level setting for Zynava.
- **History precedent.** The only confirmed Zynava title is the grocery barcode story, which is itself off-core. Under the new history wording it reads as a precedent. You may want to mark it as not a mission example.
- **Ineligible titles can still be confirmed.** Sol is advisory. The owner can confirm a title Sol marked ineligible, and nothing in the confirm step checks it.

## What needs your sign-off

1. **The editorial wording**, including whether to change "educational or entertainment value" (A3).
2. **These corrections** (A1–2, B4–9, C10, D11–14) folded into the Cursor assignment.
3. **The paid tests, which you run.** 12 calls (about $0.36), or the stronger version: 15 P samples plus the 9-story Sol calibration, about $0.60 in total.
