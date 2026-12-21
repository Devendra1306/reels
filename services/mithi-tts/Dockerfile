FROM python:3.12-slim

WORKDIR /app

RUN apt-get update && apt-get install -y --no-install-recommends \
    libsndfile1 \
    && rm -rf /var/lib/apt/lists/*

COPY services/mithi-tts/requirements.txt /app/requirements.txt
RUN pip install --no-cache-dir -r /app/requirements.txt \
    && python -m spacy download en_core_web_sm

COPY services/mithi-tts/api.py /app/api.py

ENV TTS_MODEL_DIR=/models/mithi-tiny \
    TTS_DEVICE=cpu \
    TTS_THREADS=2 \
    TTS_CONCURRENCY=1 \
    TTS_VOICE=satvik \
    TTS_LANGUAGE=te

EXPOSE 8001

HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD python -c "import urllib.request; urllib.request.urlopen('http://127.0.0.1:8001/health', timeout=3)" || exit 1

CMD ["uvicorn", "api:app", "--host", "0.0.0.0", "--port", "8001", "--workers", "1"]
