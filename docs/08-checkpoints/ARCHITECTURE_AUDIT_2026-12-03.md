# AI Production Studio — Independent Architecture Audit

**Date:** 2026-12-03 (America/New_York)  
**Auditor role:** Principal architect / code health / documentation (Cursor Agent, read-only)  
**Investigation method:** Twelve sequential analytical passes (no separate sub-agent executions; none claimed)  
**Git baseline (start):** `master` @ `6ebf3f2bccbbcae0bfe8753a9309b89f3525707c`  
**Workspace:** Junction `C:\Users\oscar\OneDrive\Desktop\Projects\AI-Production-Studio` → `C:\Users\oscar\AppData\Local\AI-Production-Studio` (single git worktree)  
**Report type:** Evidence-based investigation only — **no remediation performed**

---

## 1. Executive summary

AI Production Studio is a **well-structured, local-first Next.js 16 application** with a deliberate **file-backed persistence model** on `D:\AI-Movie-Studio\_library`, ComfyUI as the generation engine, and a **mature approval-and-pinning core** that is among the strongest parts of the architecture. Domain logic lives under `src/lib/` with thin App Router API routes; orchestration patterns from Checkpoint 3b (`ugc/generate.ts` → `comfy/jobs.ts`, `recipes/preflight.ts`) are real and evidenced in code.

The primary **production-safety gap** for multi-agent and multi-server development is **not** missing approval rules in code — it is **cross-process coordination**: GPU queue ownership, storyboard/clip queue state, and `project.json` updates are **per Node.js process**, while **persistent data and ComfyUI are shared**. Running Grok’s dev server on port 3000 and Cursor’s on port 4000 **does not isolate D: storage**; it only isolates Next.js build caches (`.next` vs `.next-4000`).

**Top priorities (P1):**

| ID | Finding |
|---|---|
| **DEBT-001** | Shared `STUDIO_LIBRARY_ROOT` + `writeProject` read-modify-write without versioning → lost updates / inconsistent `project.json` across concurrent servers |
| **DEBT-002** | `gpu-lock.ts` and queue `store.active` are `globalThis` (in-process) → two dev servers can each start storyboard/clip queues; ComfyUI `assertQueueIdle` is point-in-time only → duplicate GPU jobs possible |
| **DEBT-003** | Grok and Cursor share **one mutable git worktree** (no additional worktrees) → merge/conflict and uncommitted overlap risk |
| **DEBT-004** | Agent entry docs still describe dev on **port 3000** while `package.json` now binds **`npm run dev` to 4000** (uncommitted Cursor changes) → wrong navigation for new agents |

**Healthy areas to preserve:** `src/lib/quality/approval.ts`, `src/lib/storage/atomic.ts` (`writeBufferExclusive`), `src/lib/recipes/*` + fingerprints, `src/lib/comfy/jobs.ts`, `src/lib/projects/schema.ts` + Zod, vitest fixtures (`useTempLibrary`), Director parser tests.

**Validation executed (safe):** `npm test` **214 passed / 4 skipped**; `tsc --noEmit` **clean**; `npm run lint` **failed** because ESLint traverses `.next-4000/` (not ignored). **Skipped:** `next build` (mutates `.next` under live dev), `preserve-history` (writes D:).

---

## 2. Current architecture and repository inventory

### 2.1 Technology stack

| Layer | Choice | Evidence |
|---|---|---|
| UI | Next.js 16 App Router, React 19, Tailwind 3 | `package.json`, `src/app/` |
| Language | TypeScript strict | `tsconfig.json` |
| Validation | Zod (`studio.project.v1`, entity schemas) | `src/lib/projects/schema.ts`, etc. |
| Tests | Vitest, node environment | `vitest.config.ts`, `src/**/*.test.ts` |
| Engine | ComfyUI @ 127.0.0.1:8188 | `src/lib/comfy/client.ts`, `docs/` |
| Persistence | JSON + files on D: | `src/lib/storage/roots.ts` |
| Edit/render | FFmpeg (external binary) | `src/lib/editor/*` |

