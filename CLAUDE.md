# CLAUDE.md

Read [AGENTS.md](AGENTS.md) first: it is the authority for standing rules, ports, paths, safety and the read order. This file only points there.

- Live coordination before editing: [docs/08-checkpoints/ENGINEERING_BOARD.md](docs/08-checkpoints/ENGINEERING_BOARD.md) §A–B (production writer, path claims, debt).
- Checkpoint and next action: [docs/CURRENT_STATE.md](docs/CURRENT_STATE.md). Code map and recipes: [docs/DEVELOPER_GUIDE.md](docs/DEVELOPER_GUIDE.md). YouTube Shorts: [src/lib/platforms/youtube-shorts/README.md](src/lib/platforms/youtube-shorts/README.md).
- Runtime creative instructions (sent to the Director, not to you): DIRECTOR_PROMPT, WRITER_PACK, PROFILES. Edit them only for creative changes, and keep brand rules in `## BRAND <id>` sections.
- Commands: `npm test`, `npm run typecheck`, `npm run lint`. Tests use the library fixture, never production D:.
- Never mark anything approved for the owner; an agent grade is not approval. One GPU job at a time. Do not read `.env` secrets.
