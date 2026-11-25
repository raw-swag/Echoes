import { Award, Pause, RotateCcw, Shield, Sparkles, Volume2, VolumeX } from 'lucide-react';
import type { AchievementSpec } from '../engine/archiveAndAchievements.ts';
import { HERO_ORDER, HEROES } from '../engine/heroes.ts';
import type { GardenChoiceValue, HeroId, HudSnapshot } from '../engine/types.ts';

interface GameHudProps {
  hud: HudSnapshot;
  muted: boolean;
  achievementToast: AchievementSpec | null;
  onToggleMute: () => void;
  onOpenPause: () => void;
  onResetSection: () => void;
  onSwitchHero: (heroId: HeroId) => void;
  onToggleRecord: () => void;
  onTriggerUltra: () => void;
  onGardenChoice: (seedId: string, choice: GardenChoiceValue) => void;
}

export function GameHud({
  hud,
  muted,
  achievementToast,
  onToggleMute,
  onOpenPause,
  onResetSection,
  onSwitchHero,
  onToggleRecord,
  onTriggerUltra,
  onGardenChoice,
}: GameHudProps) {
  const hero = HEROES[hud.heroId];
  const hpPct = Math.max(0, Math.min(1, hud.hp / Math.max(1, hud.maxHp)));
  const bossHpPct = Math.max(0, Math.min(1, hud.bossHp / Math.max(1, hud.bossMaxHp)));

  const ultraStatusLabel =
    hud.ultraState === 'active'
      ? 'ACTIVE'
      : hud.ultraState === 'ready'
        ? 'READY [U]'
        : hud.ultraState === 'cooldown'
          ? `CD ${hud.ultraCooldownSec}s`
          : `${Math.floor(hud.ultraCharge)}%`;

  return (
    <div className="fixed inset-0 z-10 pointer-events-none flex flex-col justify-between p-4 md:p-6">
      {/* Top Perimeter Row */}
      <div className="flex items-start justify-between gap-4">
        {/* Top-Left: Player Health, Shields, Hero, Weapon & Ability */}
        <div className="flex flex-col gap-2">
          <div className="flex items-center gap-3">
            <span
              className="w-2.5 h-10 rounded-xs"
              style={{ backgroundColor: hero.primaryColor }}
              aria-hidden="true"
            />
            <div>
              <div className="flex items-baseline gap-2.5">
                <span className="font-display font-semibold text-sm tracking-wider text-[#F8F6F0]">
                  {hero.name}
                </span>
                <span className="text-xs text-[#94A3B8]">
                  {hud.weaponName} · Lv.{hud.weaponLevel}
                </span>
              </div>

              {/* Health bar + Shield charges */}
              <div className="flex items-center gap-2 mt-1">
                <div className="w-36 h-2 bg-[#1A1424] overflow-hidden border border-[#2D375E]">
                  <div
                    className="h-full transition-transform duration-100 origin-left"
                    style={{
                      transform: `scaleX(${hpPct})`,
                      backgroundColor: hpPct > 0.35 ? '#38BDF8' : '#E11D48',
                    }}
                  />
                </div>
                <span className="text-[11px] font-mono-tabular text-[#E2E8F0]">
                  {hud.hp}/{hud.maxHp}
                </span>
                <div className="flex items-center gap-0.5 ml-1" title="Shield Charges">
                  {Array.from({ length: hud.maxShieldCharges }).map((_, i) => (
                    <Shield
                      key={i}
                      className={`w-3 h-3 ${
                        i < hud.shieldCharges ? 'text-[#67E8F9] fill-[#67E8F9]/30' : 'text-[#334155]'
                      }`}
                    />
                  ))}
                </div>
              </div>

              {/* Hero Ability bar (+ Flight Fuel for Nova) */}
              <div className="flex items-center gap-2 mt-1">
                <div className="w-24 h-1 bg-[#1E293B] overflow-hidden">
                  <div
                    className="h-full transition-transform duration-75 origin-left"
                    style={{
                      transform: `scaleX(${hud.abilityActive ? 1 : hud.abilityReadyRatio})`,
                      backgroundColor: hud.abilityActive ? '#F8F6F0' : hero.primaryColor,
                    }}
                  />
                </div>
                <span className="text-[10px] font-mono-tabular text-[#94A3B8]">
                  {hero.abilityName}
                  {hud.heroId === 'nova' ? ` · Fuel ${Math.round(hud.flightFuel)}%` : ''}
                </span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs font-mono-tabular text-[#94A3B8] pl-5">
            <span>
              {hud.chapterName} · {hud.sectionTitle}
            </span>
            {hud.sectionId === 'C' && hud.chapter === 1 && (
              <span className="text-[#A78BFA]">· Seam {hud.seamState}</span>
            )}
            {hud.chapter === 6 && hud.inNiche && (
              <span className="text-[#67E8F9]">· NICHE SHIELDED</span>
            )}
            {hud.chapter === 6 && hud.inSilenceField && !hud.inNiche && (
              <span className="text-[#FDA4AF]">· SILENCE FIELD</span>
            )}
            {hud.chapter === 7 && hud.inWater && (
              <span className="text-[#38BDF8]">· SUBMERGED</span>
            )}
            {hud.chapter === 8 && (
              <span className={hud.plane === 'near' ? 'text-[#38BDF8]' : 'text-[#A78BFA]'}>
                · PLANE: {hud.plane.toUpperCase()}
              </span>
            )}
            {hud.fivefoldTotal > 0 && (
              <span className="text-[#67E8F9]">
                · FIVEFOLD {hud.fivefoldCount}/{hud.fivefoldTotal}
              </span>
            )}
            {hud.challengeMode && (
              <span className="text-[#A78BFA]">· CHALLENGE MODE</span>
            )}
          </div>
        </div>

        {/* Top-Center: Chapter Boss Health & Phase Status */}
        {hud.bossActive && (
          <div className="flex flex-col items-center gap-1.5 bg-[#080B18]/85 px-5 py-2.5 border border-[#E11D48]/50 rounded">
            <div className="flex items-center gap-3 text-xs font-mono-tabular">
              <span className="text-[#FDA4AF] font-semibold tracking-wider">{hud.bossName}</span>
              <span className="text-[#64748B]">·</span>
              <span className="text-[#E2E8F0]">
                PHASE {hud.bossPhase}/{hud.bossMaxPhases}
              </span>
              <span className="text-[#64748B]">·</span>
              <span className="text-[#F8F6F0]">
                {hud.bossHp}/{hud.bossMaxHp} HP
              </span>
            </div>
            <div className="w-64 h-2 bg-[#2A1224] overflow-hidden">
              <div
                className="h-full transition-transform duration-100 origin-left"
                style={{
                  transform: `scaleX(${bossHpPct})`,
                  backgroundColor: hud.bossShielded ? '#64748B' : '#E11D48',
                }}
              />
            </div>
            <div className="flex items-center justify-between w-64 text-[10px] font-mono-tabular text-[#94A3B8]">
              <span>{hud.bossTelegraph}</span>
              {hud.bossShielded && <span className="text-[#38BDF8]">SHIELDED</span>}
            </div>
            {hud.bossOverload > 0 && (
              <div className="w-64 h-1 bg-[#172554] overflow-hidden">
                <div
                  className="h-full bg-[#38BDF8] origin-left"
                  style={{ transform: `scaleX(${hud.bossOverload})` }}
                />
              </div>
            )}
          </div>
        )}

        {/* Top-Right: Ultra Ability Meter + Echo Trace Timeline + Controls */}
        <div className="flex items-start gap-4">
          <div className="flex flex-col items-end gap-2">
            {/* Ultra Meter */}
            <button
              type="button"
              onClick={onTriggerUltra}
              className="pointer-events-auto flex flex-col items-end gap-1 group cursor-pointer"
              title={`${hud.ultraName} (U)`}
            >
              <div className="flex items-center gap-2 text-xs font-mono-tabular">
                <Sparkles
                  className={`w-3.5 h-3.5 ${
                    hud.ultraState === 'ready' || hud.ultraState === 'active'
                      ? 'text-[#F8F6F0]'
                      : 'text-[#64748B]'
                  }`}
                />
                <span className="text-[#E2E8F0] group-hover:text-[#38BDF8] transition-colors">
                  {hud.ultraName.toUpperCase()}
                </span>
                <span className="text-[#475569]">·</span>
                <span
                  className={
                    hud.ultraState === 'ready'
                      ? 'text-[#38BDF8] font-semibold'
                      : hud.ultraState === 'cooldown'
                        ? 'text-[#FB7185]'
                        : 'text-[#94A3B8]'
                  }
                >
                  {ultraStatusLabel}
                </span>
              </div>
              <div className="w-44 h-1.5 bg-[#16203B] overflow-hidden">
                <div
                  className="h-full origin-left transition-transform duration-100"
                  style={{
                    transform: `scaleX(${
                      hud.ultraState === 'active'
                        ? 1
                        : hud.ultraState === 'cooldown'
                          ? 0
                          : hud.ultraCharge / 100
                    })`,
                    backgroundColor:
                      hud.ultraState === 'ready' || hud.ultraState === 'active'
                        ? '#F8F6F0'
                        : hero.primaryColor,
                  }}
                />
              </div>
            </button>

            {/* Echo Trace Meter */}
            <div className="flex flex-col items-end gap-1">
              <div className="flex items-center gap-2 text-xs font-mono-tabular">
                <button
                  type="button"
                  onClick={onToggleRecord}
                  className="pointer-events-auto text-xs font-mono-tabular text-[#CBD5E1] hover:text-[#38BDF8] transition-colors cursor-pointer"
                >
                  {hud.isRecording ? 'RECORDING TRACE' : 'ECHO TRACE [E]'}
                </button>
                <span className="text-[#475569]">·</span>
                <span className={hud.isRecording ? 'text-[#38BDF8] font-semibold' : 'text-[#94A3B8]'}>
                  {hud.isRecording
                    ? `${hud.recordSecondsLeft.toFixed(1)}s`
                    : `${hud.activeTraceCount}/${hud.maxTraces} ACTIVE`}
                </span>
              </div>
              <div className="w-44 h-1.5 bg-[#16203B] overflow-hidden">
                {hud.isRecording ? (
                  <div
                    className="h-full bg-[#38BDF8] origin-left"
                    style={{ transform: `scaleX(${1 - hud.recordProgress})` }}
                  />
                ) : (
                  <div className="flex gap-1 h-full">
                    {[0, 1].map((slot) => (
                      <div key={slot} className="flex-1 bg-[#16203B] overflow-hidden">
                        <div
                          className="h-full bg-[#67E8F9] origin-left"
                          style={{ transform: `scaleX(${hud.traceRemainingRatios[slot] ?? 0})` }}
                        />
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 pointer-events-auto">
            <button
              type="button"
              onClick={onResetSection}
              title="Fast Reset (R)"
              aria-label="Reset to checkpoint"
              className="p-2 text-[#94A3B8] hover:text-[#F8F6F0] bg-[#080B18]/75 border border-[#1E293B] hover:border-[#38BDF8]/60 rounded transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={onToggleMute}
              title={muted ? 'Unmute Audio' : 'Mute Audio'}
              aria-label={muted ? 'Unmute audio' : 'Mute audio'}
              className="p-2 text-[#94A3B8] hover:text-[#F8F6F0] bg-[#080B18]/75 border border-[#1E293B] hover:border-[#38BDF8]/60 rounded transition-colors cursor-pointer"
            >
              {muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
            </button>
            <button
              type="button"
              onClick={onOpenPause}
              title="Pause & Settings (Esc)"
              aria-label="Pause game"
              className="p-2 text-[#94A3B8] hover:text-[#F8F6F0] bg-[#080B18]/75 border border-[#1E293B] hover:border-[#38BDF8]/60 rounded transition-colors cursor-pointer"
            >
              <Pause className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Center Transient Banners (Section / Achievement / Garden Choice / Item Pickup / Ultra) */}
      <div className="self-center flex flex-col items-center gap-2 text-center">
        {hud.sectionBannerAlpha > 0.05 && (
          <div style={{ opacity: hud.sectionBannerAlpha * 0.92 }}>
            <div className="font-display text-lg md:text-xl tracking-[0.22em] text-[#F8F6F0]">
              {hud.sectionTitle.toUpperCase()}
            </div>
            <div className="text-xs font-mono-tabular tracking-widest text-[#38BDF8] mt-0.5">
              {hud.sectionSubtitle}
            </div>
          </div>
        )}

        {achievementToast && (
          <div className="px-4 py-2.5 bg-[#0B1024]/92 border border-[#38BDF8] rounded flex items-center gap-3">
            <Award className="w-4 h-4 text-[#67E8F9] shrink-0" />
            <div className="text-left">
              <div className="text-[10px] font-mono-tabular tracking-widest text-[#38BDF8]">
                ACHIEVEMENT UNLOCKED
              </div>
              <div className="text-xs font-display font-semibold text-[#F8F6F0]">
                {achievementToast.title}
              </div>
            </div>
          </div>
        )}

        {hud.nearGardenChoice && (
          <div className="pointer-events-auto px-5 py-3 bg-[#0B1024]/92 border border-[#38BDF8]/70 rounded max-w-md space-y-2.5">
            <div className="text-[10px] font-mono-tabular tracking-widest text-[#67E8F9]">
              GARDEN OF UNSENT THINGS · CHOICE
            </div>
            <p className="text-xs text-[#E2E8F0] leading-relaxed">
              {hud.nearGardenChoice.prompt}
            </p>
            <div className="flex items-center justify-center gap-2.5">
              <button
                type="button"
                onClick={() => onGardenChoice(hud.nearGardenChoice!.seedId, 'preserve')}
                className="px-3.5 py-1.5 bg-[#38BDF8] hover:bg-[#67E8F9] text-[#060914] font-display font-semibold text-xs rounded transition-colors cursor-pointer"
              >
                [F] Preserve Memory
              </button>
              <button
                type="button"
                onClick={() => onGardenChoice(hud.nearGardenChoice!.seedId, 'release')}
                className="px-3.5 py-1.5 bg-[#172544] hover:bg-[#1E335E] text-[#E2E8F0] border border-[#8B5CF6]/70 font-display font-semibold text-xs rounded transition-colors cursor-pointer"
              >
                [G] Release in Peace
              </button>
            </div>
          </div>
        )}

        {hud.ultraNoticeText && (
          <div className="px-4 py-1.5 bg-[#080B18]/85 border border-[#38BDF8]/60 text-xs font-mono-tabular tracking-wider text-[#F8F6F0] rounded">
            {hud.ultraNoticeText}
          </div>
        )}

        {hud.pickupToastItem && (
          <div
            className="px-4 py-2 bg-[#080B18]/90 border border-[#67E8F9]/60 rounded max-w-sm"
            style={{ opacity: hud.pickupToastAlpha }}
          >
            <div className="text-xs font-mono-tabular text-[#67E8F9]">
              ACQUIRED · {hud.pickupToastItem.name.toUpperCase()}
            </div>
            <div className="text-xs text-[#CBD5E1] mt-0.5">
              {hud.pickupToastItem.description}
            </div>
          </div>
        )}
      </div>

      {/* Bottom Perimeter Row: 5-Hero Switcher, Inventory Readout & Context Hint */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 pointer-events-auto bg-[#080B18]/80 border border-[#1E293B] p-1 rounded">
            {HERO_ORDER.map((hid, idx) => {
              const spec = HEROES[hid];
              const active = hud.heroId === hid;
              return (
                <button
                  key={hid}
                  type="button"
                  onClick={() => onSwitchHero(hid)}
                  className={`px-2.5 py-1 text-xs font-mono-tabular rounded-xs transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active ? 'bg-[#172544] text-[#F8F6F0]' : 'text-[#64748B] hover:text-[#CBD5E1]'
                  }`}
                >
                  <span style={{ color: active ? spec.primaryColor : undefined }}>{idx + 1}</span>{' '}
                  {spec.name}
                </button>
              );
            })}
          </div>

          {hud.inventory.length > 0 && (
            <div className="text-[11px] font-mono-tabular text-[#94A3B8] bg-[#080B18]/80 border border-[#1E293B] px-3 py-1.5 rounded">
              MODULES ({hud.inventory.length}): {hud.inventory.map((it) => it.name).join(' · ')}
            </div>
          )}
        </div>

        <div className="text-xs font-mono-tabular text-[#94A3B8] bg-[#080B18]/80 px-3 py-1.5 border border-[#1E293B]/70 rounded">
          {hud.contextHint}
        </div>
      </div>
    </div>
  );
}
