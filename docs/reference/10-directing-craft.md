# 10 Directing craft: decide the scene before writing the prompt

Updated: 2026-12-06 · Audience: the Director/story LLM, Claude Code, Oscar.

Prompt rules tell a model *how* to draw a shot. This file is about *which* shot, *why*, and *what the person in it is doing*. Read it when planning scenes, shot lists and performances. Principles are restated in our own words from the books and free sources listed in [sources.md](sources.md) §H; nothing is quoted at length. The owner's hard rules in [WRITER_PACK](WRITER_PACK.md) §0 still win (no cut over the production's MAX CUT, no text in images, claims).

**Status:** PROPOSED craft guidance. The book principles are standard, widely taught film practice. The scene-prompt rules in §7 were tested by their authors on Kling 4.0 (shot-director) or are untested drafts (LTX prompt cookbook); they are UNVERIFIED on our local H3 and LTX recipes until a graded take confirms them.

## 1. Every scene has a job (Katz, Proferes, Weston)

Write a **scene card** before any shot:

| Field | Question | Vitamin-story example (Act 1) |
|---|---|---|
| Job | What does the audience learn or feel by the end that they did not before? | Doing the routine "right" is not working. |
| Want | What does the character want in this scene? | To get out the door on time. |
| Obstacle | What is in the way? | She is exhausted. |
| Event | What changes, in her or between people, by the last shot? | Resignation: she admits it to us. |
| Turn | The one moment where it changes. | She stops, looks at the lens. |
| Last image | What picture carries the meaning out of the scene? | Her tired face, the pill and coffee behind her. |

A scene with no event is a montage of actions. Cut it or give it a turn.

## 2. Directing the AI actor (Weston)

Weston's core idea: direct with things an actor can *do*, not with results to display. Telling a model "she looks tired and sad" gets a posed, generic face. Translate every emotion into playable behaviour:

- **A verb per shot** (what she is trying to do to herself or someone): *to push through*, *to hide it*, *to convince*, *to laugh it off*. Write the visible version: "she forces her eyes open and drags herself upright".
- **Physical life:** give the hands a task with a prop (pours, wipes, fumbles keys, pockets the pill). Business makes faces read as real.
- **Facts, not adjectives:** the given circumstances she would know (six months of this, late for work, slept badly). Put the fact in the action: "she checks the time and swears under her breath".
- **Reaction before the line.** Show her receive something (a thought, a sound, a look) before she speaks; that is where performance lives.
- **No labelled emotions** ("emotional", "sad expression", "happy smile"). Describe the cue: jaw tight, eyes down, a small breath out through the nose, a half-smile that fades.
- **One inner motor per character** that holds across the film (Hannah: she wants to be competent and is quietly embarrassed that she is not). Every shot's verb should serve it.
- **Relationship over performance:** with two people, write what each wants from the other in the shot, not how each should look.

## 3. Choosing shots (Mascelli, Katz)

- **Size by job:** wide = where we are and who is there; medium = what she is doing; close-up = what she feels or decides; insert = the object the story turns on (the pill, the label, the clock); reaction = what it costs her.
- **Progress inward as tension rises;** re-establish with a wider shot after a big move or a change of place.
- **Every cut changes both size and angle.** A small change reads as a jump cut. Move the camera to the side *and* in, not straight in.
- **Save close-ups for the beats that matter** (the realisation, the line that lands). Used everywhere, they stop meaning anything.
- **Angle means something:** high angle shrinks her (defeat, overwhelm), low angle gives her power (the payoff), eye level is neutral and honest (talking to us). POV only when we must see what she sees.
- **One centre of interest per frame,** off-centre on a third line for tension; centred and symmetrical for calm, hero and product shots.
- **Keep the axis:** screen direction and eyelines stay consistent across cuts unless the break is the point.
- **Hold a shot only as long as its point.** In Shorts (3 s MAX CUT) a long line is carried by two or three cuts (close-up, insert, medium) while the voice runs on; the line is not shortened to fit one cut.

## 4. Visual structure (Block)

- **Contrast raises intensity, affinity lowers it.** Differences between shots (size, angle, direction of movement, light/dark, warm/cool, fast/still) make a sequence feel intense; similarity calms it.
- Plan an **intensity curve** that follows the story: low affinity-heavy at setup, rising contrast toward the turn, the strongest contrast at the climax, affinity again at the resolution.
- Give each act **one colour and tone rule** and change it only at story turns (our vitamin story: cool blue problem, flat grey crash, dark contrasty discovery, warm gold change). A palette change that is not at a turn is noise.
- Movement is a component too: still frames calm, moving camera and moving subjects energise. Do not move the camera in every shot by default.

