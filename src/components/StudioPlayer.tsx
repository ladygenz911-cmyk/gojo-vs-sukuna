import { useEffect, useRef, useState } from 'react';
import {
  Camera,
  Captions,
  Contrast,
  Download,
  Loader2,
  Monitor,
  Music,
  Pause,
  Play,
  RotateCcw,
  Smartphone,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { TIMELINE_SCENES, TOTAL_DURATION_SEC, type TimelineScene } from '../data/timelineData';
import { renderSceneFrame } from '../engine/sceneRenderer';
import { VfxAudioEngine } from '../engine/vfxAudio';
import { fetchVerifiedMp4Blob, triggerSameOriginBlobDownload } from '../utils/mp4Download';
import { formatTimestamp, getCanvasResolution, getSceneAtTime, type AspectPreset } from '../utils/timelineValidation';

const SOURCE_VIDEO_SRC =
  '/assets/aistudio/GOJO_VS_SUKUNA_FULL_FIGHT_AMV___ENDING_SCENE_4K___LADY_GAGA_-_JUDAS_17388ade.mp4';

interface StudioPlayerProps {
  currentTime: number;
  isPlaying: boolean;
  speed: number;
  shakeEnabled: boolean;
  mangaBwEnabled: boolean;
  captionsEnabled: boolean;
  muted: boolean;
  audioMode: 'original' | 'synth';
  aspect: AspectPreset;
  showReference: boolean;
  audioEngine: VfxAudioEngine;
  onTimeUpdate: (t: number) => void;
  onTogglePlay: () => void;
  onReplay: () => void;
  onSeek: (t: number) => void;
  onCycleSpeed: () => void;
  onToggleShake: () => void;
  onToggleMangaBw: () => void;
  onToggleCaptions: () => void;
  onToggleMute: () => void;
  onToggleAudioMode: () => void;
  onChangeAspect: (aspect: AspectPreset) => void;
  onOpenExportModal: () => void;
  canvasRefOut: React.RefObject<HTMLCanvasElement | null>;
}

const HIGHLIGHT_JUMPS = [
  { label: '00:00 Prison Realm', time: 0.0 },
  { label: '00:31 Nah, I\'d Win', time: 31.0 },
  { label: '01:08 200% Hollow Purple', time: 68.5 },
  { label: '01:44 Domain Clash', time: 104.5 },
  { label: '02:41 Highway Overpass', time: 161.0 },
  { label: '03:36 Black Flash', time: 216.5 },
  { label: '04:43 Unlimited Purple', time: 283.5 },
  { label: '05:18 World-Cutting Slash', time: 318.0 },
];

export function StudioPlayer({
  currentTime,
  isPlaying,
  speed,
  shakeEnabled,
  mangaBwEnabled,
  captionsEnabled,
  muted,
  audioMode,
  aspect,
  showReference,
  audioEngine,
  onTimeUpdate,
  onTogglePlay,
  onReplay,
  onSeek,
  onCycleSpeed,
  onToggleShake,
  onToggleMangaBw,
  onToggleCaptions,
  onToggleMute,
  onToggleAudioMode,
  onChangeAspect,
  onOpenExportModal,
  canvasRefOut,
}: StudioPlayerProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const originalAudioRef = useRef<HTMLAudioElement | null>(null);
  const [directDownloadingPct, setDirectDownloadingPct] = useState<number | null>(null);
  const [directDownloadError, setDirectDownloadError] = useState('');
  const stateRef = useRef({
    currentTime,
    isPlaying,
    speed,
    shakeEnabled,
    mangaBwEnabled,
    captionsEnabled,
    aspect,
    audioMode,
  });

  stateRef.current = {
    currentTime,
    isPlaying,
    speed,
    shakeEnabled,
    mangaBwEnabled,
    captionsEnabled,
    aspect,
    audioMode,
  };

  const activeScene: TimelineScene = getSceneAtTime(currentTime);
  const { width: canvasWidth, height: canvasHeight } = getCanvasResolution(aspect, 'preview');

  const handleDirectDownload = async (format: 'youtube' | 'tiktok' | 'reference') => {
    if (directDownloadingPct !== null) return;
    setDirectDownloadError('');
    setDirectDownloadingPct(1);
    const filename =
      format === 'reference'
        ? 'gojo-vs-sukuna-original-reference.mp4'
        : format === 'tiktok'
        ? 'gojo-vs-sukuna-recreation-tiktok-9x16.mp4'
        : 'gojo-vs-sukuna-recreation-youtube-16x9.mp4';
    const url =
      format === 'reference' ? '/api/export-source-mp4' : `/api/download-mp4?format=${format}`;
    try {
      const result = await fetchVerifiedMp4Blob(url, filename, (pct) => setDirectDownloadingPct(pct));
      triggerSameOriginBlobDownload(result.blobUrl, result.filename);
      setTimeout(() => URL.revokeObjectURL(result.blobUrl), 60_000);
    } catch (err) {
      setDirectDownloadError(err instanceof Error ? err.message : 'Download failed.');
      onOpenExportModal();
    } finally {
      setDirectDownloadingPct(null);
    }
  };

  // Sync original uploaded AMV song + SFX (/api/original-audio.m4a) with timeline
  useEffect(() => {
    const aud = originalAudioRef.current;
    if (!aud) return;
    aud.playbackRate = speed;
    aud.muted = muted || audioMode !== 'original';

    if (audioMode !== 'original') {
      if (!aud.paused) aud.pause();
      return;
    }

    if (Math.abs(aud.currentTime - currentTime) > 0.35) {
      try {
        aud.currentTime = currentTime;
      } catch {
        // Ignore seek before metadata loaded
      }
    }

    if (isPlaying && aud.paused) {
      void aud.play().catch(() => {});
    } else if (!isPlaying && !aud.paused) {
      aud.pause();
    }
  }, [currentTime, isPlaying, speed, muted, audioMode]);

  // Keep reference video synced when visible
  useEffect(() => {
    const vid = videoRef.current;
    if (!vid || !showReference) return;
    vid.playbackRate = speed;
    vid.muted = true; // Original audio track is played by originalAudioRef
    if (Math.abs(vid.currentTime - currentTime) > 0.35) {
      vid.currentTime = currentTime;
    }
    if (isPlaying && vid.paused) {
      void vid.play().catch(() => {});
    } else if (!isPlaying && !vid.paused) {
      vid.pause();
    }
  }, [currentTime, isPlaying, speed, showReference]);

  // Single continuous 60fps canvas animation loop (never tears down on state changes)
  useEffect(() => {
    let rafId = 0;
    let lastTs = performance.now();
    let lastUiSync = 0;
    let localTime = stateRef.current.currentTime;
    let lastRenderKey = '';

    const tick = (now: number) => {
      const dt = Math.min(0.08, Math.max(0, (now - lastTs) / 1000));
      lastTs = now;

      const s = stateRef.current;
      // If external seek occurred, align localTime
      if (Math.abs(localTime - s.currentTime) > 0.18) {
        localTime = s.currentTime;
      }

      if (s.isPlaying) {
        localTime += dt * s.speed;
        if (localTime >= TOTAL_DURATION_SEC) {
          localTime = TOTAL_DURATION_SEC;
          onTimeUpdate(TOTAL_DURATION_SEC);
          onTogglePlay();
        } else if (now - lastUiSync > 95) {
          lastUiSync = now;
          onTimeUpdate(localTime);
        }
      } else {
        localTime = s.currentTime;
      }

      const renderKey = `${localTime.toFixed(3)}|${s.shakeEnabled}|${s.mangaBwEnabled}|${s.captionsEnabled}|${s.aspect}`;
      if (s.isPlaying || renderKey !== lastRenderKey) {
        lastRenderKey = renderKey;
        const scene = getSceneAtTime(localTime);
        audioEngine.updatePlayback(
          localTime,
          scene.id,
          scene.bpm,
          s.isPlaying && s.audioMode === 'synth',
          scene.hasImpactFlash,
          scene.rendererId
        );

        const canvas = canvasRefOut.current;
        if (canvas) {
          const ctx = canvas.getContext('2d');
          if (ctx) {
            renderSceneFrame(ctx, canvas.width, canvas.height, {
              timeSec: localTime,
              scene,
              cameraShakeEnabled: s.shakeEnabled,
              mangaBwEnabled: s.mangaBwEnabled,
              aspect: s.aspect,
              showCaptions: s.captionsEnabled,
            });
          }
        }
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [audioEngine, canvasRefOut, onTimeUpdate, onTogglePlay]);

  return (
    <section aria-label="60fps VFX Studio Player" className="space-y-4">
      {/* Unboxed Header Metadata Bar */}
      <div className="flex flex-wrap items-baseline justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-400 font-mono-tabular">
            <span>{activeScene.actTitle}</span>
            <span aria-hidden="true">·</span>
            <span>
              Scene {String(activeScene.index).padStart(2, '0')} / {TIMELINE_SCENES.length}
            </span>
            <span aria-hidden="true">·</span>
            <span>{activeScene.bpm} BPM</span>
          </div>
          <h1 className="font-display mt-1 text-2xl sm:text-3xl font-bold tracking-tight text-white">
            {activeScene.title}
          </h1>
        </div>

        {/* Aspect Preset Segmented Control */}
        <div className="flex items-center gap-1 rounded-lg border border-white/10 bg-[#111116] p-1">
          <button
            type="button"
            onClick={() => onChangeAspect('16:9')}
            className={`cursor-pointer flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              aspect === '16:9' ? 'bg-zinc-800 text-white' : 'text-zinc-400 hover:text-white'
            }`}
          >
            <Monitor className="h-3.5 w-3.5" aria-hidden="true" />
            <span>16:9 YouTube</span>
          </button>
          <button
            type="button"
            onClick={() => onChangeAspect('9:16')}
            className={`cursor-pointer flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              aspect === '9:16' ? 'bg-zinc-800 text-white' : 'text-zinc-400 hover:text-white'
            }`}
          >
            <Smartphone className="h-3.5 w-3.5" aria-hidden="true" />
            <span>9:16 TikTok</span>
          </button>
        </div>
      </div>

      {/* Main Cinema Viewport */}
      <div
        className={`grid gap-4 ${
          showReference ? 'grid-cols-1 lg:grid-cols-2 items-stretch' : 'grid-cols-1'
        }`}
      >
        <div
          className={`relative mx-auto flex items-center justify-center overflow-hidden rounded-xl border border-white/10 bg-[#050507] ${
            aspect === '9:16'
              ? 'w-full max-w-[330px] aspect-[9/16]'
              : showReference
              ? 'w-full aspect-video'
              : 'w-full max-w-[940px] aspect-video'
          }`}
        >
          <canvas
            ref={canvasRefOut}
            data-testid="vfx-canvas"
            width={canvasWidth}
            height={canvasHeight}
            className="block h-full w-full object-cover"
          />
          <audio ref={originalAudioRef} src="/api/original-audio.m4a" preload="none" />
          <div className="pointer-events-none absolute left-4 top-3 rounded bg-black/50 px-2 py-0.5 text-xs font-mono-tabular text-white/90">
            {formatTimestamp(currentTime, true)} / {formatTimestamp(TOTAL_DURATION_SEC, true)}
          </div>
        </div>

        {showReference && (
          <div className="relative flex flex-col justify-between overflow-hidden rounded-xl border border-white/10 bg-[#050507] aspect-video">
            <video
              ref={videoRef}
              src={SOURCE_VIDEO_SRC}
              playsInline
              controls
              className="h-full w-full flex-1 object-contain bg-black"
            />
            <div className="flex items-center justify-between border-t border-white/10 bg-[#111116] px-4 py-2 text-xs text-zinc-400">
              <span>Original Reference MP4 (05:50.1 · 8.5 MB · Universal Baseline H.264)</span>
              <button
                type="button"
                onClick={() => void handleDirectDownload('reference')}
                className="cursor-pointer font-medium text-rose-400 hover:text-rose-300"
              >
                Download Original Uploaded MP4
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Transport & VFX Control Bar */}
      <div className="rounded-xl border border-white/10 bg-[#111116] p-4 space-y-3">
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={onTogglePlay}
            aria-label={isPlaying ? 'Pause playback' : 'Play sequence'}
            className="cursor-pointer flex items-center gap-2 rounded-lg bg-rose-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-rose-500 whitespace-nowrap shrink-0"
          >
            {isPlaying ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
            <span>{isPlaying ? 'Pause' : 'Play'}</span>
          </button>

          <button
            type="button"
            onClick={onReplay}
            aria-label="Replay from beginning"
            className="cursor-pointer flex items-center gap-1.5 rounded-lg border border-white/10 bg-zinc-900 px-3 py-2 text-xs font-medium text-zinc-200 transition-colors hover:bg-zinc-800 whitespace-nowrap shrink-0"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Replay</span>
          </button>

          <div className="flex flex-1 items-center gap-3 min-w-[200px]">
            <label htmlFor="timeline-scrubber" className="sr-only">
              Timeline scrubber
            </label>
            <input
              id="timeline-scrubber"
              type="range"
              min={0}
              max={TOTAL_DURATION_SEC}
              step={0.1}
              value={currentTime}
              onChange={(e) => onSeek(Number(e.target.value))}
              className="studio-scrubber w-full"
              style={{
                background: `linear-gradient(to right, #e11d48 ${(currentTime / TOTAL_DURATION_SEC) * 100}%, #27272a ${(currentTime / TOTAL_DURATION_SEC) * 100}%)`,
                height: '6px',
                borderRadius: '3px',
              }}
            />
          </div>

          <span className="font-mono-tabular text-xs text-zinc-300 whitespace-nowrap shrink-0">
            {formatTimestamp(currentTime, true)} / {formatTimestamp(TOTAL_DURATION_SEC, true)}
          </span>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-white/5">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onCycleSpeed}
              className="cursor-pointer rounded-lg border border-white/10 bg-zinc-900 px-3 py-1.5 text-xs font-medium text-zinc-200 hover:bg-zinc-800 whitespace-nowrap shrink-0 font-mono-tabular"
            >
              Speed: {speed}x
            </button>

            <button
              type="button"
              onClick={onToggleShake}
              aria-pressed={shakeEnabled}
              className={`cursor-pointer flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                shakeEnabled
                  ? 'border-sky-500/40 bg-sky-500/15 text-sky-300'
                  : 'border-white/10 bg-zinc-900 text-zinc-400 hover:text-zinc-200'
              }`}
            >
              <Camera className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Shake: {shakeEnabled ? 'On' : 'Off'}</span>
            </button>

            <button
              type="button"
              onClick={onToggleMangaBw}
              aria-pressed={mangaBwEnabled}
              className={`cursor-pointer flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                mangaBwEnabled
                  ? 'border-white/40 bg-white/15 text-white'
                  : 'border-white/10 bg-zinc-900 text-zinc-400 hover:text-zinc-200'
              }`}
            >
              <Contrast className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Manga B&W: {mangaBwEnabled ? 'On' : 'Off'}</span>
            </button>

            <button
              type="button"
              onClick={onToggleCaptions}
              aria-pressed={captionsEnabled}
              className={`cursor-pointer flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                captionsEnabled
                  ? 'border-sky-500/40 bg-sky-500/15 text-sky-300'
                  : 'border-white/10 bg-zinc-900 text-zinc-400 hover:text-zinc-200'
              }`}
            >
              <Captions className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Captions: {captionsEnabled ? 'On' : 'Off'}</span>
            </button>

            <button
              type="button"
              onClick={onToggleAudioMode}
              aria-pressed={audioMode === 'original'}
              className={`cursor-pointer flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                audioMode === 'original'
                  ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                  : 'border-white/10 bg-zinc-900 text-zinc-300 hover:bg-zinc-800'
              }`}
            >
              <Music className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Song: {audioMode === 'original' ? 'Original AMV' : 'Synth'}</span>
            </button>

            <button
              type="button"
              onClick={onToggleMute}
              aria-pressed={muted}
              className={`cursor-pointer flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                muted
                  ? 'border-rose-500/40 bg-rose-500/15 text-rose-300'
                  : 'border-white/10 bg-zinc-900 text-zinc-200 hover:bg-zinc-800'
              }`}
            >
              {muted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
              <span>{muted ? 'Muted' : 'Audio On'}</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={directDownloadingPct !== null}
              onClick={() => void handleDirectDownload(aspect === '9:16' ? 'tiktok' : 'youtube')}
              className="cursor-pointer flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500 disabled:opacity-70 whitespace-nowrap shrink-0"
            >
              {directDownloadingPct !== null ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <span>
                {directDownloadingPct !== null
                  ? `Downloading MP4 (${directDownloadingPct}%)...`
                  : `Download ${aspect === '9:16' ? 'TikTok' : 'YouTube'} Recreation MP4 (~11 MB)`}
              </span>
            </button>
            <button
              type="button"
              onClick={onOpenExportModal}
              className="cursor-pointer flex items-center gap-1.5 rounded-lg border border-white/15 bg-zinc-900 px-3 py-1.5 text-xs font-medium text-zinc-200 hover:bg-zinc-800 whitespace-nowrap shrink-0"
            >
              <span>All Formats</span>
            </button>
          </div>
        </div>
        {directDownloadError && (
          <div className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
            {directDownloadError}
          </div>
        )}
      </div>

      {/* Key Beat & Scene-Jump Buttons */}
      <div className="space-y-2">
        <div className="flex items-center justify-between text-xs text-zinc-400">
          <span>Quick Scene Jump</span>
          <span className="font-mono-tabular">48 verified cuts · 00:00.0 – 05:50.1</span>
        </div>
        <div className="flex flex-wrap gap-2">
          {HIGHLIGHT_JUMPS.map((j) => {
            const isNear = currentTime >= j.time && currentTime < j.time + 15;
            return (
              <button
                key={j.label}
                type="button"
                onClick={() => onSeek(j.time)}
                className={`cursor-pointer rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  isNear
                    ? 'border-rose-500 bg-rose-600/20 text-white'
                    : 'border-white/10 bg-[#111116] text-zinc-300 hover:border-white/25 hover:text-white'
                }`}
              >
                {j.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Live Phase 1 Analysis Strip for Active Scene */}
      <div className="rounded-xl border border-white/10 bg-[#111116] p-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3">
          <h2 className="font-display text-lg font-semibold text-white">
            Active Scene Analysis — {formatTimestamp(activeScene.startSec, true)} to {formatTimestamp(activeScene.endSec, true)}
          </h2>
          <span className="font-mono-tabular text-xs text-zinc-400">
            Duration: {(activeScene.endSec - activeScene.startSec).toFixed(1)}s · Shake {(activeScene.shakeLevel * 100).toFixed(0)}%
          </span>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3 text-sm">
          <div>
            <div className="text-xs font-medium text-zinc-400">Shot &amp; Camera Rig</div>
            <p className="mt-1 text-zinc-200 leading-relaxed">{activeScene.shotAndCamera}</p>
          </div>
          <div>
            <div className="text-xs font-medium text-zinc-400">Characters &amp; Anatomy</div>
            <p className="mt-1 text-zinc-200 leading-relaxed">{activeScene.charactersAnatomy}</p>
          </div>
          <div>
            <div className="text-xs font-medium text-zinc-400">Objects &amp; Environment</div>
            <p className="mt-1 text-zinc-200 leading-relaxed">{activeScene.environmentAndObjects}</p>
          </div>
          <div>
            <div className="text-xs font-medium text-zinc-400">Volumetric VFX &amp; Lighting</div>
            <p className="mt-1 text-zinc-200 leading-relaxed">{activeScene.vfxAndLighting}</p>
          </div>
          <div>
            <div className="text-xs font-medium text-zinc-400">Audio &amp; Beat Sync</div>
            <p className="mt-1 text-zinc-200 leading-relaxed">{activeScene.audioSync}</p>
          </div>
          <div>
            <div className="text-xs font-medium text-zinc-400">On-Screen Text &amp; Dialogue</div>
            <p className="mt-1 text-zinc-200 leading-relaxed">{activeScene.textAndDialogue}</p>
          </div>
        </div>
      </div>
    </section>
  );
}
