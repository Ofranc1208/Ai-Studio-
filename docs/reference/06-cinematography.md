# 06 Cinematography for vertical Shorts

Oscar already has two longer studio guides on D: that this file condenses and does not replace: `D:\AI-Movie-Studio\CINEMATOGRAPHY.md` (direction, references, camera, continuity) and `D:\AI-Movie-Studio\VISUAL_PROMPTING.md` (how to write and review image prompts). Follow them for approval gates and reference handling. This file adds the writer-facing quick reference.

Principles: a shot is a story decision; say what the viewer now understands that they did not a moment ago, or cut it. Describe observable results (distance, angle, light direction, action), not adjectives like "cinematic" or "8K". Camera and lens names are style cues, not guaranteed optics; always review the output.

## 1. Shot sizes (choose by narrative job)

| Size | Frame | Use in a Short |
|---|---|---|
| Extreme wide / establishing | Subject tiny in the place | Context, location change, time-of-day change |
| Wide / full shot | Whole body in the space | Presenter entrance, action, "where are we" |
| Medium | Waist up | Gestures, explaining, props in hand |
| Medium close-up | Chest up | Default talking shot; dialogue |
| Close-up | Face or object | Emotion, a reaction, a label, a key fact |
| Extreme close-up / insert | One detail (eye, dose line, pill, grain) | Reveal, pattern interrupt, macro product |

Alternate sizes cut to cut (wide, close, insert, medium). Never repeat the same size twice running unless the subject changes.

## 2. Angles

| Angle | Feel | Use |
|---|---|---|
| Eye level | Honest, relatable | Presenter, default |
| Slightly low | Authority, confidence | Hero statement, verdict |
| High / overhead | Overview, layout, vulnerability | Table of food or pills, comparison flat-lay |
| Over-the-shoulder | Shared view | Presenter looking at a window, label or screen |
| POV | Viewer is there | "You at the shelf" |
| Profile / three-quarter | Graphic, thoughtful | Pensive beat; also gives cut-in variety |
| Dutch tilt | Unease | Rare; confusion beat only |

## 3. Camera movement (video clips, and FFmpeg moves on stills)

Default for generated clips: one principal camera move plus one clear subject action. Say direction, speed, start framing and end framing. Do not describe a dolly as a zoom or a tilt as a lift.

| Move | Purpose | On a still in FFmpeg |
|---|---|---|
| Locked-off | Clarity, deadpan | no move |
| Push-in (dolly in) | Emphasis, realisation | zoom 1.00 to 1.06 over the cut |
| Pull-back (dolly out) | Context reveal | zoom 1.08 to 1.00 |
| Pan | Scan a space or reveal | slide x 0.45 to 0.55 |
| Tilt | Reveal height or a stack | slide y |
| Tracking / follow | Stay with action | only in video clips |
| Orbit | Product or hero reveal | video clips only; use rarely |
| Handheld | Documentary feel, urgency | keep very subtle |
| Whip pan | Energy transition between cuts | a fast pan with blur on the cut |
| Crash zoom | Sudden emphasis | one only per video |
| Dolly zoom | Unease | skip for educational content |

Stationary subjects (food, products, windows, labels) are stills with a push, pull or pan. Use image-to-video only when real motion matters (pouring, steam, a shifting light, a gesture).

Speed words set mood: slow = intimate, thoughtful, suspense; fast = tension or impact. At 3 s per cut, a "slow push" means a small, steady move (about 6%).

## 4. Lenses and camera looks (prompt cues)

| Cue | Look | Use |
|---|---|---|
| 24 mm | Wide, spatial | Rooms, establishing |
| 35 mm | Natural environmental | Presenter in a room, UGC feel |
| 50 mm | Neutral | Medium shots |
| 85 mm | Compressed, soft background | Portraits, close-ups |
| 100 mm macro | Fine detail | Pills, grains, label text areas |
| ARRI Alexa style | Soft highlights, filmic | Premium look |
| Sony FX3/FX6 style | Clean, modern | Brand and UGC explainer |
| Smartphone vertical | Authentic UGC | Creator-style ads |

