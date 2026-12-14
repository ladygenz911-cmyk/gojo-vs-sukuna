import express from 'express';
import { spawn } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createServer as createViteServer } from 'vite';

const PORT = 3000;
const SOURCE_VIDEO_PATH = path.resolve(
  process.cwd(),
  'public/assets/aistudio/GOJO_VS_SUKUNA_FULL_FIGHT_AMV___ENDING_SCENE_4K___LADY_GAGA_-_JUDAS_17388ade.mp4'
);
const RECREATION_16X9_PATH = path.resolve(process.cwd(), 'public/assets/shinjuku-recreation-16x9.mp4');
const RENDER_SCRIPT_PATH = path.resolve(process.cwd(), 'scripts/renderRecreation.ts');
const TSX_BIN_PATH = path.resolve(process.cwd(), 'node_modules/.bin/tsx');

interface ExportJob {
  id: string;
  tmpDir: string;
  inputPath: string;
  outputPath: string;
  filename: string;
  status: 'uploading' | 'queued' | 'processing' | 'ready' | 'error';
  progressPct: number;
  sizeBytes: number;
  error?: string;
  createdAt: number;
  directSource?: boolean;
  listeners: Set<() => void>;
}

const exportJobs = new Map<string, ExportJob>();
const ORIGINAL_AUDIO_CACHE_PATH = path.join(os.tmpdir(), 'shinjuku-original-audio.m4a');
const TIKTOK_RECREATION_CACHE_PATH = path.join(os.tmpdir(), 'shinjuku-recreation-9x16.mp4');
let originalAudioPromise: Promise<string> | null = null;
let tiktokRecreationPromise: Promise<string> | null = null;

function notifyJob(job: ExportJob): void {
  for (const listener of job.listeners) {
    try {
      listener();
    } catch {
      // Ignore closed stream listener errors
    }
  }
}

function getEncodingTarget(
  durationSec: number,
  sizeMode: 'compact' | 'hd'
): { videoKbps: number; audioKbps: number; fps: number } {
  const safeDur = Math.max(1, durationSec);
  if (sizeMode === 'hd') {
    return { videoKbps: 1100, audioKbps: 128, fps: 30 };
  }
  const maxTotalKbps = Math.floor((13.4 * 8192) / safeDur);
  const audioKbps = safeDur > 150 ? 64 : 96;
  const videoKbps = Math.max(180, Math.min(820, maxTotalKbps - audioKbps));
  const fps = safeDur > 120 ? 24 : 30;
  return { videoKbps, audioKbps, fps };
}

function ensureOriginalAudioExtracted(): Promise<string> {
  if (fs.existsSync(ORIGINAL_AUDIO_CACHE_PATH) && fs.statSync(ORIGINAL_AUDIO_CACHE_PATH).size > 10_000) {
    return Promise.resolve(ORIGINAL_AUDIO_CACHE_PATH);
  }
  if (originalAudioPromise) return originalAudioPromise;

  originalAudioPromise = new Promise((resolve, reject) => {
    const proc = spawn(
      'ffmpeg',
      ['-y', '-i', SOURCE_VIDEO_PATH, '-vn', '-c:a', 'copy', ORIGINAL_AUDIO_CACHE_PATH],
      { stdio: ['ignore', 'ignore', 'pipe'] }
    );
    let err = '';
    proc.stderr.on('data', (c: Buffer) => {
      err += c.toString();
    });
    proc.on('error', (e) => {
      originalAudioPromise = null;
      reject(e);
    });
    proc.on('close', (code) => {
      if (code === 0 && fs.existsSync(ORIGINAL_AUDIO_CACHE_PATH)) {
        resolve(ORIGINAL_AUDIO_CACHE_PATH);
      } else {
        originalAudioPromise = null;
        reject(new Error(`Audio extraction failed (${code}): ${err.slice(-300)}`));
      }
    });
  });

  return originalAudioPromise;
}