## 5. Cutting (Murch, Mamet, Kuleshov)

- **Judge a cut by emotion first,** then story, rhythm, eye-trace, screen direction, then spatial continuity, in that order of weight. A cut that is emotionally right survives a small continuity error; the reverse is not true.
- **Cut when the thought or action completes,** or on movement. Not in the middle of a held breath.
- **Eye-trace:** in fast cutting, put the next shot's focus where the eye already is (her eyes, the pill) so the viewer does not hunt.
- **Uninflected shots:** each shot carries one simple idea (a hand, a pill, a clock, a face); meaning comes from the cut between them. Two plain shots in a row beat one busy shot that explains everything.
- **Leave the gap:** do not show what the cut already implies. If shot A is the empty coffee cup and shot B is her slumped at 3 p.m., do not add a shot of her getting tired.

## 6. Story beats for a 30–60 s short (Save the Cat, scaled)

Opening image (the problem, in one picture) → catalyst (the thing that starts the change) → doubt or resistance → the turn into the new idea → "fun and games" (the promise of the premise: the discovery shown) → midpoint (a false win or a sting that raises stakes) → low point → finale (the change acted out) → **final image that mirrors the opening image** to show the change. Each beat is one to three cuts. Every scene still needs conflict and an emotional change (§1).

## 7. Scene prompts for multi-shot reference video (H3 ref2va, Seedance-style)

From shot-director (MIT, Josh Pocock; rules from real Kling 4.0 takes), fxi-camera-moves (CC BY 4.0, "Camera movement recipes by FXI Studio (fxi.studio), CC BY 4.0") and the LTX prompt cookbook (MIT, untested drafts). Order of the prompt:

1. **One job sentence per reference**, in input order, naming the identifiers to keep: "`<Picture 1>` is Hannah: keep her face, very short dark-brown pixie cut and black rectangular glasses exactly the same in every shot." Audio reference: "Her voice is `<Audio 1>`."
2. **One line of look and place**, then the **delivery sentence**: natural, normal conversational speed, real emotion, no long pauses before lines.
3. **The cut line:** "Only one person speaks in each shot. N shots with hard cuts at 2.5s, 5s, … No fades."
4. **One line per shot:** "`2.5-5s, shot 2:` framing, the verb and physical action, delivery: \"line\"" (silent shots end "No dialogue.").
5. **Sound line** in the order the causes appear, ending "No music, no subtitles." unless a score is wanted.

Rules:
- **Size each generated shot to its line:** about 2.5 spoken words per second plus 1 s (an estimate; the approved voice take's real length wins). The generated shot may be longer than MAX CUT; the edit splits it. To get the cuts inside the generation itself, give the line's parts to consecutive shots of one speaker. Long silent shots only for spectacle.
- **One speaker per shot;** each line at the start of its shot; write lines as people say them (contractions, fillers).
- **References:** one image per character, prop or product; plain background, calm expression, **wearing exactly the scene's wardrobe** (a reference in the wrong clothes pulls those clothes into the scene). Same light for all references.
- **Camera, four parts** (FXI): "*move*. Movement: what the camera does and which way. Speed: how fast. Framing: what stays fixed or centred. End: how the shot finishes." One move per shot; a move needs room (whip pan and crash zoom 2–4 s; dolly, arc 5–8 s), so in 3 s shots prefer static, handheld, slow push or a short whip.
- **Image-to-video prompts** describe the motion only; do not re-describe what the start image already shows; one "Preserve …" line for what must not change (LTX cookbook).
- **Never show readable text** (phone screens, labels, signs); a character reads it aloud instead.
- **Grade every take on four marks** before showing it: SHOTS (cuts land within 1 s), LINES (every line heard, in its shot), SYNC (the right mouth moves on the words), SAME (faces, wardrobe and props hold). Change one thing per retry.

## 8. Checklist for the Director before it writes a single prompt

1. Scene card filled (§1); the scene has an event and a turn.
2. Each shot has a job, a size and angle chosen for that job (§3), and a playable verb with physical business (§2).
3. Neighbouring shots differ in size and angle; the axis holds.
4. The intensity curve and colour rule match the story turn (§4).
5. Each cut is justified by emotion or story first (§5); nothing shown that the cut implies.
6. Lines fit their shots (§7); no EDIT cut over MAX CUT; dialogue may run across cuts.
7. References exist for every recurring person (in this scene's wardrobe) and prop.
