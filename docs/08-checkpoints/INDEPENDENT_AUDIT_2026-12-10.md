# AI PRODUCTION STUDIO — INDEPENDENT ARCHITECTURE, CREATIVE INTELLIGENCE AND PRODUCTION READINESS AUDIT

**Date:** 2026-12-10.

**Lead auditor:** Claude (Opus 5.5).

**Audit team.** Nine specialist agents (01–09) investigated, and an independent red-team challenger (10) reviewed their findings. The lead auditor reconciled the results.

**Mode:** read-only. No source, protocol, configuration, research, actor, media or project file was changed. Nothing was committed. There were no paid model calls and no GPU jobs.

The only new file is this report. It is uncommitted.

---

## 0. What was audited, and the two snapshots

| Item | Verified value |
|---|---|
| Repository | `C:\Users\oscar\AppData\Local\AI-Production-Studio`. The OneDrive path `…\Desktop\Projects\AI-Production-Studio` is a **junction** to the same folder. |
| Branch / commit | `master` @ **`dde23da`** ("Close Start Project structural cleanup with story-first Creative Studio and async guards", 2026-12-10 13:55 −05:00) |
| Production library | **`D:\AI-Movie-Studio\_library`**. The path in the assignment, `D:\AI-Movie-Studio_library`, **does not exist**. |
| Storytelling reference library | `C:\Users\oscar\OneDrive\Desktop\Biznuvita\Story telling rference  folder`. The name has **two spaces** before "folder". It contains 6 files and sits inside the separate Biznuvita repository. |
| Running Studio | `next dev --hostname 127.0.0.1 --port 5000` with `STUDIO_DIST_DIR=.next-5000`, started 13:54:11. A dev server compiles the **current working tree**, so the running Studio is whatever is on disk, not a fixed commit. ComfyUI is on `127.0.0.1:8188`. |

**Cursor edited the repository during the audit.** Two snapshots are therefore distinguished throughout:

- **Snapshot A** is committed `dde23da`, the **audited baseline**. It also produced every recorded output on D:.
- **Snapshot B** is the uncommitted working tree captured at 15:31. It has 33 modified files and 2 untracked scratch scripts: `scripts/_assemble-inspire.mts` and `scripts/probe-zynava-html.mjs`.
  - It rewrites protocols 05 and 12.
  - It makes Explore "three titles for one existing story".
  - It feeds the confirmed story to the Director writer and to Mode B.
  - It changes how research queries are built.
  - B kept changing after 15:31; the porcelain count moved from 35 to 34 lines.

Where B changes a finding, the report says so. **B is unreviewed, uncommitted and has never been exercised by a real paid run.** It is not counted as a fix.

**Evidence labels used below:**
- **[C]** confirmed in code.
- **[R]** reproduced from records on D:.
- **[P]** code-supported potential defect.
- **[H]** hypothesis.
- **[S]** subjective creative judgement.
- **[Pref]** architectural preference.
- **[LV]** the lead auditor personally verified the code or record.

---

## A. Executive summary

**Overall condition.** The engineering foundation is better than the creative results suggest, and **the architecture is fundamentally sound; it does not need a rebuild.** Five strengths stand out:
- One paid-call choke point (`cost/providers.ts` and `cost/ledger.ts`). Agent 04 recomputed all 207 settled charges and every one matches.
- One plan-to-graph production path: resolve, then references, then compiler.
- Hash-pinned approvals and freshness checks.
- Atomic writes for project files.
- 635 passing tests, a clean typecheck, and lint with a single warning.

**What the records show.** The Studio has **never produced a final film.** Across 24 retired projects there are 0 final renders and 0 owner-approved scripts or claims. The only real Master Content Brief call failed. Only one project was ever created through Creative Studio. The software runs, but no end-to-end production has been tried yet.

**What genuinely works.**
- Business-knowledge capture for Zynava, end to end.
- Image, still, talking-clip and B-roll generation, with real outputs on disk.
- Previews: 23 renders with validation.
- The budget guard and cost accounting.
- The async guards on the Start Project page. Both defects you named are **fixed** in committed code.
- Quote-checked research claims.
- Owner-only approval semantics.

**The most serious weaknesses**, in order of how much they threaten real films:

1. **Factual safety: claims have no single authority.**
   - Three code paths write `brief.claims` under three different merge rules.
   - Owner approvals are keyed only by a short id such as `C1`, which the Director and the brief both reuse.
   - Owner approvals can be silently erased. An approval can also land on a sentence the owner never saw, and that sentence then passes the render gate.
2. **Creative intent is lost before the screenplay.**
   - In the committed code, the story the owner confirms never reaches the screenplay writer. Production restarts from a one-line headline.
   - The approved brief's discoveries and comparisons are read by nothing downstream.
3. **The Master Content Brief has never worked.**
   - Its reply format is described only by field names and parsed as free text.
   - The single real call returned the wrong shape and was thrown away.
4. **Creative intelligence is mis-aimed, not under-powered.**
   - The model used is right: Astra writes the stories, Sol evaluates them.
   - The issue is what the models are given:
     - The knowledge dominating the prompt lists *objects*: barcodes, packaging, origins.
     - Storytelling instruction was about 68 words.
     - Memory shows the model its last two full stories, then says repeats are allowed.
     - Headlines are not told to withhold their payoff.
     - Sol's rubric rewards safe, usable facts.
   - The recorded outputs match the owner's complaints exactly.
5. **Re-planning a production leaves the previous plan's shots inside the new edit.**
6. **Tests protect less than they appear to.**
   - The headline async tests check a copy of the logic, not the component.
   - Nothing globally stops a test from writing to production D:.

**Is Astra's creative intelligence properly constructed?** In the committed code, **no.** Snapshot B's protocol rewrite repairs much of the *teaching*. It does not fix the deeper causes:
- the object-list knowledge;
- the memory design;
- zero deliberation;
- the story-to-production hand-off.

B also quietly redefines your workflow, which needs your decision (§C.6).

**Should creative production proceed?**
- **Ideation trials: yes,** after the small Phase 2 prompt changes. They are cheap, at about $0.10–0.13 per Inspire, Explore and Evaluate cycle on Astra and Sol.
- **Publishable films: not yet.** Fix the claims authority, the Master Content Brief and the story hand-off first (Phase 1). Everything after that is a supervised pilot.

**Correct first:** one claims authority, a structured Master Content Brief output, and one "production intent" record that every writer reads. Everything in §J follows from those three.

---

## B. Current architecture (verified map)

### B.1 Entry points

The app has 30 pages and 91 API routes.

```
Creative Studio  "/"  src/components/start-project.tsx (+ start-project-files/)
  ├─ POST /api/projects/inspire        → lib/projects/start/inspire.ts          (job topicInspire → gpt-6.2-astra via env)
  ├─ POST /api/projects/explore        → lib/projects/start/discover.ts         (job topics      → gpt-6.2-astra via env)
  ├─ POST /api/projects/evaluate       → lib/projects/start/evaluate.ts         (job topicEval   → gpt-6.2-sol)
  ├─ POST /api/projects/confirm-topic  → lib/projects/start.ts startProject      (no model; project.json + topic history)
  ├─ POST /api/projects/[id]/research  → lib/projects/research.ts developBrief   (job briefSynth  → gpt-6.2-sol; Tavily optional)
  ├─ POST /api/projects/[id]/brief     → research.ts reviewBrief                (owner)
  └─ POST /api/projects/[id]/claims    → lib/projects/claims.ts reviewClaim     (owner)

Story            /projects/[id]/story
  ├─ /api/projects/[id]/story          → write-story.ts writeStory → director/llm generateDirector   (A1: Terra writer, Luna score, Terra rewrite)
  ├─ /api/director/generate            → generateDirector directly   (third input recipe — see E-P2-07)
  ├─ /api/director/prompt              → director-prompt.ts (manual copy/paste)
  ├─ /api/projects/[id]/director       → director/parse.ts → director/apply.ts      (paste)
  └─ /api/projects/[id]/intelligence   → intelligence/orchestrator.ts (Mode B: Sol concept/story, Terra scenes/shots, Luna review) → apply.ts

Production       storyboard.ts / clip-queue.ts / voice-takes.ts (queues, claimGpu) ; generate.ts (single shot, holdGpu)
                 → production/plan.ts (resolve → references → compiler) → comfy/jobs.ts runWorkflow → ComfyUI :8188
Render           /api/projects/[id]/render → editor/edl.ts → editor/render.ts (ffmpeg, probe, script/claims/media gates)
```

### B.2 Service boundaries

