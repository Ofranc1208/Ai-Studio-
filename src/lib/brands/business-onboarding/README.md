# Business onboarding

One-time company onboarding inside the brand library. Does **not** import Creative Studio topic/eval/brief pipelines.

## Responsibilities

| Step | Module | Model |
|------|--------|--------|
| Website discovery (up to 3 pages: home, about, products/services) | `fetch-pages.ts`, `discover.ts` | — |
| Company overview JSON | `overview.ts` | Luna `brand` job |
| Personalized Deep Research assignment (creative director framing; Education / Entertainment / Brand awareness) | `research-assign.ts` | Sol `researchAssign` job |
| Upload / approve / load Section D | **`../business-knowledge/`** | — |

## Public entry

Import from [`index.ts`](index.ts):

- `runCompanyDiscovery`, `getCompanyDiscoveryState`, `confirmCompanyOverview`
- `generateResearchAssignment`, `readResearchAssignment`

Approved creative knowledge for Luna/Sol/Director: **`approvedKnowledgeBlock`** in `business-knowledge.ts` only.

## Storage (D: `brands/<id>/`)

- `onboarding/pages.json` — fetched page excerpts (audit)
- `onboarding/overview.pending.json` — awaiting owner confirm
- `onboarding/overview.confirmed.json` — confirmed discovery (does not replace confirmed brand profile fields)
- `onboarding/research-assignment.json` — last Sol-generated ChatGPT prompt

Research reports: `business-research.*.md` (business-knowledge).

## APIs

- `GET|POST|PUT /api/brands/[id]/discover`
- `GET|POST /api/brands/[id]/research-prompt`

## Tests

`business-onboarding.test.ts` — discovery, Sol assignment mock (creative objectives + per-brand), template fallback (no live LLM). Universal methodology: `docs/reference/prompts/business-deep-research-prompt.md`.

**Business intelligence UI:** shows the three studio creative objectives; optional direction uses profile `ownerNotes` (same as Settings).

## Troubleshooting

- **Discovery refused:** private URL, redirect off-domain, or no readable pages — use Settings to enter profile manually.
- **Oversized secondary page:** skipped with reason in API `skipped`; homepage may use a capped download (512 KB) with script/Next.js data stripped before text extract.
- **Screenshots:** not used in discovery today; local Chrome DevTools MCP could be a future optional fallback when text alone is insufficient (no extra crawler).
- **No assignment:** save website; confirm overview for best Sol personalization; if LLM off, GET prompt uses template placeholders only.
- **Creative Studio unchanged:** this folder must not be imported from `discover.ts` / `evaluate.ts` / `research.ts` brief paths except via shared `approvedKnowledgeBlock`.