# Agents and optional APIs

- Optional OpenAI-powered help is **disabled by default**. It turns on only when `STUDIO_OPENAI_ENABLED=true` and a server-side key is present. Source: `src/lib/openai.ts`.
- Firebase is a potential future integration, not a current dependency.
- RepoBrain and Great Repos are used read-only. See [../07-research/REPOSITORIES.md](../07-research/REPOSITORIES.md).
- Paid generation services are out of scope. Gemini voice is deferred: [../07-research/DEFERRED.md](../07-research/DEFERRED.md).
