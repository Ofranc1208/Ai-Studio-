# Character consistency, visual continuity and QC

## 1. Why the current method plateaus (VERIFIED from experiment records)

The current scene-still method (`rebuild\SCENE_IMAGE_PLAN.md`, `run_scene_v2.py`):
1. composite the approved master portrait at native scale;
2. Z-Image repaints everything **outside** a protected face ellipse (denoise about 0.82);
3. paste the face core back pixel for pixel.

This **guarantees** that the face core matches the master (difference = 0 by construction). It cannot guarantee a natural photograph, because:
- **Head pose and expression are frozen** to the master (frontal, one expression): the "stern pose lock". Any shot needing a turn, a smile or a profile is impossible.
- **Lighting is frozen** in the face but regenerated around it, giving tone steps at the neck and seam ring and mismatched direction.
- **The body is invented around a fixed head**, which produces stiff or wrong hands, crossed-arm artifacts and scale errors.
- The earlier "harmonize" pass that tried to blend everything re-rendered the face and failed identity (`DIAGNOSIS.md`: face-core difference 2.7 → 9.2/10.4).

**INFERRED:** pixel identity is the right *QC reference* but the wrong *generation method* for anything beyond a frontal talking-head still. LTX i2v then animates from that still and drifts identity with expressive prompts, so even a perfect still does not guarantee a consistent clip.

## 2. Options compared

| Method | Identity | Naturalness | Pose freedom | Installed and cleared today? |
|---|---|---|---|---|
| Face-pixel preservation (current) | Exact (frontal only) | Low–medium (seams, lighting, hands) | None | **Yes** |
| Text-only identity anchor (same description every prompt) | Look-alike only | High | Full | **Yes**: fine for B-roll, back views, hands-only, distant figures |
| Same-generation multi-view sheet (one image, several views of a *new* character) | Consistent within the sheet | High | Several fixed views | **Yes** for creating new characters (**HYPOTHESIS**, untested); can't condition later shots on it |
| LTX i2v from an approved still (the clip inherits the start frame) | Good for the first frames, drifts with motion/expression | High | Small moves | **Yes** (B1 proves it for talking heads) |
| **LTX "turnaround" harvest**: i2v from the master with a slow orbit or head turn, extract 3/4 and profile frames as extra approved angles | Medium–good (same model run) | High | Several angles | **Yes, no download** (**HYPOTHESIS**, worth one experiment) |
| LTX flf2v between two approved keyframes | Anchored at both ends | High | Whatever the keyframes show | **Yes** (model registered; no recipe yet) |
| Reference-conditioned image editing (give the model the master + a prompt: new pose, same person) | Good (model-dependent) | High | Full | **No.** Qwen-Image 2.1 edit is installed but **research-only**. Needs a download |
| Identity adapters (IP-Adapter FaceID, PuLID, InstantID) | Good | Medium–high | Full | **No**, and most depend on InsightFace models with non-commercial terms. Avoid |
| Pose/depth control (ControlNet) from a 3D layout render | Layout yes, identity no | High | Exact pose/camera | **No** weights |
| Location plates reused as backgrounds + inpainted people | Location exact | Medium (compositing) | — | **Yes** |
| Real product packshots composited | Product exact | High if lit well | — | **Yes** (deterministic; no model) |

### Download candidates (not downloaded; licence must be re-verified at download time)

