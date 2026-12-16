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
| DEBT-001 | P1 | Mitigated (ops) | Concurrent `project.json` RMW across processes. The research slice map is one Node process and does not refuse a run for dollars. Inside that process a ledger row replaces the matching slice, so the slice and the provider charge are not added twice. Port 5000 and port 3000 do not share the map. | `store.ts`; `research-files/budget.ts`; single writer rule §A |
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

### 2026-12-16 — Cursor (YouTube Shorts content brief)

- **Writer:** none. No GPU. No paid model call. No web search. Nothing was approved.
- **Did:** An approved Master Brief can become one Luna YouTube Shorts content brief in the Content tab. The owner edits and approves it. Claim permission now follows the evidence binding, not the sentence alone. The other eight platforms stay reserved.
- **Verified:** `npm test` 743 passed, 1 skipped. Typecheck clean. Lint on the Phase A files clean. No paid generation.
- **Next:** the owner reviews this report, then starts the first paid Shorts brief. No script yet. No push.

### 2026-12-14 — Cursor (Protocol 13 coda and one comparison)

- **Writer:** none. No GPU. No Tavily. The pending Godnose brief was not replaced and nothing was approved.
- **Did:** Protocol 13 now requires the whole brief to agree with itself and with the cited pages. The synthesis coda is one line: reply with one JSON object and nothing else. Output-contract rules stay in the protocol. One comparison on the four saved pages used `gpt-6.2-sol` at low effort and was written to `master-brief.comparison.json`.
- **Verified:** research, document, brief-status, and mission-governance tests, 38 passed. Typecheck clean. Lint on the changed TypeScript files clean. The comparison cost $0.035238 (8,939 input tokens, 1,736 output tokens). An independent reviewer subagent could not be started because the weekly usage limit was reached. The lead reading scored the saved brief 66 and the comparison 79. Neither is approved.
- **Next:** owner reads the comparison. Do not raise effort, change the model, or search again until that reading is accepted. No push.

### 2026-12-14 — Cursor (Godnose researched brief)

- **Writer:** none for GPU. One authorized research run. No second attempt. Nothing approved. The story and title were not regenerated.
- **Did:** Master Brief generation no longer stops for a dollar total. Creative lists are no longer refused for length. One live run saved a `pending_review` Godnose brief with two search questions, four sources, and nine claims. This run cost $0.060242.
- **Verified:** research and ledger tests, 36 passed. Typecheck clean. The brief file and Creative Studio both show Pending review. Claim permissions are proposed and unverified.
- **Next:** owner reviews the brief and approves it only if they want to. No push.

### 2026-12-14 — Cursor (claim bound and two decisions)

- **Writer:** none. No GPU. No new paid call. The Godnose brief file was not rewritten and nothing was approved.
- **Did:** A creative reply may hold 16 findings. A longer list is refused in plain language and the saved brief stays. After a brief exists, the owner chooses Regenerate brief or Approve brief. Factual claim decisions sit in a collapsed section.
- **Verified:** research tests, 27 passed with the document and status tests. Seven claims save and stay quotation-checked. Seventeen claims leave the saved brief in place. Typecheck clean. Lint: existing warnings only. Browser at `http://127.0.0.1:5000/` shows the saved Godnose brief, View, Copy, Download, Regenerate brief, and Approve brief. Regenerate was not clicked. The brief file is still the rejected knowledge-only document.
- **Next:** owner clicks Regenerate brief when ready. That is a paid research run. About $0.123 of the $0.20 cap remains. No push.

### 2026-12-14 — Cursor (one research button)

- **Writer:** none. No GPU. No paid model call. No Tavily. The saved Godnose brief was not regenerated and nothing was approved.
- **Did:** The owner screen has one Generate Master Content Brief action, and that action always requests public pages. A failed page run does not replace a completed brief. Opening the confirmed story loads the saved brief instead of showing Not started.
- **Verified:** research test with a mocked search failure. Browser shows the saved Godnose brief and one generation button.
- **Next:** owner clicks Generate Master Content Brief when ready for the researched replacement. No push.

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
