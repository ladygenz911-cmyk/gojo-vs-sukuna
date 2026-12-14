export interface CharacterDrawOptions {
  x: number;
  y: number;
  scale: number;
  time: number;
  progress: number;
  rimLeft?: string;
  rimRight?: string;
  sketchMode?: boolean;
  wounded?: boolean;
  facing?: 1 | -1;
  stance?:
    | 'levitate'
    | 'front'
    | 'profile_right'
    | 'profile_left'
    | 'hand_sign'
    | 'punch_lunge'
    | 'aerial_kick'
    | 'sprint_dash'
    | 't_pose'
    | 'crouch_guard'
    | 'slumped_wall'
    | 'bisected'
    | 'blindfold';
}

function drawAnimeEye(
  ctx: CanvasRenderingContext2D,
  ex: number,
  ey: number,
  ew: number,
  eh: number,
  irisColor: string,
  glowColor: string,
  pupilWhite = false,
  chromatic = false
): void {
  ctx.save();
  ctx.translate(ex, ey);

  // Sclera
  ctx.fillStyle = pupilWhite ? '#f8fafc' : '#f1f5f9';
  ctx.beginPath();
  ctx.moveTo(-ew, eh * 0.14);
  ctx.quadraticCurveTo(-ew * 0.15, -eh * 1.1, ew, -eh * 0.18);
  ctx.quadraticCurveTo(ew * 0.18, eh * 0.92, -ew, eh * 0.14);
  ctx.closePath();
  ctx.fill();

  if (!pupilWhite) {
    // Chromatic edge halo on high-intensity Six Eyes
    if (chromatic) {
      ctx.fillStyle = 'rgba(239, 68, 68, 0.35)';
      ctx.beginPath();
      ctx.arc(-1.8, 0, eh * 0.7, 0, Math.PI * 2);
      ctx.fill();
    }

    const irisGrad = ctx.createRadialGradient(0, 0, eh * 0.06, 0, 0, eh * 0.72);
    irisGrad.addColorStop(0, '#ffffff');
    irisGrad.addColorStop(0.35, irisColor);
    irisGrad.addColorStop(0.78, glowColor);
    irisGrad.addColorStop(1, '#020617');
    ctx.fillStyle = irisGrad;
    ctx.beginPath();
    ctx.arc(0, 0, eh * 0.66, 0, Math.PI * 2);
    ctx.fill();

    // Fine iris radial spokes
    ctx.strokeStyle = 'rgba(255,255,255,0.45)';
    ctx.lineWidth = 0.8;
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * eh * 0.25, Math.sin(a) * eh * 0.25);
      ctx.lineTo(Math.cos(a) * eh * 0.58, Math.sin(a) * eh * 0.58);
      ctx.stroke();
    }

    // Pupil + catchlights
    ctx.fillStyle = '#020617';
    ctx.beginPath();
    ctx.arc(0, 0, eh * 0.21, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(-eh * 0.24, -eh * 0.22, eh * 0.16, 0, Math.PI * 2);
    ctx.arc(eh * 0.2, eh * 0.18, eh * 0.08, 0, Math.PI * 2);
    ctx.fill();
  }

  // Tapered upper eyelash & crease
  ctx.strokeStyle = '#09090b';
  ctx.lineWidth = Math.max(2, eh * 0.28);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-ew * 1.12, eh * 0.08);
  ctx.quadraticCurveTo(-ew * 0.15, -eh * 1.15, ew * 1.08, -eh * 0.2);
  ctx.stroke();

  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.moveTo(-ew * 0.72, -eh * 0.92);
  ctx.quadraticCurveTo(0, -eh * 1.38, ew * 0.8, -eh * 0.65);
  ctx.stroke();

  ctx.restore();
}

function drawSculptedHand(
  ctx: CanvasRenderingContext2D,
  hx: number,
  hy: number,
  angle: number,
  size: number,
  skinColor: string,
  skinShadow: string,
  openPose: 'fist' | 'pointing' | 'hand_sign' | 'open_palm'
): void {
  ctx.save();
  ctx.translate(hx, hy);
  ctx.rotate(angle);
  ctx.fillStyle = skinColor;
  ctx.strokeStyle = '#09090b';
  ctx.lineWidth = 1.8;

  if (openPose === 'pointing') {
    // Palm block + single extended index finger
    ctx.beginPath();
    ctx.roundRect(-size * 0.65, -size * 0.45, size * 1.2, size * 0.95, size * 0.25);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.roundRect(size * 0.35, -size * 0.36, size * 1.15, size * 0.32, size * 0.14);
    ctx.fill();
    ctx.stroke();
  } else if (openPose === 'hand_sign') {
    // Unlimited Void crossed fingers
    ctx.beginPath();
    ctx.roundRect(-size * 0.55, -size * 0.3, size * 1.0, size * 0.85, size * 0.22);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.roundRect(-size * 0.18, -size * 1.4, size * 0.3, size * 1.15, size * 0.12);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.roundRect(size * 0.04, -size * 1.28, size * 0.28, size * 1.05, size * 0.12);
    ctx.fill();
    ctx.stroke();
  } else if (openPose === 'open_palm') {
    ctx.beginPath();
    ctx.roundRect(-size * 0.6, -size * 0.5, size * 1.1, size * 1.0, size * 0.22);
    ctx.fill();
    ctx.stroke();
    for (let f = -1; f <= 2; f++) {
      ctx.beginPath();
      ctx.roundRect(size * 0.4, f * size * 0.26 - size * 0.1, size * 0.78, size * 0.2, size * 0.09);
      ctx.fill();
      ctx.stroke();
    }
  } else {
    // Sculpted angular fist with knuckle facets & thumb wrap (never a circle!)
    ctx.beginPath();
    ctx.moveTo(-size * 0.65, -size * 0.45);
    ctx.lineTo(size * 0.55, -size * 0.55);
    ctx.lineTo(size * 0.75, -size * 0.1);
    ctx.lineTo(size * 0.65, size * 0.5);
    ctx.lineTo(-size * 0.55, size * 0.48);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Knuckle crease & thumb shadow
    ctx.fillStyle = skinShadow;
    ctx.fillRect(-size * 0.2, size * 0.08, size * 0.72, size * 0.3);
    ctx.strokeStyle = '#09090b';
    ctx.lineWidth = 1.4;
    for (let k = -1; k <= 1; k++) {
      ctx.beginPath();
      ctx.moveTo(k * size * 0.26, -size * 0.45);
      ctx.lineTo(k * size * 0.26, -size * 0.1);
      ctx.stroke();
    }
  }
  ctx.restore();
}

