import { useEffect, useState } from 'react';
import {
  BookOpen,
  Cloud,
  Info,
  Keyboard,
  Layers,
  Music2,
  Play,
  RotateCcw,
  Trash2,
  Volume2,
  X,
} from 'lucide-react';
import { SECTION_LIST } from '../engine/levelData.ts';
import { defaultKeybinds } from '../engine/saveSchema.ts';
import type {
  AccessibilitySettings,
  BehaviorLedger,
  ChapterNumber,
  KeybindConfig,
  SectionId,
} from '../engine/types.ts';

interface PauseSettingsModalProps {
  chapter: ChapterNumber;
  settings: AccessibilitySettings;
  ledger: BehaviorLedger;
  onUpdateSettings: (next: AccessibilitySettings) => void;
  onTestSfx: () => void;
  onTestMusic: () => void;
  onForgetLedger: () => void;
  onResume: () => void;
  onResetSection: () => void;
  onJumpSection: (sectionId: SectionId) => void;
  onOpenChapters: () => void;
  onOpenCodex: () => void;
  onOpenAccount: () => void;
  onOpenAbout: () => void;
  onReturnTitle: () => void;
}

const KEYBIND_LABELS: Array<{ key: keyof KeybindConfig; label: string }> = [
  { key: 'moveLeft', label: 'Move Left' },
  { key: 'moveRight', label: 'Move Right' },
  { key: 'jump', label: 'Jump' },
  { key: 'ability', label: 'Hero Ability' },
  { key: 'attack', label: 'Primary Attack' },
  { key: 'secondary', label: 'Secondary Attack' },
  { key: 'ultra', label: 'Ultra Ability' },
  { key: 'recordEcho', label: 'Record / Release Echo' },
  { key: 'dissolveEcho', label: 'Dissolve Echoes' },
  { key: 'interact', label: 'Interact / Preserve' },
  { key: 'reset', label: 'Quick Reset' },
];

function formatKeyCode(code: string): string {
  if (code.startsWith('Key')) return code.slice(3);
  if (code.startsWith('Digit')) return code.slice(5);
  if (code === 'ShiftLeft' || code === 'ShiftRight') return 'Shift';
  if (code === 'Space') return 'Space';
  return code;
}

