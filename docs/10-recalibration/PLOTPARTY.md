# PlotParty (plotparty.ai): what it shows, what we should take

Sources, all read 2026-12-02:
- [Home](https://plotparty.ai/)
- [Help: Getting started with Story](https://plotparty.ai/help/getting-started-with-story) (dated 2026-09-21)
- [10-minute tutorial](https://plotparty.ai/blog/creating-drama-episode-plot-party-tutorial)
- [Image-to-video vs text-to-video](https://plotparty.ai/blog/image-to-video-vs-text-to-video-ai-filmmaking-workflow)
- [Microdrama guide](https://plotparty.ai/blog/how-to-create-ai-microdrama-complete-guide)

I did not sign in or use paid features. Backend behaviour cannot be seen and is marked INFERRED.

## Confirmed from public pages (VERIFIED)

| Area | How PlotParty organizes it |
|---|---|
| Project unit | A **Story** is one canvas of nodes: Script → groups for Characters, Settings, Props, User Uploads → **Storyboard** (a grid of frames, one per shot) → **Preview** (timeline player) → **Compile Video**. A **Series** shares characters, settings and props across episodes |
| Story input | An idea or a full script (up to 10,000 characters), up to 6 reference images, plus chips: use case, style, aspect (16:9, 9:16, 1:1), length, language |
| Intelligence | One **Copilot** in a side panel builds the script, cast and storyboard. It stops at **checkpoints: script → characters → storyboard** ("changes early are far cheaper than re-generating videos later"). Slash commands scale the change: /Tweak, /Edit, /Regenerate, /Add, /Continue |
| Characters | Profile (description) + Image tab: pick a model, write a prompt, add reference images, generate. Tools: Re-angle, Upscale, Inpaint. **Every version stays in a history strip; "Use it" makes one current.** Multi-angle turnaround sheets |
| Settings and props | Image tab only, same versioning |
| Shot / frame | **Each frame holds one image, one audio line and one video clip.** The Audio tab picks the speaking character (or narration), the voice and the script line. The Video tab sets shot setting, up to 3 characters in frame, **First & Last Frame** or **Omni Reference** (model-dependent), and a motion prompt. **"Use next frame as end"** makes a clip land on the next frame's image. "Generate the frame's image before its video" |
| Story-wide style | Shared **Image Style, Video Style, Character Style** that every generation follows |
| History | Every task is logged; deleted frames can be restored |
| Assembly | Compile merges every frame's clip (optional audio merge, smooth transitions, auto-trim). **Export to CapCut or Premiere XML** (Resolve opens it) for finishing; an in-app editor for fine cuts |
| Models | 13 cloud models routed per shot (MiniMax H3, Seedance 2.5, Kling 4.0, Veo 3.1, Nano Banana 2, GPT Image 2.5, …). Credits ("Plot Points"): about 2,500 for a full Max-mode story |
| Guidance | Keep an episode to **5–8 shots/scenes**. "Fix framing on the storyboard: moving a character costs one image edit now and several video rerolls later." Check eyelines and the line of action on the board. Regenerate the chosen start frames at full resolution before video |
| Consistency claim | "Reference guidance does not guarantee identical details in every output": review faces, wardrobe and props at each stage |
| Extras | Dubbing to 40 languages, a character IP similarity checker, custom models, community publishing, 3D set design |

## Inferred (INFERRED; not visible)

- The frame is the primary data unit, and characters/settings/props are referenced by id from frames (the "@" mention, and "pick up to three characters in frame").
- Model routing is per frame, based on the chosen model's capabilities (first/last frame vs omni reference).
- The Copilot looks like **one** agent with tools and node context ("Add to Chat"), not a visible multi-agent crew.
- Compile is a server-side concatenation with optional crossfades and trimming. That is ordinary ffmpeg-class work.

## What to take (RECOMMENDATION)

| Adopt | Simplify | Defer | Avoid |
|---|---|---|---|
| One project holding script, assets and an ordered storyboard | Copilot slash commands → three buttons per shot: *regenerate*, *edit (inpaint)*, *continue from previous end frame* | Series (shared cast across episodes): our library already shares actors, so wait until a second episode exists | The canvas/node-graph UI (heavy to build; a list/grid of shots does the same job) |
| **Shot = start image + audio line + clip** (+ optional end image) | 13 models → our 2–3 licensed local models in the registry | Dubbing | Credits/points system, community, marketplace |
| Review checkpoints in order: script → characters/assets → storyboard images → clips → final | Story-wide style as three text fields (image, video, character) on the project | Character IP checker | Copying UI or flows wholesale |
| Version history per asset with "use this one" | | Custom models | Agentic autopilot that generates video without approved stills |
| "Use next frame as end" (= LTX flf2v between neighbouring keyframes) | | 3D set design (see the 3D Builder file) | |
| Export a timeline for an external editor (FCPXML/EDL) as an alternative to building an editor | | | |
| 5–8 shots per episode as a planning norm, scaled by duration | | | |

**Lesson (INFERRED):** PlotParty's value is not its models. It is that **one project document ties every shot to its references, versions and audio**, with cheap review before expensive video. Our app has strong per-asset records and gates but lacks that project document. That is the single most important thing to copy.