function drawMuscularArm(
  ctx: CanvasRenderingContext2D,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  upperW: number,
  forearmW: number,
  sleeveColor: string,
  skinColor: string,
  skinShadow: string,
  shortSleeve: boolean,
  handPose: 'fist' | 'pointing' | 'hand_sign' | 'open_palm' = 'fist',
  drawBands = false
): void {
  ctx.save();

  // Tapered polygon upper arm (shoulder -> bicep -> elbow)
  const ang1 = Math.atan2(y1 - y0, x1 - x0);
  const nx1 = -Math.sin(ang1);
  const ny1 = Math.cos(ang1);
  ctx.fillStyle = sleeveColor;
  ctx.strokeStyle = '#09090b';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x0 + nx1 * upperW * 0.6, y0 + ny1 * upperW * 0.6);
  ctx.lineTo(x1 + nx1 * upperW * 0.42, y1 + ny1 * upperW * 0.42);
  ctx.lineTo(x1 - nx1 * upperW * 0.42, y1 - ny1 * upperW * 0.42);
  ctx.lineTo(x0 - nx1 * upperW * 0.55, y0 - ny1 * upperW * 0.55);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Tapered polygon forearm (elbow -> wrist)
  const ang2 = Math.atan2(y2 - y1, x2 - x1);
  const nx2 = -Math.sin(ang2);
  const ny2 = Math.cos(ang2);
  ctx.fillStyle = shortSleeve ? skinColor : sleeveColor;
  ctx.beginPath();
  ctx.moveTo(x1 + nx2 * forearmW * 0.56, y1 + ny2 * forearmW * 0.56);
  ctx.lineTo(x2 + nx2 * forearmW * 0.34, y2 + ny2 * forearmW * 0.34);
  ctx.lineTo(x2 - nx2 * forearmW * 0.34, y2 - ny2 * forearmW * 0.34);
  ctx.lineTo(x1 - nx2 * forearmW * 0.52, y1 - ny2 * forearmW * 0.52);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Forearm shadow strip
  ctx.fillStyle = shortSleeve ? skinShadow : 'rgba(0,0,0,0.28)';
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.lineTo(x2 - nx2 * forearmW * 0.32, y2 - ny2 * forearmW * 0.32);
  ctx.lineTo(x1 - nx2 * forearmW * 0.48, y1 - ny2 * forearmW * 0.48);
  ctx.closePath();
  ctx.fill();

  if (drawBands) {
    const mx = (x1 + x2) * 0.52;
    const my = (y1 + y2) * 0.52;
    ctx.save();
    ctx.translate(mx, my);
    ctx.rotate(ang2);
    ctx.fillStyle = '#09090b';
    ctx.fillRect(-4, -forearmW * 0.48, 8, forearmW * 0.96);
    ctx.restore();
  }

  drawSculptedHand(ctx, x2, y2, ang2, forearmW * 0.7, skinColor, skinShadow, handPose);
  ctx.restore();
}

