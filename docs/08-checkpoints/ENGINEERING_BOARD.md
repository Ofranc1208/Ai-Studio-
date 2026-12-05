# Engineering board (live)

Updated: 2026-12-03 · **Authority:** active work, writer instance, debt status, recent handovers.  
**Snapshots (read-only):** [ARCHITECTURE_AUDIT_2026-12-03.md](./ARCHITECTURE_AUDIT_2026-12-03.md) · [PRODUCT_MATURITY_AUDIT.md](./PRODUCT_MATURITY_AUDIT.md)

Edit this file when you start or finish work. **Claims are temporary** — they prevent overlap, not permanent ownership. Remove rows when done.

---

## A. Production writer and active work

### Who may write D: and run GPU jobs

Only **one** dev server at a time may:

- start storyboard / clip queues or any ComfyUI generation through the app, and  
- write under `STUDIO_LIBRARY_ROOT` (projects, actors, scenes, voices, ugc, locations, etc.).

| Writer port | Agent | Since (ET) | Cleared when |
|---|---|---|---|
| 4000 | Claude Code | 2026-12-05 | After the vitamin-morning-story prompt fixes and storyboard v2 stills. |

**Ports (both kept):**

| Port | Typical use | Build cache |
|---|---|---|
| **3000** | Legacy or second dev session / `npm start` after build | `.next` |
| **5000** | **`npm run dev`** and **desktop shortcut** (`launch-studio.ps1`) | `.next-5000` |
| **4000** | Optional second dev session (e.g. another agent) | `.next-4000` |

Second instance: **read-only** (browse UI, `npm test`, `typecheck`) unless it holds the writer row above.

### Active path claims (optional; use when editing)

| Agent | Since | Task | Paths (globs) | Avoid touching |
|---|---|---|---|---|
| *none* | — | — | — | — |

**Default avoid** (unless your row says otherwise): `src/lib/projects/schema.ts`, `store.ts`, `generate.ts`, `quality/approval.ts`, `gpu-lock.ts`, `package.json`, `docs/01-foundation/DECISIONS.md`.

When **any** row is active in the path table, other agents must not edit overlapping paths until the row is cleared or the owner says otherwise.

---

## B. Technical debt and known issues

**Status:** `Open` (unfixed) · `Mitigated (ops)` (process reduces risk) · `Closed` (fixed; cite evidence).  
**Severity:** P0–P3 as in architecture audit.

| ID | Sev | Status | Summary | Primary location / evidence |
|---|---|---|---|---|
| DEBT-001 | P1 | Mitigated (ops) | Concurrent `project.json` RMW across processes | `store.ts`; single writer rule §A |
| DEBT-002 | P1 | Mitigated (ops) | GPU / queue locks are in-process only | `gpu-lock.ts`, `storyboard.ts`, `clip-queue.ts`; single writer §A |
| DEBT-003 | P1 | Mitigated (ops) | Shared mutable repo; agent overlap | §A path claims; not git worktrees (deferred) |
| DEBT-004 | P2 | Mitigated (docs) | Dual-port dev (4000 dev, 3000 start) | Authoritative: AGENTS, README, USER_GUIDE, DEVELOPER_GUIDE, STARTUP, `01-foundation/ARCHITECTURE.md` (2026-12-03). Leftover `:3000` in **08-checkpoints/** and **archive/** is historical evidence only. |
| DEBT-005 | P2 | Closed | `eslint` scanned `.next-4000` | 2026-12-04: `.next-*/**` added to `eslint.config.mjs` ignores; `npm run lint` clean |
| DEBT-006 | P2 | Open | Legacy `productions/*`, `/lab`, `/productions` | Navigation vs projects Render |
| DEBT-007 | P2 | Open | Large `director/parse.ts` | ~412 LOC; split only with test parity |
| DEBT-008 | P2 | Mitigated (docs) | Large `docs/` vs code | AGENTS quick nav + DEVELOPER_GUIDE §1a (2026-12-03); still avoid duplicating rules across chapters |
| DEBT-009 | P3 | Open | Some API routes lack `errorResponse` | CP3b audit |
| DEBT-010 | P3 | Open | Render progress in-memory per process | `editor/render.ts` |
| UX-001 | P2 | Open | Typed script alone cannot drive talking shots | DEVELOPER_GUIDE §12 |
| UX-002 | P2 | Open | Storyboard/clip queue status lost on dev restart | DEVELOPER_GUIDE §12 |
| QA-001 | P1 | Open | No owner-signed full UGC ad via projects UI | PRODUCT_MATURITY_AUDIT §13 |
| QA-002 | P1 | Open | Full approved-only GPU clip path not re-proven HTTP since CP3b | CHECKPOINT_UI §2 |
| LEG-001 | P2 | Open | Gate 5 centered on `productions/` vs project Render | APPROVAL_GATES.md |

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

Move older entries to **§E** below when this list exceeds five.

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

## E. Handover archive (append-only)

*No archived handovers yet.*