# Model evidence (what our own footage proved)

Updated: 2026-12-06 · One entry per graded take, newest first. This is the studio's production knowledge: which model, prompt and references worked on **our** hardware, and what to change next. An agent grade is never owner approval.

Evidence classes used in the reference docs: **official docs** · **film principle** (standard practice) · **community** (others' tested advice, e.g. shot-director on Kling) · **hypothesis** (untested here) · **preliminary local** (one graded take) · **validated local** (repeated takes, owner-approved use).

Grade marks (from shot-director): SHOTS (cuts within 1 s of plan) · LINES (every line heard, in its shot) · SYNC (right mouth on the words) · SAME (face, wardrobe, props hold). Each is hit / half / miss.

## Lessons so far

| Lesson | Class | From |
|---|---|---|
| H3 ref2va follows a timed multi-shot prompt: 4 shots, hard cuts within 0.5 s of the stated times. | preliminary local | T1 |
| Wardrobe written in the prompt beats the reference image's clothes (mustard sweater in the ref, dusty-blue shirt on screen). | preliminary local | T1 |
| Identity (face, pixie cut, glasses) held across four locations and lighting setups from two portraits. | preliminary local | T1 |
| Without "normal conversational speed, no long pauses" the line comes out slow (about 1.7 words/s, long gaps). Write the delivery sentence. | preliminary local | T1 |
| Speech may start up to 1 s before the talking shot (it pre-laps the previous shot). Usable as a J-cut; to prevent it, say the line starts at the start of its shot. | preliminary local | T1 |
| "Glasses the same in every shot" also puts glasses on her in bed. Write exceptions per shot ("no glasses in bed"). | preliminary local | T1 |
| One 7.5 s talking shot is one held setup; for a Shorts profile the edit must split it (cover with B-roll) or the prompt must split it into ≤3 s shots. | preliminary local | T1 |
| 20 steps at 704×1248×362 frames take about 25 min on the RTX 5090. The 4-step turbo LoRA is untested. | preliminary local | T1 |

## T1 · 2026-12-06 · H3 ref2va · vitamin story Act 1 (15 s, 4 shots)

- **Clip:** `D:\AI-Movie-Studio\_library\projects\vitamin-morning-story\experiments\h3ref_act1_t1.mp4` (experimental, not approved; run outside the app, so no take record).
- **Model / recipe:** `minimax_h3_ref2va_pruned_int8_convrot` + qwen3vl_32b nvfp4 text encoder + H3 video/audio VAEs; graph now saved as `recipes/minimax-h3-ref2va`. No turbo LoRA. Sampler res_multistep, scheduler beta, 20 steps, seed 260512, 704×1248, 362 frames at 24 fps, `ref_image_size` max.
- **References:** Hannah master portrait + second angle (`<Picture 1>`, `<Picture 2>`, mustard sweater), white oblong tablet (`<Picture 3>`), Sulafat voice sample with German accent (`<Audio 1>`).
- **Prompt:** header binding references and voice, then 4 timed shots: bed alarm 0–2.5, bathroom mirror 2.5–5, pill + coffee 5–7.5, talking MCU 7.5–15 with the line "Six months. One multivitamin, every single morning. And I was still exhausted."
- **Generation time:** 1531 s (25.5 min), GPU alone.
- **Measured:** cuts at 2.58 / 4.63 / 7.08 s (plan 2.5 / 5 / 7.5). Whisper (small.en, local): "6 months, one multivitamin every single morning, and I was still exhausted." from 6.3 to 14.5 s, every word present. Loudness −14.4 LUFS integrated.
- **Marks:** SHOTS hit · LINES half (complete, but starts 0.8 s early over shot 3) · SYNC hit on sampled frames ("one" rounded lips at 8.7 s; mouth closed when silent), owner to confirm at full speed · SAME hit (face, hair, glasses, mug; wardrobe as written).
- **Defects:** glasses on while asleep; talking shot framed medium (waist up), not medium close-up; slow delivery with long gaps; pinkish glow on the hand from the phone in shot 1; single 7.9 s talking setup breaks the Shorts 3 s cut limit as generated.
- **Strengths:** natural, specific behaviour in every shot (slap at alarm, brushing, pill then gulp, lean on counter); motivated light changes per location; no readable text; the tablet and mug stay consistent.
- **Next correction (one change per retry, max two):** T2 = same seed and refs, change only the talking part: split it into three ≤3 s shots (MCU, insert of the pill bottle with voice continuing, CU), add "normal conversational speed, no long pauses; the line starts at the start of shot 4", and "no glasses in bed". Then, separately, test the 4-step turbo LoRA for speed against T1.
