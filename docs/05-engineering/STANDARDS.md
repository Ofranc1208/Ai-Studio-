# Engineering Standards

Updated: 2026-12-10. The local Next.js app is the production UI (D-018). ComfyUI remains the generation engine. These standards still apply: small, local, typed, fail-closed, tested, bound to 127.0.0.1, and no secrets in the repo.

**Summary:** Small, boring, local. One CLI, plain files, typed code, fail-closed workflow patching, tests for everything that touches inputs or metadata, nothing listening beyond localhost, nothing secret in the repo.

## 1. Scope limits

- The approved interface is the local Next.js app (D-018). Do not add a database, an auth service, a queue service, or a cloud backend (D-003).
- Prefer an official ComfyUI capability (App Mode, templates, comfy-mcp, `/api` endpoints) over writing our own.
- New dependency → note why in the PR/commit and in DECISIONS.md if it is architectural.

## 2. Language and layout (P-008)

- TypeScript, Node 24, ESM, `strict: true`. Python only inside model tooling.
- Layout: `src/` (Next.js App Router), `recipes/`, `docs/`. A CLI can be added later under `cli/`. Tests live next to the code as `*.test.ts`.
- Reuse Market Month patterns by copying and adapting a file with a header comment naming the source path and commit; never import from the Market Month repo.

## 3. ComfyUI client rules

- Base URL from env `STUDIO_COMFY_URL`, default `http://127.0.0.1:8188`. Refuse non-loopback hosts unless explicitly flagged.
- Submit API-format JSON only. Verify the recipe fingerprint before patching; patch only manifest-declared targets; abort if any target is missing (fail closed).
- Upload inputs via `/upload/image` with a studio subfolder; never write into ComfyUI folders directly.
- Poll `/history/<id>` with a timeout; classify errors (OOM, missing node, missing model, interrupted).
- Never call partner/API nodes; refuse workflows containing them (D-004).

## 4. Testing

- Unit: manifest fingerprint, patching (including fail-closed cases), sidecar schema, naming.
- Golden: one fixture per recipe (API JSON) checked into `tests/fixtures`.
- Smoke (manual, GPU): one short run per recipe after any ComfyUI or model update.
- Media checks with ffprobe: dimensions, duration, fps, audio present.

## 5. Reproducibility

- Record ComfyUI core/frontend version, model file hashes, seed, sampler, every patched input in the sidecar.
- Auto-update off (D-011); update deliberately and rerun smoke tests.
- Fixed seeds for approved takes; prefer non-ancestral samplers where quality allows.

## 6. Security and privacy

- No secrets in the repo; `.env` files git-ignored. `COMFY_API_KEY` must stay unset (no paid nodes).
- ComfyUI stays bound to 127.0.0.1; do not add `--listen`.
- Custom nodes run arbitrary Python: owner approval per node, pin to a commit, record in CURRENT_STATE.md. Never modify ComfyUI core dependencies (N-004); if a node needs conflicting packages, run that model in its own venv instead.
- Private reference images and real-person likenesses never leave the PC and never appear in docs.

## 7. Documentation

- Update CURRENT_STATE.md when a fact changes; DECISIONS.md when the owner decides. Link, don't copy.
- Evidence tags on every claim (AGENTS.md §3). Dates as YYYY-MM-DD; times in ET.
