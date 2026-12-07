# AI Production Studio — Independent architecture audit (read-only)

**Date:** 2026-12-07 (America/New_York)  
**Auditor:** Cursor Agent (independent reconnaissance; no implementation)  
**Assignment:** Owner authorization for full architectural audit after Claude Code Phases 0–7  
**Git at audit start:** `7a92fcae3e4ac71cdac8789aea186fda6453bd84` on `master` (`origin/master` **ahead 25**, not pushed)  
**Git at audit end:** same HEAD (no repo changes except this file)

**Evidence labels:** **VERIFIED** (command, test, or file read in this session) · **REPORTED** (prior checkpoint or Claude handover; cross-checked where possible) · **CANNOT VERIFY** (needs GPU, paid API, or owner action)

No paid API calls, GPU jobs, `D:\` writes, `.env` reads, installs, or code edits were performed.

---

## 1. Executive summary (for chat — full detail below)

Claude Code’s Phases **0–7 are largely committed and wired into the live app**: one **generation path** (`production/plan.ts` → `generate.ts`), a **versioned contract** inside `project.json`, **dynamic references**, **capability-aware negatives**, **Generation Inspector**, **knowledge cards**, **Mode B intelligence** (orchestrator + tasks), **benchmark harness** (frozen dry runs), and **removal of `/productions` and `/lab`** from the tree at HEAD. **VERIFIED:** `npm test` **466/466**, `tsc --noEmit` clean, `eslint .` clean.

**Stability:** The codebase is **build-ready** per the Dec 7 handover (`next build` after legacy removal). **Runtime stability** on the owner’s machine was not re-probed in this session (no HTTP crawl). A prior incident (client import reaching `node:fs`) was fixed with `steps.ts` + `client-boundary.test.ts` **VERIFIED** in suite.

**Incomplete / in flight:**

| Item | Status |
|---|---|
| **Uncommitted working tree** | `tasks.ts` / `tasks.test.ts`: Mode B task **version 3**, schema `fits()` validation, richer review input — **not on HEAD** |
| **Benchmark JSON** | Tiny cost-estimate drift ($0.3406 → $0.3407) in frozen reports — **uncommitted**; harness may fail until reports updated or reverted |
| **Sol / Terra / Luna** | Layer models **not verified** on a real key until owner runs **Check models** — **by design** |
| **Visual / GPU / paid** | Wardrobe, location plates, negatives, continuity — **code-tested only** (PH1-001/002, ARCH-004) |
| **Documentation** | Several docs still cite **`sources.ts`**, **`/lab`**, **`/productions`**, port **4000**, and “Phase 2 not started” — **stale** vs HEAD |
| **Engineering board §A** | Writer row still names **Claude Code on :5000** from 2026-12-06 — treat as **historical**; clear on next writer session |

**Dual architecture?** **No competing image prompt engines** remain (`enginePrompts` / `sources.ts` **removed** — **VERIFIED** grep). **Two planning entry points** remain **intentional**: (A1) single-pass Director paste / `director/llm.ts`; (B) modular `intelligence/orchestrator.ts` → same `director/apply.ts`. **One ComfyUI submission path** for keyframes/clips via `plan.ts`. **Separate:** `draft.ts` “Draft my video” batch orchestration (still uses storyboard/clip queues → `generate.ts`).

**Can you create connected scenes and storyboard images today?** **Yes, in software:** Scenes step (`/projects/[id]/scenes`), story scenes in `project.json`, shot fields (link, states, scene-master), storyboard grouping, and keyframe dry runs through the new plan. **Requires:** dev server, ComfyUI for real pixels, owner approvals; existing media will show **stale** (ARCH-002). **Connected continuity quality** is **unproven** until benchmark or production GPU runs.

**Recommended continuation (Cursor handoff):** Commit or discard uncommitted `tasks.*` and benchmark JSON; refresh **CURRENT_STATE** (remove contradictory Phase 1 “Phase 2 not started”); update **DEVELOPER_GUIDE §4** (`baseline.ts` / `plan.ts`, not `sources.ts`); link this audit from **08-checkpoints/INDEX.md**; clear board writer row; owner **Check models** then optional **benchmark protocol** (paid plan + GPU one job at a time).

---

## 2. Scope and boundaries

- **Read-only** except this checkpoint document.
- **Verified locally:** vitest, typecheck, lint, git tree, source reads, recipe manifests.
- **Not run:** `next build` (mutates `.next`), live browser smoke on :5000, ComfyUI queue, SHA256 re-check of all 15 `project.json` on D: (prior report **REPORTED** still valid).

---

## 3. Git and change inventory

### 3.1 Baseline comparison

| Milestone | Commit | Notes |
|---|---|---|
| Phase 0 baseline | `1aaad50` (parent of `87324f5`) | **REPORTED:** 372 tests, ~21.4k LOC non-test TS |
| Phase 0 ledger | `87324f5` | Budget guard |
| Phase 1 | `87f91cb` … `b113300`, `b3c7c11` | Prompt honesty, approval, freshness v2 |
| Phase 2–3 core | `eb4b876`, `c1dbcfc`, `49b8d92` | Contract, references, compiler |
| Phase 4–7 | `c5f7b9b` … `5fe5d9c` | Cards, Mode B, ledger totals, timeline, benchmark, legacy removal |
| Post-handover | `7a92fca` | Mode B: story **beats**, scene/shot validation intent |
| Docs consolidation | `d77959c` | `ARCHITECTURE_REPORT_2026-12-07.md` |

**25 commits** after Phase 0 baseline on local `master` (includes docs and H3 note `9c0a6c5`).

### 3.2 Uncommitted work (at audit time)

| Path | Nature |
|---|---|
| `src/lib/intelligence/tasks.ts` | Task defs **version 2 → 3**; `fits()` against `StorySceneSchema` / `ShotStateSchema`; performance length cap; review task clarified (not Director paste rules); beats feed scenes input **already on committed `7a92fca`** partially — diff adds **schema-fit validation** |
| `src/lib/intelligence/tasks.test.ts` | Tests for new validation |
| `docs/benchmark/reports/*.dry-run.json` | Sub-cent estimate drift only |
| `AI Production Studio.lnk` | Untracked shortcut (ignore) |

**Assessment:** Claude’s allowance exhaustion likely left **Mode B hardening uncommitted**, not a half-wired generation core.

### 3.3 Scale (VERIFIED, this session)

| Metric | Phase 0 (REPORTED) | Now (VERIFIED) |
|---|---|---|
| Test files / tests | 73 / 372 | **90 / 466** |
| Production `src/**/*.ts(x)` (excl. tests) | ~21,464 lines | **~24,458 lines** |
| `src/lib/production/` | — | **9 files, ~1,263 lines** |

Net growth is **explained** by `production/*`, `intelligence/*`, `inspect.ts`, `benchmark/harness.ts`, knowledge loader, timeline tests, client-boundary test — not by duplicate prompt stacks.

---

## 4. Architectural inventory (high level)

Single **Next.js 16** App Router app; persistence **JSON on D:**; ComfyUI **127.0.0.1:8188**. Authoritative map: [DEVELOPER_GUIDE.md](../DEVELOPER_GUIDE.md) §1a — **mostly accurate** except §4 stale-hash paragraph (see §20).

| Subsystem | Primary location | Maturity |
|---|---|---|
| Project schema / store | `projects/schema.ts`, `store.ts` | **Implemented** — story scenes, shot contract fields |
| Five-step UX + Scenes | `projects/steps.ts`, `progress.ts`, `app/projects/[id]/*` | **Implemented** — Cast → … → Render; **Scenes** step added |
| Production contract | `production/contract.ts`, `resolve.ts` | **Implemented**, tested |
| Plan → ComfyUI | `production/plan.ts`, `capabilities.ts`, `references.ts`, `compiler.ts` | **Implemented** — single path for run, dry run, freshness |
| Generation records | `production/record.ts` | **Implemented** — per run |
| Inspector | `production/inspect.ts`, `shots/.../inspect` | **Implemented** — planned vs executed |
| Director paste / apply | `director/parse.ts`, `apply.ts` | **Implemented** — STORY SCENE, contract fields |
| Director LLM (A1) | `director/llm.ts` | **Implemented** — optional; off by default |
| Mode B intelligence | `intelligence/tasks.ts`, `orchestrator.ts`, `models.ts` | **Implemented** — **models unverified** until Check |
| Knowledge cards | `knowledge/cards.ts`, `docs/knowledge/cards/` | **Implemented** |
| Cost ledger | `cost/ledger.ts`, `providers.ts` | **Implemented** — paid-calls guard test |
| ComfyUI recipes | `recipes/*` | **Active** — Qwen multiref negative in manifest v1.1.0 |
| Talking clips | `ugc/generate.ts`, LTX two-stage | **Implemented** (CP3b path) |
| Render / EDL | `editor/edl.ts`, `voicePlacements` | **Implemented** — shared with captions |
| Legacy productions | — | **Removed at HEAD** (files absent — **VERIFIED** `Test-Path`) |
| Draft my video | `projects/draft.ts` | **Parallel orchestration** — not a second prompt engine |

---

## 5. Before / after architecture

| Area | Before (pre–Phase 1, ~`1aaad50`) | After (HEAD) | Connected to live app? |
|---|---|---|---|
| Image/motion prompts | `enginePrompts` / `context.ts` assembly | `compiler.ts` from **resolved shot** | **Yes** — `generate.ts` |
| Reference selection | Keyword angles + duplicate portrait slots | `references.ts` slots + roles on record | **Yes** |
| Source hash / stale | Partial | `plan.ts` `sourceHash` via `baseline.keyframeSource` | **Yes** — `freshness.ts` |
| Negatives | Honesty-only / unwired Qwen | Manifest `negative` → node 9 | **Yes** — dry runs in tests |
| Scene continuity | Text-only locations/wardrobe | Story scenes, states, scene masters | **Yes** — UI + parser |
| Planning | Director paste only | + Mode B tasks | **Yes** — Story panel API |
| Provenance labels | Guessed “angle reference” | Recorded roles | **Yes** — `graph.ts` tests |
| `/productions`, `/lab` | Second timeline | **Deleted** | **Yes** — routes 404 at build |

**Verdict:** A **genuine consolidation**, not a wrapper on top of the old prompt layer. Residual overlap: **`continuity.ts`** still owns **recipe routing rules** consumed by `plan.ts`; **`reference-angles.ts`** used inside `references.ts` (appropriate specialization).

---

## 6. Code complexity (top production files)

Excludes tests, recipes JSON, docs.

| Lines | File | Responsibility | Concern |
|---:|---|---|---|
| 568 | `director/parse.ts` | Director paste parser | **DEBT-007** — many section types; cohesive but large |
| 298 | `intelligence/orchestrator.ts` | Mode B runs, stale graph, apply | Acceptable orchestrator size |
| 285 | `projects/schema.ts` | Zod project model | Expected monolith |
| 275 | `projects/generate.ts` | GPU keyframe/clip entry | Clear; delegates to `plan.ts` |
| 275 | `projects/draft.ts` | One-click draft pipeline | Second workflow; uses queues |
| 263 | `provenance/graph.ts` | Graph walk for UI | Complex domain |
| 261 | `intelligence/tasks.ts` | Task schemas + validation | Growing; uncommitted diff adds more |
| 248 | `projects/dialogue.ts` | Cuts / voice timing helpers | Still used by draft + editor |
| 243 | `director/apply.ts` | Import merge semantics | Critical; tested |
| 240 | `projects/continuity.ts` | Locks, routing, MUST lists | Still central |
| 173 | `production/references.ts` | Slot planner | Focused |
| 151 | `production/compiler.ts` | Prompt compiler | Focused |

**Duplication noted:** `MULTIREF_RECIPE` constant in both `production/plan.ts` and `actors/reference-angles.ts` (low risk).

**Removed (VERIFIED absent):** `projects/sources.ts`, `enginePrompts`, `lib/productions/*`, `app/lab/*`.

---

## 7. Phase completion matrix (Claude authorization)

| Phase | Declared outcome | Committed? | Verified evidence | Gaps |
|---|---|---|---|---|
| **0** | Ledger, baseline | **Yes** `87324f5` | Ledger tests | — |
| **1** | Prompt honesty, approval, freshness, provenance | **Yes** | Phase 1 report + tests | D7/D12 partly until references |
| **2–3** | Contract, resolver, references, compiler, plan | **Yes** `eb4b876`+ | `resolve`, `compiler`, `references-flow` tests | Visual untested |
| **3b** | Scene masters, UI, Director fields | **Yes** `c1dbcfc` | `plan-edit`, UI routes | — |
| **4** | Knowledge cards | **Yes** `c5f7b9b` | `cards.test.ts` | Vault lessons (Shot Director, etc.) **not** separate code — distillation only |
| **5** | Mode B tasks + API + Story panel | **Yes** `4014cb4` | `orchestrator.test.ts` (mocked fetch) | **Real models unchecked**; **uncommitted** task v3 validation |
| **6** | Benchmark briefs + harness | **Yes** `3124931` | `harness.test.ts` | **Not run** on GPU |
| **7** | Legacy removal, docs, build | **Yes** `5fe5d9c`, `d77959c` | Productions paths gone; tests green | Stale docs list |
| **Post** | Beats → scenes/shots | **Yes** `7a92fca` | `tasks.test.ts` on HEAD | Uncommitted extends validation |

---

## 8. Defect resolution matrix

### 8.1 D1–D18 (from [PHASE1_REPORT_2026-12-07.md](PHASE1_REPORT_2026-12-07.md))

| ID | Summary | Status | Evidence |
|---|---|---|---|
| D1 | MUST KEEP / NOT APPEAR dropped | **Fully corrected (deterministic)** | `continuity.ts`, import tests |
| D2 | All props injected | **Fully corrected** | Shot-scoped props |
| D3 | Prop sheet size | **Partially corrected** | Text still drives size; **PH1-002** |
| D4 | Identity auto-remake | **Fully corrected** | Advisory only |
| D5 | Glasses forced | **Fully corrected** | |
| D6 | Actor lock default | **Fully corrected** | |
| D7 | Locations text-only | **Implemented; visual untested** | Location plate routing — `references-flow.test.ts` |
| D8 | Brand look injected | **Fully corrected** | |
| D9 | Packaging keyword | **Fully corrected** | |
| D10 | Negative honesty / wiring | **Fully corrected** | Qwen node 9 manifest; capabilities tests |
| D11 | Keyword reference angle | **Fully corrected** | `reference-angles` by framing |
| D12 | Wardrobe text-only | **Implemented; visual untested** | Wardrobe photo slot — PH1-001 |
| D13 | Stale ignores inputs | **Fully corrected** | `plan.ts` hash (doc still says `sources.ts`) |
| D14 | Text without font | **Fully corrected** | Render gate |
| D15 | Script / claims gate | **Fully corrected** | |
| D16 | Auto-approval | **Fully corrected** | |
| D17 | Provenance negative walk | **Fully corrected** | |
| D18 | Voice direction ignored | **Fully corrected** | |

### 8.2 D19–D23

**No D19–D23 identifiers exist in the repository** (grep across `docs/` and `src/`). The authorization brief may refer to findings outside git. **Proxy mapping** to current debt:

| Proxy ID | Board row | Status |
|---|---|---|
| Brand ids in code | ARCH-001 | Open |
| Post-refactor stale media | ARCH-002 | Open (expected) |
| No generation record on old takes | ARCH-003 | Open |
| Removed keyword sanitizer | ARCH-004 | Open (visual untested) |
| Render not re-validated | PH1-004 | Open |

### 8.3 PH1-001 – PH1-005

Aligned with [ENGINEERING_BOARD.md](ENGINEERING_BOARD.md) §B — **REPORTED** and consistent with code review: 001/003 closed in code; 002 mitigated; 004/005 open.

---

## 9. Production intelligence (Mode A vs B)

| Layer | Model env (`intelligence/models.ts`) | Verified on key? | Tasks |
|---|---|---|---|
| Sol | `gpt-6.2-sol` | **Unchecked** until `verifyModels()` | concept, story |
| Terra | `gpt-6.1-terra` | **Unchecked** | scenes, shots |
| Luna | `gpt-6-luna` | **Unchecked** | review (+ draft suggest paths elsewhere) |

**VERIFIED:** No fallback to another model — `modelForLayer` throws if not **verified**. All paid text via `cost/providers.ts` (`paid-calls.test.ts`). Orchestrator: **single apply path** through `importDirectorDoc`. **Large prompts:** Director writer still uses WRITER_PACK + profile; Mode B uses **knowledge cards** with budgets.

---

## 10. Shared production contract

- **Authority:** fields live in **`project.json`** (`storyScenes`, shot `sceneId`, `link`, `state`, `role`, `clipS`, `references`, etc.) with revision **`contractRevision`** from plan (**VERIFIED** `contract.ts`).
- **Not a second database:** no parallel `productions.json` at HEAD.
- **Owners:** `CONTRACT_OWNERS` + Mode B `owns` fields — **TypeScript enforces apply**, not models overwriting each other blindly.
- **Generic:** No story-specific hardcoding found in `compiler.ts` / `references.ts` (brand rules via profiles).

---

## 11. Scene and continuity (connected productions)

| Capability | Schema + API | Owner UI | Generation |
|---|---|---|---|
| Reusable location | `locations/` | Scenes library | Plate as canvas when approved |
| Narrative story scene | `storyScenes[]` | `/projects/[id]/scenes` | Writer blocks + Mode B |
| Shot in scene | `shot.sceneId`, `link` | Shot page panel | `resolve.ts` inheritance |
| Scene master | `role: scene-master`, `masterShotId` | Scene plan | Reference candidate when approved |
| State continuity | `state.start/end` | Shot page | Compiler + advisory notes |
| Intentional discontinuity | `time-jump`, `montage`, … | Link enum | Not flagged as error |

**Answer:** **You can author and generate against connected scene data today.** Whether results are **visually connected** is **CANNOT VERIFY** without GPU.

---

## 12. Reference selection (summary trace)

1. `loadFacts` → actors + locations with plates  
2. `resolveShot` → wardrobe, set, locks from contract  
3. `availableReferences` → candidates with reasons  
4. `planReferences` → recipe slots (`capabilities.imageSlots`)  
5. `generate.ts` uploads → `patchWorkflow`  
6. `buildRecord` + provenance roles  

**Qwen multiref:** **3 image slots** — image1 canvas; **VERIFIED** `capabilities.test.ts`. Empty slots duplicate image1 per graph requirement.

---

## 13. Image generation trace (fixture-level, no GPU)

Representative paths **VERIFIED** via `references-flow.test.ts`, `projects.test.ts`, `benchmark/harness.test.ts`:

| Shot type | Recipe tendency | Key functions |
|---|---|---|
| Character + actor | `qwen-*-multiref` | `planKeyframe`, `compileShot`, `planReferences` |
| Environment, no cast, plate | Reroute to Qwen reference | `references.ts` + route in `plan.ts` |
| Prop / wardrobe | Extra slots + prompt lines | `compiler.ts` notes |

Downstream **does not** silently rewrite prompts after `compiler.ts` except **routing** persist on shot when recipe changes (`generateLockedKeyframe`).

---

## 14. ComfyUI conditioning

| Recipe | Negative | VERIFIED |
|---|---|---|
| `qwen-image-edit-2511-*` v1.1.0 | `targets.negative` → encoder node 9 | manifest on disk |
| `z-image-turbo-portrait` | Zeroed; bans in positive | `capabilities.ts` |
| `ltx-2.5-i2v` | Recorded no-effect | capabilities |

Sampler/steps/CFG: **unchanged** per architecture report — not re-diffed graph-by-graph in this audit.

---

## 15. Generation Inspector

- **Planned:** dry run via same `plan.ts`  
- **Executed:** `recordFile` on take; **does not rewrite** when project edited later — **VERIFIED** `inspect.test.ts`  
- **Gap:** pre-2026-12-07 takes lack records (ARCH-003) — historical graph only  

---

## 16. Video, voice, editorial

- **Clips:** talking → UGC LTX path; b-roll → `planClip` + motion recipe  
- **Voice direction:** consumed in TTS path (Phase 1)  
- **Timeline:** `voicePlacements` shared by EDL + captions — **VERIFIED** `editor/timeline.test.ts`  
- **Clip audio in final render:** test confirms not mixed incorrectly (timeline tests)

---

## 17. Knowledge architecture

- **Active:** `docs/knowledge/cards/*` selected by layer/task (`knowledge/cards.ts`)  
- **Still used for Director:** WRITER_PACK, PROFILES, DIRECTOR_PROMPT  
- **Reference-only in repo:** OpenMontage and Shot Director notes in `docs/07-research` are not executed as code. The 2026-12-02 recalibration folder was removed after this audit.  

---

## 18. Budget and operations

- **Guard:** `guardedCall` reserve/settle — ledger tests  
- **Target $0.50 / max $1.00** per video — documented in DEVELOPER_GUIDE §4a  
- **Mode B estimate** on intelligence status — orchestrator tests  
- **DEBT-001/002:** concurrent servers still **mitigated by ops** only  

---

## 19. Frontend workflow

| Step | Backend wired | Notes |
|---|---|---|
| Cast | Yes | |
| Scenes | Yes | Story scenes editor |
| Story | Yes | Director + Mode B panel |
| Storyboard | Yes | Scene groups when `storyScenes` present |
| Production | Yes | |
| Render | Yes | Gates per Phase 1 |
| Inspect | Yes | Per-shot |

**Progressive disclosure** preserved; Advanced page retained.

---

## 20. Documentation governance (reconciliation)

| Document | Issue | Recommendation |
|---|---|---|
| [DEVELOPER_GUIDE.md](../DEVELOPER_GUIDE.md) §4 | Says `sources.ts` for `sourceHash` | Update to `plan.ts` / `baseline.keyframeSource` |
| [CURRENT_STATE.md](../CURRENT_STATE.md) | §Phase 1 says “Phase 2 not started”; §94 says productions “legacy” not removed | Reconcile with Dec 7 architecture section |
| [APPROVAL_GATES.md](../06-production/APPROVAL_GATES.md) | Cites `lib/productions` | Update Gate 5 wording |
| [APPROVAL_UI.md](../06-production/APPROVAL_UI.md), [ugc-studio.md](../03-studios/ugc-studio.md) | `/lab` URLs | Remove or mark historical |
| CURSOR_HANDOVER.md | Pre-CP3b, `/lab` live | **Removed** in the stabilization that followed this audit |
| [projects/baseline.ts](../../src/lib/projects/baseline.ts) comment | Mentions `sources.ts` | Comment-only fix when editing |
| [ENGINEERING_BOARD.md](ENGINEERING_BOARD.md) §A | Stale writer claim | Clear on next session |
| [ARCHITECTURE_REPORT_2026-12-07.md](ARCHITECTURE_REPORT_2026-12-07.md) | Implementation truth for Phases 2–7 | **Retain** — mostly accurate |
| [PHASE1_REPORT_2026-12-07.md](PHASE1_REPORT_2026-12-07.md) | Historical; wrong on Qwen topology | **Retain** with pointer to ARCH report §5 |
| ARCHITECTURE_AUDIT_2026-12-03.md | Port 4000, productions exist | **Removed** in the stabilization that followed this audit |

---

## 21. Testing

| Area | Covered? |
|---|---|
| Contract / resolve / compiler | Yes |
| References + flow | Yes |
| Negatives / capabilities | Yes |
| Inspector | Yes |
| Mode B (mocked) | Yes |
| Budget / paid path guard | Yes |
| Client boundary | Yes |
| Benchmark dry-run freeze | Yes — **may fail if uncommitted JSON committed without harness update** |
| Real ComfyUI / OpenAI / visual QC | **No** — false confidence risk for PH1-001/002/004 |

**This session:** 466 tests passed in 4.16s.

---

## 22. Production readiness (capability classes)

| Capability | Class |
|---|---|
| New project, format, cast, locations | **Operational** (file-backed) |
| Story scenes + shot contract in UI | **Operational** (verified routes/components) |
| Plan keyframe (dry run) | **Operational** (tests + Inspector) |
| Generate keyframe/clip (GPU) | **Implemented, untested** this session |
| Mode B paid planning | **Implemented; blocked** until models checked |
| Approve + gates | **Operational** (owner must re-approve stale media) |
| Final render | **Implemented**; PH1-004 render re-check gap |
| Connected short-form quality | **Blocked on verification** (benchmark not run) |

---

## 23. Stability assessment

| Check | Result |
|---|---|
| Unit/integration tests | **PASS** 466/466 |
| TypeScript | **PASS** |
| ESLint | **PASS** |
| Legacy routes at HEAD | **Absent** |
| Dual prompt stack | **Absent** |
| Client/server import leak | **Guarded** by test |
| Working tree | **Dirty** — 4 files |
| `next build` | **Not re-run** — last **REPORTED** pass on `5fe5d9c` |

---

## 24. Implementation handoff (for Cursor)

### 24.1 Completed (safe to rely on)

- Production pipeline: `production/*` + `generate.ts` integration  
- UI: Scenes step, shot continuity panel, storyboard scene groups, Inspector page  
- Mode B: routes under `/api/projects/[id]/intelligence`, Story panel UI  
- Tests and lint clean on **committed** HEAD  

### 24.2 Unfinished / owner-dependent

1. **Commit decision** on uncommitted `tasks.ts` v3 validation (recommended: finish tests, commit as small follow-up).  
2. **Revert or regenerate** benchmark dry-run JSON to match harness.  
3. **Documentation sweep** (DEVELOPER_GUIDE §4, CURRENT_STATE contradictions, APPROVAL_* lab links) — no code required.  
4. **Clear ENGINEERING_BOARD §A** writer row; set Cursor as writer when running dev + GPU.  
5. Owner: **Check models** → optional **benchmark** (paid B + GPU keyframes per README).  
6. Regenerate or accept **stale** shot media (ARCH-002).  

### 24.3 Blockers

| Blocker | Owner action |
|---|---|
| Layer models unchecked | Check models on Story step |
| GPU verification | ComfyUI up, one job at a time |
| Stale approvals | Re-review images/clips after prompt change |
| QA-001 / QA-002 (board) | End-to-end owner-signed UGC still open |

### 24.4 Recommended continuation point

**Start here:** `docs/benchmark/README.md` after committing WIP intelligence validation and fixing doc drift. **Do not** reintroduce `sources.ts` or parallel prompt paths. **Use** Inspector dry-run on benchmark fixture shots before first paid call.

### 24.5 Safe resume checklist for Cursor

1. `git status` — resolve uncommitted intelligence + benchmark files.  
2. `npm test && npm run typecheck && npm run lint`.  
3. Claim writer on board §A if using :5000 + D:.  
4. Read `ARCHITECTURE_REPORT_2026-12-07.md` for intended behavior; use **this audit** for honesty on gaps.  

---

## 25. Audit trail

| Item | Value |
|---|---|
| Audit start HEAD | `7a92fcae3e4ac71cdac8789aea186fda6453bd84` |
| Audit end HEAD | `7a92fcae3e4ac71cdac8789aea186fda6453bd84` |
| Findings outdated if | New commits land after audit; uncommitted `tasks.ts` merges |

---

*End of independent audit.*