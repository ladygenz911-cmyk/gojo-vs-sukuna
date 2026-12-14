import { type TimelineScene } from '../data/timelineData';
import { getSceneProgress } from '../utils/timelineValidation';
import {
  drawGojo,
  drawGojoEyeECU,
  drawKenjaku,
  drawMahoraga,
  drawSukuna,
  drawUtahime,
  drawYuji,
} from './characterPainters';
import {
  draw3DCityscape,
  drawChromaticSplitEffect,
  drawCleaveSlashes,
  drawDebrisField,
  drawDharmaWheel,
  drawEnergyOrb,
  drawFracturedRuins,
  drawHalftoneOverlay,
  drawImpactFlashFrame,
  drawJujutsuHighCourtyard,
  drawNeonMagicGrid,
  drawPrisonRealmCube,
  drawRecursiveLightning,
  drawSakugaSmearArc,
  drawShrineTemple,
  drawSpeedlines,
  drawVolumetricSmoke,
  seededRandom,
} from './vfxEffects';

export interface RenderOptions {
  timeSec: number;
  scene: TimelineScene;
  cameraShakeEnabled: boolean;
  mangaBwEnabled: boolean;
  aspect: '16:9' | '9:16';
  showCaptions: boolean;
}

function drawKineticTitle(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  text: string,
  yRatio: number,
  color: string,
  strokeColor: string,
  sizePx: number
): void {
  ctx.save();
  ctx.font = `800 ${Math.round(sizePx)}px "Barlow Condensed", sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = Math.max(3, sizePx * 0.1);
  ctx.strokeStyle = strokeColor;
  ctx.strokeText(text, w / 2, h * yRatio, w * 0.9);
  ctx.fillStyle = color;
  ctx.fillText(text, w / 2, h * yRatio, w * 0.9);
  ctx.restore();
}

function drawSubtitleBar(ctx: CanvasRenderingContext2D, w: number, h: number, text: string, glowColor = '#09090b'): void {
  if (!text || text === 'None') return;
  ctx.save();
  const fontSize = Math.max(15, Math.min(w, h) * 0.036);
  ctx.font = `700 ${Math.round(fontSize)}px "Plus Jakarta Sans", sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const y = h * 0.89;
  ctx.lineWidth = 5;
  ctx.strokeStyle = glowColor === '#09090b' ? '#050507' : glowColor;
  ctx.strokeText(text, w / 2, y, w * 0.88);
  ctx.fillStyle = '#ffffff';
  ctx.fillText(text, w / 2, y, w * 0.88);
  ctx.restore();
}

function drawCinematicVignette(ctx: CanvasRenderingContext2D, w: number, h: number, strength = 0.45): void {
  const g = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.32, w / 2, h / 2, Math.max(w, h) * 0.72);
  g.addColorStop(0, 'rgba(0,0,0,0)');
  g.addColorStop(1, `rgba(0,0,0,${strength})`);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
}

