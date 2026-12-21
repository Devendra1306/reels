import asyncio
import io
import os
import sys
import time
from contextlib import asynccontextmanager
from typing import Optional

import numpy as np
import psutil
import soundfile as sf
import torch
from fastapi import FastAPI, Header, HTTPException, Response
from pydantic import BaseModel, Field

MODEL_DIR = os.path.abspath(os.environ.get("TTS_MODEL_DIR", os.path.join(os.path.dirname(__file__), "..", "..", "models", "mithi-tiny")))
TTS_DEVICE = os.environ.get("TTS_DEVICE", "cpu")
TTS_THREADS = int(os.environ.get("TTS_THREADS", "2"))
TTS_CONCURRENCY = int(os.environ.get("TTS_CONCURRENCY", "1"))
TTS_QUEUE_MAX = int(os.environ.get("TTS_QUEUE_MAX", "8"))
TTS_API_KEY = os.environ.get("TTS_API_KEY", "").strip()
TTS_VOICE_DEFAULT = os.environ.get("TTS_VOICE", "satvik").strip() or "satvik"
TTS_LANG_DEFAULT = os.environ.get("TTS_LANGUAGE", "te").strip() or "te"
ALLOW_CHARVI = os.environ.get("TTS_ALLOW_CHARVI", "false").lower() == "true"

if MODEL_DIR not in sys.path:
    sys.path.insert(0, MODEL_DIR)

from run import Mithi  # noqa: E402

state = {
    "tts": None,
    "ready": False,
    "load_ms": 0.0,
    "active": 0,
    "queued": 0,
    "last_gen_ms": 0.0,
    "sem": None,
}


@asynccontextmanager
async def lifespan(_app: FastAPI):
    torch.set_num_threads(max(1, TTS_THREADS))
    t0 = time.perf_counter()
    state["tts"] = Mithi(model_dir=MODEL_DIR, device=TTS_DEVICE)
    state["load_ms"] = round((time.perf_counter() - t0) * 1000.0, 1)
    state["sem"] = asyncio.Semaphore(max(1, TTS_CONCURRENCY))
    state["ready"] = True
    yield
    state["ready"] = False
    state["tts"] = None


app = FastAPI(title="Mithi Tiny Telugu Male TTS Service", version="1.0.0", lifespan=lifespan)


class GenerateRequest(BaseModel):
    text: str = Field(..., min_length=1, max_length=1200)
    lang: str = Field(default=TTS_LANG_DEFAULT)
    voice: str = Field(default=TTS_VOICE_DEFAULT)
    gap: float = Field(default=0.15, ge=0.0, le=1.0)
    seed: Optional[int] = Field(default=0)


def _check_auth(x_tts_api_key: Optional[str], authorization: Optional[str]):
    if not TTS_API_KEY:
        return
    token = x_tts_api_key or ""
    if not token and authorization and authorization.lower().startswith("bearer "):
        token = authorization[7:].strip()
    if token != TTS_API_KEY:
        raise HTTPException(status_code=401, detail="Invalid TTS API key")


@app.get("/health")
def health():
    rss_mb = round(psutil.Process(os.getpid()).memory_info().rss / (1024 * 1024), 1)
    return {
        "ok": state["ready"],
        "ready": state["ready"],
        "model": "mithi-tiny",
        "modelDir": MODEL_DIR,
        "defaultVoice": TTS_VOICE_DEFAULT,
        "defaultLang": TTS_LANG_DEFAULT,
        "sampleRate": 24000,
        "device": TTS_DEVICE,
        "threads": TTS_THREADS,
        "concurrency": TTS_CONCURRENCY,
        "loadTimeMs": state["load_ms"],
        "lastGenerationMs": state["last_gen_ms"],
        "activeRequests": state["active"],
        "queuedRequests": state["queued"],
        "ramMb": rss_mb,
    }


@app.post("/generate")
async def generate(
    req: GenerateRequest,
    x_tts_api_key: Optional[str] = Header(default=None),
    authorization: Optional[str] = Header(default=None),
):
    _check_auth(x_tts_api_key, authorization)
    if not state["ready"] or state["tts"] is None:
        raise HTTPException(status_code=503, detail="Mithi Tiny model not loaded")

    voice = (req.voice or TTS_VOICE_DEFAULT).strip().lower()
    if voice == "charvi" and not ALLOW_CHARVI:
        raise HTTPException(status_code=403, detail="Charvi female voice is disabled; use Satvik (satvik)")
    if voice not in ("satvik", "charvi"):
        raise HTTPException(status_code=400, detail=f"Unsupported voice '{voice}'")

    lang = (req.lang or TTS_LANG_DEFAULT).strip().lower()
    if lang not in Mithi.LANGS:
        raise HTTPException(status_code=400, detail=f"Unsupported language '{lang}'")

    if state["queued"] >= TTS_QUEUE_MAX:
        raise HTTPException(status_code=429, detail="TTS inference queue full; retry shortly")

    state["queued"] += 1
    try:
        async with state["sem"]:
            state["queued"] -= 1
            state["active"] += 1
            try:
                t0 = time.perf_counter()

                def _run():
                    audio = state["tts"].synthesize(
                        req.text.strip(),
                        lang=lang,
                        voice=voice,
                        seed=req.seed,
                        gap=req.gap,
                    )
                    if not isinstance(audio, np.ndarray) or audio.size == 0:
                        raise RuntimeError("Empty audio waveform generated")
                    buf = io.BytesIO()
                    sf.write(buf, audio, 24000, format="WAV", subtype="PCM_16")
                    return buf.getvalue(), round(len(audio) / 24000.0, 3)

                wav_bytes, duration_sec = await asyncio.to_thread(_run)
                gen_ms = round((time.perf_counter() - t0) * 1000.0, 1)
                state["last_gen_ms"] = gen_ms
                return Response(
                    content=wav_bytes,
                    media_type="audio/wav",
                    headers={
                        "X-Duration-Seconds": str(duration_sec),
                        "X-Sample-Rate": "24000",
                        "X-Generation-Ms": str(gen_ms),
                        "X-Voice": voice,
                        "X-Language": lang,
                    },
                )
            finally:
                state["active"] -= 1
    except HTTPException:
        if state["queued"] > 0:
            state["queued"] -= 1
        raise
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Inference failed: {exc}")
