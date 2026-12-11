# Story pipeline: forensic findings

Date: 2026-12-10. Investigator: Claude, for the owner. Companion to [STORY_PIPELINE_INVESTIGATION_PLAN_2026-12-10.md](STORY_PIPELINE_INVESTIGATION_PLAN_2026-12-10.md).

**Mode.** Read-only. No source, protocol, brand or D: file was changed. No paid call, no GPU job, no real approval. Every capture below ran the application's own route handlers against a **temporary copy** of the brand files, with the OpenAI boundary (`fetch` to `/v1/responses`) mocked to record the outgoing request and return a fixed reply. Any other network call was blocked. Model routing was set from the model lines of `.env.local` only (no keys read).

**Code investigated.** The working tree on top of `dde23da` (36 modified files, uncommitted, not altered). Harness and raw captures: `scratchpad/forensic/` (attached to the thread; rerun with the command at the end).

---

## The ten answers

**1. Where does the information first break?**
Before any model call: in the **company context itself**. The application delivers Zynava's approved files faithfully, but those files, the brand profile and the shared protocol disagree about what a Zynava story is, and the parts that push toward general trivia win. The first *software* break comes later, at **Confirm**: whatever text is in the story box is saved as the approved story, including an owner instruction (reproduced, and it is what happened to the one real project).

**2. Is Astra receiving the correct business intelligence?**
Yes for delivery, no for coherence. The captured Inspire request contains Zynava's brand identity, the full topic editorial and the whole approved Section D (12,639 characters, under the 16,000 cap, nothing truncated). Switching the company switches all of it (a second company's fixture produced its own markers and no Zynava text). But Section D's six content pillars, the profile's audience line and a protocol 05 paragraph all invite general-curiosity stories, while the editorial says stories must connect to supplements. See D1–D2.

**3. Is the story generated incorrectly or processed incorrectly?**
Generated, not processed. The recorded stories (rummage-sale tape measure, oatmeal box and Bureau of Indian Affairs records) are stored intact; `parseInspire` only collapses whitespace. Those stories satisfy the literal instructions they were given: "a fascinating fact may be the whole piece", history and mystery welcome, labels and price "not the default", forced commercial relevance is a failure, leave territory already used. Whether Astra would write well from a clean prompt is **unproven** without a paid comparison.

**4. Does excessive creative instruction contribute?**
Yes, with evidence. The Inspire request is 27,661 characters of instructions. 12,234 characters (44%) of methodology come before the first word about Zynava. Astra is asked to "decide internally" and "work through more than the first obvious reading" several times, but runs at `reasoning.effort: "low"` and every recorded Inspire call used **0 reasoning tokens** and about 270 output tokens. The deliberation the prompt depends on is not happening. See D3–D4.

**5. Why does Sol approve weak results?**
Sol receives the same company intelligence and the complete story (verified in the capture). It then scores **titles**, not the story: curiosity 25%, audience 20%, engagement 20%, novelty 15%, value 10%, **brand 10%**. The protocol tells it general knowledge belongs "when that mission includes it", and Zynava's approved pillars say it does. An off-brand but curious, novel story therefore passes and wins. The score sheets are not stored, so the historical scores cannot be recalculated. See D7.

**6. Does the original story survive into the storyboard?**
Partly, and only through the writer. Via **Write the story**, the story reaches Terra as both SUBJECT and "APPROVED STORY". Via **/api/director/generate**, Terra gets the title only. Mode B and the manual ChatGPT prompt get the story. The storyboard never sees the story; it renders each shot's own prompt, which the application keeps verbatim (marker preserved in `project.json`). Whether the storyboard follows the story is therefore entirely a question of what the writer wrote.

**7. What can we delete?** See "Deletion candidates".

**8. What must we fix?** See the ranked defect list D1–D10.

**9. Simplest architecture.** See the last section.

**10. What remains unproven?** See "Unproven".

---

## Running instance check

