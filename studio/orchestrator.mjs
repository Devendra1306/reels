import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { chromium } from '../node_modules/playwright-core/index.mjs';
import { STUDIO_DIR, DATA_DIR, JOBS_DIR, OUT_DIR, SHOTCRAFT_BGM_DIR, CHROME_EXECUTABLE_PATH } from './paths.mjs';
import { researchAgent, factCheckAgent } from './research.mjs';
import { runAgentPipeline } from './agents.mjs';
import { pickWeightedTopic, markTopicPublished } from './topics.mjs';
import { runQualityControl } from './qc.mjs';
import { isFictionalMode } from './story_quality.mjs';
import { buildTopicAwareVisualStoryboard } from './visual_director.mjs';
import { normalizeTenglishForTTS } from './tenglish_normalizer.mjs';
import { buildWordAlignments } from './voice_alignment.mjs';

const execFileAsync = promisify(execFile);

const JOBS_DB_PATH = path.join(DATA_DIR, 'jobs_db.json');

fs.mkdirSync(DATA_DIR, { recursive: true });
fs.mkdirSync(JOBS_DIR, { recursive: true });
fs.mkdirSync(OUT_DIR, { recursive: true });

const liveJobs = new Map();

function loadJobsDb() {
  if (!fs.existsSync(JOBS_DB_PATH)) return {};
  try { return JSON.parse(fs.readFileSync(JOBS_DB_PATH, 'utf8')); } catch { return {}; }
}

function persistJob(prod) {
  const db = loadJobsDb();
  db[prod.jobId] = {
    jobId: prod.jobId,
    status: prod.status,
    topic: prod.topic,
    research: prod.research,
    factCheck: prod.factCheck,
    visual: prod.visual,
    audio: prod.audio,
    timeline: prod.timeline,
    render: prod.render,
    qualityCheck: prod.qualityCheck,
    frame: prod.frame,
    totalFrames: prod.totalFrames,
    output: prod.output,
    filename: prod.filename,
    error: prod.error,
    logs: prod.logs
  };
  // Keep latest 50 jobs persisted
  const keys = Object.keys(db).slice(-50);
  const trimmed = {};
  for (const k of keys) trimmed[k] = db[k];
  fs.writeFileSync(JOBS_DB_PATH, JSON.stringify(trimmed, null, 2));
}

export function getJob(jobId) {
  return liveJobs.get(jobId) || loadJobsDb()[jobId] || null;
}

export function cancelJob(jobId) {
  const job = liveJobs.get(jobId);
  if (job && !['completed', 'failed', 'cancelled'].includes(job.status)) {
    job.cancelled = true;
    job.status = 'cancelled';
    job.logs.push(`[${new Date().toLocaleTimeString()}] Job cancelled by user.`);
    persistJob(job);
    return true;
  }
  return false;
}

function sanitizeSlug(str) {
  return (str || 'reel')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40) || 'reel';
}

export function createProductionRecord(jobId) {
  const prod = {
    jobId,
    status: 'queued',
    cancelled: false,
    topic: { title: '', category: '', globalCategory: '', source: '', country: '', url: '', interestScore: 0 },
    research: { claims: [], sources: [], epistemicType: 'general' },
    factCheck: { verifiedClaims: [], mythologyClaims: [], uncertainClaims: [], approvedClaims: [], passed: false },
    storyboard: { scenes: [] },
    visual: { lemoStyle: 'shadow-puppet', pixelfx: 'weather/fireflies', transition: 'zoom-punch', watermark: '@manacontentbro', visualBible: {} },
    audio: { voice: 'te-IN-MohanNeural', sound: 'tanpura', sfx: 'whoosh-impact' },
    timeline: { totalDuration: 0, starts: [], ends: [], fps: 30, totalFrames: 0 },
    render: { htmlUrl: '', outPath: '' },
    qualityCheck: { passed: false, checks: [], failedChecks: [] },
    frame: 0,
    totalFrames: 0,
    output: '',
    filename: '',
    error: '',
    logs: ['Production queued...']
  };
  liveJobs.set(jobId, prod);
  persistJob(prod);
  return prod;
}

