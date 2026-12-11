# Actor Studio v2 correction: evidence and next steps (2026-12-11)

Branch `claude/project-thread-4fpkmo`. No GPU job, no paid request, no new actor, image, voice or video. The live library under `D:\AI-Movie-Studio` was not written. Contracts: [actor-studio.md](../../03-studios/actor-studio.md), [VOICE_IDENTITY.md](../../03-studios/VOICE_IDENTITY.md).

## Files here

- `rehabilitation.json`: per actor, the identity, formats, fictional roles, direction, cautions, limitations and never-pair entries the migration writes. Extracted from the read-only casting audit (`ACTOR_LIBRARY_PROFESSIONAL_CASTING_REVIEW.md`). Visual observations only.
- `voice-measurements.json`: technical measurements of 186 voice takes in 78 voice profiles (pace, median pitch, pitch variation, word error rate, clipped samples). Nobody listened; these are not perceptual judgments.

## Migration rehearsal (copy of the library)

Copy: `D:\studio-v2-preview\_library` (JSON copied, media hardlinked; outside the studio folder).

| Result | Count |
|---|---|
| Actor records migrated v1 → v2 | 39 of 39 (none without audit data) |
| Detail-crop versions moved to `retired[]` (files kept) | 468 |
| Voice records given authority and measurements | 84 |
| Records changed, all checkpointed first | 123 |
| Second run | 0 changes (repeatable) |
| Approvals by authority after migration | delegated 529 approved + 1 rejected; owner 3 approved + 3 rejected; automated 19 (now read as pending) |

Review queue on the copy after migration: 1,061 items. Pack stills pending 593 (expression 234, performance 156, interaction 117, three-quarter back 78, outfit 8); delegated not yet confirmed by the owner: masters 39, angles 312, sample clips 38 + 1 rejected, voices 71; voices pending 7. Evidence levels across the 39: demonstrated 38, still 292, provisional 475, limitation 52, failed 1.

## Removed

| Removed | Why |
|---|---|
| Twelve face-and-hair detail crop ids and their crop code (`detail-crops.ts`, `CROP_DETAIL_IDS` in `packs.ts`) | Cut from an angle with a fixed box, so most missed the feature; never sent to a model. Files kept; listed in `retired[]`. |
| `casting-profile.ts`, `profile-facts.ts` | Built a persona from free text by regex; personality is not inferred any more. |
| `casting.json` sidecar writer (`scripts/vision-library.ts`), master branch of `refresh-suitability.ts`, `actorUse` | Second source for casting facts; no reader. |
| `scripts/wardrobe-after.ts`, `finish-after-batches.ts`, `brief-shortlist.ts` | One-off batch scripts; the shortlist was the 12-actor word filter. |
| `pickVoice` in `voice-takes.ts` | Switched providers silently; replaced by the voice lock. |
| v1 fields `appearance`, `personality`, five null reference slots, persona fields | See the contract. |

The 39 `casting.json` sidecar files on D: are now unread. They are left in place (the studio folder is not deleted from); list them for removal when the owner wants.

## Sample clip clipping

Mei Chen (55 clipped samples), Priya Shah (12) and Zynava P3 (6): the source WAV takes are clean (peaks -1.4, -1.6 and -3.3 dBFS). The clipping comes from encoding a hot take to AAC with no headroom. `scripts/sample-audio-headroom.ts` re-muxes the clip from its take at -3 dBFS peak and copies the video stream. On the copy the result has 0 clipped samples for all three and was saved as `sample_v2.mp4`, pending review. The takes those clips use are themselves still pending review.

## Wardrobe boards

30 outfits in 8 categories; every board is pending review (none owner-approved).

| Board | Defect | Status in the record |
|---|---|---|
| everyday-masculine | belt dropped | held; use everyday-masculine-knit |
| fitness-masculine | brand mark visible | held; use fitness-unisex |
| formal-tuxedo | two pairs of shoes | held; use formal-evening-suit |
| professional-masculine | two pairs of shoes | held; use professional-masculine-charcoal |
| everyday-feminine-dress | gold studs missing | limitation noted, not held |
| formal-evening, formal-gown | midi, not floor-length | limitation noted, not held |

Missing categories: historical and period dress, laboratory and medical (lab coat, scrubs), uniforms (police, fire, military, school), religious and ceremonial, children's wear. No boards were generated.

## Six-actor pilot: screen tests (prepared, not run)

Actors: Marcus Hayes, Katie Brennan, Zara Wilson, Erik Lindqvist, Lucía Moreno, Omar Haddad.

| Test | What it shows |
|---|---|
| 1. Turnaround hold | Identity across front, three-quarter, profile, back, full body from the master |
| 2. Talking to camera, 10 s | Lip sync, blinks, eye line, voice match |
| 3. Emotional range | Neutral, warm, concerned, determined, laughing on one line |
| 4. Listening and reaction | Two-shot reaction without speaking |
| 5. Movement | Walk in, sit, stand, turn (seated wardrobe drift is a known limitation for five of the six) |
| 6. Prop handling | Phone, cup, document |
| 7. Wardrobe change | Base wardrobe to one shared-wardrobe outfit, identity held |
| 8. Environment | Kitchen, office, outdoor daylight, low light |
| 9. Two-person scene | With another pilot actor: both anchored, no likeness bleed |

Fields recorded per test: actor id, test id, engine and model, recipe fingerprint, seed, reference files and hashes, prompt, voice id and lock fingerprint, output file and hash, duration, technical measurements (peak, clipped samples, word error rate, pace, frame defects found), identity-hold notes against the master, failure notes, reviewer, authority, decision and time. Results attach to the actor as samples or limitations; nothing is approved by the run.

## GPU and paid benchmark checklist (prepared, not run)

| Comparison | Local / paid | Criteria |
|---|---|---|
| Ideogram 4.6 vs Qwen-Image-Edit 2511 for reference stills | paid vs local | identity hold to the master, wardrobe fidelity, hands, text artefacts, prompt adherence, seconds per image, cost per image |
| LTX 2.5 vs MiniMax H3 for talking and action clips | local vs paid | lip sync, identity drift across the clip, eye and blink realism, motion naturalness, prop handling, artefacts, render time, cost per second |
| Gemini TTS vs local Qwen3-TTS voices | paid vs local | word error rate, pace, pitch stability, clipping and headroom, consistency across takes, licence, cost; the perceptual judgment is the owner's listening |

Same actors, lines, seeds and references for every engine. One GPU job at a time. Paid runs need the owner's authorization with a stated budget.

## Next steps that need authorization

1. Owner: confirm the delegated approvals and review the pending stills in `/actors/review`.
2. With the merge: run `npx tsx scripts/actors-migrate-v2.ts --apply` on the live library (writes a checkpoint first; rewrites the 123 JSON records; no media change). This overwrites records in the studio folder, so it needs the owner's go-ahead.
3. Then `npx tsx scripts/sample-audio-headroom.ts cast-mei-chen cast-priya-shah zynava-p3-presenter --apply` (CPU only; adds pending `sample_v2.mp4`).
4. GPU: the six-actor screen tests, then the local legs of the benchmark.
5. Paid: the Ideogram, MiniMax and Gemini legs, with a budget.
