# Architecture report: Phases 2 to 7 · 2026-12-07

Consolidated report for the "Complete Architectural Implementation Authorization" (§1–21). Phase 0 and Phase 1 are in [PHASE1_REPORT_2026-12-07](PHASE1_REPORT_2026-12-07.md).

**Evidence labels used below**
- **IMPLEMENTED:** the code exists and is committed.
- **VERIFIED:** checked deterministically by tests, dry runs or file hashes on this machine.
- **UNTESTED:** depends on what the models do with real pictures, voice or paid calls. None of that has been run.

No paid API call, GPU job, dependency install, model download, remote push or write to `D:\AI-Movie-Studio` was made. Nothing was approved for the owner.

---

## 1. Outcome in one page

| Area | State |
|---|---|
| One versioned production contract inside `project.json` | IMPLEMENTED, VERIFIED |
| Story scenes, scene masters, links, start and end states, clip length apart from cut length | IMPLEMENTED, VERIFIED |
| One resolver, one reference planner, one compiler, one path for runs, dry runs and freshness | IMPLEMENTED, VERIFIED |
| Capability-aware negatives (no CFG, sampler or step changes) | IMPLEMENTED, VERIFIED |
| Generation Inspector (planned, submitted, recorded; never reconstructed) | IMPLEMENTED, VERIFIED (also viewed read-only on the owner's server) |
| Knowledge cards, deterministic per layer and task | IMPLEMENTED, VERIFIED |
| Modular tasks (mode B) with model verification, repair, budget | IMPLEMENTED, VERIFIED with a fake OpenAI only |
| **Sol, Terra and Luna availability on the real API key** | **Not verified.** No layer is marked active. The owner's "Check models" button (a free model-list call) has not been pressed. |
| Ledger totals (model, tokens, retries, latency, outstanding) | IMPLEMENTED, VERIFIED |
| One voice timeline for render and captions; clip audio never mixed | IMPLEMENTED, VERIFIED |
| Benchmark readiness (two briefs, frozen dry runs, seeds, cost, acceptance) | IMPLEMENTED, VERIFIED. Not run. |
| Legacy productions and Production Lab removed | IMPLEMENTED, VERIFIED (`next build` passes) |
| Picture, motion, identity and voice quality | **UNTESTED.** No claim is made that any of it improved. |

---

## 2. Architecture

```text
Brief ──► Planning ──────────────────────────────► project.json (contract c2:…)
          A1: director/llm.ts (single pass)        │  storyScenes, shots (sceneId, link,
          B : intelligence/orchestrator.ts         │  state.start/end, performance, clipS,
              concept, story (Sol)                 │  references, role), continuity,
              scenes, shots (Terra)                │  script lines + voiceDirection, edit
              review (Luna, advice only)           │
          both → director/apply.ts importDirectorDoc (Preview, then Apply)
                                                   ▼
          production/resolve.ts    one resolved shot, each value tagged with its source
          production/references.ts candidates → selection → recipe slots (roles recorded)
          production/compiler.ts   image + motion prompts, negative per capability
          production/plan.ts       planKeyframe / planClip: the only path for run,
                                   dry run and freshness (source hash)
                                                   ▼
          ComfyUI recipes (unchanged sampling) ──► record.ts generation record per run
                                                   ▼
          inspect.ts (Generation Inspector) · editor/edl.ts + voicePlacements ──► render
          cost/ledger.ts guards every paid call (reserve → settle, append-only)
```

- **One orchestrator.** TypeScript, in this app.
- **One contract.** `production/contract.ts`, revision `c2:<hash>` from the plan only.
- **One OpenAI connection.** `cost/providers.ts` is the only file that calls OpenAI text endpoints; `paid-calls.test.ts` enforces it.

---

## 3. Contract, scenes and shots (§5–6)

- **Story scenes** (`project.storyScenes`, IMPLEMENTED and VERIFIED in `resolve.test.ts` and `plan-edit.test.ts`).
  - Each scene holds: place (a library location or words), time of day, lighting, environment, cast with wardrobe (text, or a wardrobe item with a clothing photo), appearance and position, props, blocking, and an optional scene master.
  - Edited on the Scenes step ("Story scenes").
  - Written by the Director as a `STORY SCENE <id>` block.
- **Shots.**
  - `sceneId`, `role` ("shot" or "scene-master"), and `link`: same scene, continuous, new scene, time jump, montage, flashback, parallel or POV.
  - `state.start` and `state.end`, holding action, positions, expression, and props with where they are.
  - `performance`, and `clipS`, the source clip length, kept apart from `durationS`, the planned cut.
- **Connected shots.** A "same scene" or "continuous" shot inherits the previous shot's end state unless it states its own start.
- **Intentional discontinuities.** A time jump, montage or flashback is not checked against the shot before. Advisory notes never block.
- **Scene masters.**
  - Left out of the default edit.
  - Once approved, the master is a reference candidate for later shots in its scene. Until then the storyboard says the shot waits for its master.
- **Ownership.** `CONTRACT_OWNERS` names who decides each field: Sol, Terra, the editor or the owner. Mode B tasks write only their own fields.
- **Data loss fixed.** A Director re-import used to reset cast, locations and continuity to their defaults. Now covered by `apply.test.ts`.

---

## 4. References (§7)

`production/references.ts`, IMPLEMENTED; VERIFIED in `references.test.ts` and `references-flow.test.ts`.

- **Candidates:** the actor master and approved angles, the scene's wardrobe photo, an approved location plate, prop sheets and an approved scene master. Each candidate carries a reason.
- **Selection:** the plan's own `references`, or a default chosen from the shot's needs. Nothing unrelated is added: no other actor, prop or wardrobe.
- **Slot assignment** follows the recipe's real image slots.
  - Image 1 sets the canvas.
  - The others condition the image.
  - Empty slots repeat image 1, because the graph needs every slot filled.
  - Each slot's role is recorded on the generation record and in provenance (`RecordMeta.roles`).
- **PH1-001, wardrobe:** a wardrobe photo goes into a slot, and the prompt says "Image 2 shows the clothing…". With no photo, only the words are used.
- **PH1-002, location:** an approved plate reroutes a shot without a cast member from Z-Image to the Qwen reference recipe, and sets the canvas. With no approved plate, the shot stays on Z-Image. Prop size still follows the text.
- **Provenance labels** no longer claim an "angle reference" where none was recorded. An unrecorded role reads "role not recorded".

---

## 5. Compiler and ComfyUI mappings (§8–9)

**Compiler** (`production/compiler.ts`, VERIFIED in `compiler.test.ts`)
- The image and motion prompts come from the same resolved shot, in labelled sections.
- Every automatic change is listed in `notes`.
- The composed negative is made of the shot's negative, MUST NOT APPEAR, and the text bans.

| Recipe | Negative input | What happens |
|---|---|---|
| `qwen-image-edit-2511-reference` / `-multiref` (v1.1.0) | Node 9, the existing negative `TextEncodeQwenImageEditPlus` | The composed negative is sent there and MUST NOT APPEAR leaves the positive prompt. No node or link was added. The Phase 1 report's claim that this needed a topology change was wrong (PH1-003 closed). |
| `z-image-turbo-portrait` | Runs at cfg 1, so a negative cannot steer | The negative is zeroed and recorded as such; the bans stay in the positive prompt as words |
| `ltx-2.5-i2v` (clips) | Present but without effect at its settings | Recorded as "no-effect" in `negativeUse` |

- **Sampler, steps and CFG:** unchanged in every recipe. Qwen stays at euler, 30 steps, cfg 4; Z-Image at res_multistep, 8 steps, cfg 1.
- **Manifests:** only the two Qwen manifests changed (a `negative` target, version 1.1.0, recomputed fingerprints).
- **Seed check:** the benchmark verifies that between seeds only the seed changes in the submitted graph.

---

## 6. Generation Inspector (§10)

Shot page → "Inspect generation" (`production/inspect.ts`; VERIFIED in `inspect.test.ts` and viewed read-only on the owner's port-5000 server).

- **Now.** The next run, planned through the same dry run the generator uses: resolved story context, references with roles, recipe route and why, compiled prompts, sampler settings, and the values as ComfyUI would receive them. A run that would be refused shows the refusal in the generator's own words.
- **Versions.** Each version's record as written at run time; it is never rebuilt. Versions made before records existed say so and show the historical provenance graph instead.
- **Comparison.** Contract revision, recipe, sampler, image and motion prompts, negative and its use, reference slots, clip length and source hash.

---

## 7. Knowledge (§11)

- **Cards:** 16 cards in `docs/knowledge/cards`. The text is project-owned, distilled from the studio's reference notes; outside sources are listed in `docs/reference/sources.md`. Every card names its source file and licence, and stays under 1,600 characters.
- **Selection** (`knowledge/cards.ts`): deterministic by layer and task, priority, then id, within a character budget per layer (Sol 6,000, Terra 7,000, Luna 4,500). Mandatory cards are never dropped. A dropped card is reported.
- **Records:** each task run records the manifest of cards it used (id and sha256).
- **No vector database** and no retrieval by similarity. VERIFIED in `cards.test.ts`.

---

## 8. Routing, models and modular tasks (§3–4, §12)

| Layer | Model | Tasks | State on this machine |
|---|---|---|---|
| Sol (creative) | `gpt-6.2-sol` | concept, story | priced (2026-12-07); **availability not checked** |
| Terra (production) | `gpt-6.1-terra` | scenes, shots | priced; **availability not checked** |
| Luna (routine, QC) | `gpt-6-luna` | review | priced; **availability not checked** |

- **Verification before use.**
  - A layer runs only after "Check models" (GET /v1/models, which is not billed) finds its exact model id for this key. The result is saved with its date.
  - A missing model blocks that layer, with the reason. Nothing is substituted.
  - VERIFIED with a fake model list: a missing Terra blocks scenes and shots, while Sol still runs.
- **Each task has:**
  - typed input built only from the project and its dependencies;
  - a strict JSON-schema output (structured outputs; every key required, closed objects);
  - semantic validation (unknown cast, props or locations; line coverage; unverified claims; one master per scene; talking shots need a character and lines);
  - the fields it owns, its dependencies, layer, output cap, reasoning effort, one retry and a version.
- **Freshness.** A task is fresh when its last run used exactly the input it would get now. The input hash covers version, model, knowledge manifest, rules and the upstream outputs.
- **Repair.** Re-running one task changes only its output. Its dependents read as stale; unrelated tasks stay fresh. VERIFIED.
- **Retries.** An invalid reply is retried once with the problems fed back. A provider error is not retried and stops the run. Each attempt is a separately charged ledger entry with its run id and attempt number.
- **Apply.** Fresh outputs are assembled into one Director document and go through the same Preview and Apply as a paste. Shots the plan does not name are kept, never deleted.
- **Fair benchmark.** The single-pass Director (`director/llm.ts`) stays unchanged as arm A1.
- **UI.** Story step, "Plan in steps": layer states, Check models, task states with cost and attempts, the review (labelled as advice), and Preview then Apply.

---

## 9. Cost (§13)

- **Budget per video:** target $0.50, maximum $1.00 (`DEFAULT_BUDGET`).
- **Every call is guarded.** The worst case is reserved before the call (input estimate plus the whole output cap). The real cost is settled from reported usage. The append-only JSONL ledger is never reset.
- **Unknown cost is never zero.** A call that reports no usage, or fails after the request, is charged its full reservation and counted under `unknownUsd`. A provider's own 4xx rejection settles at zero.
- **Totals:** by task and by model; tokens (input with the cached part, output with the reasoning part, so reasoning is never added twice); retries; latency; and outstanding reservations, which stay counted after a restart. Shown in the "Plan in steps" panel.
- **Refusal before calling.** Mode B refuses to start a plan whose worst case could pass the maximum (VERIFIED).
- **Worst-case planning cost**, from the frozen benchmark reports:

| | A1 single pass | B modular | B, every task retried once |
|---|---|---|---|
| The Wrong Car | $0.38 | $0.34 | $0.68 |
| Before the Doors Open | $0.38 | $0.34 | $0.68 |
| Real project `vitamin-morning-story-v2` (read-only estimate) | n/a | $0.35 | $0.70 |

---

## 10. Voice and editorial (§14–15)

- **Voice direction.** Each line's `voiceDirection` (delivery only, never spoken) reaches TTS through `shotDirection`. Talking shots take their measured take length as `durationS`.
- **One timeline.** `projects/shots.ts` `voicePlacements` places voice in one way:
  - the owner's explicit placements, or
  - each shot's audio at its first cut minus that cut's in-point, on the frame grid.

  The EDL and the captions both use it.
- **Caption fixes.** Captions used their own copy of the timing rule, which caused four defects:
  - no captions without an explicit cut list;
  - voice-over on B-roll skipped;
  - explicit placements ignored;
  - start times off the frame grid.

  All four are fixed and VERIFIED in `timeline.test.ts`.
- **Clip length versus cut.** `clipS` (source) is generated; the edit plays `durationS`. `fitCutsToClips` trims talking cuts to their real clip length.
- **Clip audio.** The render takes only picture from clips; sound comes only from placed audio, or a silent bed. A generated clip's own audio is never mixed. VERIFIED by the ffmpeg arguments.
- **Cut length.** Cuts of about 3 s come from `format.maxCutS` (set from the profile: 3 s for Shorts, 6 s for cinematic-short), not from hard-coded values. Talking cuts longer than the limit are split, with alternating push and pull.
- **Workflow (§14).** Concept → story → scenes → shots → scene master → references → storyboard (grouped by scene, with link labels and "waits for master") → owner review → approval → voice timing → image-to-video → edit → QC → final. These are the existing steps with the contract threaded through; every gate still needs the owner.

---

## 11. Before and after (VERIFIED by dry run)

**Method**
- The five Phase 1 fixture shots were run through the planner in a temp library: first at the end of Phase 1 (`b3c7c11`), then at HEAD.
- No GPU, no paid calls.

| Shot | Before (end of Phase 1) | After (HEAD) |
|---|---|---|
| Wrong Car s1, multiref | Images: master, **master again**, car. Prompt: "Image 3 shows the exact Silver hatchback". Negative recorded as "not applied". | Images: master, **car**, master (repeat, role recorded). Prompt: "Image 2 shows the exact Silver hatchback…". Negative **sent** (node 9); MUST NOT APPEAR moved from the prompt to the negative. |
| Wrong Car s2, multiref | Same pattern as s1 | Same as s1 |
| Wrong Car s3, reference | Negative "not applied"; "Must not appear: glasses; other people" in the prompt | Negative sent (glasses, other people, text bans); prompt keeps identity, wardrobe, camera |
| Doors d1, reference | Negative "not applied" | Negative sent; "dough is raw and shaggy" still leads the prompt |
| Doors d2, Z-Image | Negative recorded as not applied | Identical prompt; negative zeroed at cfg 1 and recorded as such |

Sampler, steps and CFG are identical before and after.

**What this does not show:** whether the pictures are better. Moving MUST NOT APPEAR from the positive prompt to the negative is a capability-based choice; its visual effect is UNTESTED.

---

## 12. Benchmark readiness (§16)

See [docs/benchmark/README.md](../benchmark/README.md).

- **Briefs as data:**
  - The Wrong Car: a mini-drama, one scene with a master and three connected shots.
  - Before the Doors Open: a documentary with two scenes joined by a time jump, and a verified claim.

  Each brief has seeds and acceptance criteria. There is no story-specific code.
- **Arms:**
  - A0 = the Phase 0 baseline commit `1aaad50`;
  - A1 = the corrected single pass;
  - B = the modular tasks.

  A1 and B share everything after planning.
- **Frozen reports** (JSON and a readable page) per brief: routing and why, slots and roles, compiled prompts, negative use, sampler settings, the seed check, and worst-case cost per arm. A test rebuilds them and fails on any drift.
- **A conflict the planner caught.** My draft brief had "MUST NOT APPEAR: face" on a shot that locks the baker; the lock rules correctly refused it. The brief now says "face toward camera".
- **Not run:** no plans were written by A1 or B, and no pictures were made.

---

## 13. Defects resolved and remaining

**Resolved in Phases 2 to 7**

| Defect | Fix | Evidence |
|---|---|---|
| PH1-001: wardrobe was text only, against references wearing other clothes | Wardrobe items with a photo in a reference slot | `references-flow.test.ts` |
| PH1-002: locations were text only | An approved plate becomes the canvas | `references-flow.test.ts` |
| PH1-003: negatives were not sent to Qwen | Mapped to the existing node 9 | `capabilities.test.ts`, dry run |
| Re-import reset cast, locations and continuity | Merge keeps them | `apply.test.ts` |
| Multiref slot 2 duplicated the master; the prompt numbered the prop wrongly | One slot planner with recorded roles | dry run above |
| Provenance claimed "angle reference" roles it did not know | Honest labels; recorded roles win | `graph.test.ts` |
| Every project page returned 500 (a Turbopack panic: a client component imported Node `fs`, from Phase 1 `b113300`) | Pure `steps.ts`, plus a client-boundary test | `client-boundary.test.ts` |
| Duplicate React key in the review gate list | Index-based key | console clean |
| Captions on a second timeline (four defects) | One `voicePlacements` | `timeline.test.ts` |
| Legacy productions / Lab (DEBT-006, LEG-001) | Removed | `next build` |

**Remaining** (board §B)

- **PH1-004:** a validated final render is not re-checked after later input changes.
- **PH1-005:** there is no claim review button.
- **ARCH-001:** brand defaults (`HEALTH_BRANDS`) are in code.
- **ARCH-002:** existing media reads as stale after the prompt changes.
- **ARCH-003:** older versions have no generation record.
- **ARCH-004:** the haze and cup keyword filter was removed; its visual risk is untested.
- **DEBT-007:** `parse.ts` is large (568 lines).
- **Prop size** still follows the text (PH1-002, partly open).

---

## 14. Deleted code (§17)

**Phase 2–3**
- `projects/sources.ts`.
- `enginePrompts`, `shotContext`, `motionContext`, `stillContext`, `lockPromptLines`, `directorLines`, `propSheet`, `mustNotChange` and `negativeRecord`, replaced by the resolver, planner and compiler.

**Phase 7**
- `/productions`, `/api/productions/*`, `lib/productions/*` (with its two tests).
- `/lab`, `components/lab/run-form.tsx`, `components/legacy-note.tsx`.
- The UGC page keeps the clip panel it shared with the lab.
- tsconfig: the retired port-4000 type includes were dropped.

Everything removed is in git history.

---

## 15. Data protection

- **project.json files.** All 15 `project.json` files on D: are byte-identical to the Phase 0 SHA256SUMS. The backup copies are intact too. VERIFIED.
- **No writes to D:.** No file under `D:\AI-Movie-Studio\_library\projects` changed today. No `intelligence/` folders or `ai-ledger/models.json` were created.
- **Legacy productions.** The folder `D:\AI-Movie-Studio\_library\productions` was empty before its code was removed.
- **Tests** use the temp-library fixture only.
- **Local build cache.** The stale `.next/dev/types` cache, generated by a Dec 2 dev run, was removed so that `next build` could type-check. It is regenerated on demand.

---

## 16. Tests and commits

| Check | Result |
|---|---|
| `npm test` | 90 files, 464/464 (Phase 1 end: 79 files, 413) |
| `npm run typecheck` | clean |
| `npm run lint` | clean |
| `npm run build` | passes |

- **Source size:** 24,429 lines in `src` excluding tests (Phase 0: 21,464).
- **Test changes:** no test was weakened. Assertions that encoded removed behaviour were replaced with stronger ones:
  - `graph.test.ts` now asserts honest labels;
  - the 8 tests of the deleted legacy module went with it.

**Commits (local on `master`, not pushed)**
- `eb4b876` contract, resolver, reference slots, compiler (PH1-003)
- `c1dbcfc` scene masters, scene plan editing, Director scene fields
- `49b8d92` recorded reference roles; wardrobe and plate references
- `0d584e7` writer context: story scenes, links and states
- `aedee4b` Generation Inspector
- `c5f7b9b` knowledge cards
- `4014cb4` modular intelligence tasks (mode B)
- `6e3fd7e` ledger totals; one voice timeline
- `3124931` benchmark readiness
- `5fe5d9c` legacy removal
- this docs commit

---

## 17. Limitations

- Nothing visual, audible or paid has been exercised. Model availability for Sol, Terra and Luna on the real key is unknown.
- Mode B's prompts and validation have only met a fake model. Real replies may fail validation more often than expected; the retry and the budget refusal bound the cost.
- The scene master's influence on later shots cannot be seen until a master is approved.
- Old media will show as stale; regenerating costs GPU time.

## 18. Next steps for the first real video

1. **Owner:** press **Check models** on the Story step ("Plan in steps"). If any layer is missing, decide whether to change its model in `intelligence/models.ts` and `pricing.ts`; this is not done automatically.
2. Create the two benchmark projects from their briefs with real cast, then run A1 and B for one of them (about $0.35 to $0.70 worst case each). Compare the plans on the Inspector and in the review.
3. With GPU authorisation: keyframes at the three seeds, one job at a time. The owner judges them against the acceptance criteria and approves the scene master first.
4. Then clips, voice (with its direction), edit, QC and the final render, all through the existing gates.
5. Feed what fails back as knowledge-card or validation changes; re-freeze the benchmark reports deliberately.
