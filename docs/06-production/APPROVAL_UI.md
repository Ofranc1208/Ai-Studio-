# Approval UI (how to review)

Updated: 2026-12-03 · Status: IMPLEMENTED (dev: `http://127.0.0.1:4000`). The UI only calls the gate APIs in [APPROVAL_GATES.md](APPROVAL_GATES.md); every rule is enforced on the server, so a button can never approve something the API would refuse.

Every decision asks for a **Reviewer** name (remembered in this browser) and records it with the time and notes.

| Stage | Page | What you can do |
|---|---|---|
| Master actor reference | `/actors/<id>` | See the master portrait; click it to open the original at full resolution. Approve/reject while pending or invalidated (a changed portrait reads as invalidated). New masters are imported with `POST /api/actors/<id>/reference` (versioned `master_vN`, resets approval). |
| Scene image | `/scenes` → `/scenes/<id>` | Master (the exact file the still was made against) and scene side by side; click either for the original file. Metadata, sha256, workflow link, comparison evidence, history, live "usable downstream" status. Review form with the scene checks; approve/reject. **Request regeneration of this scene**: rejects this version, reserves the next version slot, starts no GPU job, touches no other scene. Experimental scenes show promotion requirements and a **Promote to production** button. |
| Dialogue audio | `/voices/<id>` | Each take has an audio player (listen at normal speed), its source (engine or import provider), live take status, and approve/reject. Profile approve/reject is above the takes. Import-only profiles (e.g. Google AI Studio WAVs) hide the generate button. |
| Clip | `/ugc/<id>` (also `/lab` for A/B) | Video player, source take, technical report, reproduction metadata, owner checks, approve/reject, re-run technical validation, live "approved for use in a production" status. Experimental clips show promotion requirements and **Promote to production**. |
| Final production | `/productions` → `/productions/<id>` | Render player (with link to the original file), segment list with live gate status, final checks, approve/reject. Experimental previews show "cannot be approved". |

Order of work: approve the master → for each scene, compare at full resolution, attach evidence (`POST /api/scenes/<id>/evidence`), approve or request regeneration → approve takes → render clips from approved inputs → review clips → assemble and register the render → final review.

Not in the UI (API only, by design for now): registering scenes and new scene versions (`POST /api/scenes`, `/api/scenes/<id>/image`), evidence upload, WAV import, master import, creating productions and registering renders. Dry-run any talking clip with `POST /api/ugc/plan` (same body as `POST /api/ugc`; runs the gate and returns the exact graph, no GPU).

Code: one review form for all stages, `src/components/review/review-panel.tsx` (+ `gate-status`, `request-form`, `decision-buttons`, `use-post`); the Lab clip form wraps it.
