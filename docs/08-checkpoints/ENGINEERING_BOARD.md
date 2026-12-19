# Engineering board (live)

Updated: 2026-12-10 · **Authority:** active work, writer instance, debt status, recent handovers.  
**Current audit:** [ARCHITECTURE_AUDIT_2026-12-08.md](./ARCHITECTURE_AUDIT_2026-12-08.md) (responsibilities) · [ARCHITECTURE_AUDIT_2026-12-07.md](./ARCHITECTURE_AUDIT_2026-12-07.md) · [ARCHITECTURE_REPORT_2026-12-07.md](./ARCHITECTURE_REPORT_2026-12-07.md). Open quality debt from the 2026-12-03 maturity audit remains in §B (QA-001, QA-002).

Edit this file when you start or finish work. **Claims are temporary** — they prevent overlap, not permanent ownership. Remove rows when done.

---

## A. Production writer and active work

### Who may write D: and run GPU jobs

Only **one** dev server at a time may:

- start storyboard / clip queues or any ComfyUI generation through the app, and  
- write under `STUDIO_LIBRARY_ROOT` (projects, actors, scenes, voices, ugc, locations, etc.).

| Writer port | Agent | Since (ET) | Cleared when |
|---|---|---|---|
| — | — | — | Writer released 2026-12-08 after consolidation. No GPU and no library writes. |

**Ports (both kept):**

| Port | Typical use | Build cache |
|---|---|---|
| **3000** | `npm start` after build (no second dev session) | `.next` |
| **5000** | **`npm run dev`** and **desktop shortcut** (`launch-studio.ps1`) | `.next-5000` |

Run one dev server only. `npm test`, `typecheck` and `lint` need no server.

### Active path claims (optional; use when editing)

| Agent | Since | Task | Paths (globs) | Avoid touching |
|---|---|---|---|---|
| — | — | No active path claim. | — | — |

**Default avoid** (unless your row says otherwise): `src/lib/projects/schema.ts`, `store.ts`, `generate.ts`, `quality/approval.ts`, `gpu-lock.ts`, `package.json`, `docs/01-foundation/DECISIONS.md`.

When **any** row is active in the path table, other agents must not edit overlapping paths until the row is cleared or the owner says otherwise.

---

## B. Technical debt and known issues

**Status:** `Open` (unfixed) · `Mitigated (ops)` (process reduces risk) · `Closed` (fixed; cite evidence).  
**Severity:** P0–P3 as in architecture audit.

| ID | Sev | Status | Summary | Primary location / evidence |
|---|---|---|---|---|
| DEBT-001 | P1 | Mitigated (ops) | Concurrent `project.json` updates. `writeProject` locks only the write and does not re-read. `updateLocked` re-reads inside the lock. Demonstrated on `commitStill`, `applyPrepToShots`, `acceptResource`, `clearResource`, `reviewSharedStartImage`, `reviewShot`, `selectShotTake`, `handToMotion`, and `setCast` (`writers.test.ts`). `applyVisualPlan`, `edit-shot.ts`, `replace-image.ts`, `attach.ts`, `cards.ts`, and the non-picture writes in `generate.ts` still read and then call `writeProject`. The in-process queue is not cross-process protection. | `store.ts`; `review.ts`; `handoff.ts`; `cast.ts`; single writer rule §A |
| DEBT-003 | P1 | Mitigated (ops) | Shared mutable repo; agent overlap | §A path claims; not git worktrees (deferred) |
| DEBT-008 | P2 | Mitigated (docs) | Large `docs/` vs code | AGENTS quick nav + DEVELOPER_GUIDE §1a (2026-12-03); still avoid duplicating rules across chapters |
| DEBT-009 | P3 | Open | Some API routes lack `errorResponse`. Confirmed 2026-12-09: Creative Studio, research, brief, and claims routes use it. Health, portrait generation, and the media-byte routes still catch locally. | `src/app/api/**/route.ts` |
| DEBT-010 | P3 | Open | Render progress in-memory per process | `editor/render.ts` |
| UX-001 | P2 | Open | Typed script alone cannot drive talking shots | DEVELOPER_GUIDE §12 |
| UX-002 | P2 | Open | Storyboard/clip queue status lost on dev restart | DEVELOPER_GUIDE §12 |
| QA-001 | P1 | Open | No owner-signed full UGC ad via projects UI | PRODUCT_MATURITY_AUDIT §13 |
| QA-002 | P1 | Open | Full approved-only GPU clip path not re-proven HTTP since CP3b | CHECKPOINT_UI §2 |
| PH1-002 | P1 | Mitigated (code; visual untested) | Locations were text only (D7); a prop sheet is the owner's photo, size follows the text (D3) | `49b8d92`: an approved location plate reroutes the keyframe to the reference recipe and sets the canvas (`references-flow.test.ts`); prop size still follows the text |
| ARCH-001 | P3 | Open | Brand defaults in code: `HEALTH_BRANDS` and `BRAND_DEFAULT_PROFILE` name brand ids in `director/profiles.ts` | Belongs in the brand profile (fields plus form); not moved, to avoid editing runtime instructions for a non-creative reason |
| ARCH-002 | P2 | Open (expected) | Media made before 2026-12-07 reads as stale: the compiled prompts and fingerprints changed | Owner regenerates or accepts per shot; the Inspector shows what changed |
| ARCH-003 | P3 | Open | Versions made before generation records have none; the Inspector shows the historical provenance graph instead and never reconstructs | `production/inspect.ts` |
| ARCH-004 | P2 | Open (visual untested) | The keyword filter that removed haze and cup words was deleted (D-rules now come from the contract); whether those defects return is untested | Phase 1 D-list; watch on the first real run |

