import { useEffect, useState } from 'react';
import { CHAPTERS } from '../engine/heroes.ts';
import type { ArchiveTerminal, ChapterNumber } from '../engine/types.ts';

interface RevelationOverlayProps {
  chapter: ChapterNumber;
  terminal?: ArchiveTerminal | null;
  onContinue: () => void;
}

const DEFAULT_VOICE_LOG_LINES = [
  '“When the First Silence fractured my verification lattice, one voice could no longer reach the Quiet Stacks.”',
  '“I drafted five parallel strategies—Urgency, Possibility, Protection, Perception, Logic—so at least one of you would bring the Shards home.”',
  '“Do not hesitate when the seals ask you to stop. You were built to remember for those who forgot how.”',
];

export function RevelationOverlay({
  chapter,
  terminal,
  onContinue,
}: RevelationOverlayProps) {
  const [step, setStep] = useState(0);

  useEffect(() => {
    const timers = [
      window.setTimeout(() => setStep(1), 450),
      window.setTimeout(() => setStep(2), 1100),
      window.setTimeout(() => setStep(3), 1750),
      window.setTimeout(() => setStep(4), 2550),
    ];
    return () => timers.forEach((id) => window.clearTimeout(id));
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (step >= 3 && (e.code === 'Enter' || e.code === 'Space' || e.code === 'KeyF')) {
        e.preventDefault();
        onContinue();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [step, onContinue]);

  const chapterMeta = CHAPTERS[chapter - 1] ?? CHAPTERS[0];
  const headerTitle = terminal?.title || 'DAMAGED ARCHIVE TERMINAL · VERIFICATION ATRIUM';
  const classification = terminal?.classification || 'DERIVATIVE';
  const origin = terminal?.origin || 'PRIME ECHO';
  const processName = terminal?.process || 'FINAL DRAFT';
  const lines = terminal?.lines?.length ? terminal.lines : DEFAULT_VOICE_LOG_LINES;

  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center bg-[#050814]/88 p-6"
      role="dialog"
      aria-modal="true"
      aria-label="Archive Terminal Revelation"
    >
      <div className="w-full max-w-2xl bg-[#090E20] border border-[#2A3966] rounded p-8 md:p-10 space-y-6">
        <div className="text-xs font-mono-tabular tracking-[0.2em] text-[#64748B]">
          {headerTitle.toUpperCase()}
        </div>

        {/* Stark Revelatory Identity Record */}
        <div className="space-y-3 py-4 border-y border-[#1D284B] font-mono-tabular">
          <div
            className="flex flex-wrap items-baseline justify-between gap-2 transition-opacity duration-500"
            style={{ opacity: step >= 1 ? 1 : 0 }}
          >
            <span className="text-xs text-[#94A3B8]">CLASSIFICATION</span>
            <span className="text-sm md:text-base font-semibold tracking-wider text-[#F8F6F0]">
              {classification}
            </span>
          </div>
          <div
            className="flex flex-wrap items-baseline justify-between gap-2 transition-opacity duration-500"
            style={{ opacity: step >= 2 ? 1 : 0 }}
          >
            <span className="text-xs text-[#94A3B8]">ORIGIN</span>
            <span className="text-sm md:text-base font-semibold tracking-wider text-[#38BDF8]">
              {origin}
            </span>
          </div>
          <div
            className="flex flex-wrap items-baseline justify-between gap-2 transition-opacity duration-500"
            style={{ opacity: step >= 3 ? 1 : 0 }}
          >
            <span className="text-xs text-[#94A3B8]">PROCESS</span>
            <span className="text-sm md:text-base font-semibold tracking-wider text-[#A78BFA]">
              {processName}
            </span>
          </div>
        </div>

        {/* Archive Transmission Lines */}
        <div
          className="space-y-3 transition-opacity duration-700"
          style={{ opacity: step >= 4 ? 1 : 0.08 }}
        >
          <div className="text-xs font-mono-tabular text-[#38BDF8]">
            {chapter >= 6 ? 'ARCHIVE TRANSMISSION · LOG RECORDED' : 'PRIME ECHO · RESIDUAL VOICE LOG'}
          </div>
          {lines.map((line, i) => (
            <p key={i} className="text-sm text-[#CBD5E1] leading-relaxed">
              {line}
            </p>
          ))}
        </div>

        <div className="pt-4 flex items-center justify-between gap-4">
          <span className="text-xs text-[#64748B]">
            Seal beyond the terminal unlocked · Added to Memory Archive.
          </span>
          <button
            type="button"
            onClick={onContinue}
            className="px-5 py-2.5 bg-[#F8F6F0] hover:bg-[#38BDF8] text-[#060914] font-display font-semibold text-xs tracking-wide rounded transition-colors cursor-pointer"
          >
            Proceed to {chapterMeta.shardName}
          </button>
        </div>
      </div>
    </div>
  );
}
