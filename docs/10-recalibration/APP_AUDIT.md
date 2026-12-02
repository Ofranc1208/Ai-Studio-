# App audit: verified baseline, complexity, and what lives outside the app

All facts were gathered read-only on 2026-12-02 between 11:05 AM and 11:40 AM ET. The box mirror `/workspace/aps-gates/repo` was compared file by file with the PC: 167 of 167 files in `src/` and `recipes/` have identical SHA-256 hashes. **VERIFIED**

## 1. Baseline (run on the PC, `C:\Projects\AI-Production-Studio`)

| Check | Result |
|---|---|
| `npx vitest run` | 29 files, **136/136 passed**, about 2 s. **VERIFIED** |
| `npx tsc --noEmit` | exit 0. **VERIFIED** |
| `npx eslint .` | exit 0. **VERIFIED** |
| `next build` | **Not run.** The dev server was listening on :3000 and a build would rewrite `.next` under it. The last clean build was 2026-12-02 (t53u). |

Raw output was saved to `C:\Users\oscar\AppData\Local\Temp\recal-checks\` (temp folder; it can be discarded).

### What the 136 tests prove, and what they don't

- **They prove** (unit level; pure logic plus temporary directories; 3 files use mocks; one test points the client at :8188 with a stubbed fetch). **VERIFIED**:
  - schemas parse and reject bad data;
  - approval and pin invalidation: a changed input un-approves everything downstream, and only that;
  - gates refuse unapproved inputs before any GPU call;
  - the experiment flag never becomes approvable;
  - recipe fingerprints and the patch allow-list;
  - benchmark B1 settings are pinned;
  - LTX frame math;
  - the talking-clip dry-run plan builds the right workflow;
  - promotion rules, shot independence, WAV parsing, error mapping.
- **They do not prove:**
  - that ComfyUI generates anything;
  - image, lip-sync or audio quality;
  - that the UI works (that was shown separately with 93 HTTP checks in t53u);
  - any assembly. There is no assembler.
  - an end-to-end production. The library holds **1 actor, 2 voices, 3 UGC clips, 0 scenes and 0 productions** (`D:\AI-Movie-Studio\_library`). **VERIFIED**
- **Meaning:** the control plane (records, approvals, gates) is well tested. The production data plane (storyboard, scene stills, B-roll, edit) has barely been exercised inside the app, because it mostly does not exist there yet.

## 2. Size and structure (no monoliths)

- **Size:** 129 non-test TS/TSX modules, about 7,200 lines; the largest file is 263 lines (`src/lib/history/preserve.ts`). 35 API routes and 17 pages. Size alone is not a problem here; nothing is oversized. **VERIFIED**
- **Lines by area:**

  | Area | Lines |
  |---|---|
  | app (pages + routes) | 1806 |
  | components | 813 |
  | ugc | 801 |
  | voices | 544 |
  | scenes | 449 |
  | comfy | 386 |
  | quality | 372 |
  | actors | 343 |
  | productions | 266 |
  | history | 263 |
  | recipes | 250 |
  | storage | 245 |
  | models | 200 |
  | health | 160 |
  | lipsync | 97 |
  | http | 87 |
  | media | 79 |

- **Import graph** (no madge or dependency-cruiser installed; a grep-based Tarjan pass over 425 import edges). **VERIFIED**
  - Two file-level cycles, both registry↔adapter: `voices/engine.ts ↔ voices/qwen3-engine.ts` and `lipsync/engine.ts ↔ lipsync/ltx-a2v.ts`. The adapter side imports types only (`import type`), so there is no runtime cycle. Harmless.
  - One module-level loop: `ugc → lipsync → ugc` (`ltx-a2v.ts` uses `ugc/frames.ts` for frame math). Minor; frame math belongs in `lipsync` or `media`.
  - `StudioError` lives in `comfy/errors.ts` but is imported by 32 files across all modules. It is a general error type in a ComfyUI folder: a naming smell, not a defect.

## 3. Complexity audit (evidence-based)

| Concern | Finding | Evidence | Verdict |
|---|---|---|---|
| Duplicate approval mechanisms | **No.** One core (`quality/approval.ts`: `changedPins`, `effectiveApproval`, `enforceGate`, `decide`) used by actors, voices, scenes, ugc and productions | `grep quality/approval` → 19 importers | Retain |
| Competing orchestration paths | **Yes, outside the app.** The app runs portraits and talking clips through `comfy/jobs.ts runWorkflow`. Stills, B-roll, presenter clips and B1 ran from Python scripts posting directly to :8188, with graphs inlined in the scripts | `_experiments\promos\zynava-d3-p4\work\stills_runner.py`, `rebuild\work_v2\run_scene_v2.py`, `presenters\_work\clip_runner.py`, `baselines\B1…\cp3b_run_experiment.py` | Consolidate into recipes + the existing client |
| Fragmented workflow definitions | **Yes.** Validated graphs live in 4 places: app `recipes/`, the benchmark folder, Python string literals in scripts, ComfyUI history exports | §5 | Consolidate: every graph that is used goes into `recipes/` |
| Hardcoded production logic | Small. Defaults in `storage/roots.ts` (`C:\Projects…`, `D:\AI-Movie-Studio`, Comfy-Desktop path) can be overridden by env vars. `history/preserve.ts` hardcodes **dated incident paths** (`history_export_2026-11-30`, `…12-01`) and a lost-history note. No brand, actor or scene names in `src/` | `grep zynava/p4/seed` → none | Move incident data to a JSON file on D: (minor) |
| Project-specific behaviour in reusable services | None found in `src/`. All Zynava-specific logic is in external scripts (`script.json`, `stills_prompts.json`, `build.py`) | — | OK |
| Excessive abstraction | Engine adapters (`voices/engine.ts`, `lipsync/engine.ts`) each have exactly one real implementation. Cheap (97 lines for lipsync) and justified by D-013 / InfiniteTalk optionality | — | Retain; add no more adapter layers |
| Unnecessary agentic components | **None in the app.** OpenAI is disabled (`lib/openai.ts`, env-gated). The agentic layer is outside: Grok Bot and Cursor run the scripts | — | Good; keep it that way |
| Repeated model calls | Not applicable in the app (no LLM calls) | — | — |
| Complex interfaces | Gate and pin records add fields to every record (pins, approval, promotion, experimental, pendingRegeneration). Correct, but heavy for the owner to read | `scenes/schema.ts` 101 lines | Keep the logic; hide it in the UI |
| Features not serving current goals | `history/preserve.ts` + `/health` (incident tooling, 423 lines combined); `/planned/[module]` placeholder page for 7 future studios; Production Lab A/B page (`/lab`) | — | Defer or fold in; don't extend |
| Redundant documentation | 68 Markdown files, 252 KB. That is **82% of the source code's byte size** (306 KB). 84 KB of it is the Checkpoint-1 archive. The decisions file alone is 15 KB | `docs/` | Stop growing; one report per checkpoint |

**INFERRED — overall:** the code is not over-engineered; it is small, layered and tested. What is unbalanced is the **sequence**: governance (five gates, pins, promotion, experimental flags, 68 docs) was built before one production went through the app. Meanwhile the production work itself (stills, B-roll, voice, edit) happened in about 20 external scripts. The fix is not to remove the governance. It is to move the production steps in and stop adding governance.

## 4. What the app does today (verified)

| Capability | In app? | Where |
|---|---|---|
| Actor master portrait (Z-Image) | Yes | `actors/generate-portrait.ts`, recipe `z-image-turbo-portrait` |
| Qwen3-TTS takes | Yes | `voices/qwen3-engine.ts`, `runtimes/qwen3-tts` |
| External WAV import (Gemini) | Yes | `voices/import.ts`, `POST /api/voices/[id]/import` |
| Talking clip (LTX A2V two-stage, B1) | Yes, gated, with dry run | `ugc/plan.ts`, `ugc/generate.ts`, `lipsync/ltx-a2v.ts` |
| Technical clip validation | Yes | `quality/validator.ts` (ffprobe plus a Python helper through ComfyUI's python.exe), `quality/gates.ts` |
| Scene image record and approval | Yes (register only) | `scenes/register.ts`; images are generated elsewhere |
| Production = ordered segments + final gate | Yes (planning only) | `productions/assembly.ts planAssembly`, `/render` registration |
| Scene-still generation | **No** | scripts |
| B-roll i2v / flf2v | **No** (models registered, no recipe) | — |
| Storyboard / script / project | **No** (`projectsRoot` exists, unused) | — |
| Edit / assembly / captions / music | **No** | scripts `edl.py`, `make_gfx.py`, `build.py` |

## 5. Critical things that live outside the app or only on the box

| Item | Location | Risk | Action (RECOMMENDATION) |
|---|---|---|---|
| Scene-still runners (face-lock inpaint) | `D:\…\_experiments\promos\zynava-d3-p4\work\stills_runner.py`; `rebuild\work\stills_runner_rb.py`; `rebuild\work_v2\run_scene_v2.py` + `driver_a.ps1` (graph inline) | Unversioned graphs, hardcoded paths | Register as recipe `z-image-turbo-scene-identity` once Oscar approves the current method |
| B1 runner | `D:\…\_experiments\baselines\B1-cp3b-official-two-stage\cp3b_run_experiment.py` | Already reproduced in-app (bit-identical) | Keep as evidence only |
| Presenter portrait and clip runners | `D:\…\_experiments\presenters\_work\{portraits,clip_runner,clips_driver}.py`, `promos\…\work\clip_runner_promo.py` | Duplicate of in-app paths | Archive; don't use |
| **Gemini TTS client** | **Box only:** `/workspace/presenters/_work/tts.py`, `/workspace/promos/zynava-d3-p4/work/gen_tts.py`; voice designs `/workspace/presenters/*/voice.json`, `_work/voices*.json`, `voice_design_*.json` | **Lost if the box is replaced** | Copy to `D:\AI-Movie-Studio\_tools\gemini-tts\` now (Stage 1). Later port to TS using Oscar's own MarketMonth adapter (`src/brain/render/adapters/gemini-voice-generate`) |
| ffmpeg edit scripts | `D:\…\promos\zynava-d3-p4\work\{edl,make_gfx,build,validate_final,validate_clip,diag}.py` | Only path to a finished video | Port into the Editor module (Stage 4) |
| **Zynava brand kit** | **Box only:** `/workspace/zynava-d3/brand/zynava-brand.md`, research atoms `/workspace/zynava-d3/meta/*.json` | Lost if the box is replaced | Copy to `D:\AI-Movie-Studio\_library\brands\zynava\` (Stage 1) |
| Promo QA and diagnosis | **Box only:** `/workspace/promos/zynava-d3-p4/diag/DIAGNOSIS.md`, `qa/*.json` | Lessons lost | Copy to D: next to the experiment |
| CP3b scripts and reports | `/workspace/aps-cp3b/` (box) plus copies on D: | Evidence | Already summarized in the handbook |
| Box repo mirror | `/workspace/aps-gates/repo` | Identical to the PC; not a source of truth | None |
| Visual prompting and cinematography guides | `D:\AI-Movie-Studio\VISUAL_PROMPTING.md`, `CINEMATOGRAPHY.md` | Fine (on D:) | Feed into Director instructions |
| Marketing and story method | `C:\Users\oscar\OneDrive\Desktop\…` (master prompts, 100 Topics, Marketing folder) | On OneDrive, outside the studio | Copy as Director instruction files into `D:\AI-Movie-Studio\_library\method\` |

## 6. Component classification (RECOMMENDATION)

| Component | Path | Class | Reason → benefit |
|---|---|---|---|
| ComfyUI client and jobs | `src/lib/comfy/*` | **Retain unchanged** | Small, tested, collision-safe uploads → every engine step reuses it |
| Recipe loader, fingerprint, benchmark | `src/lib/recipes/*`, `recipes/` | **Retain**; add recipes | The versioned recipe registry Oscar asked for already exists → new graphs become data, not code |
| Model registry with licence status | `src/lib/models/registry.ts` | **Retain** | Blocks restricted models (Qwen-Image, MiniMax H3) |
| Storage roots, paths, atomic writes | `src/lib/storage/*` | **Retain** | Env-driven; same pattern for projects |
| Approval core and gates | `src/lib/quality/approval.ts`, `gates.ts` | **Retain unchanged** | One mechanism, tested |
| Technical validator | `src/lib/quality/validator.ts` | **Reuse with minor adaptation** | Add still-image and B-roll checks (Stage 6) |
| Actor Studio | `src/lib/actors/*`, `/actors` | **Reuse, minor adaptation** | Becomes "Characters" under Assets; add angle/sheet slots later |
| Voice Studio (Qwen + import) | `src/lib/voices/*`, `/voices` | **Reuse unchanged** | Gemini WAVs keep entering through import (D-022) |
| UGC talking clip (plan/generate/gate/review/promote) | `src/lib/ugc/*`, `/ugc` | **Reuse; rename in the UI only** | Is the "talking shot" technique; the code name can stay |
| Lip-sync adapter | `src/lib/lipsync/*` | **Retain** | Move `frames.ts` here later (removes the ugc↔lipsync loop) |
| Scenes (register/approval/promote/regenerate) | `src/lib/scenes/*`, `/scenes` | **Reuse, minor adaptation** | Becomes the shot's still asset (start/end keyframe). Add generation through a recipe |
| Productions (segments, planAssembly, final gate) | `src/lib/productions/*`, `/productions` | **Consolidate** into the project's timeline | One ordering (project shots), not two |
| Production Lab | `/lab` | **Consolidate** into Generate (A/B compare of takes) | Fewer pages |
| Planned modules page | `/planned/[module]` | **Remove after approval** | Placeholder for 7 studios we no longer plan |
| History preserver | `src/lib/history/preserve.ts`, `instrumentation.ts` | **Defer / minor refactor** | Keep running (it protects seeds); move the dated incident constants to D: |
| Health page | `/health`, `src/lib/health/inspect.ts` | **Retain** | Useful operator page |
| OpenAI stub | `src/lib/openai.ts` | **Reuse** as the Director's switch | Already env-gated |
| External Python runners | `D:\…\_experiments\**` | **Replace** with recipes + app jobs; keep files as evidence | One orchestration path |
| ffmpeg scripts | `…\work\edl.py, make_gfx.py, build.py` | **Replace** with the Editor module (TS + ffmpeg); keep as reference | Finished video from the app |
| Docs archive (84 KB) | `docs/archive/` | **Retain, freeze** | No edits; don't read by default |
| Handbook overall | `docs/` | **Consolidate over time** | One current-state page + one report per checkpoint |
