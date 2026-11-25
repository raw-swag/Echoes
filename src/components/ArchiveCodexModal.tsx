import { useState } from 'react';
import { Award, CheckCircle2, Lock, Play, X } from 'lucide-react';
import {
  ACHIEVEMENTS,
  ARCHIVE_ENTRIES,
  deriveDiscoveredArchiveIds,
} from '../engine/archiveAndAchievements.ts';
import { EMOTIONAL_REALMS, HERO_ORDER, HEROES } from '../engine/heroes.ts';
import {
  runHeadlessDeterminismCheck,
  type DeterminismCheckResult,
} from '../engine/headlessCheck.ts';
import type { BehaviorLedger, HeroId } from '../engine/types.ts';

type CodexTab = 'heroes' | 'archive' | 'achievements' | 'realm' | 'conflict' | 'architecture';

interface ArchiveCodexModalProps {
  ledger: BehaviorLedger;
  onClose: () => void;
  onPlayAsHero: (heroId: HeroId) => void;
}

export function ArchiveCodexModal({
  ledger,
  onClose,
  onPlayAsHero,
}: ArchiveCodexModalProps) {
  const [tab, setTab] = useState<CodexTab>('heroes');
  const [selectedHero, setSelectedHero] = useState<HeroId>('blitz');
  const [checkResult, setCheckResult] = useState<DeterminismCheckResult | null>(null);

  const hero = HEROES[selectedHero];
  const discoveredIds = new Set(deriveDiscoveredArchiveIds(ledger));
  const unlockedAchievementIds = new Set(ledger.unlockedAchievements);

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-[#050814]/88 p-4 md:p-8"
      role="dialog"
      aria-modal="true"
      aria-label="Echoes World, Memory Archive and Achievements"
    >
      <div className="w-full max-w-5xl max-h-[88vh] flex flex-col bg-[#0B1024] border border-[#243056] rounded overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between gap-4 px-6 py-4 border-b border-[#1D2747]">
          <div>
            <h2 className="font-display text-lg font-semibold tracking-wide text-[#F8F6F0]">
              Echo Realm Archive
            </h2>
            <p className="text-xs text-[#94A3B8]">
              Five derivatives, Memory Archive records ({discoveredIds.size}/{ARCHIVE_ENTRIES.length}), achievements ({unlockedAchievementIds.size}/{ACHIEVEMENTS.length}), and deterministic simulation.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Archive"
            className="p-2 text-[#94A3B8] hover:text-[#F8F6F0] border border-[#243056] rounded transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Tabs */}
        <div className="flex items-center gap-2 px-6 py-3 border-b border-[#1D2747] bg-[#080C1B] overflow-x-auto">
          {(
            [
              ['heroes', 'Heroes & Weapons'],
              ['archive', `Memory Archive (${discoveredIds.size}/${ARCHIVE_ENTRIES.length})`],
              ['achievements', `Achievements (${unlockedAchievementIds.size}/${ACHIEVEMENTS.length})`],
              ['realm', 'The Echo Realm'],
              ['conflict', 'Prime Echo & Voidcaller'],
              ['architecture', 'Verification Suite'],
            ] as Array<[CodexTab, string]>
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`px-3.5 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                tab === id ? 'bg-[#19264A] text-[#F8F6F0]' : 'text-[#94A3B8] hover:text-[#E2E8F0]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="flex-1 overflow-y-auto p-6">
          {tab === 'heroes' && (
            <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
              <div className="md:col-span-5 space-y-2">
                {HERO_ORDER.map((hid) => {
                  const h = HEROES[hid];
                  const active = hid === selectedHero;
                  return (
                    <button
                      key={hid}
                      type="button"
                      onClick={() => setSelectedHero(hid)}
                      className={`w-full text-left px-4 py-3 rounded border transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#131C3A] border-[#38BDF8]/70'
                          : 'bg-[#0D132B]/60 border-[#1D2747] hover:border-[#33416B]'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-3">
                          <span className="w-2 h-5 rounded-xs" style={{ backgroundColor: h.primaryColor }} />
                          <span className="font-display font-semibold text-sm tracking-wider text-[#F8F6F0]">
                            {h.number} · {h.name}
                          </span>
                        </div>
                        <span className="text-xs font-mono-tabular text-[#94A3B8]">
                          {h.weapon.name}
                        </span>
                      </div>
                      <div className="text-xs text-[#94A3B8] mt-1 pl-5">
                        {h.concept} · {h.abilityName} · Ultra: {h.weapon.ultraName}
                      </div>
                    </button>
                  );
                })}
              </div>

              <div className="md:col-span-7 flex flex-col justify-between bg-[#0E1530] border border-[#1E2A4D] rounded p-6">
                <div className="space-y-4">
                  <div>
                    <div className="flex items-baseline justify-between gap-4 mb-1">
                      <h3 className="font-display text-2xl font-semibold tracking-wider text-[#F8F6F0]">
                        {hero.name}
                      </h3>
                      <span className="text-xs font-mono-tabular uppercase tracking-widest" style={{ color: hero.primaryColor }}>
                        Concept: {hero.concept}
                      </span>
                    </div>
                    <div className="text-xs text-[#94A3B8]">
                      {hero.chapter} · Ability: {hero.abilityName}
                    </div>
                  </div>

                  <p className="text-sm text-[#CBD5E1] leading-relaxed">{hero.summary}</p>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-3 border-t border-[#1E2A4D] text-xs">
                    <div>
                      <div className="text-[#64748B] font-mono-tabular">PRIMARY WEAPON</div>
                      <div className="text-[#F8F6F0] font-medium mt-0.5">{hero.weapon.name}</div>
                      <div className="text-[#94A3B8] mt-0.5">{hero.weapon.style}</div>
                    </div>
                    <div>
                      <div className="text-[#64748B] font-mono-tabular">ULTRA ABILITY</div>
                      <div className="text-[#38BDF8] font-medium mt-0.5">{hero.weapon.ultraName}</div>
                      <div className="text-[#94A3B8] mt-0.5">{hero.weapon.ultraDescription}</div>
                    </div>
                  </div>

                  <div className="pt-3 border-t border-[#1E2A4D] text-xs">
                    <div className="text-[#64748B] font-mono-tabular">SOUNDTRACK IDENTITY</div>
                    <div className="text-[#CBD5E1] mt-0.5">{hero.musicIdentity}</div>
                  </div>
                </div>

                <div className="pt-5 mt-5 border-t border-[#1E2A4D] flex items-center justify-between gap-4">
                  <span className="text-xs text-[#64748B]">{hero.verbGuide}</span>
                  <button
                    type="button"
                    onClick={() => onPlayAsHero(hero.id)}
                    className="inline-flex items-center gap-2 px-4 py-2 bg-[#38BDF8] hover:bg-[#67E8F9] text-[#060914] text-xs font-display font-semibold rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Play className="w-3.5 h-3.5 fill-current" />
                    Play as {hero.name}
                  </button>
                </div>
              </div>
            </div>
          )}

          {tab === 'archive' && (
            <div className="space-y-4">
              <p className="text-xs text-[#94A3B8]">
                Every Neural Shard, Act II Record, Archive Terminal log, and hidden Quiet Stacks relic discovered during gameplay is preserved here.
              </p>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                {ARCHIVE_ENTRIES.map((entry) => {
                  const unlocked = discoveredIds.has(entry.id);
                  return (
                    <div
                      key={entry.id}
                      className={`p-4 rounded border ${
                        unlocked
                          ? 'bg-[#0E1530] border-[#24345E]'
                          : 'bg-[#090D1C]/80 border-[#18203A] opacity-80'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 text-[11px] font-mono-tabular mb-1.5">
                        <span className={unlocked ? 'text-[#38BDF8]' : 'text-[#64748B]'}>
                          CH {entry.chapter} · {entry.category.replace('_', ' ').toUpperCase()}
                        </span>
                        {unlocked ? (
                          <span className="inline-flex items-center gap-1 text-[#67E8F9]">
                            <CheckCircle2 className="w-3 h-3" />
                            RECOVERED
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-[#64748B]">
                            <Lock className="w-3 h-3" />
                            SEALED
                          </span>
                        )}
                      </div>
                      <h3 className="font-display text-sm font-semibold text-[#F8F6F0]">
                        {unlocked ? entry.title : '[SEALED RECORD]'}
                      </h3>
                      <div className="text-[11px] text-[#94A3B8] mt-0.5">
                        {entry.subtitle}
                      </div>
                      <p className="text-xs text-[#CBD5E1] leading-relaxed mt-2.5">
                        {unlocked ? entry.excerpt : `Hint: ${entry.discoveryHint}`}
                      </p>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {tab === 'achievements' && (
            <div className="space-y-4">
              <p className="text-xs text-[#94A3B8]">
                Real gameplay milestones unlocked through Echo mastery, Act II boss victories, Challenge Mode clears, and complete ten-chapter recovery.
              </p>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
                {ACHIEVEMENTS.map((ach) => {
                  const unlocked = unlockedAchievementIds.has(ach.id);
                  return (
                    <div
                      key={ach.id}
                      className={`p-4 rounded border ${
                        unlocked
                          ? 'bg-[#0F1736] border-[#38BDF8]/60'
                          : 'bg-[#090D1C]/80 border-[#18203A] opacity-75'
                      }`}
                    >
                      <div className="flex items-center justify-between text-xs font-mono-tabular mb-2">
                        <span className={unlocked ? 'text-[#38BDF8]' : 'text-[#64748B]'}>
                          #{ach.iconCode} · {ach.category.toUpperCase()}
                        </span>
                        {unlocked ? (
                          <Award className="w-4 h-4 text-[#67E8F9]" />
                        ) : (
                          <Lock className="w-3.5 h-3.5 text-[#475569]" />
                        )}
                      </div>
                      <h3 className="font-display text-sm font-semibold text-[#F8F6F0]">
                        {ach.title}
                      </h3>
                      <p className="text-xs text-[#CBD5E1] leading-relaxed mt-1.5">
                        {ach.description}
                      </p>
                      <div className="mt-3 pt-2 border-t border-[#1D2747] text-[11px] font-mono-tabular">
                        <span className={unlocked ? 'text-[#67E8F9]' : 'text-[#64748B]'}>
                          {unlocked ? 'UNLOCKED' : 'LOCKED'}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {tab === 'realm' && (
            <div className="space-y-5">
              <p className="text-sm text-[#CBD5E1] leading-relaxed max-w-2xl">
                The Echo Realm is a dream dimension where forgotten memories harden into terrain. Its architecture encodes the emotion that left it behind.
              </p>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {EMOTIONAL_REALMS.map((r) => (
                  <div key={r.id} className="p-4 bg-[#0E1530] border border-[#1E2A4D] rounded">
                    <div className="flex items-center justify-between mb-1.5">
                      <h3 className="font-display font-semibold text-base text-[#F8F6F0]">{r.emotion}</h3>
                      <span className="text-xs font-mono-tabular" style={{ color: r.accentHex }}>{r.palette}</span>
                    </div>
                    <p className="text-xs text-[#CBD5E1] leading-relaxed mb-2.5">{r.geography}</p>
                    <p className="text-xs italic text-[#94A3B8]">“{r.fragment}”</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === 'conflict' && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="p-5 bg-[#0E1530] border border-[#1E2A4D] rounded">
                  <div className="text-xs font-mono-tabular text-[#F8F6F0] mb-1">THE WARDEN OF RESTORATION</div>
                  <h3 className="font-display text-xl font-semibold text-[#F8F6F0] mb-3">Prime Echo</h3>
                  <p className="text-sm text-[#CBD5E1] leading-relaxed">
                    Believes every forgotten memory must be restored. When the First Silence fractured its lattice into five Neural Shards, Prime Echo executed Process Final Draft—creating five derivatives—yet remains blind to the difference between accidental loss and deliberate release.
                  </p>
                </div>

                <div className="p-5 bg-[#0E1530] border border-[#1E2A4D] rounded">
                  <div className="text-xs font-mono-tabular text-[#A78BFA] mb-1">BOUNDARY KEEPER OF THE QUIET STACKS</div>
                  <h3 className="font-display text-xl font-semibold text-[#F8F6F0] mb-3">Voidcaller</h3>
                  <p className="text-sm text-[#CBD5E1] leading-relaxed">
                    Protects the Release Seals inside the Quiet Stacks—memories that living minds consciously chose to leave behind. Voidcaller stands against forced restoration to defend individual consent.
                  </p>
                </div>
              </div>
            </div>
          )}

          {tab === 'architecture' && (
            <div className="space-y-5">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
                <div className="p-4 bg-[#0E1530] border border-[#1E2A4D] rounded">
                  <div className="font-display font-semibold text-[#F8F6F0] mb-1">
                    Pure 60 Hz Fixed-Step Simulation
                  </div>
                  <p className="text-xs text-[#94A3B8] leading-relaxed">
                    Combat, weapons, Ultra cooldowns, Echo recording, Act II mechanics, and all 10 Bosses step deterministically at 60 Hz with state interpolation—zero third-party game engines and zero setTimeout gameplay timers.
                  </p>
                </div>
                <div className="p-4 bg-[#0E1530] border border-[#1E2A4D] rounded">
                  <div className="font-display font-semibold text-[#F8F6F0] mb-1">
                    Recorded-Transform Echo Trace
                  </div>
                  <p className="text-xs text-[#94A3B8] leading-relaxed">
                    Echoes replay exact recorded kinematic coordinates, perspective planes, and combat strike flags—holding plates, stabilizing Plane Anchors, ringing bells, and synchronizing Fivefold Seals deterministically.
                  </p>
                </div>
              </div>

              <div className="p-5 bg-[#0E1530] border border-[#1E2A4D] rounded">
                <div className="flex flex-wrap items-center justify-between gap-4 mb-4">
                  <div>
                    <h4 className="font-display font-semibold text-sm text-[#F8F6F0]">
                      Headless Determinism &amp; Ten-Chapter Regression Suite
                    </h4>
                    <p className="text-xs text-[#94A3B8]">
                      Run live headless checks verifying 60 Hz determinism, Echo playback, Act II mechanics, all 10 bosses, and save integrity.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setCheckResult(runHeadlessDeterminismCheck())}
                    className="px-4 py-2 bg-[#172544] hover:bg-[#1E335E] text-[#38BDF8] border border-[#38BDF8]/50 text-xs font-mono-tabular rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Run Verification
                  </button>
                </div>

                {checkResult && (
                  <div className="space-y-2 pt-3 border-t border-[#1E2A4D]">
                    {checkResult.checks.map((c) => (
                      <div key={c.name} className="flex items-start justify-between gap-3 text-xs">
                        <div className="flex items-center gap-2 text-[#E2E8F0]">
                          <CheckCircle2
                            className={`w-3.5 h-3.5 shrink-0 ${
                              c.passed ? 'text-[#38BDF8]' : 'text-[#E11D48]'
                            }`}
                          />
                          <span className="font-medium">{c.name}</span>
                        </div>
                        <span className="font-mono-tabular text-[#94A3B8] text-right">
                          {c.detail}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