export function drawGojoEyeECU(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  progress: number,
  time: number,
  auraColor = '#38bdf8',
  sketchMode = false
): void {
  const unit = Math.min(w, h) / 720;
  ctx.save();
  ctx.fillStyle = sketchMode ? '#f4f4f5' : '#05050a';
  ctx.fillRect(0, 0, w, h);

  // Diagonal dramatic anime face close-up crop
  const zoom = 1 + progress * 0.08;
  ctx.translate(w * 0.5, h * 0.5);
  ctx.scale(zoom, zoom);

  // Pale face surface + cheek shadow
  ctx.fillStyle = sketchMode ? '#ffffff' : '#fde8d7';
  ctx.beginPath();
  ctx.ellipse(0, 20 * unit, 340 * unit, 250 * unit, -0.06, 0, Math.PI * 2);
  ctx.fill();

  // Sharp nose bridge shadow & eyebrow furrow
  ctx.fillStyle = sketchMode ? 'rgba(0,0,0,0.16)' : 'rgba(130, 80, 75, 0.25)';
  ctx.beginPath();
  ctx.moveTo(-36 * unit, -30 * unit);
  ctx.lineTo(-10 * unit, 130 * unit);
  ctx.lineTo(20 * unit, 125 * unit);
  ctx.lineTo(-6 * unit, -30 * unit);
  ctx.closePath();
  ctx.fill();

  // Giant glowing Six Eyes left & right
  drawAnimeEye(ctx, -110 * unit, -12 * unit, 74 * unit, 44 * unit, auraColor, '#0284c7', false, true);
  drawAnimeEye(ctx, 110 * unit, -18 * unit, 74 * unit, 44 * unit, auraColor, '#0284c7', false, true);

  // Layered spiky white hair strands sweeping over brow
  const hairSpikes = [
    [-310, -240, -180, -30, -140, -210],
    [-190, -250, -90, 25, -45, -220],
    [-80, -260, -12, 35, 32, -230],
    [20, -255, 85, 22, 130, -215],
    [115, -245, 195, -20, 290, -210],
  ];
  ctx.fillStyle = sketchMode ? '#f4f4f5' : '#f8fafc';
  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 2.5 * unit;
  for (const [x1, y1, tx, ty, x2, y2] of hairSpikes) {
    const sway = Math.sin(time * 4 + x1) * 5 * unit;
    ctx.beginPath();
    ctx.moveTo(x1 * unit, y1 * unit);
    ctx.quadraticCurveTo((x1 + tx) * 0.45 * unit, (y1 + ty) * 0.45 * unit, tx * unit + sway, ty * unit);
    ctx.quadraticCurveTo((x2 + tx) * 0.55 * unit, (y2 + ty) * 0.45 * unit, x2 * unit, y2 * unit);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // Aura glow around pupils
  ctx.globalCompositeOperation = 'lighter';
  const g1 = ctx.createRadialGradient(-110 * unit, -12 * unit, 4, -110 * unit, -12 * unit, 130 * unit);
  g1.addColorStop(0, auraColor);
  g1.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g1;
  ctx.beginPath();
  ctx.arc(-110 * unit, -12 * unit, 130 * unit, 0, Math.PI * 2);
  ctx.fill();

  const g2 = ctx.createRadialGradient(110 * unit, -18 * unit, 4, 110 * unit, -18 * unit, 130 * unit);
  g2.addColorStop(0, auraColor);
  g2.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g2;
  ctx.beginPath();
  ctx.arc(110 * unit, -18 * unit, 130 * unit, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

export function drawGojo(ctx: CanvasRenderingContext2D, opts: CharacterDrawOptions): void {
  const {
    x,
    y,
    scale,
    time,
    rimLeft = '#38bdf8',
    rimRight = '#e11d48',
    sketchMode = false,
    wounded = false,
    facing = 1,
    stance = 'front',
  } = opts;

  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale * facing, scale);

  const wind = Math.sin(time * 5.5) * 4;
  const skinBase = sketchMode ? '#ffffff' : '#fde8d7';
  const skinShadow = sketchMode ? '#d4d4d8' : '#d6b4a1';
  const shirtFill = '#09090b';
  const pantsFill = sketchMode ? '#f4f4f5' : '#e2e8f0';

  if (stance === 'profile_right' || stance === 'profile_left') {
    // True sharp anime side/3-quarter profile (matches 00:29 & 03:45 & 05:10!)
    // Black high-collar / shirt shoulders
    ctx.fillStyle = shirtFill;
    ctx.beginPath();
    ctx.moveTo(-64, 110);
    ctx.lineTo(-42, -20);
    ctx.quadraticCurveTo(0, -34, 42, -16);
    ctx.lineTo(54, 110);
    ctx.closePath();
    ctx.fill();

    // Muscular neck
    ctx.fillStyle = skinShadow;
    ctx.beginPath();
    ctx.moveTo(-22, -74);
    ctx.lineTo(8, -74);
    ctx.lineTo(14, -18);
    ctx.lineTo(-26, -18);
    ctx.closePath();
    ctx.fill();

    // Profile head with sculpted nose bridge, parted lips & sharp jaw
    ctx.fillStyle = skinBase;
    ctx.strokeStyle = '#09090b';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-28, -112);
    ctx.lineTo(24, -108);
    ctx.lineTo(30, -82); // Brow
    ctx.lineTo(38, -68); // Sharp anime nose tip
    ctx.lineTo(31, -64); // Upper lip notch
    ctx.lineTo(32, -55); // Lower lip
    ctx.lineTo(28, -42); // Chin
    ctx.quadraticCurveTo(0, -42, -22, -62);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Confident smirk line
    ctx.strokeStyle = '#18181b';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(16, -59);
    ctx.quadraticCurveTo(25, -56, 31, -59);
    ctx.stroke();

    if (stance === 'profile_left') {
      // Optional blindfold when needed
      ctx.fillStyle = '#09090b';
      ctx.fillRect(-26, -98, 56, 18);
    } else {
      drawAnimeEye(ctx, 14, -84, 10, 5.5, '#38bdf8', '#38bdf8', false, true);
    }

    if (wounded) {
      ctx.fillStyle = '#b91c1c';
      ctx.fillRect(10, -76, 3, 28);
      ctx.fillRect(22, -56, 3, 18);
    }

    // Sweeping profile white hair spikes
    ctx.fillStyle = '#f8fafc';
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-36, -64);
    ctx.quadraticCurveTo(-56 - wind, -92, -32, -104);
    ctx.quadraticCurveTo(-52 - wind, -124, -20, -122);
    ctx.quadraticCurveTo(-24, -150, 0, -128);
    ctx.quadraticCurveTo(22 + wind, -148, 22, -116);
    ctx.quadraticCurveTo(44 + wind, -118, 34, -92);
    ctx.quadraticCurveTo(18, -98, 4, -84);
    ctx.quadraticCurveTo(-12, -96, -24, -70);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.restore();
    return;
  }

  if (stance === 'bisected') {
    ctx.rotate(-0.18);
    ctx.fillStyle = shirtFill;
    ctx.beginPath();
    ctx.moveTo(-58, -22);
    ctx.quadraticCurveTo(0, -30, 58, -18);
    ctx.lineTo(74, 52);
    ctx.quadraticCurveTo(0, 44, -68, 56);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = skinBase;
    ctx.beginPath();
    ctx.moveTo(-24, -76);
    ctx.quadraticCurveTo(0, -90, 24, -76);
    ctx.quadraticCurveTo(26, -48, 0, -34);
    ctx.quadraticCurveTo(-26, -48, -24, -76);
    ctx.fill();

    ctx.fillStyle = '#f8fafc';
    for (let i = -4; i <= 4; i++) {
      ctx.beginPath();
      ctx.moveTo(i * 7 - 6, -74);
      ctx.quadraticCurveTo(i * 10, -112 - (i % 2) * 10, i * 7 + 6, -74);
      ctx.fill();
    }
    drawAnimeEye(ctx, -11, -56, 8.5, 5, '#38bdf8', '#38bdf8');
    drawAnimeEye(ctx, 11, -56, 8.5, 5, '#38bdf8', '#38bdf8');
    ctx.fillStyle = '#991b1b';
    ctx.beginPath();
    ctx.ellipse(3, -38, 13, 8, 0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return;
  }

  // Dynamic tilt for action stances
  if (stance === 'aerial_kick') {
    ctx.rotate(-0.42);
  } else if (stance === 'sprint_dash') {
    ctx.rotate(0.28);
  } else if (stance === 'punch_lunge') {
    ctx.rotate(0.14);
  }

  // Baggy white hakama trousers with multi-layer shadow pleats
  ctx.fillStyle = pantsFill;
  ctx.strokeStyle = '#09090b';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  if (stance === 'aerial_kick') {
    ctx.moveTo(-24, 24);
    ctx.quadraticCurveTo(-68, 58, -94, 94);
    ctx.lineTo(-66, 108);
    ctx.quadraticCurveTo(-24, 68, 0, 44);
    ctx.quadraticCurveTo(54, 48, 106, 18);
    ctx.lineTo(100, -12);
    ctx.quadraticCurveTo(50, 12, 24, 24);
  } else {
    ctx.moveTo(-26, 28);
    ctx.quadraticCurveTo(-52 - wind * 0.8, 72, -48, 126);
    ctx.lineTo(-10, 126);
    ctx.quadraticCurveTo(-4, 78, 0, 48);
    ctx.quadraticCurveTo(4, 78, 10, 126);
    ctx.lineTo(48, 126);
    ctx.quadraticCurveTo(52 + wind * 0.8, 72, 26, 28);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Pleat shadow folds
  ctx.fillStyle = sketchMode ? 'rgba(0,0,0,0.14)' : 'rgba(100, 116, 139, 0.28)';
  ctx.beginPath();
  ctx.moveTo(-18, 36);
  ctx.lineTo(-34, 120);
  ctx.lineTo(-18, 120);
  ctx.closePath();
  ctx.fill();

  // Flowing black obi sash
  ctx.fillStyle = '#09090b';
  ctx.beginPath();
  ctx.moveTo(-27, 25);
  ctx.quadraticCurveTo(0, 30, 27, 25);
  ctx.lineTo(29, 36);
  ctx.quadraticCurveTo(0, 40, -29, 36);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(4, 34);
  ctx.quadraticCurveTo(22 + wind * 2.2, 56, 40 + wind * 3, 76);
  ctx.lineTo(25 + wind * 3, 81);
  ctx.closePath();
  ctx.fill();

  // Muscular torso with V-taper & pectoral contour
  const torsoGrad = ctx.createLinearGradient(-44, -52, 44, 30);
  torsoGrad.addColorStop(0, '#1e293b');
  torsoGrad.addColorStop(0.5, shirtFill);
  torsoGrad.addColorStop(1, '#020617');
  ctx.fillStyle = torsoGrad;
  ctx.beginPath();
  ctx.moveTo(-14, -58);
  ctx.quadraticCurveTo(-36, -54, -46, -40);
  ctx.quadraticCurveTo(-36, -6, -26, 28);
  ctx.quadraticCurveTo(0, 32, 26, 28);
  ctx.quadraticCurveTo(36, -6, 46, -40);
  ctx.quadraticCurveTo(36, -54, 14, -58);
  ctx.closePath();
  ctx.fill();

  // Pectoral & rim lighting
  ctx.strokeStyle = 'rgba(255,255,255,0.18)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(-29, -22);
  ctx.quadraticCurveTo(-12, -15, -2, -24);
  ctx.moveTo(29, -22);
  ctx.quadraticCurveTo(12, -15, 2, -24);
  ctx.stroke();

  ctx.strokeStyle = rimLeft;
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(-45, -40);
  ctx.quadraticCurveTo(-35, -8, -26, 28);
  ctx.stroke();
  ctx.strokeStyle = rimRight;
  ctx.beginPath();
  ctx.moveTo(45, -40);
  ctx.quadraticCurveTo(35, -8, 26, 28);
  ctx.stroke();

  // Sculpted muscular arms + real articulated hands
  if (stance === 't_pose') {
    drawMuscularArm(ctx, -42, -40, -84, -46, -128, -42, 17, 13, shirtFill, skinBase, skinShadow, true, 'open_palm');
    drawMuscularArm(ctx, 42, -40, 84, -46, 128, -42, 17, 13, shirtFill, skinBase, skinShadow, true, 'open_palm');
  } else if (stance === 'hand_sign') {
    drawMuscularArm(ctx, -42, -40, -54, -10, -14, -26, 17, 13, shirtFill, skinBase, skinShadow, true, 'fist');
    drawMuscularArm(ctx, 42, -40, 54, -10, 12, -22, 17, 13, shirtFill, skinBase, skinShadow, true, 'hand_sign');
  } else if (stance === 'punch_lunge') {
    drawMuscularArm(ctx, -42, -40, -60, -14, -38, 6, 18, 14, shirtFill, skinBase, skinShadow, true, 'fist');
    drawMuscularArm(ctx, 42, -40, 68, -32, 102, -38, 20, 16, shirtFill, skinBase, skinShadow, true, 'fist');
  } else if (stance === 'aerial_kick') {
    drawMuscularArm(ctx, -42, -40, -68, -20, -48, 12, 17, 13, shirtFill, skinBase, skinShadow, true, 'fist');
    drawMuscularArm(ctx, 42, -40, 64, -56, 86, -24, 17, 13, shirtFill, skinBase, skinShadow, true, 'open_palm');
  } else if (stance === 'sprint_dash') {
    drawMuscularArm(ctx, -42, -40, -64, -12, -82, 8, 17, 13, shirtFill, skinBase, skinShadow, true, 'fist');
    drawMuscularArm(ctx, 42, -40, 62, -18, 86, -42, 17, 13, shirtFill, skinBase, skinShadow, true, 'pointing');
  } else {
    drawMuscularArm(ctx, -42, -40, -56, -10, -44, 18, 16, 13, shirtFill, skinBase, skinShadow, true, 'fist');
    drawMuscularArm(ctx, 42, -40, 56, -10, 44, 18, 16, 13, shirtFill, skinBase, skinShadow, true, 'fist');
  }

  // Contoured neck
  ctx.fillStyle = skinShadow;
  ctx.beginPath();
  ctx.moveTo(-11, -66);
  ctx.lineTo(11, -66);
  ctx.lineTo(14, -48);
  ctx.quadraticCurveTo(0, -44, -14, -48);
  ctx.closePath();
  ctx.fill();

  // Sharp anime jawline
  ctx.fillStyle = skinBase;
  ctx.beginPath();
  ctx.moveTo(-22, -106);
  ctx.quadraticCurveTo(0, -112, 22, -106);
  ctx.lineTo(22, -78);
  ctx.quadraticCurveTo(18, -64, 0, -56);
  ctx.quadraticCurveTo(-18, -64, -22, -78);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#09090b';
  ctx.lineWidth = 2;
  ctx.stroke();

  if (stance === 'blindfold') {
    ctx.fillStyle = '#09090b';
    ctx.beginPath();
    ctx.roundRect(-24, -96, 48, 20, 4);
    ctx.fill();
  } else if (stance === 'punch_lunge') {
    drawAnimeEye(ctx, -6, -84, 8.5, 5, '#38bdf8', '#38bdf8', false, true);
    drawAnimeEye(ctx, 13, -84, 9.2, 5.4, '#38bdf8', '#38bdf8', false, true);
    // Fierce furrowed brow for Black Flash strike
    ctx.strokeStyle = '#09090b';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(-14, -92);
    ctx.lineTo(-2, -88);
    ctx.moveTo(21, -93);
    ctx.lineTo(8, -88);
    ctx.stroke();
  } else {
    drawAnimeEye(ctx, -10, -84, 8.5, 5.5, '#38bdf8', '#38bdf8', false, true);
    drawAnimeEye(ctx, 10, -84, 8.5, 5.5, '#38bdf8', '#38bdf8', false, true);
  }

  // Subtle nose tip & smirk
  ctx.strokeStyle = '#18181b';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(-1, -74);
  ctx.lineTo(1, -71);
  ctx.moveTo(-5, -65);
  ctx.quadraticCurveTo(3, -63, 8, -67);
  ctx.stroke();

  if (wounded) {
    ctx.strokeStyle = '#dc2626';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(-13, -94);
    ctx.lineTo(-5, -73);
    ctx.moveTo(8, -79);
    ctx.lineTo(14, -62);
    ctx.stroke();
  }

  // Layered spiky wind-swept silver-white hair
  ctx.fillStyle = '#f8fafc';
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(-27, -90);
  const locks = [
    [-36, -110, -24, -104],
    [-28, -132, -14, -110],
    [-12, -142, -2, -112],
    [4, -144 + wind * 0.4, 10, -112],
    [22, -132 + wind * 0.5, 20, -108],
    [36, -112 + wind * 0.6, 27, -90],
  ];
  for (const [tx, ty, bx, by] of locks) {
    ctx.quadraticCurveTo(tx + wind * 0.35, ty, bx, by);
  }
  ctx.quadraticCurveTo(14, -96, 6, -86);
  ctx.quadraticCurveTo(2, -96, -4, -84);
  ctx.quadraticCurveTo(-12, -96, -20, -88);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.restore();
}

export function drawSukuna(
  ctx: CanvasRenderingContext2D,
  opts: CharacterDrawOptions & { unconscious?: boolean; fourEyes?: boolean; missingLeftHand?: boolean }
): void {
  const {
    x,
    y,
    scale,
    time,
    rimLeft = '#e11d48',
    rimRight = '#f59e0b',
    sketchMode = false,
    wounded = false,
    unconscious = false,
    fourEyes = true,
    missingLeftHand = false,
    facing = 1,
    stance = 'front',
  } = opts;

  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale * facing, scale);
  if (unconscious) {
    ctx.rotate(0.22);
  }

  const wind = Math.sin(time * 4.8) * 3;
  const skinBase = sketchMode ? '#ffffff' : '#f3d2c1';
  const skinShadow = sketchMode ? '#d4d4d8' : '#cfa691';
  const robeFill = sketchMode ? '#f4f4f5' : '#f8fafc';

  if (stance === 'profile_left' || stance === 'profile_right') {
    // Fierce anime profile close-up (matches 00:25 & 04:25!)
    ctx.fillStyle = robeFill;
    ctx.strokeStyle = '#09090b';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-64, 110);
    ctx.lineTo(-42, -20);
    ctx.quadraticCurveTo(0, -34, 42, -16);
    ctx.lineTo(54, 110);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = skinShadow;
    ctx.beginPath();
    ctx.moveTo(-22, -74);
    ctx.lineTo(8, -74);
    ctx.lineTo(14, -18);
    ctx.lineTo(-26, -18);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = skinBase;
    ctx.beginPath();
    ctx.moveTo(-28, -110);
    ctx.lineTo(24, -106);
    ctx.lineTo(30, -82);
    ctx.lineTo(38, -68);
    ctx.lineTo(31, -63);
    ctx.lineTo(32, -55);
    ctx.lineTo(28, -42);
    ctx.quadraticCurveTo(0, -42, -22, -62);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Sukuna black nose-band & cheek tattoo
    ctx.fillStyle = '#09090b';
    ctx.fillRect(18, -74, 16, 4);
    ctx.beginPath();
    ctx.moveTo(-8, -78);
    ctx.lineTo(4, -78);
    ctx.lineTo(0, -64);
    ctx.closePath();
    ctx.fill();

    drawAnimeEye(ctx, 14, -84, 10, 5.5, '#ef4444', '#dc2626', unconscious);
    if (fourEyes) {
      drawAnimeEye(ctx, 4, -74, 6.5, 3.5, '#ef4444', '#dc2626', unconscious);
    }

    // Wicked grin
    ctx.strokeStyle = '#09090b';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(14, -58);
    ctx.quadraticCurveTo(24, -54, 32, -59);
    ctx.stroke();

    if (wounded) {
      ctx.fillStyle = '#b91c1c';
      ctx.fillRect(10, -86, 4, 34);
    }

    // Swept-back spiked dark hair
    ctx.fillStyle = '#09090b';
    ctx.beginPath();
    ctx.moveTo(-36, -68);
    ctx.quadraticCurveTo(-56, -106, -24, -108);
    ctx.quadraticCurveTo(-36, -138, -6, -120);
    ctx.quadraticCurveTo(10, -144, 18, -114);
    ctx.quadraticCurveTo(36, -120, 26, -94);
    ctx.quadraticCurveTo(4, -98, -24, -70);
    ctx.closePath();
    ctx.fill();

    ctx.restore();
    return;
  }

  // Contoured white kimono & hakama silhouette
  ctx.fillStyle = robeFill;
  ctx.strokeStyle = '#09090b';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(-14, -56);
  ctx.quadraticCurveTo(-36, -52, -46, -38);
  ctx.quadraticCurveTo(-38, -2, -32, 34);
  ctx.lineTo(32, 34);
  ctx.quadraticCurveTo(38, -2, 46, -38);
  ctx.quadraticCurveTo(36, -52, 14, -56);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Inner black V-collar
  ctx.fillStyle = '#09090b';
  ctx.beginPath();
  ctx.moveTo(-20, -48);
  ctx.lineTo(20, -48);
  ctx.lineTo(0, -10);
  ctx.closePath();
  ctx.fill();

  // Flowing hakama trousers
  ctx.fillStyle = robeFill;
  ctx.beginPath();
  ctx.moveTo(-32, 34);
  ctx.quadraticCurveTo(-52, 78, -46, 126);
  ctx.lineTo(-8, 126);
  ctx.quadraticCurveTo(-2, 78, 0, 52);
  ctx.quadraticCurveTo(2, 78, 8, 126);
  ctx.lineTo(46, 126);
  ctx.quadraticCurveTo(52, 78, 32, 34);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#09090b';
  ctx.beginPath();
  ctx.roundRect(-34, 26, 68, 13, 4);
  ctx.fill();

  const handMode = stance === 'hand_sign' ? 'hand_sign' : stance === 'crouch_guard' ? 'open_palm' : 'fist';
  drawMuscularArm(ctx, -42, -38, -58, -8, -44, 18, 17, 13, robeFill, skinBase, skinShadow, true, handMode, true);
  if (!missingLeftHand) {
    drawMuscularArm(ctx, 42, -38, 58, -8, 44, 18, 17, 13, robeFill, skinBase, skinShadow, true, handMode, true);
  } else {
    // Severed left wrist bleeding!
    drawMuscularArm(ctx, 42, -38, 56, -12, 46, 4, 17, 11, robeFill, '#991b1b', '#7f1d1d', true, 'fist', false);
  }

  ctx.strokeStyle = rimLeft;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(-45, -38);
  ctx.lineTo(-32, 34);
  ctx.stroke();
  ctx.strokeStyle = rimRight;
  ctx.beginPath();
  ctx.moveTo(45, -38);
  ctx.lineTo(32, 34);
  ctx.stroke();

  // Neck & sculpted jaw
  ctx.fillStyle = skinShadow;
  ctx.beginPath();
  ctx.moveTo(-11, -65);
  ctx.lineTo(11, -65);
  ctx.lineTo(14, -46);
  ctx.lineTo(-14, -46);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = skinBase;
  ctx.beginPath();
  ctx.moveTo(-22, -104);
  ctx.quadraticCurveTo(0, -110, 22, -104);
  ctx.lineTo(21, -76);
  ctx.quadraticCurveTo(16, -63, 0, -56);
  ctx.quadraticCurveTo(-16, -63, -21, -76);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#09090b';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Sukuna markings
  ctx.fillStyle = '#09090b';
  ctx.fillRect(-10, -102, 20, 4);
  ctx.beginPath();
  ctx.moveTo(-11, -80);
  ctx.lineTo(11, -80);
  ctx.lineTo(6, -74);
  ctx.lineTo(-6, -74);
  ctx.closePath();
  ctx.fill();

  drawAnimeEye(ctx, -10, -87, 8, 5, '#ef4444', '#ef4444', unconscious);
  drawAnimeEye(ctx, 10, -87, 8, 5, '#ef4444', '#ef4444', unconscious);
  if (fourEyes) {
    drawAnimeEye(ctx, -15, -77, 5.5, 3.2, '#ef4444', '#ef4444', unconscious);
    drawAnimeEye(ctx, 15, -77, 5.5, 3.2, '#ef4444', '#ef4444', unconscious);
  }

  ctx.strokeStyle = '#09090b';
  ctx.lineWidth = 2;
  ctx.beginPath();
  if (stance === 'hand_sign') {
    ctx.moveTo(-10, -66);
    ctx.quadraticCurveTo(0, -59, 10, -68);
  } else {
    ctx.moveTo(-8, -66);
    ctx.quadraticCurveTo(1, -63, 9, -68);
  }
  ctx.stroke();

  if (wounded) {
    ctx.fillStyle = '#b91c1c';
    ctx.fillRect(-17, -89, 6, 26);
    ctx.fillRect(10, -83, 4, 22);
  }

  ctx.fillStyle = '#09090b';
  ctx.beginPath();
  ctx.moveTo(-25, -92);
  ctx.quadraticCurveTo(-30, -124, -14, -106);
  ctx.quadraticCurveTo(-4, -136, 4, -106);
  ctx.quadraticCurveTo(18, -132 + wind * 0.4, 20, -104);
  ctx.quadraticCurveTo(32, -116, 25, -92);
  ctx.quadraticCurveTo(0, -98, -25, -92);
  ctx.closePath();
  ctx.fill();

  ctx.restore();
}

