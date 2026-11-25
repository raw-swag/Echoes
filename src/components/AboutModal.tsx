import { ExternalLink, X } from 'lucide-react';

interface AboutModalProps {
  onClose: () => void;
}

const PORTFOLIO_URL = 'https://www.saugatrauniyar.com.np/';

export function AboutModal({ onClose }: AboutModalProps) {
  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-[#050814]/88 p-4 md:p-8"
      role="dialog"
      aria-modal="true"
      aria-label="About ECHOES and Developer Credits"
    >
      <div className="w-full max-w-2xl max-h-[88vh] flex flex-col bg-[#0B1024] border border-[#243056] rounded overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between gap-4 px-6 py-4 border-b border-[#1D2747]">
          <div>
            <div className="text-[11px] font-mono-tabular tracking-[0.2em] text-[#38BDF8]">
              ABOUT &amp; CREDITS
            </div>
            <h2 className="font-display text-lg font-semibold tracking-wide text-[#F8F6F0]">
              ECHOES: THE THINGS WE CHOSE TO FORGET
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close About"
            className="p-2 text-[#94A3B8] hover:text-[#F8F6F0] border border-[#243056] rounded transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {/* Game Identity */}
          <div className="space-y-3">
            <p className="text-sm italic text-[#F8F6F0]">
              “A memory is not yours just because you can restore it.”
            </p>
            <p className="text-xs text-[#CBD5E1] leading-relaxed">
              ECHOES is a browser-native, ten-chapter narrative puzzle-platformer built around deterministic Echo Trace recording and playback. Across Act I (The Five Neural Shards) and Act II (The Truth Behind the Silence), five derivative heroes confront the boundary between recovery and consent.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 text-xs">
              <div className="p-3.5 bg-[#0E1530] border border-[#1E2A4D] rounded">
                <div className="font-mono-tabular text-[11px] text-[#38BDF8]">ENGINE</div>
                <div className="text-[#F8F6F0] font-medium mt-0.5">
                  Pure HTML5 Canvas 2D · 60 Hz Fixed-Step
                </div>
                <div className="text-[#94A3B8] mt-0.5">
                  Custom TypeScript simulation, deterministic Echo Trace playback, and procedural Web Audio soundtrack.
                </div>
              </div>
              <div className="p-3.5 bg-[#0E1530] border border-[#1E2A4D] rounded">
                <div className="font-mono-tabular text-[11px] text-[#A78BFA]">CAMPAIGN</div>
                <div className="text-[#F8F6F0] font-medium mt-0.5">
                  10 Chapters · 5 Heroes · 10 Bosses · 3 Endings
                </div>
                <div className="text-[#94A3B8] mt-0.5">
                  Offline-first local saves with optional cloud synchronization across devices.
                </div>
              </div>
            </div>
          </div>

          {/* Dedicated Developer Profile Card */}
          <div className="p-5 bg-[#0E1530] border border-[#2A3A66] rounded space-y-4">
            <div className="space-y-1">
              <div className="text-[11px] font-mono-tabular tracking-[0.22em] text-[#38BDF8]">
                DEVELOPED BY
              </div>
              <h3 className="font-display text-2xl font-semibold tracking-wider text-[#F8F6F0]">
                SAUGAT RAUNIYAR
              </h3>
            </div>

            <div className="space-y-1.5 text-xs font-mono-tabular border-t border-[#1D2747] pt-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[#64748B]">ROLE</span>
                <span className="text-[#E2E8F0]">Game Developer</span>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[#64748B]">PORTFOLIO</span>
                <a
                  href={PORTFOLIO_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[#38BDF8] hover:text-[#67E8F9] underline-offset-4 hover:underline break-all"
                >
                  {PORTFOLIO_URL}
                </a>
              </div>
            </div>

            <div className="pt-1">
              <a
                href={PORTFOLIO_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 bg-[#38BDF8] hover:bg-[#67E8F9] text-[#060914] font-display font-semibold text-xs tracking-wide rounded transition-colors"
              >
                VISIT DEVELOPER PORTFOLIO
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
