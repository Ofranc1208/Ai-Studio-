# GitHub Repositories

Updated: 2026-11-30 · Stars, licences and last-push dates VERIFIED FROM PRIMARY SOURCE (GitHub API, read 2026-11-30/12-01 UTC). "Fit" verdicts are PROPOSED. Nothing here is installed or cloned.

**Summary:** Use the official Comfy-Org stack (ComfyUI, its frontend's App Mode, workflow_templates, comfy-mcp). Add only model-specific nodes when a native node is missing (voice). Copy a handful of proven patterns from Market Month and YTS Prompt Director (Great Repos), and query RepoBrain's MCP for reference code — knowing it holds only one ComfyUI repo. Third-party front ends (SwarmUI, WorkflowUI, ViewComfy) and big content pipelines (OpenMontage, MoneyPrinterTurbo) are references only.

Verdicts: **Use** = part of the plan · **Candidate** = test in a roadmap step · **Reference** = read for ideas · **Avoid**.

## 1. Core

| Repo | ★ | Licence | Last push | Verdict | Why |
|---|---|---|---|---|---|
| [Comfy-Org/ComfyUI](https://github.com/Comfy-Org/ComfyUI) | 149k | GPL-3.0 | 2026-12-01 | Use | The engine (installed via Desktop) |
| [Comfy-Org/ComfyUI_frontend](https://github.com/Comfy-Org/ComfyUI_frontend) | 2.1k | GPL-3.0 | 2026-12-01 | Use | App Mode / App Builder (`src/components/builder/AppBuilder.vue`, `src/views/LinearView.vue`, `src/stores/appModeStore.ts`) |
| [Comfy-Org/workflow_templates](https://github.com/Comfy-Org/workflow_templates) | 1.6k | MIT | 2026-11-30 | Use | Official templates incl. LTX-2.5, InfiniteTalk, Wan Animate 2, Qwen-Image-Edit-2511, Chatterbox; 17 `.app.json` examples |
| [Comfy-Org/comfy-mcp](https://github.com/Comfy-Org/comfy-mcp) | 384 | AGPL-3.0-or-later or commercial | 2026-12-01 | Candidate (P6) | Official MCP server, local stdio, 42 tools; beta. Local use as a tool is fine; do not ship modified copies without honouring AGPL |
| [Comfy-Org/comfy-cli](https://github.com/Comfy-Org/comfy-cli) | 1.1k | GPL-3.0 | 2026-12-01 | Candidate | Required by comfy-mcp; not on PATH |
| [Comfy-Org/comfy-typescript-sdk](https://github.com/Comfy-Org/comfy-typescript-sdk) | 14 | MIT | — | Reference | Needs comfy-api-proxy for self-hosted; plain HTTP client is simpler |
| [Comfy-Org/comfy-api-proxy](https://github.com/Comfy-Org/comfy-api-proxy) | 14 | MIT | 2026-11-16 | Avoid for now | Extra service (D-003) |

## 2. Models and model nodes

| Repo | ★ | Licence | Last push | Verdict | Why |
|---|---|---|---|---|---|
| [Lightricks/ComfyUI-LTXVideo](https://github.com/Lightricks/ComfyUI-LTXVideo) | 4.3k | not detected by API | 2026-11-12 | Reference / Candidate | Example `example_workflows/2.5/LTX-2.5_A2V_Two_Stage_Distilled.json`; extra nodes beyond native — install only if the native LTX nodes can't do A2V |
| [Lightricks/LTX-2](https://github.com/Lightricks/LTX-2) | 10.5k | Apache-2.0 (code) | 2026-11-24 | Reference | Model code and docs |
| [Lightricks/LTX-Desktop](https://github.com/Lightricks/LTX-Desktop) | 2.4k | Apache-2.0 | — | Avoid | Second app duplicating ComfyUI |
| [QwenLM/Qwen3-TTS](https://github.com/QwenLM/Qwen3-TTS) | 14.8k | Apache-2.0 | 2026-03-17 | Candidate (P2) | Local TTS, voice design + clone |
| [1038lab/ComfyUI-QwenTTS](https://github.com/1038lab/ComfyUI-QwenTTS) | 263 | GPL-3.0 | 2026-01-30 | Candidate (P2) | CustomVoice/VoiceDesign/VoiceClone nodes, voice library; ~10 months without a push — check compatibility with core 0.46.2 |
| [resemble-ai/chatterbox](https://github.com/resemble-ai/chatterbox) | 28.3k | MIT | 2026-11-04 | Candidate (P2) | Local TTS; Perth watermark on outputs |
| [MeiGen-AI/InfiniteTalk](https://github.com/MeiGen-AI/InfiniteTalk) | 8.5k | Apache-2.0 | 2026-05-22 | Candidate, after LTX A2V test (N-001) | Native ComfyUI node already present; repo for reference |
| [MeiGen-AI/MultiTalk](https://github.com/MeiGen-AI/MultiTalk) | 3.0k | Apache-2.0 | — | Reference | Predecessor; multi-person |
| [meituan-longcat/LongCat-Video](https://github.com/meituan-longcat/LongCat-Video) | 9.8k | MIT | 2026-11-15 | Deferred | Avatar 1.6; multi-GPU reference scripts |
| [Wan-Video/Wan2.2](https://github.com/Wan-Video/Wan2.2) / [Wan-Animate-2](https://github.com/Wan-Video/Wan-Animate-2) | 19.1k / 393 | Apache-2.0 | — / 2026-08-08 | Deferred | Native nodes exist |
| [kijai/ComfyUI-WanVideoWrapper](https://github.com/kijai/ComfyUI-WanVideoWrapper) | — | Apache-2.0 | 2026-11-13 | Reference | Fallback if native Wan nodes lack a feature |
| [diodiogod/TTS-Audio-Suite](https://github.com/diodiogod/TTS-Audio-Suite) | 1.3k | NOASSERTION | 2026-11-29 | Reference | Many TTS engines in one node pack; licence unclear |
| [bytedance/LatentSync](https://github.com/bytedance/LatentSync) | — | — | 2025-06 | Avoid | Stale; post-hoc lip-sync looks worse than native A2V (UNVERIFIED here) |

## 3. Front ends and orchestration

| Repo | ★ | Licence | Last push | Verdict | Why |
|---|---|---|---|---|---|
| [mcmonkeyprojects/SwarmUI](https://github.com/mcmonkeyprojects/SwarmUI) | 4.8k | MIT | 2026-12-01 | Avoid (F-005) | Full second UI in C#/.NET; overlaps App Mode |
| [jimpi-dev/WorkflowUI](https://github.com/jimpi-dev/WorkflowUI) | 11 | AGPL-3.0 | 2026-11-05 | Reference | Projects, lineage, queue ideas; tiny project |
| [ViewComfy/ViewComfy](https://github.com/ViewComfy/ViewComfy) | 676 | AGPL-3.0 | 2026-03-19 | Avoid | Web app layer we don't need |
| [Chaoses-Ib/ComfyScript](https://github.com/Chaoses-Ib/ComfyScript) | — | MIT | 2026-07-18 | Reference | Python scripting of workflows |
| [joenorton/comfyui-mcp-server](https://github.com/joenorton/comfyui-mcp-server) | 411 | Apache-2.0 | 2026-02 | Avoid | Superseded by official comfy-mcp |
| [jhoard/open-ads-studio](https://github.com/jhoard/open-ads-studio) | 7 | Apache-2.0 | created 2026-10-29 | Reference | Ad pipeline with Qwen-Image-Edit 2509 + LTX-2 + H3 via paid Comfy API; useful: `src/lib/server/glyph-paste.ts`, `clip-paste.ts`, `label-match.ts` (label compositing ideas) |
| [digitalinnovator/comfyui-production-workflows](https://github.com/digitalinnovator/comfyui-production-workflows) | 22 | MIT | 2026-04-23 (1 commit) | Reference | — |
| [OpenMontageInc/OpenMontage](https://github.com/OpenMontageInc/OpenMontage) | 84.6k | AGPL-3.0 | 2026-11-16 | Reference | `tools/video/comfyui_video.py`, `docs/comfyui-adapter-plan.md` (also in RepoBrain) |
| [harry0703/MoneyPrinterTurbo](https://github.com/harry0703/MoneyPrinterTurbo) | 146.9k | MIT | — | Reference | Short-video assembly and captions ideas |
| [OpenCut-app/OpenCut](https://github.com/OpenCut-app/OpenCut) | 99.7k | MIT | — | Reference | Open editor if Resolve is not wanted |
| tenitsky/ltx-2.5-template-files, tenitsky/longcat-avatar | — | no licence | — | Reference only | No licence = no reuse of files |
| Comfy-Org/desktop | — | — | archived | — | Superseded by Comfy-Org/Comfy-Desktop |

## 4. Great Repos as engineering intelligence (read-only)

Root: `C:\Users\oscar\OneDrive\Desktop\Great Repos`. Everything in §4–§6 is VERIFIED LOCALLY (Grok Bot read-only audit, 2026-11-30). **Never edit these folders**; copy a pattern into this workspace with a header comment naming source repo, path and commit.

| Repo | What it is | Use it for |
|---|---|---|
| MarketMonth | Next.js 16 content system with a ComfyUI engine and FFmpeg render chain | ComfyUI client, fingerprint, fail-closed patch, FFmpeg/ffprobe (§4.1) |
| YTS Prompt Director | "Research Prompt Builder" Next.js app with a YouTube Shorts storyboard module and a docs MCP server; last commit 2026-08-16 | Script/storyboard logic, prompt guardrails, evidence labelling, agent-docs MCP pattern (§4.2) |
| RepoBrain | Local engineering-memory vault + MCP server (intelligence v0.4.1) | Retrieval of reference code during implementation (§5) |

### 4.1 Market Month — reusable patterns

Path root: `C:\Users\oscar\OneDrive\Desktop\Great Repos\MarketMonth\src\brain\render\`. Working tree has 184 uncommitted changes since the 2026-08-03 commit: copy from disk and note the file.

| Pattern | File | Reuse |
|---|---|---|
| ComfyUI HTTP client (upload, prompt, history, view) | `video-engines/comfy-h3/client.ts` | Adapt: change base URL to local, drop SSH-tunnel assumptions |
| Workflow fingerprint (SHA-256 over node ids, class types, pinned inputs) | `video-engines/comfy-h3/workflow-manifest.ts` | Adapt for recipe manifests |
| Fail-closed patching of declared targets | `video-engines/comfy-h3/patch-workflow.ts` | Adapt (targets were firstFrame, prompt, duration, filenamePrefix) |
| Error classification, provenance | `classify-error.ts`, `provenance.ts` | Adapt |
| Scene compose (still/motion + ASS title + voice → 9:16 H.264/AAC) | `adapters/ffmpeg-compose-scene.ts` | Adapt |
| Concat (re-encode to 1080×1920, H.264, yuv420p, **30 fps**, AAC 44.1 kHz) | `adapters/ffmpeg-concat-scenes.ts` | Adapt; make fps a parameter |
| On-screen title overlay (ASS) | `adapters/build-title-ass.ts` | Adapt; it renders titles, **not** speech-timed captions — word captions still need building |
| FFmpeg resolution (env → ffmpeg-static → PATH) | `adapters/resolve-ffmpeg-path.ts` | Reuse |
| ffprobe preflight | `media-preflight/probe-local-file.ts`, `parse-ffprobe-json.ts`, `resolve-ffprobe-path.ts` | Reuse |
| PCM→WAV | `adapters/pcm-to-wav.ts` | Reuse if TTS returns PCM |

Do **not** bring over: `pod-control.ts` (RunPod), `RUNPOD_COMFY_URL`, Neon/Drizzle, Auth.js, Gemini/Veo/OpenAI voice and video adapters, Next.js routes. Market Month's expected `workflows/<base>-api.json` folder is missing, so its H3 engine is not runnable as-is.

### 4.2 YTS Prompt Director — reusable patterns

Path root: `...\Great Repos\YTS Prompt Director\`. TypeScript, Next.js; `.env.local` exists (not read).

| Pattern | Path | Use in the studio |
|---|---|---|
| Shorts story doctrine (hooks, story architecture, principles) | `src\features\social-media\youtube-shorts\brain\{hook-strategy,story-architecture,story-principles,reference-map}.md` | Input to the UGC script step (PRODUCTION_PIPELINES §2 step 1); link, don't copy |
| Storyboard lifecycle contract | `src\features\social-media\youtube-shorts\contracts\storyboard-lifecycle.ts` | Model for a storyboard/shot-list JSON that feeds recipes |
| Storyboard generation, production expansion, output repair | `src\features\social-media\youtube-shorts\prompts\{generate-storyboard,expand-production,repair-output,shared-guardrails,prompt-version}.ts` | Versioned LLM prompts with a repair pass for malformed output |
| Production brain: continuity, embodiment, authority | `src\features\social-media\youtube-shorts\prompts\production-brain\{continuity,embodiment,authority,compile-production-brain}.ts` | Character/scene continuity rules for multi-shot prompts |
| Scene paste export | `src\features\social-media\youtube-shorts\export\format-scene-paste.ts` | Shape of per-scene prompt hand-off into ComfyUI |
| Fact / assumption / unknown labelling, structured output, traces | `src\features\research-prompt-builder\validation\`, `src\ai\structured-output\`, `src\ai\traces\` | Same discipline as our evidence tags; trace pattern for agent runs |
| Docs MCP server (stdio; tools `get-bootstrap`, `current-state`, `read-doc`, `find-doc`, `architecture-map`…; path guard in `mcp\src\security\paths.ts`) | `mcp\src\` | Pattern if this workspace ever needs its own docs MCP (DEFERRED; plain files suffice now) |

Do not bring over: its Next.js app, OpenAI client wiring, or UI components.

## 5. RepoBrain — how Cursor should use it

**What it is:** a read-only "engineering-memory vault" at `...\Great Repos\RepoBrain`. It stores imported repo snapshots (`repositories\<slug>\snapshots\<id>\`), manifests (`manifests\`), and an index (`catalog\`, SQLite), and exposes them over MCP (`src\mcp\server.ts`, run with `npm run mcp`; registered in Cursor as the `great-repos` server). It does not ship product code.

**What it indexes (48 slugs):** mostly web, agent, crawler and content tools. Video/media-relevant: `comfyui-ltxvideo` (Lightricks ComfyUI-LTXVideo master zip, imported 2026-11-30 21:44 ET, 111 files, `analysisStatus: pending`), `openmontage` (AGPL; `tools/video/comfyui_video.py`, `docs/comfyui-adapter-plan.md`), `moneyprinterturbo` (MIT; short-video assembly), `opencut` (MIT; editor), `vocode-core` and two voice-agent projects (realtime voice, not TTS for ads), `js-genai`, `youtube-transcript-api`.

**Gaps (vault-lacks):** no ComfyUI core, ComfyUI_frontend/App Mode, workflow_templates, comfy-mcp or comfy-cli; no TTS model repos (Qwen3-TTS, Chatterbox); no InfiniteTalk/Wan/LongCat; no FFmpeg caption tooling beyond what Market Month has. For those, read the GitHub repos in §1–§2 directly. Importing more references (`import_github`, `import_zip`) changes RepoBrain and needs the owner's approval.

**Query procedure (from RepoBrain README):**

1. `system_health` — expect `intelligenceVersion` 0.4.1, `stale: false`, and `find_reference_solution` present; otherwise ask the owner to restart the MCP server.
2. `find_reference_solution` with `query` (the task in plain words), `active_path` = `C:\Projects\AI-Production-Studio`, `constraints` = "local only, no database, no auth, no cloud, ComfyUI HTTP API". Read `mission.verdict` first: `strong-fit`, `partial-support` or `vault-lacks`. On `vault-lacks`, say so and go to primary sources — don't force a weak match.
3. Drill down only if needed: `get_repository_card {slug}`, `get_capability_map`, `get_source_excerpt` (needs `repository_snapshot_id`; ≤120 lines), `search_repository_brain` with `slugs` to restrict.
4. Cite every borrowed idea as `slug` + `snapshotId` + `relativePath` + lines, in the commit and file header.
5. Never edit `repositories\`, `original-zips\`, snapshots or the catalog; don't call `set_active_project`, `import_*` or `create_reference_package` without owner approval (they write state).

Good first queries: "LTX-2.5 audio-to-video workflow inputs" (slug `comfyui-ltxvideo`, file `example_workflows/2.5/LTX-2.5_A2V_Two_Stage_Distilled.json`); "ComfyUI HTTP adapter for a video pipeline" (`openmontage`); "burned subtitles and short-video assembly" (`moneyprinterturbo`).

Note: the same snapshot also holds `example_workflows/2.3/LTX-2.3_ICLoRA_DubIt_Two_Stage_Distilled.json`, a dubbing (re-lip-sync) workflow for LTX-2.3. Whether a 2.5 equivalent exists: UNVERIFIED. It is a possible P3 fallback, needing the LTX-2.3 weights (not installed).
