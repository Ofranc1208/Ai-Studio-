# Voice Studio

Status: IMPLEMENTED and tested 2026-12-01 (VERIFIED LOCALLY). Owner approval of the Avery Quinn profile is still pending.

## Engine

- Official model: `Qwen/Qwen3-TTS-12Hz-0.6B-CustomVoice` (Apache-2.0). Smallest CustomVoice variant that supports nine timbres and natural-language speaking instructions.
- Package: `qwen-tts` 0.1.1 in an isolated venv at `%LOCALAPPDATA%\AI-Production-Studio\runtimes\qwen3-tts\venv` (junctioned into the workspace `runtimes/` folder) (Python 3.12, PyTorch 2.14.1+cu130). ComfyUI's Python 3.13 / torch 2.12.1+cu130 was not modified.
- Flash-Attention was not installed on Windows; inference uses `sdpa`. First load used CUDA on the RTX 5090.
- Model cache: `runtimes\qwen3-tts\hf-cache` (~2.50 GB). Runtime tree including the venv is ~6.50 GB on C:.

## Features

Create a profile, enter a script, generate locally, preview in the browser, set speaking characteristics (`instruct`), save metadata, approve or reject, and link the profile to an actor.

Source: `src/lib/voices/`, `src/app/voices/`, `src/app/api/voices/`, `runtimes/qwen3-tts/generate.py`. Storage: `D:\AI-Movie-Studio\_library\voices\<id>\`.

Interchangeable providers (D-025): external WAVs (e.g. Google Gemini TTS) are imported verbatim into import-only profiles with provider, licence and usage rights per take; each take is approved individually. See [APPROVAL_GATES §4](../06-production/APPROVAL_GATES.md).

## Avery Quinn test (pending review)

Profile `avery-quinn-voice-01`, speaker Serena, language English, linked to `zynava-presenter-01` without changing her portrait approval.

| Take | Duration | Path |
|---|---|---|
| 1. "Hi, I'm Avery. I want to show you a simpler way to get through your morning." | 6.96 s | `...\take_01_2026-12-02T04-08-01.477Z.wav` |
| 2. "It takes about a minute, and you can do it without changing your whole routine." | 5.36 s | `...\take_02_2026-12-02T04-09-11.998Z.wav` |
| 3. "If you've been looking for something that just works, this is worth a try." | 4.72 s | `...\take_03_2026-12-02T04-09-45.039Z.wav` |

24 kHz WAV. Serena's listed native language is Chinese; English quality is for the owner to judge. No paid APIs were used. Gemini remains deferred: [../07-research/DEFERRED.md](../07-research/DEFERRED.md).

CP3b: speaker selection is now explicit (no Serena default), seeds and SHA-256 are recorded, and a male profile `avery-quinn-voice-02` (Aiden, seed 1234) exists for the male-presenting Avery Quinn portrait. Details: [VOICE_IDENTITY.md](VOICE_IDENTITY.md).
