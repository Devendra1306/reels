/**
 * Topic-Aware 2D Animated Scene Renderer
 * Renders distinct, animated 2D documentary worlds (Space/Black Holes, Honeybees/Nature,
 * Ancient Temple Architecture, Psychology/Brain, Science/Quantum, Tech/AI) driven by
 * each scene's `visualScenes[i].action`, `color_palette`, `environment`, and `objects`.
 */
export function buildTopicAwareHtml({
  watermark = '@manacontentbro',
  lemoStyle = 'shadow-puppet',
  transition = 'zoom-punch',
  pixelfx = 'weather/fireflies',
  physicsMode = 'auto',
  layoutMode = 'stage-presenter',
  scenes = [],
  visualScenes = [],
  visualBible = {},
  starts = [],
  ends = [],
  totalDuration = 30
}) {
  const captionsJson = JSON.stringify(scenes.map((s) => s.cap || ''));
  const startsJson = JSON.stringify(starts);
  const endsJson = JSON.stringify(ends);
  const vScenesJson = JSON.stringify(visualScenes);
  const world = visualBible.world || 'ancient_architecture';

  const styleFilter = (() => {
    if (['woodcut', 'engraving', 'ink-wash', 'archive-lighttable'].includes(lemoStyle)) return 'sepia(0.24) contrast(1.12) saturate(0.90)';
    if (['blueprint', 'hologram-hud', 'circuit-board', 'ascii-crt'].includes(lemoStyle)) return 'contrast(1.12) saturate(1.22)';
    if (['neon-tubes', 'scifi-toon', 'pop-art', 'risograph'].includes(lemoStyle)) return 'contrast(1.15) saturate(1.32)';
    if (['watercolor', 'paper-lantern', 'stained-glass', 'gilded-illumination'].includes(lemoStyle)) return 'saturate(1.16) brightness(1.03)';
    return 'contrast(1.06) saturate(1.1)';
  })();

  return `<!DOCTYPE html>
<html lang="te"><head><meta charset="UTF-8"/><style>
  *{box-sizing:border-box;margin:0;padding:0}
  html,body{width:1080px;height:1920px;overflow:hidden;background:#070910;font-family:'Segoe UI',sans-serif}
  #stage{position:relative;width:1080px;height:1920px;overflow:hidden;filter:${styleFilter}}
  #scene-canvas{position:absolute;inset:0;width:1080px;height:1920px;z-index:10;transform-origin:center center}
  #pixelfx-canvas{position:absolute;inset:0;width:1080px;height:1920px;z-index:48;pointer-events:none;mix-blend-mode:screen;opacity:0.65;image-rendering:pixelated}
  #vignette{position:absolute;inset:0;z-index:45;background:radial-gradient(circle at 50% 45%,transparent 48%,rgba(5,6,12,0.58) 100%)}
  #watermark{position:absolute;left:46px;top:46px;z-index:60;font-size:34px;font-weight:700;color:rgba(255,255,255,0.62);text-shadow:0 2px 10px rgba(0,0,0,0.85)}
  #scene-badge{position:absolute;right:46px;top:48px;z-index:60;font-family:Consolas,monospace;font-size:20px;font-weight:700;color:rgba(255,255,255,0.55);text-shadow:0 2px 8px rgba(0,0,0,0.8)}
  #caption-wrap{position:absolute;left:84px;right:84px;bottom:175px;z-index:60;text-align:center}
  #caption-text{font-size:42px;font-weight:800;line-height:1.38;color:#FFF;text-shadow:0 3px 8px rgba(0,0,0,0.98),0 0 18px rgba(0,0,0,0.9)}
  .w-active{color:#F59E0B}.w-done{color:#FFF}.w-next{color:rgba(255,255,255,0.82)}
</style></head><body>
  <div id="stage">
    <div id="watermark">${watermark}</div>
    <div id="scene-badge"></div>
    <canvas id="scene-canvas" width="1080" height="1920"></canvas>
    <div id="vignette"></div>
    <canvas id="pixelfx-canvas" width="180" height="320"></canvas>
    <div id="caption-wrap"><div id="caption-text"></div></div>
  </div>
  <script type="module">
    import { createFrame, clearFrame, createFx, composite } from '/pixelfx/core/index.js';
    let RAPIER = null;
    try {
      const rMod = await import('/rapier/rapier.mjs');
      RAPIER = rMod.default || rMod;
      if (RAPIER?.init) await RAPIER.init();
    } catch (e) {}

    let fxMod = null;
    try { fxMod = await import('/pixelfx/fx/${pixelfx}.js'); } catch (e) {}
    const fxCanvas = document.getElementById('pixelfx-canvas');
    const fxCtx = fxCanvas.getContext('2d');
    const fxFrame = createFrame(180, 320);
    const fxImg = new ImageData(180, 320);
    let fxInst = fxMod ? createFx(fxMod, { x: 90, y: 170 }) : null;
    let lastFxT = 0;

    const canvas = document.getElementById('scene-canvas');
    const ctx = canvas.getContext('2d');
    const TOTAL_DURATION = ${totalDuration};
    const SCENE_STARTS = ${startsJson};
    const SCENE_ENDS = ${endsJson};
    const CAPTIONS = ${captionsJson};
    const VSCENES = ${vScenesJson};
    const WORLD = ${JSON.stringify(world)};
    const TRANS_MODE = ${JSON.stringify(transition)};
    const PHYSICS_REQ = ${JSON.stringify(physicsMode)};
    const LAYOUT_MODE = ${JSON.stringify(layoutMode)};
    const SCENES_DATA = ${JSON.stringify(scenes.map((s) => ({ purpose: s.purpose || '', info: s.informationDelivered || '' })))};
    const resolvedPhysics = PHYSICS_REQ === 'auto'
      ? (WORLD === 'space' ? 'gravity-orbit' : (WORLD === 'ancient_architecture' || WORLD === 'ocean') ? 'buoyancy-float' : 'collision-burst')
      : PHYSICS_REQ;

    // Initialize deterministic Rapier 3D Physics World
    let rapierWorld = null;
    const rapierBodies = [];
    let lastPhysT = 0;
    function initRapier() {
      rapierBodies.length = 0;
      if (!RAPIER || resolvedPhysics === 'none') return;
      const gY = resolvedPhysics === 'gravity-orbit' ? 0.0 : resolvedPhysics === 'buoyancy-float' ? -1.8 : -4.5;
      rapierWorld = new RAPIER.World({ x: 0.0, y: gY, z: 0.0 });
      rapierWorld.timestep = 1 / 30;
      // Floor collider
      const floor = rapierWorld.createRigidBody(RAPIER.RigidBodyDesc.fixed().setTranslation(0, -6.5, 0));
      rapierWorld.createCollider(RAPIER.ColliderDesc.cuboid(10, 0.5, 5).setRestitution(0.85), floor);
      for (let i = 0; i < 14; i++) {
        const px = ((i * 1.7) % 7) - 3.5;
        const py = ((i * 1.3) % 6) - 2.0;
        const rb = rapierWorld.createRigidBody(
          RAPIER.RigidBodyDesc.dynamic()
            .setTranslation(px, py, 0)
            .setLinvel(Math.cos(i) * 1.8, Math.sin(i) * 1.4, 0)
            .setLinearDamping(resolvedPhysics === 'buoyancy-float' ? 1.2 : 0.15)
        );
        rapierWorld.createCollider(RAPIER.ColliderDesc.ball(0.28 + (i % 3) * 0.08).setRestitution(0.88), rb);
        rapierBodies.push({ rb, color: i % 2 === 0 ? '#FDE047' : '#38BDF8', r: 8 + (i % 3) * 4 });
      }
    }
    initRapier();
    const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));

    function drawStars(t, count, color = '#FFFBEB') {
      for (let i = 0; i < count; i++) {
        const x = ((i * 379 + 97) % 1060) + 10;
        const y = ((i * 613 + 53) % 1650) + 20;
        const r = 1.5 + (i % 4);
        ctx.globalAlpha = 0.35 + 0.6 * Math.abs(Math.sin(t * 2 + i));
        ctx.fillStyle = color;
        ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
      }
      ctx.globalAlpha = 1;
    }

    function drawBee(x, y, scale, t, angle = 0) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(angle);
      ctx.scale(scale, scale);
      const wingY = Math.sin(t * 42) * 10;
      // Wings
      ctx.fillStyle = 'rgba(255,255,255,0.78)';
      ctx.beginPath(); ctx.ellipse(-8, -22 + wingY * 0.4, 22, 12, -0.4, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(10, -22 - wingY * 0.4, 22, 12, 0.4, 0, Math.PI * 2); ctx.fill();
      // Body
      ctx.fillStyle = '#F59E0B';
      ctx.beginPath(); ctx.ellipse(0, 0, 32, 20, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#18181B';
      ctx.fillRect(-12, -18, 8, 36);
      ctx.fillRect(6, -16, 8, 32);
      ctx.beginPath(); ctx.arc(28, -2, 12, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }

    function drawHoneycomb(t, cx, cy) {
      const r = 52;
      for (let row = -5; row <= 5; row++) {
        for (let col = -4; col <= 4; col++) {
          const hx = cx + col * r * 1.65;
          const hy = cy + row * r * 1.45 + (col % 2 ? r * 0.72 : 0);
          const pulse = 0.72 + 0.28 * Math.sin(t * 2 + row + col);
          ctx.strokeStyle = '#92400E';
          ctx.lineWidth = 5;
          ctx.fillStyle = \`rgba(245, 158, 11, \${(0.38 * pulse).toFixed(2)})\`;
          ctx.beginPath();
          for (let k = 0; k < 6; k++) {
            const a = (Math.PI / 3) * k;
            const px = hx + r * Math.cos(a), py = hy + r * Math.sin(a);
            k === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py);
          }
          ctx.closePath(); ctx.fill(); ctx.stroke();
        }
      }
    }

    function drawFlower(x, y, color, t, idx) {
      const sway = Math.sin(t * 2 + idx) * 10;
      ctx.strokeStyle = '#15803D';
      ctx.lineWidth = 8;
      ctx.beginPath(); ctx.moveTo(x, 1920); ctx.quadraticCurveTo(x + sway, y + 180, x + sway, y); ctx.stroke();
      ctx.save();
      ctx.translate(x + sway, y);
      for (let p = 0; p < 6; p++) {
        ctx.rotate(Math.PI / 3);
        ctx.fillStyle = color;
        ctx.beginPath(); ctx.ellipse(0, -28, 16, 26, 0, 0, Math.PI * 2); ctx.fill();
      }
      ctx.fillStyle = '#FACC15';
      ctx.beginPath(); ctx.arc(0, 0, 16, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }

    function drawSpaceScene(action, t, localP) {
      const g = ctx.createLinearGradient(0, 0, 0, 1920);
      g.addColorStop(0, '#030510'); g.addColorStop(0.55, '#0F172A'); g.addColorStop(1, '#040714');
      ctx.fillStyle = g; ctx.fillRect(0, 0, 1080, 1920);
      drawStars(t, 75, '#E0F2FE');

      const cx = 540, cy = 780;
      if (action === 'star_collapse') {
        const r = 230 - localP * 85 + Math.sin(t * 9) * 12;
        const rg = ctx.createRadialGradient(cx, cy, 20, cx, cy, r * 1.8);
        rg.addColorStop(0, '#FEF08A'); rg.addColorStop(0.5, '#F97316'); rg.addColorStop(1, 'rgba(220,38,38,0)');
        ctx.fillStyle = rg; ctx.beginPath(); ctx.arc(cx, cy, r * 1.8, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#FB923C'; ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
      } else if (action === 'spacetime_warp') {
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.45)'; ctx.lineWidth = 3;
        for (let row = 0; row < 14; row++) {
          ctx.beginPath();
          for (let x = 40; x <= 1040; x += 40) {
            const yBase = 480 + row * 65;
            const d = Math.hypot(x - cx, yBase - cy);
            const dip = 220 * Math.exp(-(d * d) / (2 * 200 * 200));
            const y = yBase + dip;
            x === 40 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
          }
          ctx.stroke();
        }
        ctx.fillStyle = '#000'; ctx.beginPath(); ctx.arc(cx, cy, 90, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#F59E0B'; ctx.lineWidth = 6; ctx.stroke();
      } else if (action === 'galaxy_swirl') {
        for (let arm = 0; arm < 3; arm++) {
          for (let i = 0; i < 65; i++) {
            const a = arm * (Math.PI * 2 / 3) + i * 0.14 + t * 0.4;
            const dist = i * 7.5;
            ctx.fillStyle = i % 2 === 0 ? '#38BDF8' : '#FDE047';
            ctx.globalAlpha = 1 - i / 70;
            ctx.beginPath(); ctx.arc(cx + Math.cos(a) * dist, cy + Math.sin(a) * dist * 0.62, 5, 0, Math.PI * 2); ctx.fill();
          }
        }
        ctx.globalAlpha = 1;
        ctx.fillStyle = '#000'; ctx.beginPath(); ctx.arc(cx, cy, 70, 0, Math.PI * 2); ctx.fill();
      } else {
        // Black hole + swirling accretion disk + gravitational lensing
        const halo = ctx.createRadialGradient(cx, cy, 110, cx, cy, 380);
        halo.addColorStop(0, '#FDE047'); halo.addColorStop(0.35, '#F97316'); halo.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = halo; ctx.beginPath(); ctx.arc(cx, cy, 380, 0, Math.PI * 2); ctx.fill();
        // Relativistic jets
        ctx.fillStyle = 'rgba(56,189,248,0.28)';
        ctx.beginPath(); ctx.moveTo(cx - 25, cy); ctx.lineTo(cx - 90, 120); ctx.lineTo(cx + 90, 120); ctx.lineTo(cx + 25, cy); ctx.fill();
        ctx.beginPath(); ctx.moveTo(cx - 25, cy); ctx.lineTo(cx - 90, 1440); ctx.lineTo(cx + 90, 1440); ctx.lineTo(cx + 25, cy); ctx.fill();
        // Accretion rings
        ctx.save(); ctx.translate(cx, cy); ctx.rotate(0.18);
        for (let r = 150; r <= 340; r += 26) {
          ctx.strokeStyle = r < 230 ? '#FEF08A' : '#F97316';
          ctx.lineWidth = 10;
          ctx.beginPath(); ctx.ellipse(0, 0, r, r * 0.28, 0, t * 2, t * 2 + Math.PI * 1.6); ctx.stroke();
        }
        ctx.restore();
        ctx.fillStyle = '#000000'; ctx.beginPath(); ctx.arc(cx, cy, 128, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#FEF08A'; ctx.lineWidth = 5; ctx.stroke();
      }
    }

    function drawBeesScene(action, t, localP) {
      const g = ctx.createLinearGradient(0, 0, 0, 1920);
      g.addColorStop(0, '#0EA5E9'); g.addColorStop(0.55, '#FEF3C7'); g.addColorStop(1, '#15803D');
      ctx.fillStyle = g; ctx.fillRect(0, 0, 1080, 1920);

      if (action === 'hive_gather' || action === 'waggle_dance') {
        ctx.fillStyle = '#451A03'; ctx.fillRect(0, 0, 1080, 1920);
        drawHoneycomb(t, 540, 820);
        if (action === 'waggle_dance') {
          // Animated figure-8 waggle trail
          ctx.strokeStyle = '#FEF08A'; ctx.lineWidth = 8; ctx.setLineDash([16, 12]);
          ctx.beginPath();
          for (let a = 0; a <= Math.PI * 2; a += 0.1) {
            const x = 540 + 180 * Math.sin(a);
            const y = 800 + 120 * Math.sin(a * 2);
            a === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
          }
          ctx.stroke(); ctx.setLineDash([]);
          const bx = 540 + 180 * Math.sin(t * 3.2);
          const by = 800 + 120 * Math.sin(t * 6.4);
          drawBee(bx, by, 2.2, t, Math.cos(t * 3.2) * 0.4);
          drawBee(300, 620, 1.5, t, 0.3); drawBee(780, 980, 1.5, t, -0.4);
        } else {
          for (let i = 0; i < 6; i++) {
            const a = i * (Math.PI / 3) + Math.sin(t + i) * 0.1;
            drawBee(540 + Math.cos(a) * 210, 800 + Math.sin(a) * 180, 1.6, t, a + Math.PI);
          }
          drawBee(540, 800, 2.1, t, 0);
        }
      } else if (action === 'sun_angle_vector') {
        ctx.fillStyle = '#1E293B'; ctx.fillRect(0, 0, 1080, 1920);
        ctx.fillStyle = '#FACC15'; ctx.beginPath(); ctx.arc(820, 360, 110, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#38BDF8'; ctx.lineWidth = 6; ctx.setLineDash([14, 10]);
        ctx.beginPath(); ctx.moveTo(260, 1100); ctx.lineTo(820, 360); ctx.stroke();
        ctx.strokeStyle = '#F59E0B';
        ctx.beginPath(); ctx.moveTo(260, 1100); ctx.lineTo(840, 980); ctx.stroke(); ctx.setLineDash([]);
        ctx.fillStyle = '#D97706'; ctx.fillRect(190, 1040, 140, 160);
        drawBee(260 + localP * 520, 1100 - localP * 110, 1.8, t, -0.2);
      } else {
        // Meadow + Flowers + Flying Bees
        ctx.fillStyle = '#FACC15'; ctx.beginPath(); ctx.arc(860, 280, 95, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#166534'; ctx.fillRect(0, 1180, 1080, 740);
        const colors = ['#EC4899', '#F97316', '#A855F7', '#F43F5E', '#38BDF8'];
        for (let i = 0; i < 7; i++) drawFlower(140 + i * 135, 980 + (i % 3) * 75, colors[i % colors.length], t, i);
        for (let b = 0; b < 5; b++) {
          const bx = ((localP * 900 + b * 210) % 1160) - 40;
          const by = 540 + Math.sin(t * 3 + b * 1.4) * 140 + b * 75;
          drawBee(bx, by, 1.5, t, Math.cos(t * 3 + b) * 0.25);
        }
      }
    }

    function drawTempleScene(action, t, localP) {
      const g = ctx.createLinearGradient(0, 0, 0, 1920);
      g.addColorStop(0, '#1E110B'); g.addColorStop(0.55, '#5C2B16'); g.addColorStop(1, '#1A0E08');
      ctx.fillStyle = g; ctx.fillRect(0, 0, 1080, 1920);

      if (action === 'floating_brick') {
        ctx.fillStyle = '#0C4A6E'; ctx.fillRect(140, 780, 800, 420);
        ctx.strokeStyle = '#FDE68A'; ctx.lineWidth = 6; ctx.strokeRect(140, 780, 800, 420);
        // Water wave
        ctx.fillStyle = 'rgba(56, 189, 248, 0.55)';
        ctx.beginPath(); ctx.moveTo(140, 920);
        for (let x = 140; x <= 940; x += 20) ctx.lineTo(x, 920 + Math.sin(x * 0.02 + t * 4) * 14);
        ctx.lineTo(940, 1200); ctx.lineTo(140, 1200); ctx.closePath(); ctx.fill();
        // Floating Brick
        const bob = Math.sin(t * 3.5) * 16;
        ctx.save(); ctx.translate(540, 880 + bob); ctx.rotate(Math.cos(t * 2.5) * 0.05);
        ctx.fillStyle = '#D97706'; ctx.fillRect(-150, -55, 300, 110);
        ctx.strokeStyle = '#FEF08A'; ctx.lineWidth = 5; ctx.strokeRect(-150, -55, 300, 110);
        ctx.restore();
      } else if (action === 'seismic_sandbox') {
        // Underground cutaway layers
        ctx.fillStyle = '#78350F'; ctx.fillRect(100, 940, 880, 380);
        ctx.fillStyle = '#FDE68A'; ctx.fillRect(160, 980, 760, 260); // Sand layer
        // Seismic waves
        ctx.strokeStyle = '#EF4444'; ctx.lineWidth = 6;
        for (let w = 0; w < 3; w++) {
          const r = ((t * 180 + w * 110) % 340) + 40;
          ctx.globalAlpha = 1 - r / 380;
          ctx.beginPath(); ctx.arc(540, 1340, r, Math.PI, 0); ctx.stroke();
        }
        ctx.globalAlpha = 1;
        // Temple base resting safely on sand
        ctx.fillStyle = '#451A03'; ctx.fillRect(260, 560, 560, 420);
        ctx.fillStyle = '#92400E'; ctx.beginPath(); ctx.moveTo(290, 560); ctx.lineTo(540, 320); ctx.lineTo(790, 560); ctx.fill();
      } else {
        // Tiered Kakatiya Temple Vimana & Pillars
        ctx.fillStyle = '#451A03';
        ctx.fillRect(140, 920, 800, 540);
        for (let tier = 0; tier < 5; tier++) {
          const w = 680 - tier * 110, y = 840 - tier * 95;
          ctx.fillStyle = tier % 2 === 0 ? '#78350F' : '#92400E';
          ctx.fillRect(540 - w / 2, y, w, 85);
        }
        ctx.fillStyle = '#F59E0B'; ctx.beginPath(); ctx.arc(540, 340, 38, 0, Math.PI * 2); ctx.fill();
        // Glowing Diyas
        for (const dx of [260, 820]) {
          const fl = 45 + Math.sin(t * 14 + dx) * 8;
          const rg = ctx.createRadialGradient(dx, 1080, 5, dx, 1080, fl * 2.5);
          rg.addColorStop(0, '#FEF08A'); rg.addColorStop(1, 'rgba(245,158,11,0)');
          ctx.fillStyle = rg; ctx.beginPath(); ctx.arc(dx, 1080, fl * 2.5, 0, Math.PI * 2); ctx.fill();
        }
      }
    }

    function drawTechOrScience(world, action, t, localP) {
      ctx.fillStyle = world === 'psychology' ? '#0F172A' : '#070B14';
      ctx.fillRect(0, 0, 1080, 1920);
      drawStars(t, 40, '#38BDF8');

      // Animated Neural / Circuit / Quantum Nodes
      const nodes = [];
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2 + t * 0.35;
        const rad = 210 + (i % 3) * 95;
        nodes.push({ x: 540 + Math.cos(a) * rad, y: 780 + Math.sin(a) * rad });
      }
      ctx.strokeStyle = world === 'psychology' ? 'rgba(236,72,153,0.45)' : 'rgba(34,211,238,0.45)';
      ctx.lineWidth = 4;
      for (let i = 0; i < nodes.length; i++) {
        const n1 = nodes[i], n2 = nodes[(i + 3) % nodes.length];
        ctx.beginPath(); ctx.moveTo(n1.x, n1.y); ctx.lineTo(n2.x, n2.y); ctx.stroke();
      }
      for (let i = 0; i < nodes.length; i++) {
        const n = nodes[i];
        const pulse = 14 + Math.sin(t * 5 + i) * 6;
        ctx.fillStyle = i % 2 === 0 ? '#22D3EE' : '#F59E0B';
        ctx.beginPath(); ctx.arc(n.x, n.y, pulse, 0, Math.PI * 2); ctx.fill();
      }
      // Central Core
      ctx.fillStyle = '#FDE047';
      ctx.beginPath(); ctx.arc(540, 780, 52 + Math.sin(t * 4) * 10, 0, Math.PI * 2); ctx.fill();
    }

    function drawStageBackground(t) {
      // Dark warm studio wall + stage lights
      const wg = ctx.createLinearGradient(0, 0, 0, 1450);
      wg.addColorStop(0, '#1B110E'); wg.addColorStop(1, '#3B1F16');
      ctx.fillStyle = wg; ctx.fillRect(0, 0, 1080, 1450);
      // Warm stage floor with perspective planks
      const fg = ctx.createLinearGradient(0, 1420, 0, 1920);
      fg.addColorStop(0, '#92400E'); fg.addColorStop(1, '#451A03');
      ctx.fillStyle = fg; ctx.fillRect(0, 1420, 1080, 500);
      ctx.strokeStyle = 'rgba(254, 240, 138, 0.16)'; ctx.lineWidth = 3;
      for (let i = -6; i <= 6; i++) {
        ctx.beginPath(); ctx.moveTo(540 + i * 70, 1420); ctx.lineTo(540 + i * 180, 1920); ctx.stroke();
      }
      for (let y = 1480; y < 1920; y += 75) {
        ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(1080, y); ctx.stroke();
      }
    }

    function drawPresenter(t, activeIdx) {
      const px = 540, py = 1460;
      // Floor shadow
      ctx.fillStyle = 'rgba(0,0,0,0.42)';
      ctx.beginPath(); ctx.ellipse(px, 1690, 95, 22, 0, 0, Math.PI * 2); ctx.fill();
      // Legs
      ctx.strokeStyle = '#18181B'; ctx.lineWidth = 14; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(px - 28, py + 95); ctx.lineTo(px - 28, 1685); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(px + 28, py + 95); ctx.lineTo(px + 28, 1685); ctx.stroke();
      // Suit Torso
      ctx.fillStyle = '#1E3A8A';
      ctx.beginPath(); ctx.roundRect(px - 68, py - 25, 136, 135, 28); ctx.fill();
      ctx.strokeStyle = '#09090B'; ctx.lineWidth = 6; ctx.stroke();
      // Tie
      ctx.fillStyle = '#2DD4BF';
      ctx.beginPath(); ctx.moveTo(px - 10, py - 15); ctx.lineTo(px + 10, py - 15); ctx.lineTo(px + 14, py + 65); ctx.lineTo(px, py + 85); ctx.lineTo(px - 14, py + 65); ctx.closePath(); ctx.fill();
      // Animated gesturing arm
      const gesture = Math.sin(t * 5.2 + activeIdx) * 28;
      ctx.strokeStyle = '#1E3A8A'; ctx.lineWidth = 22;
      ctx.beginPath(); ctx.moveTo(px + 58, py + 5); ctx.quadraticCurveTo(px + 115, py + 15, px + 135, py - 35 + gesture); ctx.stroke();
      ctx.fillStyle = '#18181B'; ctx.beginPath(); ctx.arc(px + 135, py - 35 + gesture, 12, 0, Math.PI * 2); ctx.fill();
      // Head
      const bob = Math.sin(t * 3.2) * 5;
      ctx.fillStyle = '#F8FAFC';
      ctx.beginPath(); ctx.arc(px, py - 95 + bob, 78, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#09090B'; ctx.lineWidth = 6; ctx.stroke();
      // Hair
      ctx.fillStyle = '#18181B';
      ctx.beginPath(); ctx.arc(px, py - 115 + bob, 76, Math.PI, Math.PI * 2); ctx.fill();
      // Eyes (periodic blink)
      const blink = Math.abs(Math.sin(t * 1.1)) < 0.08 ? 2 : 9;
      ctx.fillStyle = '#18181B';
      ctx.beginPath(); ctx.ellipse(px - 26, py - 98 + bob, 10, blink, 0, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(px + 26, py - 98 + bob, 10, blink, 0, 0, Math.PI * 2); ctx.fill();
      // Talking mouth
      const mouthH = 4 + Math.abs(Math.sin(t * 13)) * 12;
      ctx.fillStyle = '#991B1B';
      ctx.beginPath(); ctx.ellipse(px, py - 62 + bob, 16, mouthH, 0, 0, Math.PI * 2); ctx.fill();
    }

    function drawCreamEndCard(t, localP) {
      ctx.fillStyle = '#FFFBEB';
      ctx.beginPath(); ctx.roundRect(140, 360, 800, 860, 32); ctx.fill();
      ctx.strokeStyle = '#18181B'; ctx.lineWidth = 6; ctx.stroke();
      ctx.fillStyle = '#F97316';
      ctx.beginPath(); ctx.arc(540, 490, 36, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#18181B'; ctx.font = 'bold 64px Segoe UI'; ctx.textAlign = 'center';
      ctx.fillText('@manacontentbro', 540, 620);
      ctx.fillStyle = '#4B5563'; ctx.font = '600 34px Segoe UI';
      ctx.fillText('Daily Verified Telugu Shorts', 540, 690);
      // Pill input box with typed CTA
      ctx.strokeStyle = '#18181B'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.roundRect(220, 770, 640, 96, 48); ctx.stroke();
      const kw = 'FOLLOW & SHARE';
      const typed = kw.slice(0, Math.max(1, Math.floor(localP * kw.length * 1.4)));
      ctx.fillStyle = '#18181B'; ctx.font = 'bold 36px Consolas'; ctx.textAlign = 'left';
      ctx.fillText(typed + (Math.floor(t * 4) % 2 === 0 ? '|' : ''), 270, 830);
      ctx.textAlign = 'center';
    }

    window.__SET_TIME__ = function(t) {
      t = clamp(t, 0, TOTAL_DURATION);
      let activeIdx = 0;
      for (let i = 0; i < SCENE_STARTS.length; i++) if (t >= SCENE_STARTS[i]) activeIdx = i;

      const dt = t - SCENE_STARTS[activeIdx];
      const dur = Math.max(0.1, SCENE_ENDS[activeIdx] - SCENE_STARTS[activeIdx]);
      const localP = clamp(dt / dur);
      const ease = 1 - Math.pow(1 - clamp(dt / 0.32), 3);

      const vs = VSCENES[activeIdx] || {};
      document.getElementById('scene-badge').textContent = \`SCENE \${activeIdx + 1}/6 · \${WORLD.toUpperCase()}\`;

      // Draw topic-specific 2D animated scene
      ctx.clearRect(0, 0, 1080, 1920);
      if (LAYOUT_MODE === 'stage-presenter') {
        drawStageBackground(t);
        if (activeIdx === 5) {
          drawCreamEndCard(t, localP);
        } else {
          // Framed rounded-rectangle display screen in center-top
          ctx.save();
          ctx.beginPath(); ctx.roundRect(90, 150, 900, 1060, 34); ctx.clip();
          ctx.translate(90, 150); ctx.scale(900 / 1080, 1060 / 1920);
          if (WORLD === 'space') drawSpaceScene(vs.action, t, localP);
          else if (WORLD === 'nature_bees') drawBeesScene(vs.action, t, localP);
          else if (WORLD === 'ancient_architecture') drawTempleScene(vs.action, t, localP);
          else drawTechOrScience(WORLD, vs.action, t, localP);
          ctx.restore();
          // Screen bezel + pill callout chips (inspired by f-020.jpg)
          ctx.strokeStyle = '#09090B'; ctx.lineWidth = 14;
          ctx.beginPath(); ctx.roundRect(90, 150, 900, 1060, 34); ctx.stroke();
          const objs = (vs.objects || [SCENES_DATA[activeIdx]?.purpose || 'FACT']).slice(0, 3);
          objs.forEach((lbl, idx) => {
            const px = 140 + idx * 270, py = 1110;
            ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
            ctx.beginPath(); ctx.roundRect(px, py, 245, 58, 29); ctx.fill();
            ctx.strokeStyle = idx === 0 ? '#FACC15' : idx === 1 ? '#F97316' : '#38BDF8';
            ctx.lineWidth = 4; ctx.stroke();
            ctx.fillStyle = '#FFFFFF'; ctx.font = 'bold 22px Segoe UI'; ctx.textAlign = 'center';
            ctx.fillText(String(lbl).toUpperCase().slice(0, 16), px + 122, py + 37);
          });
          // Cyan split-wipe handle on Scene 2 transition (inspired by f-006.jpg)
          if (activeIdx === 1 && localP < 0.45) {
            const sx = 90 + (localP / 0.45) * 900;
            ctx.strokeStyle = '#22D3EE'; ctx.lineWidth = 6;
            ctx.beginPath(); ctx.moveTo(sx, 150); ctx.lineTo(sx, 1210); ctx.stroke();
            ctx.fillStyle = '#FFFFFF'; ctx.beginPath(); ctx.arc(sx, 680, 34, 0, Math.PI * 2); ctx.fill();
            ctx.strokeStyle = '#22D3EE'; ctx.lineWidth = 5; ctx.stroke();
          }
          drawPresenter(t, activeIdx);
        }
      } else {
        if (WORLD === 'space') drawSpaceScene(vs.action, t, localP);
        else if (WORLD === 'nature_bees') drawBeesScene(vs.action, t, localP);
        else if (WORLD === 'ancient_architecture') drawTempleScene(vs.action, t, localP);
        else drawTechOrScience(WORLD, vs.action, t, localP);
      }

      // Step & draw deterministic Rapier 3D Physics particles
      if (rapierWorld && resolvedPhysics !== 'none') {
        if (t < lastPhysT) { initRapier(); lastPhysT = 0; }
        const steps = Math.min(10, Math.max(0, Math.round((t - lastPhysT) * 30)));
        for (let s = 0; s < steps; s++) {
          if (resolvedPhysics === 'gravity-orbit') {
            for (const b of rapierBodies) {
              const p = b.rb.translation();
              b.rb.applyImpulse({ x: -p.x * 0.04, y: -p.y * 0.04, z: 0 }, true);
            }
          } else if (resolvedPhysics === 'buoyancy-float') {
            for (const b of rapierBodies) {
              const p = b.rb.translation();
              if (p.y < 0) b.rb.applyImpulse({ x: 0, y: 0.14, z: 0 }, true);
            }
          }
          rapierWorld.step();
        }
        lastPhysT = t;
        for (const b of rapierBodies) {
          const p = b.rb.translation();
          const sx = 540 + p.x * 110;
          const sy = 820 - p.y * 110;
          ctx.globalAlpha = 0.52;
          ctx.fillStyle = b.color;
          ctx.beginPath(); ctx.arc(sx, sy, b.r, 0, Math.PI * 2); ctx.fill();
        }
        ctx.globalAlpha = 1;
      }

      // Shotcraft transition & camera motion
      const punch = (TRANS_MODE === 'zoom-punch' && activeIdx > 0) ? (1.14 - 0.14 * ease) : 1.0;
      canvas.style.opacity = TRANS_MODE === 'crossfade' ? ease.toFixed(3) : '1';
      canvas.style.clipPath = (TRANS_MODE === 'iris-wipe' && activeIdx > 0) ? \`circle(\${(ease * 130).toFixed(1)}% at 50% 50%)\` : 'none';
      const slideX = (TRANS_MODE === 'whip-slide' && activeIdx > 0) ? ((1 - ease) * 1080) : 0;
      canvas.style.transform = \`translateX(\${slideX.toFixed(1)}px) scale(\${((1 + 0.065 * localP) * punch).toFixed(4)})\`;

      // Word-by-word Tenglish captions
      const words = (CAPTIONS[activeIdx] || '').split(' ');
      const prog = clamp(dt / (dur * 0.92));
      const aw = Math.min(words.length - 1, Math.floor(prog * words.length));
      document.getElementById('caption-text').innerHTML = words.map((w, idx) =>
        idx === aw ? \`<span class="w-active">\${w}</span>\` : idx < aw ? \`<span class="w-done">\${w}</span>\` : \`<span class="w-next">\${w}</span>\`
      ).join(' ');

      // PixelFX deterministic step
      if (fxInst) {
        if (t < lastFxT) { fxInst = createFx(fxMod, { x: 90, y: 170 }); lastFxT = 0; }
        fxInst.update(Math.max(0.001, t - lastFxT));
        if (fxInst.done && fxInst.done()) fxInst = createFx(fxMod, { x: 90, y: 170 });
        lastFxT = t;
        clearFrame(fxFrame); fxInst.draw(fxFrame, 'back'); fxInst.draw(fxFrame, 'front');
        composite(fxFrame, fxImg.data, null); fxCtx.putImageData(fxImg, 0, 0);
      }
    };
    window.__SET_TIME__(0);
  </script>
</body></html>`;
}
