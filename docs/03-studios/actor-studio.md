# Actor Studio

Status: IMPLEMENTED on branch `claude/project-thread-4fpkmo` (2026-12-11), record schema `studio.actor.v2`. The live library is still v1 until the migration below runs with the merge. Nothing here is owner approval.

## Architecture

Actor Studio is the single authority for a person's permanent identity. A production borrows the actor and adds its own character on top; it never edits the actor.

| Layer | Owns | File |
|---|---|---|
| Actor (permanent) | Identity (what the master shows), reference set, sample clip, voices, casting notes, limitations, retired assets, approvals | `_library/actors/<id>/actor.json` (`src/lib/actors/schema.ts`) |
| Production character | Character name and description, role, the voice locked for this production | `project.json` → `cast[]` (`src/lib/projects/schema.ts` `CastMemberSchema`) |
| Production wardrobe and scene | Wardrobe item per scene, scene master, continuity | project and scene records (unchanged) |

## Actor record (v2)

- `identity`: apparentAge, gender, ethnicity, face, hair, eyes, skin, build, height, distinguishing marks, baseWardrobe, promptIdentity. Visual facts only. No personality, qualification, occupation or experience.
- `casting`: formats (`FORMATS`), potentialRoles (fictional suggestions), direction, avoid, bestSettings, categories, tags.
- `limitations[]`: `{ref, kind, note, avoidUse}`. `ref` is `master`, `angle:<angle>`, `<pack>:<tile>`, `sample`, `voice:primary|local` or `identity`. `avoidUse: true` keeps that reference out of production and casting.
- `doNotPairWith[]`: actors who read as the same person; casting refuses both in one production.
- `retired[]`: assets taken out of the reference set, with file, hash and reason. The files stay on disk.
- Removed from v1: `appearance`, `personality`, the five null reference slots, the twelve face-and-hair detail crops, and the persona fields (`bio`, `vibe`, `why`, `goodFor`, `howToUse`, `bestFormats`, `profile`). The `casting.json` sidecar has no reader.

## Approvals

Every decision records `authority`: `owner`, `delegated` (with the delegation it was made under) or `automated`. Rules (`src/lib/quality/approval.ts`):

- An automated decision is never approval: it reads as pending review.
- Automation cannot approve or reject through `decide()`; a person decides.
- No route fills in a reviewer name. A delegated decision must name its delegation.
- A decision the owner made is final in the review queue.

States shown to a reviewer: generated (pending), automated check, awaiting owner review, owner-approved, delegated, rejected, superseded (a newer version or an earlier master).

Review queue: `/actors/review` (`src/lib/actors/review.ts`, `GET/POST /api/actors/review`). It lists masters, angles, every pack still, sample clips and both voices that need a person: pending, delegated not yet confirmed, automated, unrecorded, or changed since approval. Filters by kind, actor and reason; images, video and audio play in place.

## Evidence levels

`src/lib/actors/capabilities.ts`: demonstrated (approved video), still (approved image), provisional (exists, not approved), untested (nothing), limitation (an avoid-use limitation), failed (a person rejected it).

## Casting

`src/lib/projects/suggest/cast.ts`. Role-based: the roles come from the project; every eligible actor (approved master, not only by automation) is sent with an evidence brief. There is no word shortlist. The fallback without a model is labelled as a word match. The story is not limited by the cast.

## References

`src/lib/production/references.ts`. Every person in frame gets references; each actor's master is the anchor and their angles and stills carry their actor id (`<actorId>:<angle>`). A reference is offered only when a person approved it and no avoid-use limitation names it. When the model's image slots cannot hold a master for everyone in frame, the plan reports an `unanchored` conflict.

## Wardrobe

The shared wardrobe (30 outfits, 8 categories) and production wardrobe continuity are unchanged. `identity.baseWardrobe` is what the master wears and is used only when the scene sets no wardrobe. Board review: [actor-studio-v2/README.md](../08-checkpoints/actor-studio-v2/README.md#wardrobe-boards).

## Migration

`npx tsx scripts/actors-migrate-v2.ts` (dry run) then `--apply`. It reads `docs/08-checkpoints/actor-studio-v2/rehabilitation.json` (identity, formats, roles, direction, limitations from the 2026-12-11 audit) and `voice-measurements.json`, copies every record it changes to `_snapshots/actor-v2-<time>/`, validates all records before writing any, writes atomically, touches no media, and is repeatable. Run it on the live library only together with the merge: the app on master reads v1.

Source: `src/lib/actors/`, `src/app/actors/`, `src/app/api/actors/`. Storage: `D:\AI-Movie-Studio\_library\actors\<id>\`.