Shallow depth for isolation; deeper focus when information matters (a label, a comparison). Avoid exaggerated bokeh and plastic skin smoothing.

## 5. Lighting

- Name the source, direction, softness and time of day ("soft north window light from camera left, gentle fill, warm lamp practical behind"). Make it motivated: light comes from something in the scene.
- Three-point basics: key (main), fill (softens shadows), backlight or rim (separates subject). A commonly used narrative key-to-fill ratio is about 2:1 for natural looks; higher ratios are moodier (StudioBinder).
- Soft light flatters faces; hard light adds drama. For educational presenters, use soft, directional light with a gentle rim.
- One light logic per shot (LTX docs warn that mixed light sources confuse the result). Keep direction and weather consistent in the same place and time.
- Color: warm skin tones, a restrained palette per brand, change temperature to mark a change of beat (cool morning to warm kitchen).

## 6. Composition for 9:16

- Put the subject in the center-upper area. Keep faces, products and key action inside x 65-1015, y 270-1250 of 1080 x 1920 (see safe zones in [03](03-retention-pacing.md)).
- Leave a clean, uncluttered band for text (top third or lower middle above captions). Ask the image model for "negative space on the upper left" rather than text.
- Use foreground, midground and background layers for depth; leading lines to the focal point; thirds for editorial, center symmetry for hero and product shots.
- Headroom and looking room: space in the direction the subject faces.
- One focal point. Clutter kills the first-frame test.
- Vary distance, angle, pose and setting across the set; avoid "seven shots of the person looking down at a bottle".

## 7. Continuity (across cuts)

