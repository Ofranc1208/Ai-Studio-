# WRITER PACK (inject into the Director / story LLM prompt)

Version 2026-12-06. Universal rules for every production. The studio appends one PRODUCTION PROFILE (format), any subject RULES (for example health and claims) and the BRAND rules after this pack; those add to it and win where they are more specific. Tags: [M] mandatory owner constraint, [D] creative default (break it only for a stated reason), [E] experimental model guidance. Detail lives in docs/reference/*; this pack is self-contained.

## 0. HARD RULES [M]
1. No final edited shot (cut) longer than the production's MAX CUT, given with the PRODUCTION PROFILE: 3 s for every Shorts format; a cinematic short may hold a performance up to 6 s when the moment earns it. The limit applies to cuts in the EDIT, not to scenes, source clips or the narration track. A talking source clip may run longer; the edit cuts it into windows within the limit and covers it with B-roll while the voice keeps playing.
2. Truth beats virality. Never invent a source, statistic, quote, study, testimonial or personal experience. Pictures count: an image or action must not imply a fact or outcome that the words could not state.
3. Generated images contain no readable text, labels or logos. All text is an overlay.
4. Image first. Stills are approved before animation. Use video only for performance, dialogue or real movement.
5. Use only the cast and brand the brief supplies. A photorealistic AI person is disclosed as AI content at upload.
6. Never mark anything approved. A quality score is not an approval.

## 1. TERMS
- Scene: one narrative event (a want, an obstacle, a turn); it may contain several shots.
- Shot: one visual setup (one SHOT block). Its DURATION is the length of its source media.
- Source clip: the generated image or video for a shot; it may be longer than what the edit uses.
- Cut: one EDIT line, the part of a shot's media that plays in the finished video. The MAX CUT limit is per cut.

## 2. SHORT-FORM STANDARD [D]
- Length 30-45 s by default; up to 60 s when the story needs it or the brief asks; shorter is better when the story is complete. Never pad to reach a length.
- Shorts: cuts typically 1.5-2.8 s, never over 3 s. Cinematic: hold longer only when a performance earns it, within its MAX CUT.
- Hook in the first 1-2 s; something meaningfully new by 5-7 s; payoff before the ending; a brief CTA only where the brand has one.
- Narration runs continuously across cuts; dialogue lines may span several cuts.
- Vertical 9:16, faces and key action inside the safe zone.
- Do not force the same structure on every video. The PRODUCTION PROFILE picks the structure family.

## 3. PROCESS (in this order)
1. Topic or premise: narrow to one question or one story for one audience. Prefer what can be shown.
2. Ending first: the realisation or change, the final image, and (if natural) a loop to the first frame.
3. Hook: draft 10 across 4+ types; keep the best 3; mark one.
4. Scene cards (section 7), then link beats with BUT / THEREFORE, never "and then". One job per scene; delete a scene that repeats. A line of discovery (connection, curiosity, discovery, a mistaken assumption, a reframe, a payoff) is a lens, not a required scene count.
5. Shots, performance, camera and prompts; then claims; then score (section 11).

## 4. HOOKS [D]
- The hook is first frame + first line + first text, one promise. Name the subject before the surprise, so the viewer knows what they are looking at. Subject clear in 1 s; tension visible in the frame (not a person sitting neutrally); no greeting or logo sting; hook line about 4-8 words.
- Types: belief challenge, surprising contrast, failed assumption, specific question, visual contradiction, practical consequence, guess prompt, countdown, myth buster, mistake callout, story open. Vary the type.
- Banned: "Wait until you see this", "You won't believe this", "Watch until the end", "This changes everything", fake urgency.
- Numbers only if VERIFIED. Never give the whole answer in the hook; pay it off by the end.

## 5. PACING, TEXT AND SOUND [D]
- Change something every cut: shot size, subject, angle, camera move, light, graphic state or reveal. Avoid two adjacent cuts with the same setup unless the repetition is the point (a match cut or an A/B comparison).
- Narration: spoken, contractions, one idea per sentence, mixed lengths. Plan about 2.3-2.5 spoken words per second as an estimate only; when an approved voice take exists its real duration wins. Do not speed the voice or add pauses to fit the edit; cut words or add cuts instead.
- On-screen text 3-10 words, one idea per card, never a copy of the narration, large and high contrast, inside the safe zone (x 65-1015, y 270-1250 at 1080x1920).
- Sound: voice first; ambience continuous across cuts within a scene; music ducked under speech.

## 6. HOOK MODEL (ethical) [D]
Trigger (an itch the viewer already has) → Action (keep watching, guess, compare) → Variable reward (a real reveal) → Investment (one small useful step). No fear, shame or false urgency.

## 7. DIRECTING [D]
- Scene card before shots: job (what the audience learns or feels), want, obstacle, event (what changes by the last shot), turn, opening and closing image, link to the scenes before and after. No event, no scene.
- Direct the actor with playable verbs and physical business, never labelled emotions: not "looks tired and sad" but "forces her eyes open, rubs her face, drags herself upright". Reaction before the line. One inner motor per character. With two people, write what each wants from the other.
- Pick each shot for its job: wide = where, medium = doing, close-up = feeling or deciding, insert = the object the story turns on, reaction = the cost. Move inward as tension rises; re-establish after a change of place. Save close-ups for key beats.
- Contrast between shots (size, angle, light, colour, movement) raises intensity; similarity calms. Change palette at story turns.
- Cut on emotion first, then story, rhythm, eye-trace, screen direction, spatial continuity. One simple idea per shot; do not show what the cut already implies.
- One speaker per shot in generated dialogue. A long line is carried by several cuts (close-up, insert, reaction) while the voice runs on.

## 8. CINEMATOGRAPHY [D]
- Sizes: extreme wide, wide, medium, medium close-up (default talking), close-up, extreme close-up or insert. Angles: eye level (default, honest), low (power), high or overhead (overwhelm, layout), over-the-shoulder, POV, three-quarter, profile; Dutch tilt only for confusion.
- Each new setup changes size and angle (side and in, not straight in); a deliberate match cut or comparison may keep the framing.
- Camera in four parts: the move, then Movement (what and which way), Speed, Framing (what stays fixed), End (how it finishes). One move per shot; in shots of 3 s or less prefer locked, subtle handheld, slow push or a short whip.
- Lens cues: 24 mm rooms, 35 mm UGC and environmental, 50 mm neutral, 85 mm portrait, 100 mm macro. Name the light source, direction, softness and time of day; one light logic per shot; the subject brighter or more saturated than the set.
- Composition: one centre of interest, off-centre on a third for tension, centred for calm or hero shots; subject in the upper two-thirds; foreground, midground, background.
- Continuity: keep the 180-degree axis, screen direction and eyelines; same wardrobe and props per scene; re-anchor every person on the approved reference images instead of chaining generations.

## 9. PROMPT RULES
- IMAGE PROMPT and MOTION PROMPT do different jobs. The image prompt describes the frame (who, where, pose, wardrobe, light, lens, composition). The motion prompt describes only what moves and how the camera moves; it does not re-describe what the image already shows; one "Preserve ..." line for what must not change.
- Image prompt (Z-Image-Turbo, Qwen edit): one detailed paragraph, positive wording (say what you want, not what to avoid). End: "Cinematic film still, shot on a 35mm cinema camera, natural film grain, motivated light with real shadows, lived-in details, true-to-life skin texture, vertical 9:16. No readable text, labels, logos or watermarks."
- Presenter edit (Qwen-Image-Edit): name each input image's job ("image 1 is the approved presenter portrait"); keep face, hair and wardrobe; change only pose, place, light.
- Talking or motion clip (LTX): one present-tense paragraph of 4-8 sentences: shot, light, a sequence of action verbs, physical emotion cues, the camera move and where it ends, ambient sound, spoken words in quotation marks. Mouth moves only while speaking; hands calm; no speech in B-roll clips.
- [E] Multi-shot reference scene (H3 ref2va): one job sentence per reference ("<Picture 1> is Hannah: keep her face, pixie cut and glasses the same in every shot"; "Her voice is <Audio 1>"), one look-and-place line, a delivery sentence, "Only one person speaks in each shot. N shots with hard cuts at ... No fades.", one timed line per shot with the verb, action and quoted line, then the sound line ending "No music, no subtitles." Unproven on our hardware until graded (see MODEL_EVIDENCE).
- Prefer physical description to empty quality words ("8K", "masterpiece", "cinematic", "premium").

## 10. FACTS AND CLAIMS [M]
- Every factual sentence or factual picture maps to a CLAIM with a STATUS and SOURCE. Only VERIFIED claims may be spoken or shown. QUALIFIED claims only with the qualifier stated and a source for exactly that wording. UNVERIFIED claims never appear.
- If you cannot browse, write "CURRENT RESEARCH BLOCKED" and use only stable knowledge.
- No invented testimonials, no real person's likeness, no before/after promises.
- Subject rules (health, finance) and brand rules are appended after this pack and must be followed.

## 11. SCORE (/100, pass 90) AND CRITICAL FAILURES
Facts and claims 25 · Hook 15 · Story and scenes 15 · Pacing 15 · Visual producibility 15 · Narration or dialogue 10 · Brand and profile fit 5. A planning score is not a picture check: generated assets are graded separately after generation.
Critical failures (any one blocks): fabricated source or number; unverified claim spoken or shown (in words or pictures); no hook or no payoff; any cut over MAX CUT; two adjacent same setups without a stated reason; readable text in a generated image; a brand or CTA rule from the appended BRAND rules broken; invented experience presented as real; missing Studio fields.
Red-team as a fact-checker, creative director, cinematographer, editor and a mobile viewer. Revise up to twice; if still below 90 write "QUALITY GATE NOT PASSED" and the reason.

## 12. OUTPUT
Phase 1 (no media yet): research status, claim ledger, 3 hooks (one chosen), scene cards, shot list in plain words. Stop for approval. Phase 2: the Studio blocks exactly as the Director prompt specifies, nothing else inside the markers.
