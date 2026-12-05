# Dev ports (3000 / 4000) — diagnosis and fix report

**Date:** 2026-12-03 (America/New_York)  
**Trigger:** Port 4000 / dev app reported not working (user: "Rockport").  
**Scope:** Operations and documentation; no application logic changes.

---

## 1. Executive summary

| Finding | Status now (verified) |
|---|---|
| **Port 4000** (`npm run dev`) | **Up** — `/` and `/api/health` return 200 |
| **Port 3000** (second dev / older session) | **Up** — same checks pass |
| **Root cause when 4000 was down** | Dev Node process **exited** (exit code 1, ~1h run); log shows normal traffic, no app crash — typical causes: closed terminal, machine sleep, manual stop, or IDE task end |
| **User-facing confusion** | **Docs** still told users to open **3000** while `package.json`, desktop launcher, and shortcut scripts use **4000** for `npm run dev` |
| **Production safety** | **Both servers running together** is allowed by OS but **unsafe** for D: writes and GPU (see architecture audit DEBT-001/002); use [ENGINEERING_BOARD.md](./ENGINEERING_BOARD.md) single **writer** row |

---

## 2. What was broken vs what was not

### Not broken (when port responds)

- Next.js app code paths checked: home, `/scenes`, `/api/health` on 4000 and 3000.
- ComfyUI was not re-tested in this pass (not required for “app won’t load”).

### Broken or misleading

| Issue | Severity | Fix |
|---|---|---|
| Port 4000 process not running | **Operational** | Run `npm run dev` from repo root; wait for “Ready”; open http://127.0.0.1:4000 |
| USER_GUIDE / README say 3000 for shortcut | **P2 doc** | Updated to 4000 (this change set) |
| DEVELOPER_GUIDE says dev on 3000 | **P2 doc** | Updated dual-port table |
| `eslint` scans `.next-4000` | **P2 tooling** | Ignore pattern added (DEBT-005) |
| Two dev servers + one D: library | **P1 ops** | **One writer** — see board §A; stop extra `node` dev if not needed |

---

## 3. Port matrix (source of truth)

| Entry point | Port | Command / script | Build dir |
|---|---|---|---|
| **`npm run dev`** | **4000** | `package.json` | `.next-4000` |
| Desktop shortcut | **4000** | `scripts/launch-studio.ps1` | starts `npm run dev` |
| **`npm start`** (production build) | **3000** | after `npm run build` | `.next` |
| Ad-hoc / legacy Grok session | **3000** | manual `next dev --port 3000` (not in package.json) | `.next` |

Do **not** remove either port without owner decision.

---

## 4. Fix procedures (owner / agent)

### 4.1 App will not load (connection refused)

1. `cd` to workspace (junction to `%LOCALAPPDATA%\AI-Production-Studio`).
2. `npm run dev` — expect http://127.0.0.1:4000.
3. If `EADDRINUSE`: another process holds 4000 — identify with `Get-NetTCPConnection -LocalPort 4000` or use 3000 session if intentional.
4. Start ComfyUI only when generating (shortcut script or Comfy Desktop).

### 4.2 “Wrong” port / old bookmarks

- **Default for daily use:** http://127.0.0.1:4000 (shortcut + `npm run dev`).
- **3000:** only if you deliberately started dev/build there; same app, different cache.

### 4.3 Two servers running (current machine state observed)

- **Safe:** one person browsing, tests, typecheck on the non-writer instance.
- **Unsafe:** storyboard, clip queues, generation, approvals that write `project.json` from **both** at once.
- **Action:** Pick one **writer** port on [ENGINEERING_BOARD.md](./ENGINEERING_BOARD.md); stop the other dev server unless you need it read-only.

### 4.4 Lint failures

- After fix: `npm run lint` should ignore `.next-4000/**`.
- Still do not lint-edit generated chunks.

---

## 5. Documentation updates (this fix batch)

| File | Change |
|---|---|
| `USER_GUIDE.md` | Shortcut opens **4000** |
| `README.md` | Dev URL **4000**; note **3000** for `npm start` |
| `DEVELOPER_GUIDE.md` | Dual-port dev in §1 and §10 |
| `docs/09-runbooks/STARTUP.md` | Dual-port startup |
| `eslint.config.mjs` | Ignore `.next-4000` |
| `ENGINEERING_BOARD.md` | DEBT-004/005 status; launcher note on port 4000 |

Historical checkpoints (UI verification on 3000) stay unchanged — they are evidence, not live instructions.

---

## 6. Remaining issues (not fixed in code)

| ID | Item |
|---|---|
| DEBT-001/002 | Cross-process `project.json` / GPU — mitigated by **single writer** only |
| QA-001/002 | Product readiness — see PRODUCT_MATURITY_AUDIT |
| Grok `locations/**` | In progress; not a port issue |

---

## 7. Verification performed

- HTTP 200: `127.0.0.1:4000/`, `:3000/`, `:4000/scenes`, `:3000/scenes`, `:4000/api/health`
- Listeners on 3000 and 4000 confirmed

---

*This report is operational truth as of the verification time; re-check ports if the app stops again.*