- **Paid calls.** `cost/providers.ts` is the only provider code. Every call goes through `cost/ledger.ts` `guardedCall`, which reserves the worst case, then settles. This is sound.
- **Model routing.** There are **two tables**:
  - `director/llm-files/routing.ts` covers ten Director jobs, each with an environment-variable override.
  - `intelligence/models.ts` `LAYER_MODEL` covers Mode B and has no override.
  - Two literals bypass both tables: `research.ts:234` and `wardrobe/vision.ts:5`. [C]
- **Knowledge loaders.** These are the `start/*-files/brief.ts`, `research-files/brief.ts`, `director/profiles.ts`, `knowledge/cards.ts`, `brands/topic-editorial.ts` and `brands/business-knowledge/*`. All of them read `docs/` through `process.cwd()`.
- **Storage.**
  - `storage/roots.ts` is the only code that decides the library root.
  - Each project has its own folder holding `project.json`, `ai-ledger.jsonl`, `master-brief.{v1,draft,v1.previous}.json` and `intelligence/`.
  - Studio-wide data lives in `_library/ai-ledger/{studio.jsonl, creative-studio.jsonl}`, `_library/brands/<id>/…` and `brands/topic-history.json`.

### B.3 Competing sources of truth

| Responsibility | Competing writers / readers | Effect |
|---|---|---|
| `brief.claims` | `director/apply.ts:130-136`, `research.ts stageClaims:280-291`, `research.ts reviewBrief:310-318`, `claims.ts reviewClaim:26-34`, `store.ts updateProject` (PUT) | Three merge rules, and approval is matched by id only. See E-P1-01. |
| "What story are we making" | `brief.topic` (the headline), `topicDecision.originalTopic` (the story), `master-brief.centralMessage`, `objective` | In A no writer reads the story. In B two readers derive it separately, and `/api/director/generate` still does not read it. |
| What the writer is given | `writeStory`, `director-prompt.ts`, `/api/director/generate` | Three different input recipes for one writer. |
| Model choice | `routing.ts`, `intelligence/models.ts`, two literals | The env override cannot reach Mode B. |
| Creative history | `topic-history.json`, project `brief.topic`, and `creative-studio.jsonl`, which is a trace that is **read back into the Inspire prompt** | One bad trace line silently empties the prompt's history. |
| Traces | `studio.jsonl` (cost only), `creative-studio.jsonl` (content only), Mode B `history.jsonl` | No shared call id; prompts are not recorded. |

### B.4 Orchestrator-plus-folder pattern

**Where it helps.** Keep this pattern in:
- `director/llm.ts` + `llm-files/`, where `routing.ts` is one table with a load-time completeness check;
- `research.ts` + `research-files/`, a real coordinator over pure specialists;
- `suggest.ts` + `suggest/`;
- the `start/*-files/{brief,contract,scoring}` split, which is consistent and easy to test.

**Where it hurts:**
- **`projects/start.ts`.** It mixes a 15-symbol re-export facade with real creation logic. Routes and components bypass it. The word "start" names four different things.
- **`business-knowledge.ts`.** It is a pure barrel that half of its consumers bypass, and it sits inside a runtime import cycle: `director/profiles.ts` → `business-knowledge` → `parse.ts` → `profiles.mdSection`.
- **Decision memory.** It is split between a browser-only module under `lib/` and a component helper.

**Verdict.** Keep the pattern where a coordinator has real logic. Stop creating facades that hold none. **Do not split further by line count.**

---

## C. Creative intelligence assessment

### C.1 How a story, headlines and a recommendation are actually made (A)

1. **Inspire** ([inspire-files/brief.ts:9-41](../../src/lib/projects/start/inspire-files/brief.ts)). [LV]
   - **System message, in order:**
     - transport: "write one engaging story concept…", "about 200–350 words", JSON `{"concept"}`;
     - protocol 05 "Creative judgment" plus factual responsibility (about 4,900 characters);
     - brand identity (saved profile, tone "label-first");
     - brand topic editorial;
     - **the whole approved Section D** (12,574 characters, about 57% of the prompt).
   - **User message:** prior work. That is up to 12 confirmed topics, project topics, **the last 2 full Inspire stories** and **the last 2 Explore sets**, then "Write one fresh story… A recent suggestion is not a banned subject."
   - **Call settings:** `max_output_tokens 2000`, effort `low`, no examples ([routing.ts:67](../../src/lib/director/llm-files/routing.ts)).
   - **Parse:** at least 400 characters ([text.ts:13](../../src/lib/projects/start/text.ts)).
2. **Explore** ([discover-files/brief.ts:62-102](../../src/lib/projects/start/discover-files/brief.ts)). [LV]
   - **System message:** the same knowledge, plus "three headline-level story angles… different discoveries inside that story". The full story is supplied unmodified, up to 12,000 characters.
   - **Memory:** confirmed topics only. Explore never sees its own recent suggestions.
3. **Evaluate** ([evaluate.ts](../../src/lib/projects/start/evaluate.ts)).
   - **System message:** protocol 12 only. **Sol never receives protocol 05**, the craft guidance Astra was told to follow.
   - **User message:** brand, editorial, Section D, the story and the three lines.
   - **Scoring:** code computes the weighted score — curiosity 25, audience 20, engagement 20, novelty 15, value 10, brand 10.
4. **Confirm.**
   - `brief.topic` becomes the selected headline, and `topicDecision.originalTopic` becomes the story ([start.ts:166-169](../../src/lib/projects/start.ts)). [LV]
   - The story reaches the research brief.
   - **The story does not reach the screenplay writer.** [write-story.ts:36-38](../../src/lib/projects/write-story.ts) sends only `brief.topic`. [LV]

### C.2 What the recorded outputs show

This is an independent editorial judgement, not Sol's scores. [R][S]

The record holds 5 Inspire outputs, 13 Explore sets (39 lines) and 14 Sol recommendations, all on D:.

- **Four of five Inspire outputs are instructions, not stories.** They are 19–29-word imperatives written by older code before the 400-character rule. Example: *"Trace a familiar supplement ingredient back to its unlikely starting material…"*.
  - Two of them share **the same premise 49 seconds apart**: sheep's-wool vitamin D3. The second call saw the first in its own prompt.
- **The one real story (223 words, written by A)** is about the missing "vitamin B8".
  - **Strengths:** it opens in a recognisable moment, has a two-step line of discovery and pays off its question.
  - **Weaknesses:** it is competent but unmemorable. It has no character, stakes or feeling. Its premise was recycled from the Studio's own earlier Explore output, "B vitamins skip from B3 to B5…", which had appeared twice and then dropped out of the two-item memory window.
- **Explore, 39 lines, by type:**
  - packaging or manufacturing: 12 (barcode 4);
  - label or shopping how-to: 7;
  - measurement or settling: 5;
  - vitamin naming: 5;
  - general trivia: 7;
  - ingredient origin: 3.
- **15 of the 21 lines produced from a broad brief have no connection to supplements:** salt on grapefruit, milk-jug dimples, spoons feeling cold, coffee-bag valves, the first barcode scan.
- **Sets built from a single story are three facets of one fact.** Example: *"A cutaway shows why a push-and-turn vitamin cap spins…"* next to *"…their sloped teeth catch in one direction…"*.
- **29 of the 30 Astra and Sol headlines state their own answer**, for example "B skips from B3 to B5 *because*…". The one open question in the record, "Why do eight B vitamins have numbers that reach B12?", is the line Sol picked.
- **Sol's picks:** 6 trivia, 3 label, 2 packaging, 1 origin, 1 measurement, 1 open question. In the earlier comparison run, a pure label instruction scored 97/100.

Each complaint in the assignment maps to recorded evidence:

| Complaint | Evidence |
|---|---|
| Repetitive topics | Barcode in 4 of 5 consecutive broad sets |
| Ingredient-origin stories | 3 of 5 Inspire outputs |
| Packaging | 12 of 39 Explore lines |
| Trivia | 15 of 21 lines from a broad brief |
| Three variations of one fact | Every single-source set |
| High-scoring but dull | The 97/100 label instruction |
| Instructions instead of stories | 4 of 5 Inspire outputs |

### C.3 Root causes, ranked

