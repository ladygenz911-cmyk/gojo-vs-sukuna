import { createCanvas } from '@napi-rs/canvas';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { TOTAL_DURATION_SEC } from '../src/data/timelineData';
import { renderSceneFrame } from '../src/engine/sceneRenderer';
import { getCanvasResolution, getSceneAtTime, type AspectPreset } from '../src/utils/timelineValidation';

interface CliOptions {
  aspect: AspectPreset;
  sizeMode: 'compact' | 'hd';
  startSec: number;
  endSec: number;
  fps: number;
  shake: boolean;
  bw: boolean;
  captions: boolean;
  useOriginalAudio: boolean;
  audioSource: string;
  outPath: string;
}

function parseArgs(argv: string[]): CliOptions {
  const map = new Map<string, string>();
  for (let i = 0; i < argv.length; i += 2) {
    const k = argv[i];
    const v = argv[i + 1];
    if (k && k.startsWith('--') && v !== undefined) {
      map.set(k.slice(2), v);
    }
  }

  const aspect: AspectPreset = map.get('aspect') === '9:16' ? '9:16' : '16:9';
  const sizeMode: 'compact' | 'hd' = map.get('sizeMode') === 'hd' ? 'hd' : 'compact';
  const startSec = Math.max(0, Number(map.get('start') ?? 0));
  const endSec = Math.min(TOTAL_DURATION_SEC, Math.max(startSec + 0.5, Number(map.get('end') ?? TOTAL_DURATION_SEC)));
  const durationSec = endSec - startSec;
  const defaultFps = sizeMode === 'compact' && durationSec > 120 ? 24 : 30;
  const fps = Math.max(12, Math.min(60, Number(map.get('fps') ?? defaultFps)));
  const shake = map.get('shake') !== 'false';
  const bw = map.get('bw') === 'true';
  const captions = map.get('captions') !== 'false';
  const useOriginalAudio = map.get('originalAudio') !== 'false';
  const audioSource =
    map.get('audioSource') ||
    path.resolve(
      process.cwd(),
      'public/assets/aistudio/GOJO_VS_SUKUNA_FULL_FIGHT_AMV___ENDING_SCENE_4K___LADY_GAGA_-_JUDAS_17388ade.mp4'
    );
  const outPath = map.get('out') || path.resolve(process.cwd(), 'public/assets/shinjuku-recreation-16x9.mp4');

  return {
    aspect,
    sizeMode,
    startSec,
    endSec,
    fps,
    shake,
    bw,
    captions,
    useOriginalAudio,
    audioSource,
    outPath,
  };
}

function getTargetBitrates(durationSec: number, sizeMode: 'compact' | 'hd'): { videoKbps: number; audioKbps: number } {
  if (sizeMode === 'hd') {
    return { videoKbps: 1100, audioKbps: 128 };
  }
  const safeDur = Math.max(1, durationSec);
  // Keep full 350.1s recreation around ~10.8 MB (<= 14 MB WhatsApp/GitHub safe, ~2x sharper video)
  const targetMb = safeDur > 200 ? 10.8 : Math.min(12.5, Math.max(2.0, safeDur * 0.14));
  const totalKbps = Math.floor((targetMb * 8192) / safeDur);
  const audioKbps = safeDur > 150 ? 64 : 96;
  const videoKbps = Math.max(200, Math.min(820, totalKbps - audioKbps));
  return { videoKbps, audioKbps };
}

async function main(): Promise<void> {
  const opts = parseArgs(process.argv.slice(2));
  const { width, height } = getCanvasResolution(opts.aspect, opts.sizeMode === 'hd' ? 'hd' : 'compact');
  const durationSec = Math.max(0.5, opts.endSec - opts.startSec);
  const totalFrames = Math.max(1, Math.round(durationSec * opts.fps));
  const { videoKbps, audioKbps } = getTargetBitrates(durationSec, opts.sizeMode);

  fs.mkdirSync(path.dirname(opts.outPath), { recursive: true });
  const tmpOut = `${opts.outPath}.tmp.${process.pid}.mp4`;

  const hasAudio = opts.useOriginalAudio && fs.existsSync(opts.audioSource);
  const ffmpegArgs: string[] = [
    '-y',
    '-f',
    'rawvideo',
    '-pix_fmt',
    'rgba',
    '-s',
    `${width}x${height}`,
    '-r',
    String(opts.fps),
    '-i',
    'pipe:0',
  ];

  if (hasAudio) {
    ffmpegArgs.push('-ss', opts.startSec.toFixed(2), '-t', durationSec.toFixed(2), '-i', opts.audioSource);
    ffmpegArgs.push('-map', '0:v:0', '-map', '1:a:0', '-shortest');
  }

  ffmpegArgs.push(
    '-c:v',
    'libx264',
    '-profile:v',
    'main',
    '-level',
    '3.1',
    '-bf',
    '0',
    '-g',
    String(opts.fps * 2),
    '-preset',
    'medium',
    '-threads',
    '0',
    '-b:v',
    `${videoKbps}k`,
    '-maxrate',
    `${Math.round(videoKbps * 1.35)}k`,
    '-bufsize',
    `${videoKbps * 2}k`,
    '-pix_fmt',
    'yuv420p'
  );

  if (hasAudio) {
    ffmpegArgs.push('-c:a', 'aac', '-b:a', `${audioKbps}k`, '-ar', '44100', '-ac', '2');
  }

  ffmpegArgs.push('-movflags', '+faststart', tmpOut);

  const ff = spawn('ffmpeg', ffmpegArgs, { stdio: ['pipe', 'ignore', 'pipe'] });
  let ffErr = '';
  ff.stderr.on('data', (c: Buffer) => {
    ffErr += c.toString();
    if (ffErr.length > 4000) ffErr = ffErr.slice(-4000);
  });

  const ffDone = new Promise<void>((resolve, reject) => {
    ff.on('error', reject);
    ff.on('close', (code) => {
      if (code === 0) resolve();
      else reject(new Error(`ffmpeg failed (${code}): ${ffErr.slice(-400)}`));
    });
  });

  const canvas = createCanvas(width, height);
  const ctx = canvas.getContext('2d') as unknown as CanvasRenderingContext2D;
  let lastReportedPct = 0;

  for (let frame = 0; frame < totalFrames; frame++) {
    const t = Math.min(TOTAL_DURATION_SEC, opts.startSec + frame / opts.fps);
    const scene = getSceneAtTime(t);
    renderSceneFrame(ctx, width, height, {
      timeSec: t,
      scene,
      cameraShakeEnabled: opts.shake,
      mangaBwEnabled: opts.bw,
      aspect: opts.aspect,
      showCaptions: opts.captions,
    });

    const rgba = canvas.data();
    if (!ff.stdin.write(rgba)) {
      await new Promise<void>((resolve) => ff.stdin.once('drain', resolve));
    }

    const pct = Math.min(99, Math.round(((frame + 1) / totalFrames) * 100));
    if (pct !== lastReportedPct && (pct % 5 === 0 || pct === 99)) {
      lastReportedPct = pct;
      process.stdout.write(`PROGRESS:${pct}\n`);
    }
  }

  ff.stdin.end();
  await ffDone;
  fs.renameSync(tmpOut, opts.outPath);
  process.stdout.write(`PROGRESS:100\n`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
