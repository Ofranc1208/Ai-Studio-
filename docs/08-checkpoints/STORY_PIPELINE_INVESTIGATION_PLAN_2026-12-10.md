# Story pipeline investigation plan (for Cursor)

Date: 2026-12-10. Written by Claude for the owner. **Investigation only: change no source, protocol, brand file or D: record while following this plan.** Fixes come after the owner reads the findings.

## The question

In Creative Studio, the story that comes out is not the story the business needs. Find the exact step where the right information stops reaching the model, prove it with the assembled prompts and stored records, and report it. Do not guess from code alone.

## What is already known (verified 2026-12-10, read-only)

These are leads to confirm, not conclusions. Each one cites its evidence.

1. **Create a story produces stories unrelated to Zynava's business.** `D:\AI-Movie-Studio\_library\ai-ledger\creative-studio.jsonl`, the two latest `kind: "inspire"` rows (19:56 and 20:50 UTC, model `gpt-6.2-astra`): a rummage-sale tape measure, and an oatmeal box that became Bureau of Indian Affairs records. Neither involves supplements, labels, prices or comparison.
2. **The inputs to that step disagree about what Zynava is.**
   - `brands/zynava/topic-editorial.md`: a supplement price-comparison site; stories must connect to supplements, wellness literacy or consumer awareness and "cannot be general knowledge that would fit any channel".
   - `brands/zynava/business-research.approved.md` §D.6 content pillars (marked `[PROPOSED]`): Science of Everyday Things, Hidden History and Design, Play and Puzzles. These are general-curiosity territories with no supplement anchor.
   - `brands.json` profile `audience`: "Stories are for people who enjoy discovering something new."
   - Inspire's own transport text (`src/lib/projects/start/inspire-files/brief.ts:13`): "A fascinating fact … may be the whole piece" and "forced commercial relevance … [is a] failure".
   - `src/lib/director/profiles.ts:31` treats Zynava (and Biznuvita) as a health brand, which adds the health-and-claims rules to the writer.
3. **The prompt sent is not stored.** `creative-studio.jsonl` keeps the output (`direction`, `topics`) and a protocol hash, not the system or user message. Nobody can see what the model actually read. Another agent measured the Inspire request at about 31,700 characters.
4. **The one real project stores an instruction as its story.** `projects/the-gaps-in-a-grocery-barcode-carry-info/project.json`: `topicDecision.originalTopic` is the owner's request ("Create an interesting and entertaining educational topic for Zynava…"), not a story. `src/lib/projects/write-story.ts:29` then sends it to the writer as `APPROVED STORY (produce this narrative; do not replace it)`. The title (barcode gaps) is unrelated to that text.
5. **Downstream writer routes do not all get the story.** `src/app/api/director/generate/route.ts:35` sends only `brief.topic` (the title). `writeStory`, the manual Director prompt and Mode B `planContext` do get it (uncommitted change). No writer gets the approved Master Content Brief body.
6. **Only Zynava has business knowledge on D:.** `brands/` holds a `zynava` folder only. Any other brand runs Create a story with no approved knowledge.
7. **A newer research file is waiting unapproved.** `business-research.pending.md` (15:39) is newer than `approved.md` (09:14). The app uses the approved one.

## Pipeline map (where to look)

| # | Step (UI) | Code | Model | What it should receive | Stored record |
|---|---|---|---|---|---|
| 1 | Business Profiles: research approved | `brands/business-knowledge/*` (`loader.ts`, `parse.ts`) | none | — | `brands/<id>/business-research.approved.md` |
| 2 | **Create a story** | `start/inspire.ts`, `inspire-files/brief.ts` (`loadInspireBrief`, `inspireUserMessage`) | `topicInspire` (Astra on this machine) | 05 sections, brand identity, editorial, Section D (16,000-char cap), prior work | `creative-studio.jsonl` `inspire` |
| 3 | **Generate story titles** | `start/discover.ts`, `discover-files/brief.ts` (`loadTopicBrief`, `exploreUserMessage`) | `topics` | the story + same brand layers | `explore` |
| 4 | Sol judges story and titles | `start/evaluate.ts`, `evaluate-files/brief.ts` (`assembleEvalBrief`) | `topicEval` (Sol) | protocol 12, story, titles, brand layers | `evaluate` |
| 5 | Confirm | `POST /api/projects/confirm-topic`, `start.ts` | none | story → `topicDecision.originalTopic`, title → `brief.topic` | `project.json` |
| 6 | Master Content Brief | `research.ts`, `research-files/brief.ts` (`researchMessages`) | `briefSynth` (Sol) | story, title, editorial + knowledge (5,000-char slice) | `master-brief.v1.json` |
| 7 | Story step (write) | `write-story.ts` (`storyFacts`, `writeStory`), `director/llm-files/story.ts` (`writerSystemPrompt`), `api/director/generate/route.ts`, `director-prompt.ts` | `writer` (Terra), `scoring` (Luna) | story, brief, approved claims, brand rules, cast | `project.json` script + shots |
| 8 | Plan in steps (Mode B) | `intelligence/orchestrator.ts` (`planContext`), `tasks.ts` | Sol / Terra / Luna | same as 7 | task runs in the project folder |
| 9 | Storyboard | `storyboard.ts`, `production/*` | ComfyUI | the shots from 7 or 8 | shot media |

