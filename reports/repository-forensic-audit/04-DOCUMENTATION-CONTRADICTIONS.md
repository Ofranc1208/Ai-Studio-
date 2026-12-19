# 04 — Documentation contradictions

Each row is one conflict. The code or `AGENTS.md` is the side to keep until the owner changes a standing rule. Do not "resolve" a standing rule by editing `AGENTS.md` without the owner.

| ID | Statement A | Statement B | Keep |
|---|---|---|---|
| `AUD-055` | `AGENTS.md` says no ElevenLabs or OpenAI generation. | `README.md` and `MODEL_CHOICE.md` turn the Director on with `STUDIO_OPENAI_ENABLED` / `STUDIO_GEMINI_ENABLED`. | The standing rule, until the owner amends it. |
| `AUD-081` | Troubleshooting says Gemini and ElevenLabs are not authorized. | `AGENTS.md` allows a Gemini voice WAV after the owner confirms charges and rights. | `AGENTS.md`. |
| `AUD-005` | Architecture status: CLI not built, recipes none built, voice not installed. | The app loads recipes and submits graphs. Qwen3-TTS has an engine module. | The code. |
| `AUD-060` | `PIPELINES.md`: every pipeline is proposed and none run end to end. | `AGENTS.md` and `LTX_BENCHMARK.md`: owner-accepted B1. | The benchmark record. |
| `AUD-016` | Developer guide lists `ltx-2.5-talking-clip` as in use. | The manifest is superseded by `ltx-2.5-a2v-two-stage`. | The manifest. |
| `AUD-057` | Director prompt and checklist: 1080×1920, 30 fps. | Benchmark: 1088×1920, 24 fps. Pipelines: do not resample LTX to 30. | The benchmark and the no-resample line. |
| `AUD-058` | Cinematography notes ban "cinematic" and ask for negative space, then end "premium photorealistic". | Look guide and director prompt require "Cinematic film still" and forbid negative space left for text. | One look guide. The owner chooses the sentence. |
| `AUD-008` | Writer pack allows quoted dialogue. | The compiler strips motion text that would burn words into the picture. | Both can stand if quoted speech is for the voice track only. Say that in one place. |
| `AUD-009` | Profiles name `HEALTH_BRANDS`. | `healthRulesApply` ignores the brand id and tests the subject. | The function's own comment. Delete the unused name. |
| `AUD-059` | Root findings note: title brand 10%, curiosity 25%. | `scoring.ts` weights brand 25, curiosity 20, and brand is judged once on the story. | The code. Do not commit the note. |
| `AUD-071` | Actor directory route text: keep shots at 3 seconds or shorter. | `PROFILE_MAX_CUT_S` allows 6 seconds for `cinematic-short`. | The profile table. |
| `AUD-056` | "Experimental clips can never be marked approved." | `promote.ts` clears `experimental` and then runs the owner review. | The promotion policy is the exception. The absolute sentence should name it. |
| `AUD-082` | Current state names more than one next action, and a later table still describes an older home-page step. | The file says later sections are historical unless they conflict. | One next action, after the owner picks it. The file is dirty; re-read it before editing. |
| `AUD-083` | The board cites `efbc86c`. | That object is a commit and `git merge-base --is-ancestor efbc86c HEAD` fails. `eaf2400` is the ancestor with the same subject. | Cite `eaf2400`. The board file is dirty. |

`AUD-010` is the same class inside a brand profile: a Zynava CTA rule beside an editorial seed that says not to force a product mention. It is a prompt conflict, not a second handbook system.