### 2.2 Source scale (measured 2026-12-03)

| Metric | Value |
|---|---|
| `src/**/*.ts(x)` files | **271** |
| Total lines (src) | **~17,743** |
| API route handlers | **57** `route.ts` files under `src/app/api/` |
| Recipe packages | **7** under `recipes/` |
| Unit test files | **46** passed suites |
| Handbook markdown under `docs/` | **~108** files (incl. archive + recalibration) |

### 2.3 Directory ownership (canonical)

Authoritative map: [`docs/DEVELOPER_GUIDE.md`](../DEVELOPER_GUIDE.md) §1 — verified against tree. Summary:

| Path | Responsibility |
|---|---|
| `src/lib/projects/` | `project.json` lifecycle, shots, storyboard/clip queues, generation entry (`generate.ts`), replace-image, progress, review |
| `src/lib/quality/` | Approval pins, gates (`enforceGate`), validator orchestration |
| `src/lib/comfy/` + `recipes/` | HTTP client, job runner, recipe load/validate/fingerprint |
| `src/lib/ugc/` | Talking-clip orchestration (legacy clip records; also used from projects) |
| `src/lib/actors/`, `voices/`, `scenes/` | Library entities + generation helpers |
| `src/lib/locations/` | **New during audit** — location/scene-background profiles (Grok in-flight) |
| `src/lib/editor/` | EDL, FFmpeg args, render validation |
| `src/lib/director/` | Parse / apply / optional LLM writer |
| `src/lib/productions/` | **Legacy** parallel model (`/productions`, `/lab`) |
| `src/app/projects/[id]/*` | Guided Cast → Story → Storyboard → Production → Render |

### 2.4 Runtime configuration (ports and caches)

| Process | Port | `distDir` | Notes |
|---|---|---|---|
| `npm run dev` (committed+local delta) | **4000** | `.next-4000` via `STUDIO_DIST_DIR` | Uncommitted change in `package.json`, `next.config.ts` |
| Grok / legacy session (observed) | **3000** | `.next` | Still documented in `AGENTS.md`, `CURRENT_STATE.md` |
| `npm start` | **3000** | default `.next` | Production-style start unchanged |

**Shared regardless of port:** `STUDIO_LIBRARY_ROOT` (from `.env.local`, not read by auditor), ComfyUI queue, D: media.

### 2.5 Environment variables (names and purpose only)

From [`docs/DEVELOPER_GUIDE.md`](../DEVELOPER_GUIDE.md) §9 and `src/lib/storage/roots.ts`:

`STUDIO_LIBRARY_ROOT`, `STUDIO_APP_ROOT`, `STUDIO_COMFY_URL`, `STUDIO_COMFY_DESKTOP_ROOT`, `STUDIO_FFMPEG`, `STUDIO_BROLL_RECIPE`, `STUDIO_TTS_PYTHON`, `STUDIO_VALIDATOR_PYTHON`, `STUDIO_HISTORY_PRESERVE`, `STUDIO_GEMINI_ENABLED`, `STUDIO_OPENAI_ENABLED`, `STUDIO_DIRECTOR_MODEL`, `STUDIO_DIRECTOR_GEMINI_MODEL`, `GEMINI_API_KEY`, `OPENAI_API_KEY`, `STUDIO_DIST_DIR` (dev-only dist override).

### 2.6 Git and worktree

```
git worktree list → C:/Users/oscar/AppData/Local/AI-Production-Studio 6ebf3f2 [master]
```

**Conclusion:** Grok and Cursor edit the **same repository directory** (junction paths are equivalent). **No git worktree isolation** is in use.

### 2.7 Uncommitted changes at audit start (not authored by this audit)

