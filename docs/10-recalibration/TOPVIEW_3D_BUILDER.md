# topview-3d-builder: source inspection

Inspected copies:
- Box clone `/workspace/recalibration/scratch/topview-3d-builder` (HEAD `631c08c`, 2026-10-17, version **0.1.8**).
- RepoBrain snapshot `…\Great Repos\RepoBrain\repositories\topview-3d-builder\snapshots\fc9fb8c63c385a16\source\topview-3d-builder-main`, imported 2026-12-02 11:00 AM ET. `README.md` and `local_render.py` are SHA-256 identical to the clone. **VERIFIED**

(The Desktop folder `Great Repos\topview-3d-builder-main` that existed at 10:59 AM was no longer there at 11:25 AM; the RepoBrain import appears to have moved it into the vault. I did not touch it.)

Nothing was installed or run; I read the source only.

## What it is (VERIFIED from source)

- **Python CLI** `topview-3d-cli`: `agent/topview_3d_cli/`, about 5,400 lines; one dependency, `jsonschema`; Python ≥ 3.11.
  - Commands: create and edit a scene document (JSON), add characters, poses, primitive props and cameras with keyframes ("fcurves");
  - `evaluate`: numerical checks of camera framing, objects in the frustum, ground penetration, collisions;
  - `inspect nodes/views`: mesh bounds, grounding, pair distances;
  - `render`: PNG frames + `contact-sheet.png` + `render.json` with document SHA-256, camera and versions;
  - `generation record`: offline bookkeeping that links an image/video made elsewhere to the render frames it came from, with a "stale" flag when the scene changed.
- **Renderer:** Node ≥ 20.6 + **pinned Playwright 1.63 + Chromium** running a three.js scene headlessly (`renderer.py` → `director-cli/cli.mjs render-frames`). `topview-3d-cli browser ensure` downloads Playwright and Chromium into the user cache; `render` itself never downloads, and Chromium blocks all non-local requests.
- **Studio:** a full Next.js 15 / React 18 / three.js editor (`editor/apps/studio`, served on port 3002). About 80,000 lines of TS/TSX in `editor/`; pnpm workspace.
- **Assets:** 4 rigged characters (child, youth, woman, man; `.glb`), 121 library poses, primitive props (boxes, cylinders), unlimited cameras. Assets are **CC BY 4.0** (attribution: "Scene3D built-in assets © Topview, CC BY 4.0"); code is **Apache-2.0**; fonts OFL-1.1.
- **Agent integration:** skill files for Claude Code, Codex and Cursor (`skills/topview-3d-cli/`, about 1,700 lines of instructions: layout, pose, camera, checks, video prompt). `.mcp.json` points to a **remote, OAuth-protected Topview MCP** (`https://mcp-3d.topview.ai`). The skill's `generate.md` says the generation stage "is the only one that can reach an outside generation service": realistic video in the README comes from **Topview's cloud**, not from the repo.

## Render outputs vs what our ComfyUI can consume

| Need | 3D Builder provides | Our installed ComfyUI can use it? |
|---|---|---|
| Camera angle, framing, lens, subject placement | RGB render of grey mannequins and primitive props from a chosen camera, plus numerical framing checks | **Theoretical only:** as an img2img init for Z-Image (denoise about 0.6–0.8) or an LTX i2v first frame. A mannequin init tends to leak mannequin look at low denoise and lose layout at high denoise. **HYPOTHESIS**, untested |
| Depth / pose / normal maps for ControlNet | **Not produced** (RGB frames only; no depth, OpenPose or segmentation pass in the render payload: `frames, width, height, cameraNodeId, publicAssetBase`) | **No:** and we have no ControlNet / Z-Image Fun ControlNet weights anyway |
| Spatial continuity across shots | One scene file, many cameras: positions stay fixed between shots | **Yes as a planning reference** (human/agent reads the renders, writes prompts and checks screen direction) |
| Camera moves | fcurve keyframes, exportable as a preview video from Studio | As a motion reference for a human. LTX has no camera-trajectory input in our recipes |

## Effort, dependencies, maintenance (INFERRED)

- **Standalone use** (Oscar or an agent runs it beside the app): low setup effort. Python 3.11 + Node 20.6 + a pip/uv install + `browser ensure` (Playwright and Chromium download). That violates this checkpoint's no-install rule, so it is **not done**. Maintenance: none for us.
- **Optional component** (the app calls the CLI to render a layout frame per shot and stores `render.json` next to the shot): moderate. It adds a Python + Node + Chromium runtime dependency, about 1–2 days of work, plus upgrades whenever Topview changes the CLI (0.1.x, young project: a 0.1.8 release and a "local CLI migration plan" doc suggest churn).
- **Deep integration** (embedding Studio, writing scene documents from the Director): high (an 80k-line editor we don't own). **Avoid.**

## Recommendation

**Study, then optionally use standalone for hard shots. Do not integrate.** (RECOMMENDATION)

- **Why:** our failures so far are identity drift, compositing, hands and over-animation, not camera planning. The 3D Builder solves blocking and camera geometry, and its realism step is a cloud service. Without depth/pose ControlNet weights, its renders cannot steer our generators beyond an untested img2img init.
- **Worth copying now (ideas, Apache-2.0):**
  - the "scene is a file, renders are evidence with document SHA-256, generations record which render they came from and go stale when the scene changes" pattern. This is the same idea as our hash pins.
  - the numerical framing checks;
  - the video-prompt structure in `skills/topview-3d-cli/references/video-prompt.md`.
- **Revisit when:**
  - a licensed control model (e.g. Z-Image Fun ControlNet Union, or LTX IC-LoRA depth/pose; licences to be checked) is approved and installed; and
  - we produce multi-character scenes where blocking matters (microdramas).