export function renderSceneFrame(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  opts: RenderOptions
): void {
  const { timeSec, scene, cameraShakeEnabled, mangaBwEnabled, showCaptions } = opts;
  const p = getSceneProgress(timeSec, scene);
  const unit = Math.min(w, h) / 720;

  ctx.save();

  if (cameraShakeEnabled && scene.shakeLevel > 0.02) {
    const freq = 42;
    const amp = scene.shakeLevel * 15 * unit * (0.6 + 0.4 * Math.sin(p * Math.PI));
    const sx = (seededRandom(Math.floor(timeSec * freq) * 7 + 1) * 2 - 1) * amp;
    const sy = (seededRandom(Math.floor(timeSec * freq) * 13 + 3) * 2 - 1) * amp;
    ctx.translate(sx, sy);
  }

  ctx.fillStyle = '#050508';
  ctx.fillRect(-30, -30, w + 60, h + 60);

  switch (scene.rendererId) {
    case 'prison_realm': {
      if (p < 0.62) {
        const bg = ctx.createRadialGradient(w / 2, h / 2, 16, w / 2, h / 2, w * 0.75);
        bg.addColorStop(0, '#f3e8ff');
        bg.addColorStop(0.35, '#a855f7');
        bg.addColorStop(1, '#2e1065');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, w, h);
        drawVolumetricSmoke(ctx, w, h, p, 'rgba(147,51,234,0.45)', 'rgba(255,255,255,0.45)', 14, 11);
        drawPrisonRealmCube(ctx, w / 2, h / 2, 74 * unit, Math.PI / 4 + p * 0.45, false, timeSec);
        if (p > 0.34) {
          const beamW = (p - 0.34) * w * 1.5;
          ctx.fillStyle = 'rgba(255,255,255,0.94)';
          ctx.fillRect(w / 2 - beamW / 2, 0, beamW, h);
        }
      } else {
        ctx.fillStyle = '#040406';
        ctx.fillRect(0, 0, w, h);
        drawKineticTitle(ctx, w, h, '呪術廻戦', 0.5, '#040406', '#f8fafc', 92 * unit);
      }
      break;
    }

    case 'underwater_seal': {
      const sea = ctx.createLinearGradient(0, 0, 0, h);
      sea.addColorStop(0, '#0369a1');
      sea.addColorStop(0.45, '#0c4a6e');
      sea.addColorStop(1, '#020617');
      ctx.fillStyle = sea;
      ctx.fillRect(0, 0, w, h);

      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 7; i++) {
        ctx.fillStyle = 'rgba(56, 189, 248, 0.11)';
        ctx.beginPath();
        ctx.moveTo(w * (0.08 + i * 0.14), 0);
        ctx.lineTo(w * (0.18 + i * 0.14), 0);
        ctx.lineTo(w * (0.36 + i * 0.13), h);
        ctx.lineTo(w * (0.16 + i * 0.13), h);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();

      // Glowing cyan abyssal sphere matching 00:05 frame
      drawEnergyOrb(ctx, w * 0.5, h * 0.44, (32 + p * 18) * unit, '#ffffff', '#22d3ee', 'rgba(2,132,199,0)', timeSec);
      drawPrisonRealmCube(ctx, w * 0.5, h * 0.54 + Math.sin(timeSec * 2) * 10 * unit, 52 * unit, 0.3 + p * 0.25, true, timeSec);

      for (let i = 0; i < 18; i++) {
        const bx = seededRandom(i * 19 + 5) * w;
        const by = (1 - ((seededRandom(i * 31 + 2) + p * 0.85) % 1)) * h;
        const br = (5 + seededRandom(i * 7) * 16) * unit;
        ctx.strokeStyle = 'rgba(186, 230, 253, 0.52)';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(bx, by, br, 0, Math.PI * 2);
        ctx.stroke();
      }
      break;
    }

    case 'six_eyes_geyser': {
      if (p < 0.35) {
        drawGojoEyeECU(ctx, w, h, p * 2.5, timeSec, '#38bdf8');
      } else if (p < 0.72) {
        const sky = ctx.createLinearGradient(0, 0, 0, h);
        sky.addColorStop(0, '#020617');
        sky.addColorStop(1, '#0369a1');
        ctx.fillStyle = sky;
        ctx.fillRect(0, 0, w, h);
        drawVolumetricSmoke(ctx, w, h, p, 'rgba(224,242,254,0.85)', 'rgba(56,189,248,0.8)', 18, 22);
        drawDebrisField(ctx, w, h, p, 24, 9, true);
      } else {
        const navy = ctx.createLinearGradient(0, 0, 0, h);
        navy.addColorStop(0, '#020617');
        navy.addColorStop(1, '#0f172a');
        ctx.fillStyle = navy;
        ctx.fillRect(0, 0, w, h);
        drawEnergyOrb(ctx, w * 0.7, h * 0.48, 88 * unit, '#ffffff', '#7dd3fc', 'rgba(14,165,233,0)', timeSec);
        drawGojo(ctx, { x: w * 0.44, y: h * 0.48, scale: 1.05 * unit, time: timeSec, progress: p });
      }
      break;
    }

    case 'kenjaku_standoff': {
      // Cool blue sky bloom from right + Kenjaku smug angle (00:10 frame!)
      const daylight = ctx.createLinearGradient(0, 0, w, h);
      daylight.addColorStop(0, '#1e293b');
      daylight.addColorStop(0.55, '#475569');
      daylight.addColorStop(1, '#bae6fd');
      ctx.fillStyle = daylight;
      ctx.fillRect(0, 0, w, h);
      draw3DCityscape(ctx, w, h, {
        mode: 'canyon_up',
        progress: p,
        time: timeSec,
        skyTop: '#0f172a',
        skyBottom: '#64748b',
        buildingFront: '#1e293b',
        buildingSide: '#0f172a',
        windowGlow: 'rgba(186,230,253,0.45)',
      });
      if (p < 0.72) {
        drawKenjaku(ctx, w * 0.34, h * 0.68, 2.35 * unit);
        drawEnergyOrb(ctx, w * 0.85, h * 0.3, 120 * unit, '#ffffff', '#bae6fd', 'rgba(186,230,253,0)', timeSec);
        if (showCaptions) drawSubtitleBar(ctx, w, h, 'Que demonios eres tu ?');
      } else {
        drawGojo(ctx, { x: w * 0.48, y: h * 0.72, scale: 2.35 * unit, time: timeSec, progress: p, stance: 'profile_right' });
      }
      break;
    }

    case 'red_threat': {
      // Top-down red lit ruins (00:15 frame!) -> Dual rim-lit Gojo -> Kenjaku shock
      if (p < 0.45) {
        draw3DCityscape(ctx, w, h, {
          mode: 'aerial_spin',
          progress: p,
          time: timeSec,
          skyTop: '#18050a',
          skyBottom: '#7f1d1d',
          buildingFront: '#27272a',
          buildingSide: '#09090b',
          windowGlow: 'rgba(248,113,113,0.45)',
        });
        drawEnergyOrb(ctx, w * 0.42, h * 0.45, 72 * unit, '#ffffff', '#ef4444', 'rgba(220,38,38,0)', timeSec);
        drawRecursiveLightning(ctx, w * 0.42, h * 0.45, w * 0.72, h * 0.56, '#ef4444', '#ffffff', 4 * unit, Math.floor(timeSec * 20));
      } else if (p < 0.82) {
        const bg = ctx.createLinearGradient(0, 0, w, 0);
        bg.addColorStop(0, '#991b1b');
        bg.addColorStop(0.5, '#09090b');
        bg.addColorStop(1, '#1e3a8a');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, w, h);
        drawGojo(ctx, { x: w * 0.5, y: h * 0.74, scale: 2.5 * unit, time: timeSec, progress: p, rimLeft: '#ef4444', rimRight: '#38bdf8' });
        drawEnergyOrb(ctx, w * 0.24, h * 0.4, 38 * unit, '#ffffff', '#ef4444', 'rgba(239,68,68,0)', timeSec);
        if (showCaptions) drawSubtitleBar(ctx, w, h, '¿No crees que debiste elegir mejor tus palabras antes de morir?', '#ef4444');
      } else {
        drawSpeedlines(ctx, w, h, w * 0.35, h * 0.5, 44, 'rgba(239,68,68,0.85)', timeSec, false);
        drawKenjaku(ctx, w * 0.38, h * 0.7, 2.35 * unit, true);
      }
      break;
    }

    case 'ruins_knockback': {
      drawFracturedRuins(ctx, w, h, p, '#3b82f6');
      drawDebrisField(ctx, w, h, p, 30, 33, false);
      drawKenjaku(ctx, w * (0.35 + p * 0.35), h * 0.56, 1.35 * unit, false);
      drawVolumetricSmoke(ctx, w, h, p, 'rgba(30,58,138,0.45)', 'rgba(147,197,253,0.4)', 12, 5);
      break;
    }

    case 'sukuna_arrival': {
      // Matches 00:25 Sukuna profile -> canyon -> 00:29 Gojo profile "Tiempo sin verte"!
      const sky = ctx.createLinearGradient(0, 0, 0, h);
      sky.addColorStop(0, '#0f172a');
      sky.addColorStop(1, '#475569');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, w, h);
      drawVolumetricSmoke(ctx, w, h, p, 'rgba(148,163,184,0.22)', 'rgba(226,232,240,0.28)', 8, 9);

      if (p < 0.42) {
        drawSukuna(ctx, { x: w * 0.42, y: h * 0.72, scale: 2.35 * unit, time: timeSec, progress: p, fourEyes: false, stance: 'profile_right' });
      } else if (p < 0.72) {
        draw3DCityscape(ctx, w, h, {
          mode: 'canyon_up',
          progress: p,
          time: timeSec,
          skyTop: '#0f172a',
          skyBottom: '#64748b',
          buildingFront: '#1e293b',
          buildingSide: '#09090b',
          windowGlow: 'rgba(226,232,240,0.22)',
        });
        drawGojo(ctx, { x: w * 0.42, y: h * 0.38, scale: 0.45 * unit, time: timeSec, progress: p });
        drawSukuna(ctx, { x: w * 0.58, y: h * 0.38, scale: 0.45 * unit, time: timeSec, progress: p, fourEyes: false });
      } else {
        drawGojo(ctx, { x: w * 0.45, y: h * 0.74, scale: 2.45 * unit, time: timeSec, progress: p, stance: 'profile_right' });
        if (showCaptions) drawSubtitleBar(ctx, w, h, 'Tiempo sin verte');
      }
      break;
    }

    case 'nah_id_win': {
      // Matches 00:30 fiery Sukuna "WOULD YOU LOSE?" -> 00:33 "Nah, I'd Win" -> 00:35 inked Ijichi!
      if (p < 0.42) {
        const fire = ctx.createRadialGradient(w / 2, h / 2, 20, w / 2, h / 2, w * 0.65);
        fire.addColorStop(0, '#dc2626');
        fire.addColorStop(0.5, '#7f1d1d');
        fire.addColorStop(1, '#09090b');
        ctx.fillStyle = fire;
        ctx.fillRect(0, 0, w, h);
        drawSukuna(ctx, { x: w * 0.5, y: h * 0.56, scale: 1.75 * unit, time: timeSec, progress: p, fourEyes: true, rimLeft: '#f97316', rimRight: '#ef4444' });
        drawKineticTitle(ctx, w, h, 'WOULD YOU', 0.44, '#ffffff', '#000000', 34 * unit);
        drawKineticTitle(ctx, w, h, 'LOSE?', 0.55, '#ffffff', '#000000', 86 * unit);
      } else if (p < 0.76) {
        ctx.fillStyle = '#050507';
        ctx.fillRect(0, 0, w, h);
        drawGojo(ctx, { x: w * 0.5, y: h * 0.74, scale: 2.45 * unit, time: timeSec, progress: p, stance: 'profile_right', sketchMode: true });
        drawKineticTitle(ctx, w, h, "Nah, I'd Win", 0.52, '#ffffff', '#0284c7', 74 * unit);
      } else {
        // High-contrast inked manga shock cut
        ctx.fillStyle = '#f4f4f5';
        ctx.fillRect(0, 0, w, h);
        drawHalftoneOverlay(ctx, w, h, 0.24);
        drawSpeedlines(ctx, w, h, w / 2, h / 2, 42, '#09090b', timeSec, true);
        drawGojoEyeECU(ctx, w, h, p, timeSec, '#a855f7', true);
      }
      break;
    }

    case 'utahime_ritual': {
      // Matches 00:40 neon magenta magic grid + vertical pink beams + swirling Utahime!
      draw3DCityscape(ctx, w, h, {
        mode: 'canyon_up',
        progress: p,
        time: timeSec,
        skyTop: '#0284c7',
        skyBottom: '#7e22ce',
        buildingFront: '#1e1b4b',
        buildingSide: '#09090b',
        windowGlow: 'rgba(232,121,249,0.55)',
      });
      drawNeonMagicGrid(ctx, w, h, p, timeSec);
      drawUtahime(ctx, w * 0.5, h * 0.56, 1.35 * unit, timeSec);
      break;
    }

    case 'shinjuku_escalation':
    case 'violet_embers_charge': {
      if (scene.rendererId === 'violet_embers_charge' && p < 0.4) {
        // 00:50 Gojo ECU in violet shadow!
        drawGojoEyeECU(ctx, w, h, p * 2, timeSec, '#c084fc');
        drawVolumetricSmoke(ctx, w, h, p, 'rgba(88,28,135,0.45)', 'rgba(192,132,252,0.35)', 10, 4);
      } else {
        const darkSky = scene.rendererId === 'violet_embers_charge' || p > 0.45;
        draw3DCityscape(ctx, w, h, {
          mode: p > 0.65 ? 'aerial_spin' : 'canyon_up',
          progress: p,
          time: timeSec,
          skyTop: darkSky ? '#120321' : '#0284c7',
          skyBottom: darkSky ? '#581c87' : '#7dd3fc',
          buildingFront: darkSky ? '#181028' : '#334155',
          buildingSide: '#09090b',
          windowGlow: darkSky ? 'rgba(217, 70, 239, 0.6)' : 'rgba(224, 242, 254, 0.5)',
          tiltAngle: scene.rendererId === 'violet_embers_charge' ? -0.1 : 0,
        });
        if (scene.rendererId === 'shinjuku_escalation' && p < 0.55) {
          drawSukuna(ctx, { x: w * 0.5, y: h * 0.68, scale: 2.15 * unit, time: timeSec, progress: p, fourEyes: true, rimLeft: '#dc2626', rimRight: '#dc2626' });
        } else {
          drawGojo(ctx, { x: w * 0.45, y: h * 0.64, scale: 1.8 * unit, time: timeSec, progress: p, stance: 'sprint_dash', rimLeft: '#a855f7', rimRight: '#38bdf8' });
          drawDebrisField(ctx, w, h, p, 22, 77, false);
        }
        drawSpeedlines(ctx, w, h, w * 0.5, h * 0.5, 24, 'rgba(192, 132, 252, 0.4)', timeSec, false);
      }
      break;
    }

    case 'hollow_purple_ignite':
    case 'hollow_purple_200': {
      const is200 = scene.rendererId === 'hollow_purple_200';
      if (is200 && p > 0.72) {
        // 01:15 manga staircase smoke reveal!
        ctx.fillStyle = '#e4e4e7';
        ctx.fillRect(0, 0, w, h);
        drawHalftoneOverlay(ctx, w, h, 0.22);
        drawFracturedRuins(ctx, w, h, p, '#09090b');
        drawVolumetricSmoke(ctx, w, h, p, 'rgba(120, 53, 15, 0.55)', 'rgba(244, 244, 245, 0.65)', 18, 31);
        drawSukuna(ctx, { x: w * 0.76, y: h * 0.62, scale: 1.45 * unit, time: timeSec, progress: p, sketchMode: true, wounded: true });
      } else if (!is200 && p > 0.65) {
        // 01:05 horizontal purple motion blur beam streak!
        const g = ctx.createLinearGradient(0, 0, 0, h);
        g.addColorStop(0, '#0284c7');
        g.addColorStop(0.5, '#d946ef');
        g.addColorStop(1, '#3b0764');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, w, h);
        drawSpeedlines(ctx, w, h, w / 2, h / 2, 54, 'rgba(255,255,255,0.65)', timeSec, false);
      } else {
        draw3DCityscape(ctx, w, h, {
          mode: is200 ? 'collapsing' : 'canyon_up',
          progress: p,
          time: timeSec,
          skyTop: '#0f051d',
          skyBottom: '#3b0764',
          buildingFront: '#111827',
          buildingSide: '#050508',
          windowGlow: 'rgba(232, 121, 249, 0.6)',
          slicedPurple: is200,
        });

        const orbX = is200 ? w * (0.24 + p * 0.54) : w * 0.5;
        const orbY = is200 ? h * 0.46 : h * (0.58 - p * 0.14);
        const orbRad = (is200 ? 145 : 92) * unit;
        drawEnergyOrb(ctx, orbX, orbY, orbRad, '#fdf4ff', '#d946ef', 'rgba(147,51,234,0)', timeSec);

        for (let i = 0; i < 6; i++) {
          const ang = (i / 6) * Math.PI * 2 + timeSec * 3;
          drawRecursiveLightning(
            ctx,
            orbX,
            orbY,
            orbX + Math.cos(ang) * 300 * unit,
            orbY + Math.sin(ang) * 260 * unit,
            '#d946ef',
            '#ffffff',
            3.5 * unit,
            Math.floor(timeSec * 24) + i * 17,
            3
          );
        }

        if (is200 && p > 0.45) {
          drawSukuna(ctx, { x: w * 0.78, y: h * 0.58, scale: 1.3 * unit, time: timeSec, progress: p, stance: 'crouch_guard', rimLeft: '#e879f9', rimRight: '#a855f7' });
        } else {
          drawGojo(ctx, { x: w * 0.25, y: h * 0.62, scale: 1.35 * unit, time: timeSec, progress: p, stance: 'punch_lunge', rimLeft: '#e879f9', rimRight: '#c084fc' });
        }
        drawDebrisField(ctx, w, h, p, 30, 88, true);
      }
      break;
    }

    case 'challenger_split': {
      if (p < 0.4) {
        // 01:20 soft glowing Six Eyes in cyan mist
        drawGojoEyeECU(ctx, w, h, p * 2, timeSec, '#7dd3fc');
        drawVolumetricSmoke(ctx, w, h, p, 'rgba(56,189,248,0.28)', 'rgba(224,242,254,0.45)', 12, 12);
      } else if (p < 0.72) {
        draw3DCityscape(ctx, w, h, {
          mode: 'canyon_up',
          progress: p,
          time: timeSec,
          skyTop: '#0369a1',
          skyBottom: '#7dd3fc',
          buildingFront: '#1e3a8a',
          buildingSide: '#0f172a',
          windowGlow: 'rgba(186,230,253,0.45)',
        });
        drawGojo(ctx, { x: w * 0.5, y: h * 0.68, scale: 1.9 * unit, time: timeSec, progress: p, stance: 'profile_right' });
        if (showCaptions) drawSubtitleBar(ctx, w, h, "You're the challenger here.");
      } else {
        ctx.fillStyle = '#09090b';
        ctx.fillRect(0, 0, w, h);

        ctx.save();
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(w * 0.52, 0);
        ctx.lineTo(w * 0.48, h);
        ctx.lineTo(0, h);
        ctx.closePath();
        ctx.clip();
        drawVolumetricSmoke(ctx, w * 0.5, h, p, 'rgba(185,28,28,0.55)', 'rgba(248,113,113,0.35)', 10, 4);
        drawSukuna(ctx, { x: w * 0.26, y: h * 0.72, scale: 2.3 * unit, time: timeSec, progress: p, rimLeft: '#ef4444', rimRight: '#ef4444' });
        ctx.restore();

        ctx.save();
        ctx.beginPath();
        ctx.moveTo(w * 0.52, 0);
        ctx.lineTo(w, 0);
        ctx.lineTo(w, h);
        ctx.lineTo(w * 0.48, h);
        ctx.closePath();
        ctx.clip();
        drawVolumetricSmoke(ctx, w, h, p, 'rgba(2,132,199,0.5)', 'rgba(125,211,252,0.4)', 10, 8);
        drawGojo(ctx, { x: w * 0.74, y: h * 0.72, scale: 2.3 * unit, time: timeSec, progress: p, rimLeft: '#38bdf8', rimRight: '#38bdf8' });
        ctx.restore();

        drawRecursiveLightning(ctx, w * 0.52, 0, w * 0.48, h, '#000000', '#e4e4e7', 5 * unit, 99);
      }
      break;
    }

    case 'blue_fists_collapse':
    case 'smoke_parting_signs': {
      draw3DCityscape(ctx, w, h, {
        mode: 'collapsing',
        progress: p,
        time: timeSec,
        skyTop: '#0c4a6e',
        skyBottom: '#94a3b8',
        buildingFront: '#1e293b',
        buildingSide: '#09090b',
        windowGlow: 'rgba(186,230,253,0.45)',
        tiltAngle: 0.14 * Math.sin(p * Math.PI),
      });
      drawGojo(ctx, { x: w * 0.36, y: h * 0.62, scale: 1.42 * unit, time: timeSec, progress: p, stance: 'punch_lunge' });
      drawSukuna(ctx, { x: w * 0.64, y: h * 0.62, scale: 1.42 * unit, time: timeSec, progress: p, stance: 'crouch_guard' });
      drawEnergyOrb(ctx, w * 0.46, h * 0.56, 38 * unit, '#ffffff', '#38bdf8', 'rgba(2,132,199,0)', timeSec);
      drawDebrisField(ctx, w, h, p, 34, 41, true);
      if (scene.rendererId === 'smoke_parting_signs') {
        drawVolumetricSmoke(ctx, w, h, p, 'rgba(120,53,15,0.6)', 'rgba(214,211,209,0.4)', 16, 15);
      }
      break;
    }

    case 'domain_clash_wide':
    case 'malevolent_shrine_cuts': {
      if (scene.rendererId === 'domain_clash_wide' && p < 0.25) {
        // 01:45 stark black screen with white slash vectors!
        ctx.fillStyle = '#040406';
        ctx.fillRect(0, 0, w, h);
        drawCleaveSlashes(ctx, w, h, timeSec, 14, '#ffffff');
      } else {
        const bg = ctx.createRadialGradient(w * 0.5, h * 0.45, 20, w * 0.5, h * 0.45, w * 0.75);
        bg.addColorStop(0, '#dc2626');
        bg.addColorStop(0.55, '#7f1d1d');
        bg.addColorStop(1, '#090508');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, w, h);

        drawShrineTemple(ctx, scene.rendererId === 'malevolent_shrine_cuts' ? w * 0.5 : w * 0.7, h * 0.54, 1.35 * unit, '#ef4444');
        if (scene.rendererId === 'domain_clash_wide') {
          drawEnergyOrb(ctx, w * 0.25, h * 0.5, 110 * unit, '#e0f2fe', '#a855f7', 'rgba(56,189,248,0)', timeSec);
          drawGojo(ctx, { x: w * 0.28, y: h * 0.64, scale: 1.35 * unit, time: timeSec, progress: p, stance: 'hand_sign' });
          drawSukuna(ctx, { x: w * 0.7, y: h * 0.36, scale: 0.9 * unit, time: timeSec, progress: p, stance: 'hand_sign' });
        } else {
          // 01:50 Blood crimson shrine slashes raining on Gojo!
          drawVolumetricSmoke(ctx, w, h, p, 'rgba(153,27,27,0.45)', 'rgba(239,68,68,0.28)', 12, 18);
          drawGojo(ctx, { x: w * 0.5, y: h * 0.65, scale: 1.85 * unit, time: timeSec, progress: p, wounded: true, rimLeft: '#ef4444', rimRight: '#ef4444' });
          drawCleaveSlashes(ctx, w, h, timeSec, 22, '#ef4444');
        }
      }
      break;
    }

    case 'sketch_sakuga_cqc':
    case 'sketch_clinch_breach': {
      // Matches 01:55–02:00 raw black-ink-on-white sakuga animation!
      ctx.fillStyle = '#fafafa';
      ctx.fillRect(0, 0, w, h);
      drawSpeedlines(ctx, w, h, w / 2, h / 2, 42, 'rgba(24,24,27,0.35)', timeSec, true);

      if (p < 0.45) {
        drawGojo(ctx, { x: w * (0.4 + p * 0.25), y: h * 0.56, scale: 1.65 * unit, time: timeSec, progress: p, sketchMode: true, stance: 'aerial_kick' });
        drawSukuna(ctx, { x: w * 0.65, y: h * 0.6, scale: 1.55 * unit, time: timeSec, progress: p, sketchMode: true, stance: 'crouch_guard' });
        drawSakugaSmearArc(ctx, w * 0.52, h * 0.52, 150 * unit, -0.8, 0.7, 'rgba(9,9,11,0.85)', true);
      } else if (p < 0.72) {
        // Fierce inked Sukuna close-up grin (02:00 frame!)
        drawSukuna(ctx, { x: w * 0.5, y: h * 0.76, scale: 2.55 * unit, time: timeSec, progress: p, sketchMode: true, fourEyes: true });
      } else {
        drawGojo(ctx, { x: w * 0.42, y: h * 0.6, scale: 1.6 * unit, time: timeSec, progress: p, sketchMode: true, stance: 'punch_lunge' });
        drawSukuna(ctx, { x: w * 0.62, y: h * 0.6, scale: 1.6 * unit, time: timeSec, progress: p, sketchMode: true });
        drawRecursiveLightning(ctx, w * 0.3, h * 0.42, w * 0.72, h * 0.58, '#e11d48', '#18181b', 3.5 * unit, Math.floor(timeSec * 22));
      }
      break;
    }

    case 'point_blank_red': {
      // Matches 02:05–02:10 dark crimson-and-black melee clinch -> text flash -> explosion!
      const redBg = ctx.createRadialGradient(w * 0.5, h * 0.5, 30, w * 0.5, h * 0.5, w * 0.75);
      redBg.addColorStop(0, '#dc2626');
      redBg.addColorStop(0.55, '#450a0a');
      redBg.addColorStop(1, '#050507');
      ctx.fillStyle = redBg;
      ctx.fillRect(0, 0, w, h);

      if (p > 0.35 && p < 0.52) {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, w, h);
        drawKineticTitle(ctx, w, h, 'IS GOJO... GOING TO LOSE?!', 0.5, '#09090b', '#ffffff', 62 * unit);
      } else if (p < 0.35) {
        // Tight red/black comic clinch with blood slash sparks (02:05-02:10!)
        drawGojo(ctx, { x: w * 0.38, y: h * 0.66, scale: 1.95 * unit, time: timeSec, progress: p, wounded: true, stance: 'punch_lunge', rimLeft: '#ef4444', rimRight: '#ef4444' });
        drawSukuna(ctx, { x: w * 0.62, y: h * 0.66, scale: 1.95 * unit, time: timeSec, progress: p, wounded: true, rimLeft: '#ef4444', rimRight: '#ef4444' });
        drawCleaveSlashes(ctx, w, h, timeSec, 10, '#ef4444');
      } else {
        drawGojo(ctx, { x: w * 0.35, y: h * 0.62, scale: 1.6 * unit, time: timeSec, progress: p, wounded: true, stance: 'punch_lunge' });
        drawSukuna(ctx, { x: w * 0.64, y: h * 0.62, scale: 1.6 * unit, time: timeSec, progress: p, wounded: true });
        drawEnergyOrb(ctx, w * 0.52, h * 0.5, 64 * unit * (0.5 + p), '#ffffff', '#ef4444', 'rgba(220,38,38,0)', timeSec);
        drawVolumetricSmoke(ctx, w, h, p, 'rgba(63,63,70,0.65)', 'rgba(251,146,60,0.55)', 16, 48);
      }
      break;
    }

    case 'domain_rematch':
    case 'shrine_ruins_standoff':
    case 'aerial_domain_shatter': {
      // Matches 02:15 cyan Gojo -> 02:20 orange-lit street -> 02:25 spinning aerial skyscrapers -> 02:30 shockwave!
      if (scene.rendererId === 'domain_rematch' && p < 0.45) {
        const bg = ctx.createLinearGradient(0, 0, w, h);
        bg.addColorStop(0, '#0284c7');
        bg.addColorStop(1, '#05050a');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, w, h);
        drawGojo(ctx, { x: w * 0.48, y: h * 0.7, scale: 2.2 * unit, time: timeSec, progress: p, stance: 'sprint_dash', rimLeft: '#38bdf8', rimRight: '#38bdf8' });
        drawEnergyOrb(ctx, w * 0.72, h * 0.42, 48 * unit, '#ffffff', '#38bdf8', 'rgba(14,165,233,0)', timeSec);
        if (showCaptions) drawKineticTitle(ctx, w, h, 'AGAIN', 0.22, '#38bdf8', '#09090b', 64 * unit);
      } else {
        draw3DCityscape(ctx, w, h, {
          mode: scene.rendererId === 'aerial_domain_shatter' ? 'aerial_spin' : 'canyon_up',
          progress: p,
          time: timeSec,
          skyTop: '#09090b',
          skyBottom: scene.rendererId === 'shrine_ruins_standoff' ? '#431407' : '#1e1b4b',
          buildingFront: '#18181b',
          buildingSide: '#09090b',
          windowGlow: 'rgba(56,189,248,0.35)',
          tiltAngle: scene.rendererId === 'aerial_domain_shatter' ? p * 0.35 : 0.08,
        });

        const sphereRad = (scene.rendererId === 'aerial_domain_shatter' ? 1 - p * 0.35 : 1) * 145 * unit;
        ctx.save();
        const sGrad = ctx.createRadialGradient(w * 0.5, h * 0.42, sphereRad * 0.2, w * 0.5, h * 0.42, sphereRad);
        sGrad.addColorStop(0, '#020204');
        sGrad.addColorStop(0.84, '#1e1b4b');
        sGrad.addColorStop(1, '#a855f7');
        ctx.fillStyle = sGrad;
        ctx.beginPath();
        ctx.arc(w * 0.5, h * 0.42, sphereRad, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        if (scene.rendererId === 'shrine_ruins_standoff') {
          drawGojo(ctx, { x: w * 0.36, y: h * 0.66, scale: 1.45 * unit, time: timeSec, progress: p, wounded: true, stance: 'punch_lunge' });
          drawSukuna(ctx, { x: w * 0.66, y: h * 0.64, scale: 1.45 * unit, time: timeSec, progress: p });
          if (showCaptions) drawKineticTitle(ctx, w, h, '...Not bad, RIGHT?', 0.84, '#38bdf8', '#09090b', 52 * unit);
        } else if (scene.rendererId === 'aerial_domain_shatter' && p > 0.6) {
          drawSpeedlines(ctx, w, h, w / 2, h / 2, 42, '#ffffff', timeSec, true);
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 8 * unit;
          ctx.beginPath();
          ctx.arc(w / 2, h / 2, (p - 0.6) * w * 1.4, 0, Math.PI * 2);
          ctx.stroke();
        }
      }
      break;
    }

    case 'cosmic_shockwave_parry':
    case 'chromatic_lightning': {
      const cosmic = ctx.createLinearGradient(0, 0, w, h);
      cosmic.addColorStop(0, '#1e1b4b');
      cosmic.addColorStop(0.5, '#581c87');
      cosmic.addColorStop(1, '#09090b');
      ctx.fillStyle = cosmic;
      ctx.fillRect(0, 0, w, h);
      drawSpeedlines(ctx, w, h, w / 2, h / 2, 34, 'rgba(192,132,252,0.45)', timeSec, false);

      drawGojo(ctx, { x: w * 0.38, y: h * 0.62, scale: 1.55 * unit, time: timeSec, progress: p, stance: 'punch_lunge' });
      drawSukuna(ctx, { x: w * 0.62, y: h * 0.62, scale: 1.55 * unit, time: timeSec, progress: p, wounded: true, stance: 'crouch_guard' });

      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 6 * unit;
      ctx.beginPath();
      ctx.arc(w * 0.5, h * 0.5, (45 + p * 120) * unit, 0, Math.PI * 2);
      ctx.stroke();
      drawChromaticSplitEffect(ctx, w, h, 0.75, timeSec);
      break;
    }

    case 'highway_overpass': {
      // Matches 02:40 night overpass explosion -> 02:45 daylight overpass sprint!
      const isDay = p > 0.52;
      draw3DCityscape(ctx, w, h, {
        mode: 'overpass_chase',
        progress: p,
        time: timeSec,
        skyTop: isDay ? '#0284c7' : '#0f172a',
        skyBottom: isDay ? '#bae6fd' : '#3f3f46',
        buildingFront: isDay ? '#64748b' : '#1e293b',
        buildingSide: '#0f172a',
        windowGlow: isDay ? 'rgba(255,255,255,0.45)' : 'rgba(251,191,36,0.35)',
      });
      if (!isDay) {
        drawVolumetricSmoke(ctx, w, h, p, 'rgba(120, 53, 15, 0.55)', 'rgba(251, 191, 36, 0.45)', 14, 62);
      }
      drawDebrisField(ctx, w, h, p, 24, 62, false);
      drawGojo(ctx, { x: w * (0.28 + p * 0.16), y: h * 0.66, scale: 1.55 * unit, time: timeSec, progress: p, stance: 'sprint_dash' });
      drawSukuna(ctx, { x: w * 0.72, y: h * 0.58, scale: 1.2 * unit, time: timeSec, progress: p, wounded: true });
      break;
    }

    case 'dharma_wheel_234': {
      // Matches 02:55 daylight Gojo blood drip -> 03:00 Sukuna bleeding eye -> 03:10 sunny aerial + Dharma wheel!
      if (p < 0.34) {
        const sky = ctx.createLinearGradient(0, 0, 0, h);
        sky.addColorStop(0, '#0284c7');
        sky.addColorStop(1, '#e0f2fe');
        ctx.fillStyle = sky;
        ctx.fillRect(0, 0, w, h);
        drawGojo(ctx, { x: w * 0.48, y: h * 0.72, scale: 2.35 * unit, time: timeSec, progress: p, wounded: true, stance: 'profile_right' });
      } else if (p < 0.68) {
        ctx.fillStyle = '#f4f4f5';
        ctx.fillRect(0, 0, w, h);
        drawSukuna(ctx, { x: w * 0.5, y: h * 0.74, scale: 2.55 * unit, time: timeSec, progress: p, wounded: true, sketchMode: true, fourEyes: true });
      } else {
        draw3DCityscape(ctx, w, h, {
          mode: 'aerial_spin',
          progress: p,
          time: timeSec,
          skyTop: '#0284c7',
          skyBottom: '#bae6fd',
          buildingFront: '#cbd5e1',
          buildingSide: '#64748b',
          windowGlow: 'rgba(255,255,255,0.5)',
        });
        drawDharmaWheel(ctx, w * 0.5, h * 0.45, 130 * unit, timeSec * 1.8, true);
      }
      break;
    }

    case 'alleyway_blitz':
    case 'speed_clones_plaza': {
      draw3DCityscape(ctx, w, h, {
        mode: 'canyon_up',
        progress: p,
        time: timeSec,
        skyTop: '#0f172a',
        skyBottom: '#475569',
        buildingFront: '#1e293b',
        buildingSide: '#09090b',
        windowGlow: 'rgba(226,232,240,0.38)',
        tiltAngle: -0.1,
      });
      const clones = scene.rendererId === 'speed_clones_plaza' ? [-2, -1, 0, 1, 2] : [-1, 0, 1];
      clones.forEach((c) => {
        ctx.save();
        ctx.globalAlpha = c === 0 ? 1 : 0.36;
        drawGojo(ctx, { x: w * 0.5 + c * 115 * unit, y: h * 0.62, scale: 1.38 * unit, time: timeSec, progress: p, stance: 'sprint_dash' });
        ctx.restore();
      });
      drawSpeedlines(ctx, w, h, w / 2, h / 2, 32, 'rgba(255,255,255,0.5)', timeSec, false);
      break;
    }

    case 'one_more_spin': {
      ctx.fillStyle = '#050507';
      ctx.fillRect(0, 0, w, h);
      if (p < 0.35) {
        drawKineticTitle(ctx, w, h, 'ONE MORE SPIN', 0.5, '#ffffff', '#09090b', 68 * unit);
      } else if (p < 0.68) {
        drawDharmaWheel(ctx, w / 2, h / 2, 145 * unit, p * 6, false);
      } else {
        const spot = ctx.createRadialGradient(w / 2, 0, 10, w / 2, h * 0.55, w * 0.48);
        spot.addColorStop(0, 'rgba(34,211,238,0.48)');
        spot.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = spot;
        ctx.fillRect(0, 0, w, h);
        drawGojo(ctx, { x: w / 2, y: h * 0.68, scale: 2.0 * unit, time: timeSec, progress: p });
      }
      break;
    }

    case 'mahoraga_duel': {
      draw3DCityscape(ctx, w, h, {
        mode: 'canyon_up',
        progress: p,
        time: timeSec,
        skyTop: '#0f172a',
        skyBottom: '#334155',
        buildingFront: '#1e293b',
        buildingSide: '#09090b',
        windowGlow: 'rgba(186,230,253,0.3)',
      });
      drawGojo(ctx, { x: w * 0.3, y: h * 0.54, scale: 1.38 * unit, time: timeSec, progress: p, stance: 'punch_lunge', rimLeft: '#38bdf8' });
      drawMahoraga(ctx, w * 0.68, h * 0.58, 1.5 * unit, timeSec);
      drawDharmaWheel(ctx, w * 0.68, h * 0.22, 62 * unit, timeSec * 2.5, true);
      drawEnergyOrb(ctx, w * 0.22, h * 0.52, 34 * unit, '#ffffff', '#38bdf8', 'rgba(14,165,233,0)', timeSec);
      break;
    }

    case 'black_flash': {
      // Matches 03:35 red tunnel -> 03:40 crimson Sukuna -> 03:55 chromatic Gojo Six Eyes -> 04:10 B&W ink-paper BLACK FLASH!
      if (p < 0.28) {
        const red = ctx.createRadialGradient(w / 2, h * 0.85, 20, w / 2, h * 0.5, w * 0.8);
        red.addColorStop(0, '#ef4444');
        red.addColorStop(0.5, '#7f1d1d');
        red.addColorStop(1, '#050507');
        ctx.fillStyle = red;
        ctx.fillRect(0, 0, w, h);
        drawEnergyOrb(ctx, w / 2, h * 0.84, 72 * unit, '#ffffff', '#ef4444', 'rgba(220,38,38,0)', timeSec);
        drawSukuna(ctx, { x: w * 0.5, y: h * 0.56, scale: 1.85 * unit, time: timeSec, progress: p, stance: 'crouch_guard', rimLeft: '#ef4444', rimRight: '#ef4444' });
        drawCleaveSlashes(ctx, w, h, timeSec, 14, '#ef4444');
      } else if (p < 0.55) {
        drawGojoEyeECU(ctx, w, h, p * 2, timeSec, '#38bdf8');
        drawChromaticSplitEffect(ctx, w, h, 0.9, timeSec);
        drawSpeedlines(ctx, w, h, w / 2, h / 2, 36, 'rgba(56,189,248,0.65)', timeSec, false);
      } else {
        // 04:10 ICONIC BLACK FLASH ON WHITE INK PAPER!
        ctx.fillStyle = '#f8fafc';
        ctx.fillRect(0, 0, w, h);
        drawHalftoneOverlay(ctx, w, h, 0.16);
        drawSpeedlines(ctx, w, h, w * 0.5, h * 0.5, 40, 'rgba(9,9,11,0.35)', timeSec, true);

        drawGojo(ctx, { x: w * 0.34, y: h * 0.62, scale: 1.85 * unit, time: timeSec, progress: p, sketchMode: true, stance: 'punch_lunge', rimLeft: '#ef4444', rimRight: '#09090b' });
        drawSukuna(ctx, { x: w * 0.68, y: h * 0.64, scale: 1.85 * unit, time: timeSec, progress: p, sketchMode: true, unconscious: true, facing: -1, stance: 'profile_right', rimLeft: '#ef4444' });

        // Thick crimson & black jagged Black Flash lightning
        for (let i = 0; i < 12; i++) {
          const ang = (i / 12) * Math.PI * 2 + timeSec * 5;
          drawRecursiveLightning(
            ctx,
            w * 0.52,
            h * 0.48,
            w * 0.52 + Math.cos(ang) * 380 * unit,
            h * 0.48 + Math.sin(ang) * 310 * unit,
            '#dc2626',
            '#000000',
            7 * unit,
            Math.floor(timeSec * 30) + i * 23,
            4
          );
        }
        drawDharmaWheel(ctx, w * 0.72, h * 0.2, 54 * unit, p * 4, true);
      }
      break;
    }

    case 'downward_slam_retreat':
    case 'agito_3v1_beam': {
      draw3DCityscape(ctx, w, h, {
        mode: 'canyon_up',
        progress: p,
        time: timeSec,
        skyTop: '#0284c7',
        skyBottom: '#bae6fd',
        buildingFront: '#334155',
        buildingSide: '#0f172a',
        windowGlow: 'rgba(255,255,255,0.45)',
      });
      drawMahoraga(ctx, w * 0.64, h * 0.56, 1.55 * unit, timeSec);
      drawDharmaWheel(ctx, w * 0.64, h * 0.22, 64 * unit, timeSec * 2, true);
      drawGojo(ctx, { x: w * 0.32, y: h * 0.66, scale: 1.48 * unit, time: timeSec, progress: p, wounded: true, stance: 'crouch_guard' });
      if (scene.rendererId === 'agito_3v1_beam') {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.fillStyle = 'rgba(239,68,68,0.88)';
        ctx.fillRect(0, h * 0.42, w, 38 * unit);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, h * 0.435, w, 14 * unit);
        ctx.restore();
      }
      break;
    }

    case 'skyscraper_wall_run': {
      // Matches horizontal curtain-wall glass run -> sunset rippling glass roof!
      draw3DCityscape(ctx, w, h, {
        mode: 'wall_run',
        progress: p,
        time: timeSec,
        skyTop: p > 0.6 ? '#0f172a' : '#0284c7',
        skyBottom: p > 0.6 ? '#ea580c' : '#38bdf8',
        buildingFront: p > 0.6 ? '#334155' : '#1e3a8a',
        buildingSide: '#09090b',
        windowGlow: p > 0.6 ? 'rgba(251,146,60,0.65)' : 'rgba(186,230,253,0.65)',
        tiltAngle: -0.18,
      });
      drawGojo(ctx, { x: w * (0.24 + p * 0.46), y: h * 0.54, scale: 1.32 * unit, time: timeSec, progress: p, stance: 'sprint_dash' });
      drawMahoraga(ctx, w * (0.48 + p * 0.34), h * 0.52, 1.38 * unit, timeSec);
      drawSpeedlines(ctx, w, h, w / 2, h / 2, 28, 'rgba(255,255,255,0.4)', timeSec, false);
      break;
    }

    case 'celestial_red_ignition':
    case 'convergence_race':
    case 'red_blue_singularity': {
      draw3DCityscape(ctx, w, h, {
        mode: 'canyon_up',
        progress: p,
        time: timeSec,
        skyTop: '#09090b',
        skyBottom: '#431407',
        buildingFront: '#18181b',
        buildingSide: '#050507',
        windowGlow: 'rgba(251,146,60,0.35)',
      });
      const redX = scene.rendererId === 'red_blue_singularity' ? w * (0.65 - p * 0.15) : w * 0.64;
      const blueX = scene.rendererId === 'red_blue_singularity' ? w * (0.35 + p * 0.15) : w * 0.36;
      const orbY = h * 0.28;

      drawEnergyOrb(ctx, redX, orbY, 58 * unit, '#ffffff', '#ef4444', 'rgba(220,38,38,0)', timeSec);
      if (scene.rendererId !== 'celestial_red_ignition') {
        drawEnergyOrb(ctx, blueX, orbY, 58 * unit, '#ffffff', '#38bdf8', 'rgba(14,165,233,0)', timeSec);
        drawMahoraga(ctx, w * 0.72, h * (0.72 - p * 0.34), 1.15 * unit, timeSec);
      }
      drawGojo(ctx, { x: w * 0.3, y: h * 0.7, scale: 1.35 * unit, time: timeSec, progress: p, wounded: true, stance: 'hand_sign' });
      break;
    }

    case 'unlimited_hollow_purple': {
      // Matches 04:40 backlit T-pose Unlimited Hollow Purple -> 04:45 flying manga debris -> 04:50 slumped bloody Sukuna!
      if (p < 0.52) {
        const violet = ctx.createRadialGradient(w / 2, h * 0.44, 20, w / 2, h * 0.44, w * 0.8);
        violet.addColorStop(0, '#ffffff');
        violet.addColorStop(0.28, '#e879f9');
        violet.addColorStop(0.65, '#6b21a8');
        violet.addColorStop(1, '#09090b');
        ctx.fillStyle = violet;
        ctx.fillRect(0, 0, w, h);

        drawEnergyOrb(ctx, w * 0.5, h * 0.44, (125 + p * 260) * unit, '#ffffff', '#e879f9', 'rgba(147,51,234,0)', timeSec);
        for (let i = 0; i < 8; i++) {
          const ang = (i / 8) * Math.PI * 2 + timeSec * 4;
          drawRecursiveLightning(ctx, w / 2, h * 0.44, w / 2 + Math.cos(ang) * 380 * unit, h * 0.44 + Math.sin(ang) * 320 * unit, '#e879f9', '#ffffff', 4 * unit, i + Math.floor(timeSec * 20));
        }
        drawGojo(ctx, { x: w * 0.5, y: h * 0.55, scale: 1.25 * unit, time: timeSec, progress: p, stance: 't_pose', rimLeft: '#f0abfc', rimRight: '#f0abfc' });
      } else if (p < 0.7) {
        // Flying B&W manga debris field (04:45 frame!)
        ctx.fillStyle = '#fafafa';
        ctx.fillRect(0, 0, w, h);
        drawHalftoneOverlay(ctx, w, h, 0.25);
        drawDebrisField(ctx, w, h, p, 48, 92, false);
        drawSpeedlines(ctx, w, h, w / 2, h / 2, 36, '#09090b', timeSec, true);
      } else {
        // 04:50 Crippled one-handed Sukuna slumped against bloody concrete pillar
        ctx.fillStyle = '#e4e4e7';
        ctx.fillRect(0, 0, w, h);
        drawHalftoneOverlay(ctx, w, h, 0.22);
        drawFracturedRuins(ctx, w, h, p, '#09090b');
        ctx.fillStyle = '#b91c1c';
        ctx.fillRect(w * 0.62, h * 0.22, 24 * unit, h * 0.58);
        drawSukuna(ctx, { x: w * 0.48, y: h * 0.68, scale: 1.8 * unit, time: timeSec, progress: p, sketchMode: true, wounded: true, missingLeftHand: true });
      }
      break;
    }

    case 'false_victory': {
      if (p < 0.65) {
        const sky = ctx.createLinearGradient(0, 0, 0, h);
        sky.addColorStop(0, '#0284c7');
        sky.addColorStop(1, '#e0f2fe');
        ctx.fillStyle = sky;
        ctx.fillRect(0, 0, w, h);
        drawGojo(ctx, { x: w * 0.5, y: h * 0.68, scale: 2.05 * unit, time: timeSec, progress: p, wounded: true, stance: 'profile_right' });
      } else {
        const fade = Math.max(0, 1 - (p - 0.8) * 5);
        ctx.save();
        ctx.globalAlpha = fade;
        ctx.fillStyle = '#27272a';
        ctx.fillRect(0, 0, w, h);
        drawFracturedRuins(ctx, w, h, 1, '#52525b');
        ctx.fillStyle = '#dc2626';
        ctx.beginPath();
        ctx.arc(w * 0.5, h * 0.58, 22 * unit, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      break;
    }

    case 'acoustic_black': {
      ctx.fillStyle = '#040406';
      ctx.fillRect(0, 0, w, h);
      break;
    }

    case 'jujutsu_high_walk': {
      // Matches 05:00 sunlit Jujutsu High courtyard aerial shot!
      drawJujutsuHighCourtyard(ctx, w, h, p);
      drawGojo(ctx, { x: w * 0.45, y: h * (0.58 + p * 0.05), scale: 0.56 * unit, time: timeSec, progress: p, stance: 'blindfold' });
      drawYuji(ctx, w * 0.55, h * (0.6 + p * 0.05), 0.5 * unit, false);
      if (showCaptions) {
        const line = p < 0.35 ? "WHO'S STRONGER YOU OR HIM ?" : p < 0.6 ? 'WELL...' : 'IF SUKUNA REGAINED ALL OF HIS POWER, IT MIGHT BE A LITTLE DRAINING..';
        drawSubtitleBar(ctx, w, h, line);
      }
      break;
    }

    case 'would_you_lose_id_win': {
      // Matches 05:10 blindfolded Gojo profile "I'D WIN"!
      drawJujutsuHighCourtyard(ctx, w, h, 0.5);
      ctx.fillStyle = 'rgba(2, 6, 23, 0.38)';
      ctx.fillRect(0, 0, w, h);
      if (p < 0.45) {
        drawYuji(ctx, w * 0.5, h * 0.72, 2.25 * unit, true);
        if (showCaptions) drawSubtitleBar(ctx, w, h, 'WOULD YOU LOSE ?');
      } else {
        drawGojo(ctx, { x: w * 0.5, y: h * 0.7, scale: 2.25 * unit, time: timeSec, progress: p, stance: 'profile_left' });
        if (showCaptions) drawSubtitleBar(ctx, w, h, "I'D WIN", '#a855f7');
      }
      break;
    }

    case 'world_cutting_slash': {
      if (p < 0.16) {
        ctx.fillStyle = '#040406';
        ctx.fillRect(0, 0, w, h);
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 18 * unit;
        ctx.beginPath();
        ctx.moveTo(w * 0.25, 0);
        ctx.lineTo(w * 0.75, h);
        ctx.stroke();
      } else {
        const amber = Math.max(0, Math.min(1, (p - 0.35) * 2.5));
        const bg = ctx.createLinearGradient(0, 0, 0, h);
        bg.addColorStop(0, amber > 0.2 ? '#ea580c' : '#e4e4e7');
        bg.addColorStop(1, amber > 0.2 ? '#431407' : '#d4d4d8');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, w, h);
        drawGojo(ctx, { x: w * 0.5, y: h * 0.56, scale: 1.85 * unit, time: timeSec, progress: p, stance: 'bisected', sketchMode: amber < 0.2 });
      }
      break;
    }

    case 'king_respect_flashback':
    case 'wont_forget_you': {
      // Matches 05:20-05:30 iconic Double-Exposure Blue/Orange Sunset Tribute!
      const isTribute = scene.rendererId === 'wont_forget_you';
      const dual = ctx.createLinearGradient(0, 0, w, 0);
      dual.addColorStop(0, '#0284c7');
      dual.addColorStop(0.5, '#0f172a');
      dual.addColorStop(1, '#ea580c');
      ctx.fillStyle = dual;
      ctx.fillRect(0, 0, w, h);

      drawEnergyOrb(ctx, w * 0.25, h * 0.45, 110 * unit, '#e0f2fe', '#38bdf8', 'rgba(2,132,199,0)', timeSec);
      drawEnergyOrb(ctx, w * 0.75, h * 0.45, 110 * unit, '#fef3c7', '#f97316', 'rgba(234,88,12,0)', timeSec);

      ctx.save();
      ctx.globalAlpha = 0.88;
      drawSukuna(ctx, {
        x: w * 0.5,
        y: h * 0.7,
        scale: (2.25 + p * 0.16) * unit,
        time: timeSec,
        progress: p,
        wounded: true,
        fourEyes: true,
        rimLeft: '#38bdf8',
        rimRight: '#f59e0b',
      });
      ctx.restore();

      if (showCaptions) {
        const caption = isTribute ? (p < 0.45 ? 'SATORU GOJO' : 'I WONT FORGET YOU') : 'SO LONG AS I LIVE.';
        drawSubtitleBar(ctx, w, h, caption, '#f59e0b');
      }
      break;
    }

    case 'outro_credits': {
      ctx.fillStyle = '#040406';
      ctx.fillRect(0, 0, w, h);
      const alpha = Math.max(0, 1 - Math.max(0, (p - 0.55) / 0.45));
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 3 * unit;
      ctx.beginPath();
      ctx.arc(w / 2, h * 0.44, 78 * unit, 0, Math.PI * 2);
      ctx.stroke();
      drawGojo(ctx, { x: w / 2, y: h * 0.52, scale: 0.72 * unit, time: timeSec, progress: p, sketchMode: true });
      drawKineticTitle(ctx, w, h, 'SHINJUKU SHOWDOWN · FIN', 0.68, '#ffffff', '#040406', 40 * unit);
      ctx.restore();
      break;
    }
  }

  if (scene.hasImpactFlash && p > 0.004 && p < 0.032) {
    drawImpactFlashFrame(ctx, w, h, (1 - p / 0.032) * 0.45);
  }

  drawCinematicVignette(ctx, w, h, 0.34);

  if (mangaBwEnabled) {
    ctx.save();
    ctx.globalCompositeOperation = 'saturation';
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
    drawHalftoneOverlay(ctx, w, h, 0.14);
  }

  ctx.restore();
}
