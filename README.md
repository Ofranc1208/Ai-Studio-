# AI Production Studio

A local-first studio that turns a creative brief into finished UGC ads and cinematic shorts on one RTX 5090, with ComfyUI as the engine and a local Next.js app as the primary UI (D-018).

**Status:** Checkpoint 2 in progress. Run `npm run dev` and open `http://127.0.0.1:3000`. Current checkpoint: [docs/CURRENT_STATE.md](docs/CURRENT_STATE.md). Handbook: [docs/INDEX.md](docs/INDEX.md).

## Where things live

| What | Where |
|---|---|
| This workspace | `C:\Projects\AI-Production-Studio` |
| Permanent library | `D:\AI-Movie-Studio` |
| Actors, voices, products, brands, projects, approved assets | `D:\AI-Movie-Studio\_library\` |
| History exports and snapshots | `D:\AI-Movie-Studio\03_Workflows\`, `D:\AI-Movie-Studio\_snapshots\` |
| ComfyUI Desktop, model weights, temp renders | `C:\Users\oscar\AppData\Local\Comfy-Desktop\` |

One configurable root per drive. See [docs/05-engineering/PATHS.md](docs/05-engineering/PATHS.md).

The OneDrive folder `C:\Users\oscar\OneDrive\Desktop\AI Production Studio` is a stale copy (deferred removal). Do not edit it.

## Run locally

```bash
npm install
npm run dev      # http://127.0.0.1:3000
npm test
npm run typecheck
npm run lint
npm run preserve-history
```

OpenAI stays disabled unless `STUDIO_OPENAI_ENABLED=true` and a server-side key is set. Do not use paid voice APIs.

## Layout

```
src/           Next.js App Router application (127.0.0.1 only)
recipes/       validated ComfyUI API workflows + manifests
runtimes/      isolated non-ComfyUI runtimes (Qwen3-TTS)
docs/          engineering handbook (start at INDEX.md)
```
