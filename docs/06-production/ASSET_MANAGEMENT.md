# Asset Management

Updated: 2026-11-30 · Rules extend (not replace) `D:\AI-Movie-Studio\AGENTS.md`, which stays authoritative for folders inside a production project. Library folder names are APPROVED in principle (P-003, D-009) but not yet created; nothing existing moves (D-008).

**Summary:** Renders land on the NVMe; keepers are copied to `D:\AI-Movie-Studio` with a JSON sidecar; reusable actors, products and voices live in a `_library` on D:. File names carry project, shot, version and take; the sidecar carries everything needed to reproduce the file.

## 1. Locations

| What | Where | Status |
|---|---|---|
| Existing projects | `D:\AI-Movie-Studio\<Project>\` (e.g. `The_Last_Guardian`) with `01_Images\{01_References,02_Masters,03_Scenes}`, `02_Scripts`, `03_Workflows`, `04_Generated_Videos`, `05_Audio`, `06_Final_Movie` | VERIFIED LOCALLY (pattern from D: AGENTS.md) |
| Company work | `D:\AI-Movie-Studio\<Company>\<Project>\` same subfolders | Per D: AGENTS.md |
| Recovered history | `D:\AI-Movie-Studio\03_Workflows\history_export_2026-11-30\` | VERIFIED LOCALLY |
| Reusable library | `D:\AI-Movie-Studio\_library\{actors,products,voices,environments,brands}\` | PROPOSED |
| Recipe definitions | `C:\Users\oscar\OneDrive\Desktop\Projects\AI-Production-Studio\recipes\<recipe-id>\` (`workflow.api.json`, `manifest.json`, optional `.app.json`) | APPROVED (P-002) |
| Scratch renders | ComfyUI output folder on NVMe, prefix `studio/<project>/` | APPROVED (P-007) |

Naming note: `03_Workflows` at the studio root holds studio-wide workflow exports; `03_Workflows` inside a project holds snapshots of the exact workflow used for that project's approved outputs. Validated, reusable recipes live in this workspace only.

## 2. Library entries (PROPOSED)

```
_library\actors\<actor-id>\       actor.json, master.png, angles\, approved_clips.txt
_library\products\<brand>-<sku>\  product.json, photos\ (real photos), cutout.png, label.png
_library\voices\<voice-id>\       voice.json, reference.wav (10–20 s), reference.txt, samples\
_library\brands\<brand>\          brand.json (colours, fonts, tone, banned words), logo files
```

`actor.json`: id, synthetic: true/false, consent (required if a real person), source job/seed, approved date, notes. Private references (e.g. real face photos) stay out of docs and repos.

## 3. Naming

`<project>_<shot>_<kind>_v<NN>_t<NN>.<ext>` — e.g. `zynava-ad01_s03_talk_v01_t04.mp4`. Lowercase, hyphens inside fields, no spaces. Versions follow D: AGENTS.md (never overwrite; increment).

## 4. Sidecar (one per promoted file: `<file>.json`)

```json
{
  "schema": "studio.sidecar.v1",
  "file": "zynava-ad01_s03_talk_v01_t04.mp4",
  "sha256": "…",
  "created": "2026-11-30T21:00:00-05:00",
  "recipe": {"id": "ugc-talk-ltx25-a2v", "fingerprint": "sha256:…"},
  "comfyui": {"core": "0.46.2", "prompt_id": "…"},
  "inputs": {"image": "…", "audio": "…", "prompt": "…", "seed": 123, "duration_s": 6},
  "models": [{"file": "ltx-2.5-22b-…safetensors", "sha256": "…"}],
  "media": {"width": 1080, "height": 1920, "fps": 24, "duration_s": 6.0},
  "licence_ok_for_business": true,
  "review": {"status": "pending", "by": null, "notes": ""}   // legacy only; see note below
}
```

Only the owner sets `review.status` to `approved`.

## 5. Backup and duplication

- Approval lives only in the asset record (`actor.json`, `voice.json`, `scene.json`, `clip.json`, `production.json`). Sidecars written by the app since 2026-12-02 omit `review`, so there is one source of truth; older sidecars may still carry a stale `review` field — ignore it.
- D: is a single USB disk: **one copy is not a backup** (UNVERIFIED whether any other backup exists — owner to confirm). Proposed: weekly copy of `_library`, finals and sidecars to a second disk.
- Model weights are re-downloadable; projects and libraries are not.
- Known duplicate: 14.32 GB Gemma encoder in `models\vae\`; handling in D-013 (quarantine on D: before deletion, e.g. `D:\AI-Movie-Studio\_quarantine\` — exact folder for Cursor to choose).
