# Engineering board archive

Moved from the live board on 2026-12-10. Historical evidence only.

### 2026-12-18 — Cursor (compact storyboard)

Moved here on 2026-12-18 so the live board stays at five handovers.

- **Writer:** none. No GPU job was started. No model was called. Nothing was approved. Godnose revision `3086a76c-be59-4c2d-a897-c4064d865b53` was not modified.
- **Did:** Storyboard thumbnails stay 9:16 and fit six across a wide panel. The selected tab is brass, and only that tab's content is shown. A text card passes `recipe: null` explicitly. View this image opens the same file larger. The render size is unchanged.
- **Verified:** `npm test` 812 passed, 1 skipped (813). `tsc --noEmit` exit 0 with no `stills.ts` error. `eslint .` exit 0, 0 errors, 10 warnings. `npm run build` exit 0. Desktop showed six columns and a brass selected card. A 390px layout showed one column. A temporary library showed decoded stills and a larger preview of the same file. Generate, Approve, and Hand were not pressed.
- **Next:** historical.

### 2026-12-18 — Cursor (Creative Studio workspace)

Moved here on 2026-12-18 so the live board stays at five handovers.

- **Writer:** none. No GPU job was started. No model was called. Nothing was approved. Godnose revision `3086a76c-be59-4c2d-a897-c4064d865b53` was not modified.
- **Did:** Production Manager is one tab strip, one card per picture, and one still file shared by every covered shot. A failed copy or save does not change the project. A per-shot still change is refused while the shot belongs to the accepted picture. `assignShot`, `assignShots`, `POST /api/projects/start`, `POST /api/projects/headline`, and `GET /api/projects` are removed. The map is `src/lib/platforms/youtube-shorts/production-manager/README.md`.
- **Verified:** `npm test` 812 passed, 1 skipped (813). `tsc --noEmit` exit 0. `eslint .` exit 0, 0 errors, 8 existing warnings. `npm run build` exit 0 after the picture-set check. A temporary library on `127.0.0.1:3000` showed the tab strip, one card per picture, one Generate control on the lettering card, and Readiness with Hand. Those controls were not pressed. Tab changes sent no project request. Godnose `project.json` stayed 57164 bytes at 2026-12-18T17:59:13.3372856Z and `visual-plan.v1.json` stayed 14838 bytes at 2026-12-18T16:31:39.2245252Z. Live image quality was not verified.
- **Next:** historical.

### 2026-12-18 — Cursor (Production Manager workspace)

Moved here on 2026-12-18 so the live board stays at five handovers.

- **Writer:** none. No GPU job was started. No model was called. Nothing was approved. Godnose revision `3086a76c-be59-4c2d-a897-c4064d865b53` was not modified.
- **Did:** The production panel is resource review, one card per picture, and motion handoff. The card and Generate share `shotWithStillRecipe` and `planKeyframe`. `productionPreview` no longer plans a keyframe. `assignPicture` and the per-shot production controls are gone. `reviewSharedStartImage` approves or rejects every shot that shares the still in one write. The map is `src/lib/platforms/youtube-shorts/production-manager/README.md`.
- **Verified:** requirement and phase tests include the dry-run match and the shared review. Full suite, lint, and build are in the engineering report. Live image quality was not verified.
- **Next:** historical.

### 2026-12-18 — Cursor (Production Manager phases 2–5)

Moved here on 2026-12-18 so the live board stays at five handovers.

- **Writer:** none. No GPU job was started. No model was called. Nothing was approved. Godnose revision `3086a76c-be59-4c2d-a897-c4064d865b53` and its earlier proposals were not modified. `shot.lock.visualRevision` was added with a default so old projects still parse.
- **Did:** Requirements, library offers, compiler inspection, one still or text card per picture, and a motion handoff live in `production-manager/`. The story route refuses those actions when the visual handoff is not current. The content-development busy flag is cleared during render instead of in an effect. The map is `src/lib/platforms/youtube-shorts/production-manager/README.md`.
- **Verified:** requirement and phase tests, typecheck. Full suite, lint, and build are in the engineering report. Image quality was not verified with a live GPU run.
- **Next:** historical.

### 2026-12-18 — Cursor (Production Manager Phase 1)

Moved here on 2026-12-18 so the live board stays at five handovers.

- **Writer:** none. No GPU. No model call. Nothing was approved. The Godnose project, brief, narration, and visual proposals were not modified. `projects/schema.ts` gained `visualDirection` because the handoff pin has to live on the project; old files still parse through the default.
- **Did:** Approve & apply writes shot notes and the `visual.revision` pin in one `writeProject`. Continue opens Production Manager inside Creative Studio when that handoff is current. `startDraft` and `writeStory` refuse an approved YouTube Short, including a stale stored approval, before a model call or a draft write. A Short whose shots are still `still-motion` shows Production as Not started. The file map is `src/lib/platforms/youtube-shorts/production-manager/README.md`.
- **Verified:** `npm test` 794 passed, 1 skipped. Typecheck clean after the session-test promise annotation. Lint on the Phase 1 files has the existing image and hook warnings only. `npm run build` exit 0. The full `eslint .` still fails on the existing `content-development.tsx` effect. Fixture projects in a temporary library, served on port 3000, showed the handoff, the collapsed departments, Continue from Review, and Approve & apply on a proposal that was not handed off. That button was not pressed. No draft request was sent.
- **Next:** historical.

### 2026-12-18 — Cursor (Visual Director Astra comparison)

Moved here on 2026-12-18 so the live board stays at five handovers.

- **Writer:** none for generation. Two exact copies of the existing Godnose visual proposals were written beside them. No GPU. No Astra call. Nothing was approved. The spoken story, outline, Content Brief, and Master Brief were not rewritten.
- **Did:** `shortsVisual` uses Astra at medium effort and standard processing, with a 4,000-token ceiling and a $0.50 reserve ceiling. Motion stays on Luna. A department row opens and closes one at a time. The visual row asks for an outline, a proposal, a review, or a regeneration according to the saved project. An open review offers Regenerate and Apply. Regeneration uses the same visual call and keeps the previous proposal. Applying a proposal writes shot notes and does not open Production Manager.
- **Verified:** Shorts, routing, and workspace tests. The live reserve is under $0.50 and under the remaining $1 video budget. Astra was not called.
- **Next:** historical.

### 2026-12-18 — Cursor (Visual Director)

Moved here on 2026-12-18 so the live board stays at five handovers.

- **Writer:** none. No GPU. No Luna call. Nothing was approved. Head of Story instructions were not changed.
- **Did:** The visual call loads `methodology.md` with `visual.md`. Each picture names the existing shots it covers. Person, place, wardrobe, and object each have their own resource request. A changed story or timeline blocks apply. The scene board can show a proposal after an approved spoken story and does not generate one on open. `shortsVisual` stays on Luna.
- **Verified:** Shorts tests, typecheck, and lint on the touched files. No model call and no production-library write.
- **Next:** historical.

### 2026-12-17 — Cursor (Spoken story intelligence)

Moved here on 2026-12-18 so the live board stays at five handovers.

- **Writer:** none. No GPU. No Astra call. Nothing was approved. The Godnose brief and Master Brief were not rewritten.
- **Did:** The spoken call loads the methodology with a short assignment. It receives the existing Master Brief handoff, the approved Content Brief, the selected title, and the planned duration. `shortsStory` uses Astra at medium effort and standard processing, and stops above $0.50. The readiness flag is gone. The button says Generate Spoken Story. A stale or blocked brief cannot open later departments.
- **Verified:** routing, Head of Story, and Shorts tests. Typecheck. Astra was not called. The Godnose files were not rewritten.
- **Next:** historical.

### 2026-12-17 — Cursor (Content Brief Astra route)

Moved here on 2026-12-18 so the live board stays at five handovers.

- **Writer:** none. No GPU. No Astra call. Nothing was approved. The Godnose brief and Master Brief were not rewritten.
- **Did:** `shortsBrief` now uses `gpt-6.3-astra` at medium effort and standard processing. The call stops above $0.50. Spoken story, visual, and motion stay on Luna. The ten-field contract and the instructions are unchanged.
- **Verified:** routing tests, Shorts tests, and the structured-output test passed. Typecheck clean. Astra was not called. The Godnose files were not rewritten.
- **Next:** historical.

### 2026-12-17 — Cursor (Content Brief creative intelligence)

