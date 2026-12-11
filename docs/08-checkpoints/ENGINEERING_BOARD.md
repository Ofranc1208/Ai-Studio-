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
| — | — | — | — | — |

**Default avoid** (unless your row says otherwise): `src/lib/projects/schema.ts`, `store.ts`, `generate.ts`, `quality/approval.ts`, `gpu-lock.ts`, `package.json`, `docs/01-foundation/DECISIONS.md`.

When **any** row is active in the path table, other agents must not edit overlapping paths until the row is cleared or the owner says otherwise.

---

## B. Technical debt and known issues

**Status:** `Open` (unfixed) · `Mitigated (ops)` (process reduces risk) · `Closed` (fixed; cite evidence).  
**Severity:** P0–P3 as in architecture audit.

| ID | Sev | Status | Summary | Primary location / evidence |
|---|---|---|---|---|
| DEBT-001 | P1 | Mitigated (ops) | Concurrent `project.json` RMW across processes. The research $0.20 hold is also one Node process, not a cross-process lock. | `store.ts`; `research.ts` `holdResearchBudget`; single writer rule §A |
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

### 2026-12-11 — Cursor (Zynava creative mission governance)

- **Writer:** D: edits only — live `topic-editorial.md` (snapshot to `topic-editorial.previous.md`), `brands.json` audience, pending research archival note under D.5/D.6. **Did not** approve pending or change `business-research.approved.md`. No GPU. No paid call.
- **Did:** Facts-only `approvedKnowledgeBlock`; one mission label across Inspire/Explore/Evaluate; title-only inspire history; Sol brand 25% + `brand >= 3`; owner §3 editorial + seed; `mission-governance.test.ts`; `scripts/creative-mission-compare.mjs` + evidence README.
- **Verified:** `npm test` **627** passed, **1** skipped. Typecheck clean. Lint 2 pre-existing warnings.
- **Commit:** `efbc86c`. **Next:** owner smoke Inspire; optional 12-call compare after explicit go-ahead. No push.

### 2026-12-10 — Cursor (creative pipeline correction)

- **Writer:** none for GPU. One pending-research sentence was added under Zynava D.6. The approved research file and the live topic editorial were not replaced. Nothing was approved. No paid call.
- **Did:** Inspire now leads with the company card and a short assignment. The Protocol 05 toolbox stays on disk and is not loaded. Owner direction, the story, the title, and the brief are separate inputs. An unmarked story is not labelled an approved narrative. Explore and Evaluate refuse missing approved research. Health rules follow the subject. The brief parser accepts the three shapes from the failed reply. Sol names a researchable fact as awaiting verification. The creative trace stores the assembled request and the score sheet.
- **Verified:** `npm test` 623 passed, 1 skipped. Typecheck clean. Lint: the existing `<img>` warning, plus one warning in the untracked forensic config.
- **Next:** owner approves the pending research, then the staged editorial is installed. Live creative testing waits until the assembled request no longer contains the old fence. No push.

### 2026-12-10 — Cursor (documentation archive)

- **Writer:** none. No GPU. Pending Zynava research was not approved. No paid call.
- **Did:** Moved §E and the closed-debt paragraphs to `ENGINEERING_BOARD_ARCHIVE.md`. The live board keeps §§A–D, open and mitigated debt in full, and a one-line closed index. STANDARDS now follows D-018: the local Next.js app is the production UI. CURRENT_STATE no longer describes an empty-field topic assignment.
- **Verified:** documentation move only.
- **Next:** owner approves Zynava’s pending research, then the editorial replacement. No push.

### 2026-12-10 — Cursor (writer's toolbox)

- **Writer:** none for GPU. Pending research written under Zynava. Approved research file not replaced. Nothing approved. No paid call.
- **Did:** Optional writer's toolbox in Protocol 05 creative judgment. Protocol 12: a fact is not a story, and educational is not a brand 5. Zynava story audience updated. Revised mission saved as `business-research.pending.md`. `topic-editorial.md` left until the owner approves.
- **Verified:** `npm test` **635** passed, **1** skipped. Typecheck clean. Lint one pre-existing `<img>` warning.
- **Next:** owner approves the pending research, then live Inspire. No push.

### 2026-12-10 — Cursor (creative judgment and headlines)

- **Writer:** none for D: or GPU. Dev on **5000** restarted so the next Inspire/Explore reads the new protocols. No paid call. Nothing approved. Approved research unchanged.
- **Did:** Protocol 05 creative judgment now teaches originality, audience motivation, emotional craft, and an ethical attention check. Explore’s three-line section is headline craft; the “no headlines” output line is gone. Optional shapes are not templates. Inspire’s history note asks for a new territory, not only new wording. Protocol 12 keeps six weights; engagement is the pull to keep watching.
- **Verified:** `npm test` **635** passed, **1** skipped. `typecheck` clean. `lint` one pre-existing `<img>` warning.
- **Next:** owner acceptance test on `/`. No push.

### 2026-12-10 — Cursor (structural cleanup closure)

- **Writer:** dev on **5000** restarted for smoke only. No GPU. No paid model call. Nothing approved.
- **Did:** Closed Start Project structural cleanup: kept `start-project.tsx` as the orchestrator; added `confirmReq` / `workflow-guards.ts` so late confirm-topic responses cannot restore a superseded decision; new explore clears in-flight evaluation busy state; removed pre-await session write on confirm. Fourteen regression tests (mocked delayed fetch). Story-first inspire/explore/eval paths and `start-project-files/` presentational split included in this checkpoint.
- **Verified:** `npm test` **635** passed, **1** skipped (`business-onboarding.live.test.ts`). `typecheck` clean. `lint` one pre-existing warning (`business-profiles-workspace.tsx` `<img>`). `http://127.0.0.1:5000/` **200**; one listener on port **5000**.
- **Next:** owner returns to creative production. No push.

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
