FROM mcr.microsoft.com/playwright:v1.66.0-noble

WORKDIR /app

RUN apt-get update && apt-get install -y --no-install-recommends \
    ffmpeg \
    libsndfile1 \
    python3 \
    python3-pip \
    && pip3 install --no-cache-dir --break-system-packages numpy soundfile librosa \
    && rm -rf /var/lib/apt/lists/*

COPY package.json package-lock.json* /app/
RUN npm install --omit=dev

COPY studio /app/studio
COPY api /app/api

ENV PORT=3456 \
    OUT_DIR=/app/out \
    TTS_PROVIDER=mithi-tiny \
    TTS_VOICE=satvik \
    TTS_LANGUAGE=te

EXPOSE 3456

HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:3456/api/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"

CMD ["node", "studio/server.mjs"]
