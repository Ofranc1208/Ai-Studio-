# Production methodology

## 1. Vocabulary (RECOMMENDATION; use these words in code, UI and docs)

| Term | Definition | Our record today |
|---|---|---|
| **Project** | One production (a 30 s ad or a 5-minute film): brief, script, style, master references, ordered shots, timeline, final | *Missing* (`projectsRoot` exists, unused) |
| **Scene** | A *story* unit: continuous time and place (e.g. "kitchen, morning"). Groups shots for continuity (same location plate, lighting, wardrobe). Optional for 30 s ads | *Missing as a story unit.* Today's `scene.json` is actually a still image |
| **Shot** | One uninterrupted camera view on screen with one purpose, one duration and one technique. The unit of planning, generation, approval and regeneration | *Missing* (closest: production segment + scene image) |
| **Keyframe** | An approved still that a clip must start from (start keyframe) or land on (optional end keyframe) | `scene.json` (image + approval): reuse as the keyframe asset |
| **Clip** | The generated video for a shot (from keyframes + audio + motion prompt + recipe) | `clip.json` (`_library/ugc`) for talking clips |
| **Take** | One generation attempt of a keyframe or clip (seed + settings). A shot keeps all takes; exactly one is *selected* | Versions/history exist per record; no "selected take" |
| **Master reference** | A locked, approved asset reused across shots: character (+ angles), wardrobe, location plate, prop/product, style card | Actor master only |

**Correction to my previous plan (STORYBOARD_PIPELINE_PLAN.md, t55u):** I proposed turning `scene.json` into a shot (schema v2). Simpler and safer:
- keep `scene.json` and `clip.json` as **asset records** (keyframes and clips, with their existing approvals and pins);
- put **shots inline in one `project.json`** that references them by id.

The Director then writes one document. The UI edits one document. Nothing in the tested gate code has to migrate.

## 2. The project document (data-driven; one schema from 30 s to 5 min)

```text
project.json (D:\AI-Movie-Studio\_library\projects\<id>\)
  brand/business id, objective, audience, format {durationS, aspect, fps}, language
  style {image, video, character, palette, lighting, lens}            ← story-wide, like PlotParty
  brief {topic, lens, hook + alternates, takeaway, claims[] with sources, disclaimer, cta}
  script {lines[] {id, speaker|narration, text, voiceDirection, pauseAfterS}}
  masters {characters[], wardrobe[], locations[], props[], styleCard}  ← ids of approved assets
  scenes[] {id, locationId, timeOfDay, lightDirection, wardrobe}       ← optional story units
  shots[] {id, order, sceneId?, beat, durationS, technique,
           lineIds[], onScreenText, camera {size, angle, lens, move},
           blocking {axisSide, subjectScreenPos, facing, gaze},
           imagePrompt, motionPrompt, refs {characterIds, wardrobeId, locationId, propIds},
           startKeyframeId?, endKeyframeId?, clipId?, takes[], selectedTakeId?,
           continuity {mustKeep[], mustNotAppear[], prevShotId, nextShotId}, notes}
  timeline {music?, captionsStyle, transitions[], brandGraphics[]}   ← Editor input
  final {renderId, approval}
```

Everything brand-, actor-, duration- or model-specific is data in this file or in the library. Model choice lives in recipes, and recipes are chosen by `technique`.

## 3. Pipeline (each arrow is a review gate; expensive video comes last)

```text
topic → brief → script (TTS-timed) → storyboard (shots with prompts + techniques)
      → masters locked (character angles, wardrobe, location plates, products, style)
      → keyframes per shot (draft → select → approve)            ← cheap; iterate here
      → voice lines (Gemini/Qwen → import/approve)
      → clips per shot (draft → final → approve)                 ← expensive; only from approved inputs
      → edit (timeline, captions, music, graphics, disclaimer) → final approve → export
```

This keeps today's five gates (master → scene image → audio → clip → final) and adds two planning reviews before them: **brief/script** and **storyboard**.

## 4. Choose the technique per shot (not every shot needs an actor, 3D or two images)

| Technique | When | Inputs | Recipe (status) |
|---|---|---|---|
| `talking` | Presenter speaks to camera, face large | Approved frontal keyframe + approved audio line | `ltx-2.5-a2v-two-stage` (B1) **exists** |
| `broll-i2v` | Action, object, place; face absent, small or turned away | Approved keyframe + motion prompt | LTX i2v: **to register** |
| `keyframed` | Motion must land on a specific end state or match the next shot | Start + end keyframes | LTX flf2v: **to register** |
| `still-motion` | Explanatory or comparison image; motion adds little | Approved keyframe | ffmpeg push/pan in the Editor (no model) |
| `graphic` | Charts, facts, CTA, end card, disclaimer | Text + brand kit | Editor (ffmpeg/PIL), no model |
| `packshot` | Exact product | Real product photo | Composite in the Editor |
| `previz` (optional) | Hard multi-character blocking or camera move | 3D layout render | Planning aid only (3D Builder, standalone) |

**Default rules (RECOMMENDATION):**
- **Talking shots:** at most about 30% of runtime in a short. Each talking clip ≤ 6 s, cut into ≤ 3 s pieces where the project needs fast pacing.
- **B-roll:** design it so identity is not at stake.
- **Graphics:** carry the facts and the CTA.

## 5. Continuity checklist per shot (stored in the shot; checked on the storyboard)

| Check | Rule |
|---|---|
| Identity | Character refs pinned. A face-critical shot must start from an approved keyframe derived from the master |
| Clothing | Same wardrobe id across a scene; changes are explicit |
| Location | Same plate per scene; time of day and light direction recorded |
| Props/products | Same prop id; brand packaging from packshots, never invented labels |
| Lighting | Light direction and colour temperature per scene |
| Spatial position | Axis side, subject screen position, facing and gaze; don't cross the axis without a neutral or continuous move |
| Framing | Vary size and angle between neighbouring shots (no two identical framings in a row) |
| Dialogue | Script line ids per shot; audio timing is the authority for duration |
| Duration | Sum of shots = format duration ± 0.5 s |
| Keyframes | The end keyframe of shot N may be the start of N+1 (motion continuity) |
| Transitions | Hard cut by default; crossfade only on time or location jumps |
| Takes | All kept; one selected; selection is pinned so the edit knows exactly which file it used |