function runRecreationRenderer(
  args: string[],
  onProgress?: (pct: number) => void
): Promise<void> {
  return new Promise((resolve, reject) => {
    const cmd = fs.existsSync(TSX_BIN_PATH) ? TSX_BIN_PATH : 'npx';
    const cmdArgs = fs.existsSync(TSX_BIN_PATH)
      ? [RENDER_SCRIPT_PATH, ...args]
      : ['--yes', 'tsx', RENDER_SCRIPT_PATH, ...args];
    const proc = spawn(cmd, cmdArgs, { stdio: ['ignore', 'pipe', 'pipe'] });
    let stderr = '';

    proc.stdout.on('data', (c: Buffer) => {
      const lines = c.toString().split(/\r?\n/);
      for (const line of lines) {
        if (line.startsWith('PROGRESS:')) {
          const pct = Number(line.slice('PROGRESS:'.length));
          if (Number.isFinite(pct) && onProgress) onProgress(pct);
        }
      }
    });

    proc.stderr.on('data', (c: Buffer) => {
      stderr += c.toString();
      if (stderr.length > 4000) stderr = stderr.slice(-4000);
    });

    proc.on('error', reject);
    proc.on('close', (code) => {
      if (code === 0) resolve();
      else reject(new Error(`Recreation render failed (${code}): ${stderr.slice(-400)}`));
    });
  });
}

function ensureTikTokRecreationCached(): Promise<string> {
  if (
    fs.existsSync(TIKTOK_RECREATION_CACHE_PATH) &&
    fs.statSync(TIKTOK_RECREATION_CACHE_PATH).size > 200_000
  ) {
    return Promise.resolve(TIKTOK_RECREATION_CACHE_PATH);
  }
  if (tiktokRecreationPromise) return tiktokRecreationPromise;

  tiktokRecreationPromise = runRecreationRenderer([
    '--aspect',
    '9:16',
    '--sizeMode',
    'compact',
    '--audioSource',
    SOURCE_VIDEO_PATH,
    '--out',
    TIKTOK_RECREATION_CACHE_PATH,
  ])
    .then(() => TIKTOK_RECREATION_CACHE_PATH)
    .catch((err) => {
      tiktokRecreationPromise = null;
      throw err;
    });

  return tiktokRecreationPromise;
}

// Periodically clean up completed/expired temp jobs older than 20 minutes
setInterval(() => {
  const cutoff = Date.now() - 20 * 60 * 1000;
  for (const [id, job] of exportJobs.entries()) {
    if (job.createdAt < cutoff) {
      if (job.tmpDir) fs.rmSync(job.tmpDir, { recursive: true, force: true });
      exportJobs.delete(id);
    }
  }
}, 120_000).unref();

function runFfmpegWithProgress(
  args: string[],
  expectedDurationSec: number,
  onProgress: (pct: number) => void
): Promise<void> {
  return new Promise((resolve, reject) => {
    const proc = spawn('ffmpeg', args, { stdio: ['ignore', 'pipe', 'pipe'] });
    let stderr = '';

    proc.stdout.on('data', (chunk: Buffer) => {
      const lines = chunk.toString().split(/\r?\n/);
      for (const line of lines) {
        if (line.startsWith('out_time_us=')) {
          const us = Number(line.slice('out_time_us='.length));
          if (Number.isFinite(us) && expectedDurationSec > 0) {
            const sec = us / 1_000_000;
            const pct = Math.max(1, Math.min(99, Math.round((sec / expectedDurationSec) * 100)));
            onProgress(pct);
          }
        }
      }
    });

    proc.stderr.on('data', (chunk: Buffer) => {
      stderr += chunk.toString();
      if (stderr.length > 8000) stderr = stderr.slice(-8000);
    });

    proc.on('error', (err) => reject(err));
    proc.on('close', (code) => {
      if (code === 0) resolve();
      else reject(new Error(`ffmpeg exited with code ${code}: ${stderr.slice(-500)}`));
    });
  });
}