export async function runProductionPipeline({ jobId, payload, topicBank, buildHtml, port }) {
  const prod = liveJobs.get(jobId) || createProductionRecord(jobId);
  const jobDir = path.join(JOBS_DIR, jobId);
  const framesDir = path.join(jobDir, 'frames');
  fs.mkdirSync(framesDir, { recursive: true });

  const log = (msg) => {
    prod.logs.push(`[${new Date().toLocaleTimeString()}] ${msg}`);
    persistJob(prod);
  };
  const checkCancelled = () => {
    if (prod.cancelled) throw new Error('Production cancelled');
  };

  try {
    // STAGE 1: TOPIC DISCOVERY (if autoDiscover or empty topic)
    let topicTitle = (payload.topic || '').trim();
    let category = payload.category || 'ancient';
    if (payload.autoDiscover || !topicTitle) {
      prod.status = 'discovering';
      log('Discovering global trending topic...');
      const picked = await pickWeightedTopic();
      topicTitle = picked.title;
      category = picked.studioCategory || 'facts';
      prod.topic = {
        title: picked.title,
        category,
        globalCategory: picked.globalCategory,
        source: picked.source,
        country: picked.country,
        url: picked.url,
        interestScore: picked.interestScore
      };
      log(`Selected topic: "${topicTitle}" (${picked.globalCategory}, score ${picked.interestScore})`);
    } else {
      prod.topic = { title: topicTitle, category, globalCategory: category, source: 'manual', country: 'Global', url: '', interestScore: 85 };
    }
    checkCancelled();

    const contentMode = payload.contentMode || (category === 'facts' || category === 'ancient' ? 'factual_explainer' : 'whatif_comedy');
    const fictional = isFictionalMode(contentMode);
    const hasApprovedScenes = Array.isArray(payload.scenes) && payload.scenes.length === 6 && payload.scenes.every((s) => (s.vo || '').trim().length > 5);

    let scenes;
    let plan = null;

    if (hasApprovedScenes) {
      // PHASE 9: Approved storyboard exists — preserve user edits, skip research & script regeneration
      scenes = payload.scenes.map((s, idx) => ({ ...s, index: idx }));
      const vStory = buildTopicAwareVisualStoryboard({ topic: topicTitle, category, scenes });
      const storyboardHash = crypto.createHash('sha256').update(JSON.stringify(scenes.map((s) => s.vo))).digest('hex').slice(0, 12);
      const scenePlanHash = crypto.createHash('sha256').update(JSON.stringify(payload.visualScenes || vStory.visualScenes)).digest('hex').slice(0, 12);
      prod.storyboard = {
        version: payload.storyboardVersion || `v_${storyboardHash}`,
        hashes: { narration: storyboardHash, scenePlan: scenePlanHash },
        scenes,
        visualScenes: Array.isArray(payload.visualScenes) && payload.visualScenes.length === 6 ? payload.visualScenes : vStory.visualScenes
      };
      prod.visual = {
        lemoStyle: payload.lemoStyle || 'scifi-toon',
        pixelfx: payload.pixelfx || 'weather/fireflies',
        transition: payload.transition || 'whip-slide',
        watermark: payload.watermark || '@manacontentbro',
        visualBible: payload.visualBible || vStory.visualBible
      };
      prod.audio = {
        voice: payload.voice || 'te-IN-MohanNeural',
        sound: payload.sound || 'cat-walk',
        sfx: payload.sfx || 'whoosh-impact'
      };
      log(`Preserved approved storyboard (${prod.storyboard.version}) — skipped script/research regeneration.`);
    } else {
      // STAGE 2: RESEARCH & FACT VERIFICATION (only for factual_explainer mode)
      if (!fictional) {
        prod.status = 'researching';
        log(`ResearchAgent gathering verified sources for "${topicTitle}"...`);
        prod.research = await researchAgent(topicTitle, prod.topic.globalCategory);
        checkCancelled();

        prod.status = 'verifying';
        log('FactCheckAgent verifying claims and filtering unsupported statements...');
        prod.factCheck = factCheckAgent(prod.research);
        log(`FactCheck passed: ${prod.factCheck.verifiedClaims.length} verified, ${prod.factCheck.mythologyClaims.length} traditional, ${prod.factCheck.uncertainClaims.length} filtered.`);
        checkCancelled();
      } else {
        log(`Fiction mode (${contentMode}) active — skipping factual documentary research.`);
      }

      // STAGE 3: STORYBOARD & VISUAL/EDIT/SOUND DIRECTION
      prod.status = 'storyboarding';
      plan = await runAgentPipeline({
        topic: topicTitle,
        category,
        contentMode,
        comedyIntensity: Number(payload.comedyIntensity || 4),
        absurdityLevel: Number(payload.absurdityLevel || 4),
        scientificRealism: Number(payload.scientificRealism || 1),
        durationTarget: Number(payload.durationTarget || 35),
        topicBank,
        research: prod.research,
        factCheck: prod.factCheck
      });

      prod.status = 'directing';
      scenes = plan.scenes;
      const storyboardHash = crypto.createHash('sha256').update(JSON.stringify(scenes.map((s) => s.vo))).digest('hex').slice(0, 12);
      prod.storyboard = {
        version: `v_${storyboardHash}`,
        hashes: { narration: storyboardHash },
        scenes,
        visualScenes: plan.visualScenes
      };
      prod.visual = {
        lemoStyle: payload.lemoStyle || plan.lemoStyle,
        pixelfx: payload.pixelfx || plan.pixelfx,
        transition: payload.transition || plan.transition,
        watermark: payload.watermark || '@manacontentbro',
        visualBible: plan.visualBible
      };
      prod.audio = {
        voice: payload.voice || plan.voice,
        sound: payload.sound || plan.sound,
        sfx: payload.sfx || plan.sfx
      };
      log(`Directed: ${prod.visual.lemoStyle} | ${prod.visual.transition} | ${prod.visual.pixelfx} | ${prod.audio.voice}`);
    }
    checkCancelled();

    // STAGE 4: VOICEOVER GENERATION & MASTER TIMELINE
    prod.status = 'generating_audio';
    log(`Generating Telugu voiceover (${prod.audio.voice}) for ${scenes.length} scenes...`);
    const durs = [];
    const voFiles = [];
    const isPiper = prod.audio.voice === 'piper-venkatesh';
    const piperModel = path.join(STUDIO_DIR, 'voices', 'te_IN-venkatesh-medium.onnx');
    const ext = isPiper ? 'wav' : 'mp3';

    for (let i = 0; i < scenes.length; i++) {
      checkCancelled();
      const voPath = path.join(jobDir, `vo-${i}.${ext}`);
      const norm = normalizeTenglishForTTS(scenes[i].vo || '', {
        personality: payload.voicePersonality || 'storyteller',
        voice: prod.audio.voice
      });
      if (isPiper) {
        await execFileAsync('python', [
          path.join(STUDIO_DIR, 'synth_piper.py'),
          '--model', piperModel,
          '--text', norm.ttsText,
          '--out', voPath
        ]);
      } else {
        await execFileAsync('edge-tts', [
          '--voice', prod.audio.voice,
          `--rate=${norm.rate}`,
          `--pitch=${norm.pitch}`,
          '--text', norm.ttsText,
          '--write-media', voPath
        ]);
      }
      const { stdout } = await execFileAsync('ffprobe', [
        '-v', 'error',
        '-show_entries', 'format=duration',
        '-of', 'default=noprint_wrappers=1:nokey=1',
        voPath
      ]);
      durs.push(parseFloat(stdout.trim()));
      voFiles.push(voPath);
    }

    const totalVo = durs.reduce((a, b) => a + b, 0);
    const totalDuration = Number((totalVo + 0.5).toFixed(3));
    const starts = [];
    const ends = [];
    let cur = 0;
    for (let i = 0; i < durs.length; i++) {
      starts.push(Number(cur.toFixed(3)));
      cur += durs[i];
      ends.push(Number((i === durs.length - 1 ? totalDuration : cur).toFixed(3)));
    }

    const FPS = 30;
    const totalFrames = Math.round(FPS * totalDuration);
    prod.timeline = { totalDuration, starts, ends, fps: FPS, totalFrames };
    prod.totalFrames = totalFrames;

    const concatTxt = path.join(jobDir, 'concat.txt');
    const syncedVo = path.join(jobDir, `voiceover-synced.${ext}`);
    fs.writeFileSync(concatTxt, voFiles.map((f) => `file '${f.replace(/\\/g, '/')}'`).join('\n'));
    await execFileAsync('ffmpeg', ['-y', '-f', 'concat', '-safe', '0', '-i', concatTxt, '-c', 'copy', syncedVo]);
    log(`Master timeline locked: ${totalDuration}s (${totalFrames} frames @ 30fps).`);
    checkCancelled();

    const wordAlignments = buildWordAlignments(scenes, starts, ends);

    // STAGE 5: COMPOSING VISUALS & FRAME RENDERING
    prod.status = 'composing_visuals';
    const htmlPath = path.join(jobDir, 'index.html');
    fs.writeFileSync(htmlPath, buildHtml({
      watermark: prod.visual.watermark,
      lemoStyle: prod.visual.lemoStyle,
      transition: prod.visual.transition,
      pixelfx: prod.visual.pixelfx,
      physicsMode: payload.physicsMode || 'none',
      layoutMode: payload.layoutMode || 'stage-presenter',
      scenes,
      scenePlans: scenes.map((s) => s.scenePlan).filter(Boolean),
      visualScenes: prod.storyboard.visualScenes || [],
      visualBible: prod.visual.visualBible || {},
      wordAlignments,
      ctaLine: payload.ctaLine || plan?.ctaLine || `Ilanti crazy What-If stories kosam @manacontentbro ni follow avvandi!`,
      starts,
      ends,
      totalDuration
    }));
    prod.render.htmlUrl = `http://localhost:${port}/jobs/${jobId}/index.html`;

    prod.status = 'rendering';
    log(`Rendering ${totalFrames} frames via headless Chrome...`);
    const launchOpts = {
      headless: true,
      args: ['--no-sandbox', '--disable-gpu-sandbox']
    };
    const resolvedChrome = CHROME_EXECUTABLE_PATH || (process.platform === 'win32' && fs.existsSync('C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe') ? 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe' : '');
    if (resolvedChrome) launchOpts.executablePath = resolvedChrome;
    const browser = await chromium.launch(launchOpts);
    try {
      const page = await browser.newPage({ viewport: { width: 1080, height: 1920 } });
      await page.goto(prod.render.htmlUrl, { waitUntil: 'networkidle' });
      for (let i = 0; i < totalFrames; i++) {
        checkCancelled();
        await page.evaluate((sec) => (window.renderAtTime || window.__SET_TIME__)(sec), i / FPS);
        await page.screenshot({ path: path.join(framesDir, `frame-${String(i).padStart(5, '0')}.png`), type: 'png' });
        prod.frame = i + 1;
        if (i % 30 === 0) persistJob(prod);
      }
    } finally {
      await browser.close();
    }
    checkCancelled();

    // Librosa audio mix + FFmpeg encode
    const outName = `${sanitizeSlug(topicTitle)}-${Date.now().toString().slice(-4)}.mp4`;
    const outPath = path.join(OUT_DIR, outName);
    prod.render.outPath = outPath;

    const bgmFile = path.join(SHOTCRAFT_BGM_DIR, `${prod.audio.sound}.mp3`);
    const bgmArg = fs.existsSync(bgmFile) ? bgmFile : prod.audio.sound;
    const mixedWav = path.join(jobDir, 'mixed-audio.wav');
    const cutsArg = starts.slice(1).join(',');

    log(`Mixing voiceover + Librosa RMS ducking + ${prod.audio.sfx} cut SFX...`);
    await execFileAsync('python', [
      path.join(STUDIO_DIR, 'audio_fx.py'),
      '--vo', syncedVo,
      '--cuts', cutsArg,
      '--duration', String(totalDuration),
      '--bgm', bgmArg,
      '--sfx', prod.audio.sfx,
      '--out', mixedWav
    ]);

    const encodeVideo = async () => {
      await execFileAsync('ffmpeg', [
        '-y',
        '-framerate', String(FPS),
        '-i', path.join(framesDir, 'frame-%05d.png'),
        '-i', mixedWav,
        '-af', 'loudnorm=I=-14:TP=-1.0:LRA=7',
        '-map', '0:v',
        '-map', '1:a',
        '-c:v', 'libx264',
        '-preset', 'medium',
        '-crf', '18',
        '-pix_fmt', 'yuv420p',
        '-c:a', 'aac',
        '-b:a', '192k',
        '-t', String(totalDuration),
        outPath
      ]);
    };

    await encodeVideo();

    // STAGE 6: AUTOMATED QUALITY CONTROL GATE (with targeted retry)
    prod.status = 'quality_check';
    log('Running Automated Quality Control (QC) checks...');
    let qc = await runQualityControl({
      mp4Path: outPath,
      expectedDuration: totalDuration,
      expectedFrames: totalFrames,
      actualFrames: prod.frame
    });

    if (!qc.passed) {
      log(`QC failed (${qc.failedChecks.map((c) => c.name).join(', ')}), retrying encode stage...`);
      await encodeVideo();
      qc = await runQualityControl({
        mp4Path: outPath,
        expectedDuration: totalDuration,
        expectedFrames: totalFrames,
        actualFrames: prod.frame
      });
    }

    prod.qualityCheck = qc;
    if (!qc.passed) {
      throw new Error(`QC gate failed: ${qc.failedChecks.map((c) => `${c.name} (${c.detail})`).join('; ')}`);
    }

    // Clean up temporary PNG frames on successful QC
    fs.rmSync(framesDir, { recursive: true, force: true });

    prod.status = 'completed';
    prod.output = `/out/${outName}`;
    prod.filename = outName;
    markTopicPublished(topicTitle, outName);
    log(`QC Passed! Completed ${outName}`);
    persistJob(prod);
  } catch (err) {
    if (!prod.cancelled) {
      prod.status = 'failed';
      prod.error = String(err.message || err);
      log(`Failed: ${prod.error}`);
    }
    persistJob(prod);
  }
}
