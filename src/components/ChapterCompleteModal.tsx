import { ArrowRight, Layers, Sparkles } from 'lucide-react';
import { CHAPTERS, HEROES } from '../engine/heroes.ts';
import type { ChapterNumber, InventoryItemRecord } from '../engine/types.ts';

const SHARD_IMAGE_URL = '/src/assets/images/neural_shard_verification_1795416691707.jpg';

interface ChapterCompleteModalProps {
  chapter: ChapterNumber;
  inventory: InventoryItemRecord[];
  onNextChapter: (nextChapter: ChapterNumber) => void;
  onEnterConvergence: () => void;
  onOpenChapterSelect: () => void;
}

export function ChapterCompleteModal({
  chapter,
  inventory,
  onNextChapter,
  onEnterConvergence,
  onOpenChapterSelect,
}: ChapterCompleteModalProps) {
  const meta = CHAPTERS[chapter - 1];
  const nextMeta = chapter < 10 ? CHAPTERS[chapter] : null;
  const hero = HEROES[meta.heroId];
  const isActTransition = chapter === 5;

  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center bg-[#050814]/90 p-4 md:p-8"
      role="dialog"
      aria-modal="true"
      aria-label="Chapter Completion Summary"
    >
      <div className="w-full max-w-2xl bg-[#0B1024] border border-[#24345E] rounded p-6 md:p-8 space-y-6">
        <div className="flex flex-col sm:flex-row items-center gap-6 pb-6 border-b border-[#1D2747]">
          <img
            src={SHARD_IMAGE_URL}
            alt={meta.shardName}
            referrerPolicy="no-referrer"
            className="w-28 h-28 object-cover rounded border border-[#2A3A66] shrink-0"
          />
          <div className="space-y-1.5 text-center sm:text-left">
            <div className="text-xs font-mono-tabular tracking-[0.18em] text-[#38BDF8]">
              {meta.code} COMPLETE · {meta.shardName.toUpperCase()}
            </div>
            <h2 className="font-display text-2xl font-semibold text-[#F8F6F0]">
              {meta.bossName} Overcome
            </h2>
            <p className="text-xs text-[#CBD5E1] leading-relaxed">
              {hero.name} recovered {meta.shardName}.{' '}
              {isActTransition && nextMeta
                ? `All five Act I Neural Shards have aligned—revealing Act II: The Truth Behind the Silence. ${nextMeta.code}: ${nextMeta.levelName} is now unlocked.`
                : nextMeta
                  ? `${nextMeta.code}: ${nextMeta.name} — ${nextMeta.levelName} (${HEROES[nextMeta.heroId].name}) is now unlocked.`
                  : 'The Boundary Engine has fallen. Choose the fate of the Echo Realm.'}
            </p>
          </div>
        </div>

        {isActTransition && (
          <div className="p-4 bg-[#101836] border border-[#8B5CF6]/60 rounded text-xs space-y-1">
            <div className="font-mono-tabular tracking-[0.18em] text-[#A78BFA]">
              ACT II UNLOCKED · THE TRUTH BEHIND THE SILENCE
            </div>
            <p className="text-[#CBD5E1] leading-relaxed">
              Five deeper strata await beyond the Verification Lattice: Silence Fields, submerged harmonic bells, dual perspective planes, the Garden of Unsent Things, and Prime Echo’s Boundary Engine.
            </p>
          </div>
        )}

        {inventory.length > 0 && (
          <div>
            <div className="text-xs font-mono-tabular text-[#94A3B8] mb-2">
              COLLECTED CHAPTER MODULES ({inventory.length})
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {inventory.map((item) => (
                <div
                  key={item.id}
                  className="px-3 py-2 bg-[#0E1530] border border-[#1D2747] rounded text-xs"
                >
                  <div className="font-medium text-[#F8F6F0]">{item.name}</div>
                  <div className="text-[#94A3B8] text-[11px]">{item.description}</div>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
          <button
            type="button"
            onClick={onOpenChapterSelect}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-medium text-[#CBD5E1] border border-[#334155] hover:border-[#38BDF8]/60 bg-[#0F1733] rounded transition-colors cursor-pointer"
          >
            <Layers className="w-3.5 h-3.5" />
            Chapter Select
          </button>

          <div className="flex flex-wrap items-center gap-3">
            {(chapter === 1 || chapter === 5) && (
              <button
                type="button"
                onClick={onEnterConvergence}
                className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-medium text-[#E2E8F0] border border-[#38BDF8]/50 bg-[#132042] hover:bg-[#1B2C59] rounded transition-colors cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5 text-[#38BDF8]" />
                {chapter === 5 ? 'Preview Convergence' : 'Preview Three Endings'}
              </button>
            )}

            {nextMeta ? (
              <button
                type="button"
                onClick={() => onNextChapter(nextMeta.number)}
                className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#38BDF8] hover:bg-[#67E8F9] text-[#060914] font-display font-semibold text-xs rounded transition-colors cursor-pointer"
              >
                {isActTransition
                  ? `Begin Act II · ${nextMeta.code}`
                  : `Continue to ${nextMeta.code}: ${nextMeta.name}`}
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            ) : (
              <button
                type="button"
                onClick={onEnterConvergence}
                className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#F8F6F0] hover:bg-[#38BDF8] text-[#060914] font-display font-semibold text-xs rounded transition-colors cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" />
                Enter Final Convergence
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