- Axis of action (180-degree rule) and eyeline match: if she looks left in one shot and the window is on her left, keep it. Keep screen direction.
- Match cut on action or on a word. Hard cut on a spoken beat ("glass") is stronger than a dissolve.
- Character anchor: repeat a compact identity string in every prompt (age range, skin tone, hair, wardrobe) rather than "same woman as before". For identity edits, use the approved master portrait as the reference and say what each connected image is for.
- Character, location and prop sheets: create them once (face close-up, front, back, profile; empty location views; prop views) and reuse. A location that changes every shot reads as "AI slop" (Oscar's course transcript). Use neutral lighting on reference sheets so the project's grade is not baked in.
- Do not chain generations from generated generations; re-anchor on the approved master to avoid drift.

## 8. Prompt phrasing that works (by model and recipe)

Evidence class per item (see [MODEL_EVIDENCE](MODEL_EVIDENCE.md)): **official docs**, **film principle**, **community**, **hypothesis**, **preliminary local** (one graded take here), **validated local**. Only installed models are covered.

Universal formula (film principle): shot size and angle, subject and action, setting and time, light, composition and negative space, camera look, constraint. Keep it to about eight technical cues. Put the camera move first for video prompts.

### Image: Z-Image-Turbo (no-people stills, B-roll, scenes)

Class: official docs (authors' notes) + validated local (in production use).

- Write one detailed natural-language paragraph. Tongyi (the model's authors) say it works best with long, detailed prompts and that, being a few-step distilled model without classifier-free guidance, it does not use negative prompts at all. Describe what you want to see rather than what to avoid; the studio's NEGATIVE PROMPT field has no effect on this model (it may on others).
- Default prompt length limit is 512 tokens in the demo; local pipelines can raise `max_sequence_length` to 1024 (authors' reply).
- Template: "[Shot size], [angle], [subject and exact action] in [place], [time of day], [light: source, direction, softness], [palette], [lens and depth of field], [composition: foreground/background, negative space for text], premium photorealistic vertical 9:16, natural textures, no readable text or logos."

### Image edit: Qwen-Image-Edit (presenter shots from the master portrait)

Class: community + preliminary local (reference-pack routing, 2026-12).

- Name each reference: "image 1 is the approved presenter portrait; keep her face, hair and green linen blouse unchanged; change only the pose and place..." Do not assume a file mentioned in the prompt is loaded.
- Describe the target frame fully (shot size, angle, pose, expression, light) and what must stay the same.
- Use the master portrait as the anchor; do not chain edits.

### Video: LTX (talking clips, real movement)

Class: official docs (LTX guide); the A2V two-stage talking recipe is validated local (benchmark B1, owner-reviewed lip sync).

From LTX's official prompting guide (docs.ltx.io): one flowing paragraph in the present tense, usually 4 to 8 sentences; establish the shot, set lighting, palette, texture and atmosphere; write the action as a sequence with real verbs; describe characters by age, hair, clothing and physical emotion cues instead of abstract labels; state camera movement relative to the subject and how the subject looks after the move; describe ambient sound and put spoken words in quotation marks. Keep the scene focused, lighting consistent, start simple and layer. Rewrite prompts from other video models instead of pasting them. LTX-2.5 supports multi-shot prompts and a prompt enhancer (see the guide). Pace the beats in the prompt ("she pauses").

Example (talking clip; wording is illustrative): "Medium close-up at eye level, a woman in her thirties with shoulder-length brown hair and a green linen blouse sits by a bright kitchen window, soft daylight from camera left. She raises one eyebrow, looks at the glass in her hand, then back to camera and says, 'Here is the part the label does not shout about.' Her hands stay relaxed. The camera pushes in slowly from the medium close-up and ends on a close-up of her face. Quiet kitchen ambience."

Rules of thumb for the studio: one action per clip, mouth moves only while speaking, hands stay calm, no generated speech in B-roll clips, generate a little extra length and trim in the edit.

### Video: MiniMax H3 reference-to-video (multi-shot scene from references)

Class: community (shot-director rules, tested by their author on Kling 4.0) + preliminary local (T1, 2026-12-06). Scene prompt order: one job sentence per reference (`<Picture i>`, `<Audio j>`), one look-and-place line, a delivery sentence ("natural, normal conversational speed, no long pauses"), timed shots with verb, action and quoted line, sound line. T1 showed: timed hard cuts land within 0.5 s; prompt wardrobe beats the reference's clothes; identity holds across locations; without a delivery sentence the line is slow; identity lines apply to every shot unless a shot says otherwise. About 25 min per 15 s at 20 steps. Details: [MODEL_EVIDENCE](MODEL_EVIDENCE.md).

### Still-motion (FFmpeg) and graphics

- Describe the still fully; the move (push, pull, pan) goes in the edit line, not the image prompt.
- Graphics: say what moves (a counter ticking 1 to 4, a ray stopping at glass, a bar filling), the layout and the brand palette. All text comes from the overlay, never from the image model.

### Quality words

Prefer physical descriptions to empty quality words. Useful: "realistic skin texture", "natural highlights", "controlled depth of field", "balanced dynamic range", "uncluttered hierarchy". Weak alone: "8K", "masterpiece", "award-winning", "best quality".

## 9. Example shot set for a 9:16 explainer (illustrative)

1. Hook: medium close-up, presenter raises a glass toward a bright window; text space upper third.
2. Insert: extreme close-up of a sunbeam stopping at the glass; push-in.
3. Wide: window and empty chair, pull-back; time-of-day contrast.
4. Graphic card: counter ticks from 1 to 4.
5. Overhead flat-lay: cereal, milk, fish; pan.
6. Presenter reaction: medium close-up, three-quarter angle.
7. A/B card: two bottles, same framing, verdict last.
8. Closing: wide, window light warm; brand line in the last beat.

No two adjacent cuts share a setup. Each cut is 3 s or shorter.

## 10. Common AI-video failure modes to check

Identity drift, wardrobe change, warped hands, label or text garbling, background morphing, floating props, unrequested lip movement, camera that does the opposite of the prompt, light direction flips. Fix the still first; a video model mostly re-animates what the still decided (a lesson also in DirectorSKILL, see [REPOS](REPOS.md)).
