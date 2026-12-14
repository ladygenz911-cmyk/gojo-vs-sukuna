import { useEffect, useState } from 'react';
import { CheckCircle2, Download, Film, FileCode2, Loader2, Music, X } from 'lucide-react';
import { TOTAL_DURATION_SEC } from '../data/timelineData';
import { renderSceneFrame } from '../engine/sceneRenderer';
import { VfxAudioEngine } from '../engine/vfxAudio';
import {
  computeCompactBitrates,
  formatTimestamp,
  getCanvasResolution,
  getSceneAtTime,
  type AspectPreset,
} from '../utils/timelineValidation';

interface ExportModalProps {
  open: boolean;
  onClose: () => void;
  aspect: AspectPreset;
  shakeEnabled: boolean;
  mangaBwEnabled: boolean;
  captionsEnabled: boolean;
  audioEngine: VfxAudioEngine;
  onDownloadStandaloneHtml: () => void;
}

const CLIP_PRESETS = [
  { label: 'TikTok Viral Hook · Black Flash (15s)', start: 213.0, end: 228.0 },
  { label: 'Short Cut · 200% Hollow Purple (30s)', start: 60.0, end: 90.0 },
  { label: 'Highlight Reel · Unlimited Purple & Slash (60s)', start: 278.0, end: 338.0 },
  { label: 'Act I · Unsealing & Nah, I\'d Win (00:00 – 00:36)', start: 0, end: 36.0 },
  { label: 'Act II · 200% Hollow Purple (00:36 – 01:25)', start: 36.0, end: 85.0 },
  { label: 'Act III · Domain Clashes (01:25 – 02:27)', start: 85.0, end: 147.0 },
  { label: 'Act V · Black Flash & Unlimited Purple (03:21 – 05:00)', start: 201.0, end: 300.0 },
  { label: 'Act VI · World-Cutting Slash Ending (05:00 – 05:50)', start: 300.0, end: 350.1 },
  { label: 'Full Fight + Ending (00:00 – 05:50)', start: 0, end: TOTAL_DURATION_SEC },
];

interface ReadyDownload {
  url: string;
  filename: string;
  sizeMb: string;
}

interface JobStatusPayload {
  status: 'uploading' | 'queued' | 'processing' | 'ready' | 'error';
  progressPct: number;
  sizeBytes: number;
  filename: string;
  error?: string;
}

function triggerFileDownload(url: string, filename: string): void {
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.rel = 'noopener';
  document.body.appendChild(a);
  a.click();
  a.remove();
}