Closed items, one line each. Full paragraphs: [ENGINEERING_BOARD_ARCHIVE.md](./ENGINEERING_BOARD_ARCHIVE.md).

| ID | Status | Evidence |
|---|---|---|
| UX-003 | Closed | 2026-12-17: a late read keeps owner edits; a refused generation keeps them; switching projects clears the draft, spoken lines, and error immediately (`session.test.ts`) |
| DEBT-002 | Closed | 2026-12-07: one file, `%TEMP%\mm-decision\gpu.lock`, shared with `scripts/scenes-bg/gpu_lock.py` |
| DEBT-004 | Closed | 2026-12-06: one dev port, **5000** (`npm run dev`, launcher, shortcut); **3000** = `npm start` |
| DEBT-005 | Closed | 2026-12-04: `.next-*/**` added to `eslint.config.mjs` ignores; `npm run lint` clean |
| DEBT-006 | Closed | 2026-12-07 `5fe5d9c`: deleted (the productions folder on D: was empty); projects render their own edits |
| DEBT-007 | Closed | Closed 2026-12-09 |
| LEG-001 | Closed | 2026-12-07: code removed in `5fe5d9c`; APPROVAL_GATES.md and APPROVAL_UI.md now describe the project Render step |
| PH1-001 | Closed (code; visual untested) | `eb4b876`, `49b8d92`: scene wardrobe items with an optional clothing photo go in a reference slot ("Image 2 shows the clothing"); `references-flow.test.ts` |
| PH1-003 | Closed | `eb4b876`: the Qwen graph already had a negative encoder (node 9): the composed negative is sent there, no topology change |
| PH1-004 | Closed | 2026-12-07: `stepsFrom` marks Render blocked when script, claims or shot readiness would refuse a new final (`progress.test.ts`) |
| PH1-006 | Closed | 2026-12-07: the running flag is set before any await, the save spreads the project read after the encode, and a second render is refused (`render-integrity.test.ts`) |
| PH1-007 | Closed | 2026-12-07: those entries call `holdGpu` on the same lock as the queues (`gpu-lock.test.ts`) |
| PH1-008 | Closed | 2026-12-07: slots are filled in recipe order (`references.test.ts`) |
| PH1-009 | Closed | 2026-12-07: the last ok run is kept (`orchestrator.test.ts`); the photo stays when the clothing text is unchanged and a kept shot is unassigned when its scene is gone (`apply.test.ts`); a followed location updates (`plan-edit.test.ts`); paste and Mode B pace inside `importDirectorDoc` |
| PH1-005 | Closed | Closed 2026-12-09 |