| # | Cause | Evidence | Class |
|---|---|---|---|
| 1 | **The knowledge names objects, not mechanisms.** Section D's "Angle families: Barcodes, packaging materials, typography, containers" and "Origins of familiar objects"; protocol 05 also names "ingredient origins, packaging, manufacturing, price" (B still does); brand tone "label-first" | Approved report on D:; output counts | [R] outputs; causal [H], strongly supported |
| 2 | **The memory design causes anchoring.** Inspire sees two *full* prior stories (a template to imitate) and is told repeats are allowed; Explore sees none of its own suggestions; anything outside the two-item window becomes available again | Same premise twice in 49 s; barcode 4 of 5; B-vitamin story recycled | [C][R] |
| 3 | **No deliberation.** Effort `low`. Billed output tokens equal the visible text: Inspire 253–308 tokens for the story, Explore ≤109 tokens for three headlines | Ledger; output includes reasoning tokens | [R]. Effect on quality [H] |
| 4 | **Headline craft was never taught to Explore.** The "do not give away the payoff" rule lives in protocols 11 and 02, which Explore never receives | 29 of 30 headlines state their answer | [C][R] |
| 5 | **Sol's rubric rewards utility and safety.** "Engagement = something concrete to repeat", "value = a distinction you can use", no story criterion, no protocol 05 | 97/100 label instruction; 6 of 12 trivia picks | [C][R][S] |
| 6 | **Inspire and Explore contradict each other (A).** Inspire must "include one unexpected discovery"; Explore must find three *different* discoveries inside that story | Facet-sets | [C] |
| 7 | **The storytelling teaching was thin (A).** About 68 words of story craft in a prompt of about 22,000 characters; protocols 01, 02 and 11 never sent | Prompt reconstruction | [C] |
| 8 | **Safety rules leave only "safe" subjects.** The health restrictions are correct, but "choose a duller but honest angle" plus a label-oriented toolbox steer ideas toward packaging and labels (B removes both) | Label how-to sets | [C]; causal [H] |
| 9 | **A length threshold decides what counts as a story (A).** Any direction of 400 characters or more, including the default company assignment, is labelled "STORY CONCEPT" | text.ts:13 | [C] (B removes this) |

**Not a cause.** The choice of model is not the problem. The assignments match your intent: Inspire and Explore run on `gpt-6.2-astra` (via `STUDIO_DIRECTOR_TOPICS_MODEL`), and Evaluate and the Master Content Brief run on `gpt-6.2-sol`. All of this is confirmed from ledger model ids.

**One caveat.** In committed code, Inspire's default model is `gpt-6-luna`, and it reaches Astra only through an environment variable it shares with Explore and project naming (§D).

### C.4 Storytelling education: what actually reaches the model (A, as sent)

Key: S = specific, G = generic, – = absent.

| Principle | Inspire | Explore | Evaluate | B |
|---|---|---|---|---|
| Audience psychology | G | G | S | Inspire S |
| Human connection | G | G | – | S |
| Anticipation | G | – | – | S |
| Curiosity | G | G | S | S, payoff-aware |
| Surprise | G | G | S | S |
| Narrative progression / cause and consequence | S (one sentence) | – | – | S |
| Context and conflict | context G, conflict – | – | – | S |
| Emotional involvement | – | – | – | S |
| Line of discovery | – | G | – | G (as a lens) |
| Unexpected revelation | G | G | – | S |
| Memorable payoff | G | – | G | S |
| Originality | G (undercut by "duller but honest") | G | G | S |
| Headline craft | n/a | – | – | S |

**What the distillation captured.** Comparing the original reference library (6 files) with the Studio's permanent knowledge, these were captured accurately:
- but/therefore and cause-and-effect;
- ending first;
- subject before surprise;
- each of narration, on-screen text and visual having its own job;
- banned teaser openers;
- retellability;
- the ethical hook model;
- safe health wording.

**What is missing or weak.** B closes many of these, but only for Inspire and Explore. The screenplay writer, Mode B and the headline job still lack them:
- ebb and flow of intensity;
- "painting a picture";
- timing of the decisive detail;
- the storyteller's purpose per piece;
- sentence rhythm in Mode B (its `voice` knowledge card is never selected);
- headline craft: challenge a held belief, front-load words before mobile truncation, keep title and first frame consistent.

### C.5 Is the story-first / headline-second workflow sound?

**In principle, yes.** The story is the right unit of creative choice.

The committed implementation has two problems:
- It asks the same creative question twice and contradicts itself. When the Topic field is empty, Explore invents premises from a default assignment, the same job as Inspire. When a story is supplied, Explore must find three discoveries in a story told to contain one.
- Each call should make a distinct contribution:
  - Inspire invents.
  - Explore packages and names what is researchable.
  - Sol judges whether the *story* is worth producing and which title sells it.

  Today Sol mostly ranks three restatements of one fact.

### C.6 Owner decision required: snapshot B redefines Explore

Snapshot B rewrites Explore as *"three titles for one existing story… not three topics and not three discoveries. Do not change the premise."*

- **For B.** It removes the contradiction, it matches how good shorts work (one idea, one payoff), and the recorded "facet" sets are exactly what the old design produced.
- **Against B.** It departs from your stated step 3 ("three compelling, meaningfully distinct headline-level angles"). All divergence then rests on Inspire, the step with the anchoring and deliberation problems. Sol is reduced to choosing packaging.
- **Recommendation.** Accept B's titles-for-one-story design, and make the variety come from Inspire, not from Explore:
  - Explore also returns one `researchQuestion` (§C.8).
  - Sol's job becomes "is this story worth producing, what is weak, which title is best" rather than ranking near-duplicates.
  - Variety comes from re-inspiring (each Inspire click is one candidate story) with the anchoring fixed.

  This keeps three calls, each with a distinct contribution, and adds none. **Your decision;** see the question in §L.

### C.7 Factual safeguards

- **Against fabrication: they work.** No recorded output invents a study, number or retailer.
- **They over-suppress.** In A, "choose a duller but honest angle" and Sol's source-drift gate marked *researchable questions* ineligible, even though protocol 05 correctly allows "a question research can answer".
- **B improves this:** "change the lens", fictional people allowed, and a "factual credibility" label kept separate from "creative weakness".
- **B introduces one new risk:** the Inspire story, which no source has verified, is now handed to the writer as **"APPROVED STORY"** inside "APPROVED FACTS / ASSETS", with no "creative guidance, not verified evidence" caveat (E-P2-14).

### C.8 Special investigation: Master Content Brief research queries

**What the code does.**
- **A** ([retrieval.ts:20-46](../../src/lib/projects/research-files/retrieval.ts)) takes the selected headline plus **the first story sentence of 40 characters or more**. Nothing relates that sentence to the headline. [LV]
- **B** picks the sentence with the most content-word overlap with the headline.

**Worked examples** (Agent 09; real story from D:):

| Selected headline | A query subject | B query subject |
|---|---|---|
| "If you scan a multivitamin label for B7 and B9… biotin is B7" | "You're looking for vitamin **B8** on a multivitamin label" | **same.** The real facts, "Biotin is B7." and "Folate is B9.", are under 40 characters and are dropped |
| "Before vitamin B had a number…" | B8 opening | the correct history sentence ✔ |
| Owner's meta-instruction project (barcode) | "Create an interesting and entertaining educational topic…" | "Prioritize education, entertainment…" |

"Vitamin B8" is a marketing label for inositol. Querying it pulls in low-quality supplement pages.

**B's overlap method fails in predictable ways:**
- B's own new title rule says titles must withhold the payoff, so the title shares words with the *setup*, not the fact. In a synthetic pineapple example, the emotional Thanksgiving opening wins.
- Synonyms score zero.
- Tokens of three characters or fewer are discarded, so **B12, D3, UPC and FDA vanish**.
- Ties go to the opening sentence.

**Other checks:**
- **Story preservation:** good. The full story is stored.
- **Attribution:** good. URL, retrieval time, excerpt hash and freshness are kept.
- **Claims:** quote-checked against stored excerpts.
- **Discoveries labelled `from_source`:** only need a source id, not a quote.
- **Source quality:** no domain preference or allowlist; Tavily returns at most 3 results.

**Smallest correction, with no new model call.**
- Add one field to the existing Explore JSON: `researchQuestion` ("the checkable factual premise this story depends on").
- Store it in `topicDecision`, and show it editable as "Will search for: …" before "Also read public sources".
- Build both queries from it.
- Fallback: B's overlap only when the score is 2 or more and digit tokens are kept; otherwise **the title alone**, never "sentence 2" and never an arbitrary opening.

**Regression tests:**
- the B7/B9 headline never produces "B8";
- the meta-instruction never reaches a query;
- the pineapple case contains "bromelain" when a `researchQuestion` exists.

---

## D. Knowledge and model-routing assessment

### D.1 Actual model map

From ledger model ids, not UI labels:

| Job | Env var | Code default | **Recorded** | Cap / effort | Calls · cost |
|---|---|---|---|---|---|
| Inspire `topicInspire` | `STUDIO_DIRECTOR_TOPICS_MODEL` (**shared**) | gpt-6-luna | **gpt-6.2-astra** (8/8) | 2,000 / low | 8 · $0.347 |
| Explore `topics` | same | gpt-6-luna | luna 14 → sol 3 → **astra 10** | 6,000 / low | $0.43 total |
| Evaluate `topicEval` | `…_TOPIC_EVAL_MODEL` | gpt-6.2-sol | **gpt-6.2-sol** (33/33) | 4,000 / low | $0.425 |
| MCB `briefSynth` | `…_BRIEF_MODEL` | gpt-6.2-sol | **gpt-6.2-sol** (1) | 8,000 / low | $0.013 (failed parse) |
| Research assignment | `…_RESEARCH_ASSIGN_MODEL` | sol | sol (2) | 12,000 / low | $0.089 |
| Writer (A1) | `STUDIO_DIRECTOR_MODEL` | gpt-6.1-terra | none recorded | 32,000 / medium | — |
| Mode B layers | none (`LAYER_MODEL` hard-coded) | sol / terra / luna | 1 unsettled reservation | per task | — |

**Totals.**
- All spending to date is **$1.33**. Creative Studio accounts for $1.205 (91%), all of it in studio scope, *outside* the per-video $0.50 / $1.00 budget.
- One A-era Inspire, Explore and Evaluate cycle costs about **$0.10**. In B the cycle costs about **$0.13**, because the prompts are 24–40% larger.
- No Gemini calls have been made. If OpenAI is disabled, all ten jobs **silently** fall back to one Gemini model (routing.ts:104-110).

### D.2 What each model receives

These prompts are **reconstructed from code**, because no request text is recorded anywhere. Agent 04 matched the reconstructions to the ledger's input-size estimates (7,575 vs 7,570 for Inspire; 8,494 vs 8,472 for Explore) and to the recorded Evaluate system hash.

| Call | System message (order) | User message | Size |
|---|---|---|---|
| Inspire | transport · 05 judgment + facts · brand identity · editorial · Section D | prior work (2 full stories, 2 Explore sets, confirmed topics) · task | ~22.8k chars; 4,173 tokens recorded |
| Explore | transport · 05 judgment + three-topic method + facts · identity · editorial · Section D | used topics · story · untrusted-material note | ~25.5k chars; 4,692 tokens |
| Evaluate | protocol 12 | identity · editorial · Section D · used topics · story · three lines | ~22.7k chars; 4,313 tokens |
| MCB | protocol 13 + JSON field list | topic · story · three lines · Sol's pick · "restrictions" (editorial + Section D) · untrusted sources (≤4 × 8k) | 21.5k–55k chars |

### D.3 Knowledge problems

| ID | Finding | Class |
|---|---|---|
| K1 | **Protocol 13 (research method) is Zynava-specific** ("front of the bottle", "serving line", "standing in an aisle") but is sent to every brand. [LV] | [C] |
| K2 | **Biznuvita is wired as a health brand.** It is in `HEALTH_BRANDS` ([profiles.ts:31](../../src/lib/director/profiles.ts)), and its default identity reads "Health and wellness education brand". Smart Repayouts' default is "repayments and getting money back", not structured settlements. Neither brand has a saved profile, so these defaults reach prompts. **There are no finance subject rules at all.** [LV] | [C] |
| K3 | The MCB's "Brand restrictions" omit the profile's *don't* rules (for example, "No guaranteed returns") and mislabel creative pillars as restrictions (`research.ts:215-217`). | [C] |
| K4 | The approved brief's discoveries, comparisons, before/after, limits and engagement fields reach **no** downstream model (`reviewBrief` copies only audience, takeaway, disclaimer and claims). | [C] |
| K5 | Cinematic fiction has no knowledge path. Inspire requires an approved *business* research report (`inspire/route.ts:20`), so The Last Guardian cannot use Creative Studio. | [C] |
| K6 | Approved business research is activated as a whole document while its own checklist shows "0 of 11 reviewed". Its `[PROPOSED]`/`[INFERENCE]` items are active, and the model is never told how to treat those tags. | [C] |
| K7 | The headline job receives production instructions ("MAX CUT 3", camera, "cut under 3 seconds") labelled "highest priority". That route currently has no UI caller. | [C] |
| K8 | Mode B sends the same rules block (profile, cut limits and 12.6k of knowledge) to concept, scenes and shots alike. The `voice` card matches no task; the Luna review has about 120 characters of card budget to spare. | [C] |
| K9 | Brand isolation of *company* knowledge is sound: folders per `brandId`, plus exact `## BRAND <id>` sections. The leaks come from universal files that contain Zynava material (05 in A, 13, 11 examples) and from the `HEALTH_BRANDS` default. | [C] |

**Business-intelligence lifecycle.**
- Replace, remove and restore are safe *in sequence*: approved research is never deleted before its replacement is written, and removal archives first.
- They are not safe *under failure*:
  - writes use plain `writeFile`, not an atomic write;
  - `reportSha256` is never verified on read;
  - there is a single "previous" slot.
- Today `approved.md` and `previous.md` are **byte-identical**, so the 2026-12-09 snapshot is the only independent copy of Zynava's approved research. Protect it.

### D.4 Routing and execution problems

| ID | Finding | Class |
|---|---|---|
| R1 | **Truncation is invisible.** `providers.ts` never reads `status: "incomplete"`. OpenAI documents that `max_output_tokens` includes reasoning, and that a capped reply comes back `incomplete` and is still billed. A cut reply surfaces as "invalid", or as a cut first line for title jobs. No call has hit its cap yet. | [C] |
| R2 | **Inspire shares its env var** with Explore and with project naming. They cannot be tuned separately, and if the var is unset they silently revert to Luna. The UI never shows the model actually used. Labels still say "Luna and Sol". | [C] |
| R3 | **No cumulative cap on Creative Studio spending.** Studio scope is checked per call only. | [R] |
| R4 | **Prompt caching never hits on Astra or Sol.** Cached input is 0 on all 54 calls, including byte-identical repeats; Luna caches normally. About 92% of each prompt is a stable prefix. | [H] (needs one controlled test) |
| R5 | A missing reasoning-token field is recorded as `0` (`providers.ts:43`). The output-token arithmetic in §C.3 does not depend on that field. | [C] |
| R6 | A paid Sol evaluation can be repeated for identical inputs; this happened at 22:18 and 22:21 on 12-09. A paid Explore result is discarded if Inspire returns while Explore is running. | [R][C] |

---

## E. Confirmed defects (severity order)

Each entry gives the finding, where it is, how to reproduce it, the smallest fix and the regression test.

### P1 — major correctness or production blocker

**E-P1-01. Claim approvals are keyed by a short id, and three writers merge claims differently.** [C][LV]

*Where:*
- `director/apply.ts:130-136`;
- `research.ts` `stageClaims` 280-291 and `reviewBrief` 310-318;
- `claims.ts:26-34`;
- `research-brief.tsx:81`;
- `store.ts` `updateProject` (via `PUT /api/projects/[id]`).

*What happens:*
- (a) An unlocked Director, A1 or Mode B apply, or any research re-run, **replaces every claim**, erasing owner approvals silently.
- (b) The brief and the Director both number claims C1, C2…. The brief panel posts the brief's id, but `reviewClaim` approves whatever sentence the *project* holds under that id. So the owner can verify text they never saw.
- (c) With the brief locked, a pasted claim whose id collides with an owner claim is **dropped**, while the shot still cites `C1`. The render gate then passes the model's new sentence under the owner's old approval. `apply.test.ts:257` asserts the owner claim survives but never checks the shot.
- (d) The raw plan editor's PUT can write `verified:true, provenance:"owner"` directly.

*Reproduction:*
1. Approve brief claim C1 with text X.
2. Run "Write the story". The Director's C1 has text Y, and a shot cites C1.
3. Run `claimChecks`: it passes.

*Fix:* one `mergeClaims(current, incoming)` used by all three writers. It always keeps owner claims, gives a colliding incoming claim a new id and remaps that paste's shot references. Store `textSha256` at approval and require it in `claimChecks`. `reviewClaim` takes the expected text and refuses a mismatch. PUT copies `verified` and `provenance` from the stored claim.

*Tests:* the reproduction above must fail the gate; an owner claim survives a re-run and an unlocked paste; a PUT carrying `provenance:"owner"` is stored as `proposed`.

*Note:* model self-verification itself is **fixed**. Pasted claims are always stored `verified:false`.