| Path | Nature |
|---|---|
| `.gitignore`, `next.config.ts`, `package.json`, `scripts/launch-studio.ps1`, `scripts/install-desktop-shortcut.ps1`, `tsconfig.json` | Port 4000 + `.next-4000` |
| `docs/reference/*.md`, `AI Production Studio.lnk` | Untracked |

---

## 3. Architecture map (communication)

```mermaid
flowchart TB
  subgraph browser [Browser_127.0.0.1]
    UI[App_Router_pages]
  end
  subgraph next [Next_js_server_process]
    API[API_routes]
    PLib[lib_projects]
    QLib[lib_quality]
    CLib[lib_comfy_jobs]
    RLib[lib_recipes]
    UGC[lib_ugc_generate]
    ED[lib_editor]
    MemLock[gpu_lock_globalThis]
    MemQ[storyboard_clip_queues_globalThis]
  end
  subgraph disk [D_library_STUDIO_LIBRARY_ROOT]
    PJ[project_json]
    Actors[actors_voices_scenes]
    Media[versioned_media_files]
  end
  Comfy[ComfyUI_8188]
  UI --> API
  API --> PLib
  PLib --> QLib
  PLib --> CLib
  PLib --> UGC
  PLib --> ED
  CLib --> RLib
  CLib --> Comfy
  UGC --> CLib
  PLib --> PJ
  PLib --> Actors
  PLib --> Media
  MemLock -.->|not_shared_across_processes| MemQ
```

---

## 4. Architectural health scorecard

Scores are 0–100 with evidence tags. **Unverified** where live measurement was not performed.

| Category | Score | Evidence summary |
|---|---|---|
| Architectural organization | **82** | Clear `src/lib` domains; DEVELOPER_GUIDE matches code; projects-centric UI |
| Separation of responsibilities | **74** | Thin routes; `generate.ts` still multi-path but documented orchestrator; legacy `productions/` |
| Code readability | **75** | Consistent naming; `parseDirector` dense but tested |
| Modularity and maintainability | **73** | Recipe adapter pattern; locations module adding parallel “library” pattern |
| Code hygiene | **68** | ESLint scans build output; docs duplicates; handbook size >> code growth |
| Type safety | **86** | Strict TS, Zod schemas; no broad `any` in `src/` (grep) |
| Documentation quality | **62** | Strong DEVELOPER_GUIDE; stale CURRENT_STATE (136 tests, port 3000); recalibration line-count claim obsolete |
| LLM navigation readiness | **70** | Good entry if AGENTS→DEVELOPER_GUIDE; contradictions on port/legacy routes |
| Parallel development readiness | **52** | **P1:** shared tree + shared D: + in-process locks |
| Testing and regression protection | **76** | 214 unit tests; gates/projects covered; no automated HTTP/e2e suite |
| Data integrity | **78** | Atomic single-file writes; pins; **no** optimistic concurrency on `project.json` |
| Production reliability | **77** | Approval enforcement in `review.ts`, `enforceGate`, experimental flag |
| Performance architecture | **unverified** | No profiling run (audit constraint) |
| Extensibility | **83** | Recipe manifests + `patchWorkflow`; model registry |

---

## 5. P1 concurrency and shared storage (elevated investigation)

### 5.1 Question

Can separate Node.js processes **overwrite project state**, **bypass generation locks**, or **interfere with approved assets**?

### 5.2 Mechanisms (code evidence)

| Mechanism | Scope | Cross-process? |
|---|---|---|
| `writeJsonAtomic` / `writeBufferExclusive` | Single file rename | Per file — does not serialize RMW cycles |
| `writeProject` | Validates + writes `project.json` | **Last writer wins** on concurrent RMW |
| `claimGpu` / `releaseGpu` | `globalThis.__studioGpuLock` | **Process-local only** (`src/lib/projects/gpu-lock.ts`) |
| `startStoryboard` / `startClips` `store.active` | `globalThis` maps | **Process-local only** |
| `assertQueueIdle` | ComfyUI HTTP `/queue` | **Shared** — but TOCTOU race between check and `queuePrompt` |
| Approval pins | Hash in JSON records | Concurrent writes can **drop** approvals if stale project snapshot written |

