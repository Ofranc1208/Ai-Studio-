# RepoBrain and Great Repos: what is reusable (checked against the source)

Read-only. Nothing in RepoBrain, Great Repos or the snapshots was modified. One side effect is by RepoBrain's design: its server appends a line to `RepoBrain\reports\audit\2026-12-02.jsonl` for each search, card or excerpt call. I did not change RepoBrain's active project (it was already set to "New Bizdavinci").

## RepoBrain: what it is and how I queried it

- **What it is:** `C:\Users\oscar\OneDrive\Desktop\Great Repos\RepoBrain`, a Next 16 + SQLite (better-sqlite3, FTS5, WAL) vault of 49 repository snapshots. The MCP server is `src/mcp/server.ts`, v0.4.1, registered in `C:\Users\oscar\.cursor\mcp.json` as `great-repos`. Health check: healthy; DB at `C:\Users\oscar\AppData\Local\RepoBrain\live\brain.db`. **VERIFIED**
- **How I queried it:** a temporary stdio client (`C:\Users\oscar\AppData\Local\Temp\recal-rb\rb_client.mjs`, outside RepoBrain) using RepoBrain's own `@modelcontextprotocol/sdk`. Raw results: `rb_results.json` in the same folder; box copy `/workspace/recalibration/scratch/rb/rb_results.json`.

### The 25 MCP tools

| Read-only (used here) | Writes (not used) |
|---|---|
| `list_repositories`, `search_repository_brain`, `find_capability`, `get_repository_profile`, `get_repository_map`, `get_repository_card`, `get_capability_map`, `find_reference_solution`, `get_source_excerpt`, `vault_diversity`, `route_request` (persist=false), `vault_routing_index`, `capability_gap_matrix`, `list_adaptation_packages`, `get_adaptation_package`, `system_health` | `set_active_project`, `clear_active_project`, `compare_active_project` / `compare_implementations` (uses the active project), `propose_adaptations`, `create_reference_package`, `import_zip`, `import_github`, `analyze_repository` |

### What RepoBrain returned per topic, and what the source shows

| Topic (query) | Top RepoBrain hits | Verified in source | Usable? |
|---|---|---|---|
| Storyboard / shot list | **OpenMontage**: `lib/shot_prompt_builder.py` (`build_shot_prompt`), `backlot/state.py` (`_build_storyboard`), `lib/variation_checker.py`, `lib/slideshow_risk.py` | Yes. 5-layer shot prompt (camera, movement/shot size, subject, lighting, style) from enums; variation checker flags repeated shot sizes and generic phrases ("a beautiful", "stunning"…); slideshow-risk score over 6 dimensions with a "fail = don't compose" verdict | **Ideas only: OpenMontage is AGPL-3.0.** Re-implement the concepts; copy no code |
| Character consistency / reference image | Mostly noise (remark-lint, promptfoo `MAX_REFERENCE_IMAGES`); OpenMontage Kling/omni reference handling (cloud) | — | No local identity solution in the vault (**VERIFIED negative**) |
| ComfyUI orchestration | OpenMontage `tools/_comfyui/client.py` (submit → poll /history → download; `patch_workflow`, `check_models`), `metadata.py` (`workflow_hash`), tests that workflows have templated nodes | Yes | We already have the same thing, better tested (`src/lib/comfy/*` + recipe fingerprints). Nothing to adopt |
| Reference conditioning (IP-Adapter) | No relevant hits | — | Vault lacks it |
| Camera previz / 3D layout | topview-3d-builder (`evaluate/camera/*`, `SceneTimeline`) | Yes (see TOPVIEW_3D_BUILDER.md) | Study only |
| Asset management | topview-3d-builder asset keys/catalog | — | Our library pattern is enough |
| Timeline editing | topview-3d-builder timeline UI | 3D-scene timeline, not a video editor | No |
| FFmpeg concat / subtitles | **MoneyPrinterTurbo** `app/services/video.py` (`concat_video_clips_with_ffmpeg`: concat demuxer, single encode, yuv420p, codec fallback), `subtitle.py`; OpenMontage `lib/media_profiles.py` (`ffmpeg_output_args`), `skills/core/ffmpeg.md` | Yes; MPT is **MIT** | **Pattern reusable:** one concat-demuxer encode instead of repeated re-encodes (our D3 diagnosis found two re-encodes softened the final) |
| Structured LLM output | openai-agents-js (`zodTextFormat`), promptfoo, rea | — | Better match is in Oscar's own repos (below) |
| Workflow execution / job state | kolibri, openmed, rea | General job runners | Not needed; ComfyUI's queue + our `jobs.ts` suffice |
| Production state | rea (reverse-engineering graphs) | Unrelated | No |
| Video quality validation | promptfoo (dimension/duration validators), zynava-1 page-quality | Simple size/duration checks | Ours is already stronger (`quality/validator.ts`) |
| `find_reference_solution` "storyboard-driven short video pipeline with ffmpeg assembly" | **verdict: vault-lacks** | — | RepoBrain itself says there is no strong reference |
| `find_reference_solution` "ComfyUI API client for video" | strong-fit: openmontage, bizdavinci, promptfoo; partial: moneyprinterturbo | — | See above |

