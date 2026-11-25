import { useState } from 'react';
import { Award, CheckCircle2, Flame, Lock, Play, Sparkles, X } from 'lucide-react';
import { CHAPTERS, HEROES } from '../engine/heroes.ts';
import { isChapterUnlocked } from '../engine/ledger.ts';
import type { BehaviorLedger, ChapterNumber } from '../engine/types.ts';

interface ChapterSelectModalProps {
  ledger: BehaviorLedger;
  onStartChapter: (chapter: ChapterNumber, options?: { challengeMode?: boolean }) => void;
  onOpenConvergence: () => void;
  onClose: () => void;
}

export function ChapterSelectModal({
  ledger,
  onStartChapter,
  onOpenConvergence,
  onClose,
}: ChapterSelectModalProps) {
  const [challengeMode, setChallengeMode] = useState(false);

  const act1Chapters = CHAPTERS.filter((c) => c.act === 1);
  const act2Chapters = CHAPTERS.filter((c) => c.act === 2);
  const canEnterConvergence =
    ledger.shardsCollected.includes(10) ||
    ledger.shardsCollected.includes(5) ||
    ledger.shardsCollected.includes(1);

  const renderChapterCard = (ch: (typeof CHAPTERS)[number]) => {
    const hero = HEROES[ch.heroId];
    const unlocked = isChapterUnlocked(ledger, ch.number);
    const bossDefeated = ledger.bossesDefeated.includes(ch.number);
    const shardCollected = ledger.shardsCollected.includes(ch.number);
    const challengeCleared = ledger.challengeRoomsCleared.includes(ch.number);
    const isAct2 = ch.act === 2;

    return (
      <div
        key={ch.number}
        className={`flex flex-col justify-between p-5 rounded border transition-colors ${
          unlocked
            ? isAct2
              ? 'bg-[#0F1634] border-[#2C3E73]'
              : 'bg-[#0E1530] border-[#24345E]'
            : 'bg-[#090D1C]/80 border-[#18203A] opacity-75'
        }`}
      >
        <div>
          <div className="flex items-center justify-between gap-2 text-xs font-mono-tabular mb-2">
            <span style={{ color: unlocked ? hero.primaryColor : '#64748B' }}>
              {ch.code} · {hero.name}
            </span>
            {unlocked ? (
              shardCollected ? (
                <span className="inline-flex items-center gap-1 text-[#67E8F9]">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  COMPLETED
                </span>
              ) : (
                <span className="text-[#94A3B8]">UNLOCKED</span>
              )
            ) : (
              <span className="inline-flex items-center gap-1 text-[#64748B]">
                <Lock className="w-3.5 h-3.5" />
                LOCKED
              </span>
            )}
          </div>

          <h3 className="font-display text-base font-semibold text-[#F8F6F0]">
            {ch.name}: {ch.levelName}
          </h3>
          <div className="text-xs text-[#94A3B8] mt-1">
            {isAct2 && ch.mechanicSummary
              ? ch.mechanicSummary
              : `Weapon: ${hero.weapon.name} · Ultra: ${hero.weapon.ultraName}`}
          </div>
          <p className="text-xs text-[#CBD5E1] leading-relaxed mt-3">
            {ch.summary}
          </p>

          <div className="mt-4 pt-3 border-t border-[#1D2747] space-y-1 text-xs font-mono-tabular">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[#64748B]">Boss</span>
              <span className={bossDefeated ? 'text-[#67E8F9]' : 'text-[#FDA4AF]'}>
                {ch.bossName} {bossDefeated ? '· Defeated' : '· Active'}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-[#64748B]">Reward</span>
              <span className={shardCollected ? 'text-[#F8F6F0]' : 'text-[#94A3B8]'}>
                {ch.shardName}
              </span>
            </div>
            {isAct2 && challengeCleared && (
              <div className="flex items-center justify-between gap-2 text-[#A78BFA]">
                <span>Challenge</span>
                <span className="inline-flex items-center gap-1">
                  <Award className="w-3 h-3" />
                  CLEARED
                </span>
              </div>
            )}
          </div>
        </div>

        <div className="mt-5">
          {unlocked ? (
            <button
              type="button"
              onClick={() =>
                onStartChapter(ch.number, {
                  challengeMode: isAct2 ? challengeMode : false,
                })
              }
              className={`w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 font-display font-semibold text-xs rounded transition-colors cursor-pointer ${
                isAct2 && challengeMode
                  ? 'bg-[#8B5CF6] hover:bg-[#A78BFA] text-[#060914]'
                  : 'bg-[#38BDF8] hover:bg-[#67E8F9] text-[#060914]'
              }`}
            >
              <Play className="w-3.5 h-3.5 fill-current" />
              {isAct2 && challengeMode
                ? `Challenge ${ch.code}`
                : shardCollected
                  ? `Replay ${ch.code}`
                  : `Enter ${ch.code}`}
            </button>
          ) : (
            <div className="px-3 py-2 text-xs text-[#94A3B8] bg-[#080B18] border border-[#1E293B] rounded text-center">
              Locked: {ch.unlockRequirement}
            </div>
          )}
        </div>
      </div>
    );
  };

  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center bg-[#050814]/88 p-4 md:p-8"
      role="dialog"
      aria-modal="true"
      aria-label="Ten-Chapter Progression Select"
    >
      <div className="w-full max-w-6xl max-h-[90vh] flex flex-col bg-[#0B1024] border border-[#243056] rounded overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between gap-4 px-6 py-4 border-b border-[#1D2747]">
          <div>
            <h2 className="font-display text-lg font-semibold tracking-wide text-[#F8F6F0]">
              Ten-Chapter Campaign · Act I &amp; Act II
            </h2>
            <p className="text-xs text-[#94A3B8]">
              Overcome each guardian boss to recover its Neural Shard or Record and unlock the next stratum.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Chapter Select"
            className="p-2 text-[#94A3B8] hover:text-[#F8F6F0] border border-[#243056] rounded transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Chapters Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-8">
          {/* ACT I */}
          <section className="space-y-3">
            <div className="flex items-baseline justify-between gap-4 border-b border-[#1D2747] pb-2">
              <div>
                <div className="text-[11px] font-mono-tabular tracking-[0.2em] text-[#38BDF8]">
                  ACT I · CHAPTERS I–V
                </div>
                <h3 className="font-display text-base font-semibold text-[#F8F6F0]">
                  The Five Neural Shards
                </h3>
              </div>
              <span className="text-xs font-mono-tabular text-[#94A3B8]">
                {ledger.shardsCollected.filter((c) => c <= 5).length}/5 Shards
              </span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {act1Chapters.map(renderChapterCard)}
            </div>
          </section>

          {/* ACT II */}
          <section className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#1D2747] pb-2">
              <div>
                <div className="text-[11px] font-mono-tabular tracking-[0.2em] text-[#A78BFA]">
                  ACT II · CHAPTERS VI–X
                </div>
                <h3 className="font-display text-base font-semibold text-[#F8F6F0]">
                  The Truth Behind the Silence
                </h3>
              </div>

              <div className="flex items-center gap-4">
                <label className="inline-flex items-center gap-2 px-3 py-1.5 bg-[#0E1530] border border-[#2C3E73] rounded text-xs cursor-pointer">
                  <Flame
                    className={`w-3.5 h-3.5 ${challengeMode ? 'text-[#A78BFA]' : 'text-[#64748B]'}`}
                  />
                  <span className="text-[#E2E8F0]">Act II Challenge Mode</span>
                  <input
                    type="checkbox"
                    checked={challengeMode}
                    onChange={(e) => setChallengeMode(e.target.checked)}
                    className="accent-[#8B5CF6] w-3.5 h-3.5"
                  />
                </label>
                <span className="text-xs font-mono-tabular text-[#94A3B8]">
                  {ledger.shardsCollected.filter((c) => c >= 6).length}/5 Records
                </span>
              </div>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {act2Chapters.map(renderChapterCard)}
            </div>
          </section>

          {/* Convergence Footer Bar */}
          <div className="flex flex-wrap items-center justify-between gap-4 pt-4 border-t border-[#1D2747]">
            <div className="text-xs font-mono-tabular text-[#94A3B8]">
              Total Shards &amp; Records: {ledger.shardsCollected.length}/10 · Bosses Defeated:{' '}
              {ledger.bossesDefeated.length}/10 · Challenges Cleared:{' '}
              {ledger.challengeRoomsCleared.length}/5
            </div>
            {canEnterConvergence && (
              <button
                type="button"
                onClick={onOpenConvergence}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-display font-semibold text-[#F8F6F0] bg-[#172544] hover:bg-[#1E335E] border border-[#38BDF8]/60 rounded transition-colors cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5 text-[#38BDF8]" />
                Enter Final Convergence (Three Endings)
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
