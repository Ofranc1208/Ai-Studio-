# Knowledge cards

Small, focused rule sets that each intelligence task receives instead of the whole reference library. Loaded and selected by `src/lib/knowledge/cards.ts`; no embeddings, no vector store, no model call.

- One card per file in `cards/`, with front matter: `id`, `title`, `layers` (sol, terra, luna), `tasks` (concept, story, scenes, shots, references, storyboard, voice, edit, qc, or `*`), `priority`, `source` (the studio reference file it is distilled from), `license`.
- Priority 0-9 cards are mandatory for their layers and never dropped for budget. Others are added in priority, then id order until the layer's character budget is reached; anything left out is reported.
- The body is the studio's own wording, at most 1,600 characters. Outside material is never pasted in: its sources are listed in `docs/reference/sources.md` and the card cites the studio file that summarises it.
- A task records the id and hash of every card it was given, so a run can be traced to the exact knowledge it saw.

Edit a card like any creative instruction: change the text, keep it short, keep the source and license lines. `npm test` checks that every card parses, cites a file that exists, and that each layer and task has knowledge.

**Creative Studio vs Mode B:** Topic discovery on `/` bypasses `selectCards` and reads `docs/reference/05-topic-selection.md` via `loadUniversalTopicGuide` (`discover.ts`). The `topic` card is for Mode B **concept** tasks only; do not load it on the explore path.
