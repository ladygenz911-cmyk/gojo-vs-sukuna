import { TIMELINE_SCENES, TOTAL_DURATION_SEC } from '../data/timelineData';

export function buildStandaloneRecreationHtml(): string {
  const safeScenesJson = JSON.stringify(
    TIMELINE_SCENES.map((s) => ({
      id: s.id,
      index: s.index,
      actTitle: s.actTitle,
      title: s.title,
      startSec: s.startSec,
      endSec: s.endSec,
      rendererId: s.rendererId,
      dominantColor: s.dominantColor,
      shakeLevel: s.shakeLevel,
      hasImpactFlash: s.hasImpactFlash,
      bpm: s.bpm,
      textAndDialogue: s.textAndDialogue,
    }))
  ).replace(/</g, '\\u003c');

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>Gojo vs Sukuna — Shinjuku VFX 60fps Recreation</title>
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body { background: #070709; color: #f4f4f5; font-family: system-ui, -apple-system, sans-serif; min-height: 100vh; display: flex; flex-direction: column; }
  header { display: flex; align-items: center; justify-content: space-between; padding: 14px 24px; border-bottom: 1px solid rgba(255,255,255,0.08); }
  .brand { font-weight: 700; font-size: 16px; letter-spacing: -0.01em; }
  .meta { font-size: 12px; color: #a1a1aa; font-variant-numeric: tabular-nums; }
  main { flex: 1; max-width: 1280px; width: 100%; margin: 0 auto; padding: 20px; display: flex; flex-direction: column; gap: 16px; }
  .stage-wrap { position: relative; width: 100%; background: #050507; border: 1px solid rgba(255,255,255,0.1); border-radius: 12px; overflow: hidden; display: flex; justify-content: center; }
  canvas { display: block; max-width: 100%; max-height: 68vh; aspect-ratio: 16 / 9; background: #050507; }
  .controls { display: flex; flex-wrap: wrap; align-items: center; gap: 10px; padding: 14px 16px; background: #111116; border: 1px solid rgba(255,255,255,0.08); border-radius: 12px; }
  button { background: #1f1f27; color: #f4f4f5; border: 1px solid rgba(255,255,255,0.1); padding: 8px 14px; border-radius: 8px; font-size: 13px; font-weight: 500; cursor: pointer; }
  button:hover { background: #2b2b36; }
  button.primary { background: #e11d48; border-color: #e11d48; color: #ffffff; }
  button.active { background: #0284c7; border-color: #38bdf8; color: #ffffff; }
  .scrubber { flex: 1; min-width: 220px; accent-color: #e11d48; }
  .scenes-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(220px, 1fr)); gap: 8px; max-height: 240px; overflow-y: auto; padding: 4px; }
  .scene-btn { text-align: left; display: flex; flex-direction: column; gap: 2px; padding: 10px 12px; }
  .scene-btn .t { font-size: 11px; color: #94a3b8; font-family: monospace; }
  .scene-btn .n { font-size: 13px; font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
</style>
</head>
<body>
<header>
  <span class="brand">Shinjuku VFX Studio — Standalone Engine</span>
  <span class="meta" id="hdr-meta">00:00.0 / 05:50.1 · 60fps</span>
</header>
<main>
  <div class="stage-wrap">
    <canvas id="stage" width="1280" height="720"></canvas>
  </div>
  <div class="controls">
    <button id="btn-play" class="primary">Play</button>
    <button id="btn-replay">Replay</button>
    <input id="scrubber" class="scrubber" type="range" min="0" max="${TOTAL_DURATION_SEC}" step="0.1" value="0" />
    <span class="meta" id="time-readout">00:00.0 / 05:50.1</span>
    <button id="btn-speed">Speed: 1x</button>
    <button id="btn-shake" class="active">Shake: On</button>
    <button id="btn-bw">Manga B&W: Off</button>
    <button id="btn-mute">Mute: Off</button>
  </div>
  <div class="scenes-grid" id="scenes-grid"></div>
</main>
<script>
(() => {
  const TOTAL = ${TOTAL_DURATION_SEC};
  const SCENES = ${safeScenesJson};
  const canvas = document.getElementById('stage');
  const ctx = canvas.getContext('2d');
  let currentTime = 0, playing = false, speed = 1, shakeOn = true, bwOn = false, muted = false;
  let lastTs = performance.now();

  // Web Audio Engine
  let actx = null, mgain = null, lastBeat = -1;
  function initAudio() {
    if (actx) { if (actx.state === 'suspended') actx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    actx = new AC();
    mgain = actx.createGain();
    mgain.gain.value = muted ? 0 : 0.6;
    mgain.connect(actx.destination);
  }
  function tickAudio(t, sc) {
    if (!playing || !actx || !mgain) return;
    const beatDur = 60 / (sc.bpm || 130);
    const bi = Math.floor(t / beatDur);
    if (bi === lastBeat) return;
    lastBeat = bi;
    if (t >= 298.5 && t < 301) return;
    const now = actx.currentTime;
    const osc = actx.createOscillator();
    const g = actx.createGain();
    osc.type = t < 300 ? 'sine' : 'triangle';
    osc.frequency.setValueAtTime(t < 300 ? 120 : 196, now);
    osc.frequency.exponentialRampToValueAtTime(42, now + 0.16);
    g.gain.setValueAtTime(t < 300 ? 0.45 : 0.14, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
    osc.connect(g); g.connect(mgain);
    osc.start(now); osc.stop(now + 0.22);
  }

  function seeded(n) { const x = Math.sin(n * 12.9898 + 78.233) * 43758.5453; return x - Math.floor(x); }
  function getScene(t) {
    for (let i = 0; i < SCENES.length; i++) {
      if (t >= SCENES[i].startSec && t < SCENES[i].endSec) return SCENES[i];
    }
    return SCENES[SCENES.length - 1];
  }
  function fmt(s) {
    const m = Math.floor(s / 60), r = s - m * 60, w = Math.floor(r), d = Math.floor((r - w) * 10);
    return String(m).padStart(2,'0') + ':' + String(w).padStart(2,'0') + '.' + d;
  }

  function render(t) {
    const w = canvas.width, h = canvas.height;
    const sc = getScene(t);
    const p = Math.max(0, Math.min(1, (t - sc.startSec) / Math.max(0.01, sc.endSec - sc.startSec)));
    ctx.save();
    if (shakeOn && sc.shakeLevel > 0.05) {
      const a = sc.shakeLevel * 12;
      ctx.translate((seeded(Math.floor(t*36))-0.5)*2*a, (seeded(Math.floor(t*36)+9)-0.5)*2*a);
    }
    const g = ctx.createRadialGradient(w/2, h/2, 20, w/2, h/2, w*0.75);
    g.addColorStop(0, sc.dominantColor);
    g.addColorStop(1, '#070709');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);

    // 3D Perspective Shinjuku Skyscrapers
    for (let i = 0; i < 6; i++) {
      const side = i < 3 ? -1 : 1;
      const depth = i % 3;
      const bw = w * (0.13 - depth * 0.02);
      const bh = h * (0.68 - depth * 0.1 + seeded(i + sc.index) * 0.15);
      const bx = side < 0 ? (depth * 0.11 + 0.02) * w : w - (depth * 0.11 + 0.02) * w - bw;
      const by = h - bh;
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(bx, by, bw, bh);
      ctx.fillStyle = '#050508';
      ctx.fillRect(side < 0 ? bx + bw - 14 : bx, by, 14, bh);
      ctx.strokeStyle = 'rgba(255,255,255,0.12)';
      ctx.strokeRect(bx, by, bw, bh);
      for (let r = 1; r < 8; r++) {
        ctx.fillStyle = seeded(i * 19 + r) > 0.35 ? 'rgba(186,230,253,0.32)' : 'rgba(148,163,184,0.12)';
        ctx.fillRect(bx + 10, by + r * (bh / 9), bw - 22, 4);
      }
    }

    // Center VFX Energy Core & Jagged Lightning
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const orbG = ctx.createRadialGradient(w/2, h*0.46, 8, w/2, h*0.46, 180 + p * 80);
    orbG.addColorStop(0, '#ffffff');
    orbG.addColorStop(0.35, sc.dominantColor);
    orbG.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = orbG;
    ctx.beginPath(); ctx.arc(w/2, h*0.46, 220, 0, Math.PI*2); ctx.fill();
    for (let l = 0; l < 6; l++) {
      const a = (l / 6) * Math.PI * 2 + t * 4;
      ctx.strokeStyle = sc.dominantColor;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(w/2, h*0.46);
      ctx.lineTo(w/2 + Math.cos(a) * 140 + (seeded(l + Math.floor(t*15)) - 0.5) * 40, h*0.46 + Math.sin(a) * 120);
      ctx.lineTo(w/2 + Math.cos(a) * 260, h*0.46 + Math.sin(a) * 220);
      ctx.stroke();
    }
    ctx.restore();

    // Sculpted Anime Fighter Silhouettes (Gojo Left & Sukuna Right)
    function drawFighter(fx, fy, rim, whiteTop, spikeColor) {
      ctx.save();
      ctx.translate(fx, fy);
      ctx.fillStyle = whiteTop ? '#f8fafc' : '#09090b';
      ctx.strokeStyle = rim;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(-36, -40); ctx.lineTo(36, -40); ctx.lineTo(24, 30); ctx.lineTo(-24, 30); ctx.closePath();
      ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#e2e8f0';
      ctx.beginPath();
      ctx.moveTo(-24, 30); ctx.lineTo(24, 30); ctx.lineTo(34, 110); ctx.lineTo(6, 110); ctx.lineTo(0, 56); ctx.lineTo(-6, 110); ctx.lineTo(-34, 110); ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#fde8d7';
      ctx.beginPath();
      ctx.moveTo(-18, -86); ctx.lineTo(18, -86); ctx.lineTo(16, -60); ctx.lineTo(0, -48); ctx.lineTo(-16, -60); ctx.closePath();
      ctx.fill();
      ctx.fillStyle = spikeColor;
      ctx.beginPath();
      ctx.moveTo(-22, -78); ctx.lineTo(-14, -112); ctx.lineTo(-4, -92); ctx.lineTo(4, -116); ctx.lineTo(14, -92); ctx.lineTo(22, -78); ctx.closePath();
      ctx.fill();
      ctx.fillStyle = rim;
      ctx.fillRect(-10, -73, 7, 4); ctx.fillRect(3, -73, 7, 4);
      ctx.restore();
    }
    drawFighter(w*0.33, h*0.64, '#38bdf8', false, '#f8fafc');
    drawFighter(w*0.67, h*0.64, '#ef4444', true, '#09090b');

    // Scene Title & Verbatim Text
    ctx.fillStyle = '#ffffff';
    ctx.font = '700 32px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(sc.title, w/2, h*0.14);
    if (sc.textAndDialogue && sc.textAndDialogue !== 'None') {
      ctx.font = '600 22px system-ui, sans-serif';
      ctx.fillText(sc.textAndDialogue, w/2, h*0.88, w*0.88);
    }

    if (bwOn) {
      ctx.globalCompositeOperation = 'saturation';
      ctx.fillStyle = '#000'; ctx.fillRect(0,0,w,h);
    }
    ctx.restore();

    document.getElementById('scrubber').value = String(t);
    document.getElementById('time-readout').textContent = fmt(t) + ' / ' + fmt(TOTAL);
    document.getElementById('hdr-meta').textContent = fmt(t) + ' / ' + fmt(TOTAL) + ' · ' + sc.actTitle;
  }

  function loop(now) {
    const dt = Math.min(0.1, (now - lastTs) / 1000);
    lastTs = now;
    if (playing) {
      currentTime += dt * speed;
      if (currentTime >= TOTAL) { currentTime = TOTAL; playing = false; document.getElementById('btn-play').textContent = 'Play'; }
      tickAudio(currentTime, getScene(currentTime));
    }
    render(currentTime);
    requestAnimationFrame(loop);
  }

  const grid = document.getElementById('scenes-grid');
  SCENES.forEach(sc => {
    const b = document.createElement('button');
    b.className = 'scene-btn';
    b.innerHTML = '<span class="t">' + fmt(sc.startSec) + ' – ' + fmt(sc.endSec) + '</span><span class="n">' + sc.index + '. ' + sc.title + '</span>';
    b.onclick = () => { initAudio(); currentTime = sc.startSec; playing = true; document.getElementById('btn-play').textContent = 'Pause'; };
    grid.appendChild(b);
  });

  document.getElementById('btn-play').onclick = () => {
    initAudio();
    if (currentTime >= TOTAL) currentTime = 0;
    playing = !playing;
    document.getElementById('btn-play').textContent = playing ? 'Pause' : 'Play';
  };
  document.getElementById('btn-replay').onclick = () => {
    initAudio(); currentTime = 0; lastBeat = -1; playing = true;
    document.getElementById('btn-play').textContent = 'Pause';
  };
  document.getElementById('scrubber').oninput = (e) => { currentTime = Number(e.target.value); lastBeat = -1; };
  document.getElementById('btn-speed').onclick = (e) => {
    speed = speed === 1 ? 1.5 : speed === 1.5 ? 0.5 : 1;
    e.target.textContent = 'Speed: ' + speed + 'x';
  };
  document.getElementById('btn-shake').onclick = (e) => {
    shakeOn = !shakeOn;
    e.target.textContent = 'Shake: ' + (shakeOn ? 'On' : 'Off');
    e.target.classList.toggle('active', shakeOn);
  };
  document.getElementById('btn-bw').onclick = (e) => {
    bwOn = !bwOn;
    e.target.textContent = 'Manga B&W: ' + (bwOn ? 'On' : 'Off');
    e.target.classList.toggle('active', bwOn);
  };
  document.getElementById('btn-mute').onclick = (e) => {
    initAudio(); muted = !muted;
    if (mgain && actx) mgain.gain.setTargetAtTime(muted ? 0 : 0.6, actx.currentTime, 0.02);
    e.target.textContent = 'Mute: ' + (muted ? 'On' : 'Off');
    e.target.classList.toggle('active', muted);
  };

  requestAnimationFrame(loop);
})();
</script>
</body>
</html>`;
}
