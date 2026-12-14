export function seededRandom(seed: number): number {
  const x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
}

export type CityCameraMode =
  | 'canyon_up'
  | 'aerial_spin'
  | 'street_level'
  | 'wall_run'
  | 'overpass_chase'
  | 'collapsing';

export interface CityscapeOptions {
  mode: CityCameraMode;
  progress: number;
  time: number;
  skyTop: string;
  skyBottom: string;
  buildingFront: string;
  buildingSide: string;
  windowGlow: string;
  fogColor?: string;
  tiltAngle?: number;
  slicedPurple?: boolean;
  sunsetRipple?: boolean;
}

interface Pt2 {
  x: number;
  y: number;
  z: number;
}

function projectPoint(
  x: number,
  y: number,
  z: number,
  camX: number,
  camY: number,
  camZ: number,
  pitch: number,
  yaw: number,
  fov: number,
  cx: number,
  cy: number
): Pt2 | null {
  const dx = x - camX;
  const dy = y - camY;
  const dz = z - camZ;

  // Yaw around Y
  const cosY = Math.cos(yaw);
  const sinY = Math.sin(yaw);
  const rx = dx * cosY - dz * sinY;
  const rz0 = dx * sinY + dz * cosY;

  // Pitch around X
  const cosP = Math.cos(pitch);
  const sinP = Math.sin(pitch);
  const ry = dy * cosP - rz0 * sinP;
  const rz = dy * sinP + rz0 * cosP;

  if (rz <= 2) return null;
  const scale = fov / rz;
  return {
    x: cx + rx * scale,
    y: cy - ry * scale,
    z: rz,
  };
}

function drawQuad(
  ctx: CanvasRenderingContext2D,
  p0: Pt2,
  p1: Pt2,
  p2: Pt2,
  p3: Pt2,
  fill: string | CanvasGradient,
  stroke?: string
): void {
  ctx.beginPath();
  ctx.moveTo(p0.x, p0.y);
  ctx.lineTo(p1.x, p1.y);
  ctx.lineTo(p2.x, p2.y);
  ctx.lineTo(p3.x, p3.y);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 1.2;
    ctx.stroke();
  }
}