Moved here on 2026-12-18 so the live board stays at five handovers.

- **Writer:** none. No GPU. No Luna call. Nothing was approved. The Godnose brief and Master Brief were not rewritten.
- **Did:** `methodology.md` and `content-brief.md` now tell Luna to choose a fascinating point that can be paid off, to write three approaches to the same story and payoff, and to recommend the most compelling truthful title. The ten-field contract is unchanged.
- **Verified:** Head of Story and Shorts integration tests, 19 passed. Typecheck clean. This change did not call Luna. The 21:55 Godnose bytes remain in the revision copies.
- **Next:** historical.

### 2026-12-17 — Cursor (Shorts foundation acceptance)

Moved here on 2026-12-18 so the live board stays at five handovers.

- **Writer:** none. No GPU. No Luna call. Nothing was approved. The Master Brief and the Godnose archive were read and left unchanged.
- **Did:** Each department README states its ownership. Final Production stays the existing render path. UX-003 is closed: a late read keeps owner edits. The live Godnose request was assembled and not sent. One stale claim note that pointed at a removed field was corrected.
- **Verified:** Shorts tests and client-boundary, 42 passed. Typecheck clean. Lint on the touched files clean. `npm run build` exit 0. The Godnose screen still shows Not generated. Generate was not clicked. No Luna call.
- **Next:** historical.

### 2026-12-17 — Cursor (Content Brief ten-field contract)

Moved here on 2026-12-18 so the live board stays at five handovers.

- **Writer:** none for generation. One new file was written on D: — a byte copy of the existing Godnose brief. No GPU. No Luna call. Nothing was approved. The Master Brief was not touched.
- **Did:** `CreativeSchema` is ten fields. `claimPlan` is `{ id, use }`. `targetDurationSeconds` is an integer the results form shows. `selectedHeadline` is stored on the brief and set from the recommendation. The operation file is the short assignment. The old creative fields, the authorization-phrase check, and the attribution-reprint check are gone. A later save copies the raw current bytes aside even when they do not parse.
- **Verified:** Shorts tests 41 passed. Client-boundary passed. Typecheck clean. Lint on the touched files clean. `npm run build` exit 0. The Godnose workspace GET returns no live brief. The screen shows Not generated, Copy all stays disabled, and the old strategy fields are gone. Generate was not clicked.
- **Next:** historical. The ten-field contract stayed in place.

### 2026-12-17 — Cursor (Content Brief structured output)

Moved here on 2026-12-17 so the live board stays at five handovers.

- **Writer:** the dev server on port 5000 wrote one pending Godnose Content Brief. No GPU job. Nothing was approved. The Master Brief was not regenerated. The spoken story was not written.
- **Did:** `visual` is gone from the Head of Story contract, instruction, form, and copy text. The live call sends one strict JSON schema projected from `CreativeSchema` through `openAiStructured`. Length, the three-title count, duration, and claim checks stay in the application. The 21:10 refusal is kept for regression.
- **Verified:** Shorts tests, 40 passed. Typecheck clean. Lint on the touched files clean. `npm run build` exit 0. The 21:52 UTC Luna call settled at $0.0009957. A second POST at 21:55 UTC settled at $0.00062479 and is the saved pending brief. Copy all wrote the Markdown for the first reply. The story title, YouTube headline, and spoken lines are unchanged.
- **Next:** historical. Spoken-story intelligence was built later.

### 2026-12-17 — Cursor (Shorts workspace orchestrator)

Moved here on 2026-12-17 so the live board stays at five handovers.

- **Writer:** none. No GPU. No paid model call. Nothing was approved. The Luna contract refusal is unchanged.
- **Did:** `youtube-shorts-workspace.tsx` now only sequences the department screen. Workflow state lives in one session. Fetch, status, and brief text each have one module. `production-board.tsx` and `generate.ts` were not part of this change.
- **Verified:** `npm test` 776 passed, 1 skipped, including after the coverage assertions were tightened. Typecheck clean. `npm run build` exit 0. Lint on the new files is clean. `eslint .` still fails on the existing `content-development.tsx` effect warning and the existing image warnings.
- **Left open:** historical. UX-003 was closed later.
- **Next:** historical.

### 2026-12-17 — Cursor (Content Brief failure diagnostic)

Moved here on 2026-12-17 so the live board stays at five handovers.

- **Writer:** none. No new GPU job. The earlier Godnose Content Brief call had already reached Luna. Nothing was approved. The Master Brief was not regenerated.
- **Did:** That call settled successfully and the reply was then refused by the contract parser. The reply text had not been kept, so the failing field cannot be named. The next refusal records the field path and a redacted reply, and leaves any saved brief in place. Head of Story opens under its own row. Copy all writes readable Markdown. Foundation stays collapsed.
- **Verified:** Shorts integration, 12 tests, and client-boundary passed. Typecheck clean. Lint on the touched files clean. Browser check does not click Generate.
- **Next:** historical.

### 2026-12-17 — Cursor (Head of Story workspace layout)

Moved here on 2026-12-17 so the live board stays at five handovers.

- **Writer:** none. No GPU. No paid model call. Nothing was approved. Godnose was not generated.
- **Did:** Head of Story is one workspace. Generate Content Brief sits on the department row. Titles, the creative strategy, and the spoken-story place appear underneath, with Copy all, Regenerate, Save edits, and Approve. Foundation is a collapsed diagnostics section. The spoken-story call stays separate and is not offered until that intelligence is in place.
- **Verified:** Shorts integration and client-boundary tests passed. Typecheck clean. Lint on the workspace clean. Browser at `http://127.0.0.1:5000/` shows Generate Content Brief on the Head of Story row, the three result sections, and the collapsed Foundation control. Generate was not clicked. Visual Director still waits for an approved spoken story.
- **Next:** historical.

### 2026-12-17 — Cursor (Content Brief intelligence)

Moved here on 2026-12-17 so the live board stays at five handovers.

- **Writer:** none. No GPU. No paid model call. Nothing was approved. Godnose was not generated.
- **Did:** The Content Brief loads `methodology.md` with `content-brief.md`. One Luna call writes the strategy and three YouTube titles. The plan is at most 50 seconds. Comparisons, open questions, engagement, and approved company facts are in the user JSON. Source pages stay out. Approval writes `brief.youtubeHeadline` and leaves the story title and spoken lines unchanged. The spoken-story instruction is unchanged.
- **Verified:** `brief-intelligence.test.ts`, Shorts integration, independence, and client-boundary tests passed. Typecheck clean. Lint on the touched files clean. Browser at `http://127.0.0.1:5000/` showed Godnose Foundation with comparisons, engagement, and open questions available, claims not authorized, and the 50-second note. The Content Brief step showed the estimate and the three-title sentence. Generate Content Brief and Write with Luna were not clicked.
- **Next:** historical.

### 2026-12-17 — Cursor (Head of Story workspace)

Moved here on 2026-12-17 so the live board stays at five handovers.

- **Writer:** none. No GPU. No paid model call. Nothing was approved. Godnose was not written.
- **Did:** The Content screen is a temporary evaluation view with five departments and four Head of Story steps. Foundation reports the current handoff, including fields the Content Brief does not receive. A narration edit keeps line ids, beats, and authorizations, or the save is refused. Later story-route actions wait for `spokenStoryReady`. A mock does not build an outline.
- **Verified:** Shorts integration, narration, independence, and client-boundary tests passed. Typecheck clean. Lint on the touched files has the two existing image warnings. Browser at `http://127.0.0.1:5000/` opened Foundation, Content Brief, Spoken Story, Review, and Visual Director. Those clicks were GET only. Generate Content Brief and Write with Luna were not clicked.
- **Next:** historical.

### 2026-12-17 — Cursor (YouTube Shorts departments)

Moved here on 2026-12-17 so the live board stays at five handovers.

- **Writer:** none. No GPU. No paid model call. Nothing was approved. Godnose was not regenerated.
- **Did:** The Shorts library is one directory, `src/lib/platforms/youtube-shorts/`. `index.ts` re-exports the Content Brief. The guide is `README.md`, with one README per department. Spoken duration is `timing.ts` at the platform root. A resource offer without an injected chat does not call the actors model. The old `youtube-shorts-files/` folder is gone.
- **Verified:** `npm test` 751 passed, 1 skipped. Typecheck clean. Lint on the touched files clean. `npm run build` exit 0. The dev server and `npm start` both returned the Content Brief estimate, which reads the instruction file, and neither call sent a model request. Browser at `http://127.0.0.1:5000/` shows the seven Shorts steps and the Script ceiling. Head of Story's import walk does not reach the other departments or ComfyUI generation. No GPU job. Godnose was not written.
- **Open prerequisites:** there is no audio-bed library. `blender.exe` was not found on PATH. A neutral mannequin and an owner-licensed action are not installed. None of the nine recipes take a motion video, a pose sequence, or a depth sequence.
- **Next:** historical.