## Steps

### Step 0. Freeze the baseline (owner decides first)

The working tree has 36 uncommitted files that change steps 2–8. Investigate one fixed version, or the results will not be reproducible.

- Ask the owner: investigate the last commit `dde23da`, or the current working tree. Recommend: commit the current tree to a branch named `wip/creative-prompt-simplification` and investigate that, because it is what the running app shows.
- Add a path claim in `ENGINEERING_BOARD.md` §A for `src/lib/projects/start/**`, `src/lib/projects/research*`, `src/lib/projects/write-story.ts`, `src/lib/director/**`, `src/lib/intelligence/**` while investigating, so no other agent edits them.
- Record the commit hash at the top of the findings file.

### Step 1. Rebuild every prompt without calling a model (no cost)

Write one throwaway script under the scratch folder, **not** under `src/` or `scripts/`. It imports the assembly functions above and writes each assembled message to a text file. It must not call any model, must not write D:, and must read D: only.

For brand `zynava`, produce:

- `01-inspire.system.txt`, `01-inspire.user.txt` from `loadInspireBrief("zynava", <brand identity text as inspire.ts builds it>)` and `inspireUserMessage("Zynava","zynava")`.
- `02-explore.*` from `loadTopicBrief` and `exploreUserMessage`, using the 20:50 Inspire story from the ledger as the source.
- `03-evaluate.*` from `assembleEvalBrief`, using that story and its three titles.
- `04-brief.*` from `researchMessages` for project `the-gaps-in-a-grocery-barcode-carry-info`.
- `05-writer.system.txt` from `writerSystemPrompt`, and `05-writer.user.txt` from `storyFacts` for the same project.
- `06-director-generate.txt`: the exact subject and facts the `/api/director/generate` route would pass for that project.
- `07-modeB.planContext.json` from `planContext`.

For each file, record: total characters, and the characters and order of every labelled block (TRANSPORT, protocol 05 sections, BRAND IDENTITY, BRAND TOPIC EDITORIAL, APPROVED BUSINESS KNOWLEDGE, PRIOR CREATIVE WORK, story, title, brief, claims).

### Step 2. Check each step (pass or fail, with the line that proves it)

| Check | Pass when |
|---|---|
| A. Knowledge reaches Inspire | `01-inspire.system.txt` contains §D.1 (company and offering) and §D.7 (editorial restrictions) of the approved file in full |
| B. Knowledge is not truncated | Every Section D sub-heading present in the approved file is present in the prompt (Section D is 12,639 characters, under the 16,000 cap; confirm) |
| C. One identity | Every block describing Zynava agrees on what it is and what a story must connect to. List each sentence that conflicts, with its file and line |
| D. Instruction priority | Find which instruction wins when they conflict: transport ("commercial relevance is a failure") versus editorial ("cannot be general knowledge"). State the precedence the prompt actually gives |
| E. Size and position | Share of the prompt taken by protocol 05 versus brand knowledge, and whether brand knowledge comes last |
| F. History anchoring | `PRIOR CREATIVE WORK` length, and whether it repeats full prior stories (audit finding E-P2-05) |
| G. Story stored is a story | For every project on D:, `topicDecision.originalTopic` is a narrative, not an instruction to the model |
| H. Story reaches every writer | The story appears in 05, 06 and 07. Today 06 is expected to fail |
| I. Brief reaches the writer | The approved brief's central message and owner-approved claims appear in 05, 06 and 07 |
| J. Health rules fit the brand | Whether `RULES health-and-claims` is attached for Zynava, and whether it is correct for a price-comparison site |
| K. Prompts are traceable | Whether any stored record lets the owner see the exact prompt behind a story. Expected to fail |

### Step 3. Controlled comparison (paid; needs the owner's OK and a budget)

Only after Steps 1–2, and only with the owner's written OK, because each call costs money. Suggested cap: $1 total.

Run Create a story 3 times for each variant below, with the same brand and history, and save every output:

- **A. Current prompt** (baseline).
- **B. Identity first:** the same blocks, but brand identity and §D.1 / §D.7 placed before protocol 05, and the editorial's "must connect to supplements" rule stated as the top rule.
- **C. Pillars removed:** variant A without §D.6 content pillars.

Score each story on three yes/no questions the owner agrees to before the run: Is it about something a Zynava visitor cares about? Does it stay true to what Zynava is? Would the owner film it? Variants run in a scratch script; no protocol or source file is edited.

### Step 4. Write the findings

Save one file: `docs/08-checkpoints/STORY_PIPELINE_FINDINGS_<date>.md` with:

1. The commit investigated.
2. The Step 2 table with pass or fail and the evidence line for each check.
3. The first step where the story goes wrong, and why, in plain language.
4. Every later step that would still lose information even after the first one is fixed.
5. The Step 3 results, if run.
6. A ranked list of the smallest fixes, each with the test that would prove it. Do not apply them.

## Rules while investigating

- No edits to `src/`, `docs/reference/` protocols (05, 12, 13, WRITER_PACK, PROFILES, DIRECTOR_PROMPT), `brands/` files on D:, or `project.json` files.
- No model calls in Steps 1–2. Step 3 only with the owner's OK.
- No GPU jobs. Do not read `.env` or `.env.local`.
- Do not approve anything on the owner's behalf, including the pending business research.
- Clear the board path claim when done.
