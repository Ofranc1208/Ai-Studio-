# Paths and storage

Keep this simple: **one configurable root per drive**.

| Root env var | Default | Holds |
|---|---|---|
| `STUDIO_APP_ROOT` | `C:\Users\oscar\OneDrive\Desktop\Projects\AI-Production-Studio` | A folder junction to `%LOCALAPPDATA%\AI-Production-Studio\`, where the real source, `.git`, `node_modules`, `.next` and TTS runtime live. `C:\Projects\AI-Production-Studio` is a second junction to the same folder. |
| `STUDIO_LIBRARY_ROOT` | `D:\AI-Movie-Studio` | Everything permanent |
| `STUDIO_COMFY_DESKTOP_ROOT` | `C:\Users\oscar\AppData\Local\Comfy-Desktop` | Desktop install, shared models, temp `input/` and `output/` |

Derived D: paths (not extra roots): `_library\actors|voices|products|brands|projects|approved|ugc|scenes|productions`, `03_Workflows\history_live`, `_snapshots`.

Derived C: paths: `ComfyUI-Shared\models|input|output`, `runtimes\qwen3-tts`. Temporary ComfyUI renders stay on C: until a promote copy is written to D:. Never overwrite D: files.

A legacy `STUDIO_LIBRARY_ROOT` value pointing at `...\ _library` is normalized to the parent folder so Checkpoint 1 actor files stay at `D:\AI-Movie-Studio\_library\actors\`.

Source: `src/lib/storage/roots.ts`, `src/lib/storage/paths.ts` (path-safety and atomic JSON). Health page shows the live table.

There is no second app tree on D:.

On 2026-12-02 the owner asked to keep the project on the OneDrive Desktop `Projects` folder (t74u) so it is easy to open in Cursor. D-012 originally kept the repo off OneDrive to avoid syncing `node_modules`. Both are honoured: the real tree is `%LOCALAPPDATA%\AI-Production-Studio\`, and `Desktop\Projects\AI-Production-Studio` (and `C:\Projects\AI-Production-Studio`) are folder junctions to it. Next.js 16 Turbopack cannot resolve packages if only `node_modules` is junctioned out of the project, so the whole tree stays off OneDrive. Do not replace the junctions with a real copy inside OneDrive.