export function drawKenjaku(ctx: CanvasRenderingContext2D, x: number, y: number, scale: number, shocked = false): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);

  ctx.fillStyle = '#09090b';
  ctx.beginPath();
  ctx.moveTo(-18, -50);
  ctx.quadraticCurveTo(-48, -42, -58, 110);
  ctx.lineTo(58, 110);
  ctx.quadraticCurveTo(48, -42, 18, -50);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#a16207';
  ctx.beginPath();
  ctx.moveTo(-34, -40);
  ctx.lineTo(-14, -40);
  ctx.lineTo(34, 52);
  ctx.lineTo(14, 52);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#f3d9c6';
  ctx.beginPath();
  ctx.moveTo(-21, -104);
  ctx.quadraticCurveTo(0, -110, 21, -104);
  ctx.lineTo(20, -74);
  ctx.quadraticCurveTo(14, -62, 0, -56);
  ctx.quadraticCurveTo(-14, -62, -20, -74);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = '#18181b';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-21, -94);
  ctx.lineTo(21, -94);
  for (let i = -18; i <= 18; i += 6) {
    ctx.moveTo(i, -98);
    ctx.lineTo(i, -90);
  }
  ctx.stroke();

  drawAnimeEye(ctx, -10, -81, 8, shocked ? 7 : 4.5, '#78350f', '#000000');
  drawAnimeEye(ctx, 10, -81, 8, shocked ? 7 : 4.5, '#78350f', '#000000');

  ctx.fillStyle = '#09090b';
  ctx.beginPath();
  ctx.roundRect(-26, -108, 52, 14, 6);
  ctx.fill();
  ctx.fillRect(-28, -94, 7, 72);
  ctx.fillRect(21, -94, 7, 72);
  ctx.beginPath();
  ctx.arc(-24, -74, 5, 0, Math.PI * 2);
  ctx.arc(24, -74, 5, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

export function drawUtahime(ctx: CanvasRenderingContext2D, x: number, y: number, scale: number, time: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);

  const sway = Math.sin(time * 4.2) * 8;
  // Swirling crimson hakama skirt
  ctx.fillStyle = '#b91c1c';
  ctx.strokeStyle = '#09090b';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-22, -6);
  ctx.lineTo(22, -6);
  ctx.quadraticCurveTo(44 + sway, 46, 52 + sway, 92);
  ctx.lineTo(-48 + sway * 0.5, 92);
  ctx.quadraticCurveTo(-38, 46, -22, -6);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Flowing white shrine maiden haori sleeves
  ctx.fillStyle = '#f8fafc';
  ctx.beginPath();
  ctx.moveTo(-24, -52);
  ctx.lineTo(24, -52);
  ctx.lineTo(32, -4);
  ctx.lineTo(-32, -4);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Dancing outstretched arms
  drawMuscularArm(ctx, -24, -48, -56, -24, -78 + sway, -56, 22, 20, '#f8fafc', '#fde8d7', '#d6b4a1', false, 'open_palm');
  drawMuscularArm(ctx, 24, -48, 58, -32, 86 + sway, -12, 22, 20, '#f8fafc', '#fde8d7', '#d6b4a1', false, 'open_palm');

  // Head & flowing dark hair with white bow
  ctx.fillStyle = '#fde8d7';
  ctx.beginPath();
  ctx.arc(0, -76, 17, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#09090b';
  ctx.beginPath();
  ctx.moveTo(-20, -80);
  ctx.quadraticCurveTo(0, -104, 20, -80);
  ctx.quadraticCurveTo(38 + sway, -42, 42 + sway, -16);
  ctx.lineTo(14, -44);
  ctx.lineTo(-14, -44);
  ctx.quadraticCurveTo(-34 + sway * 0.5, -20, -20, -80);
  ctx.fill();

  // White hair bow
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(0, -96, 6, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

export function drawMahoraga(ctx: CanvasRenderingContext2D, x: number, y: number, scale: number, time: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);

  // Massive sculpted pale torso & rib striations
  ctx.fillStyle = '#e2e8f0';
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(-72, -54);
  ctx.quadraticCurveTo(0, -68, 72, -54);
  ctx.quadraticCurveTo(58, 4, 42, 54);
  ctx.lineTo(-42, 54);
  ctx.quadraticCurveTo(-58, 4, -72, -54);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  drawMuscularArm(ctx, -68, -46, -92, -4, -76, 48, 26, 20, '#e2e8f0', '#e2e8f0', '#94a3b8', true, 'open_palm');
  drawMuscularArm(ctx, 68, -46, 92, -4, 76, 48, 26, 20, '#e2e8f0', '#e2e8f0', '#94a3b8', true, 'fist');

  // Blade of Extermination attached to right forearm
  ctx.fillStyle = '#f8fafc';
  ctx.strokeStyle = '#0f172a';
  ctx.beginPath();
  ctx.moveTo(76, 12);
  ctx.lineTo(118, 78);
  ctx.lineTo(72, 46);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#09090b';
  ctx.beginPath();
  ctx.moveTo(-44, 54);
  ctx.lineTo(44, 54);
  ctx.quadraticCurveTo(64, 102, 62, 146);
  ctx.lineTo(-62, 146);
  ctx.quadraticCurveTo(-64, 102, -44, 54);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#f8fafc';
  ctx.beginPath();
  ctx.ellipse(0, -84, 24, 34, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Four-winged head crest
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(side * 16, -90);
    ctx.quadraticCurveTo(side * 68, -118 + Math.sin(time * 6) * 5, side * 102, -80);
    ctx.lineTo(side * 24, -75);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  ctx.fillStyle = '#09090b';
  ctx.beginPath();
  ctx.roundRect(-15, -72, 30, 12, 3);
  ctx.fill();

  ctx.restore();
}

export function drawYuji(ctx: CanvasRenderingContext2D, x: number, y: number, scale: number, bustOnly = false): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);

  // Dark teal Jujutsu Tech jacket shoulders
  ctx.fillStyle = '#115e59';
  ctx.strokeStyle = '#09090b';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(-20, -48);
  ctx.quadraticCurveTo(-48, -40, -56, 30);
  ctx.lineTo(56, 30);
  ctx.quadraticCurveTo(48, -40, 20, -48);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  if (!bustOnly) {
    ctx.fillStyle = '#0f766e';
    ctx.beginPath();
    ctx.moveTo(-34, 30);
    ctx.lineTo(-42, 118);
    ctx.lineTo(-8, 118);
    ctx.lineTo(0, 56);
    ctx.lineTo(8, 118);
    ctx.lineTo(42, 118);
    ctx.lineTo(34, 30);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // Iconic crimson hoodie collar
  ctx.fillStyle = '#e11d48';
  ctx.beginPath();
  ctx.moveTo(-34, -46);
  ctx.quadraticCurveTo(0, -32, 34, -46);
  ctx.lineTo(38, -22);
  ctx.quadraticCurveTo(0, -10, -38, -22);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Neck & sculpted jawline
  ctx.fillStyle = '#e2baa2';
  ctx.fillRect(-10, -64, 20, 20);
  ctx.fillStyle = '#fde2d0';
  ctx.beginPath();
  ctx.moveTo(-21, -102);
  ctx.quadraticCurveTo(0, -108, 21, -102);
  ctx.lineTo(20, -76);
  ctx.quadraticCurveTo(14, -62, 0, -56);
  ctx.quadraticCurveTo(-14, -62, -20, -76);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  drawAnimeEye(ctx, -9, -82, 7.5, 4.8, '#92400e', '#f59e0b');
  drawAnimeEye(ctx, 9, -82, 7.5, 4.8, '#92400e', '#f59e0b');

  // Dark undercut + coral-pink spiky hair
  ctx.fillStyle = '#18181b';
  ctx.fillRect(-22, -92, 44, 10);
  ctx.fillStyle = '#fda4af';
  ctx.beginPath();
  ctx.moveTo(-27, -88);
  ctx.quadraticCurveTo(-34, -118, -14, -106);
  ctx.quadraticCurveTo(-4, -134, 4, -108);
  ctx.quadraticCurveTo(18, -130, 20, -104);
  ctx.quadraticCurveTo(34, -114, 26, -88);
  ctx.quadraticCurveTo(10, -96, 0, -84);
  ctx.quadraticCurveTo(-10, -96, -27, -88);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.restore();
}
