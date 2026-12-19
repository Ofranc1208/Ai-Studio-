# 08 — AI and Master Prompt audit

## Routing

`src/lib/cost/providers.ts` is not the only paid caller (`AUD-004`). Gemini TTS is a separate path. Scripts `creative-mission-compare.mjs` and `run-acceptance.mjs` call OpenAI when `OPENAI_API_KEY` is set, not when `STUDIO_OPENAI_ENABLED` is set, and the compare script caps calls at 12 with no dollar cap (`AUD-042`). They were not executed.

Director routing in `src/lib/director/llm-files/routing.ts` is dirty relative to `b906bb86`. Do not treat a line number from the committed file as current.

## Prompt conflicts that change pictures or words

| ID | What the model can be told |
|---|---|
| `AUD-008` | Quoted dialogue in the writer pack, while the compiler removes on-screen words. |
| `AUD-010` | A product CTA and an editorial seed that says not to force the product. |
| `AUD-057` | 30 fps and 1080-wide, against the 24 fps benchmark. |
| `AUD-058` | Both "do not say cinematic" and "Cinematic film still". |
| `AUD-009` | Health rules from a broad word list. A topic that contains "energy" or "pain" gets the health section. The brand id is ignored on purpose. |
| `AUD-025` | Headlines receive `directorContext({ brandId })` only, so the topic health decision is dropped. |
| `AUD-071` | Directory copy says 3 seconds. A cinematic short may hold 6. |
| `AUD-072` | An empty motion string drops the talking framing line the compiler already built. |

## Master Brief integrity

The dirty tree is the current brief implementation. This audit did not write it. Observations that are about committed behavior:

- `AUD-022`. `reviewBrief` copies `centralMessage` into the takeaway and does not copy the unverified note.
- `AUD-024`. A 24-character quote match keeps `support: "direct"`. The brief view says a match is not proof (`research-brief.tsx`). `verified` is not set by that match. The test locks the word `direct`.
- `AUD-023`. A row can stay eligible when the story brand score is at least 3 even if a credibility note was stored.
- `AUD-061`. An unapproved brief still contributes unlabeled discoveries and limits. The central message is labeled.
- `AUD-063`. Polish checks line count, brand name, and the CTA. Digits can change, and script approval returns to pending.

Observations that are the in-progress work, not new finding IDs:

- `research.test.ts` still imports `researchQueries` from `retrieval.ts`. Typecheck says that export is gone.
- Two calls in `research.ts` pass `string | null` where a string is required.
- Five tests in that file fail, including a review that throws "There is no completed brief to review."

Do not file those as `AUD-087`. Fix them inside the Master Brief work, then re-run that file. Do not point the forensic remediation at them as if they were defects of `b906bb86`.

`docs/reference/13-research-brief-reference.md` is a source note. It says a matching sentence is not proof. Protocol 13 is the runtime instruction. The note is not loaded.

## Identity and wardrobe prompts

`AUD-002` bakes clothing into identity angles. `AUD-003` leaves outfit tiles unpinned, which blocks the writer that would pin the board. `AUD-037` creates starter `outfit.json` files on the first list of an empty library. Those files are `pending_review`. An existing outfit file is left alone.

## Generation settings

`AUD-068`. The advanced page posts `{ step: "clip" }` with no benchmark id and no seed. `prepareTalkingClip` then stores a null benchmark and a random seed. The production queue's proven talking setup is benchmark `b1-cp3b-official-two-stage` and seed 42. The engine is still the two-stage recipe. The clip stays pending review.