**E-P1-02. The Master Content Brief step has never produced a usable brief.** [R][C]

*Where:*
- the JSON contract in `13-research-brief.md:53` is field names only, with no types or example;
- `research.ts:244` parses free text with `CreativeSchema.parse(JSON.parse(text))`.

*Evidence:* the single real call (Sol, $0.013, 847 output tokens) returned valid JSON with `audience` as an object and `engagement` as a string. The brief was saved `incomplete`, the note shown to the owner is a raw zod error, and the model's reply was discarded.

*Fix:* call `briefSynth` through the existing `openAiStructured` (already used by Mode B) with a strict JSON Schema derived from `CreativeSchema`. Save the raw reply and show a readable note on failure.

*Test:* a stub returning the recorded wrong-shape JSON produces a readable note, and the request carries `text.format.type = "json_schema"`.

**E-P1-03. The confirmed story and the approved brief do not reach the screenplay.** [C][LV]

*Where:*
- `write-story.ts:36-38` and `director-prompt.ts:17`: the subject is `brief.topic`, the headline;
- `orchestrator.ts:107-110` (`planContext`): no story;
- `reviewBrief`: copies four fields only.

*Effect:* the owner chooses a 200–350-word story and the writer receives one line. Up to six model hand-offs then reinvent the premise.

*B:* B adds the story to `writeStory`, `director-prompt` and the Mode B concept and story tasks. It does **not** add it to `/api/director/generate`. It derives the story in two places and still drops the brief body.

*Fix:* one `productionIntent(project)` accessor returning title, story (labelled "creative guidance, not verified evidence"), the approved brief's central message, discoveries, comparisons and limits, and the owner-verified claims. Use it in all three writer routes and in `planContext`.

*Test:* one route-level test with a 1,500-character story ending in a sentinel. Assert the sentinel reaches the Explore prompt, Sol's prompt, `project.json`, the briefSynth prompt, both Director paths and the Mode B concept input.

**E-P1-04. Re-planning leaves the previous plan's shots in the new edit.** [C]

*Where:*
- `apply.ts:159-165`: shots not in the new plan are kept and moved to the end;
- `shots.ts:24-28`: the derived edit plays every non-master shot;
- Mode B sets `cuts:null`, so old explicit cuts persist.

`orchestrator.test.ts:233` asserts this ordering.

*Effect:* after a second plan, the film contains scenes from the first, and Progress demands clips for orphan shots.

*Fix:* mark kept shots `role:"retired"`, exclude them from `effectiveCuts`, and drop cuts that reference retired shots.

*Test:* apply v1, then v2 with new ids; the EDL contains only v2 shots.

**E-P1-05. Test isolation from production D: is opt-in.** [C]

*Where:* `vitest.config.ts` has no `setupFiles`, and `libraryRoot()` defaults to `D:\AI-Movie-Studio` ([roots.ts:39-41](../../src/lib/storage/roots.ts)). Each describe block must remember to call `useTempLibrary()`.

*Status:* no current leak. All 124 test files were checked, and D: showed no writes during the runs. One future test written without that call would write into the production library.

*Fix:* a vitest setup file that points the library and history roots at a temp directory, deletes provider keys, makes un-mocked `fetch` reject, and adds a hard guard so `libraryRoot()` throws under `VITEST` if it resolves to production.

*Test:* the guard throws when the setup is bypassed.

### P2 — significant weakness

