# AI Production Studio — Product Maturity, Functional Readiness and Production Quality Audit (Supplementary)

**Historical (2026-12-03).** QA-001 and QA-002 on the engineering board still come from this file. Claims that `/productions` and `/lab` still exist are out of date. Current architecture: [ARCHITECTURE_AUDIT_2026-12-07.md](./ARCHITECTURE_AUDIT_2026-12-07.md).

**Date:** 2026-12-03 (America/New_York)  
**Type:** Read-only product investigation (no GPU jobs, no D: mutations, no app changes)  
**Git baseline:** `master` @ `6ebf3f2bccbbcae0bfe8753a9309b89f3525707c` (plus ongoing Grok work on `locations/*`)

---

## 1. Executive answer

**How well have we built this product?**  
We have built a **credible, local-first production application** — not a prototype shell. The **project-centric five-step UI**, **Director import**, **versioned assets**, **approval gates with hash pins**, **recipe-bound ComfyUI generation**, **talking-clip path (LTX-2.5 two-stage A2V)**, and **single-pass FFmpeg assembly** are **implemented in code** and **partially verified** on the owner's PC. That is a major engineering accomplishment relative to the November roadmap, which still listed many steps as "Pending."

**How well does it actually work today?**  
It works **reliably for controlled, step-by-step production** when one person runs **one app instance**, ComfyUI is up, and inputs are approved in order. **End-to-end "publishable UGC ad" in the UI without manual file surgery** is **close but not closed**: the blocking items are **owner QC on identity/stills**, **production-quality judgment on talking clips** (one prior clip rejected for quality, not muxing), **incomplete validation of the full GPU path from approved gates only**, and **documented UX gaps** (typed script → talking shots, per-shot actor UI, graphics as files only).

**How close to everyday studio use?**  
**~65–75% of the product vision** for Priority 1 (UGC ads) on a **maturity** basis — **higher on engineering**, **lower on owner-signed output quality and habitability**. We are **not** at the PROPOSED success criteria in [VISION.md](../01-foundation/VISION.md) (15–20 s owner-approved ad, ≤15 min hands-on, library reuse metrics) until those are **re-measured**, not assumed.

---

## 2. Original vision versus current implementation

### 2.1 Vision anchors (APPROVED direction)

From [VISION.md](../01-foundation/VISION.md): local studio, UGC ads first, reusable actor/voice, ComfyUI engine, no per-generation SaaS fees, owner as creative director.

### 2.2 Roadmap vs reality (D-017 sequence)

The November 2026 roadmap (removed 2026-12-07; it still listed later steps as pending) is not current. This table is the 2026-12-03 evidence only.

| Roadmap / recalibration item | Status | Evidence |
|---|---|---|
| Next.js primary UI (D-018) | **Completed** | Five-step `/projects/[id]/*`, USER_GUIDE, DEVELOPER_GUIDE |
| Single `project.json` production document | **Completed** (supersedes recalibration "missing #1") | D-027, `test-e2e-2026-12-02`, `vitamin-d-guessing-game*`, 6+ project folders on D: |
| Scene still + B-roll in app | **Completed** (partial quality caveats) | CHECKPOINT_E2E, `generate.ts`, recipes `z-image-turbo-*`, `ltx-2.5-i2v` |
| FFmpeg editor + render | **Completed** (preview + final paths) | `editor/render.ts`, E2E preview 9.04 s validated |
| Reference-conditioned images | **Partially superseded** | Qwen reference + multiref in `generate.ts`; identity quality **owner-unverified** at scale |
| Director / story intelligence | **Partial** | Parse + apply **done**; LLM writer **optional** (keys); auto storyboard button **not built** |
| Full 15–20 s Zynava ad (P4) | **Not verified** | Vitamin-D projects are **image-first** (owner t60u); no signed final ad |
| Production automation / CLI (P6–P7) | **Not implemented** | Legacy `/lab`; no studio CLI in repo |
| Cinematic (P8) | **Deferred** | F-006, The Last Guardian assets exist historically, not in app path |
| Recalibration "governance before production" | **Partially superseded** | Gates + project pipeline now carry real productions; governance is **load-bearing** |

### 2.3 Alignment conclusion