async function startServer() {
  const app = express();

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, sourceExists: fs.existsSync(SOURCE_VIDEO_PATH) });
  });

  // Stream the original AMV soundtrack + SFX with HTTP 206 Range seeking
  app.get('/api/original-audio.m4a', async (_req, res) => {
    if (!fs.existsSync(SOURCE_VIDEO_PATH)) {
      res.status(404).json({ error: 'Original audio source not found.' });
      return;
    }
    try {
      const audioPath = await ensureOriginalAudioExtracted();
      res.setHeader('Content-Type', 'audio/mp4');
      res.setHeader('Cache-Control', 'public, max-age=3600');
      res.sendFile(audioPath);
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Audio extraction failed.' });
    }
  });

  // 1. Initialize chunked browser WebM -> MP4 job (avoids Cloud Run 32MB body limit)
  app.post('/api/mp4-job/init', (_req, res) => {
    const id = crypto.randomUUID();
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'shinjuku-job-'));
    const inputPath = path.join(tmpDir, 'input.webm');
    const outputPath = path.join(tmpDir, 'output.mp4');
    fs.writeFileSync(inputPath, Buffer.alloc(0));

    exportJobs.set(id, {
      id,
      tmpDir,
      inputPath,
      outputPath,
      filename: 'gojo-vs-sukuna.mp4',
      status: 'uploading',
      progressPct: 0,
      sizeBytes: 0,
      createdAt: Date.now(),
      listeners: new Set(),
    });

    res.json({ jobId: id });
  });

  // 2. Append <= 5MB binary chunk to input.webm
  app.post(
    '/api/mp4-job/chunk/:jobId',
    express.raw({ type: ['application/octet-stream', 'video/webm'], limit: '6mb' }),
    (req, res) => {
      const job = exportJobs.get(req.params.jobId);
      if (!job) {
        res.status(404).json({ error: 'Export job not found.' });
        return;
      }
      if (!Buffer.isBuffer(req.body)) {
        res.status(400).json({ error: 'Invalid chunk payload.' });
        return;
      }
      fs.appendFileSync(job.inputPath, req.body);
      res.json({ ok: true, bytesReceived: fs.statSync(job.inputPath).size });
    }
  );

  // 3. Kick off background ffmpeg transcode with original AMV song muxed & compact <=14MB sizing
  app.post('/api/mp4-job/start/:jobId', express.json(), (req, res) => {
    const job = exportJobs.get(req.params.jobId);
    if (!job) {
      res.status(404).json({ error: 'Export job not found.' });
      return;
    }
    const aspect = req.body?.aspect === '9:16' ? '9:16' : '16:9';
    const sizeMode = req.body?.sizeMode === 'hd' ? 'hd' : 'compact';
    const startSec = Math.max(0, Number(req.body?.startSec ?? 0));
    const expectedDur = Math.max(1, Number(req.body?.durationSec ?? 30));
    const useOriginalAudio = req.body?.useOriginalAudio !== false && fs.existsSync(SOURCE_VIDEO_PATH);
    const { videoKbps, audioKbps, fps } = getEncodingTarget(expectedDur, sizeMode);

    job.filename =
      aspect === '9:16'
        ? `gojo-vs-sukuna-recreation-9x16-${sizeMode}.mp4`
        : `gojo-vs-sukuna-recreation-16x9-${sizeMode}.mp4`;
    job.status = 'processing';
    job.progressPct = 1;
    notifyJob(job);

    const targetFilter =
      sizeMode === 'hd'
        ? aspect === '9:16'
          ? `fps=${fps},scale=720:1280:force_original_aspect_ratio=decrease,pad=720:1280:(ow-iw)/2:(oh-ih)/2:color=#070709,setsar=1`
          : `fps=${fps},scale=1280:720:force_original_aspect_ratio=decrease,pad=1280:720:(ow-iw)/2:(oh-ih)/2:color=#070709,setsar=1`
        : aspect === '9:16'
        ? `fps=${fps},scale=360:640:force_original_aspect_ratio=decrease,pad=360:640:(ow-iw)/2:(oh-ih)/2:color=#070709,setsar=1`
        : `fps=${fps},scale=640:360:force_original_aspect_ratio=decrease,pad=640:360:(ow-iw)/2:(oh-ih)/2:color=#070709,setsar=1`;

    const args: string[] = ['-y', '-i', job.inputPath];
    if (useOriginalAudio) {
      args.push('-ss', startSec.toFixed(2), '-t', expectedDur.toFixed(2), '-i', SOURCE_VIDEO_PATH);
      args.push('-map', '0:v:0', '-map', '1:a:0', '-shortest');
    }

    args.push(
      '-vf',
      targetFilter,
      '-c:v',
      'libx264',
      '-profile:v',
      'baseline',
      '-level',
      '3.1',
      '-bf',
      '0',
      '-preset',
      'superfast',
      '-threads',
      '0',
      '-b:v',
      `${videoKbps}k`,
      '-maxrate',
      `${Math.round(videoKbps * 1.15)}k`,
      '-bufsize',
      `${videoKbps * 2}k`,
      '-pix_fmt',
      'yuv420p',
      '-c:a',
      'aac',
      '-b:a',
      `${audioKbps}k`,
      '-ar',
      '44100',
      '-ac',
      '2',
      '-movflags',
      '+faststart',
      '-progress',
      'pipe:1',
      job.outputPath
    );

    void runFfmpegWithProgress(args, expectedDur, (pct) => {
      if (pct !== job.progressPct) {
        job.progressPct = pct;
        notifyJob(job);
      }
    })
      .then(() => {
        job.sizeBytes = fs.statSync(job.outputPath).size;
        job.progressPct = 100;
        job.status = 'ready';
        notifyJob(job);
      })
      .catch((err) => {
        job.status = 'error';
        job.error = err instanceof Error ? err.message : 'MP4 encoding failed.';
        notifyJob(job);
      });

    res.json({ jobId: job.id, status: job.status });
  });

  // 4. Async Source AMV export job (WhatsApp/GitHub <= 14 MB compact mode or 720p HD)
  app.post('/api/source-mp4-job', express.json(), (req, res) => {
    if (!fs.existsSync(SOURCE_VIDEO_PATH)) {
      res.status(404).json({ error: 'Source MP4 file not found.' });
      return;
    }

    const preset =
      req.body?.preset === 'tiktok' ? 'tiktok' : req.body?.preset === 'youtube' ? 'youtube' : 'original';
    const sizeMode = req.body?.sizeMode === 'hd' ? 'hd' : 'compact';
    const rawStart = Number(req.body?.start ?? 0);
    const rawEnd = Number(req.body?.end ?? 350.1);
    const startSec = Number.isFinite(rawStart) ? Math.max(0, Math.min(349, rawStart)) : 0;
    const endSec = Number.isFinite(rawEnd) ? Math.max(startSec + 1, Math.min(350.1, rawEnd)) : 350.1;
    const durationSec = Math.max(1, endSec - startSec);
    const { videoKbps, audioKbps, fps } = getEncodingTarget(durationSec, sizeMode);

    const id = crypto.randomUUID();
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'shinjuku-srcjob-'));
    const outputPath = path.join(tmpDir, 'export.mp4');
    const filename =
      preset === 'tiktok'
        ? `gojo-vs-sukuna-tiktok-9x16-${sizeMode}.mp4`
        : preset === 'youtube'
        ? `gojo-vs-sukuna-youtube-16x9-${sizeMode}.mp4`
        : 'gojo-vs-sukuna-compact.mp4';

    const job: ExportJob = {
      id,
      tmpDir,
      inputPath: SOURCE_VIDEO_PATH,
      outputPath,
      filename,
      status: 'processing',
      progressPct: 1,
      sizeBytes: 0,
      createdAt: Date.now(),
      listeners: new Set(),
    };
    exportJobs.set(id, job);

    const args: string[] = [
      '-y',
      '-ss',
      startSec.toFixed(2),
      '-t',
      durationSec.toFixed(2),
      '-i',
      SOURCE_VIDEO_PATH,
    ];

    if (preset === 'tiktok') {
      const outW = sizeMode === 'hd' ? 720 : 360;
      const outH = sizeMode === 'hd' ? 1280 : 640;
      args.push(
        '-filter_complex',
        `[0:v]fps=${fps},scale=72:128:force_original_aspect_ratio=increase,crop=72:128,boxblur=4:2,scale=${outW}:${outH},eq=brightness=-0.12[bg];[0:v]fps=${fps},scale=${outW}:-2[fg];[bg][fg]overlay=(W-w)/2:(H-h)/2,setsar=1`
      );
    } else {
      const outW = sizeMode === 'hd' ? 1280 : 640;
      const outH = sizeMode === 'hd' ? 720 : 360;
      args.push(
        '-vf',
        `fps=${fps},scale=${outW}:${outH}:force_original_aspect_ratio=decrease,pad=${outW}:${outH}:(ow-iw)/2:(oh-ih)/2:color=#070709,setsar=1`
      );
    }

    args.push(
      '-c:v',
      'libx264',
      '-profile:v',
      'baseline',
      '-level',
      '3.1',
      '-bf',
      '0',
      '-preset',
      'superfast',
      '-threads',
      '0',
      '-b:v',
      `${videoKbps}k`,
      '-maxrate',
      `${Math.round(videoKbps * 1.15)}k`,
      '-bufsize',
      `${videoKbps * 2}k`,
      '-pix_fmt',
      'yuv420p',
      '-c:a',
      'aac',
      '-b:a',
      `${audioKbps}k`,
      '-ar',
      '44100',
      '-ac',
      '2',
      '-movflags',
      '+faststart',
      '-progress',
      'pipe:1',
      outputPath
    );

    void runFfmpegWithProgress(args, durationSec, (pct) => {
      if (pct !== job.progressPct) {
        job.progressPct = pct;
        notifyJob(job);
      }
    })
      .then(() => {
        job.sizeBytes = fs.statSync(outputPath).size;
        job.progressPct = 100;
        job.status = 'ready';
        notifyJob(job);
      })
      .catch((err) => {
        job.status = 'error';
        job.error = err instanceof Error ? err.message : 'Failed to prepare MP4.';
        notifyJob(job);
      });

    res.json({ jobId: id, status: job.status });
  });

  // 4B. Fast server-side Recreation MP4 job (renders OUR VFX engine directly at 120+ fps)
  app.post('/api/recreation-mp4-job', express.json(), (req, res) => {
    const aspect = req.body?.aspect === '9:16' ? '9:16' : '16:9';
    const sizeMode = req.body?.sizeMode === 'hd' ? 'hd' : 'compact';
    const rawStart = Number(req.body?.start ?? 0);
    const rawEnd = Number(req.body?.end ?? 350.1);
    const startSec = Number.isFinite(rawStart) ? Math.max(0, Math.min(349, rawStart)) : 0;
    const endSec = Number.isFinite(rawEnd) ? Math.max(startSec + 1, Math.min(350.1, rawEnd)) : 350.1;
    const shake = req.body?.shake !== false;
    const bw = req.body?.bw === true;
    const captions = req.body?.captions !== false;
    const useOriginalAudio = req.body?.useOriginalAudio !== false;

    const id = crypto.randomUUID();
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'shinjuku-recjob-'));
    const outputPath = path.join(tmpDir, 'recreation.mp4');
    const filename =
      aspect === '9:16'
        ? `gojo-vs-sukuna-recreation-tiktok-9x16-${sizeMode}.mp4`
        : `gojo-vs-sukuna-recreation-youtube-16x9-${sizeMode}.mp4`;

    const job: ExportJob = {
      id,
      tmpDir,
      inputPath: RENDER_SCRIPT_PATH,
      outputPath,
      filename,
      status: 'processing',
      progressPct: 1,
      sizeBytes: 0,
      createdAt: Date.now(),
      listeners: new Set(),
    };
    exportJobs.set(id, job);

    void runRecreationRenderer(
      [
        '--aspect',
        aspect,
        '--sizeMode',
        sizeMode,
        '--start',
        startSec.toFixed(2),
        '--end',
        endSec.toFixed(2),
        '--shake',
        String(shake),
        '--bw',
        String(bw),
        '--captions',
        String(captions),
        '--originalAudio',
        String(useOriginalAudio),
        '--audioSource',
        SOURCE_VIDEO_PATH,
        '--out',
        outputPath,
      ],
      (pct) => {
        if (pct !== job.progressPct && pct < 100) {
          job.progressPct = pct;
          notifyJob(job);
        }
      }
    )
      .then(() => {
        job.sizeBytes = fs.statSync(outputPath).size;
        job.progressPct = 100;
        job.status = 'ready';
        notifyJob(job);
      })
      .catch((err) => {
        job.status = 'error';
        job.error = err instanceof Error ? err.message : 'Recreation render failed.';
        notifyJob(job);
      });

    res.json({ jobId: id, status: job.status });
  });

  // 5A. Real-time Server-Sent Events stream (1 single HTTP connection -> zero 429 rate limits!)
  app.get('/api/mp4-job/events/:jobId', (req, res) => {
    const job = exportJobs.get(req.params.jobId);
    if (!job) {
      res.status(404).json({ error: 'Export job not found or expired.' });
      return;
    }

    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    let lastSentKey = '';
    const sendState = () => {
      const payload = JSON.stringify({
        jobId: job.id,
        status: job.status,
        progressPct: job.progressPct,
        sizeBytes: job.sizeBytes,
        filename: job.filename,
        error: job.error,
      });
      if (payload !== lastSentKey) {
        lastSentKey = payload;
        res.write(`data: ${payload}\n\n`);
      }
      if (job.status === 'ready' || job.status === 'error') {
        cleanup();
        res.end();
      }
    };

    const heartbeat = setInterval(() => {
      res.write(': keepalive\n\n');
    }, 8000);

    const cleanup = () => {
      clearInterval(heartbeat);
      job.listeners.delete(sendState);
    };

    job.listeners.add(sendState);
    req.on('close', cleanup);
    sendState();
  });

  // 5B. Job status polling fallback endpoint
  app.get('/api/mp4-job/status/:jobId', (req, res) => {
    const job = exportJobs.get(req.params.jobId);
    if (!job) {
      res.status(404).json({ error: 'Export job not found or expired.' });
      return;
    }
    res.json({
      jobId: job.id,
      status: job.status,
      progressPct: job.progressPct,
      sizeBytes: job.sizeBytes,
      filename: job.filename,
      error: job.error,
    });
  });

  // 6. Direct finished MP4 file download with HTTP Range & exact Content-Length
  app.get('/api/mp4-job/download/:jobId', (req, res) => {
    const job = exportJobs.get(req.params.jobId);
    if (!job || job.status !== 'ready' || !fs.existsSync(job.outputPath)) {
      res.status(404).json({ error: 'Finished MP4 is not ready or expired.' });
      return;
    }
    res.sendFile(job.outputPath, {
      headers: {
        'Content-Type': 'video/mp4',
        'Content-Disposition': `attachment; filename="${job.filename}"`,
        'Cache-Control': 'no-store',
      },
    });
  });

  // Direct MP4 download/stream endpoint — ALWAYS serves OUR recreated Shinjuku VFX anime video + Judas song
  app.get('/api/download-mp4', async (req, res) => {
    const format = req.query.format === 'tiktok' ? 'tiktok' : 'youtube';
    const inline = req.query.inline === '1';
    try {
      let targetPath = RECREATION_16X9_PATH;
      if (format === 'tiktok') {
        targetPath = await ensureTikTokRecreationCached();
      } else if (!fs.existsSync(RECREATION_16X9_PATH)) {
        await runRecreationRenderer([
          '--aspect',
          '16:9',
          '--sizeMode',
          'compact',
          '--audioSource',
          SOURCE_VIDEO_PATH,
          '--out',
          RECREATION_16X9_PATH,
        ]);
      }

      const filename =
        format === 'tiktok'
          ? 'gojo-vs-sukuna-recreation-tiktok-9x16.mp4'
          : 'gojo-vs-sukuna-recreation-youtube-16x9.mp4';
      res.sendFile(targetPath, {
        headers: {
          'Content-Type': 'video/mp4',
          'Content-Disposition': `${inline ? 'inline' : 'attachment'}; filename="${filename}"`,
          'Cache-Control': 'no-store',
        },
      });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Recreation download failed.' });
    }
  });

  // Separate endpoint ONLY for downloading the user's original uploaded reference AMV
  app.get('/api/export-source-mp4', (_req, res) => {
    if (!fs.existsSync(SOURCE_VIDEO_PATH)) {
      res.status(404).json({ error: 'Source MP4 file not found.' });
      return;
    }
    res.sendFile(SOURCE_VIDEO_PATH, {
      headers: {
        'Content-Type': 'video/mp4',
        'Content-Disposition': 'attachment; filename="gojo-vs-sukuna-original-reference.mp4"',
        'Cache-Control': 'no-store',
      },
    });
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true, allowedHosts: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Shinjuku VFX Studio listening on http://localhost:${PORT}`);
    // Pre-warm Judas audio & native 9:16 TikTok VFX recreation in background
    if (fs.existsSync(SOURCE_VIDEO_PATH)) {
      setTimeout(() => {
        void ensureOriginalAudioExtracted().catch(() => {});
        void ensureTikTokRecreationCached().catch(() => {});
      }, 2000).unref();
    }
  });
}

startServer();