| ID | Finding | Where | Smallest fix | Test |
|---|---|---|---|---|
| E-P2-01 | **The final render does not check that what is heard is the approved script.** Voice-over lines (`speaker:null`) have no generation path. A take approved for old wording stays approved after the line is edited, because the clip hash pins audio bytes, not text. [P] | `voice-takes.ts:97`, `render.ts:99-100` | EDL gate: every narrated line has placed audio whose recorded text equals the current line. Extend voice takes to voice-over. | Edit a line after take approval, re-approve the script: the render is refused. |
| E-P2-02 | **A failed synthesis overwrites a pending brief.** The model being off, a budget refusal or a parse failure all write a blank `incomplete` brief over a `pending_review` one. [C][LV] | `research.ts:233-247` → `saveBrief:81-86` | Apply `keepCompleted` on those paths. | Pending brief plus a throwing chat leaves the file unchanged. |
| E-P2-03 | **The GPU lock can admit two jobs.** While any queue (storyboard, clips, voices) holds the lock, any direct job on *any* project is admitted with a no-op release. Synchronous `execFileSync(powershell)` also blocks the server's event loop. [C][LV] | `gpu-lock.ts:129-147, 36, 74` | The queue passes a token; nest only when the token matches. Cache the process start time. | `claimGpu("voices p1")` then `holdGpu("generate p2/s1")` throws. |
| E-P2-04 | **The async regression tests test a copy.** `workflow-guards.test.ts` re-implements the handlers. Agent 05 deleted the guard lines from a scratch copy of the component and all 14 tests still passed. The copy has already drifted (`key !== topicKey` at `start-project.tsx:359` compares two values from one render, so it is always false). [C] | `workflow-guards.test.ts:41-122` | Move the guarded request flow into a module the component imports and test that, or add jsdom with React Testing Library. | Mutation: deleting a guard fails a test. |
| E-P2-05 | **The creative memory causes anchoring** (§C.3 #2). [C][R] | `used-topics.ts:79-123`, `inspire-files/brief.ts:41` | Replace the two full texts with a one-line "territories used" list of about 10 items (subject plus discovery). Delete "a recent suggestion is not a banned subject". Give Explore the same list. | Assembled prompt contains ≤10 one-line items and no prior full story. |
| E-P2-06 | **Headlines are not taught to withhold the payoff (A); Sol never sees protocol 05.** [C][R] | discover brief; evaluate brief | B adds the rule. Keep it, and send Sol the same 05 title section. | Prompt-assembly marker test. |
| E-P2-07 | **Three writer entry points build different inputs.** `/api/director/generate` sends the headline only, without `storyFacts`. B widens the gap. [C] | `director/generate/route.ts:33-38` | Covered by the E-P1-03 accessor. | Covered by the E-P1-03 sentinel test. |
| E-P2-08 | **Brand defaults are wrong for three of four businesses, and there are no finance rules** (K2). Protocol 13 is supplement-specific (K1). [C][LV] | `brands.ts:103-104`, `profiles.ts:31`, `PROFILES.md`, `13-research-brief.md` | Remove `biznuvita` from `HEALTH_BRANDS`, correct the draft identities, add `RULES finance-and-claims`, make 13 brand-neutral and move the Zynava examples to Zynava's editorial. | Biznuvita context `health === false`; a non-Zynava research prompt has no "bottle", "label" or "aisle". |
| E-P2-09 | **Research queries miss the factual premise** (§C.8). [C][LV] | `retrieval.ts:20-46` | `researchQuestion` field in Explore; title-only fallback. | §C.8 tests. |
| E-P2-10 | **The business-research store is not crash-safe**, and approval is weak. Plain writes, no SHA check, one previous slot, a `brands.json` read error swallowed into `{}` (the next save can overwrite every other profile), approval defaults to "Owner" with no automated-reviewer guard. [C] | `business-knowledge/store.ts`, `brands/store.ts:11-17`, `api/brands/[id]/research/route.ts:69` | Atomic writes, verify the SHA on read, timestamped previous files, rethrow anything except ENOENT, require a named reviewer. | Corrupted approved file reports an integrity error; corrupt `brands.json` plus one save throws instead of overwriting. |
| E-P2-11 | **Mode B makes itself stale.** Fields a task owns (topic, audience, takeaway, claims) are part of that task's input hash, so every apply marks the plan stale and a re-run re-reads its own output as the brief. [P] | `orchestrator.ts:110`, `apply.ts:194-199` | Exclude owned fields from the task's own input, or hash the pre-apply brief. | Run, apply, then check task states: all fresh. |
| E-P2-12 | **Claim gate gaps** [P]: the gate reads `shot.claimIds` only, and Mode B drops line-level claims (`orchestrator.ts:320`). A voice-over line making a claim on a B-roll shot passes. | `script-review.ts:27-31` | Union line claims into the shots that carry the line. | Line L2 cites C3; shot without C3 still fails until C3 is approved. |
| E-P2-13 | **Production-plan drift.** [C] (a) The A1 paste overwrites the project's fps and max cut: the recorded run wrote 30 fps / 6 s into a 24 fps / 3 s project. (b) Scene masters are queued for clips and counted in readiness. (c) The Draft pacing step resets an approved screenplay. | `apply.ts:186-192`, `clip-queue.ts:30-41`, `dialogue.ts:48-62` | Keep the existing format; skip `scene-master` in the clip plan; return early when the script is approved. | One test each. |
| E-P2-14 | **(B) The unverified story is labelled "APPROVED STORY" among "APPROVED FACTS".** [C] | B `write-story.ts storyFacts` | Add the "creative guidance, not verified evidence" caveat (part of E-P1-03). | Writer message contains the caveat. |
| E-P2-15 | **No owner approval of the final film.** A "final" is any render whose automated gates pass. [C] | `render.ts:100-137` | `renders[n].approval` pinned to the file hash. | Render step is incomplete until approved. |
| E-P2-16 | **Cross-site POST protection is missing.** No Origin check, and `request.json()` accepts `text/plain`. A malicious page open in your browser could trigger paid runs or approvals (it would need a project id for approvals). [P] | all POST routes | A small `proxy.ts` that rejects a foreign Origin on non-GET requests. | POST with `Origin: https://evil.example` returns 403. |
| E-P2-17 | **Brand ids are never validated before filesystem use.** Project ids are (`assertSafeId`); brand ids reach `path.join(brandsRoot(), brandId)` unvalidated, and `listBrands([brandId])` admits any id. [P][LV] | `business-knowledge/paths.ts:12-14`, `topic-editorial.ts`, onboarding paths | `assertSafeId` in `brandDir`, and require that routes receive known brand ids. | `..%2F..%2Fx` returns 400. |
| E-P2-18 | **Owner decisions on claims are lost during a research re-run.** The claim buttons stay enabled while a run is in flight. [C] | `research-brief.tsx`, `stageClaims` | Covered by E-P1-01; disable the buttons while busy. | Covered by E-P1-01. |

### P3 — minor (selected; full lists in agent notes)

- **Truncation:** not detected (R1). There is no "truncated" failure reason.
- **Library approvals:** approving a new actor angle or location plate re-routes reference slots and makes approved stills stale.
- **Lip-sync check:** the talking-clip mouth check retries automatically. This contradicts "automated checks never remake", although it is documented.
- **SSRF:** gaps remain: IPv4-mapped IPv6, DNS rebinding, http allowed. Each URL comes only from the owner.
- **Untrusted-source fences:** they can be spoofed inside page text.
- **`from_source` discoveries:** they are not quote-checked.
- **Concurrent writes:** `project.json` and `topic-history.json` have no write lock (millisecond windows). `createProject` has a check-then-rename window.
- **Partial creation:** a confirm interrupted between writing `project.json` and writing topic history leaves no history row. The retry with the same decision id does not repair it.
- **UI state:**
  - `researchBusy` is not reset when the owner picks another headline.
  - Inspire does not disable Explore or Confirm.
  - Restoring a session never checks that the project still exists.
- **Uploads:** no byte cap.
- **Creative trace:** read back into prompts; one bad line empties the history; no join key with the ledger (see §B.3).
- **Model labels:** the UI shows the wrong model names, and `result.model` is never displayed.
- **Runtime import cycle:** `profiles` → `business-knowledge` → `parse` → `profiles`.
- **Duplicated code:** ten copies of the `/\{[\s\S]*\}/` JSON extraction. Budget-refusal messages are classified with a regex.

---

## F. Potential failure scenarios (what will most likely bite the first real production)

| Scenario | Why | Likelihood | Severity |
|---|---|---|---|
| Owner verifies brief claims, then clicks "Write the story". Approvals vanish or attach to different sentences. | E-P1-01 | **High:** this is the normal order of work | High (factual safety) |
| The writer ignores the story the owner chose and writes from the headline. | E-P1-03 (A) | **Certain** in A | High (creative intent) |
| The Master Content Brief fails again with an unreadable zod error, and each retry is paid. | E-P1-02 | **High** | Blocks the brief |
| Owner re-plans after watching a preview; the old shots stay in the edit. | E-P1-04 | **High** for any iteration | High |
| Owner edits a line after the voice take is approved; the final plays the old audio. | E-P2-01 | Medium | High (published error) |
| Voices queue running, owner clicks Generate on another project, and two GPU jobs collide (OOM or a failed job). | E-P2-03 | Medium | Medium |
| Inspire returns while Explore is running; the paid Explore result is discarded and the field changes silently. | P3 | Medium | Low |
| `brands.json` read fails mid-rename; knowledge silently switches off; the next save overwrites other profiles. | E-P2-10 | Low | High |
| Raising Inspire's effort without raising the cap: the reply truncates and is reported as "invalid". | R1 | Medium (if tuned) | Medium |
| Biznuvita onboarding: health footer and supplement-label research method applied to a tech brand. | E-P2-08 | **Certain** when Biznuvita starts | Medium |
| A dev-server restart mid-call | Handled: durable decision-id scan, flags cleared | — | — |
| Switching company or editing the story mid-request | Handled: generation counters and snapshots | — | — |

---

## G. Technical debt register

| Item | Evidence | Action |
|---|---|---|
| Legacy headline-first creation: `/api/projects/start`, the headline-required branch in `start.ts:104-125`, `suggestTitle`, `setProjectHeadline` | No caller in UI, scripts or components; `confirm-topic` replaced it | **Delete** after confirming no outside caller. Keep `start/headline.ts` and the `headlines` job (planned). |
| `/api/projects/headline` | No UI caller; documented as "not wired" | Keep (planned); fix K7 before wiring it. |
| `components/add-brand.tsx`, `app/planned/[module]/page.tsx` | Unused since 061b8fc; nothing links to the page | **Delete** |
| About 13 exports with zero importers: `comfy/client uploadImage`, `firstOutputImage`; `storage/paths defaultActorsRoot`; `library/continue looksFor`, `replacePropReference`; `provenance promptIdsForOutput`; `captions speechPauses`; `onboarding readPagesSnapshot`; `packs packTileId`; `reference-angles readAngleBytes`; `contract stateIsEmpty`, `CONTRACT_OWNERS`; `ugc DEFAULT_TALKING_PROMPT`; `ui Dot` | Import graph plus manual check | **Delete** (Investigate `LabelStill` first: owner-built) |
| `@eslint/eslintrc` dependency | No FlatCompat usage | **Delete** (with owner approval; `package.json` is on the board's avoid list) |
| `scripts/make_vitd_*`, `make_s18_phone.py`, `vitd_v2_build_shot_audio.py`, `stamp-fingerprints.mts` | One-off, retired production or applied migration; Linux paths | **Delete** (git history keeps them) |
| `scripts/scenes-bg/*` cinema queue | Depends on `cinema.py`, which is not in any commit and runs from `%TEMP%` | **Correct:** commit `cinema.py` or document it as external. Keep `gpu_lock.py`. |
| Untracked `scripts/_assemble-inspire.mts`, `scripts/probe-zynava-html.mjs` (Cursor) | Not ignored; would be linted and committed | **Move** to scratch before any commit |
| Two model tables plus literals | §B.3 | **Consolidate** literals into `modelForJob` / `LAYER_MODEL`. Keep both tables. |
| Tavily prices defined twice | `research.ts:30-31`, `pricing.ts:36-37` | **Consolidate** |
| Ten JSON-extraction copies | grep | **Consolidate** into one `extractJson` |
| `mdSection` in `director/profiles.ts` (cycle) | Runtime cycle | **Refactor:** move it to a neutral text module |
| Ten operator-only API routes (voices design/reference/import, scenes evidence/image, ugc/plan, …) | No UI caller; pages tell the owner to POST by hand | **Investigate:** document them as an operator API |
| `.next-4000/` cache folder | Port retired | **Delete** folder |
| Stale docs: `DEVELOPER_GUIDE.md:149` (routes), `CURRENT_STATE.md` test counts (608 and 502; actual 635), `shell.tsx:6-7`, `llm.ts:9-12`, the board marking PH1-005 "Closed" | Agent 06 | **Correct** |

**Leave unchanged:**
- `cost/providers.ts` and `cost/ledger.ts`;
- `director/llm-files/routing.ts`;
- `production/plan.ts`, `resolve.ts`, `references.ts` and `compiler.ts`;
- `editor/edl.ts` and `editor/render.ts`;
- `storage/roots.ts`, `storage/atomic.ts` and `projects/store.ts`;
- `director/parse.ts`. Do not split it.
- `director/llm-files/story.ts`, the A1 benchmark arm;
- the `intelligence/` task and orchestrator design (fix E-P2-11 only);
- `quality/approval.ts`;
- `projects/storyboard.ts`;
- the decision-id idempotency in `start.ts`, and `confirmStillValid`;
- `research-files/contract.ts` quote checking;
- `topic-editorial.ts`, whose install never overwrites;
- `benchmark/harness.ts`;
- `runtimes/`;
- the legacy redirects;
- `gpu-lock.ts` apart from the re-entry fix.

---

## H. Test and verification assessment

| Run | Tree | Result |
|---|---|---|
| `npm test` | Clean HEAD (`git archive`) and working tree B | **635 passed, 1 skipped** (the live web-fetch test, env-gated); 0 failed; 12.5–13.9 s |
| `npm run typecheck` | B | exit 0 |
| `tsc --noEmit` | HEAD | exit 0 (route types unavailable in the archive) |
| `npm run lint` | B and HEAD | 0 errors, 1 warning (`business-profiles-workspace.tsx:207`, `no-img-element`) |
| Async-guard file | B | 14/14. Agent 05 then edited a scratch copy of the guards: **4 of 14** tests failed when the stale-response check was weakened, **2 of 14** when the generation check was removed. Deleting the guard lines from the component itself fails **none**. |

**The tests run safely.** The audit confirmed that none can make paid calls: keys are absent, provider fetches are injected, and ComfyUI is mocked. No D: writes happened during any run, verified by a file-time scan. The protection from D: depends on per-file discipline (E-P1-05).

**The documents' test counts are stale.** `CURRENT_STATE.md` says 608 and 502; the actual count is 635.

**Story propagation coverage:**
- **Tested:**
  - Inspire prompt assembly;
  - the story reaching Explore, at library level;
  - the story stored on confirm;
  - Section D reaching the brief;
  - brief approval locking the topic;
  - the render gate.
- **Untested:**
  - an owner edit reaching Explore;
  - the story reaching the briefSynth prompt;
  - the story reaching either Director path;
  - the story reaching Mode B;
  - every UI-to-route step (there are **zero** route tests).

**Weak spots:**
- **Prompt-wording assertions.** About 25–30 assertions pin exact sentences from the protocols. They break on every prompt edit and prove nothing about creative quality. Keep one marker plus the protocol hash per document.
- **Budget guard bypassed.** Several creative tests spy on `openAiResponse` and skip it.
- **No failure-mode tests.** Nothing covers atomic-write failure, a crash between paired writes, truncation, or company isolation in assembled prompts.

**Creative acceptance benchmark (small, separate from vitest; owner-authorised paid run):**
- **Runs:** Zynava × 6 Inspire runs (plus Biznuvita × 3 once its profile is correct). Each story goes through Explore and then Sol. The owner picks one per brand, and a knowledge-only brief follows.
- **Deterministic checks:**
  - no cross-brand sentinel;
  - story length;
  - no near-duplicate against the last 10 territories;
  - the story sentinel present in every downstream prompt.
- **Owner rubric (1–5):**
  - story (events, turn, payoff);
  - curiosity;
  - brand fit;
  - factual responsibility;
  - novelty against history;
  - title fidelity;
  - Sol agreement rate;
  - brief fidelity.
- **Pass bar:** median ≥ 4 on story, curiosity, brand fit and factual responsibility; at least 2 of 3 stories usable; zero leaks.
- **Cost on the configured models (Astra and Sol):** about $0.13 per cycle plus about $0.10 per brief, roughly **$1.5 for 9 cycles and 3 briefs.**
- **Reruns:** run it before and after each Phase 2 change, so that improvement is measured rather than asserted.

---

## I. Production readiness

Scale: **Verified with real output** · **Verified by tests only** · **Implemented, unverified** · **Partial** · **Broken** · **Missing**.

| Area | Rating | Evidence |
|---|---|---|
| Company intelligence | Zynava: **Verified with real output**. Biznuvita, Smart Repayouts, fiction: **Partial / wrong defaults** | Approved Section D reaches every creative prompt; other brands use mislabelled defaults (K2). |
| Storytelling (Inspire) | **Partial** | 1 real story (competent, low originality); anchoring and memory flaws. |
| Headline generation | **Partial** | 39 recorded lines; payoff stated in 29 of 30; facet-sets. |
| Creative evaluation | **Partial** | 33 Sol calls; rubric misaligned in A (B rewrites it, unproven). |
| Master Content Brief | **Broken** | 1 real call; failed schema; no usable brief exists. |
| Script development | **Partial** | Plans produced (Wrong Car benchmark); 0 scripts ever owner-approved; intent disconnected (E-P1-03). |
| Storyboard | **Verified with real output** | 33 Wrong Car keyframes and many stills; none approved. |
| Image generation | **Verified with real output** | Same; slot routing tested. |
| Actor consistency | **Partial** | Per-still identity check is advisory. A second person resembling the lead appeared in about 9 of 21 Mode B stills (agent reading). |
| Voice generation | Talking shots: **Verified with real output**. Voice-over: **Missing** | Qwen3 takes byte-identical; no voice-over path (E-P2-01). |
| Video generation | **Verified with real output; none approved** | LTX talking clips, H3 B-roll; one clip production-rejected by the owner. |
| Final rendering | Previews: **Verified with real output** (23). Finals: **Verified by tests only** (0 produced) | Gates tested. No owner sign-off of the final (E-P2-15). |
| Approval and recovery | **Partial** | Hash pins sound; claims authority broken (E-P1-01); one-slot history for research and briefs. |

---

## J. Prioritised corrective plan

The tasks below are sequenced so that none overlap. "Blocks filmmaking" means a publishable film should not be made before the task is done.

### Phase 1 — Immediate defects and blockers

| # | Task | Why | Files | Depends | Risk | Verification / acceptance | Blocks films |
|---|---|---|---|---|---|---|---|
| 1.1 | **One claims authority.** `mergeClaims`, a text-hash-pinned approval, id remap on collision, PUT strips provenance, claim buttons disabled while research runs | E-P1-01, E-P2-18 | `director/apply.ts`, `research.ts`, `claims.ts`, `script-review.ts`, `store.ts`, `research-brief.tsx` | — | Medium: touches the gate | E-P1-01 tests; an owner claim survives every writer; the gate fails on text mismatch | **Yes** |
| 1.2 | **Structured Master Content Brief output**, raw reply saved, readable error; plus `keepCompleted` on failure paths | E-P1-02, E-P2-02 | `research.ts`, `research-files/contract.ts`, `cost/providers.ts` (reuse `openAiStructured`) | — | Low | Recorded wrong-shape reply gives a readable note; a pending brief survives a failure; one owner-authorised real call returns `pending_review` | **Yes** |
| 1.3 | **Retire orphan shots on re-plan** | E-P1-04 | `apply.ts`, `shots.ts`, `pacing.ts` | — | Medium | v1 then v2 plan: EDL holds v2 only | **Yes** |
| 1.4 | **Global test isolation guard** | E-P1-05 | `vitest.config.ts`, new setup file, `roots.ts` | — | Low | Guard throws when bypassed; suite still 635 green | No (protects production data) |
| 1.5 | **Truncation detection** | R1 | `cost/providers.ts`, `start/failure.ts` | — | Low | `incomplete` maps to a "truncated" reason with exact charge | No (needed before 2.4) |
| 1.6 | **GPU lock token, plus brand-id validation and an Origin check** | E-P2-03, E-P2-16, E-P2-17 | `gpu-lock.ts`, queues, `business-knowledge/paths.ts`, `topic-editorial.ts`, a small proxy | — | Low–medium | Tests listed in §E | No |

### Phase 2 — Necessary creative intelligence corrections

| # | Task | Why | Files | Depends | Risk | Verification / acceptance | Blocks films |
|---|---|---|---|---|---|---|---|
| 2.0 | **Owner decision: Explore design** (§C.6) and **review Cursor's snapshot B** before it is committed | B redefines your workflow | — | — | — | A written decision | Yes (direction) |
| 2.1 | **One production-intent record.** Story (with the "not verified evidence" caveat), title, approved brief central message, discoveries, comparisons, limits, owner-verified claims. Used by `writeStory`, `director-prompt`, `/api/director/generate` and Mode B `planContext`. | E-P1-03, E-P2-07, E-P2-14, K4 | `write-story.ts`, `director-prompt.ts`, `api/director/generate/route.ts`, `intelligence/orchestrator.ts`, `tasks.ts` | 1.1, 1.2 | Medium | Route-level sentinel test (story reaches every downstream prompt) | **Yes** |
| 2.2 | **Memory redesign.** A one-line "territories used" list of about 10 items, shared by Inspire and Explore; drop "not a banned subject"; parse each trace line separately | E-P2-05 | `used-topics.ts`, `inspire-files/brief.ts`, `discover-files/brief.ts` | — | Low | Prompt test; benchmark novelty score | No |
| 2.3 | **De-object the knowledge.** Remove named territories from universal 05. **Owner** rewrites Section D's "angle families" as mechanisms (hidden cause, misread signal, expectation vs reality) through the normal pending-then-approve flow | §C.3 #1 | `05-topic-selection.md`; D: research via the UI | 2.0 | Low | Benchmark topic mix: under 20% packaging/label/origin | No |
| 2.4 | **Give Inspire room to deliberate.** `topicInspire` to effort `medium` with a cap around 8,000; separate env var `STUDIO_DIRECTOR_INSPIRE_MODEL` | §C.3 #3, R2 | `routing.ts` | 1.5 | Low; worst-case reserve about $0.5 per click | A/B on the benchmark: keep only if story scores rise | No |
| 2.5 | **`researchQuestion` in the Explore output**, editable, used for queries; title-only fallback | §C.8, E-P2-09 | `discover-files/contract.ts`, `start.ts`, schema (optional field), `retrieval.ts`, `research-brief.tsx` | 2.0 | Low | §C.8 tests | No (yes for researched films) |
| 2.6 | **Sol aligned to the craft.** Send Sol the 05 title section; Sol judges story-worthiness and the best title (per 2.0) | §C.3 #5, E-P2-06 | `evaluate-files/brief.ts`, `12-topic-evaluation.md` | 2.0 | Low | Benchmark Sol-agreement rate | No |
| 2.7 | **Brand defaults and rules.** Biznuvita is not health; Smart Repayouts is structured settlements; add `RULES finance-and-claims`; protocol 13 made brand-neutral; profile don'ts sent as brief restrictions | E-P2-08, K3 | `brands.ts`, `profiles.ts`, `PROFILES.md`, `13-research-brief.md`, `research.ts:215` | — | Low | Isolation tests | Yes, for those brands |

### Phase 3 — High-value structural cleanup

| # | Task | Files | Acceptance |
|---|---|---|---|
| 3.1 | Delete the legacy headline-first creation path, `add-brand.tsx`, the `planned` page, the dead exports, one-off scripts, the unused dependency and the `.next-4000` folder (§G) | as listed | Suite, typecheck and lint stay green |
| 3.2 | Make the business-research store crash-safe: atomic writes, SHA verified on read, timestamped "previous", strict `brands.json` read, named reviewer required | `business-knowledge/store.ts`, `brands/store.ts`, research route | E-P2-10 tests |
| 3.3 | One creative trace row per call, sharing a call id with the ledger. Store system and user hashes. Stop reading the trace back as prompt input (2.2 supplies the territories list) | `trace.ts`, routes, `ledger.ts` | Every trace row joins to a ledger row |
| 3.4 | One `extractJson`; move `mdSection` to a neutral module (breaks the cycle); consolidate the model literals and Tavily prices | `director/profiles.ts`, contracts, `pricing.ts` | No runtime import cycle |
| 3.5 | Real async-guard tests (extracted module or jsdom), plus route-level tests for the Creative Studio chain and company isolation | `start-project-files/`, new route tests | Mutation of a guard fails a test |
| 3.6 | Correct the stale docs and the board (PH1-005, test counts, `DEVELOPER_GUIDE:149`) | docs | — |

### Phase 4 — Production quality and readiness

| # | Task | Why | Blocks films |
|---|---|---|---|
| 4.1 | Voice/text gate in the EDL, plus a voice-over generation path | E-P2-01 | **Yes** |
| 4.2 | Owner approval of the final film, pinned to the render hash | E-P2-15 | **Yes** |
| 4.3 | Line-level claims at the gate | E-P2-12 | Yes for factual films |
| 4.4 | Fix Mode B self-staleness | E-P2-11 | No |
| 4.5 | Plan-drift fixes: keep the project format on paste, exclude masters from clips and readiness, no re-pacing of an approved screenplay | E-P2-13 | No |
| 4.6 | Pin each shot's reference selection at first generation, so new library approvals do not stale approved stills | P3 | No |
| 4.7 | **Pilot production.** One Zynava short, end to end, under the owner's eye; record every defect | Readiness | — |

### Phase 5 — Optional

- A prompt-cache test on Astra and Sol (R4).
- A daily Creative Studio spending cap (R3).
- An explicit Gemini fallback notice (§D.1).
- A cinematic-fiction "creative bible" knowledge type, replacing the business-report requirement (K5), when The Last Guardian resumes.
- A source allowlist and domain preference for research.
- The SSRF hardening listed in §E P3.

---

## K. What we should NOT build

- **No new model call to write search queries.** Add a field to the Explore call that already runs (2.5).
- **No extra "critic", "story doctor" or multi-agent writer room.** Three ideation calls are enough once each has a distinct job (§C.6).
- **No embeddings or vector database for topic memory.** A one-line territories list of about 10 items does the job (2.2).
- **No fourth model-call framework for the Master Content Brief.** Reuse `openAiStructured` and the ledger.
- **No new database or project index.** `project.json` plus JSONL is sufficient at this scale; add per-file write locks only if a real lost update is observed.
- **No re-tuning of Sol's weights or new scoring dimensions** before the benchmark measures the current rubric.
- **No schema migration renaming `originalTopic` now.** Put an accessor in front of it (2.1) and rename it later, if ever.
- **No splitting of `director/parse.ts`, `start-project.tsx` or other files by line count**, and no new barrel files without logic.
- **No removal of the A1 single-pass writer.** It is the benchmark arm.
- **No automatic retries of creative calls, and no automated approvals of anything.**
- **No search-provider expansion** (PubMed, trend APIs) until one researched brief has been approved by the owner.
- **No model change.** The models are not the bottleneck; the assignments are.

---

## L. Final independent recommendation

1. **Is our architecture fundamentally correct?** **Yes.** These parts are good engineering:
   - the paid-call choke point;
   - the single production path;
   - the hash-pinned approvals;
   - atomic project storage;
   - the deterministic plan compiler.

   The defects are at the *seams*: claims, story hand-off, brief parsing and re-planning. They are not in the skeleton. No rebuild is warranted.
2. **Is our creative intelligence properly educated?** **Not in the committed code.**
   - About 68 words of story craft against about 12,600 characters of object-list business knowledge.
   - Headline craft was never sent to Explore, and Sol has no story criterion.
   - Snapshot B's protocol rewrite fixes most of the *teaching*. It is uncommitted and unmeasured.
3. **Why might Astra still produce weak or repetitive stories, even with B?** Four reasons:
   - the knowledge still names objects (barcodes, packaging, origins);
   - the memory shows two full prior stories and says repeats are allowed;
   - there is no deliberation, so the most probable premise wins;
   - in B, all variety depends on a single Inspire call.
4. **Is story-first / headline-second sound?** **Yes**, with each call given a distinct job:
   - Inspire invents.
   - Explore titles the story and names the researchable question.
   - Sol judges whether the story is worth making and which title sells it.

   The committed version asked the same question twice and contradicted itself.
5. **The smallest change with the greatest creative improvement:** *to be confirmed after the red-team review; see the addendum.*
6. **What code should be removed?** See §G:
   - the legacy headline-first creation path (`/api/projects/start` and its branch in `start.ts`);
   - `add-brand.tsx` and the `planned/[module]` page;
   - about 13 dead exports;
   - the one-off Vitamin D and migration scripts;
   - `@eslint/eslintrc`;
   - the `.next-4000` folder;
   - Cursor's scratch scripts in `scripts/`.
7. **What code should remain unchanged?** The list at the end of §G, above all:
   - `cost/`;
   - `routing.ts`;
   - the `production/` compiler path;
   - `editor/`;
   - `storage/`;
   - `director/parse.ts`;
   - the A1 writer;
   - the approval pins.
8. **Which failures will most likely affect actual production?** In order:
   - claims approvals erased or misattached when the story is written after the brief;
   - the writer ignoring the chosen story (A);
   - the brief failing to parse;
   - old shots inside a re-planned edit;
   - edited lines with stale approved audio.
9. **Are we ready to start making films?**
   - **Ready for ideation trials now** (cheap, measured by the benchmark).
   - **Not ready for publishable films** until Phase 1 (1.1–1.3), task 2.1 and Phase 4 (4.1–4.2) are done.
   - After that, one supervised Zynava pilot (4.7).
10. **Next three development assignments:** *see the addendum (finalised after the red-team review).*

---

## Addendum — Red-team review (Agent 10) and final reconciliation

*Pending.*
