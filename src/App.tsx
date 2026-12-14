import { useCallback, useMemo, useRef, useState } from 'react';
import { ExportModal } from './components/ExportModal';
import { StudioPlayer } from './components/StudioPlayer';
import { TimelineBreakdown } from './components/TimelineBreakdown';
import { TopBar, type ActiveView } from './components/TopBar';
import { buildStandaloneRecreationHtml } from './engine/standaloneExporter';
import { VfxAudioEngine } from './engine/vfxAudio';
import { type AspectPreset } from './utils/timelineValidation';

export default function App() {
  const autostart = useMemo(() => {
    if (typeof window === 'undefined') return false;
    return new URLSearchParams(window.location.search).get('autostart') === '1';
  }, []);

  const [activeView, setActiveView] = useState<ActiveView>('player');
  const [currentTime, setCurrentTime] = useState(0);
  const [isPlaying, setIsPlaying] = useState(autostart);
  const [speed, setSpeed] = useState<number>(1);
  const [shakeEnabled, setShakeEnabled] = useState(true);
  const [mangaBwEnabled, setMangaBwEnabled] = useState(false);
  const [captionsEnabled, setCaptionsEnabled] = useState(true);
  const [muted, setMuted] = useState(false);
  const [audioMode, setAudioMode] = useState<'original' | 'synth'>('original');
  const [aspect, setAspect] = useState<AspectPreset>('16:9');
  const [showReference, setShowReference] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);

  const audioEngine = useMemo(() => new VfxAudioEngine(), []);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const handleTogglePlay = useCallback(() => {
    audioEngine.ensureInitialized();
    setIsPlaying((prev) => !prev);
  }, [audioEngine]);

  const handleReplay = useCallback(() => {
    audioEngine.ensureInitialized();
    audioEngine.resetTracking();
    setCurrentTime(0);
    setIsPlaying(true);
  }, [audioEngine]);

  const handleSeek = useCallback(
    (timeSec: number) => {
      audioEngine.resetTracking();
      setCurrentTime(timeSec);
    },
    [audioEngine]
  );

  const handleCycleSpeed = useCallback(() => {
    setSpeed((prev) => (prev === 1 ? 1.5 : prev === 1.5 ? 0.5 : 1));
  }, []);

  const handleToggleMute = useCallback(() => {
    audioEngine.ensureInitialized();
    setMuted((prev) => {
      const next = !prev;
      audioEngine.setMuted(next || audioMode === 'original');
      return next;
    });
  }, [audioEngine, audioMode]);

  const handleToggleAudioMode = useCallback(() => {
    audioEngine.ensureInitialized();
    setAudioMode((prev) => {
      const next = prev === 'original' ? 'synth' : 'original';
      audioEngine.setMuted(muted || next === 'original');
      return next;
    });
  }, [audioEngine, muted]);

  const handleJumpToScene = useCallback(
    (startSec: number) => {
      audioEngine.ensureInitialized();
      audioEngine.resetTracking();
      setCurrentTime(startSec);
      setIsPlaying(true);
      setActiveView('player');
    },
    [audioEngine]
  );

  const handleDownloadStandaloneHtml = useCallback(() => {
    const html = buildStandaloneRecreationHtml();
    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'gojo-vs-sukuna-60fps-recreation.html';
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }, []);

  return (
    <div id="top" className="min-h-screen bg-[#070709] text-zinc-100 flex flex-col">
      <TopBar
        activeView={activeView}
        onSelectView={setActiveView}
        showReference={showReference}
        onToggleReference={() => setShowReference((prev) => !prev)}
        onDownloadStandaloneHtml={handleDownloadStandaloneHtml}
        onOpenExportModal={() => setExportOpen(true)}
      />

      <main className="mx-auto w-full max-w-[1400px] flex-1 px-6 py-6">
        {activeView === 'player' ? (
          <StudioPlayer
            currentTime={currentTime}
            isPlaying={isPlaying}
            speed={speed}
            shakeEnabled={shakeEnabled}
            mangaBwEnabled={mangaBwEnabled}
            captionsEnabled={captionsEnabled}
            muted={muted}
            audioMode={audioMode}
            aspect={aspect}
            showReference={showReference}
            audioEngine={audioEngine}
            onTimeUpdate={setCurrentTime}
            onTogglePlay={handleTogglePlay}
            onReplay={handleReplay}
            onSeek={handleSeek}
            onCycleSpeed={handleCycleSpeed}
            onToggleShake={() => setShakeEnabled((prev) => !prev)}
            onToggleMangaBw={() => setMangaBwEnabled((prev) => !prev)}
            onToggleCaptions={() => setCaptionsEnabled((prev) => !prev)}
            onToggleMute={handleToggleMute}
            onToggleAudioMode={handleToggleAudioMode}
            onChangeAspect={setAspect}
            onOpenExportModal={() => setExportOpen(true)}
            canvasRefOut={canvasRef}
          />
        ) : (
          <TimelineBreakdown currentTime={currentTime} onJumpToScene={handleJumpToScene} />
        )}
      </main>

      <ExportModal
        open={exportOpen}
        onClose={() => setExportOpen(false)}
        aspect={aspect}
        shakeEnabled={shakeEnabled}
        mangaBwEnabled={mangaBwEnabled}
        captionsEnabled={captionsEnabled}
        audioEngine={audioEngine}
        onDownloadStandaloneHtml={handleDownloadStandaloneHtml}
      />
    </div>
  );
}