### 2026-12-17 — Cursor (YouTube Shorts production path)

Moved here on 2026-12-17 so the live board stays at five handovers.

- **Writer:** none. No GPU. No paid model call.
- **Did:** The spoken story, visual proposal, and motion proposal can be written from a Luna job. A mock stays labeled and cannot be approved. Changing a line marks the shots that used it pending and keeps their takes. An approved prop can be attached. A held wardrobe id is refused. A local motion preview can be imported and stays pending until the owner reviews it. A movement the recipe cannot follow is reported as `motionUnsupported`.
- **Verified:** `npm test` 750 passed, 1 skipped. Typecheck clean. No paid generation. No GPU.
- **Next:** historical.

### 2026-12-16 — Cursor (YouTube Shorts story path)

Moved here on 2026-12-17 so the live board stays at five handovers.

- **Writer:** none. No GPU. No paid model call.
- **Did:** The Content stage uses a compact stage row and a platform dropdown. An approved Shorts brief can become a labeled mock spoken story, beats, and cuts on the same project. A mock cannot be approved. A Director paste does not replace a Shorts story. A blocked brief fails the render gate. Claim use at render requires an authorization id.
- **Verified:** `npm test` 745 passed, 1 skipped. Typecheck clean. No paid generation. No GPU.
- **Next:** historical.

### 2026-12-16 — Cursor (YouTube Shorts content brief)

Moved here on 2026-12-17 so the live board stays at five handovers.

- **Writer:** none. No GPU. No paid model call. No web search. Nothing was approved.
- **Did:** An approved Master Brief can become one Luna YouTube Shorts content brief in the Content tab. The owner edits and approves it. Claim permission now follows the evidence binding, not the sentence alone. The other eight platforms stay reserved.
- **Verified:** `npm test` 743 passed, 1 skipped. Typecheck clean. Lint on the Phase A files clean. No paid generation.
- **Next:** historical. The Content Brief intelligence handover supersedes the next step in this note.

### 2026-12-14 — Cursor (Protocol 13 coda and one comparison)

Moved here on 2026-12-17 so the live board stays at five handovers.

- **Writer:** none. No GPU. No Tavily. The pending Godnose brief was not replaced and nothing was approved.
- **Did:** Protocol 13 now requires the whole brief to agree with itself and with the cited pages. The synthesis coda is one line: reply with one JSON object and nothing else. Output-contract rules stay in the protocol. One comparison on the four saved pages used `gpt-6.2-sol` at low effort and was written to `master-brief.comparison.json`.
- **Verified:** research, document, brief-status, and mission-governance tests, 38 passed. Typecheck clean. The comparison cost $0.035238. Neither reading is approved.
- **Next:** historical.

### 2026-12-14 — Cursor (Godnose researched brief)

Moved here on 2026-12-17 so the live board stays at five handovers.

- **Writer:** none for GPU. One authorized research run. No second attempt. Nothing approved. The story and title were not regenerated.
- **Did:** Master Brief generation no longer stops for a dollar total. Creative lists are no longer refused for length. One live run saved a `pending_review` Godnose brief with two search questions, four sources, and nine claims. This run cost $0.060242.
- **Verified:** research and ledger tests, 36 passed. Typecheck clean. The brief file and Creative Studio both show Pending review. Claim permissions are proposed and unverified.
- **Next:** historical. The brief was later approved by the owner. Do not regenerate it.

### 2026-12-14 — Cursor (claim bound and two decisions)

Moved here on 2026-12-17 so the live board stays at five handovers.

- **Writer:** none. No GPU. No new paid call. The Godnose brief file was not rewritten and nothing was approved.
- **Did:** A creative reply may hold 16 findings. A longer list is refused in plain language and the saved brief stays. After a brief exists, the owner chooses Regenerate brief or Approve brief. Factual claim decisions sit in a collapsed section.
- **Verified:** research tests, 27 passed with the document and status tests. Seven claims save and stay quotation-checked. Seventeen claims leave the saved brief in place. Typecheck clean. Lint: existing warnings only. Browser at `http://127.0.0.1:5000/` shows the saved Godnose brief, View, Copy, Download, Regenerate brief, and Approve brief. Regenerate was not clicked. The brief file is still the rejected knowledge-only document.
- **Next:** historical.

### 2026-12-14 — Cursor (one research button)

Moved here on 2026-12-16 so the live board stays at five handovers.

- **Writer:** none. No GPU. No paid model call. No Tavily. The saved Godnose brief was not regenerated and nothing was approved.
- **Did:** The owner screen has one Generate Master Content Brief action, and that action always requests public pages. A failed page run does not replace a completed brief. Opening the confirmed story loads the saved brief instead of showing Not started.
- **Verified:** research test with a mocked search failure. Browser shows the saved Godnose brief and one generation button.
- **Next:** historical.

### 2026-12-14 — Cursor (Master Brief document)

Moved here on 2026-12-16 so the live board stays at five handovers.

- **Writer:** none. No GPU. No paid model call. No Tavily. The saved Godnose brief was not regenerated and nothing was approved.
- **Did:** View, copy, and Markdown download share one formatter over the saved brief. The two generation buttons are labeled model knowledge and public research. Claim permission stays separate from factual support and from brief approval.
- **Verified:** document and research tests. Browser at `http://127.0.0.1:5000/`: full view shows the saved story, four limitations, and unsupported claims; download starts a Markdown file.
- **Next:** historical. The live brief is now owner-approved, and Content work has moved to the YouTube Shorts brief.

### 2026-12-14 — Cursor (Master Brief coordinator)

Moved here from the live board on 2026-12-14 so the live board stays at five handovers.

- **Writer:** none. No GPU. No paid model call. No Tavily. Godnose was not generated and nothing was approved.
- **Did:** `research.ts` now reads one snapshot and reserves the external run inside $0.20. A ledger row replaces that step's slice in the same process. Snippets are marked. A failed synthesis does not replace a pending, approved, or rejected brief. Owner claims stay. A changed decision id is not saved. Protocol 13, the model, and low effort are unchanged.
- **Verified:** `npm test` 677 passed, 1 skipped. Typecheck clean. Lint: existing warnings only. `http://127.0.0.1:5000/` returns 200. Godnose still has only `project.json`. Generate was not clicked.
- **Next:** owner uses Also read public pages for the first live Godnose brief. No push.

 The live board remains [ENGINEERING_BOARD.md](ENGINEERING_BOARD.md): writer, open and mitigated debt, the handover checklist, and the newest five handovers.

## Closed debt (full rows)

These paragraphs left §B on 2026-12-10. The live board keeps the one-line index.

