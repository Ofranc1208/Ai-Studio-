# Writing and production reference library

Updated: 2026-12-02 · Owner: Oscar · Audience: the Director/story LLM, Cursor, and Oscar.

Purpose: one small, organized set of rules for writing short, engaging vertical videos (YouTube Shorts first, Reels/TikTok compatible) and for turning the script into shots the local studio can generate. It is a reference, not a new system: it adds no agents, models or code. The Director prompt stays at `docs/06-production/DIRECTOR_PROMPT.md`.

## How the writer uses it (load order)

Always inject: **[WRITER_PACK.md](WRITER_PACK.md)** (about 12k characters; the distilled rules from every file below). Load the longer file only when its job comes up.

| Job | Read | Why |
|---|---|---|
| Write one story, then title it | [05-topic-selection](05-topic-selection.md) | Creative Studio loads the runtime sections only. Create a story gets creative judgment and factual responsibility. Generate story titles also gets the three-title section. Not `topic.md`, not the writer pack. Mode B concept still uses the `topic` knowledge card. |
| Judge the story and its three titles | [12-topic-evaluation](12-topic-evaluation.md) | Sol judges the story first, then the titles. A weak story does not get a recommended title. Not a writing guide. |
| Research an approved story | [13-research-brief](13-research-brief.md) | The Master Brief. Not Astra, not Sol's scoring, and not a headline or a script. The reference note is [13-research-brief-reference](13-research-brief-reference.md) and is not loaded. |
| Write a public YouTube Shorts title | [11-youtube-shorts-headlines](11-youtube-shorts-headlines.md) | One headline. Not a spoken hook and not a script. |
| Write the first line and first frame | [01-hooks](01-hooks.md) | Hook types, first-frame test, banned openers |
| Build the story spine | [02-story-structure](02-story-structure.md) | But/therefore, open loops, reveal types, five structures, UGC formats |
| Pace the edit, set text | [03-retention-pacing](03-retention-pacing.md) | 3 s rule, pattern interrupts, on-screen text, safe zones |
| Check the loop of attention | [04-hooked-model](04-hooked-model.md) | Trigger, Action, Variable reward, Investment, applied ethically |
| Write shots and prompts | [06-cinematography](06-cinematography.md) | Shot sizes, angles, movement, lenses, light, 9:16 composition, prompt phrasing |
| Decide the scene, the performance and the cuts | [10-directing-craft](10-directing-craft.md) | Scene card (job, want, obstacle, event, turn), playable verbs for AI actors, shot choice, contrast/affinity, cutting order, multi-shot reference-video prompt template |
| Pick and describe a location/background | [09-cinematic-backgrounds](09-cinematic-backgrounds.md), [BACKGROUND_REFERENCES](BACKGROUND_REFERENCES.md) | Why plates looked bland, the cinematic recipe, angle packs, scene metadata, free books and reference-image list |
| Brand voice and claim safety | [07-brand-and-claims](07-brand-and-claims.md) | Zynava rules, health claims, disclosures (background; the runtime rules are in PROFILES) |
| Onboard company knowledge (one-time, outside the studio) | [prompts/business-deep-research-prompt.md](prompts/business-deep-research-prompt.md) | ChatGPT Deep Research assignment; owner uploads section A–E once on **Business Profiles**; Luna, Sol brief, and Director read bounded **section D** via `approvedKnowledgeBlock` |
| Make it look filmed, not stock | [08-realistic-short-look](08-realistic-short-look.md) | Film-style prompt ending, motivated light, lived-in sets, every shot moves, H3 for B-roll, grade and grain |
| Score and red-team the result | [08-checklists](08-checklists.md) | 100-point rubric, critical failures, final checklist |
| Choose a model for a job | [MODEL_CHOICE](MODEL_CHOICE.md) | Luna and Terra explained, recommendations, cost |
| Format, subject and brand rules the Director gets | [PROFILES](PROFILES.md) | Six production profiles with MAX CUT, health-and-claims rules, per-brand extras (runtime file, read by `director/profiles.ts`) |
| What our own footage proved | [MODEL_EVIDENCE](MODEL_EVIDENCE.md) | One entry per graded take: model, prompt, refs, marks, defects, next correction; the lessons table |
| Find outside material | [REPOS](REPOS.md), [sources](sources.md) | Verified GitHub candidates; every source used |

Order inside one script run: topic (05) → hook (01) → spine (02) → scene cards and performance (10) → hooked loop check (04) → pacing and text (03) → shots (06) → claims (07) → score (08).

## Hard rules that override everything here

1. No edited cut longer than the production's MAX CUT: 3 s for every Shorts profile, up to 6 s for a cinematic short ([PROFILES](PROFILES.md)). The limit is per EDIT cut, not per scene, source clip or narration. The voice track runs continuously and B-roll covers the speaker. (Oscar's standing rule; the Director writes MAX CUT in the PROJECT block.)
2. Truthfulness outranks virality. Clarity outranks cleverness. Never invent a source, statistic, quote, study or testimonial.
3. Zynava compares prices only. It never sells. The CTA is "find the best price at Zynava".
4. Education, not medical advice. Only VERIFIED claims may be spoken or shown.
5. Generated images never contain readable text, labels or logos. Text is an editable overlay.
6. Image first: approve stills before any animation. LTX is only for performance, dialogue or real movement; stationary subjects are stills with FFmpeg camera moves.

## What is original here and what is borrowed

- Condensed from Oscar's own files (paths in [sources.md](sources.md)): the MarketMonth short and five-minute master prompts, the Hook/algorithm creator transcripts, the AI filmmaking course transcript, the MarketMonth Hooked rules, and `D:\AI-Movie-Studio\CINEMATOGRAPHY.md` and `VISUAL_PROMPTING.md`. Where those already say it well, this library links to them instead of copying them.
- Outside sources are listed with links in [sources.md](sources.md). Books are paraphrased; there are no long excerpts. Creator-transcript claims are marked as creator claims, not platform facts.

## Maintenance

Change a rule only when a tested production lesson or an approved studio standard warrants it. Record the lesson in the file where it belongs and add one line to the date log below. Do not add files without need.

- 2026-12-02: library created (t84u).
- 2026-12-06: added 10-directing-craft (film directing books paraphrased from free legitimate sources; shot-director, fxi-camera-moves and LTX cookbook scene-prompt rules).
