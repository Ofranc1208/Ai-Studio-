# Model choice for the writing jobs

Researched 2026-12-02 from vendor pricing and model pages and the public EQ-Bench Creative Writing leaderboard (links in [sources.md](sources.md)). Prices are USD per 1M tokens, standard processing, short context (under 272k tokens for OpenAI, 200k for Gemini). Model names and prices change often; re-check before enabling anything. This file recommends; it does not enable a paid service. Oscar decides (paid services need his approval).

## What "Luna" and "Terra" are

They are OpenAI model sizes in the GPT-5.6 and GPT-6 families, not separate products:

| Tier | Meaning (OpenAI docs) | Roughly equals earlier | Current model IDs |
|---|---|---|---|
| **Luna** | Most efficient, for cost-sensitive, high-volume, focused tasks | nano | `gpt-6-luna` (also `gpt-5.6-luna`) |
| **Terra** | Balances intelligence and cost; GPT-6.1 Terra is described as fast, efficient, and good at "clear, natural writing" | mini | `gpt-6.1-terra` (also `gpt-5.6-terra`) |
| **Sol** | Everyday flagship: price-performance balance | the unsuffixed flagship | `gpt-6.2-sol`, `gpt-6.1-sol`, `gpt-6-sol`, `gpt-5.6-sol` (the alias `gpt-5.6` routes to Sol) |
| **Astra** | Most capable, hardest projects | pro | `gpt-6.2-astra`, `gpt-6-astra` |

Where Oscar's files use the names: MarketMonth's archived `narrative-story-writer` test uses `writerModel: "gpt-5.6-luna"`, and its `narrative-selection-director` note says to set the judge model to `gpt-5.6-terra` ("mid-tier stack, no Sol required"). So Luna and Terra were MarketMonth's writer and judge tiers.

## Current options (checked 2026-12-02)

| Model | Input / Output | Context | Notes |
|---|---|---|---|
| gpt-6-luna (OpenAI) | $0.10 / $0.50 | 1.05M | Structured outputs, JSON, function calling (Responses API; Chat Completions only with reasoning effort "none"), batch at half price |
| gpt-6.1-terra | $1 / $5 | 1.05M | Mid tier; positioned for natural writing |
| gpt-6.2-sol | $2 / $10 | 1.05M | Everyday flagship; rejects reasoning effort "none" |
| gpt-6.2-astra | $8 / $40 | 1.05M | Top tier |
| gemini-3.5-flash-lite (Google) | $0.30 / $2.50 | n/a | Cheapest Gemini text model; has a free tier |
| gemini-3.8-flash | $0.75 / $3.75 until 31 Dec 2026, then $1.50 / $7.50 | n/a | Free tier available |
| gemini-4-neon | $3 / $15 | 1M | Paid only |
| gemini-4-carbon | $4 / $20 | 1M | Paid only; most capable Gemini |
| Claude Haiku 5.5 (Anthropic) | $0.10 / $0.50 (prompts under 100k) | n/a | No API free tier |
| Claude Sonnet 5.5 | $2 / $10 | n/a | |
| Claude Opus 5.5 | $4 / $20 | n/a | |
| Claude Fable 5.2 | $8 / $40 | n/a | |

Writing quality (EQ-Bench Creative Writing v3, LLM-judged pairwise Elo on short stories, 2 Dec 2026): GPT-6 Astra 2177, Kimi K3.1 Pro 2173 (open weights; whether it fits on a 32 GB card was not checked), Claude Fable 5.1 2155, Claude Opus 5 2135, GPT-6 Sol 2126, Claude Opus 5.5 2051, GPT-5.6 Sol 1974, GPT-5.6 Terra 1856, GPT-5.6 Luna 1832, Claude Sonnet 5 1798, Gemini 4 Argon 1758 (precursor to Gemini 4 Carbon), Gemini 3.8 Flash 1744, Gemini 3.5 Flash-Lite 1559. No published score yet for GPT-6 Luna, GPT-6.1 Terra, GPT-6.2 Sol, Gemini 4 Neon or Carbon, or Claude Sonnet 5.5 at the time of checking.

Read the scores with care. EQ-Bench rates short-story prose, judged by another LLM; it is not a test of short-video scripts, hooks or factual discipline. Use it only as a rough guide to taste and fluency.

## Do we already have a key?

- Studio PC (`C:\Users\oscar\AppData\Local\AI-Production-Studio\.env.local`): no LLM key set. `.env.example` has `STUDIO_OPENAI_ENABLED` and `OPENAI_API_KEY` commented out. The Director LLM is therefore off.
- The assistant's box has `GEMINI_API_KEY` set. A model-list call shows `gemini-3.5-flash-lite`, `gemini-3.8-flash`, `gemini-4-neon` and `gemini-4-carbon` as available to it; one-line test calls to the first three succeeded (a few cents at most), and Google lists Neon as paid-only, so the key appears to be on a paid plan. That key lives on the box, not on the PC. It was not printed or copied. To use it in the studio Oscar would add his own key to `.env.local` and set the flag.
- No OpenAI or Anthropic key was found. Both need Oscar to create an account and key.

## How the studio picks a model today (code facts, `src/lib/director/llm.ts`)

