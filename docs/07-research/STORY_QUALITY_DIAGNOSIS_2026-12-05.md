# Why our shorts still feel unnatural: diagnosis (2026-12-05)

Evidence: VERIFIED LOCALLY (our project files, actor and voice records, prompt builder `src/lib/projects/context.ts`, renders v1–v8) and VERIFIED FROM PRIMARY SOURCE (Plot Party's most-viewed community episode, "You've Got the Wrong Guy" EP1, 82 s, sampled every ~7 s on 2026-12-05). Owner feedback 2026-12-04/05: camera movement good; storytelling, captions, voice and "humanity" not right; voice must match the face and accent.

## 1. What Plot Party's best episode actually does

| Craft | What we saw |
|---|---|
| A character, not a presenter | A worn, middle-aged accountant with messy hair, stubble and an old jacket. His personality is in the logline ("files everything under Not My Department"). |
| Story with a premise and conflict | Mistaken for a spy: a strange phone call, a walk through Trafalgar Square, a woman pressing an envelope on him. Something happens to him in every shot. |
| Behaviour tells you who he is | He eats a sandwich while stamping forms. The mug says "World's Okayest Accountant" (a joke prop, deliberately readable). |
| Shot grammar | Big emotional close-ups (confusion, dread), inserts that carry plot (the phone showing UNKNOWN NUMBER, the envelope), wide shots that change location, extras in the background, two people in one frame. |
| Text | No caption boxes on every shot. One designed title card ("YOU'VE GOT THE WRONG GUY") and a creator credit. The voice and acting carry the story. |
| Sound and voice | Characters speak in scenes (dialogue), not one narrator over pictures. |
| Look | Desaturated teal and amber grade, real locations, lens flares. |

**Where it does not work:** the man's face shifts slightly between the office and the street; the lens flares are overused and cheesy; small background text is still AI gibberish. The episode is tagged "Uploaded Video", so community showcase pieces may be made partly outside Plot Party's own generator. Their best examples are not proof of what their tool does alone.

## 2. What is wrong in ours, and why (root causes)

| # | Symptom the owner sees | Root cause (verified) | Fix |
|---|---|---|---|
| 1 | Low on humanity; frames feel posed | (a) The actor's casting note "avoid: Glamour beauty, luxury, **emotional storytelling**" was pasted into **every image prompt and every motion prompt** (`context.ts`). It told the models to flatten emotion. (b) Our shot prompts asked for a calm half-smile to camera again and again. | (a) **Fixed 2026-12-05**: casting notes no longer reach engine prompts (test updated). (b) Write behaviour, not poses: what she is doing, what went wrong, what she feels. |
| 2 | Storytelling is missing | The script was an explainer (facts in order) with no character want, obstacle or turn. Hannah was cast as a "practical explainer presenter" (her card says so), not as a character. | Story-first: premise, conflict, discovery, change, payoff. New project `vitamin-morning-story` (17 × 3 s) is built that way. Next level: give her a specific life and quirk, like their accountant. |
| 3 | Voice is garbage; no accent | Hannah's voice (local Qwen3 "designed") asked for "light German accent" but has none. It was approved by **machine checks only, "not heard by ear"**. No step compares the voice with the face, age and accent. Her Gemini voice ("Kore") is the same Google voice already used for another actor (Jenna Park). | Audition voices by ear against her face before any line is recorded; use Gemini TTS (already wired in the app; paid, owner to confirm), which takes accent and emotion directions per line. Add a "heard by owner" gate to voice approval. |
| 4 | Accent does not match the character | Records say German (actor card and both voice designs). There is no Russian actor in the library. | Owner to confirm German or Russian. If Russian, Hannah's card, identity text and voice design change together, so face and voice stay one character. |
| 5 | Captions feel unnatural | A text box on almost every cut reads as a slideshow ad. Two-line captions were also tiny (fixed 2026-12-04) and sat over faces (fixed: lower third). | Captions only where they add something: a designed title card for the hook, maybe one key fact, the end card. Otherwise let the voice and acting carry it (as Plot Party does). Optional: spoken-word subtitles timed to the voice instead of summary boxes. |
| 6 | Narration over pictures, never a scene | All audio is one voiceover; nobody speaks in a scene. | Mix: a few on-camera spoken lines (LTX lip-sync works now that start frames keep hands low), the rest as inner voice. |
| 7 | Pills too small, then too big | Prompts never gave a real size; then "2.5 cm" with no reference object made a giant tablet. | Size against something familiar ("the size of a large almond, much smaller than the mug"). |
| 7b | Random branded jars and sachets appear in object shots | The prompt builder adds the brand line "Every product shown is a real, recognisable product… in clean real packaging" to every shot, so the model invents packaging even where none belongs. | Per shot: say "no packaging, no bottles, no labels". Code (proposed): add that product line only to shots that actually show the product. |
| 7c | Cartoon faces (bug eyes, screaming yawn, pill on tongue) | Intensity words ("huge yawn", "big gulp") make the image model exaggerate. | Write "real, subtle, not exaggerated" and describe the moment just before or after the peak. |
| 8 | Things the identity lock forces | The lock always keeps her glasses, so "glasses on the nightstand" gives two pairs; wardrobe sometimes ignored. | Write shots around the lock (glasses on, crooked) and check wardrobe per frame. |

## 3. What is already good (keep)

Camera movement and real motion (MiniMax H3), film-style light and grade, H3 room sound, identity lock, render checks.

## 4. Order of work

1. Owner confirms the accent (German or Russian) and the Gemini cost; audition 3–4 voices by ear against her face; owner picks one.
2. Finish the story storyboard (stills only), review every frame against its job in the story, redo weak frames.
3. Only then: video for the first 5 seconds, then the rest.
