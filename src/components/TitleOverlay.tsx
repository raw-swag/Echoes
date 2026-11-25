import { useEffect } from 'react';
import { BookOpen, Cloud, Info, Layers, Play, User as UserIcon, Volume2, VolumeX } from 'lucide-react';
import { CHAPTERS } from '../engine/heroes.ts';
import { SECTION_LIST } from '../engine/levelData.ts';
import type { BehaviorLedger, ChapterNumber, SectionId, SyncStatus } from '../engine/types.ts';

interface TitleOverlayProps {
  muted: boolean;
  ledger: BehaviorLedger;
  continueChapter: ChapterNumber;
  accountLabel: string | null;
  syncStatus: SyncStatus;
  disableHotkeys: boolean;
  onToggleMute: () => void;
  onStartChapter: () => void;
  onOpenChapters: () => void;
  onJumpSection: (sectionId: SectionId) => void;
  onOpenCodex: () => void;
  onOpenAccount: () => void;
  onOpenAbout: () => void;
}

export function TitleOverlay({
  muted,
  ledger,
  continueChapter,
  accountLabel,
  syncStatus,
  disableHotkeys,
  onToggleMute,
  onStartChapter,
  onOpenChapters,
  onJumpSection,
  onOpenCodex,
  onOpenAccount,
  onOpenAbout,
}: TitleOverlayProps) {
  useEffect(() => {
    if (disableHotkeys) return;
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && ['INPUT', 'TEXTAREA', 'SELECT', 'BUTTON'].includes(target.tagName)) return;
      if (e.code === 'Enter' || e.code === 'Space') {
        e.preventDefault();
        onStartChapter();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onStartChapter, disableHotkeys]);

  const hasProgress = ledger.bossesDefeated.length > 0 || ledger.shardsCollected.length > 0 || continueChapter > 1;
  const continueMeta = CHAPTERS[continueChapter - 1] ?? CHAPTERS[0];

  return (
    <div className="fixed inset-0 z-20 flex flex-col justify-between p-6 md:p-12 pointer-events-none">
      {/* Top quiet utility row */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="text-xs font-mono-tabular tracking-widest text-[#94A3B8]">
          TEN CHAPTERS · RECORDS {ledger.shardsCollected.length}/10
          {ledger.unlockedAchievements.length > 0 && (
            <span className="ml-3 text-[#64748B]">
              · ACHIEVEMENTS {ledger.unlockedAchievements.length}/9
            </span>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2.5 pointer-events-auto">
          <button
            type="button"
            onClick={onOpenAccount}
            className="flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-[#CBD5E1] hover:text-[#F8F6F0] border border-[#334155]/70 hover:border-[#38BDF8]/60 bg-[#0A1024]/80 rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {accountLabel ? (
              <>
                <Cloud
                  className={`w-3.5 h-3.5 ${
                    syncStatus === 'cloud_saved'
                      ? 'text-[#67E8F9]'
                      : syncStatus === 'offline_pending'
                        ? 'text-[#FBBF24]'
                        : 'text-[#38BDF8]'
                  }`}
                />
                <span className="max-w-[140px] truncate">{accountLabel}</span>
              </>
            ) : (
              <>
                <UserIcon className="w-3.5 h-3.5 text-[#38BDF8]" />
                Guest · Sign In
              </>
            )}
          </button>
          <button
            type="button"
            onClick={onOpenCodex}
            className="flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-[#CBD5E1] hover:text-[#F8F6F0] border border-[#334155]/70 hover:border-[#38BDF8]/60 bg-[#0A1024]/80 rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <BookOpen className="w-3.5 h-3.5 text-[#38BDF8]" />
            World &amp; Archive
          </button>
          <button
            type="button"
            onClick={onOpenAbout}
            className="flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#CBD5E1] hover:text-[#F8F6F0] border border-[#334155]/70 hover:border-[#38BDF8]/60 bg-[#0A1024]/80 rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Info className="w-3.5 h-3.5 text-[#A78BFA]" />
            About
          </button>
          <button
            type="button"
            onClick={onToggleMute}
            aria-label={muted ? 'Unmute audio' : 'Mute audio'}
            className="p-2 text-[#CBD5E1] hover:text-[#F8F6F0] border border-[#334155]/70 hover:border-[#38BDF8]/60 bg-[#0A1024]/80 rounded transition-colors cursor-pointer"
          >
            {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* Left-aligned focal title lockup over calm negative space */}
      <div className="max-w-xl my-auto pointer-events-auto">
        <div className="mb-4">
          <svg
            viewBox="0 0 460 96"
            className="w-full max-w-[430px] h-auto overflow-visible"
            role="img"
            aria-label="ECHOES"
          >
            <text x="5" y="72" fill="#8B5CF6" fillOpacity="0.34" fontFamily="Outfit, sans-serif" fontWeight="600" fontSize="76" letterSpacing="14">
              ECHOES
            </text>
            <text x="-3" y="72" fill="#38BDF8" fillOpacity="0.42" fontFamily="Outfit, sans-serif" fontWeight="600" fontSize="76" letterSpacing="14">
              ECHOES
            </text>
            <text x="0" y="72" fill="#F8F6F0" fontFamily="Outfit, sans-serif" fontWeight="600" fontSize="76" letterSpacing="14">
              ECHOES
            </text>
            <line x1="2" y1="88" x2="210" y2="88" stroke="#38BDF8" strokeOpacity="0.7" strokeWidth="1.5" />
            <line x1="222" y1="88" x2="318" y2="88" stroke="#8B5CF6" strokeOpacity="0.5" strokeWidth="1" />
          </svg>
        </div>

        <h1 className="font-display text-lg md:text-xl font-medium tracking-[0.14em] text-[#CBD5E1] mb-3">
          THE THINGS WE CHOSE TO FORGET
        </h1>

        <p className="text-sm md:text-base text-[#94A3B8] leading-relaxed max-w-md mb-8">
          “A memory is not yours just because you can restore it.”
        </p>

        {/* Primary CTA + Chapters Progression */}
        <div className="flex flex-wrap items-center gap-3.5 mb-9">
          <button
            type="button"
            onClick={onStartChapter}
            className="inline-flex items-center gap-3 px-7 py-3.5 bg-[#38BDF8] hover:bg-[#67E8F9] text-[#060914] font-display font-semibold text-sm tracking-wide rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Play className="w-4 h-4 fill-current" />
            {hasProgress ? `Continue ${continueMeta.code}` : 'Play Chapter I'}
          </button>

          <button
            type="button"
            onClick={onOpenChapters}
            className="inline-flex items-center gap-2 px-5 py-3.5 text-sm font-medium text-[#E2E8F0] hover:text-[#38BDF8] border border-[#334155] hover:border-[#38BDF8]/70 bg-[#0A1024]/80 rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Layers className="w-4 h-4 text-[#38BDF8]" />
            Chapters (I–X)
          </button>
        </div>

        {/* Direct Chapter I Showcase Section Jump Strip */}
        <div className="space-y-2">
          <div className="text-xs text-[#64748B] font-medium">
            Chapter I · Verification Collapse Sequences
          </div>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs">
            {SECTION_LIST.map((sec) => (
              <button
                key={sec.id}
                type="button"
                onClick={() => onJumpSection(sec.id)}
                className="text-[#94A3B8] hover:text-[#38BDF8] transition-colors underline-offset-4 hover:underline whitespace-nowrap cursor-pointer"
              >
                {sec.code}: {sec.title}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Single flat control-hint footer line */}
      <div className="flex flex-wrap items-center justify-between gap-4 text-xs font-mono-tabular text-[#64748B] border-t border-[#1E293B]/70 pt-4">
        <span>A/D Move · Space Jump · Shift Ability · Z/Click Attack · X Secondary · U Ultra · E Echo Trace · 1–5 Heroes · Gamepad Supported</span>
        <span>Press Enter to Start</span>
      </div>
    </div>
  );
}