| Candidate | Purpose | Licence as published (verify) | Note |
|---|---|---|---|
| **Qwen-Image-Edit-2511** | Reference-image edits: new pose/angle/scene of the same person, prop sheets, location re-angles | Apache-2.0 | Already named in our registry as the proposed replacement for restricted Qwen-Image 2.1. **Highest-value single download** |
| Z-Image Omni / Edit (Tongyi) | Reference conditioning in the Z-Image family (`TextEncodeZImageOmni` node already present) | Reported Apache-2.0 | Check release status and weights |
| Z-Image-Turbo Fun ControlNet Union (alibaba-pai) | Pose/depth/canny control (`ZImageFunControlnet` node present) | Reported Apache-2.0 | Makes 3D-Builder renders and pose references usable |
| LTX-2 IC-LoRAs (depth/pose/canny) | Video structure control | LTX-2 Community | Only after the basics work |
| FLUX.1 Kontext [dev] | Reference editing | **Non-commercial** | **Avoid** |
| InsightFace-based tools (InstantID, PuLID, face-embedding QC) | Identity / QC | Models **non-commercial** | **Avoid** for production |

**RECOMMENDATION:** finish the current production with installed models first:
- talking shots from approved frontal stills;
- every other shot designed so the face is not critical (back, profile at distance, hands, product, location, graphics).

Then make **one** owner-approved download experiment (Qwen-Image-Edit-2511) against a fixed test set before adopting it.

## 3. Continuity rules that cost nothing (RECOMMENDATION)

- **One set of master references per project, locked before shots:**
  - character master + approved angle set;
  - wardrobe description and an approved wardrobe image;
  - location plate(s);
  - product packshot;
  - style card (palette, lighting, lens, grain).
  - Never regenerate a master mid-production. If one changes, re-run every shot that pins it (our pins already detect this).
- **Per shot, store:** axis side, subject screen position, facing and gaze direction, camera distance/angle/lens, time of day and light direction, wardrobe id, props present, previous and next shot ids.
- **Design shots around model limits:**
  - faces large only in talking shots;
  - one primary action;
  - 3–5 s;
  - calm performance ("relaxed, minimal head movement") for identity;
  - no hand-on-face poses.
- Use **flf2v** or the previous shot's last frame as the next start frame when continuity of motion matters.

## 4. QC method

### Stills (each candidate)

1. **Automatic** (local; numpy/PIL/ffmpeg exist; OpenCV would be a pip install, so it's listed as optional):
   - dimensions and aspect;
   - exposure and clipping histogram;
   - sharpness (Laplacian variance) on the face and product regions;
   - face-crop SSIM / mean absolute difference against the master at matched scale (where a face is expected);
   - seam-ring difference for composites;
   - a text-safe-zone clutter score.
   - The installed ComfyUI node `MediaPipeFaceLandmarker` could locate faces and head pose without a download (**HYPOTHESIS**: present as a node class, untested).
2. **Generated review sheet:** full frame | master | 1:1 face crop | 1:1 hand crops | product crop, side by side at native pixels. **Never thumbnails** (that is how D3 failed).
3. **Owner checklist** (already in `scenes/schema.ts` checks; extend):
   - identity;
   - age and proportions;
   - hands (count and shape);
   - readable text or logos (should be none unless approved);
   - wardrobe matches master;
   - lighting direction matches plate;
   - background artifacts;
   - composition and safe zone;
   - continuity with neighbouring shots.
4. **Agent pre-screen** (Grok Bot or Cursor viewing the full-resolution sheet): advisory only, never approval.

### Clips (each take)

1. **Automatic** (existing `quality/validator.ts`): frames, fps, size, a single audio track, A/V duration, audio correlation r ≥ 0.96, lag and drift, clipping.
2. **Add:**
   - first/mid/last frame extraction;
   - face-crop SSIM of each against the approved start still (identity drift over time);
   - frame-difference flicker and freeze detection;
   - mouth-motion vs audio-envelope correlation for talking shots (exists in the box script `validate_clip.py`; port it);
   - max zoom/scale in the edit.
3. **Review at normal speed with sound, full screen**, then frame-step through the first, mid and last second.
4. **Owner checks:** identity first/mid/last, lip sync, expression (not exaggerated), hands, background stability, wardrobe and product stability, motion purpose.

**Honest limit (VERIFIED by experience):** automatic metrics flag problems; they cannot certify identity, anatomy or "looks real". Approval stays human.
