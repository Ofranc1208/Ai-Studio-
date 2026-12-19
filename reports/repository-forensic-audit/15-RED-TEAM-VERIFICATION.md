# 15 — Red-team verification

No P0 or P1 was confirmed. The suite was not mutated. No GPU job, paid call, or HTTP request was sent. The parent re-read the cited functions, then four challengers tried to move the severities.

## Challengers

| Focus | Agent | Result the parent accepted |
|---|---|---|
| GPU probes and `holdGpu` | [GPU challenge](e0bee1be-fab4-4cf3-830f-30269558b02f) | `AUD-011`, `AUD-032`, `AUD-084` stay P2. `AUD-079` lowered to P3. |
| Tests that copy or mock | [Test challenge](0481aa70-ac2a-4453-8536-c250f669da35) | `AUD-085`, `AUD-086`, `AUD-024`, `AUD-037` stay P3. |
| Overwrites | [Data-loss challenge](3cdc1ff2-aa9b-4146-95ce-c18ddc4faf55) | `AUD-074` is the only confirmed replacement of an existing file. `AUD-046` lowered to P3. |
| Paths and approval | [Path and approval challenge](6869ce3f-0e0c-4693-adcc-918b92146dad) | `AUD-080` lowered to P3. `AUD-078` and `AUD-068` stay P2. |

## Disagreements

| Claim | Parent decision |
|---|---|
| Raise `AUD-067` to P0 because one POST can write outside `D:\AI-Movie-Studio`. | **Rejected.** The join and the `mkdir` are confirmed in `paths.ts` and `store.ts`. A live request was not sent, so the router was not shown to deliver a traversable id. Stays P2. The fix is still Phase 0. |
| Lower `AUD-009` to P3 because a Zynava id with no subject is false on purpose. | **Rejected.** The brand-blind behavior is intentional and the comment says so. The P2 is the word list: `energy`, `pain`, `weight`, and similar tokens attach the health section to a non-health topic, and `PROFILES.md` still names `HEALTH_BRANDS`. |
| Lower `AUD-064` to P3 because the recording file is not deleted. | **Rejected.** The timeline can keep the previous take and shot approval after the narration changes. That is incorrect content. Stays P2. |

## Named findings

| ID | Sev | Demonstrated consequence | Not demonstrated |
|---|---|---|---|
| `AUD-011` | P2 | Curl failure looks like an idle queue, so a stale lock can be cleared. | A corrupted `project.json` from this path alone. |
| `AUD-084` | P2 | A thrown queue probe looks empty. Finish can start if VRAM still reads high. The test requires `{ freeVramMiB: 30000 }` on that path. | A start when VRAM cannot be read. Null VRAM still throws. |
| `AUD-085` | P3 | `simulateConfirm` is local. Removing the check in `confirmTopic` leaves the file green. | A product bug in `confirmStillValid`. |
| `AUD-086` | P3 | `assertQueueIdle` is mocked. Removing the call leaves the identity test green. | A broken identity verdict. |
| `AUD-024` | P3 | A quote that occurs in the excerpt keeps `support: "direct"`. The UI says a match is not proof. | `verified: true`. |
| `AUD-037` | P3 | The first list of an empty library writes starter `outfit.json` files as `pending_review`. | An overwrite of an outfit the owner already has. |
| `AUD-009` | P2 | Health rules follow a broad subject regex. | A brand-id switch that was supposed to exist in code. |

## Combinations

| Together | Effect |
|---|---|
| `AUD-011` + `AUD-084` | Two probes treat failure as idle. A voice take or a Finish can overlap a Comfy job the probe did not see. |
| `AUD-032` + a second writer | Same process: a second `generate` still throws. A `ugc ` or `pack ` owner under a direct holder does not. Two `writeProject` calls can drop one shot's update. |
| `AUD-074` | An unreadable topic history is replaced by an empty map plus one row. This is the clear data-loss case. |
| `AUD-019` | A body that includes the required `displayName` and `format`, and omits `shots` or `brandId`, saves the defaults (`shots: []`, `brandId: null`). A body with only a title fails before the write. |
| `AUD-064` + render | Old audio can play under a new script. |
| `AUD-078` + a later review | Replacing a scene image clears `experimental`. The new still is `pending_review`, not approved. A later ordinary review can accept it. |
| `AUD-068` | Advanced Generate clip skips the B1 benchmark id and seed 42. The clip is pending, not approved. |

No combination was shown to wipe the library, mark an asset approved by itself, or start a paid call.

## The other specialist topics

These were not given a second full-repo agent. Each one already has findings from the first twenty agents and the resume packs. Another pass would re-read the same lines.

| Topic | Where it is answered |
|---|---|
| Application architecture | `07`, `AUD-007`, `AUD-015` |
| Dependency cycles | `07`, `AUD-015` |
| Dead code and duplicates | `13`, `AUD-001`, `AUD-017`, `AUD-085` |
| LLM routing | `08`, `AUD-004`, `AUD-042` |
| Prompt conflicts | `04`, `08`, `AUD-008`, `AUD-058` |
| Master Brief | `08`. Dirty-tree test failures are separate. |
| Project persistence | `07`, `AUD-019`, `AUD-038`, `AUD-062` |
| Actor identity | `AUD-002`, `AUD-018`, `AUD-028` |
| Wardrobe | `AUD-003`, `AUD-037`, `AUD-047`, `AUD-048` |
| ComfyUI queue | `AUD-011`, `AUD-075`, `AUD-084` |
| GPU lock | `AUD-006`, `AUD-011`, `AUD-032` |
| Video pipelines | `AUD-016`, `AUD-068`, `AUD-072` |
| Blender | `07`, `AUD-039`, `AUD-040`, `AUD-041` |
| Error recovery | `11`, `AUD-020`, `AUD-050` |
| Test integrity | `12`, `AUD-085`, `AUD-086` |
| TypeScript contracts | Typecheck on the dirty tree. `AUD-015`. |
| API validation | `10`, `AUD-019`, `AUD-067`, `AUD-069` |
| Security and filesystem | `10` |
| Documentation | `03`, `04` |
| Performance | `11`, `AUD-021` |

## Reproduction limits

Workflow API JSON was read at the head only. Two long checkpoint documents were sampled. `.env.local` and the face PNG were not opened. That does not leave a known P0 unreviewed. It means a node deep in a recipe graph was not re-audited.