- OpenAI path: on when `STUDIO_OPENAI_ENABLED=true` and `OPENAI_API_KEY` is set; model from `STUDIO_DIRECTOR_MODEL`, default `gpt-4.1` (stale).
- Gemini path: on when `STUDIO_GEMINI_ENABLED=true` and `GEMINI_API_KEY` is set; model from `STUDIO_DIRECTOR_GEMINI_MODEL`, default `gemini-2.5-pro` (stale).
- One model is used for the whole Director draft plus its scoring pass. There is no per-job model setting yet; Oscar asked for one. Switching a model is an env-variable change; per-job settings (topics, brand extraction, actor ranking, script, scoring) are a small code change for later, not made here.

## Recommendation, one per job

### (a) Quick structured jobs: topic ideas, brand extraction, actor ranking, scoring checks

**Use `gpt-6-luna`** (Oscar's instinct is right). Why: $0.10 / $0.50 per 1M tokens, so a typical quick job costs about a tenth of a cent; supports structured outputs and JSON; 1M context holds a whole brand document; these jobs are short and checkable. It scores near Terra on the older GPT-5.6 generation (1832 vs 1856), so little is lost for short structured tasks.

**Until an OpenAI key exists, use `gemini-3.5-flash-lite`** with the key already on hand (about half a cent per quick job). Set `STUDIO_GEMINI_ENABLED=true` and `STUDIO_DIRECTOR_GEMINI_MODEL=gemini-3.5-flash-lite` only when Oscar says go. Do not use a free-tier key for brand or draft material: Google's pricing page says free-tier content may be used to improve its products and paid-tier content is not.

Keep these jobs on rails: ask for JSON with a fixed schema, include the allowed tags list for actor ranking, validate the output in code, and let the user choose. Ranking is "top three with one line each", not auto-casting.

### (b) Creative short-form script and storyboard writing

**Use `gpt-6.2-sol`** ($2 / $10). Why: the quality gap matters here and the money does not. A full script run (about 10k tokens in, 12k out including reasoning, assumed) costs about $0.14; a draft plus scoring and one revision is under $0.50. GPT-6 Sol sits at 2126 on creative writing, over 250 Elo above the older Terra and Luna tiers, and Sol is OpenAI's "balance intelligence and cost" model. Start at reasoning effort medium; raise to high only for a hard topic.

About Terra: Oscar suggested skipping Terra, and the research says he should not rule it out entirely. `gpt-6.1-terra` ($1 / $5, half the cost of Sol) is described by OpenAI as good at "clear, natural writing", so it is the cheap challenger. Savings are about seven cents per script, so it is only worth choosing if it matches Sol on Oscar's rubric.

**Run a three-way bake-off before locking it in.** Same brief (the Vitamin D one), same writer pack, same facts: `gpt-6.2-sol` vs `gpt-6.1-terra` vs `gemini-4-neon` (testable today with the existing key; $3 / $15, about $0.21 a script). Optionally add `claude-sonnet-5.5` ($2 / $10) if Oscar creates an Anthropic account. Score blind with the rubric in [08-checklists](08-checklists.md): hook, spine, voice, claim safety, shot variety. Maximum two controlled attempts per model (Oscar's rule). Keep the winner as the default and re-run when a new tier ships.

Premium option for a hero video only: `gpt-6.2-astra` or `claude-fable-5.2` (about $0.56 a script). Not needed for routine work.

### Optional: scoring and red-team pass

A different, cheaper model than the writer reduces self-flattery. Use `gpt-6-luna` or `gemini-3.5-flash-lite` for the rubric JSON, and require it to list critical failures; a human still approves.

### Not recommended now

Local open-weight writing models (they compete for the GPU that runs image and video jobs); fine-tuning (closed to new OpenAI users and unnecessary); several agents.

## Cost summary (assumptions: script run 10k in / 12k out; quick job 3k in / 1.5k out)

| Model | Script run | Quick job |
|---|---|---|
| gpt-6-luna | $0.007 | $0.001 |
| gemini-3.5-flash-lite | $0.033 | $0.005 |
| gpt-6.1-terra | $0.07 | $0.011 |
| gpt-6.2-sol | $0.14 | $0.021 |
| claude-sonnet-5.5 | $0.14 | $0.021 |
| gemini-4-neon | $0.21 | $0.032 |
| gpt-6.2-astra, claude-fable-5.2 | $0.56 | $0.084 |

Batch processing halves OpenAI prices (and Gemini's Batch API gives a 50% reduction), useful for generating a month of topic ideas overnight.

## Practical settings

- Pin the model ID in env; never use an alias that can change under you in production (the `gpt-5.6` alias routes to Sol; `gpt-6.2-sol` is explicit).
- Pass the writer pack as the system prompt ([WRITER_PACK.md](WRITER_PACK.md)); keep it stable at the front of the prompt so prompt caching applies (cached input costs a fraction of normal input).
- Ask for the Studio blocks format (see `DIRECTOR_PROMPT.md`), then the app's Preview check, then the scoring pass.
- Browsing/research: the writer needs current, sourced facts. Give it a fact sheet from approved sources, or enable a web-search tool only with Oscar's approval. Never let a model cite from memory.

## Suggested next step for Oscar (needs his yes)

1. Say whether to run the bake-off with the key already on the box (cost: well under $2 in total).
2. Decide whether to open an OpenAI account for Luna and Sol (or stay on Gemini for now).
3. Later, ask Cursor to add per-job model settings (topics, brand, actors, script, scoring) in one config object.
