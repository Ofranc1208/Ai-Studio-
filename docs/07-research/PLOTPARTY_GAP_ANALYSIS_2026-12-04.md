# Plot Party vs. our studio: gap analysis (2026-12-04)

Evidence tag: VERIFIED FROM PRIMARY SOURCE (plotparty.ai home, /about, /enterprise/brand-microdrama-studio, read 2026-12-04) plus the VP Land "Inside the AI Studio" interview with CEO Sophia Xing (transcript supplied by the owner). Their claimed costs and retention figures are marketing numbers, not verified.

## Who they are

Plot Party (plotparty.ai), built by Third Space AI Inc.; CEO Sophia Xing. A browser-based "AI microdrama studio" sold as subscriptions (monthly or annual plans paid in "Plot Points" credits, plus boosters) and enterprise deals. They also produce their own shows and hybrid live-action + AI work for studios.

## How they make videos (their pipeline)

1. **Agentic script to storyboard**: paste a script, novel chapter or outline; an AI "Copilot" splits it into scenes and episode cliffhangers, casts characters, and builds a 9-panel storyboard and animatic.
2. **Character lock**: 16:9 three-view turnaround sheets per character, carried into every shot and episode (faces, voices, outfits).
3. **3D set lock ("Snowglobe")**: recurring rooms are built as 3D sets, so the camera can be placed anywhere, including 180-degree reverse shots, with a consistent background.
4. **Model routing per shot**: 13 commercial models in one workspace; the shot decides the model:
   - MiniMax H3 / Hailuo 03: multi-shot video with camera cuts, action and lip-synced dialogue in one generation.
   - Seedance 2.5: reference-guided video (up to 50 image/video/audio references), 4 to 30 s takes, up to 4K.
   - Kling 4.0: first, middle and last keyframes; 3 to 30 s.
   - Veo 3.1: start/end frames or reference images.
   - SeedVR 2: 4K upscaling with face de-flicker for the final edit.
   - Images: Midjourney, Nano Banana 2, Gemini 3 Pro Image, GPT Image 2.5, Grok Imagine.
5. **Finish**: 40-language dubbing that keeps music and sound effects; IP likeness checker for cast faces.
6. **Brand work**: product photo to "SKU-locked" product in every shot; 5 to 20 episode branded series; many hook variants for A/B tests.

## What we are missing (ranked by impact on quality)

| # | Gap | Ours today | Theirs | Fix we can make locally |
|---|---|---|---|---|
| 1 | Every shot is real motion | Most B-roll was still + zoom | Every shot is generated video | Default B-roll to image-to-video (LTX-2.5 i2v now; MiniMax H3 next). In progress on the multivitamin project. |
| 2 | Shot-level action and camera direction | Motion prompts were only "slow push in" | Each shot directs action, camera move and cut | Director format should require an action plus a camera move per shot; reject camera-only motion prompts. |
| 3 | Multi-shot / keyframe control | One start image per clip | First/middle/last keyframes, multi-shot in one generation | MiniMax H3 (FL2VA: first and last frame) recipe; we hold the licence (D-029) but have no recipe yet. |
| 4 | Set lock | Sets drift (counter changed marble, terrazzo, wood) | 3D set per location | Use project `locations` plates as references for every shot in a set; add set plates to the continuity lock. |
| 5 | Prop / product lock | Text notes only; labels faked by the model | SKU photo locked in every shot | Product reference image as a second reference (multiref recipe) plus the real label overlay in the edit. |
| 6 | Final upscale | Kandinsky 2x for stills only | SeedVR 2 video upscale | Evaluate a local video upscaler (separate approval). |
| 7 | Music and sound | Voice only | Music and sound effects kept through dubbing | Add a music bed and room tone in the edit. |
| 8 | Many hooks for testing | One hook per render | 20+ hooks per afternoon | Render the first 3 s with each `hookOptions` entry as separate variants. |

## What we already match

Story structure (curiosity loops, cliffhangers), actor identity lock with a check after every render, a local voice with word checks, an approval gate, and a fully local, no per-credit cost GPU pipeline.
