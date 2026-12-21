function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * Character-Driven 2D Comedy & Documentary Scene Renderer
 * Renders per-scene environments, recurring characters from Character Bible with facial expressions
 * & mouth animation, scene props, timestamp-synced Tenglish captions, and @manacontentbro CTA.
 */
export function buildTopicAwareHtml({
  watermark = '@manacontentbro',
  lemoStyle = 'scifi-toon',
  transition = 'whip-slide',
  pixelfx = 'weather/fireflies',
  physicsMode = 'none',
  layoutMode = 'stage-presenter',
  scenes = [],
  scenePlans = [],
  visualScenes = [],
  visualBible = {},
  wordAlignments = [],
  ctaLine = 'Ilanti crazy What-If stories kosam @manacontentbro ni follow avvandi!',
  starts = [],
  ends = [],
  totalDuration = 30
}) {
  const safeWatermark = escapeHtml(watermark);
  const captionsJson = JSON.stringify(scenes.map((s) => s.cap || ''));
  const startsJson = JSON.stringify(starts);
  const endsJson = JSON.stringify(ends);
  const plansJson = JSON.stringify(scenePlans.length ? scenePlans : visualScenes);
  const charsJson = JSON.stringify(visualBible.characters || []);
  const wordTimingsJson = JSON.stringify(wordAlignments);
  const ctaJson = JSON.stringify(ctaLine);
  const world = visualBible.world || 'street_chaos';

  const styleFilter = (() => {
    if (['woodcut', 'engraving', 'ink-wash', 'archive-lighttable'].includes(lemoStyle)) return 'sepia(0.24) contrast(1.12) saturate(0.90)';
    if (['blueprint', 'hologram-hud', 'circuit-board', 'ascii-crt'].includes(lemoStyle)) return 'contrast(1.12) saturate(1.22)';
    if (['neon-tubes', 'scifi-toon', 'pop-art', 'risograph'].includes(lemoStyle)) return 'contrast(1.12) saturate(1.25)';
    if (['watercolor', 'paper-lantern', 'stained-glass', 'gilded-illumination'].includes(lemoStyle)) return 'saturate(1.14) brightness(1.03)';
    return 'contrast(1.06) saturate(1.1)';
  })();

  return `<!DOCTYPE html>
<html lang="te"><head><meta charset="UTF-8"/><style>
  *{box-sizing:border-box;margin:0;padding:0}
  html,body{width:1080px;height:1920px;overflow:hidden;background:#070910;font-family:'Segoe UI',sans-serif}
  #stage{position:relative;width:1080px;height:1920px;overflow:hidden;filter:${styleFilter}}
  #scene-canvas{position:absolute;inset:0;width:1080px;height:1920px;z-index:10;transform-origin:center center}
  #pixelfx-canvas{position:absolute;inset:0;width:1080px;height:1920px;z-index:48;pointer-events:none;mix-blend-mode:screen;opacity:0.42;image-rendering:pixelated}
  #vignette{position:absolute;inset:0;z-index:45;background:radial-gradient(circle at 50% 45%,transparent 52%,rgba(5,6,12,0.52) 100%)}
  #watermark{position:absolute;left:46px;top:46px;z-index:60;font-size:34px;font-weight:800;color:rgba(255,255,255,0.78);text-shadow:0 2px 10px rgba(0,0,0,0.85)}
  #scene-badge{position:absolute;right:46px;top:48px;z-index:60;font-family:Consolas,monospace;font-size:20px;font-weight:700;color:rgba(255,255,255,0.58);text-shadow:0 2px 8px rgba(0,0,0,0.8)}
  #caption-wrap{position:absolute;left:76px;right:76px;bottom:170px;z-index:60;text-align:center}
  #caption-text{font-size:42px;font-weight:800;line-height:1.38;color:#FFF;text-shadow:0 3px 10px rgba(0,0,0,0.98),0 0 20px rgba(0,0,0,0.9)}
  .w-active{color:#F59E0B}.w-done{color:#FFF}.w-next{color:rgba(255,255,255,0.82)}
  #cta-banner{position:absolute;left:90px;right:90px;top:145px;z-index:65;background:rgba(15,23,42,0.88);border:2px solid #F59E0B;border-radius:18px;padding:16px 24px;text-align:center;font-size:28px;font-weight:800;color:#FDE047;opacity:0;transform:translateY(-16px)}
</style></head><body>
  <div id="stage">
    <div id="watermark">${safeWatermark}</div>
    <div id="scene-badge"></div>
    <div id="cta-banner"></div>
    <canvas id="scene-canvas" width="1080" height="1920"></canvas>
    <div id="vignette"></div>
    <canvas id="pixelfx-canvas" width="180" height="320"></canvas>
    <div id="caption-wrap"><div id="caption-text"></div></div>
  </div>
  <script type="module">
    let fxMod = null, createFrame, clearFrame, createFx, composite;
    try {
      const pfx = await import('/pixelfx/core/index.js');
      ({ createFrame, clearFrame, createFx, composite } = pfx);
      fxMod = await import('/pixelfx/fx/${pixelfx}.js');
    } catch (e) {}
    const fxCanvas = document.getElementById('pixelfx-canvas');
    const fxCtx = fxCanvas.getContext('2d');
    const fxFrame = createFrame ? createFrame(180, 320) : null;
    const fxImg = new ImageData(180, 320);
    let fxInst = (fxMod && createFx) ? createFx(fxMod, { x: 90, y: 170 }) : null;
    let lastFxT = 0;

    const canvas = document.getElementById('scene-canvas');
    const ctx = canvas.getContext('2d');
    const TOTAL_DURATION = ${totalDuration};
    const SCENE_STARTS = ${startsJson};
    const SCENE_ENDS = ${endsJson};
    const CAPTIONS = ${captionsJson};
    const PLANS = ${plansJson};
    const CHAR_BIBLE = ${charsJson};
    const WORD_TIMINGS = ${wordTimingsJson};
    const CTA_LINE = ${ctaJson};
    const WORLD = ${JSON.stringify(world)};
    const TRANS_MODE = ${JSON.stringify(transition)};
    const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));

    const ENV_PALETTES = {
      street_chaos: { sky: ['#1E293B', '#334155'], ground: '#475569', accent: '#F59E0B', kind: 'city' },
      home_living_room: { sky: ['#1F2937', '#374151'], ground: '#78350F', accent: '#FBBF24', kind: 'indoor' },
      college_classroom: { sky: ['#0F172A', '#1E3A8A'], ground: '#92400E', accent: '#38BDF8', kind: 'indoor' },
      office_desk: { sky: ['#090D16', '#1E293B'], ground: '#334155', accent: '#10B981', kind: 'indoor' },
      supermarket_market: { sky: ['#1E1B4B', '#312E81'], ground: '#57534E', accent: '#EC4899', kind: 'city' },
      alien_landing_andhra: { sky: ['#064E3B', '#0F172A'], ground: '#3F6212', accent: '#22D3EE', kind: 'outdoor' },
      space_cosmos: { sky: ['#050816', '#1E1B4B'], ground: '#0F172A', accent: '#F97316', kind: 'space' },
      tech_lab: { sky: ['#090A10', '#111827'], ground: '#1E293B', accent: '#22D3EE', kind: 'indoor' },
      forest_meadow: { sky: ['#064E3B', '#14532D'], ground: '#15803D', accent: '#FDE047', kind: 'outdoor' },
      ocean_depth: { sky: ['#042F2E', '#0F766E'], ground: '#115E59', accent: '#38BDF8', kind: 'ocean' },
      temple_courtyard: { sky: ['#1C1917', '#44403C'], ground: '#78350F', accent: '#F59E0B', kind: 'city' }
    };

    function drawEnvironment(envId, t) {
      const pal = ENV_PALETTES[envId] || ENV_PALETTES.street_chaos;
      const g = ctx.createLinearGradient(0, 0, 0, 1920);
      g.addColorStop(0, pal.sky[0]);
      g.addColorStop(1, pal.sky[1]);
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 1080, 1920);

      if (pal.kind === 'space') {
        for (let i = 0; i < 65; i++) {
          ctx.fillStyle = \`rgba(255,255,255,\${0.25 + 0.5 * Math.abs(Math.sin(t * 2 + i))})\`;
          ctx.beginPath();
          ctx.arc((i * 173) % 1080, (i * 257) % 1400, 1.5 + (i % 3), 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (pal.kind === 'city') {
        ctx.fillStyle = 'rgba(15,23,42,0.72)';
        for (let i = 0; i < 7; i++) {
          const h = 280 + ((i * 95) % 240);
          ctx.fillRect(i * 165, 1340 - h, 145, h);
          ctx.fillStyle = 'rgba(253,224,71,0.35)';
          for (let wy = 1340 - h + 30; wy < 1310; wy += 45) {
            ctx.fillRect(i * 165 + 22, wy, 24, 24);
            ctx.fillRect(i * 165 + 78, wy, 24, 24);
          }
          ctx.fillStyle = 'rgba(15,23,42,0.72)';
        }
      } else if (pal.kind === 'indoor') {
        ctx.fillStyle = 'rgba(255,255,255,0.05)';
        ctx.fillRect(110, 320, 860, 520);
        ctx.strokeStyle = 'rgba(255,255,255,0.12)';
        ctx.lineWidth = 4;
        ctx.strokeRect(110, 320, 860, 520);
      } else if (pal.kind === 'outdoor') {
        ctx.fillStyle = 'rgba(20,83,45,0.55)';
        for (let i = 0; i < 6; i++) {
          ctx.beginPath();
          ctx.arc(140 + i * 190, 1320, 140, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      ctx.fillStyle = pal.ground;
      ctx.fillRect(0, 1340, 1080, 580);
      ctx.fillStyle = 'rgba(255,255,255,0.08)';
      ctx.fillRect(0, 1340, 1080, 6);
    }

    function drawProp(propId, x, y, t) {
      ctx.save();
      ctx.translate(x, y);
      if (propId === 'smartphone') {
        ctx.fillStyle = '#0F172A'; ctx.fillRect(-32, -56, 64, 112);
        ctx.fillStyle = '#38BDF8'; ctx.fillRect(-26, -46, 52, 86);
      } else if (propId === 'battery_bar') {
        const pct = 0.25 + 0.65 * Math.abs(Math.sin(t * 2));
        ctx.strokeStyle = '#FFF'; ctx.lineWidth = 6; ctx.strokeRect(-70, -24, 140, 48);
        ctx.fillStyle = pct < 0.35 ? '#EF4444' : '#22C55E';
        ctx.fillRect(-62, -16, 124 * pct, 32);
      } else if (propId === 'money_tree' || propId === 'cash_bundle') {
        ctx.fillStyle = '#78350F'; ctx.fillRect(-16, 0, 32, 160);
        ctx.fillStyle = '#16A34A';
        ctx.beginPath(); ctx.arc(0, -40, 95, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#BBF7D0'; ctx.font = 'bold 34px sans-serif'; ctx.fillText('₹₹₹', -34, -30);
      } else if (propId === 'ufo_saucer') {
        ctx.translate(0, Math.sin(t * 3) * 18);
        ctx.fillStyle = '#94A3B8'; ctx.beginPath(); ctx.ellipse(0, 0, 110, 34, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#22D3EE'; ctx.beginPath(); ctx.arc(0, -18, 48, Math.PI, 0); ctx.fill();
      } else if (propId === 'giant_mosquito') {
        ctx.translate(Math.sin(t * 6) * 20, Math.cos(t * 7) * 16);
        ctx.fillStyle = '#EF4444'; ctx.beginPath(); ctx.ellipse(0, 0, 58, 28, -0.2, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#F8FAFC'; ctx.lineWidth = 5;
        ctx.beginPath(); ctx.moveTo(-50, 0); ctx.lineTo(-105, 18); ctx.stroke();
      } else if (propId === 'thought_bubble') {
        ctx.fillStyle = 'rgba(255,255,255,0.92)';
        ctx.beginPath(); ctx.ellipse(0, 0, 105, 58, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#0F172A'; ctx.font = 'bold 28px sans-serif'; ctx.fillText('?!', -16, 10);
      } else if (propId === 'exam_paper') {
        ctx.fillStyle = '#F8FAFC'; ctx.fillRect(-44, -56, 88, 112);
        ctx.fillStyle = '#EF4444'; ctx.font = 'bold 34px sans-serif'; ctx.fillText('0/100', -40, 12);
      } else if (propId === 'chai_cup') {
        ctx.fillStyle = '#FDE68A'; ctx.fillRect(-26, -24, 52, 48);
        ctx.fillStyle = '#92400E'; ctx.fillRect(-22, -20, 44, 14);
      }
      ctx.restore();
    }

    function drawCharacter(charDef, state, t, index) {
      const action = state?.action || 'talk';
      const expr = state?.expression || 'neutral';
      const basePos = state?.position || { x: index === 0 ? 360 : 720, y: 1200 };
      let dx = 0, dy = 0, rot = 0, scale = 1;

      if (action === 'run' || action === 'chase') {
        dx = Math.sin(t * 6 + index) * 75;
        dy = -Math.abs(Math.sin(t * 10)) * 28;
        rot = 0.08 * Math.sin(t * 8);
      } else if (action === 'jump') {
        dy = -Math.abs(Math.sin(t * 5)) * 110;
      } else if (action === 'float' || action === 'fly') {
        dy = -90 + Math.sin(t * 3 + index) * 40;
        rot = Math.sin(t * 2) * 0.12;
      } else if (action === 'panic' || action === 'shock') {
        dx = Math.sin(t * 28) * 9;
        scale = 1 + 0.04 * Math.sin(t * 14);
      } else if (action === 'laugh') {
        dy = Math.sin(t * 16) * 10;
      } else if (action === 'fall') {
        dy = ((t * 120) % 140);
        rot = 0.35;
      }

      ctx.save();
      ctx.translate(basePos.x + dx, basePos.y + dy);
      ctx.rotate(rot);
      ctx.scale(scale, scale);

      const mainColor = charDef?.color || '#F59E0B';
      const accent = charDef?.accentColor || '#1E293B';
      const species = charDef?.species || 'human';

      // Shadow
      ctx.fillStyle = 'rgba(0,0,0,0.35)';
      ctx.beginPath(); ctx.ellipse(0, 145, 72, 18, 0, 0, Math.PI * 2); ctx.fill();

      // Body
      ctx.fillStyle = mainColor;
      ctx.beginPath();
      if (species === 'insect') {
        ctx.ellipse(0, 20, 68, 44, 0, 0, Math.PI * 2);
      } else {
        ctx.roundRect(-52, -20, 104, 130, 28);
      }
      ctx.fill();

      // Legs
      ctx.strokeStyle = accent; ctx.lineWidth = 14; ctx.lineCap = 'round';
      const stride = (action === 'run' || action === 'walk' || action === 'chase') ? Math.sin(t * 14) * 28 : 0;
      ctx.beginPath(); ctx.moveTo(-24, 105); ctx.lineTo(-28 - stride, 145); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(24, 105); ctx.lineTo(28 + stride, 145); ctx.stroke();

      // Head
      ctx.fillStyle = species === 'human' ? '#FCD34D' : mainColor;
      ctx.beginPath(); ctx.arc(0, -76, 56, 0, Math.PI * 2); ctx.fill();

      // Species features
      if (species === 'animal') {
        ctx.fillStyle = accent;
        ctx.beginPath(); ctx.ellipse(-44, -95, 16, 36, 0.3, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.ellipse(44, -95, 16, 36, -0.3, 0, Math.PI * 2); ctx.fill();
      } else if (species === 'alien' || species === 'robot') {
        ctx.strokeStyle = '#22D3EE'; ctx.lineWidth = 6;
        ctx.beginPath(); ctx.moveTo(0, -132); ctx.lineTo(0, -165); ctx.stroke();
        ctx.fillStyle = '#22D3EE'; ctx.beginPath(); ctx.arc(0, -168, 10, 0, Math.PI * 2); ctx.fill();
      }

      // Eyes
      const eyeR = (expr === 'shocked' || expr === 'panicked') ? 13 : 9;
      ctx.fillStyle = '#FFF';
      ctx.beginPath(); ctx.arc(-20, -82, eyeR, 0, Math.PI * 2); ctx.arc(20, -82, eyeR, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#0F172A';
      ctx.beginPath(); ctx.arc(-20, -82, 5, 0, Math.PI * 2); ctx.arc(20, -82, 5, 0, Math.PI * 2); ctx.fill();

      // Animated talking / reaction mouth
      const mouthOpen = Math.abs(Math.sin(t * 14 + index)) * 12 + 4;
      ctx.fillStyle = '#991B1B';
      ctx.beginPath();
      if (expr === 'shocked' || expr === 'panicked') {
        ctx.ellipse(0, -48, 14, 18, 0, 0, Math.PI * 2);
      } else {
        ctx.ellipse(0, -48, 18, mouthOpen * 0.65, 0, 0, Math.PI * 2);
      }
      ctx.fill();

      // Name tag
      if (charDef?.name) {
        ctx.fillStyle = 'rgba(15,23,42,0.78)';
        ctx.fillRect(-58, -198, 116, 30);
        ctx.fillStyle = '#F8FAFC'; ctx.font = 'bold 18px sans-serif'; ctx.textAlign = 'center';
        ctx.fillText(charDef.name.slice(0, 12), 0, -177);
      }
      ctx.restore();
    }

    window.renderAtTime = (t) => {
      let sIdx = 0;
      for (let i = 0; i < SCENE_STARTS.length; i++) {
        if (t >= SCENE_STARTS[i] && t <= SCENE_ENDS[i]) { sIdx = i; break; }
      }
      const sDur = Math.max(0.5, (SCENE_ENDS[sIdx] || TOTAL_DURATION) - (SCENE_STARTS[sIdx] || 0));
      const localP = clamp((t - (SCENE_STARTS[sIdx] || 0)) / sDur);
      const plan = PLANS[sIdx] || {};
      const envId = plan.environmentId || plan.environment || WORLD;

      document.getElementById('scene-badge').textContent = \`SCENE \${sIdx + 1}/6\`;

      // Camera framing motion
      const framing = plan.cameraFraming || 'tracking';
      let camScale = 1 + localP * 0.06;
      if (framing === 'punch_in') camScale = 1.04 + Math.sin(localP * Math.PI) * 0.14;
      else if (framing === 'reaction_closeup') camScale = 1.15;
      canvas.style.transform = \`scale(\${camScale.toFixed(3)})\`;

      ctx.clearRect(0, 0, 1080, 1920);
      drawEnvironment(envId, t);

      // Draw props
      const props = plan.propIds || [];
      props.forEach((pid, pIdx) => drawProp(pid, 240 + pIdx * 310, 620 + (pIdx % 2) * 180, t));

      // Draw characters with Bible continuity
      const sceneChars = plan.characters || CHAR_BIBLE.map((c, idx) => ({ characterId: c.id, action: 'talk', expression: 'happy', position: { x: 340 + idx * 380, y: 1200 } }));
      sceneChars.forEach((sc, cIdx) => {
        const def = CHAR_BIBLE.find((b) => b.id === sc.characterId) || CHAR_BIBLE[cIdx] || { id: sc.characterId, name: 'Hero', species: 'human', color: '#F59E0B' };
        drawCharacter(def, sc, t, cIdx);
      });

      // PixelFX overlay
      if (fxInst && fxFrame && composite) {
        if (t < lastFxT) lastFxT = 0;
        const dt = Math.min(0.1, Math.max(0, t - lastFxT));
        lastFxT = t;
        if (dt > 0) fxInst.update(dt);
        clearFrame(fxFrame);
        fxInst.draw(fxFrame);
        composite(fxFrame, fxImg.data);
        fxCtx.putImageData(fxImg, 0, 0);
      }

      // Timestamp-based word highlighting
      const capEl = document.getElementById('caption-text');
      const timings = WORD_TIMINGS[sIdx];
      if (Array.isArray(timings) && timings.length) {
        capEl.innerHTML = timings.map((wt) => {
          const cls = t >= wt.start && t <= wt.end ? 'w-active' : (t > wt.end ? 'w-done' : 'w-next');
          return \`<span class="\${cls}">\${wt.word}</span>\`;
        }).join(' ');
      } else {
        const words = (CAPTIONS[sIdx] || '').split(/\\s+/).filter(Boolean);
        const active = Math.floor(localP * words.length);
        capEl.innerHTML = words.map((w, wi) => \`<span class="\${wi === active ? 'w-active' : wi < active ? 'w-done' : 'w-next'}">\${w}</span>\`).join(' ');
      }

      // @manacontentbro animated follow CTA on final beat
      const ctaEl = document.getElementById('cta-banner');
      if (sIdx === 5 && localP > 0.45) {
        ctaEl.textContent = CTA_LINE;
        ctaEl.style.opacity = '1';
        ctaEl.style.transform = 'translateY(0px)';
      } else {
        ctaEl.style.opacity = '0';
      }
    };
  </script>
</body></html>`;
}