**Representative code:**

```15:22:src/lib/projects/gpu-lock.ts
export function claimGpu(owner: string): void {
  if (lock.owner && lock.owner !== owner) throw new StudioError("validation", `The GPU is busy (${lock.owner}); one GPU job at a time.`);
  lock.owner = owner;
}
```

```34:41:src/lib/projects/store.ts
export async function writeProject(p: Project): Promise<Project> {
  const parsed = ProjectSchema.parse(p);
  const { errors } = projectIssues(parsed);
  if (errors.length) throw new StudioError("validation", `Project ${parsed.id}: ${errors.join("; ")}`);
  await mkdir(projectDir(parsed.id), { recursive: true });
  await writeJsonAtomic(metaPath(parsed.id), parsed);
  return parsed;
}
```

```31:37:src/lib/recipes/preflight.ts
export async function assertQueueIdle(): Promise<void> {
  const queue = await fetchQueue();
  if (queue.queue_running.length > 0 || queue.queue_pending.length > 0) {
    throw new StudioError("validation", "ComfyUI already has a job in the queue. ...");
  }
}
```

### 5.3 Failure scenarios (static analysis; no destructive tests)

| Scenario | Severity | Can bypass approval API rules? | Asset bytes on D: |
|---|---|---|---|
| Two servers PATCH same project concurrently | **P1** | Unlikely direct bypass; can **lose** `imageApproval` / shot fields | Unchanged unless separate write path |
| Two servers start `startClips` same moment | **P1** | Each enforces gates on **its** read snapshot | New takes versioned; ComfyUI may run **two** jobs if queue race |
| Server A replaces image while Server B approves shot | **P1** | Race on `project.json` — approval may attach to wrong generation | `writeBufferExclusive` prevents **same path** overwrite; new versions use **new files** |
| Approved scene/actor JSON concurrent writes | **P1** | Same lost-update pattern | Media files exclusive; metadata JSON not |

**Approved assets:** Binary media is protected against silent overwrite (`writeBufferExclusive`). **Metadata** (`project.json`, `location.json`, actor/scene records) is **not** merge-safe across processes.

### 5.4 Conclusion (P1)

**Yes — separate Node processes can interfere with production state** under realistic multi-dev-server use. They **cannot trivially bypass** `enforceGate` on a single coherent read, but they **can** cause ComfyUI contention and **JSON state corruption / lost updates**. Port/build cache isolation **does not** mitigate D: or ComfyUI sharing.

**Regression risk of fixing:** Medium–high (requires design: file lock, project revision field, or single-writer policy).

---

## 6. Git worktree and multi-agent protocol

### 6.1 Current state

- **One worktree**, one branch (`master`), junctioned workspace.
- Grok product work observed mid-audit: new `src/lib/locations/*`, API routes, UI hooks (`compare-object` baseline delta **2 new files** during audit window).

### 6.2 Recommended coordination protocol (report-only)

| Rule | Rationale |
|---|---|
| **One active dev server per machine** for mutation testing | Avoid DEBT-001/002 |
| **OR** single writer to D: + other agent read-only / tests only | Operational simplicity |
| **`git worktree add`** for parallel agents on **different branches** | Isolates source; still shares D: unless env override |
| Per-agent `STUDIO_LIBRARY_ROOT` → sandbox under `%TEMP%` for experiments | Tests already use `useTempLibrary`; dev servers rarely do |
| **Claim files** in `CURRENT_STATE.md` or short `docs/08-checkpoints/ACTIVE_AGENT.md` (future) | Low-friction handoff |
| High-conflict modules: `projects/schema.ts`, `generate.ts`, `quality/approval.ts`, `package.json`, `docs/CURRENT_STATE.md` | Single-owner or sequential merge |
| Never approve on owner’s behalf (existing rule) | D-025 alignment |

