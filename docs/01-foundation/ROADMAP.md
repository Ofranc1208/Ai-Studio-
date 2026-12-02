# Roadmap

Updated: 2026-11-30 (revised to owner sequence, D-017) · Sequence APPROVED (D-017). Acceptance criteria are PROPOSED. Decisions referenced by ID live in [DECISIONS.md](DECISIONS.md); current position lives in [CURRENT_STATE.md](../CURRENT_STATE.md).

**Summary:** Stop planning, start producing. Finish relocation and cleanup, let Cursor validate the docs, prove one existing generation reproduces, then reach the next meaningful milestone: **the first locally generated synthetic voice, then that voice delivered naturally by a realistic AI actor**, entirely on this PC. Then one full Zynava ad, then recipes and App Mode.

Rules for every step: Cursor proposes commands, the owner approves installs/downloads (and only after necessity is shown, D-009), Cursor reports real results, the owner signs off. Two failed attempts at the same step → stop and report (PRODUCTION_LESSONS stop rule). Items in DECISIONS "Not approved yet" (N-001…N-006) stay out.

| # | Step | P | Done when | Status |
|---|---|---|---|---|
| 1 | Documentation foundation | P0 | 14 docs written and red-teamed | Done (Grok Bot, 2026-11-30); awaiting Cursor review in step 3 |
| 2 | Relocation and cleanup | P0 | See checklist 2 | **In progress** |
| 3 | Cursor documentation validation | P1 | Every CURRENT_STATE fact re-checked; architecture, models and recovered workflows confirmed or corrected (REPORTED BY CURSOR) | Pending |
| 4 | Existing-generation smoke test | P1 | One Z-Image job from the export reproduces | Pending |
| 5 | Local voice | P2 | Qwen3-TTS produces natural American-English lines; one designed voice saved and reproduced across 3 lines | Pending |
| 6 | Photorealistic AI actor | P5 (first entry) | Original synthetic presenter (D-016) approved: master still + angles + linked voice in `_library` | Pending |
| 7 | First UGC talking clip | P3 | 5–8 s 9:16 clip: actor + our voice + Zynava product; speech, lip-sync and product consistency approved | Pending |
| 8 | Complete UGC ad | P4 | 15–20 s 1080×1920 Zynava ad: hook, product, CTA, captions, mixed audio; reproducible from sidecars | Pending |
| 9 | Production automation | P6–P7 | Recipes for steps 5–8 + studio CLI + one App Mode screen per recipe | Pending |
| — | Cinematic expansion (The Last Guardian), business shorts | P8 | — | DEFERRED (F-006) |
| — | Market Month integration | P9 | — | DEFERRED (F-004) |

## Checklist 2 — Relocation and cleanup

| Item | Who | Status |
|---|---|---|
| Copy 14 docs to `C:\Projects\AI-Production-Studio`, verify SHA-256 against source (D-012) | Grok Bot | Done 2026-11-30: 14/14 match; originals retained in OneDrive with `MOVED.md` |
| Remove the old OneDrive folder after review | Cursor / Oscar | Pending |
| Disable ComfyUI auto-update (D-011) | Cursor | Pending |
| Duplicate encoder checks 1–3 (hash, not hard link, no workflow references the `vae` copy), then quarantine on D: (D-013) | Cursor | Pending |
| Encoder check 4 (retained copy loads in an LTX run), then permanent delete | Cursor | Pending; the first LTX run happens in step 7 at the latest, so quarantine stays until then (or a minimal LTX load test if Oscar wants it sooner) |
| Move `PRODUCTION_LESSONS.md` into `docs\` as the single copy (D-014) | Cursor | Pending |

## Step 3–4 — First Cursor checkpoint

Read-only first; no installs or downloads.

1. Review all 14 docs; report contradictions or errors.
2. Re-check CURRENT_STATE "Hardware and software" and "Installed models".
3. Confirm ComfyUI responds on `127.0.0.1:8188` (`/system_stats`) and the nodes used by the 93 exported jobs exist in `/object_info`.
4. Recompute SHA-256 of `history_raw.json`; count `jobs\*.api.json` (expect 93).
5. With owner approval, queue **one** reproduction: the first Z-Image job in `INDEX.md`, unchanged `.api.json` and recorded seed, new prefix `repro/`. Compare dimensions and visual match.
6. Record results in CURRENT_STATE.md as REPORTED BY CURSOR.

Pass: clean checks and a matching reproduction. If it doesn't match, record why (model hash, version, sampler) before going on.

## Step 5 — Local voice

Qwen3-TTS only (P-005, N-002). Integration route (ComfyUI custom node `1038lab/ComfyUI-QwenTTS` vs separate Python venv) is chosen by Cursor without touching ComfyUI core dependencies (N-004); owner approves the install. Use VoiceDesign to create the presenter's voice, save a reference WAV, clone it with Base for every line. Chatterbox only if Qwen3-TTS fails the owner's listening test.

## Step 7 — First talking clip

1. **LTX-2.5 audio-to-video** with the step 5 WAV and the step 6 still (installed; recipe in [research/UGC_RESEARCH.md](../07-research/UGC_RESEARCH.md)).
2. Baseline: LTX-2.5 native audio (prompted speech).
3. Only if 1 fails after two attempts: ask the owner to approve downloading InfiniteTalk (N-001).
