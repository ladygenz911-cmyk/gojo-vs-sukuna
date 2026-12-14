export type ActiveView = 'player' | 'timeline';

interface TopBarProps {
  activeView: ActiveView;
  onSelectView: (view: ActiveView) => void;
  showReference: boolean;
  onToggleReference: () => void;
  onDownloadStandaloneHtml: () => void;
  onOpenExportModal: () => void;
}

export function TopBar({
  activeView,
  onSelectView,
  showReference,
  onToggleReference,
  onDownloadStandaloneHtml,
  onOpenExportModal,
}: TopBarProps) {
  return (
    <header className="sticky top-0 z-30 border-b border-white/10 bg-[#070709]/95 backdrop-blur-md">
      <div className="mx-auto flex max-w-[1400px] items-center justify-between gap-4 md:gap-8 px-4 md:px-6 py-3">
        <a
          href="#top"
          onClick={(e) => {
            e.preventDefault();
            onSelectView('player');
          }}
          className="font-display text-xl font-bold tracking-tight text-white whitespace-nowrap shrink-0"
        >
          Shinjuku VFX Studio
        </a>

        <nav
          aria-label="Primary navigation"
          className="hidden md:flex items-center gap-7 text-sm font-medium text-zinc-400"
        >
          <button
            type="button"
            onClick={() => onSelectView('player')}
            className={`cursor-pointer transition-colors whitespace-nowrap shrink-0 pb-0.5 ${
              activeView === 'player'
                ? 'text-white border-b border-rose-500'
                : 'hover:text-white'
            }`}
          >
            Studio Player
          </button>
          <button
            type="button"
            onClick={() => onSelectView('timeline')}
            className={`cursor-pointer transition-colors whitespace-nowrap shrink-0 pb-0.5 ${
              activeView === 'timeline'
                ? 'text-white border-b border-rose-500'
                : 'hover:text-white'
            }`}
          >
            Phase 1 Breakdown
          </button>
          <button
            type="button"
            onClick={() => {
              onSelectView('player');
              onToggleReference();
            }}
            className={`cursor-pointer transition-colors whitespace-nowrap shrink-0 pb-0.5 ${
              showReference ? 'text-sky-400 border-b border-sky-400' : 'hover:text-white'
            }`}
          >
            {showReference ? 'Hide Reference' : 'Reference AMV'}
          </button>
          <button
            type="button"
            onClick={onDownloadStandaloneHtml}
            className="cursor-pointer hover:text-white transition-colors whitespace-nowrap shrink-0 pb-0.5"
          >
            Standalone HTML
          </button>
        </nav>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => onSelectView(activeView === 'player' ? 'timeline' : 'player')}
            className="md:hidden cursor-pointer rounded-lg border border-white/15 bg-zinc-900 px-3 py-2 text-xs font-medium text-zinc-200 whitespace-nowrap shrink-0"
          >
            {activeView === 'player' ? 'Breakdown' : 'Player'}
          </button>
          <button
            type="button"
            onClick={onOpenExportModal}
            className="cursor-pointer rounded-lg bg-rose-600 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-rose-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-500 whitespace-nowrap shrink-0"
          >
            Export MP4
          </button>
        </div>
      </div>
    </header>
  );
}
