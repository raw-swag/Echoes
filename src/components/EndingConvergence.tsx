import { useState } from 'react';
import { ExternalLink, RotateCcw } from 'lucide-react';
import { ENDINGS } from '../engine/heroes.ts';
import type { BehaviorLedger, EndingId } from '../engine/types.ts';

const SHARD_IMAGE_URL = '/src/assets/images/neural_shard_verification_1795416691707.jpg';
const PORTFOLIO_URL = 'https://www.saugatrauniyar.com.np/';

interface ConvergenceProps {
  mode: 'CONVERGENCE' | 'EPILOGUE';
  chosenEnding: EndingId | null;
  ledger: BehaviorLedger;
  onSelectEnding: (ending: EndingId) => void;
  onBackToConvergence: () => void;
  onPlayAgain: () => void;
  onReturnTitle: () => void;
}

export function EndingConvergence({
  mode,
  chosenEnding,
  ledger,
  onSelectEnding,
  onBackToConvergence,
  onPlayAgain,
  onReturnTitle,
}: ConvergenceProps) {
  const [shardImgError, setShardImgError] = useState(false);

  const gardenValues = Object.values(ledger.chapter9Choices);
  const preserveCount = gardenValues.filter((v) => v === 'preserve').length;
  const releaseCount = gardenValues.filter((v) => v === 'release').length;
  const finishedAct2 = ledger.bossesDefeated.includes(10) || ledger.shardsCollected.includes(10);

  if (mode === 'EPILOGUE' && chosenEnding) {
    const ending = ENDINGS.find((e) => e.id === chosenEnding) ?? ENDINGS[2];
    return (
      <div className="fixed inset-0 z-30 flex flex-col justify-between p-6 md:p-12 pointer-events-none overflow-y-auto">
        <div className="text-xs font-mono-tabular tracking-[0.2em] text-[#94A3B8]">
          ENDING {ending.code} · {ending.title.toUpperCase()}
        </div>

        <div className="max-w-xl my-auto space-y-6 py-6 pointer-events-auto">
          <div>
            <div
              className="text-xs font-mono-tabular mb-2"
              style={{ color: ending.accentHex }}
            >
              {ending.stance}
            </div>
            <h1 className="font-display text-3xl md:text-4xl font-semibold text-[#F8F6F0] tracking-tight mb-4">
              {ending.title}
            </h1>
            <div className="space-y-3">
              {ending.epilogueLines.map((line, i) => (
                <p key={i} className="text-sm md:text-base text-[#CBD5E1] leading-relaxed">
                  {line}
                </p>
              ))}
            </div>
          </div>

          <p className="text-sm italic text-[#F8F6F0] pt-4 border-t border-[#243056]">
            {ending.closingQuote}
          </p>

          {/* Compact Behavior Ledger Reflection */}
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs font-mono-tabular text-[#94A3B8]">
            <span>Records: {ledger.shardsCollected.length}/10</span>
            <span>·</span>
            <span>Echoes Released: {ledger.echoTracesReleased}</span>
            <span>·</span>
            <span>Heroes Embodied: {ledger.heroesUsed.length}/5</span>
            {gardenValues.length > 0 && (
              <>
                <span>·</span>
                <span>
                  Garden: {preserveCount} Preserved / {releaseCount} Released
                </span>
              </>
            )}
          </div>

          {/* Credits Block */}
          <div className="p-4 bg-[#0B1024]/88 border border-[#243056] rounded flex flex-wrap items-center justify-between gap-4">
            <div>
              <div className="text-[10px] font-mono-tabular tracking-[0.22em] text-[#38BDF8]">
                DEVELOPED BY
              </div>
              <div className="font-display text-base font-semibold tracking-wider text-[#F8F6F0]">
                SAUGAT RAUNIYAR
              </div>
              <div className="text-xs font-mono-tabular text-[#94A3B8]">
                Game Developer
              </div>
            </div>
            <a
              href={PORTFOLIO_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#172544] hover:bg-[#1E335E] text-[#38BDF8] border border-[#38BDF8]/50 text-xs font-display font-semibold tracking-wide rounded transition-colors"
            >
              VISIT DEVELOPER PORTFOLIO
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button
              type="button"
              onClick={onPlayAgain}
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#38BDF8] hover:bg-[#67E8F9] text-[#060914] font-display font-semibold text-xs rounded transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Play Again
            </button>
            <button
              type="button"
              onClick={onBackToConvergence}
              className="px-4 py-2.5 text-xs font-medium text-[#E2E8F0] border border-[#334155] hover:border-[#38BDF8]/60 bg-[#0B1024]/80 rounded transition-colors cursor-pointer"
            >
              Explore Other Endings
            </button>
            <button
              type="button"
              onClick={onReturnTitle}
              className="px-4 py-2.5 text-xs font-medium text-[#94A3B8] hover:text-[#F8F6F0] transition-colors cursor-pointer"
            >
              Title Screen
            </button>
          </div>
        </div>

        <div className="text-xs font-mono-tabular text-[#64748B]">
          ECHOES · THE THINGS WE CHOSE TO FORGET
        </div>
      </div>
    );
  }

  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center bg-[#060916]/92 p-4 md:p-8 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label="Final Convergence Choice"
    >
      <div className="w-full max-w-5xl bg-[#0B1024] border border-[#243056] rounded p-6 md:p-8 space-y-6 my-auto">
        {/* Top Convergence Banner */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-center pb-6 border-b border-[#1D2747]">
          <div className="md:col-span-3 flex justify-center">
            {!shardImgError ? (
              <img
                src={SHARD_IMAGE_URL}
                alt="Neural Shard and Witness Protocol crystalline prism"
                referrerPolicy="no-referrer"
                onError={() => setShardImgError(true)}
                className="w-36 h-36 md:w-40 md:h-40 object-cover rounded border border-[#2A3A66]"
              />
            ) : (
              <div className="w-36 h-36 rounded border border-[#2A3A66] bg-[#101836] flex items-center justify-center text-xs font-mono-tabular text-[#F8F6F0]">
                CONVERGENCE
              </div>
            )}
          </div>
          <div className="md:col-span-9 space-y-2">
            <div className="text-xs font-mono-tabular tracking-[0.18em] text-[#38BDF8]">
              {finishedAct2
                ? 'BOUNDARY ENGINE SILENCED · FINAL CONVERGENCE'
                : `NEURAL CONVERGENCE · RECORDS ${ledger.shardsCollected.length}/10`}
            </div>
            <h2 className="font-display text-2xl md:text-3xl font-semibold text-[#F8F6F0]">
              What Should We Do With the Past?
            </h2>
            <p className="text-sm text-[#CBD5E1] leading-relaxed">
              {finishedAct2
                ? 'Prime Echo’s Boundary Engine stands open before all five derivatives. Across the Quiet Stacks, the Drowned Choir, the Unwritten Atlas, and the Garden of Unsent Things, you saw what happens when memories are forced back—and when they are released in peace. Choose how the Archive resolves.'
                : 'The fractured lattice briefly stabilizes. Two transmissions arrive at once: Prime Echo demanding total restoration, and Voidcaller warning that some silences were chosen in peace. Choose how the protocol resolves.'}
            </p>
          </div>
        </div>

        {/* Three Philosophical Endings */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {ENDINGS.map((ending) => {
            const seen = ledger.completedEndings.includes(ending.id);
            return (
              <button
                key={ending.id}
                type="button"
                onClick={() => onSelectEnding(ending.id)}
                className="group text-left flex flex-col justify-between p-5 bg-[#0E1530] hover:bg-[#141E42] border border-[#223059] hover:border-[#38BDF8] rounded transition-colors cursor-pointer"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between text-xs font-mono-tabular">
                    <span style={{ color: ending.accentHex }}>
                      ENDING {ending.code} {seen ? '· SEEN' : ''}
                    </span>
                    <span className="text-[#64748B] group-hover:text-[#38BDF8] transition-colors">
                      Choose →
                    </span>
                  </div>
                  <h3 className="font-display text-lg font-semibold text-[#F8F6F0]">
                    {ending.title}
                  </h3>
                  <div className="text-xs text-[#94A3B8]">{ending.stance}</div>
                  <p className="text-xs text-[#CBD5E1] leading-relaxed">
                    {ending.premise}
                  </p>
                </div>
                <p className="text-xs text-[#94A3B8] pt-4 mt-4 border-t border-[#1D2747] leading-relaxed">
                  {ending.outcome}
                </p>
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-[#64748B] pt-2">
          <span>
            Endings Discovered: {ledger.completedEndings.length}/3 · Recorded in your save ledger.
          </span>
          <button
            type="button"
            onClick={onReturnTitle}
            className="text-[#94A3B8] hover:text-[#F8F6F0] transition-colors cursor-pointer"
          >
            Return to Title Screen
          </button>
        </div>
      </div>
    </div>
  );
}