Port 4000 vs 3000 is **orthogonal** to git isolation — both hit the same repo and (by default) same library.

---

## 7. Monolithic files and complexity

### 7.1 File length inventory (>300 lines, `src/` only)

| Lines | File | Responsibilities |
|---|---|---|
| 412 | `src/lib/director/parse.ts` | Block split, PROJECT/CLAIM/LINE/SHOT/EDIT parsing, validation |
| 244 | `src/lib/director/llm.ts` | LLM writer, scoring, repair loops |
| 242 | `src/lib/history/preserve.ts` | Comfy history export to D: |
| 230 | `src/lib/projects/generate.ts` | Keyframe, talking, b-roll clip orchestration |
| 214 | `src/lib/models/registry.ts` | Model licence + file paths |
| 211 | `src/lib/director/parse.test.ts` | Characterization tests for parser |
| 174 | `src/lib/director/apply.ts` | Director import merge |
| 174 | `src/lib/projects/progress.ts` | Step + shot status derivation |
| 172 | `src/lib/projects/schema.ts` | Zod project + shot model |
| 150 | `src/lib/health/inspect.ts` | Health probes |

**None exceed 500 lines** in `src/` today — recalibration claim “no file over 263 lines” is **obsolete** (was true at 2026-12-02 audit time, not now).

### 7.2 Extended complexity notes

| Signal | Finding | Severity |
|---|---|---|
| **Cyclomatic / nesting** | `parseDirector` + `editBlock` + `shotBlock`: many branches; mitigated by **20 parser tests** | P2 optional split |
| **Oversized functions** | `generateKeyframe` / `generateTalking` paths in `generate.ts` — sequential steps, dry-run branches | P2 monitor |
| **Dependency fan-out** | `generate.ts` imports ~20 modules — justified orchestrator | Healthy |
| **Circular imports** | `projects` → `ugc`; **no** `ugc` → `projects` (grep) | Healthy |
| **Mixed responsibilities** | `src/app/projects/[id]/advanced/page.tsx` (~209 LOC) — UI + heavy JSON | P3 |
| **Weak typing** | Essentially absent in `src/` | Healthy |
| **Unnecessary abstraction** | `productions/*` parallel to `projects/*` | P2 legacy debt |

### 7.3 Thin orchestrator candidates (optional, not urgent)

| Current | Proposed extraction | Keep contract |
|---|---|---|
| `generate.ts` clip paths | Already delegates to `ugc/generate`, `comfy/jobs` | `generateShot()` API |
| `parse.ts` | `parse-blocks.ts`, `parse-shots.ts` if tests extended | `parseDirector()` export |
| `health/inspect.ts` | Per-recipe inspectors | `/api/health` shape |

---

## 8. Duplicate, redundant, and obsolete code

| Item | Confidence | Notes |
|---|---|---|
| `productions/` + `/lab` vs `projects/` | **High** | Intentionally legacy (CURRENT_STATE); data retained |
| Promote flows: `scenes/promote`, `ugc/promote`, `quality/promotion` | **Medium** | Overlapping vocabulary; different entities |
| Duplicate glob results in audit tooling for `api/actors/.../media` | **Low** | Path listing artifact, not duplicate files |
| `docs/archive/2026-12-01-checkpoint-1/` | **High** | Historical; misleads if read first |
| Handbook duplicates (e.g. `CURRENT_STATE.md` paths listed twice in glob) | **Low** | Tooling mirror paths on Windows |

**Do not delete** without owner approval — several paths are experimental but intentional.

---

## 9. Production workflow reliability

