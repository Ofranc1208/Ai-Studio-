# Vision

Updated: 2026-11-30 · Owner-stated goals (APPROVED as direction); success criteria are PROPOSED until the owner signs them off.

**Summary:** One private, local studio that lets the owner act as creative director while agents and the RTX 5090 do the production. First target: realistic UGC ads. Second: cinematic shorts. Comparable in selected capabilities to Arcads, Creatify and Higgsfield, without their per-generation fees.

## Why

- Produce marketing video for Zynava, Biznuvita and Smart Repayouts without recurring generation or voice subscriptions.
- Keep brand assets, actors and voices private and reusable.
- Turn one-off experiments (The Last Guardian pilot, 93 recovered jobs) into repeatable recipes.

## What it must do, in priority order

1. **UGC ads:** reusable synthetic actor, product in hand, natural local voice, convincing lip-sync and gestures, accurate packaging, finished 9:16 ad.
2. **Product imagery:** product shots and short product motion clips.
3. **Cinematic:** consistent characters across scenes, controlled camera motion, layered sound (The Last Guardian).
4. **Business content:** educational and explainer shorts, YouTube Shorts.
5. **Automation:** the same recipes runnable by hand in ComfyUI or by an authorised agent.

## What it is not

- Not a public SaaS, not multi-user. A **local** Next.js app is the primary UI (D-018); it is not a hosted platform (D-003).
- Not a replacement for ComfyUI or a new node editor.
- Not a source of fake customer testimonials: ads use presenters/spokespeople (see [PRODUCTION_PIPELINES.md](../06-production/PIPELINES.md) §4).

## Success criteria (PROPOSED)

| Milestone | Measure |
|---|---|
| First talking clip (P3) | 5–8 s, 9:16, local voice, owner rates lip-sync and face "publishable" on a phone with sound on and off |
| First full ad (P4) | 15–20 s, 1080×1920, actor + product + voice + captions + B-roll, owner-approved, every take reproducible from its metadata |
| Library (P5) | ≥2 actors, ≥1 product per brand, ≥2 voices, each reused across ≥3 clips without visible identity drift |
| Throughput (P6) | One ad from approved script to draft export with ≤15 minutes of owner hands-on time |
| Cost | No per-generation or voice-API charges |