Development **has moved toward** the vision (project model, gates, recipes, render) and **diverged tactically** where the owner chose **image-first** and **hybrid scene-by-scene** QC (D-025). The **strategic vision remains aligned**; **tactical roadmap text is stale** and understates progress.

---

## 3. Complete production lifecycle — capability matrix

Legend: **IV** = Implemented and verified · **IT** = Implemented, insufficiently tested · **PI** = Partial · **EX** = Experimental · **PH** = Placeholder · **NI** = Not implemented · **BR** = Broken (no evidence found)

| Stage | Status | Evidence | Notes |
|---|---|---|---|
| Project creation | **IV** | `POST /api/projects`, `createProject`, projects on D: | Multiple real project ids listed on D: |
| Script / story development | **IT** | `story.ts`, Story page, USER_GUIDE | LLM path needs keys; typed script → weak shot coverage (DEVELOPER_GUIDE §12) |
| Director integration (paste) | **IV** | `director/parse`, `apply`, UI Advanced | 20 parser tests; warnings on craft |
| Director LLM writer | **PI** | `director/llm.ts`, optional env | Not required for paste workflow |
| Cast / actors | **IT** | Cast page, reference sets, angles API | Masters **pending** owner approval (p4); many cast-* pending portraits |
| **Locations / backgrounds** | **PI** | `lib/locations/*`, `/scenes` UI, API GET/PATCH | **In flight (Grok)**; unit tests; **no plate generation** in `generate*.ts` grep |
| Storyboard queue | **IT** | `storyboard.ts`, UI "Create storyboard" | Queue in-memory; GPU sequential |
| Per-shot prompts | **IV** | PATCH shot, shot editor page | E2E per-shot regen documented |
| Image generation | **IV** | `generateShot` keyframe, Z-Image/Qwen recipes | E2E still 15 s (CHECKPOINT_E2E) |
| Image replacement | **IV** | `replace-image.ts`, tests (2 active) | 3 tests skipped in suite — partial test coverage |
| Voice generation (Qwen3) | **IV** | HTTP checkpoint §1.4, `voices/generate.ts` | One take proven in UI checkpoint |
| Voice import (e.g. Gemini WAV) | **IV** | HTTP 93/93 gates script | Import-only profile path tested |
| Lip sync / talking clip | **IT** | LTX-2.5 two-stage, B1 benchmark, mouth check | Owner: lip sync "very, very good" on EXP-B1; **no full HTTP GPU path** after all gates (CHECKPOINT_UI §2 gaps) |
| B-roll / I2V motion | **IT** | E2E B-roll takes; recipe default `ltx-2.5-i2v` | Motion quality prompt-sensitive; hands/plate issues documented in E2E |
| Still-motion (FFmpeg move) | **IV** | `editor/edl.ts`, E2E cuts | Used for non-LTX B-roll strategy |
| Graphic shots | **PH** | `technique: graphic` in schema | Graphics enter as **files**; no generator (CURRENT_STATE deferred) |
| Approval gates (5-stage model) | **IV** | 93/93 HTTP checks (2026-12-02) | Project path reuses gate **concepts**; final gate 5 still centered on **productions/** legacy |
| Asset versioning | **IV** | `writeBufferExclusive`, scene versions, takes | Nothing silently overwritten |
| Stale detection | **IT** | `freshness.ts`, `baseline.ts`, UI badges | Unit/integration on projects; owner UX unverified at scale |
| Clip queue / production step | **IT** | `clip-queue.ts`, Production page | Experimental vs approved enforced in code |
| Edit / final render (project) | **IT** | `renderProject`, preview validated E2E | **Final** render with all approvals **not** re-run in this audit |
| Promote experiments → production | **IT** | `promote.test.ts`, HTTP refusals | Success path mostly unit-tested |
| Legacy `/productions` assembly | **IT** | Gate 5, independence tests | Superseded by projects Render step but **not removed** |

---

## 4. Functional maturity summary

| Bucket | Count (major capabilities) | Examples |
|---|---|---|
| Implemented and verified | **12** | Project CRUD, Director parse, gates HTTP suite, versioning, E2E still+B-roll+preview render, voice import path |
| Implemented, insufficiently tested | **14** | Full talking clip from approved-only chain, storyboard/clip queues across restart, project final render, locations integration |
| Partially implemented | **5** | LLM story, locations (library without gen), multiref identity at scale, typed-script → talking shots |
| Experimental | **2** | Clips from unapproved inputs; preview renders |
| Placeholder | **1** | Generated graphic clips |
| Not implemented | **4** | Studio CLI, in-app Gemini TTS, flf2v/end-frame chaining UI, ASR dialogue check |
| Broken | **0** | No evidence of systematically broken routes in tests or checkpoints |

---

## 5. User experience and production efficiency

### 5.1 Can a user finish a production without code, ComfyUI nodes, or manual file repair?

| Path | Verdict |
|---|---|
| **Guided five-step project** (with Director paste or rich shot list) | **Mostly yes** for stills, voices, clips, preview render — **if** ComfyUI runs and owner approves each gate in the UI |
| **Simple typed script only** | **No** — talking shots need Director format or manual advanced JSON (DEVELOPER_GUIDE §12) |
| **ComfyUI** | **Not required** for normal UI flows; required as **engine** (user does not edit nodes for app-driven recipes) |
| **External file repair** | **Should not be needed** for happy path; snapshots/tools on D: exist for edge cases and brand kit |

### 5.2 Friction points (documented)

- Director paste hidden under **Advanced** while USER_GUIDE says casual users can ignore it — OK for simple cases, **blocks** serious talking productions without paste.
- **Voice approval** still partly routed through **Voices library**, not only inside Production step.
- **Queue state** lost on dev-server restart (USER expectation risk).
- **Two dev servers / agents** → confusing port docs and possible D: races (see architecture audit).
- **Locations** UI appearing on Scenes page while **not wired** into shot generation yet → potential confusion during Grok rollout.

### 5.3 Automation level

**High** inside each step (queues, mouth retry, stale flags). **Low** across steps (no "produce entire ad" autopilot; owner approves everything — by design D-025).

---

## 6. Production quality (existing outputs only — no new GPU)

Sources: [CURRENT_STATE.md](../CURRENT_STATE.md), [CHECKPOINT_E2E_PIPELINE.md](./CHECKPOINT_E2E_PIPELINE.md), [CHECKPOINT_UI_VERIFICATION.md](./CHECKPOINT_UI_VERIFICATION.md). **Visual/audio not re-inspected byte-by-byte in this audit.**

| Dimension | Assessment | Confidence |
|---|---|---|
| Actor consistency | Qwen ref + multiref **engineered**; p4 master **pending** owner; vitamin-D uses mixed stills | **Mixed** — model + process |
| Image quality (stills) | Z-Image / Qwen paths work; E2E still generated; vitamin-D has full thumbnail set | **Moderate** — owner full-res QC outstanding |
| Lip sync | Owner praised EXP-B1; earlier clip **production_rejected** for **generation** quality | **Good potential**, **not blanket sign-off** |
| Audio quality | Qwen takes bit-identical to standalone; E2E envelope correlation 0.994 on L7 cut | **IV** for tested paths |
| Camera motion (B-roll) | I2V/A2V sensitive to prompt; documented hand/plate artifacts | **Weak without prompt discipline** — **model/limit** |
| Scene continuity | Project model + pins; vitamin-D structured for one brand story | **Unverified** on long-form narrative |
| Storytelling | Director parser + LLM optional | **Tooling yes**, **creative output unverified** |
| Editing / final video | Preview 9.04 s passed technical validation | **IV** for **preview**; final with all gates **unverified** |

**Engineering vs model vs creative:**

- **Engineering:** muxing, gates, versioning, render validation — **strong** on evidence.
- **Model/limitation:** B-roll unwanted motion, angle drift on reference sets — **documented**.
- **Creative/production:** hook strength, publishable UGC feel — **owner judgment**, not automated.

---

## 7. Reliability and recovery (static analysis + checkpoint docs)

| Event | Behavior | Maturity |
|---|---|---|
| Generation fails | Queue item → `failed` + message; take not auto-approved | **IT** |
| ComfyUI disconnect / timeout | `StudioError` timeout; `waitForPrompt` detects vanished job | **IT** — user must retry |
| App restart | Files on D: persist; **queue status lost** | **PI** |
| Job interrupted (cancel) | `cancelStoryboard` / `cancelClips` flags | **IT** — in-process only |
| Image/voice replaced | New version; approvals reset; stale clips via `sourceHash` | **IV** in logic |
| Approved asset stale | `effectiveApproval` → invalidated | **IV** (HTTP proven) |
| Scene regeneration | `regenerate` request + new version API | **IV** (HTTP) |
| Render fails | Progress map `failed` + validation checks stored | **IT** |

---

## 8. Extensibility

| Extension | Ease | Mechanism |
|---|---|---|
| New actor/voice | **High** | Library folders + schemas; UI create flows |
| New ComfyUI recipe | **High** | `recipes/<id>/manifest.json` + fingerprint; DEVELOPER_GUIDE §5 |
| New model (licensed) | **Medium** | `models/registry.ts` + owner approval |
| New production template | **Medium** | Director paste or `project.json` template; no template gallery UI |
| New aspect ratio / format | **Medium** | `project.format` + recipe targets |
| Location-aware shots | **Low today** | Locations module not yet in `generate.ts` |
| Third lip-sync engine | **Medium** | `lipsync/engine.ts` registry (InfiniteTalk deferred) |

**Verdict:** Recipe and gate architecture **supports extension without rewrite**. Product **surface area** (UI, docs) must catch up with each new module (locations in progress).

---

## 9. Product maturity scorecard

Scores 0–100. **Unverified** where noted.

| Category | Score | Basis |
|---|---|---|
| Feature completeness | **72** | Five-step path + libraries; gaps: graphics gen, locations gen, CLI, final gate on project |
| Functional correctness | **78** | 214 unit tests; gates HTTP proven; full GPU happy path gaps |
| Production workflow maturity | **70** | Hybrid scene-by-scene works; legacy productions parallel |
| User experience | **68** | Strong step intros; Advanced/paste friction; cast/voice split |
| Automation | **55** | By design human approvals; weak cross-step automation |
| Output quality | **unverified** | Owner quotes mixed; not re-viewed in this audit |
| Reliability | **72** | File safety strong; queues ephemeral; multi-server risk |
| Recovery capabilities | **65** | Versioning + stale; weak queue resume |
| Extensibility | **80** | Recipes, gates, schemas |
| **Production readiness (UGC ad)** | **62** | Pipeline exists; owner QC + signed deliverable missing |

---

## 10. Engineering accomplishments (preserve these)

1. **Hybrid approval model (D-025)** with **hash pins** and experimental flag — rare for a solo local tool; HTTP-verified.
2. **Project schema + shot graph** tying cast, script, edits, renders — recalibration's top missing piece is **done**.
3. **Thin orchestrators** post-CP3b (`comfy/jobs`, `ugc/plan`, `projects/generate`) — maintainable growth path.
4. **Recipe fingerprinting** — prevents silent graph drift.
5. **Replace-image + stale clips** — production-safe iteration without destroying history.
6. **E2E checkpoint** proving app-generated still, B-roll, preview render with **objective validation** (probe, LUFS, SSIM, playback).
7. **Mouth-motion heuristic** — pragmatic quality loop without claiming full QC.
8. **Test library isolation** — enables aggressive tests without touching D:.
9. **Director parser** — deterministic story import without paid API.
10. **Owner-aligned UX copy** (USER_GUIDE) — plain language for non-engineers.

**Beneficial decisions:** D-018 (Next UI), D-027 (project.json), D-025 (gates), retaining ComfyUI as engine, refusing overwrite of assets.

---

## 11. Architectural debt register (product-facing subset)

| ID | Product impact | From architecture audit |
|---|---|---|
| DEBT-001 | Lost project state if two servers edit | P1 |
| DEBT-002 | Duplicate GPU jobs | P1 |
| DEBT-004 | Wrong server URL for users/agents | P1 |
| UX-001 | Typed script cannot drive talking shots | P2 — blocks casual users |
| UX-002 | No persisted queue after restart | P2 |
| QA-001 | No owner-signed full ad in app | P1 — **vision gap** |
| QA-002 | GPU path after all gates not HTTP-proven | P1 — **trust gap** |
| LEG-001 | `/productions` gate 5 vs project Render | P2 — cognitive load |

---

## 12. Proposed isolated end-to-end validation plan (owner approval required)

**Goal:** Prove **one talking shot + one still + preview + final render** entirely through **`/projects/<id>`** with **approved-only** inputs, **no manual JSON**, in a **disposable library**.

**Environment**

- Copy or symlink repo; **single** `npm run dev` instance.
- `STUDIO_LIBRARY_ROOT` → `mkdtemp` sandbox (or dedicated `D:\...\sandbox-e2e-<date>` with owner OK).
- ComfyUI on 127.0.0.1:8188; **one GPU job at a time**; owner present for ~30–60 min GPU window.

**Script outline (adapt `verify-gates.ps1` + project APIs)**

1. Create project via `POST /api/projects` (minimal Director paste or fixture from `project-fixture`).
2. Cast: approve test actor master (or use seeded copy with salted portrait).
3. Storyboard: `POST .../storyboard` or per-shot `generate` keyframe; approve image gate.
4. Voice: generate one take; approve profile + take.
5. Production: `startClips` non-experimental; approve clip (or project-file take).
6. Render: `POST .../render` preview then **final** with `preview: false`.
7. Assertions: HTTP status, pin invalidation on deliberate byte change, ffprobe on output, **owner watch** lip sync on one clip.

**Explicit non-goals:** vitamin-D production, locations plates, new models, parallel agents.

**Success criteria:** All steps green, one MP4 owner rates "acceptable for internal use," metadata reproducible from `project.json` + sidecars.

**Rollback:** Delete sandbox library folder only.

---

## 13. Final recommendation

### 13.1 Distance from original vision

| Vision milestone | Distance |
|---|---|
| First talking clip (5–8 s, publishable lip-sync) | **Near** — technical path and owner praise on B1; **one** prior rejection shows bar is **quality**, not plumbing |
| First full ad (15–20 s, approved, reproducible) | **Far to medium** — vitamin-D is content-ready on stills; **video assembly paused** by owner; no signed deliverable |
| Library reuse (2+ actors, 3+ clips) | **Medium** — 13 actors, 29 ugc folders on D:; many **pending_review** |
| Throughput ≤15 min hands-on | **Unverified** |

### 13.2 What prevents "everyday studio" readiness

**Not primarily poor code architecture.** The blockers are:

1. **Owner QC loop** on masters and scene stills at full resolution (explicit next action in CURRENT_STATE).
2. **Trust gap:** full GPU generation from **approved-only** chain not re-proven over HTTP since CP3b refactor (CHECKPOINT_UI §2).
3. **Product gaps:** graphics generation, locations wired into shots, simpler path from typed script → talking shots.
4. **Operational:** single-server discipline, doc/port alignment, queue persistence (nice-to-have).
5. **Model/creative:** B-roll motion control, identity on hard angles — tuning and prompts, not a rewrite.

### 13.3 Most important improvements (ordered)

1. **Run the isolated E2E validation plan** (owner approval) — closes QA-002.
2. **Complete one owner-approved vertical slice** (e.g. one talking shot + render) on a real Zynava brief — closes QA-001.
3. **Finish locations integration** into prompt/generation (Grok) **or** clearly label as preview until then.
4. **Refresh USER_GUIDE / CURRENT_STATE** for port 4000, test counts, multiref behavior (documentation only, separate approval).
5. **Persist queue state** (engineering backlog item 5) before multi-hour storyboard runs.

### 13.4 Bottom line

**We have built a functioning AI production studio product skeleton that is already capable of real work** — evidenced by D: projects, E2E checkpoint, and gate verification. **We have not yet proven — to the owner's publishable standard — the full daily-driver loop for UGC ads end to end in one sitting.** The gap is **validation + creative QC + a few product completeness items**, more than fundamental architecture failure.

---

## 14. Investigation limits

- No new GPU jobs; no subjective re-watch of all clips on disk.
- Lint/typecheck from architecture audit: tests **214/218**; `tsc` clean; lint affected by `.next-4000` scan.
- Grok `locations/*` may change post-audit; lifecycle row for locations marked **PI** and volatile.
- Output quality scorecard marked **unverified** where visual judgment is required.

---

*This file is the only deliverable of the supplementary product audit. No other repository files were modified.*