| Stage | Implementation | Stale / invalidation |
|---|---|---|
| Story save | `story.ts` + `/api/projects/[id]/story` | Script approval reset on line change (schema) |
| Storyboard queue | `storyboard.ts` → `generateShot` keyframe | Skips approved-in-use images |
| Replace image | `replace-image.ts` | New version; resets image approval; clip `sourceHash` stale |
| Voice | `voices/generate.ts` | New take file; pending approval |
| Clip | `clip-queue.ts` → `generate.ts` | Gates unless `experimental` |
| Render | `editor/render.ts` | `enforceGate`; preview flag |

**Strength:** `effectiveApproval` + pins (`quality/approval.ts`) is centralized and well unit-tested.

**Gap:** No integration test simulating full five-step UI; reliance on manual HTTP gate checks cited in CURRENT_STATE (93 checks) — **not re-run** in this audit.

---

## 10. ComfyUI integration

| Concern | Location | Assessment |
|---|---|---|
| Connectivity | `comfy/client.ts` | Single HTTP client; tests mock |
| Job lifecycle | `comfy/jobs.ts` | Shared runner; upload uniqueness |
| Recipe safety | `recipes/validate.ts`, `fingerprint.ts` | Strong contract |
| Queue policy | `preflight.assertQueueIdle` | Shared across processes; race window |
| Output safety | `pickOutput` prefix check | Prevents stale import |

Scattering: **Low** — Comfy-specific logic concentrated in `comfy/`, `recipes/`, generation orchestrators.

---

## 11. LLM navigation simulation

Simulated task: *unfamiliar agent, read AGENTS.md → DEVELOPER_GUIDE only.*

| Task | Expected first file | Actually correct | Friction |
|---|---|---|---|
| Storyboard generation | `storyboard.ts` | `src/lib/projects/storyboard.ts`, API `src/app/api/projects/[id]/storyboard/route.ts`, UI `storyboard-board.tsx` | DEVELOPER_GUIDE §3 step 3 — **good** |
| Image replacement | `replace-image.ts` | `src/lib/projects/replace-image.ts`, API `.../shots/[shotId]/image/route.ts` | §6 — **good** |
| Approval gates | `approval.ts` | `src/lib/quality/approval.ts`, `gates.ts`, entity `*/approval.ts`, `projects/review.ts` | Spread across 06-production docs — **moderate** |
| Voice generation | `voices/generate.ts` | `src/lib/voices/generate.ts`, API `src/app/api/voices/[id]/generate/route.ts` | UGC/talking clip docs may distract — **moderate** |
| Final render | `editor/render.ts` | `src/lib/editor/render.ts`, API `src/app/api/projects/[id]/render/route.ts` | §8 DEVELOPER_GUIDE — **good** |

**Misleading signals:**

- “Open port 3000” everywhere in authoritative docs vs dev on 4000.
- “136 tests” vs **214** running now.
- `/productions` still in architecture tables while UI is projects-first.
- Recalibration “plan only” vs substantial project pipeline **implemented** since then.

---

## 12. Documentation hierarchy (authoritative vs historical)

### 12.1 Recommended read order for coding agents

| Priority | Document | Role |
|---|---|---|
| 1 | [`AGENTS.md`](../../AGENTS.md) + [`.cursor/rules/studio.mdc`](../../.cursor/rules/studio.mdc) | Standing rules, safety |
| 2 | [`docs/CURRENT_STATE.md`](../CURRENT_STATE.md) | **Living** checkpoint (verify dates; may lag) |
| 3 | [`docs/DEVELOPER_GUIDE.md`](../DEVELOPER_GUIDE.md) | Code map, schemas, recipes |
| 4 | [`docs/01-foundation/DECISIONS.md`](../01-foundation/DECISIONS.md) | Policy IDs only |
| 5 | [`docs/06-production/APPROVAL_GATES.md`](../06-production/APPROVAL_GATES.md) | Gate semantics |
| 6 | [`docs/08-checkpoints/*`](../08-checkpoints/INDEX.md) | Point-in-time verification |
| 7 | [`docs/10-recalibration/*`](../10-recalibration/INDEX.md) | Strategic research / **partially historical** |
| 8 | [`docs/archive/*`](../archive/2026-12-01-checkpoint-1/ARCHIVE.md) | **Do not use** for implementation |