| ID | Sev | Status | Summary | Primary location / evidence |
|---|---|---|---|---|
| DEBT-002 | P1 | Closed | GPU lock was in-process only | 2026-12-07: one file, `%TEMP%\mm-decision\gpu.lock`, shared with `scripts/scenes-bg/gpu_lock.py`. Owner-only release. A dead pid is cleared only when ComfyUI's queue is empty. `gpu-lock.file.test.ts` (two processes). |
| DEBT-004 | P2 | Closed | Dual-port dev (4000 / 5000 / 3000) | 2026-12-06: one dev port, **5000** (`npm run dev`, launcher, shortcut); **3000** = `npm start`. 4000 is retired. |
| DEBT-005 | P2 | Closed | `eslint` scanned `.next-4000` | 2026-12-04: `.next-*/**` added to `eslint.config.mjs` ignores; `npm run lint` clean |
| DEBT-006 | P2 | Closed | Legacy `productions/*`, `/lab`, `/productions` | 2026-12-07 `5fe5d9c`: deleted (the productions folder on D: was empty); projects render their own edits |
| DEBT-007 | P2 | Closed | Large `director/parse.ts` | Closed 2026-12-09. One cohesive parser: `parseDirector`, `validateDirectorDoc`, `setupKey`. Regression: `parse.test.ts`. Length is not a second job. Reopen only if a second responsibility is added. |
| LEG-001 | P2 | Closed | Gate 5 centered on `productions/` vs project Render | 2026-12-07: code removed in `5fe5d9c`; APPROVAL_GATES.md and APPROVAL_UI.md now describe the project Render step |
| PH1-001 | P1 | Closed (code; visual untested) | Wardrobe is text against reference images that wear other clothes (D12) | `eb4b876`, `49b8d92`: scene wardrobe items with an optional clothing photo go in a reference slot ("Image 2 shows the clothing"); `references-flow.test.ts`. Whether the model obeys is untested |
| PH1-003 | P2 | Closed | Negatives per recipe capability (D10) | `eb4b876`: the Qwen graph already had a negative encoder (node 9): the composed negative is sent there, no topology change. Z-Image runs at cfg 1, so its negative is zeroed. The 2026-12-07 production correction keeps those bans out of the positive prompt (`compiler.test.ts`). No CFG, sampler or step changes |
| PH1-004 | P2 | Closed | A validated final render is not re-checked against later input changes | 2026-12-07: `stepsFrom` marks Render blocked when script, claims or shot readiness would refuse a new final (`progress.test.ts`). The encode also re-reads the project before saving and does not register a changed project as the current final (`render.ts`, `render-integrity.test.ts`). A stored final also needs a matching `renderInputsHash` (selected takes, voice, captions, audio, encode, cuts) |
| PH1-006 | P1 | Closed | A render wrote the project snapshot from before the encode, so a later edit could be discarded; two renders of one project could both pass the running check | 2026-12-07: the running flag is set before any await, the save spreads the project read after the encode, and a second render is refused (`render-integrity.test.ts`) |
| PH1-007 | P1 | Closed | Keyframe, B-roll, talking-clip, angle and portrait generation checked ComfyUI's queue but did not claim the one GPU lock | 2026-12-07: those entries call `holdGpu` on the same lock as the queues (`gpu-lock.test.ts`). 2026-12-08: the lock file is shared with the cinema runner (DEBT-002). |
| PH1-008 | P1 | Closed | Assigning references by candidate index could leave image 1 as the workflow placeholder and write image 2 twice | 2026-12-07: slots are filled in recipe order (`references.test.ts`). No recipe graph, CFG, sampler or step change |
| PH1-009 | P1 | Closed | A failed intelligence rerun replaced the last successful output; reapplying a plan dropped an unchanged wardrobe photo; a new scene list was rejected because kept shots still named the old scene; a scene location edit did not follow shots that used it; Mode B did not pace | 2026-12-07: the last ok run is kept (`orchestrator.test.ts`); the photo stays when the clothing text is unchanged and a kept shot is unassigned when its scene is gone (`apply.test.ts`); a followed location updates (`plan-edit.test.ts`); paste and Mode B pace inside `importDirectorDoc` |
| PH1-005 | P3 | Closed | Claims can be marked verified only by a Director re-import or the plan JSON; no claim review button | Closed 2026-12-09. `reviewClaim` sets `provenance: "owner"`. Render refuses `verified: true` without that provenance. Allow / Reject is on the research brief, not the story page. `claims.test.ts`, `script-review.test.ts`. |

## E. Handover archive (append-only)

### 2026-12-14 — Cursor (Master Brief questions)

Moved here from §D on 2026-12-14 so the live board stays at five handovers.

- **Writer:** none. No GPU. No paid model call. No Tavily. Godnose was not generated and nothing was approved. The project folder still has only `project.json`.
- **Did:** Public-page research now asks for two search questions before any page is fetched, rejects a pasted story, and checks the $0.20 cap first. Protocol 13 teaches investigation without a required story shape. The search section is not part of the brief prompt. Model and effort stay `gpt-6.2-sol` / low.
- **Verified:** `research.test.ts` and `mission-governance.test.ts` passed. Typecheck clean. Lint: existing warnings only. `http://127.0.0.1:5000/` loads Creative Studio. A fresh tab has no story selected, so Master Brief stays locked. Generate was not clicked.
- **Next:** owner uses Also read public pages for the first live Godnose brief. No push.

### 2026-12-11 — Cursor (Godnose brief finish)

Moved here from §D on 2026-12-14 so the live board stays at five handovers.

- **Writer:** none for GPU. One story save was repaired on D: after a browser check set Godnose `pick` and then the story route’s parsed patch cleared `ledgerRefs`. Restored `pick` null, `stage` story, and the three ledger timestamps. Story text, scores 94/91/87, and Sol’s recommendation were not regenerated. Nothing approved. No paid call. No Tavily.
- **Did:** The Story footer’s primary button is now Select title, then Confirm story and title, then Continue. Continue stays disabled until confirm-topic returns a project. Sol’s chip says “Sol’s pick, not confirmed.” The story PATCH route writes only the fields that were sent.
- **Verified:** `story-step.test.ts` and `store.test.ts`. Browser at `http://127.0.0.1:5000`: viewing title 01 shows Select title 01; after Select, the button becomes Confirm story and title and Master Brief stays locked. Confirm was not clicked. Godnose left unconfirmed.
- **Next:** owner selects title 01, confirms it, then uses Also read public pages for the first live brief. No push.

### 2026-12-11 — Cursor (Creative Studio UI)

Moved here from §D on 2026-12-14 so the live board stays at five handovers.

- **Writer:** none. No API or prompt changes. No GPU. No paid call.
- **Did:** Wider `/` workspace; collapsible story panel; horizontal title tabs with view vs select vs recommend; compact Sol summary + per-tab detailed eval; confirm strip. Report: [CREATIVE_STUDIO_UI_2026-12-11.md](./CREATIVE_STUDIO_UI_2026-12-11.md).
- **Verified:** `npm test` **629** passed, **1** skipped. Typecheck clean. Lint 0 errors.
- **Next:** owner visual pass + optional screenshots in evidence folder. No push unless requested.

### 2026-12-11 — Cursor (Zynava creative mission governance)

Moved here from §D on 2026-12-14 so the live board stays at five handovers.

- **Writer:** D: edits only — live `topic-editorial.md` (snapshot to `topic-editorial.previous.md`), `brands.json` audience, pending research archival note under D.5/D.6. **Did not** approve pending or change `business-research.approved.md`. No GPU. No paid call.
- **Did:** Facts-only `approvedKnowledgeBlock`; one mission label across Inspire/Explore/Evaluate; title-only inspire history; Sol brand 25% + `brand >= 3`; owner §3 editorial + seed; `mission-governance.test.ts`; `scripts/creative-mission-compare.mjs` + evidence README.
- **Verified:** `npm test` **627** passed, **1** skipped. Typecheck clean. Lint 2 pre-existing warnings.
- **Commit:** `efbc86c`. **Next:** owner smoke Inspire; optional 12-call compare after explicit go-ahead. No push.

### 2026-12-10 — Cursor (creative pipeline correction)

Moved here from §D on 2026-12-14 so the live board stays at five handovers.

- **Writer:** none for GPU. One pending-research sentence was added under Zynava D.6. The approved research file and the live topic editorial were not replaced. Nothing was approved. No paid call.
- **Did:** Inspire now leads with the company card and a short assignment. The Protocol 05 toolbox stays on disk and is not loaded. Owner direction, the story, the title, and the brief are separate inputs. An unmarked story is not labelled an approved narrative. Explore and Evaluate refuse missing approved research. Health rules follow the subject. The brief parser accepts the three shapes from the failed reply. Sol names a researchable fact as awaiting verification. The creative trace stores the assembled request and the score sheet.
- **Verified:** `npm test` 623 passed, 1 skipped. Typecheck clean. Lint: the existing `<img>` warning, plus one warning in the untracked forensic config.
- **Next:** owner approves the pending research, then the staged editorial is installed. Live creative testing waits until the assembled request no longer contains the old fence. No push.

### 2026-12-09 — Cursor (creative research brief)

- **Writer:** none. No GPU. No paid model or Tavily call. Nothing approved. `05` and `12` unchanged.
- **Did:** A topic decision id creates one project and a retry returns it. The same wording with a new id is a second project. Director import no longer treats `STATUS: VERIFIED` as approval, and a locked brief keeps the approved topic, audience, takeaway, objective, and owner claims. Research is `research.ts`: two built queries, a public-URL check, Tavily search and extract behind the ledger, one `briefSynth` call, and `master-brief.v1.json`. An approved brief is kept when research runs again.
- **Verified:** full `npm test`, `tsc`, `lint`, and `next build` after this handover's commit. Frozen benchmark included. No live research.
- **Next:** owner reviews confirm and brief on `/`. Do not enable Tavily pay-as-you-go. No headlines. No push.

