# Lip sync

What decides lip sync here is the **generation topology**, not muxing. In every clip measured (including the rejected one) the final MP4 audio is the original take: r ≥ 0.997 with the source, 0 ms offset, no drift.

Rules:
1. Use the official two-stage A2V recipe (default engine). Single-stage at full resolution produced weak, uncorrelated mouth motion (EXP-C1).
2. Prompt = visuals only, matching the actor. No dialogue in the prompt.
3. Voice must match the actor (voice identity is a separate check from sync).
4. Fixed seeds for comparisons; ≤ 2 controlled attempts per hypothesis.
5. Judge articulation by eye: Production Lab A/B plus mouth-crop strips. The mouth-motion/audio-envelope correlation in the CP3b evidence is an indicator only, not a sync score.

Engine boundary: `src/lib/lipsync/engine.ts`. Alternatives (e.g. InfiniteTalk) are DEFERRED; add one as a new `LipSyncEngine` with its own recipe after licence/Windows/5090 review.