### 12.2 Contradictions catalog (sample)

| Topic | Authoritative | Stale / conflicting |
|---|---|---|
| Dev URL | `package.json` `dev` script (4000, local) | `AGENTS.md`, `README.md`, `CURRENT_STATE.md` (3000) |
| Test count | `npm test` output | CURRENT_STATE “136/136” |
| Max file size | Current tree | `RECALIBRATION_REPORT` / `APP_AUDIT` “no file > 263 lines” |
| Architecture centerpiece | Projects five-step UI | Some checkpoint docs still list old tab names |

---

## 13. Testing and validation

### 13.1 Fixture safety review

`src/lib/testing/library-fixture.ts` sets `STUDIO_LIBRARY_ROOT` to `mkdtemp` under OS tmp and **deletes** after each test — **safe** for D: production library.

### 13.2 Commands run

| Command | Result |
|---|---|
| `npm test` | **PASS** — 46 files, 214 passed, 4 skipped |
| `npm run typecheck` | **PASS** |
| `npm run lint` | **FAIL** — ESLint linting `.next-4000/**` generated chunks (ignore list has `.next/**` only — see `eslint.config.mjs` line 5) |

### 13.3 Skipped (with reason)

| Command | Reason |
|---|---|
| `next build` | Rewrites `.next` / conflicts with live dev (documented in APP_AUDIT) |
| `npm run preserve-history` | Writes incremental exports to D: |
| GPU / ComfyUI jobs | Owner rule + audit constraint |

### 13.4 Coverage gaps

- No vitest coverage for `src/app/api/**` routes end-to-end.
- Render progress map in `render.ts` is in-memory (like GPU lock).
- `locations/*` — new; likely no tests yet at audit time.

---

## 14. Performance observations

**Unverified** (no traces). Hypotheses only:

- Sequential storyboard/clip queues intentionally limit GPU parallelism.
- `listProjects` / `listScenes` directory reads on dashboard — acceptable local scale.
- Media routes with thumbnail width query — tests exist (`media/thumbnail.test.ts`).

---

## 15. Architectural debt register (prioritized)

| ID | Sev | Conf | Location(s) | Business impact | Regression risk | Remediation sequence |
|---|---|---|---|---|---|---|
| DEBT-001 | P1 | High | `store.ts` `writeProject`, all RMW callers | Wrong shot/approval state in active productions | High | Phase 0: single-writer policy; Phase 4: revision field or lock file |
| DEBT-002 | P1 | High | `gpu-lock.ts`, `storyboard.ts`, `clip-queue.ts`, `preflight.ts` | Duplicate ComfyUI jobs, GPU corruption of outputs | Medium | Phase 4: cross-process lock (file or ComfyUI client id) |
| DEBT-003 | P1 | High | Git single worktree | Agents overwrite each other’s source | Medium | Phase 0: worktree/branch protocol |
| DEBT-004 | P1 | High | `AGENTS.md`, `README`, `DEVELOPER_GUIDE`, `CURRENT_STATE` | Agents run wrong port / wrong server | Low | Phase 1: document dual-dev matrix |
| DEBT-005 | P2 | High | `eslint.config.mjs` | CI/lint false failures when `.next-4000` exists | Low | Phase 2: add ignore pattern (needs approval) |
| DEBT-006 | P2 | Medium | `productions/*`, pages `/lab`, `/productions` | Navigation confusion | Low | Phase 2: strengthen legacy banners + doc |
| DEBT-007 | P2 | Medium | `director/parse.ts` | Parser change risk | Medium | Phase 3: split only with test parity |
| DEBT-008 | P2 | Medium | `docs/` volume vs code | Agent context exhaustion | Low | Phase 1: hierarchy + prune pointers |
| DEBT-009 | P3 | Medium | API routes without `errorResponse` | Inconsistent errors | Low | Phase 2 (CP3b already noted) |
| DEBT-010 | P3 | Low | `render.ts` in-memory progress | Progress lost on second server | Low | Document as dev-only |