**RepoBrain caveats (VERIFIED):**
- The OpenMontage brain card is **stale** (v0.3.0, 2026-09-02), and its "purpose" field contains an unrelated sentence about Codex prompts.
- Full-text search returns symbol-name noise for broad queries.

It is useful for locating files, but every claim had to be checked in the source, as the brief required.

## Repository licences and verdicts

| Repo (vault slug) | Licence (from the LICENSE file) | Verdict |
|---|---|---|
| OpenMontage | **AGPL-3.0** | Study only (concepts: shot-language enums, variation and slideshow-risk checks) |
| MoneyPrinterTurbo | MIT | Pattern reference for ffmpeg concat and subtitles. Python/MoviePy, so don't import it |
| OpenCut | MIT | Not needed; we should not build an editor (export a timeline instead) |
| ComfyUI-LTXVideo | LTX-2 Community License | Reference for LTX nodes (already native in our ComfyUI) |
| topview-3d-builder | Apache-2.0 code, CC BY 4.0 assets | Study; optional standalone |
| REA (`rea-main`, "reverse engineer anything", MIT) | MIT | **Not useful here:** it analyses binaries, PE and .NET assemblies and Electron apps. PlotParty and Topview are cloud web products, and reverse-engineering them would also cross the brief's "do not copy proprietary implementations". Public docs gave everything we need. No REA/REAP prompts were needed or run |

## Great Repos: Oscar's own code (no licence barrier)

- **YTS Prompt Director** (`Great Repos\YTS Prompt Director\src\ai\`): a feature-neutral **structured-output gateway** (`structured-output/parse-structured-output.ts`: OpenAI `zodTextFormat`, schema registry, repair policy for invalid output, traces). Also an operations registry and context assembly with budgets. **VERIFIED**
  - **This is the Director's plumbing.** Port the pattern (about 10 KB), not the app.
- **MarketMonth** (`Great Repos\MarketMonth\src\brain\`):
  - `channels/youtube-short/youtube-short-draft.ts`: a zod **YouTube Short draft schema** with characters (`identityPrompt`, `continuityPrompt`, `referenceAssetRef`, draft/locked status) and scenes (`order`, `durationSeconds`, `narration`, `voiceDirection`, `onScreenText` + timed headlines, `visualPrompt`, `motionPrompt`, `assetType`, `characterId`). This is almost exactly the shot-plan contract we need. **VERIFIED**
  - `render/generate-voice.ts` + `render/adapters/gemini-voice-generate`: a **TypeScript Gemini TTS adapter** (default `gemini-2.5-flash-preview-tts`). It could replace the box-only Python `tts.py`. **VERIFIED**
  - `brain/atom/validate/*`: claims, banned-claims and fidelity gates, relevant to Zynava health-claim safety.
  - Avoid MarketMonth's DB (drizzle) and its cloud render paths (`compile-json2video.ts`).

**RECOMMENDATION:** reuse Oscar's own schemas and adapters (MarketMonth short-draft fields, YTS structured-output gateway, MarketMonth Gemini TTS adapter) as the starting point for the Director and voice. Treat everything third-party as concept references.
