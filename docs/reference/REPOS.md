# GitHub repositories worth adding to "Great Repos"

Target folder: `C:\Users\oscar\OneDrive\Desktop\Great Repos`. Nothing here has been cloned. Each repository was confirmed to exist through the GitHub API on 2026-12-02; license is what GitHub detects (`None` means no license file was detected, so assume all rights reserved and use it as reading only). Star counts are rough popularity, not quality. These are prompt libraries and skill packs written by third parties: treat their claims (virality, "proven") as marketing, and read before trusting.

How to use them: clone (or download the zip) into Great Repos, read-only, as reference like MarketMonth. Do not wire them into the studio. Lift ideas into `docs/reference/` by hand, with credit, when a tested lesson warrants it.

## Tier 1: add these (small, relevant, permissive license)

| Repo | What it adds | License | Stars |
|---|---|---|---|
| [Rylaispirit/cinematic-video-prompt-skill](https://github.com/Rylaispirit/cinematic-video-prompt-skill) | Cinematography vocabulary for text-to-video and image prompts: 70+ angles and shot sizes, 60+ camera moves with "when to use", lighting, composition, lenses, grading, mood, plus a character-sheet bonus skill. Prompt formula and rules (one move, one action per clip, about eight technical keywords). Model-agnostic. | MIT | 216 |
| [wuwangzhang1216/DirectorSKILL](https://github.com/wuwangzhang1216/DirectorSKILL) | Script to beat sheet, director's book, shot list with coverage, keyframe prompts, continuity bible and QC with coded failure modes. Strong on continuity geometry and "fix the still before the video". Closest to the studio's Director role. | MIT | 460 |
| [fal-ai-community/skills](https://github.com/fal-ai-community/skills) (see `skills/fal-recipes/references/cinematography.md`) | A compact shot-size, angle, movement, lens and composition reference with a practical prompt skeleton. Small enough to read in ten minutes. | MIT | 290 |
| [Lightricks/LTX-2](https://github.com/Lightricks/LTX-2) | Official LTX repo; prompting section and links to the official prompt guide. The studio runs LTX talking clips. (Official guide: docs.ltx.io, see sources.) | Apache-2.0 | 10.5k |
| [vyralcontent/content-skills](https://github.com/vyralcontent/content-skills) | Agent skills for hooks, scripts, captions, ideation, and YouTube Shorts / TikTok / Reels specifics (retention structure: hook, escalation, payoff, CTA). Vendor-sponsored; its "200,000 videos studied" claim is unverified, so use it for patterns, not evidence. | MIT | 336 |

## Tier 2: useful reading, check before relying

| Repo | What it adds | License | Stars |
|---|---|---|---|
| [0xhughs/director-skills](https://github.com/0xhughs/director-skills) | Modular skills: idea to screenplay to shot list, camera plan, asset list, continuity notes, image/video prompts. Overlaps DirectorSKILL. | MIT | 25 |
| [ai9app/AI-Cinematic-Prompt-Director](https://github.com/ai9app/AI-Cinematic-Prompt-Director) | Scene-by-scene video prompt structure and a 250-item cinematography knowledge base. | MIT | 28 |
| [yinxiaowai/awesome-ai-video-camera-movement-prompts](https://github.com/yinxiaowai/awesome-ai-video-camera-movement-prompts) | 25 camera-move prompt templates with playable examples, in Chinese with an English version. Good "start point, end point, speed, mood" method (move first, one or two moves per clip). No license file detected: reading only. | none detected | 4 |
| [toyme/storyboard-skill](https://github.com/toyme/storyboard-skill) | Storyboard shot lists with structured image prompts. Tiny. | MIT | 1 |
| [dair-ai/Prompt-Engineering-Guide](https://github.com/dair-ai/Prompt-Engineering-Guide) | The standard open prompt-engineering guide: techniques, structured output, evaluation. Good background for writing the Director prompt itself. | MIT | 80.5k |
| [anthropics/prompt-eng-interactive-tutorial](https://github.com/anthropics/prompt-eng-interactive-tutorial) | Hands-on prompt-engineering course (roles, examples, structured output, avoiding hallucination). No license file detected: reading only. | none detected | 40k |
| [EQ-bench/creative-writing-bench](https://github.com/EQ-bench/creative-writing-bench) | The creative-writing benchmark behind the model comparison in MODEL_CHOICE, including the rubric. Useful to borrow rubric ideas. | none detected on GitHub (leaderboard sites list MIT) | 155 |
| [Lightricks/ComfyUI-LTXVideo](https://github.com/Lightricks/ComfyUI-LTXVideo) | Official LTX nodes (a ComfyUI-LTXVideo zip is already in Downloads). Reference only; adding custom nodes needs Oscar's separate approval. | license not asserted by GitHub (NOASSERTION): check the repo | 4.3k |

## Reviewed and not recommended

- Small short-form script repos with almost no stars or no license (`Spotlight-Revenue/short-form-video-script-writer` 1 star, `cocobanyuexing/short-form-video-scripts`, `HeyItzSam1/shorts-script-templates`, `xsrazy/fyp-skills`, `xoxxel/camera-prompts`, `aicontentskills/ai-video-storyboard-skill`). They exist, but they are thin or unlicensed. The framework names they use (Hook-Value-CTA, PAS, BAB, AIDA, PASTOR) are generic; this library already covers the useful parts.
- `f/prompts.chat` (very popular general prompt library; license reported as unclear). Not specific to video.

## Also worth having outside GitHub

- The official LTX prompting guide (docs.ltx.io) and the Z-Image-Turbo authors' reply on prompting (Hugging Face discussion), linked in [sources.md](sources.md).
- Nir Eyal's *Hooked* in full (Oscar owns an extract only). Buy or borrow the book; this library paraphrases the model but is no substitute.
