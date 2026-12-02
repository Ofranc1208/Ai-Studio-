# ComfyUI Integration

Updated: 2026-11-30 · API and feature facts VERIFIED FROM PRIMARY SOURCE (ComfyUI docs and repos). Local values VERIFIED LOCALLY (Grok Bot, 2026-11-30). Integration design APPROVED (P-001, P-002 via D-009).

**Summary:** One workflow, three ways in: the graph editor (advanced), App Mode (simple manual screen), and the local HTTP API (agents and CLI, optionally through comfy-mcp). Validated workflows become recipes with a manifest so automation patches only named inputs and refuses anything that changed.

## 1. Local install facts

| Item | Value |
|---|---|
| Install | ComfyUI Desktop; core 0.46.2, frontend 1.59.6, templates 0.11.114 |
| API | `http://127.0.0.1:8188` (loopback only) |
| Models / input / output | `C:\Users\oscar\AppData\Local\Comfy-Desktop\ComfyUI-Shared\{models,input,output}` |
| Config | `%APPDATA%\Comfy Desktop\` (`installations.json`, `settings.json`) — contains account data; agents should not read it |
| Auto-update | On; to be disabled (D-011) |

## 2. Endpoints we use

| Endpoint | Purpose |
|---|---|
| `GET /system_stats` | Health, versions, VRAM |
| `GET /object_info` | Available nodes (recipe dependency check) |
| `POST /upload/image` | Put input images (and audio, via the same upload endpoint with type — UNVERIFIED for audio; test in P3) into `input/` |
| `POST /prompt` | Queue an API-format workflow; returns `prompt_id` |
| `GET /history/{prompt_id}` | Outputs and status. **In memory; cleared on restart** — the CLI must copy what it needs immediately |
| `GET /view?filename=…&subfolder=…&type=output` | Download output |
| `GET /queue`, `POST /interrupt` | Queue state; interrupt only with owner approval |
| `/api/assets` | Built-in asset index (SQLite, on by default). Do not build our own database on top (P-003) |

## 3. Workflow formats

| Format | Use |
|---|---|
| UI workflow (`.json`, nodes + links + layout) | Editing in ComfyUI |
| API format (`.api.json`, node-id → class + inputs) | Automation; what `/prompt` accepts. All 93 exported jobs have one |
| App (`.app.json`) | App Mode screen bound to a workflow's chosen inputs/outputs (officially supported from frontend 1.41.13; announced 2026-03-10) |

## 4. Recipe (PROPOSED, P-002)

```
recipes/<recipe-id>/
  workflow.api.json      exact validated graph
  manifest.json          id, version, fingerprint, targets, models, nodes, defaults
  app.json               optional App Mode screen
  README.md              what it is for, validated on (date, ComfyUI version), example output
```

`manifest.json` targets example: `{"image": {"node": "12", "input": "image"}, "audio": {"node": "31", "input": "audio"}, "prompt": {"node": "6", "input": "text"}, "seed": {"node": "3", "input": "seed"}, "filenamePrefix": {"node": "40", "input": "filename_prefix"}}`.

Rules: fingerprint must match before patching; only declared targets may change; missing target → abort; recipes containing API/partner nodes are rejected.

## 5. Automation paths

| Path | When | Status |
|---|---|---|
| comfy-mcp (official, stdio, 42 tools incl. `run_workflow`, `job_status`, `fetch_outputs`, `search_templates`) | Cursor exploring, running recipes interactively | Not installed. Needs comfy-cli. Finds the Desktop port via port-lock files; `COMFY_LOCAL_URL` overrides. Disable/ignore `partner_generate` (spends credits) |
| Studio CLI (TypeScript, P-008) | Repeatable runs: recipe → sidecar → promote → assemble | Not built |
| Direct `curl`/scripts | Roadmap step 3–4 checks | Allowed read-only; queuing needs approval |
| RepoBrain MCP (`great-repos`) | Retrieving reference code while building the CLI (only `comfyui-ltxvideo` is ComfyUI-specific) | Available; procedure in [GITHUB_REPOSITORIES.md §5](../07-research/REPOSITORIES.md#5-repobrain--how-cursor-should-use-it) |

Code to adapt for the CLI (client, fingerprint, fail-closed patch, FFmpeg/ffprobe) is mapped file-by-file in [GITHUB_REPOSITORIES.md §4.1](../07-research/REPOSITORIES.md#41-market-month--reusable-patterns).

Planned CLI verbs (PROPOSED, build only as needed): `doctor` (versions, nodes, models vs recipes), `run <recipe> --set k=v`, `fetch <prompt_id>`, `promote <file> --project …`, `assemble <edl.json>`, `probe <file>`.

## 6. App Mode plan (P7)

One App per validated recipe, exposing only: actor/product image, audio or script, seed, duration, prompt. Built in ComfyUI's App Builder and saved next to the recipe. Official examples: 17 `.app.json` templates in workflow_templates (some use paid API nodes, e.g. `templates-subject_holding_product.app.json` uses `GeminiImage2Node` — do not use those).

## 7. Risks

| Risk | Mitigation |
|---|---|
| Auto-update changes node behaviour | Off (D-011); `doctor` + smoke test after updates |
| History lost on restart | Sidecar written at fetch time; periodic history export like 2026-11-30 |
| Custom node breaks the Desktop env | Approval per node; test, pin commit |
| VRAM already ~29.8 GB at idle (cached models) | Free memory between families (ComfyUI "unload models" / `/free` endpoint — UNVERIFIED on this version) |