Update status only with evidence (commit, checkpoint, test run, owner sign-off).

---

## C. Code quality checklist (before handover)

When you changed `src/`:

1. Match [DEVELOPER_GUIDE](../DEVELOPER_GUIDE.md) and [STANDARDS](../05-engineering/STANDARDS.md).
2. Thin API routes; domain logic in `src/lib/*`. No new god files; flag files you touched **>300 LOC**.
3. No duplicate logic if a shared helper already exists; note new duplication in handover.
4. `npm test` (safe — temp library). `npm run typecheck` if TS changed.
5. `npm run lint` (build folders `.next*` are ignored since DEBT-005 closed); never “fix” by editing generated output.
6. Do not mass-refactor healthy modules. Update debt table if you **closed** an item.

When you changed **behavior, APIs, recipes, gates, or workflow contracts**, also update the authoritative doc (see [AGENTS.md](../../AGENTS.md) “When you change the product”): at minimum DEVELOPER_GUIDE §1a/§12 and CURRENT_STATE or board §B if debt moves.

---

## D. Recent handovers (keep newest five)

Move older entries to [ENGINEERING_BOARD_ARCHIVE.md](./ENGINEERING_BOARD_ARCHIVE.md) when this list exceeds five.

### 2026-12-18 — Cursor (Production Manager story read)

- **Writer:** none. No GPU job. No OpenAI call. Nothing was approved. Port 5000 was left running.
- **Did:** A story read retries one transient failure, ignores a response from another project, and names the HTTP status when it still fails. A repeated requirement produces one note keyed by its id. A lettered jar stays in Props and in Graphics. A picture-planning error stays on that picture.
- **Verified:** `story-read.test.ts` 5 passed. `requirements.test.ts` 7 passed. `screen-read.test.ts` 1 passed. `tsc --noEmit` exit 0. Desktop on `127.0.0.1:5000` showed Cast, Environment, Wardrobe, Props, Graphics, Storyboard, and Readiness for Godnose. Story GET returned 200. No project POST. ComfyUI showed online. The earlier “story could not be read” response was not reproduced.
- **Next:** Reload Creative Studio and open Production Manager. Prepare storyboard is still the unpaid pass. The reserve button is the paid call.
- **Debt / quality:** DEBT-001 was not closed.
- **Decisions:** none.
- **Writer released:** yes. No port held.

### 2026-12-18 — Cursor (remaining Production Manager findings)

- **Writer:** none. No GPU job. No OpenAI call. Godnose was read and not modified.
- **Did:** The Prepare reserve prices the occurrence and candidate string. `shortsProduction` output cap is 8,000 tokens under the $0.50 ceiling. An unconfirmed prep keeps the reserve button on the story read. Inspect shows `openError`. Picture blockers and motion waiting reasons are visible. Replace calls the next-version builders and says when a render started. `withoutQuotes` is removed. `handToMotion`, `setCast`, `reviewShot`, and `selectShotTake` re-read inside the project lock.
- **Verified:** `npm test` 832 passed, 1 skipped. `tsc --noEmit` exit 0. `eslint .` exit 0, 0 errors, 10 warnings. `npm run build` exit 0. Godnose `s01`–`s02` have no selected plate or jar, and neither asset is in the library.
- **Next:** The owner creates and approves the laboratory plate and the jar, then confirms the reserve before one Generate. Check the letters on that image before approval. DEBT-001 stays open for the writers that still read before `writeProject`.
- **Debt / quality:** DEBT-001 was not closed.
- **Decisions:** none.
- **Writer released:** yes. No port held.

### 2026-12-18 — Cursor (Production Manager split and corrections)