---

## 16. Remediation roadmap (phases — not executed)

### Phase 0 — Baseline and protection
- Adopt **single dev server** or explicit D: sandbox for secondary agent.
- Document port/cache matrix (3000 vs 4000).
- File-level baseline before multi-agent sessions.

### Phase 1 — Documentation and agent navigation
- Refresh CURRENT_STATE test count and dev URL.
- `CHANGE_COORDINATION.md` (proposed) — not created in this audit.

### Phase 2 — Low-risk hygiene
- ESLint ignore `.next-4000`.
- Legacy route labeling.

### Phase 3 — Targeted refactoring
- Parser split only if needed.
- Keep `generateShot` public API stable.

### Phase 4 — Reliability
- Cross-process coordination for GPU + `project.json`.

### Phase 5 — Governance
- Checkpoint audits; debt register updates.

---

## 17. Modules to leave unchanged

- `src/lib/quality/approval.ts`, `gates.ts`
- `src/lib/storage/atomic.ts` (exclusive writes)
- `src/lib/comfy/jobs.ts`, `recipes/fingerprint.ts`, `recipes/validate.ts`
- `src/lib/projects/schema.ts` (change only with migration discipline)
- `src/lib/testing/library-fixture.ts`
- Benchmark recipe path documented in DEVELOPER_GUIDE

---

## 18. Red-team review (self-challenge)

| Challenge | Result |
|---|---|
| Are refactors necessary? | **Mostly no** — P1 items are operational/coordination, not missing features |
| Does complexity serve a purpose? | **Yes** for parser and generate orchestrator |
| Would doc changes disrupt Grok? | **No** if additive; port docs need owner alignment on 3000 vs 4000 |
| Could recommendations regress production? | **Phase 4** changes could — require characterization tests first |
| Evidence vs assumption? | Concurrency findings from **code structure**; not live race testing |

---

## 19. Baseline drift during audit

**Method:** TSV manifest of `src/`, `docs/`, `recipes/`, `scripts/` (path, size, mtime ticks) at start and end; `Compare-Object` delta.

**Files appearing/changing during audit (Grok development — not introduced by this audit):**

- `src/lib/locations/schema.ts` (new)
- `src/lib/locations/store.ts` (new)

Related references already wired: `src/app/scenes/page.tsx`, `src/app/api/locations/*`, `src/components/location-library.tsx`.

**Findings potentially stale for locations feature:** any inventory counts, module list, and LLM navigation for “scenes library” until Grok stabilizes API.

**End git status:** not re-queried after report write; assume ongoing Grok commits possible.

---

## 20. Final independent architect recommendation

1. **Treat D: and ComfyUI as the shared critical section** — not the git repo alone. Port 4000 isolation is necessary but insufficient for multi-agent safety.
2. **Operational rule immediately:** one mutating dev server per workstation unless `STUDIO_LIBRARY_ROOT` is pointed at a disposable library.
3. **Invest engineering** (when approved) in lightweight **project revision** or lock before multi-agent scale — not a rewrite.
4. **Refresh agent entry docs** to reflect test counts, dev port strategy, and projects-first UI — single pass, owner-coordinated with Grok to avoid merge fights on `CURRENT_STATE.md`.
5. **Keep** the approval/recipe/comfy architecture — it is production-grade relative to project maturity.

**This audit performed zero remediation, zero dependency changes, and added only this report file.**

---

*Baseline manifests (audit-internal, not in repo):*  
`C:\Users\oscar\AppData\Local\Cursor\AgentStores\cursor_agent_stores\4516377d-1023-45eb-98e9-30c6b18e2629\files\audit-baseline-start.tsv`  
`...\audit-baseline-end.tsv`