# @manacontentbro — AI Telugu Reel Studio

Automated 9:16 Telugu storytelling & documentary Reel production studio (`1080×1920`, `30 fps`, `-14 LUFS` MP4) with:
- **Global Topic Discovery (`studio/apify.mjs`, `studio/topics.mjs`)**: Apify Google Trends & YouTube Scrapers with 5-factor scoring, weighted random selection, and 30-day history.
- **Gemini Grounded Research & Answer-First Telugu Scriptwriter (`studio/gemini.mjs`, `studio/research.mjs`)**: Google Search grounding, fact verification, and 6-scene Telugu narration + Tenglish captions.
- **Multi-Agent Director (`studio/agents.mjs`, `studio/visual_director.mjs`, `studio/orchestrator.mjs`)**: Shared Visual Bible, topic-specific 2D/Rapier 3D scenes (`studio/scene_renderer.mjs`), and Automated QC Gate (`studio/qc.mjs`).
- **Audio & Voice (`studio/audio_fx.py`, `studio/synth_piper.py`)**: Piper Telugu (`te_IN-venkatesh-medium`) + Edge-TTS + Librosa RMS ducking & cut SFX + FFmpeg `-14 LUFS` mastering.
- **Web Studio (`studio/server.mjs`, `studio/public/index.html`)**: Live OKLCH 2-pane tabbed studio at `http://localhost:3456`.

## Setup
```bash
npm install
pip install piper-tts edge-tts librosa soundfile
# Optional external creative engines:
gh repo clone lemomo-ai/lemo-opuscar
gh repo clone Vincentwei1021/video-shotcraft
gh repo clone patch-gg/pixelfx
gh repo clone pmndrs/react-three-rapier
```

Copy `.env.example` to `.env` (or set environment variables) for `GEMINI_API_KEY` and `APIFY_TOKEN`, then run:
```bash
node studio/server.mjs
```
