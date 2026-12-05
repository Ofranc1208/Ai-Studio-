# Startup

1. Do not start or restart ComfyUI unless the owner asked. If it is already running, leave it running.
2. From `C:\Users\oscar\OneDrive\Desktop\Projects\AI-Production-Studio`: `npm run dev`. Or double-click **AI Production Studio** on the desktop.
3. Open `http://127.0.0.1:5000` (`npm run dev` / desktop shortcut). Use `http://127.0.0.1:3000` only after `npm run build` + `npm start`.
4. Confirm System Health: engine reachable, recipe fingerprint OK, path table, history preservation root.
5. Optional standalone history watch if the app is not running: `npm run preserve-history:watch`.

Voice generation uses `runtimes\qwen3-tts\venv`, never ComfyUI's `.venv`.
