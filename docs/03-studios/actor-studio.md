# Actor Studio

Status: IMPLEMENTED (Checkpoint 1). Not a substitute for owner approval of a portrait.

- Create a reusable actor (id, display name, appearance, personality).
- Generate a license-cleared Z-Image Turbo portrait via a fail-closed recipe.
- Preview, then owner approve or reject. Approved media is stored under the actor folder on D:.
- Associate a voice profile when Voice Studio has one (`references.voiceProfile`).

Source: `src/lib/actors/`, `src/app/actors/`, `src/app/api/actors/`. Recipe: `recipes/z-image-turbo-portrait/`. Storage: `D:\AI-Movie-Studio\_library\actors\<id>\`.

Avery Quinn (`zynava-presenter-01`) exists. Her portrait remains `pending_review` until the owner approves it. That pending status must not block unrelated engineering work.
