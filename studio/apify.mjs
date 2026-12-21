import fs from 'node:fs';
import path from 'node:path';

const APIFY_BASE = 'https://api.apify.com/v2';

export function getApifyConfig() {
  return {
    token: process.env.APIFY_TOKEN || '',
    googleTrendsActorId: process.env.APIFY_GOOGLE_TRENDS_ACTOR_ID || 'emastra~google-trends-scraper',
    youtubeActorId: process.env.APIFY_YOUTUBE_ACTOR_ID || 'streamers~youtube-scraper',
    timeoutMs: Number(process.env.APIFY_TIMEOUT_MS || 45000),
    localDatasets: [
      {
        source: 'google-trends',
        path: path.resolve('C:/Users/deven/Downloads/dataset_google-trends-scraper_2026-12-15_06-34-06-026.json')
      },
      {
        source: 'youtube',
        path: path.resolve('C:/Users/deven/Downloads/dataset_youtube-scraper_2026-12-15_06-38-01-621.json')
      }
    ]
  };
}

async function fetchWithTimeout(url, options = {}, timeoutMs = 15000, retries = 1) {
  let lastErr;
  for (let attempt = 0; attempt <= retries; attempt++) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), timeoutMs);
    try {
      const res = await fetch(url, { ...options, signal: ctrl.signal });
      clearTimeout(timer);
      if (!res.ok) {
        const text = await res.text().catch(() => '');
        throw new Error(`Apify HTTP ${res.status}: ${text.slice(0, 200)}`);
      }
      return await res.json();
    } catch (err) {
      clearTimeout(timer);
      lastErr = err;
      if (attempt < retries) await new Promise((r) => setTimeout(r, 800));
    }
  }
  throw lastErr;
}

/**
 * Runs an Apify Actor asynchronously, polls until completion, and returns dataset items.
 */
export async function runApifyActor(actorId, inputPayload, config = getApifyConfig()) {
  if (!config.token) {
    throw new Error('APIFY_TOKEN is not configured on the backend.');
  }

  const startUrl = `${APIFY_BASE}/acts/${encodeURIComponent(actorId)}/runs?token=${encodeURIComponent(config.token)}`;
  const runResp = await fetchWithTimeout(
    startUrl,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(inputPayload)
    },
    15000,
    1
  );

  const runData = runResp?.data;
  if (!runData?.id) throw new Error(`Failed to start Apify Actor ${actorId}`);

  const deadline = Date.now() + config.timeoutMs;
  let status = runData.status;
  let datasetId = runData.defaultDatasetId;

  while (Date.now() < deadline && !['SUCCEEDED', 'FAILED', 'ABORTED', 'TIMED-OUT'].includes(status)) {
    await new Promise((r) => setTimeout(r, 2000));
    const pollResp = await fetchWithTimeout(
      `${APIFY_BASE}/actor-runs/${runData.id}?token=${encodeURIComponent(config.token)}`,
      { method: 'GET' },
      10000,
      1
    );
    status = pollResp?.data?.status;
    datasetId = pollResp?.data?.defaultDatasetId || datasetId;
  }

  if (status !== 'SUCCEEDED') {
    throw new Error(`Apify Actor ${actorId} ended with status: ${status}`);
  }

  if (!datasetId) return [];
  const items = await fetchWithTimeout(
    `${APIFY_BASE}/datasets/${datasetId}/items?token=${encodeURIComponent(config.token)}&clean=true`,
    { method: 'GET' },
    15000,
    1
  );
  return Array.isArray(items) ? items : [];
}

/**
 * Fetches both Google Trends and YouTube datasets (live via Apify if APIFY_TOKEN is set,
 * or from configured local Apify dataset snapshots as fallback).
 */
export async function fetchApifyDatasets({ forceLive = false } = {}) {
  const cfg = getApifyConfig();
  const results = { googleTrends: [], youtube: [], mode: 'local-snapshot', warnings: [] };

  if (cfg.token) {
    results.mode = 'live-apify';
    try {
      results.googleTrends = await runApifyActor(cfg.googleTrendsActorId, {
        searchTerms: ['ancient mysteries', 'space discoveries', 'human psychology', 'ai breakthroughs'],
        isMultiple: true,
        timeRange: 'now 7-d'
      }, cfg);
    } catch (e) {
      results.warnings.push(`Google Trends Actor: ${e.message}`);
    }

    try {
      results.youtube = await runApifyActor(cfg.youtubeActorId, {
        searchQueries: ['unexplained history facts', 'mind blowing science', 'what if universe'],
        maxResults: 12
      }, cfg);
    } catch (e) {
      results.warnings.push(`YouTube Actor: ${e.message}`);
    }
    if (results.googleTrends.length || results.youtube.length) return results;
  } else if (forceLive) {
    results.warnings.push('APIFY_TOKEN not set in environment; using local Apify dataset snapshots + global curated pool.');
  }

  // Fallback to local Apify dataset JSON files
  for (const ds of cfg.localDatasets) {
    try {
      if (fs.existsSync(ds.path)) {
        const parsed = JSON.parse(fs.readFileSync(ds.path, 'utf8'));
        if (Array.isArray(parsed)) {
          if (ds.source === 'google-trends') results.googleTrends.push(...parsed);
          if (ds.source === 'youtube') results.youtube.push(...parsed);
        }
      }
    } catch (e) {
      results.warnings.push(`Local dataset (${ds.source}): ${e.message}`);
    }
  }

  return results;
}
