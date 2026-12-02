# Paths and storage

Keep this simple: **one configurable root per drive**.

| Root env var | Default | Holds |
|---|---|---|
| `STUDIO_APP_ROOT` | `C:\Projects\AI-Production-Studio` | Source, docs, recipes, `node_modules`, isolated TTS runtime |
| `STUDIO_LIBRARY_ROOT` | `D:\AI-Movie-Studio` | Everything permanent |
| `STUDIO_COMFY_DESKTOP_ROOT` | `C:\Users\oscar\AppData\Local\Comfy-Desktop` | Desktop install, shared models, temp `input/` and `output/` |

Derived D: paths (not extra roots): `_library\actors|voices|products|brands|projects|approved|ugc|scenes|productions`, `03_Workflows\history_live`, `_snapshots`.

Derived C: paths: `ComfyUI-Shared\models|input|output`, `runtimes\qwen3-tts`. Temporary ComfyUI renders stay on C: until a promote copy is written to D:. Never overwrite D: files.

A legacy `STUDIO_LIBRARY_ROOT` value pointing at `...\ _library` is normalized to the parent folder so Checkpoint 1 actor files stay at `D:\AI-Movie-Studio\_library\actors\`.

Source: `src/lib/storage/roots.ts`, `src/lib/storage/paths.ts` (path-safety and atomic JSON). Health page shows the live table.

There is no second app tree on D:. The OneDrive `AI Production Studio` folder is a stale docs copy (deferred removal).