export function draw3DCityscape(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  opts: CityscapeOptions
): void {
  const {
    mode,
    progress,
    time,
    skyTop,
    skyBottom,
    buildingFront,
    buildingSide,
    windowGlow,
    fogColor = skyBottom,
    tiltAngle = 0,
    slicedPurple = false,
  } = opts;

  const sky = ctx.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, skyTop);
  sky.addColorStop(1, skyBottom);
  ctx.fillStyle = sky;
  ctx.fillRect(-30, -30, w + 60, h + 60);

  const unit = Math.min(w, h) / 720;

  // Atmospheric cloud bands
  ctx.save();
  for (let i = 0; i < 6; i++) {
    const cy = h * (0.14 + i * 0.11);
    const cx = w * ((0.18 + i * 0.19 + progress * 0.05) % 1.2 - 0.1);
    const cg = ctx.createRadialGradient(cx, cy, 8, cx, cy, 240 * unit);
    cg.addColorStop(0, 'rgba(255,255,255,0.12)');
    cg.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = cg;
    ctx.beginPath();
    ctx.ellipse(cx, cy, 260 * unit, 65 * unit, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  ctx.save();
  if (tiltAngle !== 0) {
    ctx.translate(w / 2, h / 2);
    ctx.rotate(tiltAngle);
    ctx.translate(-w / 2, -h / 2);
  }

  // Camera rig per mode
  let camX = 0;
  let camY = 45;
  let camZ = -20 + progress * 40;
  let pitch = -0.18;
  let yaw = 0;
  const fov = Math.min(w, h) * 0.92;
  const cx = w / 2;
  let cy = h * 0.56;

  if (mode === 'canyon_up') {
    camY = 24;
    camZ = -35 + progress * 48;
    pitch = 0.28;
    cy = h * 0.68;
  } else if (mode === 'aerial_spin') {
    camX = Math.sin(progress * Math.PI * 1.2) * 35;
    camY = 260;
    camZ = -10;
    pitch = -1.12;
    yaw = progress * 0.95;
    cy = h * 0.48;
  } else if (mode === 'wall_run') {
    camX = -32 + progress * 140;
    camY = 110;
    camZ = -18;
    pitch = -0.05;
    yaw = -0.48;
    cy = h * 0.52;
  } else if (mode === 'overpass_chase') {
    camX = 0;
    camY = 28;
    camZ = -40 + progress * 140;
    pitch = -0.08;
    cy = h * 0.56;
  } else if (mode === 'collapsing') {
    camY = 38;
    camZ = -25 + progress * 35;
    pitch = 0.16;
    yaw = Math.sin(progress * 4) * 0.08;
    cy = h * 0.62;
  }

  // Ground asphalt grid for street/aerial/overpass
  if (mode !== 'wall_run') {
    const gGrad = ctx.createLinearGradient(0, h * 0.52, 0, h);
    gGrad.addColorStop(0, fogColor);
    gGrad.addColorStop(0.28, '#18181b');
    gGrad.addColorStop(1, '#09090b');
    ctx.fillStyle = gGrad;
    ctx.fillRect(-40, cy, w + 80, h - cy + 40);
  }

  // Generate 3D building prism catalog flanking central Shinjuku avenue
  interface Building3D {
    bx: number;
    bz: number;
    bw: number;
    bd: number;
    bh: number;
    idx: number;
    dist: number;
    tilt: number;
  }
  const buildings: Building3D[] = [];
  const rowCount = 7;
  for (let row = 0; row < rowCount; row++) {
    const bz = 24 + row * 46;
    const offsets = [-135, -72, 72, 135];
    offsets.forEach((bxBase, col) => {
      const idx = row * 4 + col;
      const bw = 34 + seededRandom(idx * 17 + 3) * 22;
      const bd = 32 + seededRandom(idx * 29 + 7) * 22;
      const bh = 115 + seededRandom(idx * 41 + 11) * 185;
      const bx = bxBase + (seededRandom(idx * 13) - 0.5) * 14;
      const collapseTilt =
        mode === 'collapsing'
          ? (col < 2 ? 1 : -1) * Math.max(0, progress - row * 0.06) * 0.42
          : 0;
      const dist = Math.hypot(bx - camX, bz - camZ);
      buildings.push({ bx, bz, bw, bd, bh, idx, dist, tilt: collapseTilt });
    });
  }

  // Depth sort back-to-front
  buildings.sort((a, b) => b.dist - a.dist);

  for (const b of buildings) {
    const hw = b.bw / 2;
    const hd = b.bd / 2;
    const leanX = Math.sin(b.tilt) * b.bh * 0.7;
    const dropY = mode === 'collapsing' ? Math.max(0, progress - 0.25) * 26 : 0;

    // 8 prism corners
    const corners = [
      { x: b.bx - hw, y: 0 - dropY, z: b.bz - hd }, // 0: front-left-bot
      { x: b.bx + hw, y: 0 - dropY, z: b.bz - hd }, // 1: front-right-bot
      { x: b.bx + hw + leanX, y: b.bh - dropY, z: b.bz - hd }, // 2: front-right-top
      { x: b.bx - hw + leanX, y: b.bh - dropY, z: b.bz - hd }, // 3: front-left-top
      { x: b.bx - hw, y: 0 - dropY, z: b.bz + hd }, // 4: back-left-bot
      { x: b.bx + hw, y: 0 - dropY, z: b.bz + hd }, // 5: back-right-bot
      { x: b.bx + hw + leanX, y: b.bh - dropY, z: b.bz + hd }, // 6: back-right-top
      { x: b.bx - hw + leanX, y: b.bh - dropY, z: b.bz + hd }, // 7: back-left-top
    ];

    const proj = corners.map((c) =>
      projectPoint(c.x, c.y, c.z, camX, camY, camZ, pitch, yaw, fov, cx, cy)
    );
    if (proj.some((p) => p === null)) continue;
    const P = proj as Pt2[];

    const rimStroke = slicedPurple ? 'rgba(232,121,249,0.5)' : 'rgba(255,255,255,0.14)';

    // Inner avenue-facing side wall
    if (b.bx < camX) {
      drawQuad(ctx, P[1], P[5], P[6], P[2], buildingSide, rimStroke);
    } else {
      drawQuad(ctx, P[4], P[0], P[3], P[7], buildingSide, rimStroke);
    }

    // Roof cap when looking down
    if (camY > b.bh * 0.7 || mode === 'aerial_spin') {
      drawQuad(ctx, P[3], P[2], P[6], P[7], '#334155', rimStroke);
      // Rooftop HVAC mechanical box
      const rx = (P[3].x + P[2].x + P[6].x + P[7].x) / 4;
      const ry = (P[3].y + P[2].y + P[6].y + P[7].y) / 4;
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(rx - 8 * unit, ry - 5 * unit, 16 * unit, 10 * unit);
    }

    // Front glass curtain-wall facade
    const fGrad = ctx.createLinearGradient(P[3].x, P[3].y, P[0].x, P[0].y);
    fGrad.addColorStop(0, buildingFront);
    fGrad.addColorStop(1, '#09090d');
    drawQuad(ctx, P[0], P[1], P[2], P[3], fGrad, rimStroke);

    // Architectural glass floor bands & lit office windows along front facade
    const bands = 8;
    for (let r = 1; r < bands; r++) {
      const t = r / bands;
      const lx = P[0].x + (P[3].x - P[0].x) * t;
      const ly = P[0].y + (P[3].y - P[0].y) * t;
      const rx = P[1].x + (P[2].x - P[1].x) * t;
      const ry = P[1].y + (P[2].y - P[1].y) * t;
      const lit = seededRandom(b.idx * 53 + r * 11) > 0.35;
      ctx.strokeStyle = lit ? windowGlow : 'rgba(148,163,184,0.16)';
      ctx.lineWidth = Math.max(1.2, (P[1].x - P[0].x) * 0.045);
      ctx.beginPath();
      ctx.moveTo(lx + (rx - lx) * 0.08, ly + (ry - ly) * 0.08);
      ctx.lineTo(rx - (rx - lx) * 0.08, ry - (ry - ly) * 0.08);
      ctx.stroke();
    }

    // Diagonal sky reflection glint across glass tower
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(P[0].x, P[0].y);
    ctx.lineTo(P[1].x, P[1].y);
    ctx.lineTo(P[2].x, P[2].y);
    ctx.lineTo(P[3].x, P[3].y);
    ctx.closePath();
    ctx.clip();
    ctx.fillStyle = 'rgba(255,255,255,0.06)';
    ctx.beginPath();
    ctx.moveTo(P[3].x, P[3].y);
    ctx.lineTo(P[2].x, P[3].y + (P[0].y - P[3].y) * 0.35);
    ctx.lineTo(P[2].x, P[3].y + (P[0].y - P[3].y) * 0.55);
    ctx.lineTo(P[3].x, P[3].y + (P[0].y - P[3].y) * 0.2);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // Rooftop antenna spire on tallest towers
    if (b.idx % 3 === 0) {
      const topMidX = (P[2].x + P[3].x) / 2;
      const topMidY = (P[2].y + P[3].y) / 2;
      ctx.strokeStyle = 'rgba(226,232,240,0.4)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(topMidX, topMidY);
      ctx.lineTo(topMidX, topMidY - 24 * unit);
      ctx.stroke();
    }

    // Hollow Purple laser slice plane
    if (slicedPurple && b.idx % 2 === 1) {
      ctx.strokeStyle = '#f0abfc';
      ctx.lineWidth = 3.5 * unit;
      ctx.beginPath();
      ctx.moveTo(P[0].x - 10, (P[0].y + P[3].y) * 0.48);
      ctx.lineTo(P[1].x + 10, (P[1].y + P[2].y) * 0.58);
      ctx.stroke();
    }
  }

  // Overpass roadway deck, guardrails & streetlamps in overpass_chase mode
  if (mode === 'overpass_chase') {
    const roadTopY = h * 0.62;
    ctx.fillStyle = '#27272a';
    ctx.beginPath();
    ctx.moveTo(w * 0.36, roadTopY);
    ctx.lineTo(w * 0.64, roadTopY);
    ctx.lineTo(w * 1.05, h);
    ctx.lineTo(-w * 0.05, h);
    ctx.closePath();
    ctx.fill();

    // Concrete bridge railings
    ctx.strokeStyle = '#52525b';
    ctx.lineWidth = 10 * unit;
    ctx.beginPath();
    ctx.moveTo(w * 0.36, roadTopY);
    ctx.lineTo(-w * 0.02, h);
    ctx.moveTo(w * 0.64, roadTopY);
    ctx.lineTo(w * 1.02, h);
    ctx.stroke();

    // Animated dashed yellow highway lines
    ctx.strokeStyle = '#eab308';
    for (let i = 0; i < 9; i++) {
      const t0 = ((i / 9 + time * 1.8) % 1);
      const t1 = Math.min(1, t0 + 0.055);
      const y0 = roadTopY + (h - roadTopY) * (t0 * t0);
      const y1 = roadTopY + (h - roadTopY) * (t1 * t1);
      ctx.lineWidth = (2 + t0 * 7) * unit;
      ctx.beginPath();
      ctx.moveTo(w / 2, y0);
      ctx.lineTo(w / 2, y1);
      ctx.stroke();
    }
  }

  ctx.restore();
}

export function drawPerspectiveSkyscrapers(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  opts: {
    progress: number;
    skyTop: string;
    skyBottom: string;
    buildingBase: string;
    windowGlow: string;
    tiltAngle?: number;
    collapsing?: boolean;
    slicedPurple?: boolean;
  }
): void {
  draw3DCityscape(ctx, w, h, {
    mode: opts.collapsing ? 'collapsing' : 'canyon_up',
    progress: opts.progress,
    time: opts.progress * 5,
    skyTop: opts.skyTop,
    skyBottom: opts.skyBottom,
    buildingFront: opts.buildingBase,
    buildingSide: '#09090f',
    windowGlow: opts.windowGlow,
    tiltAngle: opts.tiltAngle,
    slicedPurple: opts.slicedPurple,
  });
}

export function drawNeonMagicGrid(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  progress: number,
  time: number
): void {
  const unit = Math.min(w, h) / 720;
  // Perspective rooftop tile plane
  ctx.fillStyle = '#0f0720';
  ctx.fillRect(0, h * 0.45, w, h * 0.55);

  ctx.save();
  ctx.translate(w / 2, h * 0.68);
  ctx.scale(1, 0.44);

  // Outer glowing magenta ring
  ctx.strokeStyle = 'rgba(232,121,249,0.35)';
  ctx.lineWidth = 24 * unit;
  ctx.beginPath();
  ctx.arc(0, 0, 260 * unit, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = '#f0abfc';
  ctx.lineWidth = 5 * unit;
  ctx.beginPath();
  ctx.arc(0, 0, 260 * unit, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = '#a855f7';
  ctx.lineWidth = 3 * unit;
  ctx.beginPath();
  ctx.arc(0, 0, 175 * unit, 0, Math.PI * 2);
  ctx.stroke();

  // Rotating 8 neon diamond panels around circle (matching Utahime 00:40 frame)
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + progress * 0.9;
    ctx.save();
    ctx.rotate(a);
    ctx.strokeStyle = i % 2 === 0 ? '#e879f9' : '#c084fc';
    ctx.fillStyle = 'rgba(217, 70, 239, 0.16)';
    ctx.lineWidth = 4 * unit;
    ctx.beginPath();
    ctx.rect(195 * unit, -36 * unit, 95 * unit, 72 * unit);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();

  // Tall vertical magenta energy ribbons soaring into sky
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const beams = [-0.26, -0.14, 0, 0.14, 0.26];
  beams.forEach((bx, idx) => {
    const x = w / 2 + bx * w + Math.sin(time * 2 + idx) * 6 * unit;
    const bw = (10 + (idx === 2 ? 12 : 0)) * unit;
    const g = ctx.createLinearGradient(x, 0, x, h * 0.72);
    g.addColorStop(0, 'rgba(217,70,239,0)');
    g.addColorStop(0.5, 'rgba(232,121,249,0.55)');
    g.addColorStop(1, 'rgba(255,255,255,0.85)');
    ctx.fillStyle = g;
    ctx.fillRect(x - bw / 2, 0, bw, h * 0.72);
  });
  ctx.restore();
}

export function drawJujutsuHighCourtyard(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  progress: number
): void {
  const unit = Math.min(w, h) / 720;
  // Warm afternoon courtyard stone pavement & grass trim
  const ground = ctx.createLinearGradient(0, 0, 0, h);
  ground.addColorStop(0, '#1e3a2f');
  ground.addColorStop(0.35, '#a8a29e');
  ground.addColorStop(1, '#d6d3d1');
  ctx.fillStyle = ground;
  ctx.fillRect(0, 0, w, h);

  // Diagonal paved stone walkway
  ctx.fillStyle = '#e7e5e4';
  ctx.beginPath();
  ctx.moveTo(w * 0.1, h);
  ctx.lineTo(w * 0.42, 0);
  ctx.lineTo(w * 0.66, 0);
  ctx.lineTo(w * 0.88, h);
  ctx.closePath();
  ctx.fill();

  // Traditional tiled kawara temple pavilions left & right
  const drawPavilion = (px: number, py: number, pw: number, ph: number) => {
    // Timber wall
    ctx.fillStyle = '#44403c';
    ctx.fillRect(px + pw * 0.08, py + ph * 0.3, pw * 0.84, ph * 0.7);
    // Shoji doors
    ctx.fillStyle = '#d6d3d1';
    for (let i = 0; i < 4; i++) {
      ctx.fillRect(px + pw * (0.16 + i * 0.18), py + ph * 0.42, pw * 0.13, ph * 0.45);
    }
    // Pitched curved dark slate tile roof
    ctx.fillStyle = '#1c1917';
    ctx.strokeStyle = '#57534e';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(px - pw * 0.06, py + ph * 0.42);
    ctx.quadraticCurveTo(px + pw * 0.5, py - ph * 0.15, px + pw * 1.06, py + ph * 0.42);
    ctx.lineTo(px + pw * 0.94, py + ph * 0.52);
    ctx.lineTo(px + pw * 0.06, py + ph * 0.52);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Ribbed roof tile lines
    ctx.strokeStyle = 'rgba(255,255,255,0.1)';
    ctx.lineWidth = 1.2;
    for (let r = 1; r < 9; r++) {
      const rx = px + (pw * r) / 9;
      ctx.beginPath();
      ctx.moveTo(px + pw * 0.5, py + ph * 0.1);
      ctx.lineTo(rx, py + ph * 0.46);
      ctx.stroke();
    }
  };

  drawPavilion(w * 0.04, h * 0.14, w * 0.34, h * 0.28);
  drawPavilion(w * 0.62, h * 0.14, w * 0.34, h * 0.28);
  drawPavilion(w * 0.02, h * 0.5, w * 0.3, h * 0.28);
  drawPavilion(w * 0.68, h * 0.5, w * 0.3, h * 0.28);

  // Soft sunlit tree canopy shadows
  ctx.fillStyle = 'rgba(22, 101, 52, 0.72)';
  for (let i = 0; i < 6; i++) {
    ctx.beginPath();
    ctx.arc(w * (0.1 + i * 0.16), h * (0.06 + (i % 2) * 0.04), 48 * unit, 0, Math.PI * 2);
    ctx.fill();
  }
  // Subtle warm sun flare
  const sun = ctx.createRadialGradient(w * 0.5, h * (0.2 + progress * 0.1), 10, w * 0.5, h * 0.2, w * 0.5);
  sun.addColorStop(0, 'rgba(254, 240, 138, 0.22)');
  sun.addColorStop(1, 'rgba(254, 240, 138, 0)');
  ctx.fillStyle = sun;
  ctx.fillRect(0, 0, w, h);
}

export function drawSakugaSmearArc(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  startAngle: number,
  endAngle: number,
  color: string,
  inkOutline = true
): void {
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, radius, startAngle, endAngle);
  ctx.arc(cx, cy, radius * 0.62, endAngle, startAngle, true);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
  if (inkOutline) {
    ctx.strokeStyle = '#09090b';
    ctx.lineWidth = 2.5;
    ctx.stroke();
  }
  ctx.restore();
}

export function drawCleaveSlashes(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  time: number,
  count: number,
  color: string
): void {
  ctx.save();
  const frameSeed = Math.floor(time * 20);
  for (let i = 0; i < count; i++) {
    const cx = seededRandom(frameSeed + i * 17) * w;
    const cy = seededRandom(frameSeed + i * 31) * h;
    const ang = (seededRandom(frameSeed + i * 47) - 0.5) * Math.PI;
    const len = (0.18 + seededRandom(frameSeed + i * 61) * 0.45) * Math.max(w, h);
    const dx = Math.cos(ang) * len;
    const dy = Math.sin(ang) * len;

    // Tapered razor blade slash
    const nx = -Math.sin(ang) * (2.5 + (i % 3) * 1.5);
    const ny = Math.cos(ang) * (2.5 + (i % 3) * 1.5);

    ctx.fillStyle = i % 3 === 0 ? '#ffffff' : color;
    ctx.beginPath();
    ctx.moveTo(cx - dx, cy - dy);
    ctx.lineTo(cx + nx, cy + ny);
    ctx.lineTo(cx + dx, cy + dy);
    ctx.lineTo(cx - nx, cy - ny);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

export function drawChromaticSplitEffect(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  intensity: number,
  time: number
): void {
  if (intensity <= 0.02) return;
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  const off = intensity * 14;
  ctx.strokeStyle = 'rgba(239, 68, 68, 0.36)';
  ctx.lineWidth = off;
  ctx.strokeRect(off / 2, 0, w - off, h);

  ctx.strokeStyle = 'rgba(34, 211, 238, 0.36)';
  ctx.strokeRect(-off / 2, 0, w + off, h);

  // Glitch scanlines
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  for (let i = 0; i < 6; i++) {
    const sy = seededRandom(Math.floor(time * 24) + i * 19) * h;
    ctx.fillRect(0, sy, w, 2 + (i % 3));
  }
  ctx.restore();
}

export function drawFracturedRuins(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  progress: number,
  tintColor: string
): void {
  const horizon = h * 0.56;
  const floorGrad = ctx.createLinearGradient(0, horizon, 0, h);
  floorGrad.addColorStop(0, '#0f172a');
  floorGrad.addColorStop(1, '#09090b');
  ctx.fillStyle = floorGrad;
  ctx.fillRect(0, horizon, w, h - horizon);

  // Cracked concrete tiles radiating in perspective
  ctx.strokeStyle = 'rgba(255,255,255,0.16)';
  ctx.lineWidth = 1.5;
  for (let i = -6; i <= 6; i++) {
    ctx.beginPath();
    ctx.moveTo(w / 2 + i * w * 0.04, horizon);
    ctx.lineTo(w / 2 + i * w * 0.24, h);
    ctx.stroke();
  }

  // Ruined concrete columns with exposed twisted steel rebar
  const pillars = [0.06, 0.2, 0.78, 0.9];
  pillars.forEach((px, i) => {
    const x = px * w;
    const pw = w * 0.065;
    const topY = h * (0.14 + (i % 2) * 0.12);

    ctx.fillStyle = '#18181b';
    ctx.beginPath();
    ctx.moveTo(x, h);
    ctx.lineTo(x, topY);
    ctx.lineTo(x + pw * 0.45, topY + 26);
    ctx.lineTo(x + pw, topY + 10);
    ctx.lineTo(x + pw, h);
    ctx.closePath();
    ctx.fill();

    // Beveled concrete side
    ctx.fillStyle = '#27272a';
    ctx.fillRect(x + pw * 0.72, topY + 12, pw * 0.28, h - topY);

    // Rim light from energy source
    ctx.strokeStyle = tintColor;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(x + (i < 2 ? pw : 0), topY + 10);
    ctx.lineTo(x + (i < 2 ? pw : 0), h);
    ctx.stroke();

    // Twisted rebar spikes
    ctx.strokeStyle = '#71717a';
    ctx.lineWidth = 2;
    for (let r = 0; r < 3; r++) {
      ctx.beginPath();
      ctx.moveTo(x + (r + 0.5) * (pw / 3), topY + 12);
      ctx.lineTo(x + (r + 0.5) * (pw / 3) + Math.sin(progress * 6 + r) * 8, topY - 24);
      ctx.stroke();
    }
  });
}

export function drawRecursiveLightning(
  ctx: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  outerColor: string,
  coreColor: string,
  thickness: number,
  seed: number,
  depth = 4
): void {
  const points: Array<{ x: number; y: number }> = [
    { x: x1, y: y1 },
    { x: x2, y: y2 },
  ];

  let displace = Math.hypot(x2 - x1, y2 - y1) * 0.25;
  for (let d = 0; d < depth; d++) {
    const next: Array<{ x: number; y: number }> = [points[0]];
    for (let i = 0; i < points.length - 1; i++) {
      const a = points[i];
      const b = points[i + 1];
      const mx = (a.x + b.x) / 2;
      const my = (a.y + b.y) / 2;
      const nx = -(b.y - a.y);
      const ny = b.x - a.x;
      const len = Math.hypot(nx, ny) || 1;
      const rnd = seededRandom(seed + d * 31 + i * 17) * 2 - 1;
      next.push({ x: mx + (nx / len) * rnd * displace, y: my + (ny / len) * rnd * displace });
      next.push(b);
    }
    points.splice(0, points.length, ...next);
    displace *= 0.52;
  }

  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  points.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));

  ctx.globalAlpha = 0.3;
  ctx.strokeStyle = outerColor;
  ctx.lineWidth = thickness * 4.2;
  ctx.stroke();

  ctx.globalAlpha = 0.78;
  ctx.lineWidth = thickness * 2.0;
  ctx.stroke();

  ctx.globalAlpha = 1;
  ctx.strokeStyle = coreColor;
  ctx.lineWidth = Math.max(1.2, thickness);
  ctx.stroke();
  ctx.restore();
}

export function drawEnergyOrb(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  coreColor: string,
  midColor: string,
  outerColor: string,
  time: number
): void {
  if (radius <= 1) return;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';

  const outerGrad = ctx.createRadialGradient(x, y, radius * 0.1, x, y, radius * 2.7);
  outerGrad.addColorStop(0, coreColor);
  outerGrad.addColorStop(0.28, midColor);
  outerGrad.addColorStop(0.65, outerColor);
  outerGrad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = outerGrad;
  ctx.beginPath();
  ctx.arc(x, y, radius * 2.7, 0, Math.PI * 2);
  ctx.fill();

  // Anamorphic horizontal lens flare streak
  const flareGrad = ctx.createLinearGradient(x - radius * 3.5, y, x + radius * 3.5, y);
  flareGrad.addColorStop(0, 'rgba(255,255,255,0)');
  flareGrad.addColorStop(0.5, midColor);
  flareGrad.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = flareGrad;
  ctx.fillRect(x - radius * 3.5, y - radius * 0.1, radius * 7, radius * 0.2);

  for (let i = 0; i < 3; i++) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(time * (2.5 + i * 1.1) + i * 1.04);
    ctx.strokeStyle = i % 2 === 0 ? coreColor : midColor;
    ctx.lineWidth = Math.max(1.5, radius * 0.08);
    ctx.beginPath();
    ctx.ellipse(0, 0, radius * (1.2 + i * 0.16), radius * (0.48 + i * 0.1), 0, 0, Math.PI * 1.6);
    ctx.stroke();
    ctx.restore();
  }

  const coreGrad = ctx.createRadialGradient(x, y, 0, x, y, radius * 0.85);
  coreGrad.addColorStop(0, '#ffffff');
  coreGrad.addColorStop(0.65, coreColor);
  coreGrad.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = coreGrad;
  ctx.beginPath();
  ctx.arc(x, y, radius * 0.85, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

export function drawVolumetricSmoke(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  progress: number,
  color: string,
  rimColor: string,
  count = 16,
  seed = 1
): void {
  ctx.save();
  for (let i = 0; i < count; i++) {
    const rx = seededRandom(seed + i * 13);
    const ry = seededRandom(seed + i * 29);
    const rr = seededRandom(seed + i * 47);
    const cx = w * (0.12 + rx * 0.76) + Math.sin(progress * 4 + i) * w * 0.04;
    const cy = h * (0.2 + ry * 0.62) - progress * h * 0.12;
    const rad = Math.min(w, h) * (0.11 + rr * 0.16) * (0.7 + progress * 0.5);

    const g = ctx.createRadialGradient(cx - rad * 0.25, cy - rad * 0.25, rad * 0.1, cx, cy, rad);
    g.addColorStop(0, rimColor);
    g.addColorStop(0.45, color);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, cy, rad, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

export function drawDebrisField(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  progress: number,
  count: number,
  seed: number,
  glassMode = false
): void {
  ctx.save();
  for (let i = 0; i < count; i++) {
    const sx = seededRandom(seed + i * 11);
    const sy = seededRandom(seed + i * 23);
    const sp = 0.4 + seededRandom(seed + i * 37) * 1.4;
    const angle = progress * 5 * sp + i;

    const x = ((sx + progress * sp * (i % 2 === 0 ? 0.35 : -0.35)) % 1.2 - 0.1) * w;
    const y = ((sy + progress * sp * 0.4) % 1.2 - 0.1) * h;
    const size = 8 + seededRandom(seed + i * 53) * 26;

    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    if (glassMode) {
      ctx.fillStyle = 'rgba(186, 230, 253, 0.46)';
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(-size, -size * 0.3);
      ctx.lineTo(size * 0.7, -size * 0.6);
      ctx.lineTo(size * 0.4, size * 0.7);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else {
      ctx.fillStyle = i % 3 === 0 ? '#27272a' : '#18181b';
      ctx.strokeStyle = 'rgba(255,255,255,0.22)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(-size * 0.7, -size * 0.4);
      ctx.lineTo(size * 0.6, -size * 0.5);
      ctx.lineTo(size * 0.8, size * 0.5);
      ctx.lineTo(-size * 0.4, size * 0.6);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }
  ctx.restore();
}

export function drawSpeedlines(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  cx: number,
  cy: number,
  count: number,
  color: string,
  time: number,
  radial = true
): void {
  ctx.save();
  ctx.strokeStyle = color;
  for (let i = 0; i < count; i++) {
    const r1 = seededRandom(i * 19 + Math.floor(time * 24) * 3);
    if (radial) {
      const ang = (i / count) * Math.PI * 2 + r1 * 0.15;
      const inner = Math.min(w, h) * (0.2 + r1 * 0.25);
      const outer = Math.max(w, h) * 0.98;
      ctx.lineWidth = 1 + r1 * 3.5;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(ang) * inner, cy + Math.sin(ang) * inner);
      ctx.lineTo(cx + Math.cos(ang) * outer, cy + Math.sin(ang) * outer);
      ctx.stroke();
    } else {
      const y = (i / count) * h;
      const startX = r1 * w * 0.35;
      const len = w * (0.3 + r1 * 0.6);
      ctx.lineWidth = 1 + r1 * 3;
      ctx.beginPath();
      ctx.moveTo(startX, y);
      ctx.lineTo(startX + len, y);
      ctx.stroke();
    }
  }
  ctx.restore();
}

let cachedHalftonePattern: { alpha: number; pattern: CanvasPattern } | null = null;

export function drawHalftoneOverlay(ctx: CanvasRenderingContext2D, w: number, h: number, alpha = 0.16): void {
  if (typeof document === 'undefined') return;
  if (!cachedHalftonePattern || Math.abs(cachedHalftonePattern.alpha - alpha) > 0.01) {
    const tile = document.createElement('canvas');
    const step = 16;
    tile.width = step * 2;
    tile.height = step * 2;
    const tctx = tile.getContext('2d');
    if (tctx) {
      tctx.fillStyle = `rgba(0,0,0,${alpha})`;
      const pts = [
        [step * 0.5, step * 0.5],
        [step * 1.5, step * 1.5],
      ];
      for (const [px, py] of pts) {
        tctx.beginPath();
        tctx.arc(px, py, 3, 0, Math.PI * 2);
        tctx.fill();
      }
      const pat = ctx.createPattern(tile, 'repeat');
      if (pat) cachedHalftonePattern = { alpha, pattern: pat };
    }
  }
  if (!cachedHalftonePattern) return;
  ctx.save();
  ctx.fillStyle = cachedHalftonePattern.pattern;
  ctx.fillRect(0, 0, w, h);
  ctx.restore();
}

export function drawDharmaWheel(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  rotation: number,
  goldMode = true
): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(rotation);

  const mainStroke = goldMode ? '#f59e0b' : '#cbd5e1';
  const rimHighlight = goldMode ? '#fef3c7' : '#ffffff';

  ctx.strokeStyle = goldMode ? 'rgba(245,158,11,0.28)' : 'rgba(226,232,240,0.25)';
  ctx.lineWidth = Math.max(10, radius * 0.24);
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = mainStroke;
  ctx.lineWidth = Math.max(4, radius * 0.12);
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = rimHighlight;
  ctx.lineWidth = Math.max(1.5, radius * 0.035);
  ctx.beginPath();
  ctx.arc(0, 0, radius * 0.96, 0, Math.PI * 2);
  ctx.stroke();

  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const sx = Math.cos(a);
    const sy = Math.sin(a);
    ctx.strokeStyle = mainStroke;
    ctx.lineWidth = Math.max(3, radius * 0.08);
    ctx.beginPath();
    ctx.moveTo(sx * radius * 0.22, sy * radius * 0.22);
    ctx.lineTo(sx * radius * 1.24, sy * radius * 1.24);
    ctx.stroke();

    const hx = sx * radius * 1.28;
    const hy = sy * radius * 1.28;
    const hGrad = ctx.createRadialGradient(hx - 2, hy - 2, 1, hx, hy, radius * 0.15);
    hGrad.addColorStop(0, rimHighlight);
    hGrad.addColorStop(0.6, mainStroke);
    hGrad.addColorStop(1, '#78350f');
    ctx.fillStyle = hGrad;
    ctx.beginPath();
    ctx.arc(hx, hy, radius * 0.14, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.fillStyle = mainStroke;
  ctx.beginPath();
  ctx.arc(0, 0, radius * 0.22, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

export function drawShrineTemple(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  scale: number,
  glowColor: string
): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);

  ctx.fillStyle = '#09090b';
  ctx.strokeStyle = glowColor;
  ctx.lineWidth = 2.5;

  const drawEave = (y: number, halfW: number, height: number) => {
    ctx.beginPath();
    ctx.moveTo(-halfW * 1.25, y);
    ctx.quadraticCurveTo(-halfW * 0.6, y + height * 0.22, 0, y - height);
    ctx.quadraticCurveTo(halfW * 0.6, y + height * 0.22, halfW * 1.25, y);
    ctx.lineTo(halfW * 0.92, y + height * 0.55);
    ctx.lineTo(-halfW * 0.92, y + height * 0.55);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  };

  drawEave(-125, 128, 52);
  drawEave(-52, 175, 56);

  // Curved demonic horns flanking upper roof
  ctx.beginPath();
  ctx.moveTo(-88, -110);
  ctx.quadraticCurveTo(-132, -165, -96, -196);
  ctx.quadraticCurveTo(-108, -150, -68, -118);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(88, -110);
  ctx.quadraticCurveTo(132, -165, 96, -196);
  ctx.quadraticCurveTo(108, -150, 68, -118);
  ctx.fill();
  ctx.stroke();

  // Shrine pillars & gaping fanged skull maw
  ctx.fillRect(-108, -26, 216, 170);
  ctx.strokeRect(-108, -26, 216, 170);

  const mawGrad = ctx.createRadialGradient(0, 58, 8, 0, 58, 95);
  mawGrad.addColorStop(0, glowColor);
  mawGrad.addColorStop(1, '#18050a');
  ctx.fillStyle = mawGrad;
  ctx.beginPath();
  ctx.ellipse(0, 58, 76, 56, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#e4e4e7';
  for (let i = -3; i <= 3; i++) {
    const fx = i * 18;
    ctx.beginPath();
    ctx.moveTo(fx - 7, 10);
    ctx.lineTo(fx, 36);
    ctx.lineTo(fx + 7, 10);
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(fx - 7, 106);
    ctx.lineTo(fx, 80);
    ctx.lineTo(fx + 7, 106);
    ctx.closePath();
    ctx.fill();
  }

  ctx.fillStyle = '#a1a1aa';
  for (let i = -4; i <= 4; i++) {
    ctx.beginPath();
    ctx.arc(i * 28, 146 + (Math.abs(i) % 2) * 8, 16, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

export function drawPrisonRealmCube(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  size: number,
  rotation: number,
  multiEye: boolean,
  time: number
): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(rotation);

  const grad = ctx.createLinearGradient(-size, -size, size, size);
  grad.addColorStop(0, '#581c87');
  grad.addColorStop(0.5, '#3b0764');
  grad.addColorStop(1, '#1e1b4b');
  ctx.fillStyle = grad;
  ctx.strokeStyle = '#c084fc';
  ctx.lineWidth = 3;
  ctx.fillRect(-size, -size, size * 2, size * 2);
  ctx.strokeRect(-size, -size, size * 2, size * 2);

  const drawEye = (ex: number, ey: number, ew: number, eh: number, angle = 0) => {
    ctx.save();
    ctx.translate(ex, ey);
    ctx.rotate(angle);
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.moveTo(-ew, 0);
    ctx.quadraticCurveTo(0, -eh, ew, 0);
    ctx.quadraticCurveTo(0, eh, -ew, 0);
    ctx.fill();
    ctx.strokeStyle = '#09090b';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = '#1e3a8a';
    ctx.beginPath();
    ctx.arc(Math.sin(time * 2) * 2, 0, eh * 0.55, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#020617';
    ctx.beginPath();
    ctx.arc(Math.sin(time * 2) * 2, 0, eh * 0.25, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(-eh * 0.18, -eh * 0.18, eh * 0.12, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };

  if (multiEye) {
    drawEye(-size * 0.42, -size * 0.36, size * 0.34, size * 0.16, -0.2);
    drawEye(size * 0.4, -size * 0.25, size * 0.32, size * 0.15, 0.25);
    drawEye(-size * 0.1, size * 0.38, size * 0.42, size * 0.2, 0.05);
  } else {
    drawEye(0, 0, size * 0.58, size * 0.28, 0);
  }

  ctx.restore();
}

export function drawImpactFlashFrame(ctx: CanvasRenderingContext2D, w: number, h: number, intensity: number): void {
  if (intensity <= 0.02) return;
  ctx.save();
  ctx.fillStyle = `rgba(255,255,255,${Math.min(0.92, intensity)})`;
  ctx.fillRect(0, 0, w, h);

  ctx.fillStyle = `rgba(9,9,11,${Math.min(0.95, intensity)})`;
  const cx = w / 2;
  const cy = h / 2;
  const spikes = 22;
  for (let i = 0; i < spikes; i++) {
    const a = (i / spikes) * Math.PI * 2;
    const spread = 0.06 + (i % 3) * 0.02;
    const inner = Math.min(w, h) * (0.18 + (i % 2) * 0.12);
    const outer = Math.max(w, h);
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * inner, cy + Math.sin(a) * inner);
    ctx.lineTo(cx + Math.cos(a - spread) * outer, cy + Math.sin(a - spread) * outer);
    ctx.lineTo(cx + Math.cos(a + spread) * outer, cy + Math.sin(a + spread) * outer);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}