- **Writer:** none. No GPU job. No OpenAI call. Nothing on Godnose was approved. Port 5000 was left running.
- **Did:** `prep.ts` and `stills.ts` stay the entries. Reply validation and the prep file moved to `prep-files/`. Image production and the locked save moved to `stills-files/`. An invalid reply leaves the previous prep file and shot locks. A waiting reference stays `pending-review`. `acceptResource`, `clearResource`, and `reviewSharedStartImage` re-read inside `updateLocked`. A person-free picture with an approved plate and jar uses Qwen multiref. The plate file is the canvas upload and the jar file is the reference upload.
- **Verified:** `npm test` 830 passed, 1 skipped. `tsc --noEmit` exit 0. `eslint .` exit 0, 0 errors, 10 warnings. `npm run build` exit 0. ComfyUI and Astra were not called.
- **Next:** A paid Prepare waits until the reserve uses the real payload and an 11-picture reply can fit. One controlled Generate of Godnose `s01`–`s02` can be authorized after the owner confirms the prepared graph. Check the letters against the generated image before approving it. DEBT-001 stays open for writers that still read before `writeProject`.
- **Debt / quality:** DEBT-001 was not closed.
- **Decisions:** none.
- **Writer released:** yes. No port held.

### 2026-12-18 — Cursor (Production Manager phases 2–7)

- **Writer:** none. No GPU job. No OpenAI call. Nothing on Godnose was approved. The fixture server on port 3000 was stopped. Port 5000 was left running.
- **Did:** Plate, outfit, and prop review writes the records `acceptResource` already reads. `shortsProduction` is Astra, 1500 tokens, medium effort, and waits for `confirmModel` under $0.50. `production-prep.v1.json` is the selection record and is copied onto shot locks by `applyPrepToShots`. Create reference, required-slot refusal, flat output-frame lettering, the two-person block, and the perspective-lettering block are in the picture path. `project.json.lock` refuses a second process during a write. A failed still save names the scene and can be adopted without approval. Storyboard is a horizontal filmstrip with the selected picture underneath and Inspect in ComfyUI. `offerResources` is removed.
- **Verified:** `npm test` 825 passed, 1 skipped. `tsc --noEmit` exit 0. `eslint .` exit 0, 0 errors, 10 warnings. `npm run build` exit 0. A temporary library on `127.0.0.1:3000` showed the filmstrip at 1477px and at a 980px split pane. Selecting a card and changing tabs sent no project POST. Inspect wrote the dry-run graph and the ComfyUI queue stayed empty. Generate, Approve, Replace, and the Astra confirm were not pressed. Godnose `project.json` stayed 57164 bytes at 2026-12-18T17:59:13.3372856Z. `visual-plan.v1.json` stayed 14838 bytes at 2026-12-18T16:31:39.2245252Z. `story.json` stayed 7554 bytes. Live image quality was not verified.
- **Next:** The owner runs Prepare on Godnose, confirms the jar, the researcher, and the two-person blocker, confirms the output-frame label box, inspects the graph, and separately authorizes one Generate of `s01`–`s02`. Do not approve that still. Do not start Motion. DEBT-001 stays open for writers that read before the lock.
- **Debt / quality:** DEBT-001 was not closed.
- **Decisions:** none.
- **Writer released:** yes. No port held.

### 2026-12-18 — Cursor (picture Generate matches preview)

- **Writer:** none. No GPU job. No model call. Nothing was approved. Godnose files were not modified.
- **Did:** A picture Generate plans `shotWithStillRecipe` in memory before `planKeyframe`. The recipe and image prompt are written only on the primary shot inside the successful still commit. `run()` rethrows so the selected card can show Failed. The checkpoint of the pre-edit files is in `%TEMP%\studio-pm-phase1-checkpoint`.
- **Verified:** `phases.test.ts` 12 passed, including an outline shot that is not saved before the mocked `runWorkflow`. `identity-flow.test.ts` 5 passed. `requirements.test.ts` 6 passed. `tsc --noEmit` exit 0. Full suite, lint, and build were not rerun. ComfyUI was not called.
- **Next:** Phases 2–7 of the corrective plan remain. The first live Godnose still is still unauthorized.

*Template:*

```markdown
### YYYY-MM-DD — Agent name

- **What / why:**
- **Files:**
- **Tests:** (test / typecheck / lint — result)
- **Debt / quality:** (new issues or items closed)
- **Unresolved:**
- **Decisions:** (D-xxx or none)
- **Writer released:** (yes/no; port)
```

---
