import { useMemo, useState } from 'react';
import { Play, Search } from 'lucide-react';
import { ACT_LABELS, TIMELINE_SCENES, type ActId } from '../data/timelineData';
import { formatTimestamp, verifyGaplessTimeline } from '../utils/timelineValidation';

interface TimelineBreakdownProps {
  currentTime: number;
  onJumpToScene: (startSec: number) => void;
}

export function TimelineBreakdown({ currentTime, onJumpToScene }: TimelineBreakdownProps) {
  const [selectedAct, setSelectedAct] = useState<'all' | ActId>('all');
  const [query, setQuery] = useState('');

  const audit = useMemo(() => verifyGaplessTimeline(), []);

  const filteredScenes = useMemo(() => {
    const q = query.trim().toLowerCase();
    return TIMELINE_SCENES.filter((sc) => {
      if (selectedAct !== 'all' && sc.act !== selectedAct) return false;
      if (!q) return true;
      return (
        sc.title.toLowerCase().includes(q) ||
        sc.shotAndCamera.toLowerCase().includes(q) ||
        sc.charactersAnatomy.toLowerCase().includes(q) ||
        sc.vfxAndLighting.toLowerCase().includes(q) ||
        sc.textAndDialogue.toLowerCase().includes(q)
      );
    });
  }, [selectedAct, query]);

  return (
    <section aria-label="Phase 1 Gapless Timeline Breakdown" className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-white/10 pb-5">
        <div>
          <div className="flex items-center gap-2 text-xs text-zinc-400 font-mono-tabular">
            <span>Phase 1 Analysis</span>
            <span aria-hidden="true">·</span>
            <span>{audit.sceneCount} Scenes</span>
            <span aria-hidden="true">·</span>
            <span>00:00.0 – {formatTimestamp(audit.coveredDurationSec, true)}</span>
            <span aria-hidden="true">·</span>
            <span>{audit.valid ? 'Zero Timestamp Gaps Verified' : 'Audit Warning'}</span>
          </div>
          <h1 className="font-display mt-1 text-3xl font-bold tracking-tight text-white">
            Exhaustive Frame-by-Frame Breakdown
          </h1>
        </div>

        <div className="relative w-full sm:w-72">
          <label htmlFor="scene-search" className="sr-only">
            Search scenes, VFX, or dialogue
          </label>
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
          <input
            id="scene-search"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter by character, VFX, quote..."
            className="w-full rounded-lg border border-white/10 bg-[#111116] py-2 pl-9 pr-3 text-sm text-white placeholder:text-zinc-500 focus:border-rose-500 focus:outline-none"
          />
        </div>
      </div>

      {/* Act Filter Segmented Buttons */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => setSelectedAct('all')}
          className={`cursor-pointer rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
            selectedAct === 'all'
              ? 'bg-rose-600 text-white'
              : 'border border-white/10 bg-[#111116] text-zinc-300 hover:text-white'
          }`}
        >
          All Acts (48)
        </button>
        {(Object.keys(ACT_LABELS) as ActId[]).map((actKey) => (
          <button
            key={actKey}
            type="button"
            onClick={() => setSelectedAct(actKey)}
            className={`cursor-pointer rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              selectedAct === actKey
                ? 'bg-rose-600 text-white'
                : 'border border-white/10 bg-[#111116] text-zinc-300 hover:text-white'
            }`}
          >
            {ACT_LABELS[actKey]}
          </button>
        ))}
      </div>

      {/* Scene Cards List */}
      <div className="space-y-4">
        {filteredScenes.length === 0 ? (
          <div className="rounded-xl border border-white/10 bg-[#111116] p-8 text-center text-sm text-zinc-400">
            No scenes match your filter. Clear the search box to see all 48 cuts.
          </div>
        ) : (
          filteredScenes.map((sc) => {
            const isActive = currentTime >= sc.startSec && currentTime < sc.endSec;
            const duration = (sc.endSec - sc.startSec).toFixed(1);
            return (
              <article
                key={sc.id}
                className={`rounded-xl border p-5 transition-colors ${
                  isActive
                    ? 'border-rose-500/70 bg-[#151218]'
                    : 'border-white/10 bg-[#111116] hover:border-white/20'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-400 font-mono-tabular">
                      <span>{String(sc.index).padStart(2, '0')}</span>
                      <span aria-hidden="true">·</span>
                      <span>
                        {formatTimestamp(sc.startSec, true)} – {formatTimestamp(sc.endSec, true)}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{duration}s</span>
                      <span aria-hidden="true">·</span>
                      <span>{sc.actTitle}</span>
                    </div>
                    <h2 className="font-display mt-1 text-xl font-bold text-white">{sc.title}</h2>
                  </div>

                  <button
                    type="button"
                    onClick={() => onJumpToScene(sc.startSec)}
                    className="cursor-pointer flex items-center gap-1.5 rounded-lg border border-white/15 bg-zinc-900 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:border-rose-500 hover:bg-rose-600 whitespace-nowrap shrink-0"
                  >
                    <Play className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Play Scene</span>
                  </button>
                </div>

                <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3 text-sm">
                  <div>
                    <div className="text-xs font-medium text-zinc-400">Shot Type &amp; Camera Rig</div>
                    <p className="mt-1 text-zinc-200 leading-relaxed">{sc.shotAndCamera}</p>
                  </div>
                  <div>
                    <div className="text-xs font-medium text-zinc-400">Characters &amp; Anatomy</div>
                    <p className="mt-1 text-zinc-200 leading-relaxed">{sc.charactersAnatomy}</p>
                  </div>
                  <div>
                    <div className="text-xs font-medium text-zinc-400">Architecture &amp; Physics</div>
                    <p className="mt-1 text-zinc-200 leading-relaxed">{sc.environmentAndObjects}</p>
                  </div>
                  <div>
                    <div className="text-xs font-medium text-zinc-400">Volumetric VFX &amp; Lighting</div>
                    <p className="mt-1 text-zinc-200 leading-relaxed">{sc.vfxAndLighting}</p>
                  </div>
                  <div>
                    <div className="text-xs font-medium text-zinc-400">Audio &amp; Beat Sync</div>
                    <p className="mt-1 text-zinc-200 leading-relaxed">{sc.audioSync}</p>
                  </div>
                  <div>
                    <div className="text-xs font-medium text-zinc-400">Text &amp; Dialogue</div>
                    <p className="mt-1 text-zinc-200 leading-relaxed">{sc.textAndDialogue}</p>
                  </div>
                </div>
              </article>
            );
          })
        )}
      </div>
    </section>
  );
}
