# 08. Realistic short look (film, not stock photo)

Updated: 2026-12-04 · Evidence: VERIFIED FROM PRIMARY SOURCE (plotparty.ai blog "60-second microdrama prompts", /prompts/microdrama-prompts, /minimax/h3; frames of a public Plot Party community episode viewed 2026-12-04) plus the studio's own v1–v3 multivitamin renders. Gap analysis: [PLOTPARTY_GAP_ANALYSIS](../07-research/PLOTPARTY_GAP_ANALYSIS_2026-12-04.md).

Why this exists: our v1–v3 shorts looked like stock photos because every image prompt ended "premium photorealistic... uncluttered hierarchy, intentional negative space for later text", every shot had the same soft window light, and most shots were stills. Good AI microdramas look like footage: motivated, contrasty light; lived-in places; real texture; every shot moves; a grade and grain on top.

## Rules for image prompts (start frames)

1. **Describe a frame from a film, not an ad.** Open with the camera: "9:16 vertical [shot size], [angle], 35mm/50mm/85mm lens, shallow depth of field".
2. **Motivated light with contrast.** Name the source in the scene and let shadows fall: "low morning sun through blinds, hard slats of light across her face, rest of the kitchen in shadow", "cool phone glow on her face", "warm tungsten lamp behind, cool window fill". Vary it across beats (cool/neutral for the problem, warmer for the payoff). Never default to "soft even window light".
3. **Lived-in places.** Add 2–3 real details: crumbs, a folded tea towel, mail on the counter, fingerprints on glass, a half-open cupboard. Clean ≠ real.
4. **Real people.** "Visible skin texture, slight under-eye shadows, flyaway hairs, natural unposed expression". People are caught mid-action, not posing for the lens.
5. **Text space without saying so.** Keep the subject in the upper two-thirds and let the background fall out of focus where the overlay goes; do not ask for "negative space for later text" (it empties the frame).
6. **End every image prompt with:** "Cinematic film still, shot on a 35mm cinema camera, natural film grain, motivated light with real shadows, lived-in details, true-to-life skin texture, vertical 9:16. No readable text, labels, logos or watermarks in the image."

## Rules for motion prompts (every shot moves)

1. **One real action plus one named camera move** per shot: "She stops mid-sip and lowers the mug. Slow push in." Camera-only prompts ("slow push in") give near-frozen clips.
2. Camera moves by name: Static, Push In, Pull Out, Pan, Tilt, Truck, Arc, Tracking, Handheld (subtle). Prefer subtle handheld or slow push for realism.
3. Name the sound of the shot (H3 renders it): "kettle hiss, spoon on ceramic, quiet room tone". Our narration is laid on top in the edit.
4. 2–5 s per shot; a cut every 2–3 s in the hook, never a still in the finished cut.

## Engine choice (local)

| Shot | Engine |
|---|---|
| Presenter speaking to camera (our voice) | LTX-2.5 A2V two-stage (`ltx-2.5-a2v-two-stage`) |
| B-roll with people, hands, product, food | MiniMax H3 image-to-video (`minimax-h3-i2v`), with its own ambient sound |
| Quick drafts / fallback | LTX-2.5 I2V (`ltx-2.5-i2v`) |

## Edit finish

- Grade: slight desaturation, gentle S-curve contrast, warm highlights / cooler shadows, light vignette.
- Grain: fine temporal grain over the whole cut (hides AI smoothness and unifies shots from different engines).
- Sound: narration on top, H3 ambience under B-roll (about -18 dB), no silence anywhere.