### 2026-12-09 — Cursor (comparison evidence is text)

- **Writer:** none. No GPU. No paid calls. Nothing approved. `05` and `12` unchanged.
- **Did:** `scripts/creative-compare.ts` was already gone. The frozen harness was still `creative-compare-harness-2026-12-09.ts`, so an open editor reported TS2554 and TS2353 on the removed overrides. Renamed to `.txt` with the same SHA-256 (`F5974FA7CF1D03BE9EF44F5670C14EFE1D18139D7E964724B0E45C022BDE413C`). No compiler exclusion.
- **Verified:** `npm test` **565/565**, including frozen `benchmark/harness.test.ts`. `tsc`, `lint`, `next build` clean.
- **Next:** owner-led creative testing on `/`. No headlines. No push.

### 2026-12-09 — Cursor (topic intelligence cleanup)

- **Writer:** none. No GPU. No paid calls. Nothing approved.
- **Did:** Split Luna and Sol into brief, contract, and scoring specialists. Failed evaluations keep the original topics and no longer look like zero scores. The recommendation text no longer appends a contradictory comparison. Protocol fingerprint is the full SHA-256 of the system message. Removed `scripts/creative-compare.ts` after freezing the 24-call evidence. `05` drops the duplicated pattern list. `12` requires per-criterion notes and a per-topic assessment. DEBT-007 closed: `parse.ts` stays one parser.
- **Verified:** `npm test` **565/565**, `tsc`, `lint`, `next build` clean. No paid calls.
- **Next:** owner reviews topics in the browser. No headlines in this change.

### 2026-12-09 — Cursor (Director LLM split)

- **Writer:** none. No GPU. No D: writes. Nothing approved. No paid calls.
- **Did:** `llm.ts` is the public re-export. `llm-files/routing.ts` owns job models and `chatFor`. `llm-files/story.ts` owns the writer prompt, red-team rubric, and A1 (one writer call, scoring, at most one rewrite). `usedTopicsForBrand` moved to `brands/used-topics.ts`, so evaluate no longer imports discover. Removed the `topicProtocol` alias. `parse.ts` was not split.
- **Verified:** `npm test` **557/557**, `tsc`, `lint`, `next build` clean. Prompts, weights, env names, and the A1 call order were not changed.
- **Debt:** DEBT-007 stays open. The regression map is in DEVELOPER_GUIDE §7.
- **Next:** owner reviews the creative-research findings. Do not edit `05` or `12` until that review. No headlines. No push.

### 2026-12-09 — Cursor (topic intelligence architecture)

- **Writer:** D: install `zynava/topic-editorial.md` only when missing (seed). No GPU. Nothing approved.
- **Did:** `loadTopicBrief` + Layer A (`05` runtime §§) + Layer B (`brands/<id>/topic-editorial.md`); removed `topic.md` from explore; slim `brandTopicRulesText`; deleted obsolete `05` sections; harness `worstWithRetriesUsd = round(2*round(worstUsd))`; seeds `docs/reference/seeds/topic-editorial/zynava.md`.
- **Verified:** D: listing confirmed `zynava/` without prior `topic-editorial.md`; `npm test` **551/551**, `tsc`, `lint`, `next build` clean.
- **Next:** owner browser creative quality on `/`; pick still not persisted to topic-history.

### 2026-12-09 — Cursor (topic intelligence simplification)

- **Writer:** none (tests only). No GPU. No D: writes. Nothing approved.
- **Did:** Topic-only Creative Studio on `/`: `exploreTopic` returns three topic strings; `topicProtocol` loads `05` Creative Studio + factual sections and topic card only (no `directorContext`). `brandTopicRulesText` for explore API. `StartProject` UI: explore → pick → stop. Docs: CURRENT_STATE, USER_GUIDE, DEVELOPER_GUIDE §1a, `05-topic-selection.md`, topic card.
- **Verified:** `tsc`, `lint`, `next build` clean; `npm test` **546/547** (only `benchmark/harness.test.ts` doors-open cost snapshot off by $0.0001 — unrelated to topic path). `discover.test.ts`, `brands.test.ts`, `home.test.ts` pass.
- **Next:** owner reviews topic creative quality in browser; headline/project create intentionally not on `/`.

### 2026-12-09 — Cursor (topic discovery and YouTube headlines)

- **Writer:** dev server on 5000 for browser check. No GPU. Nothing approved for the owner.
- **Did:** `start.ts` coordinates. `start/discover.ts` (Luna topics) and `start/headline.ts` (Sol headlines) are the specialists. Project folder is created only on headline approval, with idempotent retry. Protocols: `05-topic-selection.md` and `11-youtube-shorts-headlines.md`. An empty `youtubeHeadline` is left out of the production contract hash.
- **Verified:** typecheck and lint clean. Creative tests pass. Browser on 5000: one explore and one headline, no project created. Studio ledger: Luna topics $0.0007229, Sol headlines $0.003468. A full parallel `npm test` hit 5s timeouts; the same files passed alone except `gpu-lock.file.test.ts`, which failed on process start time and was not part of this change.
- **Next:** owner reviews creative quality of topics and headlines. Do not start hooks or scripts in this change.

### 2026-12-09 — Cursor (Stage 1 guided topic development)

- **Writer:** dev server on **5000** for browser QA only. One explore call during validation (~$0.00043 studio ledger); no project created on D:. Nothing approved.
- **Did:** Creative home (`/`) = `StartProject` explore → confirm; `/projects` = `ProjectLibrary`. `exploreTopic` + `POST /api/projects/explore`; `startProject` accepts `displayName`/`explored` to skip redundant title Luna. Per-brand `topic-history.json` on confirm. Removed `POST /api/projects/ideas`; `/projects/new` → `/`; advanced at `/projects/new/advanced`.
- **Verified:** `npm test` **540/540**, `tsc`, lint, `next build` clean. Browser: vague topic “vitamins” → revise + 3 alternatives + working title; confirm stays disabled until explore; `/projects` list empty.
- **Next:** owner reviews **local commit only** (no push). Confirm one real project when ready; then Cast → Story. Do not start screenplay/storyboard automation in the same effort.

### 2026-12-09 — Cursor (production slate cleanup)