- Creative Studio routes (Inspire, Explore, Evaluate) in `.next-5000/dev/server/chunks` were compiled at 15:16 from the **working tree**: the new Inspire wording is present; the old wording remains only in older chunks.
- The writer path was last compiled from the **committed** version (its new `TITLE (do not treat this as a new story)` text is absent from compiled output) because it has not been requested since the 15:15 edit. It will recompile on the next request.
- The 19:56 UTC Inspire run (tape measure) used the old Inspire prompt; the 20:50 UTC run (oatmeal) used the new one. Both were off-brand.
- Recorded token counts support the capture: the 20:50 Inspire call read 6,032 input tokens; the captured request is 28,416 characters, which is consistent. This is corroboration, not proof: **historical requests were never stored**, so the capture shows what the current code sends with the current files, not a copy of what was sent.

## Continuity test (markers)

Markers were placed in the brand identity, approved Section D, editorial, owner direction, generated story, selected title and Master Content Brief. `Y` = present in what the model received.

Scenario S2, the intended path (Create a story → titles → confirm → brief → write):

| Stage (model) | Identity | Knowledge | Editorial | Story | Title | Brief central msg | Brief discovery |
|---|---|---|---|---|---|---|---|
| Inspire (Astra) | Y | Y | Y | n/a | n/a | n/a | n/a |
| Explore titles (Astra) | Y | Y | Y | Y | n/a | n/a | n/a |
| Evaluate (Sol) | Y | Y | Y | Y | Y | n/a | n/a |
| Master Content Brief (Sol) | **–** | Y | Y | Y | Y | n/a | n/a |
| Write the story (Terra) | Y | Y | **–** | Y | Y | Y (as "NOTES FROM THE OWNER") | **–** |
| /api/director/generate (Terra) | **–** | Y | **–** | **–** | Y | **–** | **–** |
| Mode B concept (Sol) | **–** | Y | **–** | Y | Y | Y | **–** |
| Manual ChatGPT prompt | Y | Y | **–** | Y | Y | Y | **–** |

Scenario S1 (owner types a direction in the story box, then Generate story titles): the direction is stored as `topicDecision.originalTopic`, and the writer receives it as `SUBJECT:` and as `APPROVED STORY (produce this narrative; do not replace it)`.

---

## Confirmed defects, in dependency order (fix upstream first)

### D1. The company context contradicts itself
- **Where:** `D:\…\brands\zynava\business-research.approved.md` §D.6 (pillars marked `[PROPOSED]`: Science of Everyday Things, Hidden History and Design, Play and Puzzles…); `brands.json` profile `audience` ("Stories are for people who enjoy discovering something new… not the only audience"); `docs/reference/05-topic-selection.md` Precedence paragraph ("Do not reduce the brand to one comfortable territory (labels, packaging, ingredient origins, price, or manufacturing) when the approved knowledge describes a wider world… They are not the default"); versus `topic-editorial.md` ("cannot be general knowledge that would fit any channel").
- **Expected:** one statement of what a Zynava story must connect to.
- **Actual:** three sources widen the territory, one narrows it. The proposed pillars are in runtime knowledge although the owner never confirmed them.
- **Evidence:** `01-real-inspire-zynava.txt`; the off-brand stories in `ai-ledger/creative-studio.jsonl` (19:56 and 20:50 UTC).
- **First affected stage:** Create a story. **Downstream:** titles, Sol and the writer all inherit the widened territory.
- **Smallest fix:** owner decides the one rule ("every story must connect to supplements, labels, prices or the people who compare them" or not). Put it in the brand identity, remove the 05 "not the default" sentence, and exclude `[PROPOSED]` pillars from runtime knowledge until confirmed.

### D2. Other companies run on wrong defaults
- **Where:** `src/lib/brands/brands.ts` draft profiles; `src/lib/director/profiles.ts:31` `HEALTH_BRANDS = ["zynava","biznuvita"]`.
- **Actual:** Biznuvita has no approved research. Inspire refuses it ("Approve business intelligence for this brand first."), but Explore proceeds with the draft identity "Health and wellness education brand (draft, please confirm)" (`04-real-explore-biznuvita.txt`). Zynava and Biznuvita both get the health-and-claims rules at the writer.
- **Smallest fix:** refuse Explore too when no approved research exists, or show the draft clearly; correct the draft identities; review `HEALTH_BRANDS`.