export function PauseSettingsModal({
  chapter,
  settings,
  ledger,
  onUpdateSettings,
  onTestSfx,
  onTestMusic,
  onForgetLedger,
  onResume,
  onResetSection,
  onJumpSection,
  onOpenChapters,
  onOpenCodex,
  onOpenAccount,
  onOpenAbout,
  onReturnTitle,
}: PauseSettingsModalProps) {
  const [confirmForget, setConfirmForget] = useState(false);
  const [rebindingKey, setRebindingKey] = useState<keyof KeybindConfig | null>(null);

  useEffect(() => {
    if (!rebindingKey) return;
    const onCaptureKey = (e: KeyboardEvent) => {
      e.preventDefault();
      e.stopPropagation();
      if (e.code === 'Escape') {
        setRebindingKey(null);
        return;
      }
      onUpdateSettings({
        ...settings,
        keybinds: {
          ...settings.keybinds,
          [rebindingKey]: e.code,
        },
      });
      setRebindingKey(null);
    };
    window.addEventListener('keydown', onCaptureKey, { capture: true });
    return () => window.removeEventListener('keydown', onCaptureKey, { capture: true });
  }, [rebindingKey, settings, onUpdateSettings]);

  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center bg-[#050814]/84 p-4 md:p-8"
      role="dialog"
      aria-modal="true"
      aria-label="Pause and Accessibility Options"
    >
      <div className="w-full max-w-3xl max-h-[90vh] flex flex-col bg-[#0B1024] border border-[#243056] rounded overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#1D2747]">
          <div>
            <h2 className="font-display text-lg font-semibold text-[#F8F6F0]">
              Paused · Chapter {chapter}
            </h2>
            <p className="text-xs text-[#94A3B8]">
              Simulation &amp; Ultra cooldown timers pause cleanly while this menu is open.
            </p>
          </div>
          <button
            type="button"
            onClick={onResume}
            aria-label="Resume game"
            className="p-2 text-[#94A3B8] hover:text-[#F8F6F0] border border-[#243056] rounded transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {/* Primary Actions */}
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={onResume}
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#38BDF8] hover:bg-[#67E8F9] text-[#060914] font-display font-semibold text-xs rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Play className="w-3.5 h-3.5 fill-current" />
              Resume
            </button>
            <button
              type="button"
              onClick={() => {
                onResetSection();
                onResume();
              }}
              className="inline-flex items-center gap-2 px-3.5 py-2.5 text-xs font-medium text-[#E2E8F0] border border-[#334155] hover:border-[#38BDF8]/60 bg-[#0F1733] rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset Section
            </button>
            <button
              type="button"
              onClick={onOpenChapters}
              className="inline-flex items-center gap-2 px-3.5 py-2.5 text-xs font-medium text-[#E2E8F0] border border-[#334155] hover:border-[#38BDF8]/60 bg-[#0F1733] rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Layers className="w-3.5 h-3.5 text-[#38BDF8]" />
              Chapters (I–X)
            </button>
            <button
              type="button"
              onClick={onOpenCodex}
              className="inline-flex items-center gap-2 px-3.5 py-2.5 text-xs font-medium text-[#E2E8F0] border border-[#334155] hover:border-[#38BDF8]/60 bg-[#0F1733] rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <BookOpen className="w-3.5 h-3.5 text-[#38BDF8]" />
              World &amp; Archive
            </button>
            <button
              type="button"
              onClick={onOpenAccount}
              className="inline-flex items-center gap-2 px-3.5 py-2.5 text-xs font-medium text-[#E2E8F0] border border-[#334155] hover:border-[#38BDF8]/60 bg-[#0F1733] rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Cloud className="w-3.5 h-3.5 text-[#67E8F9]" />
              Account &amp; Sync
            </button>
            <button
              type="button"
              onClick={onOpenAbout}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-medium text-[#E2E8F0] border border-[#334155] hover:border-[#38BDF8]/60 bg-[#0F1733] rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Info className="w-3.5 h-3.5 text-[#A78BFA]" />
              About
            </button>
            <button
              type="button"
              onClick={onReturnTitle}
              className="px-3.5 py-2.5 text-xs font-medium text-[#94A3B8] hover:text-[#F8F6F0] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Title Screen
            </button>
          </div>

          {/* Chapter 1 Section Jump */}
          {chapter === 1 && (
            <div className="pt-4 border-t border-[#1D2747]">
              <div className="text-xs font-medium text-[#94A3B8] mb-3">
                Jump to Sequence (Chapter I)
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {SECTION_LIST.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => {
                      onJumpSection(s.id);
                      onResume();
                    }}
                    className="text-left px-3 py-2 bg-[#0E1530] hover:bg-[#162147] border border-[#1E2A4D] hover:border-[#38BDF8]/60 rounded transition-colors cursor-pointer"
                  >
                    <div className="text-[11px] font-mono-tabular text-[#38BDF8]">{s.code}</div>
                    <div className="text-xs text-[#E2E8F0] truncate">{s.title}</div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Audio Mixing & Accessibility */}
          <div className="pt-4 border-t border-[#1D2747]">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <div className="text-xs font-medium text-[#94A3B8]">
                Audio Mixer &amp; Accessibility
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onTestSfx}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-medium text-[#67E8F9] hover:text-[#F8F6F0] border border-[#38BDF8]/40 hover:border-[#38BDF8] bg-[#0E1530] rounded transition-colors cursor-pointer"
                >
                  <Volume2 className="w-3 h-3" />
                  Test SFX
                </button>
                <button
                  type="button"
                  onClick={onTestMusic}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-medium text-[#C4B5FD] hover:text-[#F8F6F0] border border-[#8B5CF6]/40 hover:border-[#A78BFA] bg-[#0E1530] rounded transition-colors cursor-pointer"
                >
                  <Music2 className="w-3 h-3" />
                  Test Music
                </button>
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <label className="flex items-center justify-between gap-3 p-3 bg-[#0E1530] border border-[#1E2A4D] rounded cursor-pointer">
                <span className="text-[#E2E8F0]">Mute All Audio</span>
                <input
                  type="checkbox"
                  checked={settings.muted}
                  onChange={(e) => onUpdateSettings({ ...settings, muted: e.target.checked })}
                  className="accent-[#38BDF8] w-4 h-4"
                />
              </label>

              <label className="flex items-center justify-between gap-3 p-3 bg-[#0E1530] border border-[#1E2A4D] rounded">
                <span className="text-[#E2E8F0]">
                  Master Volume{' '}
                  <span className="font-mono-tabular text-[#38BDF8] ml-1">
                    {Math.round(settings.masterVolume * 100)}%
                  </span>
                </span>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={settings.masterVolume}
                  onChange={(e) => {
                    const val = Number(e.target.value);
                    onUpdateSettings({
                      ...settings,
                      masterVolume: val,
                      muted: val === 0 ? true : false,
                    });
                  }}
                  className="w-28 accent-[#38BDF8]"
                />
              </label>

              <label className="flex items-center justify-between gap-3 p-3 bg-[#0E1530] border border-[#1E2A4D] rounded">
                <span className="text-[#E2E8F0]">
                  Background Music{' '}
                  <span className="font-mono-tabular text-[#A78BFA] ml-1">
                    {Math.round(settings.musicVolume * 100)}%
                  </span>
                </span>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={settings.musicVolume}
                  onChange={(e) =>
                    onUpdateSettings({ ...settings, musicVolume: Number(e.target.value) })
                  }
                  className="w-28 accent-[#A78BFA]"
                />
              </label>

              <label className="flex items-center justify-between gap-3 p-3 bg-[#0E1530] border border-[#1E2A4D] rounded">
                <span className="text-[#E2E8F0]">
                  Sound Effects{' '}
                  <span className="font-mono-tabular text-[#67E8F9] ml-1">
                    {Math.round(settings.sfxVolume * 100)}%
                  </span>
                </span>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={settings.sfxVolume}
                  onChange={(e) =>
                    onUpdateSettings({ ...settings, sfxVolume: Number(e.target.value) })
                  }
                  className="w-28 accent-[#67E8F9]"
                />
              </label>

              <label className="flex items-center justify-between gap-3 p-3 bg-[#0E1530] border border-[#1E2A4D] rounded cursor-pointer">
                <span className="text-[#E2E8F0]">Reduced Motion</span>
                <input
                  type="checkbox"
                  checked={settings.reducedMotion}
                  onChange={(e) =>
                    onUpdateSettings({ ...settings, reducedMotion: e.target.checked })
                  }
                  className="accent-[#38BDF8] w-4 h-4"
                />
              </label>

              <label className="flex items-center justify-between gap-3 p-3 bg-[#0E1530] border border-[#1E2A4D] rounded cursor-pointer">
                <span className="text-[#E2E8F0]">High Contrast Silhouettes</span>
                <input
                  type="checkbox"
                  checked={settings.highContrast}
                  onChange={(e) =>
                    onUpdateSettings({ ...settings, highContrast: e.target.checked })
                  }
                  className="accent-[#38BDF8] w-4 h-4"
                />
              </label>

              <label className="flex items-center justify-between gap-3 p-3 bg-[#0E1530] border border-[#1E2A4D] rounded cursor-pointer">
                <span className="text-[#E2E8F0]">Echo Trajectory Guides</span>
                <input
                  type="checkbox"
                  checked={settings.showTrajectoryGuides}
                  onChange={(e) =>
                    onUpdateSettings({ ...settings, showTrajectoryGuides: e.target.checked })
                  }
                  className="accent-[#38BDF8] w-4 h-4"
                />
              </label>

              <label className="flex items-center justify-between gap-3 p-3 bg-[#0E1530] border border-[#1E2A4D] rounded cursor-pointer">
                <span className="text-[#E2E8F0]">Audio-Puzzle Visual Cues</span>
                <input
                  type="checkbox"
                  checked={settings.audioVisualIndicators}
                  onChange={(e) =>
                    onUpdateSettings({ ...settings, audioVisualIndicators: e.target.checked })
                  }
                  className="accent-[#38BDF8] w-4 h-4"
                />
              </label>

              <label className="flex items-center justify-between gap-3 p-3 bg-[#0E1530] border border-[#1E2A4D] rounded cursor-pointer">
                <div>
                  <div className="text-[#E2E8F0]">Combat Assist</div>
                  <div className="text-[11px] text-[#94A3B8]">Reduces incoming damage by 35%</div>
                </div>
                <input
                  type="checkbox"
                  checked={settings.combatAssist}
                  onChange={(e) =>
                    onUpdateSettings({ ...settings, combatAssist: e.target.checked })
                  }
                  className="accent-[#38BDF8] w-4 h-4"
                />
              </label>

              <div className="flex items-center justify-between gap-3 p-3 bg-[#0E1530] border border-[#1E2A4D] rounded">
                <span className="text-[#E2E8F0]">UI Text Size</span>
                <div className="flex items-center gap-1.5">
                  {(['normal', 'large'] as const).map((sz) => (
                    <button
                      key={sz}
                      type="button"
                      onClick={() => onUpdateSettings({ ...settings, textSize: sz })}
                      className={`px-2.5 py-1 text-[11px] font-mono-tabular rounded transition-colors cursor-pointer ${
                        settings.textSize === sz
                          ? 'bg-[#38BDF8] text-[#060914] font-semibold'
                          : 'bg-[#080C1B] text-[#94A3B8] hover:text-[#F8F6F0]'
                      }`}
                    >
                      {sz === 'normal' ? 'Normal' : 'Large'}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Control Keybinds */}
          <div className="pt-4 border-t border-[#1D2747]">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <div className="inline-flex items-center gap-2 text-xs font-medium text-[#94A3B8]">
                <Keyboard className="w-3.5 h-3.5 text-[#38BDF8]" />
                <span>Keyboard Bindings (Click any control to rebind)</span>
              </div>
              <button
                type="button"
                onClick={() =>
                  onUpdateSettings({ ...settings, keybinds: defaultKeybinds() })
                }
                className="text-[11px] font-mono-tabular text-[#94A3B8] hover:text-[#38BDF8] transition-colors cursor-pointer"
              >
                Reset Defaults
              </button>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs">
              {KEYBIND_LABELS.map(({ key, label }) => {
                const isListening = rebindingKey === key;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setRebindingKey(isListening ? null : key)}
                    className={`flex items-center justify-between gap-2 px-3 py-2 rounded border text-left transition-colors cursor-pointer ${
                      isListening
                        ? 'bg-[#172544] border-[#38BDF8] text-[#F8F6F0]'
                        : 'bg-[#0E1530] border-[#1E2A4D] hover:border-[#38BDF8]/50 text-[#CBD5E1]'
                    }`}
                  >
                    <span className="truncate">{label}</span>
                    <span className="font-mono-tabular text-[11px] text-[#38BDF8] shrink-0">
                      {isListening ? 'Press key…' : formatKeyCode(settings.keybinds[key])}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Local Behavior Ledger & Deliberate Forget Action */}
          <div className="pt-4 border-t border-[#1D2747]">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
              <div>
                <div className="text-xs font-medium text-[#E2E8F0]">
                  Local Behavior Ledger
                </div>
                <p className="text-xs text-[#94A3B8]">
                  Stored on this device. Forgetting clears local progress only—your cloud account stays untouched.
                </p>
              </div>
              {!confirmForget && (
                <button
                  type="button"
                  onClick={() => setConfirmForget(true)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#FDA4AF] hover:text-[#FFF1F2] border border-[#E11D48]/50 hover:border-[#E11D48] bg-[#2A1020]/50 rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Forget Local Ledger
                </button>
              )}
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs font-mono-tabular mb-3">
              <div className="p-3 bg-[#0E1530] border border-[#1E2A4D] rounded">
                <div className="text-[#64748B]">Echoes Released</div>
                <div className="text-base text-[#38BDF8] mt-0.5">{ledger.echoTracesReleased}</div>
              </div>
              <div className="p-3 bg-[#0E1530] border border-[#1E2A4D] rounded">
                <div className="text-[#64748B]">Enemies Defeated</div>
                <div className="text-base text-[#FB7185] mt-0.5">{ledger.enemiesDefeated}</div>
              </div>
              <div className="p-3 bg-[#0E1530] border border-[#1E2A4D] rounded">
                <div className="text-[#64748B]">Achievements</div>
                <div className="text-base text-[#A78BFA] mt-0.5">{ledger.unlockedAchievements.length}/9</div>
              </div>
              <div className="p-3 bg-[#0E1530] border border-[#1E2A4D] rounded">
                <div className="text-[#64748B]">Shards &amp; Records</div>
                <div className="text-base text-[#F8F6F0] mt-0.5">{ledger.shardsCollected.length}/10</div>
              </div>
            </div>

            {confirmForget && (
              <div className="p-4 bg-[#220E1D] border border-[#E11D48]/60 rounded space-y-3">
                <p className="text-xs text-[#FECDD3] leading-relaxed">
                  <strong>Confirm Local Forget:</strong> This permanently resets your local Behavior Ledger and browser save on this device. Your Cloud SQL account (if signed in) is not deleted here—manage cloud deletion inside Account &amp; Sync.
                </p>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      onForgetLedger();
                      setConfirmForget(false);
                    }}
                    className="px-3.5 py-1.5 bg-[#E11D48] hover:bg-[#FB7185] text-white text-xs font-medium rounded transition-colors cursor-pointer"
                  >
                    Permanently Forget Local Data
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmForget(false)}
                    className="px-3.5 py-1.5 text-xs text-[#CBD5E1] hover:text-white transition-colors cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