- **Writer:** released. D: cleanup only; no GPU. Nothing approved.
- **Did:** Removed 24 projects, drafts, 120 project `scenes/`, 52 retired `ugc/` (kept 3 `avery-quinn-talking-*`), `writer-bakeoff`, 293 retired `provenance/jobs`, and Comfy `output\studio\projects\<id>`. Verified backup: `D:\AI-Movie-Studio\_snapshots\retired-productions-2026-12-09\` (2125 files, exact bytes, 6 SHA256 samples). Repo: deleted `little-things-review.html`, `readiness-dry-run.ts`; updated CURRENT_STATE and MODEL_EVIDENCE archive note.
- **Verified:** `npm test` 534/534, `tsc`, lint, `next build` clean; disposable project create/list/delete on D:.
- **Next:** owner reviews local cleanup commit before push. Start new storyboard; no further cleanup dev.

### 2026-12-08 — Cursor (consolidation)

- **Writer:** released. No GPU and no library writes. Nothing approved.
- **Did:** Committed the GPU file lock, the actor page and cards, prop purpose on the continuity panel, and the library scripts. Removed the inactive `library/continue/` folder. `library/continue.ts` stays the only continuation entry. A copy of the unfinished folder is in `%LOCALAPPDATA%\AI-Production-Studio-snapshots\2026-12-08-2301`. Suggestion stays at `4bf7017`. QA-001 and QA-002 stay open.
- **Next:** owner reviews this baseline before any push. Do not start another refactor.

### 2026-12-08 — Cursor (suggestion split)

- **Writer:** not taken. No GPU and no library writes. Nothing approved.
- **Did:** Split suggestion into `projects/suggest/`. `projects/suggest.ts` is the only public entry and only re-exports. An untracked copy of the old monolith was replaced by that entry, so it no longer shadows the specialists. Shortlist order, zero scores, short prop names, held props, the word formal, one brand boost, the location prompt, and one clothing table are corrected. A model failure is `model-off`, `provider-error`, `budget-refusal`, or `unusable-reply`. The call still goes through `chatFor`. 534 tests, typecheck and lint passed. The live cast and location routes on port 5000 returned ready flags and kitchen plates for the supplement brief.
- **Next:** leave suggestion alone. Do not start another subsystem until the owner asks.

### 2026-12-08 — Cursor (responsibility audit)

- **Writer:** not taken. No GPU and no library writes.
- **Did:** Read-only audit at `f9d8a80`. Eight confirmed defects in `suggest.ts` (shortlist order, zero-score fillers, short words, held props, the word formal, double brand score, silent fallback, a location prompt that overclaims). RepoBrain had no pattern to import. The next code change, after review, is a split of suggestion only. The reference planner was not edited.
- **Next:** review [ARCHITECTURE_AUDIT_2026-12-08.md](./ARCHITECTURE_AUDIT_2026-12-08.md). Do not start `continue.ts` or `parse.ts` in that same change.

### 2026-12-08 — Cursor (selection correction)

- **Writer:** released. GPU idle. Nothing approved. Ranker spend about $0.0027 across the three readiness projects.
- **Did:** Wardrobe suggestions follow the actor's cut unless the brief names another. A named place or object is not replaced when it is missing or unapproved. gpt-6-luna reran the three briefs. The supplement lesson and the food review now land on approved kitchens. The drama stays on the unapproved hotel room, and the planner takes no plate. Render of readiness-food is refused on the pending still. QA-001 and QA-002 stay open.
- **Left uncommitted at the time:** actor page, cards, GPU file lock, cinema runner, and enrichment scripts. They were committed in the consolidation the same night.
- **Next:** owner approves the short list for one film (food review or supplement lesson) before any clip or final.

### 2026-12-08 — Cursor (production readiness)

- **Writer:** released. GPU idle. Nothing approved.
- **Did:** Audited actors, wardrobe, locations and props. `suggestProps` ranks generic stills and does not attach them. Keys and the dumbbell were replaced once; both still show stamped marks and stay held. Three dry-run keyframes used only approved masters, plates and full-body angles: `readiness-supplement-s01`, `readiness-food-s01`, `readiness-drama-s01`. 527 tests, typecheck and lint passed.
- **Next:** owner reviews those three stills, the pending wardrobe, the new location plates and the prop stills. Do not attach a prop until its still is approved. Do not expand Blender.

### 2026-12-08 — Cursor (props and location gaps)

- **Writer:** released. GPU idle. New pictures are pending review.
- **Did:** twenty-six generic prop stills under `_library/props`, not attached to any project. Ten location plates for gaps that were not already covered. Four defective wardrobe boards are held out of suggestion. SurveyBee is not in this studio and was not added.
- **Next:** owner reviews the prop stills and the new plates. Do not regenerate wardrobe. Do not build more Blender rooms. The living-room opening is still a pass-through into the kitchen, which is why the earlier edit became a doorway.

### 2026-12-08 — Cursor (overnight wardrobe and generation path)

- **Writer:** released. GPU idle. New pictures are pending review. Nothing was approved.
- **Assets:** thirty outfit boards and a contact sheet. Forty attempts, three seeds each. Four boards still fail and are recorded in CURRENT_STATE. Three fitted looks, one person each. One 9:16 Blender still. The text-only room plate beat the blockout-guided edit, so no further rooms were built. Prop sheets were not attached.
- **Code:** editorial must-keep stays out of image and motion prompts. A scene master is not footage. A shot list may be shorter than the format and must not be longer. The reference planner was not changed. Contract hashes are unchanged.
- **Removed:** `scripts/wardrobe-collection.ts`, `scripts/repair-wardrobe.ts`, `scripts/retire-actor-wardrobe.ts`. The wardrobe snapshot on D: stays.
- **Next:** owner reviews the contact sheet and the three looks. Do not start another wardrobe seed. Do not build more Blender rooms until the blockout itself is a real room.

### 2026-12-07 — Cursor (production correction)

- **Writer:** 5000, code only. No GPU and no paid planning.
- **Did:** Approved screenplay kept on apply. People-free prompts drop inherited people and contradictory scene geography, and keep the set the camera is on. CFG-1 bans stay out of the positive. "Beside" is not a side profile. Speaking directions survive. An ambience bed keeps the dialogue. Beats are stored on the project and shown on the Story sheet. 502/502 tests. Architectural development is frozen.
- **Next:** one human-reviewed screenplay, then one finished video through the existing gates. Little Things clips and script stay unapproved.

### 2026-12-07 — Cursor (Little Things production)

- **Writer:** 5000 until the owner reviews the new clips and the preview.
- **Did:** Oscar approved the three Gemini Kore takes. Two talking clips use those files as LoadAudio and mux the trimmed waveform. Four B-roll shots made. Park-walk take-1 reused. Voice-over placement has no end, so the 3.14 s line continues across the 3 s walk cut. Preview `renders/render_v1_preview.mp4`, 21.083 s, validation passed. Ending mouth check flagged. Clips and script are not approved.
- **Next:** owner watches the preview and the clips. A production final waits on those approvals. Retry the ending mouth when the GPU is free.

### 2026-12-07 — Cursor (Hannah Park Walk clip)

- **Writer:** released. GPU idle.
- **Did:** Oscar approved still `hannah-park-walk-s01-park-walk`. One non-experimental LTX 2.5 clip, seed 11, from that exact `scene_v1.png`. `take-1.mp4`, 1088×1920, 121 frames, 5.04 s, 79 s. Clip not approved.
- **Next:** owner reviews the clip. Do not regenerate the still. Wrong Car stays as left.

### 2026-12-07 — Cursor (Wrong Car plan applied, first still)

- **Writer:** 5000 Cursor until the owner reviews the `s01` still. No further GPU.
- **Applied:** revised Mode B plan, then production corrections only (hook = spoken line, fob in the right hand, one `parking-aisle` scene, `s00-aisle` environment master off the edit, played shots kept, 15 s). No source change.
- **Inspected:** `s00-aisle` dry run is Z-Image Turbo, no image input. `s01` routed to Qwen Image Edit multiref; image 1 is Hannah's approved master.
- **Generated:** one still, `s01-wrong-handle`, seed 11, 752×1392, `pending_review`, not experimental. Identity check advisory ok. Scene master and the other five shots were not generated. No clip.
- **Next:** owner approves or rejects `s01` before any clip. No auto-regenerate.

### 2026-12-07 — Cursor (Wrong Car Mode B repair)

- **Writer:** 5000 Cursor until owner Apply/reject of repaired `wrong-car-exp`. No GPU. Revised plan **not** applied (`project.json` shots still empty). Original run kept at `intelligence/run-1/`.
- **Did:** one paid repair cycle (concept→review). Props `car-a`, `car-b`, `fob` registered. Dry-run apply `ok`. No source, models, or GPU.
- **Spend:** this cycle **$0.0614**; cumulative **$0.1071** / $0.50 target / $1.00 max. Luna 82/100, **5 critical**. Hook vs spoken line still mismatch (chosen hook 1, story used hook 2).
- **Next:** owner reviews the revised plan. No second repair unless authorized. Inspector dry-runs only after Apply.

### 2026-12-07 — Cursor (Wrong Car Mode B preview)

- **Writer:** 5000 Cursor until owner Apply/reject of `wrong-car-exp`. No GPU. Plan is **not** applied (`project.json` shots still empty).
- **Did:** created experimental `wrong-car-exp` (The Wrong Car, `the-last-guardian`, cinematic-short, 15 s, 1080×1920, 24 fps, maxCut 6 s). Cast Hannah (`cast-hannah-schmidt` + voice). Check models: Sol/Terra/Luna verified. One paid Mode B run. Dry-run apply `ok`. Existing `wrong-car-b` / `wrong-car-a1` untouched.
- **Spend:** estimate worst $0.341 / with retries $0.683; actual **$0.0457** (6 calls, 1 concept retry, 0 failed). Target $0.50 / max $1.00. Luna 81/100, 0 critical.
- **Next:** owner reviews the Mode B plan. If approved, Apply then Inspector dry-runs for scene master `s01-wrong-handle` before any GPU. No auto-approve, no regenerate, no push.

### 2026-12-07 — Cursor (production validation start)

- **Writer:** none. Engineering frozen at `7de8d16`. No architecture, audits, new models, dependencies or Blender. No push until privacy + owner authorisation.
- **Next:** The Wrong Car practical experiment (one scene, three shots, one seed each). Owner reviews prompts and ComfyUI inputs before GPU. Mode B waits for paid authorisation. Formal 3-seed benchmark stays unused.

### 2026-12-07 — Cursor (production handoff)

- **Writer:** none. No D: writes and no GPU. Path claims empty. Engineering frozen for filmmaking unless a genuine production blocker appears.
- **Fixed:** storyboard lock chips use `lockTagsFromResolved` (same wardrobe, set, light and props as the Inspector). Talking clips condition on a project-file start image instead of dropping it for the actor portrait; `splitTalkingShots` keeps the still on every part. EDL lists each distinct media failure once.
- **Kept:** cinematic `format.maxCutS` 6 s; project budget $0.50 / $1.00; no new resolvers, recipes, models or Blender.
- **Verified:** `npm test` 487/487, typecheck, lint and `next build` clean.
- **Not done:** no paid call, no GPU generation, no push. Picture, motion, identity and voice quality are still untested.

### 2026-12-07 — Cursor (Grok-finding corrections)

- **Writer:** none. No D: writes and no GPU.
- **Fixed:** Z-Image size leftovers no longer go to Qwen; unexpected recipe leftovers are refused. Scene opening pose no longer overrides a later shot's start action. A stored final is current only while `renderInputsHash` matches. Pacing lives in `importDirectorDoc` only (draft still splits long lines). Dead `/lab` link removed. Gemini TTS times out at 120 s. `*.lnk` gitignored.
- **Kept:** cinematic `format.maxCutS` 6 s; project budget $0.50 / $1.00; no recipe graph changes.
- **Not done:** no paid call, no GPU generation, no push. Picture, motion, identity and voice quality are still untested.

### 2026-12-07 — Cursor (Grok reconciliation)

- **Writer:** none. No D: writes and no GPU. Claude Code and Grok were not editing; HEAD was `c633f29` and the only untracked file was the desktop shortcut.
- **Fixed:** PH1-006 render write-back and overlapping renders; PH1-007 direct GPU jobs now use the one lock; PH1-008 reference slots; PH1-009 failed intelligence rerun, wardrobe photo, scene replan, location follow-through, and Mode B pacing at `format.maxCutS`. A project's title call is charged to that project. Idea lists with no project stay on the studio ledger.
- **Not a recipe change:** the Wrong Car retry estimate moved from $0.6813 to $0.6814 because the shots instruction now names the editorial cut. Graphs, fingerprints, CFG, samplers and steps are unchanged.
- **Not done:** no paid call, no GPU generation, no push. Picture, motion, identity and voice quality are still untested.

### 2026-12-07 — Cursor (stabilization after the independent audit)

- **Writer:** none. Claude Code is not editing. Claim §A before D: or GPU.
- **Fixed:** PH1-004. A stored final render no longer shows Render as done when the script, claims or shot readiness would block a new final.
- **Kept:** uncommitted Mode B task version 3 (schema-fit checks) and the matching benchmark dry-run cost figures. The $0.0001 change is the estimate moving with the longer task text, and the harness compares the whole file.
- **Removed:** Checkpoint 1 archive, the 2026-12-02 recalibration folder, the December 3 port and architecture audits, the Checkpoint 3b handover, the Claude handoff note, and two one-off storyboard plans. Git history still has them.
- **Not done:** no paid model check, no GPU generation, no push. Picture quality is still untested.

### 2026-12-07 — Claude Code (Phases 2 to 7: architecture)

- **Commits (local, not pushed):** eb4b876, c1dbcfc, 49b8d92, 0d584e7, aedee4b, c5f7b9b, 4014cb4, 6e3fd7e, 3124931, 5fe5d9c, plus this docs commit.
- **Built:** production contract (story scenes, scene masters, links, start/end states, clip length vs cut); one resolver, reference planner and compiler; recorded reference roles; Generation Inspector; knowledge cards; modular intelligence tasks (mode B) with model verification; ledger totals; one voice timeline; benchmark briefs and frozen dry runs; legacy productions removed.
- **Report:** [ARCHITECTURE_REPORT_2026-12-07](ARCHITECTURE_REPORT_2026-12-07.md).
- **Verified:** `npm test` 90 files 464/464, typecheck, lint and `next build` clean. No paid calls, GPU runs, installs, pushes or D: writes; all 15 `project.json` files match the Phase 0 SHA256SUMS.

### 2026-12-06 — Claude Code

- **Director intelligence:** `src/lib/director/profiles.ts` (new) + `llm.ts` `writerSystemPrompt`/`scoreSystem`: DIRECTOR_PROMPT + brand-neutral WRITER_PACK + one profile from `docs/reference/PROFILES.md` (new) + health/brand sections only where they apply. Brand-neutral scorer. `start.ts` idea suggestions use chosen sections (no 3,500-char cut). `POST /api/director/prompt` + "Copy full Director prompt for ChatGPT" button (`director-paste.tsx`). `/api/director/generate` accepts `projectId`/`profile`/`brandId`. Parser presenter check uses MAX CUT.
- **MAX CUT per profile:** 3 s Shorts, 6 s cinematic-short (`PROFILE_MAX_CUT_S`); project start sets `format.maxCutS` from the brand's profile.
- **Schema:** optional `take.grade` (backward compatible; `take-grade.test.ts`). Not approval.
- **H3 ref2va:** recipe `recipes/minimax-h3-ref2va` (fingerprinted, not wired to a step); test T1 graded in `docs/reference/MODEL_EVIDENCE.md` (new); clip copied as a new file to `vitamin-morning-story/experiments/`. Registry entry updated.
- **Docs:** CLAUDE.md (new pointer), `.cursor/rules/studio.mdc`, AGENTS.md (engineering vs runtime instructions), DEVELOPER_GUIDE §5/§7, CURRENT_STATE, INDEX, reference README, 06-cinematography §8 evidence classes, 10-directing-craft terms.
- **Verified:** `npm test` 372/372, typecheck and lint clean. Fresh-agent navigation exercise: 10/10 answered from docs; stale README rule and recipe-list gap fixed.
- **Writer:** Claude Code (storyboard v2 stills outstanding). Nothing committed. No approvals made.

### 2026-12-04 (evening) — Claude Code

- **What / why:** Owner asked why our shorts look worse than Plot Party's and to "build everything we need". Causes found: mostly stills, stock-photo prompt endings mandated in the writer docs, the same soft light in every shot, no grade or grain, silence under the narration. Built: recipe `minimax-h3-i2v` (MiniMax H3 image-to-video as a third B-roll option, `motion.ts`), optional `durationS` on audio placements (plays a span of a file, faded, for ambience under one cut), style guide `docs/reference/08-realistic-short-look.md` (new mandatory prompt ending in WRITER_PACK and DIRECTOR_PROMPT), gap analysis `07-research/PLOTPARTY_GAP_ANALYSIS_2026-12-04.md`. Fixed: captions were sized by total text length, so every two-line caption came out tiny (`editor/ffmpeg.ts`, now sized by the longest line). Closed DEBT-005 (lint ignores `.next-*`).
- **Project `multivitamin-working-against-you`:** all 17 keyframes redrawn with the film-style prompts; 14 B-roll clips on H3 (5.875 s, 704×1248, 24 fps, with sound), 3 talking clips on LTX A2V. Edit: grade + grain in `edit.videoFilter`, H3 sound at -18 dB under each B-roll cut. Preview `renders/render_v6_preview.mp4` (50.6 s, 1518 frames, -14.4 LUFS, all checks pass). Everything is experimental / pending_review; nothing approved.
- **Files:** `recipes/minimax-h3-i2v/*`, `src/lib/projects/{motion,motion.test,schema}.ts`, `src/lib/editor/{edl,ffmpeg,editor.test}.ts`, `src/lib/models/registry.ts`, `eslint.config.mjs`, docs above, DEVELOPER_GUIDE.
- **Tests:** `npm test` 357/357 (after the caption fix, which added assertions to the editor test); `tsc` clean; `npm run lint` clean.
- **Debt / quality:** H3 takes ~4.3 min per 5.9 s shot on the 5090 (first includes model load). B-roll take selection must use `POST shots/<id>/review {selectTakeId}`; new takes are not auto-selected when one is already selected.
- **s01 fixed (owner OK):** the LTX talking clip kept putting the pill in her mouth because the start frame showed it raised by her face. New frame (scene v5) has the pills on the counter and hands low; take-4 talks cleanly and opens the edit (0–5.35 s). Captions moved to the lower third (`edit.textStyle.yFrac` 0.64) so they never cover faces. Previews: `renders/render_v8_preview.mp4` and the hook alone `renders/hook_v8_preview_5s.mp4`.
- **Unresolved:** pill prompts give no size, so pills render small; magnesium/calcium tablets should be written as large oblong (~2–2.5 cm). Lip sync on s11/s15 needs owner viewing. Owner feedback: frames lack humanity (one posed person, explainer script); next step proposed is to perfect a 5-second hook first.
- **Decisions:** none.
- **Writer released:** yes (4000).

### 2026-12-04 — Claude Code

- **What / why:** Optional "Finish: Kandinsky 2x" step (owner-approved). Side-venv Python (`scripts/kandinsky_finish.py`, settings from the 12-04 eval), GPU lock + empty ComfyUI queue + VRAM check, new `<name>_k2x.png` and `.json` provenance (model, MIT, settings, source sha), `scene.finishes[]`. Recipe preflight now refuses ComfyUI jobs while a finish holds the GPU. Button on storyboard cards, shot page, scene page. Model registered as `kandinsky-imagesr-2.0`.
- **Files:** `src/lib/finish/*`, `src/lib/scenes/{finish,schema,register}.ts`, `src/app/api/scenes/[id]/finish/route.ts`, `src/components/finish-button.tsx`, `shot-card.tsx`, shot and scene pages, `recipes/preflight.ts`, `models/registry.ts`, `scripts/kandinsky_finish.py`.
- **Tests:** 354/354 (`npm test`), `tsc` clean. Live: Hannah scene s01 v6 752×1392 → 1504×2784, 6.4 s inference, 47 s cold model load, peak 16.2 GB VRAM (nvidia-smi); still and approval unchanged. `next build` clean; eslint clean on changed files. Side-venv paths are joined as plain strings (Turbopack tried to trace them as app assets).
- **Debt / quality:** Found: `SCREEN_WORDS` in `projects/context.ts` matches "tablet" (a pill), which adds the phone-screen rule and puts a phone in the shot. Fixed with owner OK (2026-12-04): "tablet" alone no longer counts as a screen; "iPad" / "tablet computer|screen|device" still do. Test in `context.test.ts`.

### 2026-12-07 — Claude Code (Phase 0 and Phase 1)

- **Commits (local, not pushed):** 87324f5 (Phase 0 ledger), 87f91cb (A/B), 765cd4c (C), 3aa1e3e (D/E), a19fb8a (F), 8fee850 (G freshness), dd469d8 (D14), c24153a (D15), b113300 (H dashboard), e068aa4 (negative dedupe), plus this docs commit.
- **Fixed:** D1, D2, D4, D5, D6, D8, D9, D10 (honesty), D11, D13, D14, D15, D16, D17, D18; D3 and D12 partly (text); D7 open. Debt rows PH1-001…005 in §B.
- **Behaviour the owner will see:** older "Studio auto-check" approvals count as awaiting review (32 in the library at baseline); scripts need the owner's approval for a final render; stale images/clips show as "Stale or blocked".
- **Verified:** `npm test` 79 files 413/413, typecheck and lint clean. No paid calls, GPU runs, installs or D: writes. Path claim released.

### 2026-12-10 — Cursor (documentation archive)

Moved here from §D on 2026-12-14 so the live board stays at five handovers.

- **Writer:** none. No GPU. Pending Zynava research was not approved. No paid call.
- **Did:** Moved §E and the closed-debt paragraphs to `ENGINEERING_BOARD_ARCHIVE.md`. The live board keeps §§A–D, open and mitigated debt in full, and a one-line closed index. STANDARDS now follows D-018: the local Next.js app is the production UI. CURRENT_STATE no longer describes an empty-field topic assignment.
- **Verified:** documentation move only.
- **Next:** owner approves Zynava’s pending research, then the editorial replacement. No push.

### 2026-12-10 — Cursor (writer's toolbox)

Moved here from §D on 2026-12-14 so the live board stays at five handovers.

- **Writer:** none for GPU. Pending research written under Zynava. Approved research file not replaced. Nothing approved. No paid call.
- **Did:** Optional writer's toolbox in Protocol 05 creative judgment. Protocol 12: a fact is not a story, and educational is not a brand 5. Zynava story audience updated. Revised mission saved as `business-research.pending.md`. `topic-editorial.md` left until the owner approves.
- **Verified:** `npm test` **635** passed, **1** skipped. Typecheck clean. Lint one pre-existing `<img>` warning.
- **Next:** owner approves the pending research, then live Inspire. No push.

### 2026-12-10 — Cursor (creative judgment and headlines)

Moved here from §D on 2026-12-14 so the live board stays at five handovers.

- **Writer:** none for D: or GPU. Dev on **5000** restarted so the next Inspire/Explore reads the new protocols. No paid call. Nothing approved. Approved research unchanged.
- **Did:** Protocol 05 creative judgment now teaches originality, audience motivation, emotional craft, and an ethical attention check. Explore’s three-line section is headline craft; the “no headlines” output line is gone. Optional shapes are not templates. Inspire’s history note asks for a new territory, not only new wording. Protocol 12 keeps six weights; engagement is the pull to keep watching.
- **Verified:** `npm test` **635** passed, **1** skipped. `typecheck` clean. `lint` one pre-existing `<img>` warning.
- **Next:** owner acceptance test on `/`. No push.

### 2026-12-10 — Cursor (structural cleanup closure)

Moved here from §D on 2026-12-14 so the live board stays at five handovers.

- **Writer:** dev on **5000** restarted for smoke only. No GPU. No paid model call. Nothing approved.
- **Did:** Closed Start Project structural cleanup: kept `start-project.tsx` as the orchestrator; added `confirmReq` / `workflow-guards.ts` so late confirm-topic responses cannot restore a superseded decision; new explore clears in-flight evaluation busy state; removed pre-await session write on confirm. Fourteen regression tests (mocked delayed fetch). Story-first inspire/explore/eval paths and `start-project-files/` presentational split included in this checkpoint.
- **Verified:** `npm test` **635** passed, **1** skipped (`business-onboarding.live.test.ts`). `typecheck` clean. `lint` one pre-existing warning (`business-profiles-workspace.tsx` `<img>`). `http://127.0.0.1:5000/` **200**; one listener on port **5000**.
- **Next:** owner returns to creative production. No push.

### 2026-12-09 — Cursor (optional pages, stable decision)

Moved here from §D on 2026-12-10 so the live board stays at five handovers.

- **Writer:** none. No GPU. No paid model or Tavily call. Nothing approved. `05` and `12` unchanged.
- **Did:** A Master Content Brief no longer requires Tavily. `POST …/research` calls Sol unless the body says `external: true`. A key alone does not search. A requested search that fails stays honest and does not erase a completed brief. Protocol 13 still hunts curiosity, and it allows a brief with no pages without inventing sources. The confirmed decision id is stored in the browser tab, so a refresh opens the same project. A new explore or a different card can still start a second production with the same wording.
- **Verified:** `npm test` 580/580, including the frozen benchmark. `tsc`, `lint`, and `next build` clean. No paid calls.
- **Next:** owner tests Creative Studio on port 5000. Develop brief does not read pages. "Also read public pages" is the only live Tavily request. No headlines. No push.

### 2026-12-09 — Cursor (readability audit)

Moved here from §D on 2026-12-10 so the live board stays at five handovers.


- **Writer:** none. No GPU. No paid call. `05`, `12`, and `13` unchanged. Tavily behavior unchanged.
- **Did:** Confirmed the research coordinator still delegates prompts, quote checks, and HTTP. Corrected the provider header, which had omitted Tavily. Added the agent navigation and model map to DEVELOPER_GUIDE. DEBT-009 stays open and now names the routes that still catch locally. DEBT-001 now states the research hold is one process.
- **Verified:** `npm test` 574/574, including the frozen benchmark. `tsc`, `lint`, and `next build` clean. Browser opened `/` and showed the composer. Explore was not clicked.
- **Next:** owner reviews the audit and the separate Tavily recommendation. No headlines. No push.

