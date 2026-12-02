# Checkpoint: first in-app production path (2026-12-02)

Owner authorization t59u. All commands ran on the Windows PC (host Oscar2) through the running app (http://127.0.0.1:3000).

| Step | Result |
|---|---|
| FFmpeg | winget `Gyan.FFmpeg` 9.1 full build (gyan.dev, GPL-3.0), `C:\Users\oscar\AppData\Local\Microsoft\WinGet\Packages\Gyan.FFmpeg_Microsoft.Winget.Source_8wekyb3d8bbwe\ffmpeg-9.1-full_build\bin`; app uses it via `.env.local`. No other FFmpeg was installed. |
| Project | `D:\AI-Movie-Studio\_library\projects\test-e2e-2026-12-02\project.json` (TEST, not for publishing), created via `POST /api/projects`. |
| Still | Shot s2, recipe `z-image-turbo-portrait` (1088×1920, seed 2202), 15 s → scene `test-e2e-2026-12-02-s2` v1, sha256 `f96e972d…`, pending owner review. |
| B-roll | Shot s2, LTX-2.5 A2V two-stage with a generated silent WAV (seed 42), 61 s → `shots/s2/take-1.mp4`, 97 frames 1088×1920@24, sha256 `06b9551d…`; flagged experimental because the still is not approved. |
| Talking | Shot s1: existing L7 attempt 2 clip and its padded WAV attached as project files (pending review). |
| Export | `renders/render_v1_preview.mp4` (preview: inputs not yet approved), sha256 `b4e7f9fd…`, rendered in ~3 s. |

Export checks (ffprobe + app validation): h264 High yuv420p 1080×1920, 24/1 fps, 217 frames = 9.042 s (EDL 217); AAC LC 48 kHz stereo 9.040 s; decode clean; −14.26 LUFS (target −14); faststart (moov first); range requests 206. Cut order by SSIM against sources: frame 100 vs L7 f100 0.980, frame 109 vs B-roll f1 0.961, frame 200 vs L7 f200 0.993 (second talking cut keeps its offset). Audio vs source WAV: lag 0 ms, envelope correlation 0.994. Captions drawn on cuts 1–2 (checked visually). Headless Edge played the file from the app media route: readyState 4, duration 9.041667, playing.

Findings: the silent-track B-roll moves smoothly but an unprompted hand enters at the right edge in the second half and the plate turns; audio track is silence (−91 dB) and is ignored by the editor. The official ComfyUI template `video_ltx2_5_i2v` uses only installed models (same transformer, VAEs, upscaler; gemma4 e2b prompt helper also installed), so a native I2V recipe needs no downloads; one GPU validation run is needed.

## Addendum: native I2V comparison (same still, seed 42, 4 s, 97 frames, 1088x1920)

| Take | Recipe / prompt | Time | Result |
|---|---|---|---|
| take-1 | A2V two-stage + silent WAV, push-in prompt | 61 s | hand enters right edge, plate rotates |
| take-2 | native `ltx-2.5-i2v` (fp 738cef18…), same prompt + "no hands, no people, the plate stays still" | 52 s | nearly identical motion; hand barely visible at the edge, plate still rotates |
| take-3 | native `ltx-2.5-i2v`, "locked-off static camera … nothing enters the frame" | 48 s | no hands, no push-in; plate/salmon still drift slightly, light brightens |

Conclusion: the recipe makes no visible difference at equal seed; the prompt does. Native I2V is the default (no silent-audio upload, shorter). Both outputs carry near-silent audio (−91 dB mean) that the editor ignores. Takes are experimental until the still is approved.