export function ExportModal({
  open,
  onClose,
  aspect,
  shakeEnabled,
  mangaBwEnabled,
  captionsEnabled,
  audioEngine,
  onDownloadStandaloneHtml,
}: ExportModalProps) {
  const [platformPreset, setPlatformPreset] = useState<'youtube' | 'tiktok'>(
    aspect === '9:16' ? 'tiktok' : 'youtube'
  );
  const [sizeMode, setSizeMode] = useState<'compact' | 'hd'>('compact');
  const [useOriginalAudio, setUseOriginalAudio] = useState(true);
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [selectedClipIdx, setSelectedClipIdx] = useState(1);
  const [rendering, setRendering] = useState(false);
  const [progressPct, setProgressPct] = useState(0);
  const [statusMessage, setStatusMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const [readyDownload, setReadyDownload] = useState<ReadyDownload | null>(null);

  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !rendering) onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, rendering, onClose]);

  if (!open) return null;

  const chosenClip = CLIP_PRESETS[selectedClipIdx] ?? CLIP_PRESETS[0];
  const targetAspect: AspectPreset = platformPreset === 'tiktok' ? '9:16' : '16:9';

  const waitForJobReady = async (jobId: string, labelPrefix: string): Promise<ReadyDownload> => {
    const toReady = (data: JobStatusPayload): ReadyDownload => {
      setProgressPct(100);
      const sizeMb = (data.sizeBytes / (1024 * 1024)).toFixed(1);
      return {
        url: `/api/mp4-job/download/${encodeURIComponent(jobId)}`,
        filename: data.filename,
        sizeMb,
      };
    };

    // Primary path: single Server-Sent Events stream (zero repeated requests, zero 429s)
    if (typeof EventSource !== 'undefined') {
      try {
        return await new Promise<ReadyDownload>((resolve, reject) => {
          const es = new EventSource(`/api/mp4-job/events/${encodeURIComponent(jobId)}`);
          let settled = false;

          es.onmessage = (ev) => {
            try {
              const data = JSON.parse(ev.data) as JobStatusPayload;
              if (data.status === 'error') {
                settled = true;
                es.close();
                reject(new Error(data.error || 'MP4 encoding failed.'));
                return;
              }
              if (data.status === 'ready') {
                settled = true;
                es.close();
                resolve(toReady(data));
                return;
              }
              setProgressPct(Math.max(5, Math.min(99, data.progressPct)));
              setStatusMessage(`${labelPrefix} (${data.progressPct}%)...`);
            } catch {
              // Ignore malformed keepalive event
            }
          };

          es.onerror = () => {
            if (!settled) {
              es.close();
              reject(new Error('__SSE_FALLBACK__'));
            }
          };
        });
      } catch (err) {
        if (!(err instanceof Error && err.message === '__SSE_FALLBACK__')) {
          throw err;
        }
      }
    }

    // Resilient fallback polling (long interval + graceful 429 retry/backoff)
    let delayMs = 2500;
    while (true) {
      await new Promise((r) => setTimeout(r, delayMs));
      const resp = await fetch(`/api/mp4-job/status/${encodeURIComponent(jobId)}`);
      if (resp.status === 429) {
        const retryAfterSec = Number(resp.headers.get('Retry-After') || '0');
        delayMs = Math.max(4000, Math.min(12000, retryAfterSec > 0 ? retryAfterSec * 1000 : delayMs * 1.5));
        continue;
      }
      if (!resp.ok) {
        throw new Error(`Export status check failed (${resp.status})`);
      }
      delayMs = 2500;
      const data = (await resp.json()) as JobStatusPayload;
      if (data.status === 'error') {
        throw new Error(data.error || 'MP4 encoding failed.');
      }
      if (data.status === 'ready') {
        return toReady(data);
      }
      setProgressPct(Math.max(5, Math.min(99, data.progressPct)));
      setStatusMessage(`${labelPrefix} (${data.progressPct}%)...`);
    }
  };

  const handleDownloadSourceMp4 = async () => {
    setErrorMessage('');
    setReadyDownload(null);
    setRendering(true);
    setProgressPct(5);
    setStatusMessage(
      `Preparing ${sizeMode === 'compact' ? 'WhatsApp/GitHub compact' : '720p HD'} ${
        platformPreset === 'tiktok' ? 'TikTok 9:16' : 'YouTube 16:9'
      } MP4...`
    );

    try {
      const startResp = await fetch('/api/source-mp4-job', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          preset: platformPreset,
          sizeMode,
          start: chosenClip.start,
          end: chosenClip.end,
        }),
      });
      if (!startResp.ok) {
        const err = (await startResp.json().catch(() => ({}))) as { error?: string };
        throw new Error(err.error || `Export failed (${startResp.status})`);
      }
      const { jobId } = (await startResp.json()) as { jobId: string };
      const ready = await waitForJobReady(jobId, 'Encoding compact H.264 MP4');
      setReadyDownload(ready);
      setStatusMessage(`MP4 ready (${ready.sizeMb} MB). Downloading ${ready.filename}...`);
      triggerFileDownload(ready.url, ready.filename);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Source MP4 export failed.');
    } finally {
      setRendering(false);
    }
  };

  const handleRenderRecreationMp4 = async () => {
    setErrorMessage('');
    setReadyDownload(null);
    setRendering(true);
    setProgressPct(0);
    setStatusMessage(
      `Initializing ${sizeMode === 'compact' ? 'WhatsApp/GitHub compact' : '720p HD'} capture${
        useOriginalAudio ? ' + Original Song' : ''
      }...`
    );

    try {
      const { width, height } = getCanvasResolution(targetAspect, sizeMode === 'compact' ? 'compact' : 'hd');
      const offscreen = document.createElement('canvas');
      offscreen.width = width;
      offscreen.height = height;
      const ctx = offscreen.getContext('2d');
      if (!ctx) throw new Error('Unable to create offscreen 2D canvas context.');

      const startSec = chosenClip.start;
      const endSec = chosenClip.end;
      const totalSpan = Math.max(1, endSec - startSec);
      const fps = sizeMode === 'compact' && totalSpan > 120 ? 24 : 30;
      const videoStream = offscreen.captureStream(fps);
      const tracks = [...videoStream.getVideoTracks()];
      if (!useOriginalAudio) {
        const audioStream = audioEngine.getCaptureStream();
        if (audioStream) {
          tracks.push(...audioStream.getAudioTracks());
        }
      }
      const combined = new MediaStream(tracks);

      const mimeType = MediaRecorder.isTypeSupported('video/webm;codecs=vp8,opus')
        ? 'video/webm;codecs=vp8,opus'
        : 'video/webm';

      // Keep browser WebM lightweight so chunk uploads finish fast
      const recorder = new MediaRecorder(combined, {
        mimeType,
        videoBitsPerSecond: sizeMode === 'compact' ? 950_000 : 1_800_000,
      });

      const chunks: Blob[] = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunks.push(ev.data);
      };

      const recordedBlob = await new Promise<Blob>((resolve, reject) => {
        recorder.onerror = () => reject(new Error('Browser MediaRecorder failed during capture.'));
        recorder.onstop = () => {
          resolve(new Blob(chunks, { type: 'video/webm' }));
        };

        recorder.start(250);
        const t0 = performance.now();
        let simTime = startSec;

        const step = () => {
          const elapsed = (performance.now() - t0) / 1000;
          simTime = startSec + elapsed;
          if (simTime >= endSec) {
            setProgressPct(100);
            recorder.stop();
            return;
          }

          const scene = getSceneAtTime(simTime);
          if (!useOriginalAudio) {
            audioEngine.updatePlayback(
              simTime,
              scene.id,
              scene.bpm,
              true,
              scene.hasImpactFlash,
              scene.rendererId
            );
          }
          renderSceneFrame(ctx, width, height, {
            timeSec: simTime,
            scene,
            cameraShakeEnabled: shakeEnabled,
            mangaBwEnabled,
            aspect: targetAspect,
            showCaptions: captionsEnabled,
          });

          const pct = Math.min(99, Math.round(((simTime - startSec) / totalSpan) * 100));
          setProgressPct(pct);
          setStatusMessage(
            `Capturing scene frames (${formatTimestamp(simTime, true)} / ${formatTimestamp(endSec, true)})...`
          );
          requestAnimationFrame(step);
        };

        requestAnimationFrame(step);
      });

      // Upload in <= 3 MB chunks so Cloud Run payload limits never fail at the end
      const initResp = await fetch('/api/mp4-job/init', { method: 'POST' });
      if (!initResp.ok) throw new Error('Unable to initialize MP4 upload job.');
      const { jobId } = (await initResp.json()) as { jobId: string };

      const CHUNK_SIZE = 3 * 1024 * 1024;
      const totalChunks = Math.max(1, Math.ceil(recordedBlob.size / CHUNK_SIZE));
      for (let i = 0; i < totalChunks; i++) {
        const slice = recordedBlob.slice(i * CHUNK_SIZE, (i + 1) * CHUNK_SIZE);
        setProgressPct(Math.round(((i + 1) / totalChunks) * 100));
        setStatusMessage(`Uploading chunk ${i + 1} / ${totalChunks} safely...`);
        const upResp = await fetch(`/api/mp4-job/chunk/${encodeURIComponent(jobId)}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/octet-stream' },
          body: slice,
        });
        if (!upResp.ok) {
          throw new Error(`Chunk upload ${i + 1} failed (${upResp.status}).`);
        }
      }

      setProgressPct(5);
      setStatusMessage(
        useOriginalAudio
          ? 'Muxing original Judas song & encoding compact MP4...'
          : 'Encoding compact YouTube/TikTok H.264 MP4...'
      );
      const startConvResp = await fetch(`/api/mp4-job/start/${encodeURIComponent(jobId)}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          aspect: targetAspect,
          sizeMode,
          startSec,
          durationSec: totalSpan,
          useOriginalAudio,
        }),
      });
      if (!startConvResp.ok) throw new Error('Failed to start MP4 conversion.');

      const ready = await waitForJobReady(jobId, 'Encoding compact H.264 MP4');
      setReadyDownload(ready);
      setStatusMessage(`MP4 ready (${ready.sizeMb} MB). Downloading ${ready.filename}...`);
      triggerFileDownload(ready.url, ready.filename);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Export failed.');
    } finally {
      setRendering(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="export-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
    >
      <div className="w-full max-w-2xl rounded-2xl border border-white/15 bg-[#111116] p-6 shadow-2xl space-y-5 max-h-[92vh] overflow-y-auto">
        <div className="flex items-start justify-between gap-4 border-b border-white/10 pb-4">
          <div>
            <h2 id="export-modal-title" className="font-display text-2xl font-bold text-white">
              Direct Download MP4 (YouTube · TikTok · WhatsApp)
            </h2>
            <p className="mt-1 text-sm text-zinc-400">
              1-click direct MP4 downloads (~8–9 MB for the full 05:50 fight with Judas song)—ready for WhatsApp, TikTok &amp; YouTube.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={rendering}
            aria-label="Close export modal"
            className="cursor-pointer rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-800 hover:text-white disabled:opacity-40"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Direct 1-Click MP4 Downloads */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <a
            href="/api/download-mp4?format=youtube"
            download="gojo-vs-sukuna-youtube-16x9.mp4"
            className="flex items-center justify-center gap-2 rounded-xl bg-rose-600 px-4 py-3.5 text-sm font-semibold text-white transition-colors hover:bg-rose-500"
          >
            <Download className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Download YouTube 16:9 (8.3 MB)</span>
          </a>

          <a
            href="/api/download-mp4?format=tiktok"
            download="gojo-vs-sukuna-tiktok-9x16.mp4"
            className="flex items-center justify-center gap-2 rounded-xl bg-sky-600 px-4 py-3.5 text-sm font-semibold text-white transition-colors hover:bg-sky-500"
          >
            <Download className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Download TikTok 9:16 (~9 MB)</span>
          </a>
        </div>

        {/* Toggle for Custom Clips / 60fps Canvas Render */}
        <div className="border-t border-white/10 pt-3">
          <button
            type="button"
            onClick={() => setShowAdvanced((prev) => !prev)}
            aria-expanded={showAdvanced}
            className="cursor-pointer text-xs font-medium text-zinc-400 hover:text-white"
          >
            {showAdvanced ? 'Hide Custom Clip & 60fps Render Options ▲' : 'Need a short 15s/30s clip or custom 60fps render? Click here ▼'}
          </button>
        </div>

        {showAdvanced && (
          <div className="space-y-4 rounded-xl border border-white/10 bg-zinc-900/40 p-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setPlatformPreset('youtube')}
                disabled={rendering}
                className={`cursor-pointer rounded-xl border p-3 text-left transition-colors ${
                  platformPreset === 'youtube'
                    ? 'border-rose-500 bg-rose-500/10 text-white'
                    : 'border-white/10 bg-zinc-900/60 text-zinc-300 hover:border-white/25'
                }`}
              >
                <div className="text-xs font-semibold">YouTube (16:9 Widescreen)</div>
              </button>
              <button
                type="button"
                onClick={() => setPlatformPreset('tiktok')}
                disabled={rendering}
                className={`cursor-pointer rounded-xl border p-3 text-left transition-colors ${
                  platformPreset === 'tiktok'
                    ? 'border-sky-500 bg-sky-500/10 text-white'
                    : 'border-white/10 bg-zinc-900/60 text-zinc-300 hover:border-white/25'
                }`}
              >
                <div className="text-xs font-semibold">TikTok / Shorts (9:16 Vertical)</div>
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setSizeMode('compact');
                    setReadyDownload(null);
                  }}
                  disabled={rendering}
                  className={`cursor-pointer rounded-lg border px-3 py-2 text-left text-xs transition-colors ${
                    sizeMode === 'compact'
                      ? 'border-emerald-500 bg-emerald-500/10 text-emerald-200'
                      : 'border-white/10 bg-zinc-900/60 text-zinc-300'
                  }`}
                >
                  <div className="font-semibold">Compact (&lt;= 14 MB)</div>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSizeMode('hd');
                    setReadyDownload(null);
                  }}
                  disabled={rendering}
                  className={`cursor-pointer rounded-lg border px-3 py-2 text-left text-xs transition-colors ${
                    sizeMode === 'hd'
                      ? 'border-sky-500 bg-sky-500/10 text-sky-200'
                      : 'border-white/10 bg-zinc-900/60 text-zinc-300'
                  }`}
                >
                  <div className="font-semibold">720p HD</div>
                </button>
              </div>

              <button
                type="button"
                onClick={() => setUseOriginalAudio((prev) => !prev)}
                disabled={rendering}
                aria-pressed={useOriginalAudio}
                className={`cursor-pointer flex w-full items-center gap-2 rounded-lg border px-3 py-2 text-left text-xs transition-colors ${
                  useOriginalAudio
                    ? 'border-emerald-500/50 bg-emerald-500/10 text-emerald-200'
                    : 'border-white/10 bg-zinc-900/60 text-zinc-300'
                }`}
              >
                <Music className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span className="font-semibold">
                  {useOriginalAudio ? 'Song: Original AMV' : 'Song: Built-in Synth'}
                </span>
              </button>
            </div>

            <div className="space-y-2">
              <label htmlFor="clip-range-select" className="block text-xs font-medium text-zinc-400">
                Sequence Range
              </label>
              <select
                id="clip-range-select"
                value={selectedClipIdx}
                onChange={(e) => {
                  setSelectedClipIdx(Number(e.target.value));
                  setReadyDownload(null);
                }}
                disabled={rendering}
                className="w-full rounded-lg border border-white/10 bg-zinc-900 px-3 py-2 text-sm text-white focus:border-rose-500 focus:outline-none"
              >
                {CLIP_PRESETS.map((c, idx) => {
                  const estMb = computeCompactBitrates(c.end - c.start, sizeMode).estimatedMb;
                  return (
                    <option key={c.label} value={idx}>
                      {c.label} · ~{estMb} MB
                    </option>
                  );
                })}
              </select>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => void handleDownloadSourceMp4()}
                disabled={rendering}
                className="cursor-pointer flex items-center justify-center gap-2 rounded-xl bg-rose-600 px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-rose-500 disabled:opacity-50"
              >
                {rendering ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Download className="h-4 w-4" aria-hidden="true" />
                )}
                <span>Cut {platformPreset === 'tiktok' ? 'TikTok' : 'YouTube'} Clip (.mp4)</span>
              </button>

              <button
                type="button"
                onClick={() => void handleRenderRecreationMp4()}
                disabled={rendering}
                className="cursor-pointer flex items-center justify-center gap-2 rounded-xl border border-white/15 bg-zinc-900 px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-zinc-800 disabled:opacity-50"
              >
                {rendering ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Film className="h-4 w-4" aria-hidden="true" />
                )}
                <span>{rendering ? `Working (${progressPct}%)` : 'Render 60fps Recreation (.mp4)'}</span>
              </button>
            </div>

            {rendering && (
              <div className="h-2 w-full overflow-hidden rounded-full bg-zinc-800">
                <div
                  className="h-full bg-rose-500 transition-all duration-300"
                  style={{ width: `${progressPct}%` }}
                />
              </div>
            )}

            {statusMessage && (
              <div className="rounded-lg border border-white/10 bg-zinc-900/70 px-3.5 py-2 text-xs text-zinc-300 font-mono-tabular">
                {statusMessage}
              </div>
            )}

            {readyDownload && (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-4 py-3">
                <div className="flex items-center gap-2 text-xs text-emerald-200">
                  <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" aria-hidden="true" />
                  <span>
                    Ready: <strong>{readyDownload.filename}</strong> ({readyDownload.sizeMb} MB)
                  </span>
                </div>
                <a
                  href={readyDownload.url}
                  download={readyDownload.filename}
                  className="rounded-lg bg-emerald-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500"
                >
                  Save MP4 ({readyDownload.sizeMb} MB)
                </a>
              </div>
            )}

            {errorMessage && (
              <div className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-300">
                {errorMessage}
              </div>
            )}
          </div>
        )}

        <div className="flex items-center justify-between border-t border-white/10 pt-4 text-xs text-zinc-400">
          <span>Also available as a single self-contained file:</span>
          <button
            type="button"
            onClick={onDownloadStandaloneHtml}
            className="cursor-pointer flex items-center gap-1.5 font-medium text-sky-400 hover:text-sky-300"
          >
            <FileCode2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Download Standalone .HTML</span>
          </button>
        </div>
      </div>
    </div>
  );
}