### D3. Create a story cannot take the owner's direction
- **Where:** `src/app/api/projects/inspire/route.ts` reads only `brandId`; `inspire-files/brief.ts` user message has no direction.
- **Actual:** the protocol text Astra receives has a whole section on "Owner creative direction", but there never is one. The only way for the owner to steer is to type into the story box, which then becomes the story (D5).
- **Smallest fix:** accept an optional `direction` in the Inspire body and pass it as a labelled block.

### D4. Inspire instructions reward novelty and distance from the core business
Sentences in the captured request that push toward the observed failures:
- "A fascinating fact, a short story, or an unconventional shape may be the whole piece." (transport, repeated in the Writer's toolbox and Story treatment: three times)
- "forced commercial relevance … [is a] failure" (transport) — with no matching instruction that weak company relevance is a failure.
- Precedence paragraph quoted in D1 ("not the default").
- "Leave a territory that the recent work already used" plus a history block whose only "owner-confirmed" item is the barcode title: each run is told to move further away.
- Originality list: "A change of subject, of perspective, of narrative…" and "Illusion of novelty".
- 11-step Writer's toolbox, Attention checklist, Emotional experience menu: process instructions the model is told to work through internally, with no reasoning budget used (0 reasoning tokens, ~270 output tokens per run, `effort: low`, `max_output_tokens: 2000`, free-text JSON).
- **Smallest fix:** cut, not add (see Deletion candidates); put the company card first; state company relevance as the first test.

### D5. An owner instruction is saved as the approved story (active, systemic)
- **Where:** `src/components/start-project.tsx:301` sends `originalTopic: sent.source` (the story box). `src/lib/projects/start.ts` stores it as `topicDecision.originalTopic`. `src/lib/projects/write-story.ts` `productionNarrative` uses it as SUBJECT and `storyFacts` labels it "APPROVED STORY (produce this narrative; do not replace it)".
- **Reproduced:** S1 (`15-S1-…-writer-and-scoring.txt`, lines 445–449).
- **Real project:** `the-gaps-in-a-grocery-barcode-carry-info`, created 2026-12-10 04:30 UTC (23:30 local) through Explore, before Create a story existed in the ledger. The owner typed "Create an interesting and entertaining educational topic for Zynava…"; 7 Explore runs (Luna, Sol, Astra) followed; the stored title ("The gaps in a grocery barcode…") does not appear in any recorded Explore output, so it was probably edited by the owner (unverified). The writer today would be told to "produce" the instruction text (`31-real-project-storyFacts.txt`).
- **Uncommitted changes:** do not fix it; they make it stronger, because the committed writer received only the title.
- **Smallest fix:** separate `ownerDirection` from `story` in the confirm body and store both; only text that is a story (model-written, or owner-marked as "this is my story") becomes `originalTopic`.

### D6. Confirm fails for ordinary titles
- **Where:** `src/lib/brands/brands.ts:13` `brandSlug` trims hyphens, then slices to 40 characters, so the id can end in "-"; `start.ts` uses it as the project id.
- **Reproduced:** "The serving line that quietly doubles a supplement's real price" → `the-serving-line-that-quietly-doubles-a-` → Confirm returns 400 `id: Invalid`.
- **Smallest fix:** slice before trimming trailing hyphens. Test with that title.

### D7. Sol's scoring lets off-brand stories win
- **Where:** `evaluate-files/scoring.ts` `WEIGHTS`; `docs/reference/12-topic-evaluation.md` brand criterion.
- **Actual:** brand counts 10%; curiosity plus novelty count 40%. The story is judged only through its titles. "General knowledge can belong when that mission includes it" defers to the same widened pillars (D1). The ledger stores only `recommendedId`, not the sheet, so past decisions cannot be audited or recalculated.
- **Smallest fix:** once D1 is settled, make company relevance an eligibility gate on the story (not a 10% weight), and store the parsed sheet in the trace.

### D8. The Master Content Brief is mislabelled and partly lost downstream
- **Where:** `src/lib/projects/research.ts:322` sets `project.objective` to the brief's model-written `centralMessage`; `write-story.ts` presents `objective` as "NOTES FROM THE OWNER". Discoveries never reach any writer (marker absent in every writer request). The brief call gets no brand identity block. Its reply is still parsed as free text (`research.ts:244`), the cause of the one real failed brief.
- **Smallest fix:** label it "APPROVED BRIEF (model-written, owner-approved)"; pass central message, discoveries and limits through one accessor; keep owner notes separate.

### D9. Three writer routes send three different subjects
- **Where:** `src/app/api/director/generate/route.ts:35` uses `p.brief.topic` (title); `writeStory` uses the story; `manualDirectorPrompt` uses the story.
- **Also:** the topic editorial (the one source that says "connect to supplements") never reaches the writer.
- **Smallest fix:** one `productionIntent(project)` used by all three.

### D10. Nothing records what the models were sent
- **Where:** `src/lib/projects/start/trace.ts` callers store outputs and a protocol hash only.
- **Effect:** no historical request can be examined; every past diagnosis, including Cursor's 31,700-character estimate, is a reconstruction.
- **Smallest fix:** store the assembled system and user text (or a content hash plus a copy) per call in the project or studio trace.

**Also noted:** `STUDIO_DIRECTOR_STORY_MODEL=gpt-6.2-sol` is set in `.env.local` but no code reads it; Inspire and Explore run on `gpt-6.2-astra` through `STUDIO_DIRECTOR_TOPICS_MODEL`.

---

## Deletion candidates (no new methodology)

From the Inspire and Explore requests, in order of expected effect:
1. The 05 Precedence sentence that makes labels, price and packaging "not the default".
2. `[PROPOSED]` content pillars (§D.6) from runtime knowledge until the owner confirms them.
3. The duplicated "a fascinating fact may be the whole piece" (keep at most once, or remove).
4. The "Owner direction vs pasted material" section in Inspire (there is no direction) until D3 exists.
5. The Writer's toolbox list (11 items), the Attention checklist and the Emotional experience menu from Inspire. They are process the model does not run at low effort.
6. "Illusion of novelty" and the "change of subject" originality options.
7. The "leave a territory already used" instruction, or limit history to one line per past story.

Keep: factual responsibility, the hard don'ts, the company card, the story-treatment length guidance.

## Simplest architecture for the intended workflow

1. **Understand the company:** one owner-confirmed company card per brand (what it is, who it serves, what every story must connect to, hard don'ts), placed first in every creative request.
2. **Apply writing knowledge:** a short, fixed craft note (one or two paragraphs), not a process.
3. **Write the story:** Create a story takes optional owner direction; the owner edits and confirms the story.
4. **Preserve it:** store owner direction, story and title as separate fields; one `productionIntent` accessor feeds the brief, every writer route and Mode B.
5. **Make the film:** writer → shots → storyboard (unchanged).

Sol judges the story's fit and quality first, titles second, and its sheet is stored.

## Unproven

- Whether Astra writes good Zynava stories once D1, D3 and D4 are fixed. Needs a small paid A/B (current prompt vs. company-card-first vs. pillars removed), only with the owner's OK.
- The exact historical requests (never stored).
- Whether the barcode title was owner-edited.
- Sol's historical scores (sheets not stored).
- The compiled storyboard keyframe prompt (fixture shots had no image recipe, so the dry run skipped them).
- Mode B layers after concept (mock did not return a valid concept).

## Reproduce

From the repository root:

```powershell
npx vitest run --config "C:/Users/oscar/AppData/Local/Temp/claude/s/134229115766/scratchpad/forensic/vitest.forensic.config.mts"
```

It copies `D:\AI-Movie-Studio\_library\brands` to a temp folder, makes no network calls, and writes captures to `scratchpad/forensic/out/`.
