# 10 — Security and privacy audit

The app binds to `127.0.0.1`. There is no auth layer, by design (`ARCHITECTURE.md`). The security question is whether a local request can read or write outside the library roots. No remote attack was demonstrated. `.env.local` was not opened.

## Confirmed

| ID | Sev | What was shown |
|---|---|---|
| `AUD-067` | P2 | `POST /api/brands/[id]/research` passes the route id to `savePendingResearch`. `brandDir` joins it onto the brands root. The function creates that directory and writes `business-research.pending.md`. `validateResearchMarkdown` runs first and requires the derived brand name in the opening text, which the caller also supplies. `assertSafeId` would reject `..` and slashes. This route does not call it. |
| `AUD-077` | P2 | `resolveTalkingInputs` uses `req.imagePath` as the file to read. `POST /api/ugc` can set that field. The project talking path builds its path with `resolveUnder`. |
| `AUD-044` | P2 | A face comparison PNG is in `HEAD` at `docs/07-research/hannah_s01_v6_k2x_face_compare.png`. The image was not opened. Do not delete it from the audit. Removing it from git is an owner decision. |
| `AUD-042` | P2 | Two scripts call OpenAI when `OPENAI_API_KEY` is set, ignoring `STUDIO_OPENAI_ENABLED`. Not executed. |
| `AUD-014` | P3 | Recipe load joins an id without a single-segment check. |
| `AUD-080` | P3 | Promotion checks `exists` on a joined workflow name. The promote body does not set that name. |

## Why AUD-067 is not P0

A challenger showed that `path.join` will normalize a parent-segment id out of the brands directory, and that three levels leave `D:\AI-Movie-Studio`. The parent confirmed the join and the `mkdir` in source. The parent did not send an HTTP request. Next's handling of `%2e%2e` and `%2F` inside one dynamic segment was not demonstrated on this machine. A finding becomes P0 when that write is shown, not when the missing helper is shown. The correction does not wait on that demonstration: use `assertSafeId` and `resolveUnder` before `mkdir`, the same as `src/lib/projects/store.ts`.

## What is already safe

- Actor, project, scene, voice, location, story, and wardrobe ids go through `assertSafeId`. `paths.test.ts` expects `../secret` to throw.
- Secrets are not in the ledger. `.env.example` is the template. Do not copy values into docs.
- Finish refuses a null VRAM reading (`kandinsky.ts`). That check is intact. The queue check beside it is `AUD-084`.
- Qwen3-TTS refuses a speaker the process did not request.

## Local filesystem rules for the correction

- New files go under the existing roots in `src/lib/storage/roots.ts`.
- Do not delete or rename anything already on `D:\AI-Movie-Studio` as a cleanup.
- Tests use the library fixture, not production D:.
