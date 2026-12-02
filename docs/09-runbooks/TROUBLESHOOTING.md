# Troubleshooting

| Symptom | What to check |
|---|---|
| App cannot see Avery Quinn | `STUDIO_LIBRARY_ROOT` should be `D:\AI-Movie-Studio` (a legacy `...\_library` value is normalized). Live path: `D:\AI-Movie-Studio\_library\actors`. |
| Recipe fingerprint mismatch | Recompute with Node `computeWorkflowFingerprint`, not Python `json.dumps`. |
| Health says ComfyUI unreachable | Confirm Desktop is running and `STUDIO_COMFY_URL` is `http://127.0.0.1:8188`. Do not expose it. |
| History not growing | Confirm `npm run dev` or `preserve-history:watch` is running, and that `/history` has entries. |
| Next.js rewrote AGENTS.md | `agentRules: false` is set in `next.config.ts`. Restore from the archive if needed. |
| Want to use Gemini or ElevenLabs | Stop. Those are not authorized. See [../07-research/DEFERRED.md](../07-research/DEFERRED.md). |
| Talking clip mouth does not follow audio | Check `clip.json` → `engineId` is `ltx-2.5-a2v-two-stage`; superseded single-stage recipes refuse to run. Confirm the prompt has no dialogue and matches the actor. |
| Technical validation failed | Read `technical_report.json` in the clip folder: frames, tracks, NCC, offset, drift. Re-run from the Lab. Validator uses ComfyUI's `standalone-env\python.exe` (override `STUDIO_VALIDATOR_PYTHON`). |
| "ComfyUI renamed upload" | A same-named input already existed. Uploads are per-job unique; retry creates a new name. |
| Take rejected as too long/short | 1–10 s per clip. Split scripts. |
| Page 500 after a code drop, API fine | Turbopack dev cache: touch the changed module (or restart `npm run dev`). |
| Voice sounds wrong for the actor | Create a new voice profile with a matching speaker; never change an approved one in place. |
