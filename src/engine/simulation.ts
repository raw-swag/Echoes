import { HEROES } from './heroes.ts';
import { FIXED_DT, GROUND_Y } from './levelData.ts';
import type {
  CollectibleItem,
  EchoTrace,
  GardenChoiceValue,
  HeroId,
  HudSnapshot,
  InputSnapshot,
  MemorySentry,
  MusicState,
  Particle,
  Platform,
  SectionId,
  SimState,
  TraceFrame,
} from './types.ts';

const GRAVITY = 1380;
const MAX_FALL_SPEED = 780;
const COYOTE_MAX = 7;
const JUMP_BUFFER_MAX = 8;
const VIEWPORT_W = 1280;

function rectsOverlap(
  ax: number,
  ay: number,
  aw: number,
  ah: number,
  bx: number,
  by: number,
  bw: number,
  bh: number
): boolean {
  return ax < bx + bw && ax + aw > bx && ay < by + bh && ay + ah > by;
}

function spawnParticles(
  state: SimState,
  x: number,
  y: number,
  count: number,
  color: string,
  kind: Particle['kind'] = 'square',
  speed = 110,
  life = 28
): void {
  if (state.particles.length > 280) {
    state.particles.splice(0, count);
  }
  for (let i = 0; i < count; i++) {
    const angle = ((state.tick * 13 + i * 73) % 360) * (Math.PI / 180);
    const mag = speed * (0.35 + (((i * 37 + state.tick) % 100) / 100) * 0.75);
    state.particles.push({
      x,
      y,
      vx: Math.cos(angle) * mag,
      vy: Math.sin(angle) * mag - 24,
      size: kind === 'ring' ? 10 : 2.5 + ((i + state.tick) % 3),
      life,
      maxLife: life,
      color,
      kind,
    });
  }
}

function pushDamageNumber(state: SimState, x: number, y: number, value: string, color: string): void {
  if (state.damageNumbers.length > 32) state.damageNumbers.shift();
  state.damageNumbers.push({ x, y, vy: -46, value, color, life: 36, maxLife: 36 });
}

function gainUltraCharge(state: SimState, amount: number): void {
  const p = state.player;
  if (p.ultraState === 'active' || p.ultraState === 'cooldown') return;
  const prev = p.ultraCharge;
  p.ultraCharge = Math.min(100, p.ultraCharge + amount);
  if (p.ultraCharge >= 100 && prev < 100) {
    p.ultraState = 'ready';
    state.ultraNoticeText = `${HEROES[p.heroId].weapon.ultraName.toUpperCase()} READY`;
    state.ultraNoticeTimer = 110;
    state.pendingEvents.push({ type: 'ultra_ready', heroId: p.heroId });
  }
}

export function isPlatformSolid(p: Platform, state: SimState): boolean {
  if (p.kind === 'crumble' && p.crumbleBroken) return false;
  if (p.kind === 'veil' && !state.veilActive && !state.trueSightActive) return false;
  if (p.kind === 'growth' && !p.grown) return false;
  if (p.seamState === 'A' && state.seamState !== 'A') return false;
  if (p.seamState === 'B' && state.seamState !== 'B') return false;
  if (p.plane && p.plane !== 'both') {
    const planeStabilized = state.planeAnchors.some((a) => a.stabilizedByEcho);
    if (!planeStabilized && p.plane !== state.player.plane) {
      return false;
    }
  }
  return true;
}

export function applyGardenChoice(
  state: SimState,
  seedId: string,
  value: GardenChoiceValue
): boolean {
  const seed = state.memorySeeds.find((s) => s.id === seedId);
  if (!seed || !seed.choiceId) return false;
  seed.chosenAction = value;
  if (!seed.bloomed) {
    seed.bloomed = true;
    for (const plat of state.platforms) {
      if (plat.kind === 'growth' && plat.growthSeedId === seed.id) {
        plat.grown = true;
      }
    }
    state.pendingEvents.push({ type: 'seed_bloom', label: seed.label });
  }
  spawnParticles(
    state,
    seed.x,
    seed.y - 12,
    24,
    value === 'preserve' ? '#38BDF8' : '#A78BFA',
    'petal',
    130,
    42
  );
  state.pendingEvents.push({
    type: 'garden_choice',
    choiceId: seed.choiceId,
    choiceValue: value,
    label: value === 'preserve' ? 'MEMORY PRESERVED' : 'MEMORY RELEASED',
  });
  return true;
}

export function jumpToSection(state: SimState, sectionId: SectionId): void {
  const sec = state.sections.find((s) => s.id === sectionId) ?? state.sections[0];
  state.activeCheckpointId = sec.id;
  state.currentSection = sec.id;
  state.spawnX = sec.spawnX;
  state.spawnY = sec.spawnY;

  const p = state.player;
  p.x = sec.spawnX;
  p.y = sec.spawnY;
  p.prevX = sec.spawnX;
  p.prevY = sec.spawnY;
  p.vx = 0;
  p.vy = 0;
  p.hp = p.maxHp;
  p.flightFuel = 100;
  p.abilityTimer = 0;
  p.abilityCooldown = 0;
  p.dashAfterimages = [];

  state.isRecording = false;
  state.recordBuffer = [];
  state.echoTraces = [];
  state.projectiles = [];
  state.slashes = [];
  state.seamState = 'A';
  state.resetFadeTicks = 14;

  if (sectionId === 'E') {
    resetBossArena(state);
  } else if (sectionId === 'F' || sectionId === 'G') {
    state.boss.state = 'defeated';
    state.boss.hp = 0;
    state.boss.shade.active = false;
    state.boss.rewardGranted = true;
    if (sectionId === 'G') {
      state.terminal.activated = true;
    }
  }

  for (const cp of state.checkpoints) {
    if (cp.x <= sec.spawnX) cp.reached = true;
  }

  state.cameraX = Math.max(0, Math.min(state.worldWidth - VIEWPORT_W, sec.spawnX - 280));
  state.prevCameraX = state.cameraX;
  state.sectionBannerTitle = `${sec.code} · ${sec.title}`;
  state.sectionBannerSubtitle = sec.subtitle;
  state.sectionBannerTimer = 150;
}

function resetBossArena(state: SimState): void {
  const b = state.boss;
  b.hp = b.maxHp;
  b.phase = 1;
  b.state = 'dormant';
  b.stateTimer = 0;
  b.attackPatternIndex = 0;
  b.overloadProgress = 0;
  b.shielded =
    b.archetype === 'corruptor' ||
    b.archetype === 'prime_engine' ||
    b.archetype === 'index_warden' ||
    b.archetype === 'prime_echo';
  b.exposedTicks = 0;
  b.hackedTicks = 0;
  b.recordedFrames = [];
  b.shade.active = false;
  b.shade.frames = [];
  b.shade.tickIndex = 0;
  b.x = b.homeX;
  b.y = b.homeY;
  b.prevX = b.homeX;
  b.prevY = b.homeY;
  b.rewardGranted = false;
  b.rotationWarningTicks = 0;
  b.arenaFlipped = false;
  b.phaseLabel = b.archetype === 'prime_echo' ? 'PHASE I · VERIFICATION' : 'PHASE I';
  for (const d of state.doors) {
    if (d.arenaGate) {
      d.openAmount = 1;
      d.prevOpenAmount = 1;
    }
  }
}

export function resetToCheckpoint(state: SimState, dissolveTraces = true): void {
  const p = state.player;
  p.x = state.spawnX;
  p.y = state.spawnY;
  p.prevX = state.spawnX;
  p.prevY = state.spawnY;
  p.vx = 0;
  p.vy = 0;
  p.hp = p.maxHp;
  p.shieldCharges = p.maxShieldCharges;
  p.flightFuel = 100;
  p.abilityTimer = 0;
  p.abilityCooldown = 0;
  p.attackCooldown = 0;
  p.secondaryCooldown = 0;
  // Important Ultra fairness invariant: if Ultra was active, cancel active duration and enter cooldown;
  // never clear an active Ultra cooldown on death!
  if (p.ultraState === 'active') {
    p.ultraState = 'cooldown';
    p.ultraActiveTicks = 0;
    p.ultraCooldownTicks = HEROES[p.heroId].weapon.ultraCooldownTicks;
  }
  p.invulnTicks = 28;
  p.hitFlashTicks = 0;
  p.dashAfterimages = [];

  state.isRecording = false;
  state.recordBuffer = [];
  if (dissolveTraces) {
    state.echoTraces = [];
  }
  state.projectiles = [];
  state.slashes = [];
  state.veilActive = false;
  state.trueSightActive = false;
  state.hackPulseTimer = 0;
  state.resetFadeTicks = 16;

  // BUG-01 fix: Clean up stale door hack overrides & seam cooldowns
  for (const d of state.doors) {
    d.hackOverrideTicks = 0;
  }
  for (const s of state.seams) {
    s.cooldownTicks = 0;
  }
  for (const plat of state.platforms) {
    if (plat.kind === 'crumble') {
      plat.crumbleBroken = false;
      plat.crumbleTimer = 0;
      plat.crumbleRespawnTimer = 0;
    }
  }
  for (const s of state.sentries) {
    if (s.state !== 'defeated') {
      s.x = s.baseX;
      s.y = s.baseY;
      s.prevX = s.baseX;
      s.prevY = s.baseY;
      s.state = 'patrol';
      s.alertMeter = 0;
      s.hackedTicks = 0;
      s.staggerTicks = 0;
      s.windupTicks = 0;
      s.targetEchoId = null;
    }
  }

  if (state.activeCheckpointId === 'E' && state.boss.state !== 'defeated') {
    resetBossArena(state);
  }
  if (state.activeCheckpointId === 'C') {
    state.seamState = 'A';
  }

  state.pendingEvents.push({ type: 'player_reset' });
}

function dissolveAllTraces(state: SimState): void {
  let hadActive = false;
  for (const t of state.echoTraces) {
    if (t.active && !t.dissolving) {
      t.dissolving = true;
      t.dissolveProgress = 0;
      hadActive = true;
      spawnParticles(state, t.x + t.width * 0.5, t.y + t.height * 0.5, 16, '#8B5CF6', 'square', 135, 26);
    }
  }
  if (state.isRecording) {
    state.isRecording = false;
    state.recordBuffer = [];
    hadActive = true;
  }
  if (hadActive) {
    state.pendingEvents.push({ type: 'trace_dissolve' });
  }
}

function releaseRecordedEcho(state: SimState): void {
  if (!state.isRecording) return;
  state.isRecording = false;
  if (state.recordBuffer.length < 4) {
    state.recordBuffer = [];
    return;
  }

  const live = state.echoTraces.filter((t) => t.active && !t.dissolving);
  if (live.length >= state.maxSimultaneousTraces) {
    live[0].dissolving = true;
    live[0].dissolveProgress = 0;
  }

  const first = state.recordBuffer[0];
  const trace: EchoTrace = {
    id: state.nextTraceId++,
    heroId: first.heroId,
    frames: state.recordBuffer.slice(),
    tickIndex: 0,
    justSpawned: true, // BUG-01 fix: display frame 0 cleanly on release tick
    active: true,
    dissolving: false,
    dissolveProgress: 0,
    x: first.x,
    y: first.y,
    prevX: first.x,
    prevY: first.y,
    facing: first.facing,
    anim: first.anim,
    abilityActive: first.abilityActive,
    attacking: first.attacking,
    width: first.width,
    height: first.height,
    plane: first.plane ?? state.player.plane,
    shieldedByNiche: false,
    silenceExposureTicks: 0,
  };
  state.echoTraces.push(trace);
  state.recordBuffer = [];
  state.shakeIntensity = Math.max(state.shakeIntensity, 2.5);
  gainUltraCharge(state, state.player.echoAnchorLevel > 0 ? 10 : 5);
  spawnParticles(state, first.x + first.width * 0.5, first.y + first.height * 0.5, 18, '#38BDF8', 'square', 130, 30);
  state.pendingEvents.push({ type: 'record_release', heroId: first.heroId });
}

function damagePlayer(state: SimState, amount: number, sourceX: number): void {
  const p = state.player;
  if (p.invulnTicks > 0) return;

  // Grim's Last Bastion Ultra or active Shield absorbs frontal damage!
  if (p.heroId === 'grim' && p.ultraState === 'active') {
    p.counterCharged = true;
    spawnParticles(state, p.x + p.w * 0.5, p.y + p.h * 0.5, 14, '#E11D48', 'ring', 120, 20);
    state.pendingEvents.push({ type: 'shield_reflect' });
    return;
  }

  if (p.heroId === 'grim' && p.abilityTimer > 0) {
    p.counterCharged = true;
    p.invulnTicks = 16;
    p.vx = Math.sign(p.x - sourceX || -p.facing) * 140;
    gainUltraCharge(state, 10);
    pushDamageNumber(state, p.x + p.w * 0.5, p.y - 6, 'BLOCKED', '#CBD5E1');
    spawnParticles(state, p.x + p.w * 0.5, p.y + p.h * 0.5, 14, '#E11D48', 'spark', 150, 18);
    state.pendingEvents.push({ type: 'shield_reflect' });
    return;
  }

  // Phase Capacitor shield charge absorbs one hit
  if (p.shieldCharges > 0 && amount <= 25) {
    p.shieldCharges--;
    p.invulnTicks = 32;
    p.hitFlashTicks = 10;
    state.shakeIntensity = Math.max(state.shakeIntensity, 4);
    pushDamageNumber(state, p.x + p.w * 0.5, p.y - 6, 'SHIELD', '#67E8F9');
    spawnParticles(state, p.x + p.w * 0.5, p.y + p.h * 0.5, 12, '#67E8F9', 'ring', 110, 20);
    state.pendingEvents.push({ type: 'player_hit' });
    return;
  }

  const effectiveAmount = state.combatAssist
    ? Math.max(4, Math.round(amount * 0.65))
    : amount;

  p.hp = Math.max(0, p.hp - effectiveAmount);
  p.invulnTicks = state.combatAssist ? 48 : 38;
  p.hitFlashTicks = 14;
  p.vx = Math.sign(p.x + p.w * 0.5 - sourceX || -p.facing) * 260;
  p.vy = -210;
  state.hitstopTicks = 3;
  state.shakeIntensity = Math.max(state.shakeIntensity, 6);
  pushDamageNumber(state, p.x + p.w * 0.5, p.y - 6, `-${effectiveAmount}`, '#FB7185');
  spawnParticles(state, p.x + p.w * 0.5, p.y + p.h * 0.5, 16, '#E11D48', 'spark', 160, 24);
  state.pendingEvents.push({ type: 'player_hit' });

  if (p.hp <= 0) {
    resetToCheckpoint(state, true);
  }
}

function damageEnemy(
  state: SimState,
  enemy: MemorySentry,
  rawDamage: number,
  knockDir: number,
  exposes?: boolean,
  stuns?: boolean
): void {
  if (enemy.state === 'defeated') return;
  const exposedMult = enemy.exposedTicks > 0 || state.trueSightActive ? 1.45 : 1.0;
  const finalDmg = Math.max(1, Math.round(rawDamage * exposedMult));

  enemy.hp = Math.max(0, enemy.hp - finalDmg);
  enemy.hitFlash = 10;
  enemy.staggerTicks = Math.max(enemy.staggerTicks, 18 + state.player.disruptionLevel * 12);
  enemy.windupTicks = 0;
  if (enemy.kind !== 'turret') {
    enemy.x = Math.max(enemy.patrolMinX - 40, Math.min(enemy.patrolMaxX + 40, enemy.x + knockDir * 14));
  }
  if (exposes) enemy.exposedTicks = 240;
  if (stuns) {
    enemy.state = 'hacked';
    enemy.hackedTicks = Math.max(enemy.hackedTicks, 180);
  } else if (enemy.state !== 'hacked') {
    enemy.state = 'staggered';
  }

  gainUltraCharge(state, 6);
  pushDamageNumber(state, enemy.x, enemy.y - 22, `${finalDmg}`, enemy.exposedTicks > 0 ? '#67E8F9' : '#F8F6F0');
  spawnParticles(state, enemy.x, enemy.y, 8, '#38BDF8', 'spark', 120, 18);
  state.pendingEvents.push({ type: 'enemy_hit' });

  if (enemy.hp <= 0) {
    enemy.state = 'defeated';
    state.hitstopTicks = 3;
    state.shakeIntensity = Math.max(state.shakeIntensity, 4);
    gainUltraCharge(state, 18);
    spawnParticles(state, enemy.x, enemy.y, 24, '#FB7185', 'shard', 190, 32);
    state.pendingEvents.push({ type: 'enemy_defeat' });
  }
}

function damageBoss(
  state: SimState,
  rawDamage: number,
  exposes?: boolean,
  stuns?: boolean,
  ignoreShield = false
): void {
  const b = state.boss;
  if (b.state === 'dormant' || b.state === 'entrance' || b.state === 'defeated') return;

  if (exposes) b.exposedTicks = 240;
  if (stuns) {
    b.hackedTicks = Math.max(b.hackedTicks, 120);
    if (b.archetype === 'prime_engine' || b.archetype === 'prime_echo') b.shielded = false;
  }

  // Fivefold Sync bonus in Chapter X!
  const fivefoldSynced =
    state.fivefoldSeals.length > 0 && state.fivefoldSeals.every((s) => s.activated);
  const fivefoldMult = fivefoldSynced ? 1.25 : 1.0;

  // Shielded boss takes reduced chip damage until Pylons synced or shield stripped!
  const shieldMult = b.shielded && !ignoreShield && b.state !== 'staggered' ? 0.35 : 1.0;
  const exposeMult = b.exposedTicks > 0 || state.trueSightActive ? 1.5 : 1.0;
  const finalDmg = Math.max(2, Math.round(rawDamage * shieldMult * exposeMult * fivefoldMult));

  b.hp = Math.max(0, b.hp - finalDmg);
  b.hitFlash = 10;
  gainUltraCharge(state, 5);
  pushDamageNumber(
    state,
    b.x,
    b.y - 46,
    b.shielded && !ignoreShield ? `${finalDmg} (SHIELD)` : `${finalDmg}`,
    b.shielded && !ignoreShield ? '#94A3B8' : '#F8F6F0'
  );
  spawnParticles(state, b.x, b.y, 10, '#FB7185', 'spark', 140, 18);
  state.pendingEvents.push({ type: 'enemy_hit' });

  // Phase transition check
  const hpRatio = b.hp / b.maxHp;
  if (b.hp > 0) {
    if (b.maxPhases === 2 && b.phase === 1 && hpRatio <= 0.5) {
      b.phase = 2;
      b.phaseLabel = 'PHASE II';
      b.state = 'staggered';
      b.stateTimer = 65;
      b.shielded =
        b.archetype === 'corruptor' ||
        b.archetype === 'index_warden' ||
        b.archetype === 'choir_engine';
      state.hitstopTicks = 5;
      state.shakeIntensity = 8;
      spawnParticles(state, b.x, b.y, 32, '#E11D48', 'ring', 200, 32);
      state.pendingEvents.push({ type: 'boss_phase', label: `${b.name} PHASE II` });
    } else if (b.maxPhases === 3) {
      if (b.phase === 1 && hpRatio <= 0.66) {
        b.phase = 2;
        b.phaseLabel =
          b.archetype === 'prime_echo' ? 'PHASE II · RESTORATION OVERLOAD' : 'PHASE II';
        b.state = 'staggered';
        b.stateTimer = 60;
        b.shielded = true;
        state.hitstopTicks = 5;
        state.shakeIntensity = 8;
        state.pendingEvents.push({ type: 'boss_phase', label: b.phaseLabel });
      } else if (b.phase === 2 && hpRatio <= 0.33) {
        b.phase = 3;
        b.phaseLabel =
          b.archetype === 'prime_echo' ? 'PHASE III · THE WITNESS' : 'FINAL PHASE';
        b.state = 'staggered';
        b.stateTimer = 65;
        b.shielded = true;
        state.hitstopTicks = 6;
        state.shakeIntensity = 9;
        state.pendingEvents.push({ type: 'boss_phase', label: b.phaseLabel });
      }
    }
  }

  // Boss Defeat (Idempotent reward grant!)
  if (b.hp <= 0 && !b.rewardGranted) {
    b.state = 'defeated';
    b.shade.active = false;
    b.clones = [];
    b.rewardGranted = true;
    state.hitstopTicks = 6;
    state.shakeIntensity = 11;
    spawnParticles(state, b.x, b.y, 56, '#F8F6F0', 'shard', 260, 54);
    state.pendingEvents.push({ type: 'boss_defeat', chapter: state.chapter, label: b.name });
    if (state.challengeMode && !state.challengeCleared) {
      state.challengeCleared = true;
      state.pendingEvents.push({ type: 'challenge_clear', chapter: state.chapter });
    }
  }
}

function triggerPrimaryAttack(state: SimState): void {
  const p = state.player;
  const hero = HEROES[p.heroId];
  const dmg = hero.weapon.baseDamage + (p.weaponLevel - 1) * 5;
  const cx = p.x + p.w * 0.5;
  const cy = p.y + p.h * 0.48;

  p.comboStep = (p.comboStep + 1) % 3;
  p.comboResetTicks = 36;

  if (p.heroId === 'blitz') {
    const dashBonus = p.abilityTimer > 0 ? 1.35 : 1.0;
    p.attackCooldown = 14;
    state.slashes.push({
      id: state.nextProjectileId++,
      x: p.facing === 1 ? p.x + p.w - 4 : p.x - 64,
      y: p.y - 2,
      w: 68,
      h: 48,
      facing: p.facing,
      damage: Math.round(dmg * dashBonus),
      color: '#38BDF8',
      life: 10,
      maxLife: 10,
      hitIds: [],
    });
  } else if (p.heroId === 'nova') {
    const airBonus = !p.grounded ? 1.25 : 1.0;
    p.attackCooldown = 16;
    state.projectiles.push({
      id: state.nextProjectileId++,
      fromPlayer: true,
      heroId: 'nova',
      x: cx + p.facing * 14,
      y: cy,
      prevX: cx + p.facing * 14,
      prevY: cy,
      vx: p.facing * 620,
      vy: 0,
      radius: 7,
      damage: Math.round(dmg * airBonus),
      color: '#A78BFA',
      life: 52,
      maxLife: 52,
      homing: true,
      hitIds: [],
    });
  } else if (p.heroId === 'grim') {
    const counterBonus = p.counterCharged ? 1.5 : 1.0;
    p.counterCharged = false;
    p.attackCooldown = 24;
    state.slashes.push({
      id: state.nextProjectileId++,
      x: p.facing === 1 ? p.x + p.w - 6 : p.x - 60,
      y: p.y - 4,
      w: 66,
      h: 54,
      facing: p.facing,
      damage: Math.round(dmg * counterBonus),
      color: '#E11D48',
      life: 12,
      maxLife: 12,
      heavy: true,
      hitIds: [],
    });
  } else if (p.heroId === 'echo') {
    p.attackCooldown = 18;
    state.projectiles.push({
      id: state.nextProjectileId++,
      fromPlayer: true,
      heroId: 'echo',
      x: cx + p.facing * 14,
      y: cy,
      prevX: cx + p.facing * 14,
      prevY: cy,
      vx: p.facing * 590,
      vy: 0,
      radius: 8,
      damage: dmg,
      color: '#67E8F9',
      life: 48,
      maxLife: 48,
      piercing: true,
      exposesTarget: true,
      hitIds: [],
    });
  } else {
    // VOLT Quantum Disruptor lock-on bolt
    p.attackCooldown = 16;
    state.projectiles.push({
      id: state.nextProjectileId++,
      fromPlayer: true,
      heroId: 'volt',
      x: cx + p.facing * 14,
      y: cy,
      prevX: cx + p.facing * 14,
      prevY: cy,
      vx: p.facing * 610,
      vy: 0,
      radius: 7,
      damage: dmg,
      color: '#22D3EE',
      life: 50,
      maxLife: 50,
      homing: true,
      hitIds: [],
    });
  }

  state.pendingEvents.push({ type: 'attack', heroId: p.heroId });
}

function triggerSecondaryAttack(state: SimState): void {
  const p = state.player;
  const hero = HEROES[p.heroId];
  const dmg = hero.weapon.secondaryDamage + (p.weaponLevel - 1) * 5 + p.disruptionLevel * 3;
  const cx = p.x + p.w * 0.5;
  const cy = p.y + p.h * 0.48;

  p.secondaryCooldown = 48;

  if (p.heroId === 'blitz') {
    // Crescent energy slash wave
    state.projectiles.push({
      id: state.nextProjectileId++,
      fromPlayer: true,
      heroId: 'blitz',
      x: cx + p.facing * 16,
      y: cy,
      prevX: cx + p.facing * 16,
      prevY: cy,
      vx: p.facing * 520,
      vy: 0,
      radius: 13,
      damage: dmg,
      color: '#67E8F9',
      life: 36,
      maxLife: 36,
      piercing: true,
      hitIds: [],
    });
  } else if (p.heroId === 'nova') {
    // 3-bolt Tri-Star aerial fan
    for (const angle of [-0.26, 0, 0.26]) {
      const baseAngle = p.facing === 1 ? 0 : Math.PI;
      const a = baseAngle + angle;
      state.projectiles.push({
        id: state.nextProjectileId++,
        fromPlayer: true,
        heroId: 'nova',
        x: cx,
        y: cy,
        prevX: cx,
        prevY: cy,
        vx: Math.cos(a) * 560,
        vy: Math.sin(a) * 560,
        radius: 6,
        damage: dmg,
        color: '#C4B5FD',
        life: 44,
        maxLife: 44,
        hitIds: [],
      });
    }
  } else if (p.heroId === 'grim') {
    // Seismic Counter Ground Wave
    const bonus = p.counterCharged ? 1.45 : 1.0;
    p.counterCharged = false;
    state.projectiles.push({
      id: state.nextProjectileId++,
      fromPlayer: true,
      heroId: 'grim',
      x: cx + p.facing * 18,
      y: p.y + p.h - 14,
      prevX: cx + p.facing * 18,
      prevY: p.y + p.h - 14,
      vx: p.facing * 410,
      vy: 0,
      radius: 16,
      damage: Math.round(dmg * bonus),
      color: '#FB7185',
      life: 42,
      maxLife: 42,
      piercing: true,
      stunsTarget: true,
      hitIds: [],
    });
  } else if (p.heroId === 'echo') {
    // Veil Resonance Ring around Echo
    state.slashes.push({
      id: state.nextProjectileId++,
      x: cx - 84,
      y: cy - 84,
      w: 168,
      h: 168,
      facing: p.facing,
      damage: dmg,
      color: '#67E8F9',
      life: 14,
      maxLife: 14,
      exposesTarget: true,
      hitIds: [],
    });
    spawnParticles(state, cx, cy, 18, '#67E8F9', 'ring', 140, 22);
  } else {
    // VOLT EMP Logic Discharge
    state.projectiles.push({
      id: state.nextProjectileId++,
      fromPlayer: true,
      heroId: 'volt',
      x: cx + p.facing * 16,
      y: cy,
      prevX: cx + p.facing * 16,
      prevY: cy,
      vx: p.facing * 470,
      vy: 0,
      radius: 14,
      damage: dmg,
      color: '#22D3EE',
      life: 44,
      maxLife: 44,
      stunsTarget: true,
      hitIds: [],
    });
  }

  state.pendingEvents.push({ type: 'secondary_attack', heroId: p.heroId });
}

function tryActivateUltra(state: SimState): void {
  const p = state.player;
  const hero = HEROES[p.heroId];

  // Strict Ultra validation: must be READY, not already active, not on cooldown, and not in boss dormant entrance
  if (p.ultraState !== 'ready' || p.ultraCharge < 100 || p.ultraCooldownTicks > 0) {
    state.ultraNoticeText =
      p.ultraState === 'cooldown'
        ? `ULTRA COOLING DOWN (${Math.ceil(p.ultraCooldownTicks / 60)}s)`
        : `ULTRA CHARGING (${Math.floor(p.ultraCharge)}%)`;
    state.ultraNoticeTimer = 75;
    state.pendingEvents.push({ type: 'ultra_unavailable', heroId: p.heroId });
    return;
  }

  p.ultraCharge = 0;
  p.ultraState = 'active';
  p.ultraActiveTicks = hero.weapon.ultraDurationTicks;
  p.ultraMaxCooldownTicks = hero.weapon.ultraCooldownTicks;
  p.invulnTicks = Math.max(p.invulnTicks, 36);
  state.hitstopTicks = 4;
  state.shakeIntensity = Math.max(state.shakeIntensity, 6.5);
  state.ultraNoticeText = `${hero.weapon.ultraName.toUpperCase()} ACTIVATED`;
  state.ultraNoticeTimer = 110;
  spawnParticles(state, p.x + p.w * 0.5, p.y + p.h * 0.5, 32, hero.primaryColor, 'ring', 210, 34);

  // Immediate Ultra effects
  if (p.heroId === 'grim') {
    p.hp = Math.min(p.maxHp, p.hp + 20);
    p.counterCharged = true;
    state.slashes.push({
      id: state.nextProjectileId++,
      x: p.x - 110,
      y: p.y - 60,
      w: 248,
      h: 150,
      facing: p.facing,
      damage: 42,
      color: '#E11D48',
      life: 16,
      maxLife: 16,
      heavy: true,
      hitIds: [],
    });
  } else if (p.heroId === 'volt') {
    // System Override: stun all active enemies & strip boss firewall shield
    for (const s of state.sentries) {
      if (s.state !== 'defeated' && Math.abs(s.x - p.x) < 620) {
        damageEnemy(state, s, 32, Math.sign(s.x - p.x || 1), true, true);
      }
    }
    if (state.boss.state !== 'dormant' && state.boss.state !== 'defeated') {
      state.boss.shielded = false;
      state.boss.hackedTicks = 210;
      damageBoss(state, 34, true, true, true);
    }
  } else if (p.heroId === 'echo') {
    // True Sight: expose all active threats & reveal Mirror Phantom core
    for (const s of state.sentries) {
      if (s.state !== 'defeated') s.exposedTicks = 300;
    }
    if (state.boss.state !== 'dormant' && state.boss.state !== 'defeated') {
      state.boss.exposedTicks = 300;
      damageBoss(state, 24, true, false, false);
    }
  }

  state.pendingEvents.push({ type: 'ultra_activate', heroId: p.heroId, label: hero.weapon.ultraName });
}

function stepUltraEffects(state: SimState): void {
  const p = state.player;
  if (p.ultraState === 'active') {
    p.ultraActiveTicks--;
    const cx = p.x + p.w * 0.5;
    const cy = p.y + p.h * 0.5;

    if (p.heroId === 'blitz' && p.ultraActiveTicks % 14 === 0) {
      // Temporal Overdrive: rapid high-speed afterimage blade strikes!
      p.dashAfterimages.push({ x: p.x - p.facing * 24, y: p.y, facing: p.facing, alpha: 0.85, color: '#67E8F9' });
      state.slashes.push({
        id: state.nextProjectileId++,
        x: cx - 105,
        y: cy - 60,
        w: 210,
        h: 120,
        facing: p.facing,
        damage: 14,
        color: '#67E8F9',
        life: 8,
        maxLife: 8,
        hitIds: [],
      });
    } else if (p.heroId === 'nova' && p.ultraActiveTicks % 10 === 0) {
      // Starfall: controlled aerial energy barrage raining from above
      const offsetX = (((p.ultraActiveTicks * 37) % 360) - 180) + p.facing * 120;
      state.projectiles.push({
        id: state.nextProjectileId++,
        fromPlayer: true,
        heroId: 'nova',
        x: cx + offsetX,
        y: 55,
        prevX: cx + offsetX,
        prevY: 55,
        vx: p.facing * 110,
        vy: 560,
        radius: 9,
        damage: 14,
        color: '#C4B5FD',
        life: 62,
        maxLife: 62,
        homing: true,
        hitIds: [],
      });
    } else if (p.heroId === 'volt' && p.ultraActiveTicks % 36 === 0) {
      state.hackPulseTimer = 24;
      state.hackPulseOrigin = { x: cx, y: cy };
      if (state.boss.state !== 'dormant' && state.boss.state !== 'defeated' && Math.abs(state.boss.x - cx) < 620) {
        damageBoss(state, 10, false, true, true);
      }
    }

    if (p.ultraActiveTicks <= 0) {
      // Final shockwave for Grim's Last Bastion
      if (p.heroId === 'grim') {
        state.slashes.push({
          id: state.nextProjectileId++,
          x: cx - 140,
          y: cy - 75,
          w: 280,
          h: 150,
          facing: p.facing,
          damage: 34,
          color: '#FB7185',
          life: 14,
          maxLife: 14,
          heavy: true,
          hitIds: [],
        });
      }
      p.ultraState = 'cooldown';
      p.ultraCooldownTicks = HEROES[p.heroId].weapon.ultraCooldownTicks;
    }
  } else if (p.ultraState === 'cooldown') {
    p.ultraCooldownTicks--;
    if (p.ultraCooldownTicks <= 0) {
      p.ultraCooldownTicks = 0;
      p.ultraState = p.ultraCharge >= 100 ? 'ready' : 'charging';
    }
  } else if (p.ultraState === 'charging') {
    // Gentle passive trickle during combat
    if (state.boss.state !== 'dormant' && state.boss.state !== 'defeated' && state.tick % 45 === 0) {
      gainUltraCharge(state, 1);
    }
  }
}

function collectReward(state: SimState, item: CollectibleItem): void {
  item.collected = true;
  const p = state.player;
  switch (item.category) {
    case 'weapon_upgrade':
      p.weaponLevel++;
      break;
    case 'echo_module':
      p.echoAnchorLevel++;
      gainUltraCharge(state, 20);
      break;
    case 'phase_capacitor':
      p.maxShieldCharges++;
      p.shieldCharges = p.maxShieldCharges;
      p.flightFuel = 100;
      break;
    case 'disruption_module':
      p.disruptionLevel++;
      break;
    case 'boss_key':
      p.verificationCoreReady = true;
      p.maxHp = Math.min(150, p.maxHp + 20);
      p.hp = p.maxHp;
      p.shieldCharges = p.maxShieldCharges;
      break;
    case 'health_cell':
      p.hp = Math.min(p.maxHp, p.hp + 35);
      p.shieldCharges = Math.min(p.maxShieldCharges, p.shieldCharges + 1);
      break;
    case 'ultra_fragment':
      gainUltraCharge(state, 45);
      break;
    default:
      break;
  }

  const record = {
    id: item.id,
    chapter: item.chapter,
    name: item.name,
    description: item.description,
    category: item.category,
  };
  state.inventory.push(record);
  state.pickupToastItem = record;
  state.pickupToastTimer = 210;
  spawnParticles(state, item.x, item.y, 20, '#67E8F9', 'spark', 150, 28);
  state.pendingEvents.push({
    type: 'item_pickup',
    item: record,
    label: item.name,
    archiveEntryId: item.archiveEntryId,
  });
}

export function stepSimulation(state: SimState, input: InputSnapshot): void {
  state.pendingEvents = [];

  if (state.hitstopTicks > 0) {
    state.hitstopTicks--;
    state.shakeIntensity *= 0.92;
    return;
  }

  state.tick++;

  // Snapshot previous positions for smooth render interpolation
  state.prevCameraX = state.cameraX;
  state.prevCameraY = state.cameraY;
  const p = state.player;
  p.prevX = p.x;
  p.prevY = p.y;

  for (const t of state.echoTraces) {
    t.prevX = t.x;
    t.prevY = t.y;
  }
  for (const s of state.sentries) {
    s.prevX = s.x;
    s.prevY = s.y;
  }
  for (const d of state.doors) {
    d.prevOpenAmount = d.openAmount;
  }
  for (const pr of state.projectiles) {
    pr.prevX = pr.x;
    pr.prevY = pr.y;
  }
  state.boss.prevX = state.boss.x;
  state.boss.prevY = state.boss.y;
  state.boss.shade.prevX = state.boss.shade.x;
  state.boss.shade.prevY = state.boss.shade.y;

  // Update deterministic moving platforms
  for (const plat of state.platforms) {
    if (plat.kind === 'moving' && plat.baseX !== undefined && plat.baseY !== undefined) {
      plat.prevX = plat.x;
      plat.prevY = plat.y;
      const spd = plat.moveSpeed ?? 0.03;
      plat.x = plat.baseX + Math.sin(state.tick * spd) * (plat.moveAmpX ?? 0);
      plat.y = plat.baseY + Math.sin(state.tick * spd) * (plat.moveAmpY ?? 0);
    }
  }

  // Decay screen timers
  if (state.shakeIntensity > 0.05) state.shakeIntensity *= 0.86;
  else state.shakeIntensity = 0;

  if (state.seamFlashTicks > 0) state.seamFlashTicks--;
  if (state.planeFlashTicks > 0) state.planeFlashTicks--;
  if (state.resetFadeTicks > 0) state.resetFadeTicks--;
  if (state.sectionBannerTimer > 0) state.sectionBannerTimer--;
  if (state.hackPulseTimer > 0) state.hackPulseTimer--;
  if (state.pickupToastTimer > 0) state.pickupToastTimer--;
  if (state.ultraNoticeTimer > 0) state.ultraNoticeTimer--;

  // Hero switch (preserves Ultra cooldown cleanly!)
  if (input.switchHeroTo && input.switchHeroTo !== p.heroId) {
    p.heroId = input.switchHeroTo;
    p.abilityTimer = 0;
    p.abilityCooldown = 0;
    const spec = HEROES[p.heroId];
    spawnParticles(state, p.x + p.w * 0.5, p.y + p.h * 0.5, 14, spec.primaryColor, 'square', 110, 22);
  }

  // Fast reset
  if (input.resetJustPressed) {
    resetToCheckpoint(state, true);
    return;
  }

  // Dissolve traces manually
  if (input.dissolveJustPressed) {
    dissolveAllTraces(state);
  }

  // Echo Trace Record / Release toggle
  if (input.recordJustPressed) {
    if (!state.isRecording) {
      state.isRecording = true;
      state.recordBuffer = [];
      spawnParticles(state, p.x + p.w * 0.5, p.y + p.h * 0.5, 12, '#67E8F9', 'ring', 60, 22);
      state.pendingEvents.push({ type: 'record_start' });
    } else {
      releaseRecordedEcho(state);
    }
  }

  // Hero ability & combat cooldowns
  const hero = HEROES[p.heroId];
  if (p.abilityCooldown > 0) p.abilityCooldown--;
  if (p.attackCooldown > 0) p.attackCooldown--;
  if (p.secondaryCooldown > 0) p.secondaryCooldown--;
  if (p.comboResetTicks > 0) {
    p.comboResetTicks--;
    if (p.comboResetTicks === 0) p.comboStep = 0;
  }
  if (p.invulnTicks > 0) p.invulnTicks--;
  if (p.hitFlashTicks > 0) p.hitFlashTicks--;

  const moveDir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  if (moveDir !== 0 && !(p.heroId === 'blitz' && p.abilityTimer > 0)) {
    p.facing = moveDir as 1 | -1;
  }

  // Ultra Ability activation (edge-triggered only — never fires repeatedly on hold)
  if (input.ultraJustPressed) {
    tryActivateUltra(state);
  }
  stepUltraEffects(state);

  // Weapon Primary & Secondary attacks
  let attackedThisTick = false;
  if (input.attackJustPressed && p.attackCooldown === 0) {
    triggerPrimaryAttack(state);
    attackedThisTick = true;
  } else if (input.secondaryJustPressed && p.secondaryCooldown === 0) {
    triggerSecondaryAttack(state);
    attackedThisTick = true;
  }

  // Trigger Hero Basic Ability
  if (input.abilityJustPressed && p.abilityCooldown === 0) {
    if (p.heroId === 'blitz') {
      p.abilityTimer = hero.abilityDurationTicks;
      p.abilityCooldown = Math.max(24, hero.abilityCooldownTicks - (p.maxShieldCharges > 2 ? 6 : 0));
      p.vx = p.facing * 700;
      p.vy = 0;
      p.invulnTicks = Math.max(p.invulnTicks, hero.abilityDurationTicks + 3);
      p.squashX = 1.28;
      p.squashY = 0.78;
      state.shakeIntensity = Math.max(state.shakeIntensity, 2.2);
      spawnParticles(state, p.x + p.w * 0.5, p.y + p.h * 0.5, 12, '#38BDF8', 'spark', 150, 18);
      state.pendingEvents.push({ type: 'dash', heroId: 'blitz' });
    } else if (p.heroId === 'nova' && p.flightFuel > 12) {
      p.abilityTimer = hero.abilityDurationTicks;
      p.abilityCooldown = hero.abilityCooldownTicks;
      state.pendingEvents.push({ type: 'ability', heroId: 'nova' });
    } else if (p.heroId === 'grim') {
      p.abilityTimer = hero.abilityDurationTicks;
      p.abilityCooldown = hero.abilityCooldownTicks;
      spawnParticles(state, p.x + p.w * 0.5, p.y + p.h * 0.5, 10, '#E11D48', 'ring', 50, 20);
      state.pendingEvents.push({ type: 'ability', heroId: 'grim' });
    } else if (p.heroId === 'echo') {
      p.abilityTimer = hero.abilityDurationTicks + p.echoAnchorLevel * 45;
      p.abilityCooldown = hero.abilityCooldownTicks;
      spawnParticles(state, p.x + p.w * 0.5, p.y + p.h * 0.5, 18, '#67E8F9', 'ring', 85, 28);
      state.pendingEvents.push({ type: 'ability', heroId: 'echo' });
    } else if (p.heroId === 'volt') {
      p.abilityTimer = hero.abilityDurationTicks;
      p.abilityCooldown = hero.abilityCooldownTicks;
      state.hackPulseTimer = 28;
      state.hackPulseOrigin = { x: p.x + p.w * 0.5, y: p.y + p.h * 0.5 };
      spawnParticles(state, p.x + p.w * 0.5, p.y + p.h * 0.5, 16, '#22D3EE', 'square', 170, 24);
      const hackDuration = 210 + p.disruptionLevel * 60;
      for (const s of state.sentries) {
        if (s.state !== 'defeated' && Math.hypot(s.x - p.x, s.y - p.y) < 300) {
          s.state = 'hacked';
          s.hackedTicks = hackDuration;
          s.alertMeter = 0;
          s.windupTicks = 0;
        }
      }
      for (const d of state.doors) {
        if (!d.lockedByBoss && !d.lockedByTerminal && !d.arenaGate) {
          if (Math.hypot(d.x - p.x, d.y + d.h * 0.5 - p.y) < 220) {
            d.hackOverrideTicks = 140;
          }
        }
      }
      if (state.boss.state !== 'dormant' && state.boss.state !== 'defeated') {
        if (Math.hypot(state.boss.x - p.x, state.boss.y - p.y) < 360) {
          state.boss.hackedTicks = Math.max(state.boss.hackedTicks, 120);
          if (state.boss.archetype === 'prime_engine') state.boss.shielded = false;
        }
      }
      state.pendingEvents.push({ type: 'ability', heroId: 'volt' });
    }
  }

  // Sustain / decay ability timer + BUG-03 fix: deterministic Nova Flight Fuel
  if (p.abilityTimer > 0) {
    if (p.heroId === 'nova') {
      const drain = p.maxShieldCharges > 2 ? 1.35 : 1.8;
      p.flightFuel = Math.max(0, p.flightFuel - drain);
      if (!input.abilityHeld || p.flightFuel <= 0) {
        p.abilityTimer = 0;
      } else {
        p.abilityTimer--;
      }
    } else if (p.heroId === 'grim' && !input.abilityHeld) {
      p.abilityTimer = 0;
    } else {
      p.abilityTimer--;
    }
  }
  if (p.grounded && p.flightFuel < 100) {
    p.flightFuel = Math.min(100, p.flightFuel + 3.5);
  }

  // Veil Sight & True Sight visibility flags
  state.trueSightActive = p.heroId === 'echo' && p.ultraState === 'active';
  state.veilActive =
    state.trueSightActive ||
    (p.heroId === 'echo' && p.abilityTimer > 0) ||
    state.echoTraces.some((t) => t.active && !t.dissolving && t.heroId === 'echo' && t.abilityActive);

  // Horizontal movement
  const isBlitzDashing = p.heroId === 'blitz' && p.abilityTimer > 0;
  const isGrimShielding = p.heroId === 'grim' && p.abilityTimer > 0;
  const isNovaFlying = p.heroId === 'nova' && p.abilityTimer > 0;

  if (isBlitzDashing) {
    p.vx = p.facing * 700;
    p.vy = 0;
    if (state.tick % 2 === 0) {
      p.dashAfterimages.push({ x: p.x, y: p.y, facing: p.facing, alpha: 0.65, color: '#38BDF8' });
    }
  } else {
    const speedFactor = isGrimShielding ? 0.55 : 1.0;
    const targetVx = moveDir * hero.runSpeed * speedFactor;
    const accel = p.grounded ? 0.34 : 0.22;
    p.vx += (targetVx - p.vx) * accel;
    if (Math.abs(p.vx) < 4 && moveDir === 0) p.vx = 0;
  }

  for (let i = p.dashAfterimages.length - 1; i >= 0; i--) {
    p.dashAfterimages[i].alpha -= 0.08;
    if (p.dashAfterimages[i].alpha <= 0) p.dashAfterimages.splice(i, 1);
  }

  // Coyote time & jump buffer
  if (p.grounded) p.coyoteTicks = COYOTE_MAX;
  else if (p.coyoteTicks > 0) p.coyoteTicks--;

  if (input.jumpJustPressed) p.jumpBufferTicks = JUMP_BUFFER_MAX;
  else if (p.jumpBufferTicks > 0) p.jumpBufferTicks--;

  if (p.jumpBufferTicks > 0 && p.coyoteTicks > 0 && !isBlitzDashing) {
    p.vy = hero.jumpVelocity;
    p.grounded = false;
    p.coyoteTicks = 0;
    p.jumpBufferTicks = 0;
    p.squashX = 0.82;
    p.squashY = 1.24;
    spawnParticles(state, p.x + p.w * 0.5, p.y + p.h, 6, '#94A3B8', 'square', 65, 16);
    state.pendingEvents.push({ type: 'jump' });
  }

  if (!input.jumpHeld && p.vy < -220 && !isNovaFlying) {
    p.vy *= 0.84;
  }

  // Tidal Zone Water Physics (Chapter VII — Drowned Choir)
  p.inWater = false;
  let waterCurrentX = 0;
  for (const tz of state.tidalZones) {
    const wave = 0.5 - 0.5 * Math.cos((state.tick / tz.periodTicks) * Math.PI * 2 + tz.phaseOffset);
    tz.currentSurfaceY = tz.maxSurfaceY - (tz.maxSurfaceY - tz.minSurfaceY) * wave;
    if (p.x + p.w * 0.5 >= tz.x && p.x + p.w * 0.5 <= tz.x + tz.w && p.y + p.h > tz.currentSurfaceY + 8) {
      p.inWater = true;
      waterCurrentX = tz.currentForceX;
    }
  }

  if (p.inWater && !isBlitzDashing) {
    p.vx += waterCurrentX * FIXED_DT * 1.4;
    if (input.jumpJustPressed) {
      // Swim upward stroke inside submerged choir chambers
      p.vy = Math.min(p.vy, -365);
      spawnParticles(state, p.x + p.w * 0.5, p.y + p.h * 0.6, 5, '#67E8F9', 'ring', 65, 18);
      state.pendingEvents.push({ type: 'jump' });
    }
  }

  if (!isBlitzDashing) {
    if (isNovaFlying) {
      const targetVy = input.down ? 120 : -295;
      p.vy += (targetVy - p.vy) * 0.16;
      // Enforce aerial ceiling so Nova never leaves viewport
      if (p.y < 72 && p.vy < 0) p.vy = 0;
      if (state.tick % 3 === 0) {
        spawnParticles(state, p.x + p.w * 0.5, p.y + p.h, 1, '#A78BFA', 'square', 45, 18);
      }
    } else if (p.inWater) {
      // Gentle underwater buoyancy
      p.vy = Math.min(260, p.vy + GRAVITY * 0.42 * FIXED_DT);
    } else {
      p.vy = Math.min(MAX_FALL_SPEED, p.vy + GRAVITY * FIXED_DT);
    }
  }

  // Update crumbling platforms
  for (const plat of state.platforms) {
    if (plat.kind !== 'crumble') continue;
    if (plat.crumbleBroken) {
      plat.crumbleRespawnTimer--;
      if (plat.crumbleRespawnTimer <= 0) {
        plat.crumbleBroken = false;
        plat.crumbleTimer = 0;
      }
    } else if (plat.crumbleTimer > 0) {
      plat.crumbleTimer--;
      if (plat.crumbleTimer <= 0) {
        plat.crumbleBroken = true;
        plat.crumbleRespawnTimer = 150;
        spawnParticles(state, plat.x + plat.w * 0.5, plat.y + 8, 12, '#64748B', 'shard', 120, 28);
      }
    }
  }

  // Build active colliders
  const colliders: Array<{ x: number; y: number; w: number; h: number; plat?: Platform }> = [];
  for (const plat of state.platforms) {
    if (isPlatformSolid(plat, state)) {
      colliders.push({ x: plat.x, y: plat.y, w: plat.w, h: plat.h, plat });
    }
  }
  for (const door of state.doors) {
    const closedH = door.h * (1 - door.openAmount);
    if (closedH > 8) {
      colliders.push({ x: door.x, y: door.y, w: door.w, h: closedH });
    }
  }

  // Move X + resolve
  p.x += p.vx * FIXED_DT;
  if (p.x < 78) {
    p.x = 78;
    p.vx = 0;
  }
  if (p.x + p.w > state.worldWidth - 78) {
    p.x = state.worldWidth - 78 - p.w;
    p.vx = 0;
  }
  for (const c of colliders) {
    if (rectsOverlap(p.x, p.y, p.w, p.h, c.x, c.y, c.w, c.h)) {
      if (p.vx > 0) p.x = c.x - p.w;
      else if (p.vx < 0) p.x = c.x + c.w;
      p.vx = 0;
    }
  }

  // Move Y + resolve
  const wasGrounded = p.grounded;
  p.grounded = false;
  p.y += p.vy * FIXED_DT;
  for (const c of colliders) {
    if (rectsOverlap(p.x, p.y, p.w, p.h, c.x, c.y, c.w, c.h)) {
      if (p.vy >= 0) {
        p.y = c.y - p.h;
        if (!wasGrounded && p.vy > 220) {
          p.squashX = 1.2;
          p.squashY = 0.82;
          state.pendingEvents.push({ type: 'land' });
        }
        p.vy = 0;
        p.grounded = true;
        if (c.plat) {
          if (c.plat.kind === 'crumble' && c.plat.crumbleTimer === 0) {
            c.plat.crumbleTimer = 34;
          }
          if (c.plat.kind === 'moving' && c.plat.prevX !== undefined && c.plat.prevY !== undefined) {
            p.x += c.plat.x - c.plat.prevX;
            p.y += c.plat.y - c.plat.prevY;
          }
        }
      } else if (p.vy < 0) {
        p.y = c.y + c.h;
        p.vy = 0;
      }
    }
  }

  if (p.y > state.worldHeight + 80) {
    resetToCheckpoint(state, false);
    return;
  }

  p.squashX += (1 - p.squashX) * 0.22;
  p.squashY += (1 - p.squashY) * 0.22;

  // Player animation state
  if (p.ultraState === 'active') p.anim = 'ultra';
  else if (attackedThisTick || p.attackCooldown > 8) p.anim = 'attack';
  else if (isBlitzDashing) p.anim = 'dash';
  else if (isNovaFlying) p.anim = 'flight';
  else if (isGrimShielding) p.anim = 'shield';
  else if (p.heroId === 'echo' && p.abilityTimer > 0) p.anim = 'veil';
  else if (p.heroId === 'volt' && p.abilityTimer > 0) p.anim = 'hack';
  else if (!p.grounded) p.anim = p.vy < 0 ? 'jump' : 'fall';
  else if (Math.abs(p.vx) > 20) {
    p.anim = 'run';
    if (Math.abs(p.vx) > 95 && state.tick % 18 === 0) {
      state.pendingEvents.push({ type: 'footstep' });
    }
  } else p.anim = 'idle';

  // Record exact kinematic transform frame if Recording Echo Trace
  if (state.isRecording) {
    const frame: TraceFrame = {
      x: p.x,
      y: p.y,
      vx: p.vx,
      vy: p.vy,
      facing: p.facing,
      anim: p.anim,
      abilityActive: p.abilityTimer > 0,
      attacking: attackedThisTick,
      heroId: p.heroId,
      width: p.w,
      height: p.h,
      plane: p.plane,
    };
    state.recordBuffer.push(frame);
    if (state.recordBuffer.length >= state.maxRecordTicks) {
      releaseRecordedEcho(state);
    }
  }

  // Step active deterministic Echo Traces (pure kinematic recorded-transform playback)
  for (let i = state.echoTraces.length - 1; i >= 0; i--) {
    const tr = state.echoTraces[i];
    if (tr.dissolving) {
      tr.dissolveProgress += 0.065;
      if (tr.dissolveProgress >= 1) state.echoTraces.splice(i, 1);
      continue;
    }
    if (tr.justSpawned) {
      // BUG-01 fix: let frame 0 stand cleanly on its release tick before advancing
      tr.justSpawned = false;
      continue;
    }
    tr.tickIndex++;
    if (tr.tickIndex >= tr.frames.length) {
      tr.dissolving = true;
      tr.dissolveProgress = 0;
      continue;
    }
    const frame = tr.frames[tr.tickIndex];
    if (frame) {
      tr.x = frame.x;
      tr.y = frame.y;
      tr.facing = frame.facing;
      tr.anim = frame.anim;
      tr.abilityActive = frame.abilityActive;
      tr.attacking = frame.attacking;
      tr.heroId = frame.heroId;
      tr.width = frame.width;
      tr.height = frame.height;
      tr.plane = frame.plane ?? tr.plane;

      // Combat Echo Resonance: if recorded frame included an attack, emit a ghost strike!
      if (frame.attacking) {
        state.slashes.push({
          id: state.nextProjectileId++,
          x: tr.facing === 1 ? tr.x + tr.width - 4 : tr.x - 54,
          y: tr.y,
          w: 58,
          h: 44,
          facing: tr.facing,
          damage: 12,
          color: '#67E8F9',
          life: 8,
          maxLife: 8,
          fromEcho: true,
          hitIds: [],
        });
      }
    }
    if (state.tick % 6 === 0) {
      spawnParticles(state, tr.x + tr.width * 0.5, tr.y + tr.height * 0.6, 1, '#38BDF8', 'square', 28, 18);
    }
  }

  // Seam Glyphs (with BUG-02 safe barrier ejection!)
  for (const seam of state.seams) {
    if (seam.cooldownTicks > 0) seam.cooldownTicks--;
    seam.pulse = (seam.pulse + 0.05) % (Math.PI * 2);
    const touching = rectsOverlap(p.x, p.y, p.w, p.h, seam.x - 4, seam.y - 16, seam.w + 8, seam.h + 20);
    const wasTouching = rectsOverlap(p.prevX, p.prevY, p.w, p.h, seam.x - 4, seam.y - 16, seam.w + 8, seam.h + 20);
    if (touching && seam.cooldownTicks === 0 && (input.interactJustPressed || !wasTouching)) {
      state.seamState = state.seamState === 'A' ? 'B' : 'A';
      seam.cooldownTicks = 50;
      state.seamFlashTicks = 18;
      state.shakeIntensity = Math.max(state.shakeIntensity, 4.2);
      dissolveAllTraces(state);
      // BUG-02 fix: safely eject player if newly solidified barrier overlaps player
      for (const plat of state.platforms) {
        if (plat.kind === 'barrier' && isPlatformSolid(plat, state)) {
          if (rectsOverlap(p.x, p.y, p.w, p.h, plat.x, plat.y, plat.w, plat.h)) {
            p.x = p.x + p.w * 0.5 < plat.x + plat.w * 0.5 ? plat.x - p.w - 2 : plat.x + plat.w + 2;
          }
        }
      }
      spawnParticles(state, seam.x + seam.w * 0.5, seam.y, 22, '#8B5CF6', 'ring', 160, 28);
      state.pendingEvents.push({ type: 'seam_shift' });
    }
  }

  // Section Reward Pickups
  for (const item of state.collectibles) {
    if (item.collected) continue;
    item.bobPhase += 0.06;
    if (Math.hypot(p.x + p.w * 0.5 - item.x, p.y + p.h * 0.5 - item.y) < 34) {
      collectReward(state, item);
    }
  }

  // Pressure Plates & Act II Actors
  const echoBonusRange = p.echoAnchorLevel > 0 ? 18 : 4;
  const activeActors: Array<{
    x: number;
    y: number;
    w: number;
    h: number;
    isEcho: boolean;
    heroId: HeroId;
    abilityActive: boolean;
    plane: 'near' | 'far';
  }> = [
    {
      x: p.x,
      y: p.y,
      w: p.w,
      h: p.h,
      isEcho: false,
      heroId: p.heroId,
      abilityActive: p.abilityTimer > 0,
      plane: p.plane,
    },
    ...state.echoTraces
      .filter((t) => t.active && !t.dissolving)
      .map((t) => ({
        x: t.x,
        y: t.y,
        w: t.width,
        h: t.height,
        isEcho: true,
        heroId: t.heroId,
        abilityActive: t.abilityActive,
        plane: t.plane,
      })),
  ];

  // Step Act II Realm Mechanics (Chapters VI - X)
  stepAct2Mechanics(state, input, activeActors);

  for (const plate of state.plates) {
    const wasPressed = plate.pressed;
    plate.pressed = false;
    plate.pressedByEcho = false;
    for (const actor of activeActors) {
      if (plate.plane && plate.plane !== 'both') {
        const stabilized = state.planeAnchors.some((a) => a.stabilizedByEcho);
        if (!stabilized && actor.plane !== plate.plane) continue;
      }
      const pad = actor.isEcho ? echoBonusRange : 4;
      if (rectsOverlap(actor.x, actor.y, actor.w, actor.h, plate.x - pad, plate.y - 10, plate.w + pad * 2, plate.h + 14)) {
        plate.pressed = true;
        if (actor.isEcho) plate.pressedByEcho = true;
      }
    }
    if (plate.pressed && !wasPressed) {
      spawnParticles(state, plate.x + plate.w * 0.5, plate.y, 8, '#38BDF8', 'spark', 95, 18);
      state.pendingEvents.push({ type: 'plate_press' });
    }
  }

  // Doors (supports Plates, Resonance Bells, and Memory Seeds)
  for (const door of state.doors) {
    if (door.hackOverrideTicks > 0) door.hackOverrideTicks--;
    let shouldOpen = false;
    if (door.arenaGate) {
      shouldOpen = state.boss.state === 'dormant' || state.boss.state === 'defeated';
    } else if (door.lockedByBoss) {
      shouldOpen = state.boss.state === 'defeated';
    } else if (door.lockedByTerminal) {
      shouldOpen = state.terminal.activated;
    } else if (door.requiredBellIds && door.requiredBellIds.length > 0) {
      const allBells = door.requiredBellIds.every(
        (bid) => (state.resonanceBells.find((bl) => bl.id === bid)?.rungTicks ?? 0) > 0
      );
      shouldOpen = allBells || door.hackOverrideTicks > 0;
    } else if (door.requiredSeedIds && door.requiredSeedIds.length > 0) {
      const allSeeds = door.requiredSeedIds.every(
        (sid) => state.memorySeeds.find((ms) => ms.id === sid)?.bloomed === true
      );
      shouldOpen = allSeeds || door.hackOverrideTicks > 0;
    } else if (door.requiredPlateIds.length > 0) {
      const allPlates = door.requiredPlateIds.every(
        (pid) => state.plates.find((pl) => pl.id === pid)?.pressed === true
      );
      shouldOpen = allPlates || door.hackOverrideTicks > 0;
    }

    const wasClosed = door.openAmount < 0.2;
    const target = shouldOpen ? 1 : 0;
    door.openAmount += (target - door.openAmount) * 0.14;
    if (Math.abs(target - door.openAmount) < 0.01) door.openAmount = target;
    if (shouldOpen && wasClosed && door.openAmount >= 0.2) {
      state.pendingEvents.push({ type: 'door_open' });
    }
  }

  // Step Melee Slashes & Projectiles
  stepCombatEntities(state);

  // Step Enemies (Sentries / Drones / Turrets / Act II Shades & Wisps)
  stepSentries(state);

  // Step Chapter Boss & Pylons
  stepBossEncounter(state, activeActors);

  // Archive Terminal
  const term = state.terminal;
  term.playerInRange =
    Math.abs(p.x + p.w * 0.5 - (term.x + term.w * 0.5)) < 84 && Math.abs(p.y - term.y) < 120;
  if (term.playerInRange && input.interactJustPressed && !term.activated) {
    term.activated = true;
    state.pendingEvents.push({
      type: 'terminal_open',
      archiveEntryId: term.archiveEntryId,
    });
  }

  // Neural Shard Acquisition
  if (!state.shard.collected) {
    if (Math.hypot(p.x + p.w * 0.5 - state.shard.x, p.y + p.h * 0.5 - state.shard.y) < 48) {
      state.shard.collected = true;
      state.shardSequenceTimer = 185;
      state.shakeIntensity = 5;
      spawnParticles(state, state.shard.x, state.shard.y, 42, '#F8F6F0', 'spark', 210, 48);
      state.pendingEvents.push({ type: 'shard_collect', chapter: state.chapter });
    }
  } else if (state.shardSequenceTimer > 0) {
    state.shardSequenceTimer--;
    state.shard.stabilizeProgress = Math.min(1, 1 - state.shardSequenceTimer / 185);
  }

  // Checkpoints & Current Section
  for (const cp of state.checkpoints) {
    if (p.x >= cp.x - 40 && !cp.reached) {
      cp.reached = true;
      state.activeCheckpointId = cp.id;
      state.spawnX = cp.x;
      state.spawnY = GROUND_Y - 46;
      state.pendingEvents.push({ type: 'checkpoint', sectionId: cp.id });
    }
  }

  let foundSec: SectionId = state.sections[0].id;
  for (const s of state.sections) {
    if (p.x >= s.startX) foundSec = s.id;
  }
  if (foundSec !== state.currentSection) {
    state.currentSection = foundSec;
    const secInfo = state.sections.find((s) => s.id === foundSec) ?? state.sections[0];
    state.sectionBannerTitle = `${secInfo.code} · ${secInfo.title}`;
    state.sectionBannerSubtitle = secInfo.subtitle;
    state.sectionBannerTimer = 145;
  }

  // Dynamic Music State Derivation
  state.musicState = deriveMusicState(state);

  // Smooth Camera
  let targetCamX = p.x - VIEWPORT_W * 0.38 + p.facing * 65;
  if (state.boss.state !== 'dormant' && state.boss.state !== 'defeated') {
    targetCamX = state.boss.arenaMinX;
  }
  targetCamX = Math.max(0, Math.min(state.worldWidth - VIEWPORT_W, targetCamX));
  state.cameraX += (targetCamX - state.cameraX) * 0.1;
  state.cameraY = 0;

  // Damage Numbers & Particles
  for (let i = state.damageNumbers.length - 1; i >= 0; i--) {
    const dn = state.damageNumbers[i];
    dn.y += dn.vy * FIXED_DT;
    dn.vy *= 0.94;
    dn.life--;
    if (dn.life <= 0) state.damageNumbers.splice(i, 1);
  }
  for (let i = state.particles.length - 1; i >= 0; i--) {
    const pt = state.particles[i];
    pt.x += pt.vx * FIXED_DT;
    pt.y += pt.vy * FIXED_DT;
    if (pt.kind === 'shard') pt.vy += 420 * FIXED_DT;
    else pt.vy *= 0.96;
    pt.vx *= 0.96;
    pt.life--;
    if (pt.life <= 0) state.particles.splice(i, 1);
  }
}

function deriveMusicState(state: SimState): MusicState {
  if (state.shard.collected) return 'victory';
  if (state.currentSection === 'F') return 'silence';
  if (state.boss.state === 'defeated' && state.currentSection === 'E') return 'victory';
  if (state.boss.state !== 'dormant' && state.boss.state !== 'defeated') {
    return state.boss.phase >= 2 ? 'boss_phase2' : 'boss';
  }
  const nearHostile = state.sentries.some(
    (s) => s.state !== 'defeated' && Math.abs(s.x - state.player.x) < 420
  );
  if (nearHostile) return 'combat';
  const solvingPuzzle =
    state.isRecording ||
    state.echoTraces.some((t) => t.active && !t.dissolving) ||
    state.currentSection === 'B1' ||
    state.currentSection === 'B2' ||
    state.currentSection === 'C';
  if (solvingPuzzle) return 'puzzle';
  return 'exploration';
}

function stepCombatEntities(state: SimState): void {
  const p = state.player;
  const b = state.boss;
  const timeScaleHostile = state.trueSightActive ? 0.38 : 1.0;

  // Melee Slashes
  for (let i = state.slashes.length - 1; i >= 0; i--) {
    const sl = state.slashes[i];
    for (const s of state.sentries) {
      if (s.state === 'defeated' || sl.hitIds.includes(s.id)) continue;
      if (rectsOverlap(sl.x, sl.y, sl.w, sl.h, s.x - 18, s.y - 18, 36, 36)) {
        sl.hitIds.push(s.id);
        damageEnemy(state, s, sl.damage, sl.facing, sl.exposesTarget, sl.heavy);
      }
    }
    if (b.state !== 'dormant' && b.state !== 'defeated' && !sl.hitIds.includes('boss')) {
      if (rectsOverlap(sl.x, sl.y, sl.w, sl.h, b.x - 46, b.y - 46, 92, 92)) {
        sl.hitIds.push('boss');
        damageBoss(state, sl.damage, sl.exposesTarget, sl.heavy, false);
      }
    }
    // Resonance Bells (Chapter VII) can be rung by player or Echo melee slashes!
    for (const bell of state.resonanceBells) {
      if (sl.hitIds.includes(bell.id)) continue;
      if (
        rectsOverlap(
          sl.x,
          sl.y,
          sl.w,
          sl.h,
          bell.x - bell.radius - 10,
          bell.y - bell.radius - 10,
          (bell.radius + 10) * 2,
          (bell.radius + 10) * 2
        )
      ) {
        sl.hitIds.push(bell.id);
        bell.rungTicks = bell.maxRingTicks;
        bell.waveRadius = 18;
        spawnParticles(state, bell.x, bell.y, 16, '#67E8F9', 'wave', 140, 30);
        state.pendingEvents.push({
          type: 'bell_ring',
          frequencyHz: bell.frequencyHz,
          label: bell.label,
        });
      }
    }
    // Memory Seeds (Chapter IX) can also bloom from attacks!
    for (const seed of state.memorySeeds) {
      if (seed.bloomed) continue;
      if (rectsOverlap(sl.x, sl.y, sl.w, sl.h, seed.x - 28, seed.y - 28, 56, 56)) {
        bloomMemorySeed(state, seed.id);
      }
    }
    sl.life--;
    if (sl.life <= 0) state.slashes.splice(i, 1);
  }

  // Projectiles
  for (let i = state.projectiles.length - 1; i >= 0; i--) {
    const pr = state.projectiles[i];
    const dtScale = pr.fromPlayer ? 1.0 : timeScaleHostile;

    // Gentle deterministic homing for Nova & Volt bolts
    if (pr.fromPlayer && pr.homing) {
      let targetX: number | null = null;
      let targetY: number | null = null;
      let bestDist = 420;
      for (const s of state.sentries) {
        if (s.state === 'defeated') continue;
        const d = Math.hypot(s.x - pr.x, s.y - pr.y);
        if (d < bestDist) {
          bestDist = d;
          targetX = s.x;
          targetY = s.y;
        }
      }
      if (b.state !== 'dormant' && b.state !== 'defeated') {
        const d = Math.hypot(b.x - pr.x, b.y - pr.y);
        if (d < bestDist + 140) {
          targetX = b.x;
          targetY = b.y;
        }
      }
      if (targetX !== null && targetY !== null) {
        const desiredAngle = Math.atan2(targetY - pr.y, targetX - pr.x);
        const speed = Math.hypot(pr.vx, pr.vy);
        pr.vx += (Math.cos(desiredAngle) * speed - pr.vx) * 0.08;
        pr.vy += (Math.sin(desiredAngle) * speed - pr.vy) * 0.08;
      }
    }

    pr.x += pr.vx * FIXED_DT * dtScale;
    pr.y += pr.vy * FIXED_DT * dtScale;
    pr.life--;

    let remove = pr.life <= 0;

    if (pr.fromPlayer) {
      for (const s of state.sentries) {
        if (s.state === 'defeated' || pr.hitIds.includes(s.id)) continue;
        if (Math.hypot(s.x - pr.x, s.y - pr.y) < pr.radius + 20) {
          pr.hitIds.push(s.id);
          damageEnemy(state, s, pr.damage, Math.sign(pr.vx || 1), pr.exposesTarget, pr.stunsTarget);
          if (!pr.piercing) {
            remove = true;
            break;
          }
        }
      }
      if (!remove && b.state !== 'dormant' && b.state !== 'defeated' && !pr.hitIds.includes('boss')) {
        if (Math.hypot(b.x - pr.x, b.y - pr.y) < pr.radius + 44) {
          pr.hitIds.push('boss');
          damageBoss(state, pr.damage, pr.exposesTarget, pr.stunsTarget, pr.reflected === true);
          if (!pr.piercing) remove = true;
        }
      }
      // Player projectiles can also ring Resonance Bells!
      if (!remove) {
        for (const bell of state.resonanceBells) {
          if (pr.hitIds.includes(bell.id)) continue;
          if (Math.hypot(bell.x - pr.x, bell.y - pr.y) < pr.radius + bell.radius + 8) {
            pr.hitIds.push(bell.id);
            bell.rungTicks = bell.maxRingTicks;
            bell.waveRadius = 18;
            spawnParticles(state, bell.x, bell.y, 16, '#67E8F9', 'wave', 140, 30);
            state.pendingEvents.push({ type: 'bell_ring', frequencyHz: bell.frequencyHz, label: bell.label });
            if (!pr.piercing) remove = true;
          }
        }
      }
    } else {
      // Hostile projectile hits Player (or Grim Shield reflects it!)
      if (rectsOverlap(pr.x - pr.radius, pr.y - pr.radius, pr.radius * 2, pr.radius * 2, p.x, p.y, p.w, p.h)) {
        const isGrimShield = p.heroId === 'grim' && (p.abilityTimer > 0 || p.ultraState === 'active');
        if (isGrimShield && !pr.reflected) {
          pr.fromPlayer = true;
          pr.reflected = true;
          pr.vx = -pr.vx * 1.35;
          pr.vy = -pr.vy * 1.1;
          pr.damage = Math.round(pr.damage * 1.8) + p.disruptionLevel * 6;
          pr.color = '#67E8F9';
          pr.life = 55;
          p.counterCharged = true;
          gainUltraCharge(state, 10);
          pushDamageNumber(state, p.x + p.w * 0.5, p.y - 8, 'REFLECT', '#67E8F9');
          state.pendingEvents.push({ type: 'shield_reflect' });
        } else {
          damagePlayer(state, pr.damage, pr.x);
          remove = true;
        }
      }
    }

    if (remove) state.projectiles.splice(i, 1);
  }
}

function bloomMemorySeed(state: SimState, seedId: string): void {
  const seed = state.memorySeeds.find((s) => s.id === seedId);
  if (!seed || seed.bloomed) return;
  seed.bloomed = true;
  for (const plat of state.platforms) {
    if (plat.kind === 'growth' && plat.growthSeedId === seed.id) {
      plat.grown = true;
    }
  }
  if (seed.growthType === 'shield_bloom') {
    state.player.shieldCharges = Math.min(state.player.maxShieldCharges, state.player.shieldCharges + 1);
    state.player.hp = Math.min(state.player.maxHp, state.player.hp + 15);
    if (state.boss.archetype === 'the_gardener' && state.boss.state !== 'dormant') {
      state.boss.shielded = false;
      state.boss.exposedTicks = 240;
    }
  }
  spawnParticles(state, seed.x, seed.y - 10, 22, '#67E8F9', 'petal', 135, 38);
  state.pendingEvents.push({ type: 'seed_bloom', label: seed.label });
}

function stepAct2Mechanics(
  state: SimState,
  input: InputSnapshot,
  activeActors: Array<{
    x: number;
    y: number;
    w: number;
    h: number;
    isEcho: boolean;
    heroId: HeroId;
    abilityActive: boolean;
    plane: 'near' | 'far';
  }>
): void {
  const p = state.player;

  // 1. Silence Fields & Resonance Niches (Chapter VI)
  p.inNiche = state.resonanceNiches.some((n) =>
    rectsOverlap(p.x, p.y, p.w, p.h, n.x, n.y, n.w, n.h)
  );
  p.inSilenceField = false;

  for (const sf of state.silenceFields) {
    if (sf.pulsePeriodTicks && sf.pulsePeriodTicks > 0) {
      const cycle = (state.tick + (sf.pulseOffsetTicks ?? 0)) % sf.pulsePeriodTicks;
      sf.active = cycle < sf.pulsePeriodTicks * 0.65;
    } else {
      sf.active = true;
    }
    if (sf.active && !p.inNiche && rectsOverlap(p.x, p.y, p.w, p.h, sf.x, sf.y, sf.w, sf.h)) {
      p.inSilenceField = true;
    }
  }

  for (const tr of state.echoTraces) {
    if (!tr.active || tr.dissolving) continue;
    tr.shieldedByNiche = state.resonanceNiches.some((n) =>
      rectsOverlap(tr.x, tr.y, tr.width, tr.height, n.x, n.y, n.w, n.h)
    );
    const insideSilence =
      !tr.shieldedByNiche &&
      (state.silenceFields.some(
        (sf) => sf.active && rectsOverlap(tr.x, tr.y, tr.width, tr.height, sf.x, sf.y, sf.w, sf.h)
      ) ||
        state.sentries.some(
          (s) =>
            s.state !== 'defeated' &&
            s.state !== 'hacked' &&
            s.silencesEcho &&
            Math.hypot(s.x - (tr.x + tr.width * 0.5), s.y - (tr.y + tr.height * 0.5)) < 78
        ));

    if (insideSilence) {
      tr.silenceExposureTicks++;
      if (tr.silenceExposureTicks >= 22) {
        tr.dissolving = true;
        tr.dissolveProgress = 0;
        spawnParticles(state, tr.x + tr.width * 0.5, tr.y + tr.height * 0.5, 18, '#8B5CF6', 'ring', 120, 26);
        state.pendingEvents.push({ type: 'silence_disrupt' });
      }
    } else {
      tr.silenceExposureTicks = Math.max(0, tr.silenceExposureTicks - 2);
    }
  }

  // 2. Resonance Bells decay & wave expansion (Chapter VII)
  for (const bell of state.resonanceBells) {
    if (bell.rungTicks > 0) {
      bell.rungTicks--;
      bell.waveRadius = Math.min(180, bell.waveRadius + 3.2);
      if (bell.waveRadius >= 180) bell.waveRadius = 24;
    } else {
      bell.waveRadius = 0;
    }
    // Also ring if player presses interact directly beside a bell
    if (
      input.interactJustPressed &&
      Math.hypot(p.x + p.w * 0.5 - bell.x, p.y + p.h * 0.5 - bell.y) < 62
    ) {
      bell.rungTicks = bell.maxRingTicks;
      bell.waveRadius = 18;
      spawnParticles(state, bell.x, bell.y, 16, '#67E8F9', 'wave', 140, 30);
      state.pendingEvents.push({ type: 'bell_ring', frequencyHz: bell.frequencyHz, label: bell.label });
    }
  }

  // 3. Plane Anchors & Perspective Lanes (Chapter VIII)
  for (const anchor of state.planeAnchors) {
    if (anchor.cooldownTicks > 0) anchor.cooldownTicks--;
    anchor.stabilizedByEcho = state.echoTraces.some(
      (tr) =>
        tr.active &&
        !tr.dissolving &&
        rectsOverlap(tr.x, tr.y, tr.width, tr.height, anchor.x - 14, anchor.y - 10, anchor.w + 28, anchor.h + 20)
    );
    const touching = rectsOverlap(p.x, p.y, p.w, p.h, anchor.x - 8, anchor.y - 10, anchor.w + 16, anchor.h + 18);
    const wasTouching = rectsOverlap(p.prevX, p.prevY, p.w, p.h, anchor.x - 8, anchor.y - 10, anchor.w + 16, anchor.h + 18);
    if (touching && anchor.cooldownTicks === 0 && (input.interactJustPressed || !wasTouching)) {
      p.plane = p.plane === 'near' ? 'far' : 'near';
      anchor.cooldownTicks = 40;
      state.planeFlashTicks = 16;
      spawnParticles(state, anchor.x + anchor.w * 0.5, anchor.y + anchor.h * 0.5, 18, '#38BDF8', 'ring', 140, 26);
      state.pendingEvents.push({ type: 'plane_shift', label: p.plane.toUpperCase() });
    }
  }

  // 4. Memory Seeds & Growth Platforms (Chapter IX)
  for (const seed of state.memorySeeds) {
    if (seed.bloomed && seed.bloomProgress < 1) {
      seed.bloomProgress = Math.min(1, seed.bloomProgress + 0.045);
    }
    if (!seed.bloomed) {
      const playerNear = Math.hypot(p.x + p.w * 0.5 - seed.x, p.y + p.h * 0.5 - seed.y) < 58;
      const echoNear = state.echoTraces.some(
        (tr) =>
          tr.active &&
          !tr.dissolving &&
          Math.hypot(tr.x + tr.width * 0.5 - seed.x, tr.y + tr.height * 0.5 - seed.y) < 58
      );
      if ((playerNear && input.interactJustPressed) || echoNear) {
        bloomMemorySeed(state, seed.id);
        if (seed.choiceId && playerNear && input.interactJustPressed && !seed.chosenAction) {
          applyGardenChoice(state, seed.id, 'preserve');
        }
      }
    }
  }

  // 5. Fivefold Synchronization Seals (Chapter X)
  for (const seal of state.fivefoldSeals) {
    if (seal.activated) continue;
    for (const actor of activeActors) {
      if (actor.heroId !== seal.heroId) continue;
      if (rectsOverlap(actor.x, actor.y, actor.w, actor.h, seal.x - 10, seal.y - 12, seal.w + 20, seal.h + 22)) {
        seal.activated = true;
        seal.activatedByEcho = actor.isEcho;
        gainUltraCharge(state, 18);
        spawnParticles(state, seal.x + seal.w * 0.5, seal.y + seal.h * 0.5, 22, HEROES[seal.heroId].primaryColor, 'ring', 165, 32);
        state.pendingEvents.push({ type: 'fivefold_sync', heroId: seal.heroId, label: seal.label });
        if (state.fivefoldSeals.every((s) => s.activated)) {
          p.verificationCoreReady = true;
          pushDamageNumber(state, p.x + p.w * 0.5, p.y - 16, 'FIVEFOLD SYNC!', '#67E8F9');
        }
        break;
      }
    }
  }
}

function stepSentries(state: SimState): void {
  const p = state.player;
  const activeEchoes = state.echoTraces.filter((t) => t.active && !t.dissolving);

  for (const s of state.sentries) {
    if (s.state === 'defeated') continue;
    if (s.hitFlash > 0) s.hitFlash--;
    if (s.exposedTicks > 0) s.exposedTicks--;
    if (s.fireCooldown > 0) s.fireCooldown--;

    if (s.hackedTicks > 0) {
      s.hackedTicks--;
      s.state = 'hacked';
      if (s.hackedTicks === 0) s.state = 'patrol';
      continue;
    }

    if (s.staggerTicks > 0) {
      s.staggerTicks--;
      s.state = 'staggered';
      if (s.staggerTicks === 0) s.state = 'patrol';
      continue;
    }

    // Priority 1: Bait toward active Echo Traces!
    let closestEcho: EchoTrace | null = null;
    let closestEchoDist = 360 + p.echoAnchorLevel * 60;
    for (const tr of activeEchoes) {
      const d = Math.hypot(tr.x + tr.width * 0.5 - s.x, tr.y + tr.height * 0.5 - s.y);
      if (d < closestEchoDist) {
        closestEchoDist = d;
        closestEcho = tr;
      }
    }

    if (closestEcho) {
      const wasInvestigating = s.state === 'investigating_echo';
      s.state = 'investigating_echo';
      s.targetEchoId = closestEcho.id;
      s.alertMeter = Math.max(0, s.alertMeter - 0.05);
      s.windupTicks = 0;
      const tx = closestEcho.x + closestEcho.width * 0.5;
      const ty = Math.min(485, Math.max(335, closestEcho.y - 16));
      s.targetX = tx;
      s.targetY = ty;
      s.facing = tx >= s.x ? 1 : -1;
      s.visionAngle = Math.atan2(closestEcho.y + 20 - s.y, tx - s.x);
      if (s.kind !== 'turret') {
        s.x += (tx - s.x) * 0.032;
        s.y += (ty - s.y) * 0.045;
      }
      if (!wasInvestigating) {
        gainUltraCharge(state, 5);
        state.pendingEvents.push({ type: 'sentry_bait' });
      }
      continue;
    }

    // Priority 2: Return smoothly to patrol height & scan for player
    s.targetEchoId = null;
    s.y += (s.baseY - s.y) * 0.04;

    const dxP = p.x + p.w * 0.5 - s.x;
    const dyP = p.y + p.h * 0.5 - s.y;
    const distP = Math.hypot(dxP, dyP);

    const inFront = s.kind === 'turret' || (dxP >= -24 && s.facing === 1) || (dxP <= 24 && s.facing === -1);
    const sameHeightBand = Math.abs(dyP) < (s.kind === 'drone' ? 170 : 115);
    const seesPlayer = distP < s.visionRange && inFront && sameHeightBand;

    if (seesPlayer) {
      if (s.state !== 'alert') {
        state.pendingEvents.push({ type: 'sentry_alert' });
      }
      s.state = 'alert';
      s.facing = dxP >= 0 ? 1 : -1;
      s.visionAngle = Math.atan2(dyP, dxP);
      s.alertMeter = Math.min(1, s.alertMeter + 0.03);

      // Telegraphed crimson bolt fire (fair reaction window!)
      if (s.fireCooldown === 0) {
        s.windupTicks++;
        if (s.windupTicks >= 28) {
          s.windupTicks = 0;
          s.fireCooldown = 105;
          const ang = Math.atan2(dyP, dxP);
          state.projectiles.push({
            id: state.nextProjectileId++,
            fromPlayer: false,
            x: s.x + Math.cos(ang) * 16,
            y: s.y + Math.sin(ang) * 16,
            prevX: s.x,
            prevY: s.y,
            vx: Math.cos(ang) * 320,
            vy: Math.sin(ang) * 320,
            radius: 6,
            damage: 16,
            color: '#FB7185',
            life: 110,
            maxLife: 110,
            hitIds: [],
          });
          state.pendingEvents.push({ type: 'enemy_attack' });
        }
      }
    } else {
      s.state = 'patrol';
      s.windupTicks = 0;
      s.alertMeter = Math.max(0, s.alertMeter - 0.025);
      if (s.kind !== 'turret') {
        s.x += s.facing * 1.15;
        if (s.x <= s.patrolMinX) {
          s.x = s.patrolMinX;
          s.facing = 1;
        } else if (s.x >= s.patrolMaxX) {
          s.x = s.patrolMaxX;
          s.facing = -1;
        }
      }
      s.visionAngle = s.facing === 1 ? 0.16 : Math.PI - 0.16;
    }
  }
}

function stepBossEncounter(
  state: SimState,
  activeActors: Array<{ x: number; y: number; w: number; h: number; isEcho: boolean }>
): void {
  const b = state.boss;
  const p = state.player;
  b.coreRotation += b.state === 'recording' ? 0.065 : 0.024;
  if (b.hitFlash > 0) b.hitFlash--;
  if (b.exposedTicks > 0) b.exposedTicks--;
  if (b.hackedTicks > 0) b.hackedTicks--;

  // Update Pylons
  for (const py of state.pylons) {
    py.active = false;
    py.activatedByEcho = false;
    for (const actor of activeActors) {
      const pad = actor.isEcho && p.echoAnchorLevel > 0 ? 18 : 6;
      if (rectsOverlap(actor.x, actor.y, actor.w, actor.h, py.x - pad, py.y - 14, py.w + pad * 2, py.h + 18)) {
        py.active = true;
        if (actor.isEcho) py.activatedByEcho = true;
      }
    }
  }

  if (b.state === 'defeated') {
    b.overloadProgress = 0;
    return;
  }

  if (b.state === 'dormant') {
    if (p.x > b.triggerX) {
      b.state = 'entrance';
      b.stateTimer = 70;
      b.y = 75;
      b.prevY = 75;
      b.telegraphLabel = `${b.name} AWAKENING`;
      state.shakeIntensity = 5;
      state.pendingEvents.push({ type: 'boss_enter', label: b.name });
    }
    return;
  }

  if (b.state === 'entrance') {
    b.y += (b.homeY - b.y) * 0.08;
    b.stateTimer--;
    if (b.stateTimer <= 0) {
      b.state = 'idle';
      b.stateTimer = 60;
      b.telegraphLabel = b.name;
    }
    return;
  }

  // Boss movement per unique archetype (Chapters I - X)
  if (b.archetype === 'aether_seraph') {
    b.x = b.homeX + Math.sin(state.tick * 0.032) * 210;
    b.y = b.homeY - 35 + Math.cos(state.tick * 0.048) * 55;
  } else if (b.archetype === 'iron_archivist') {
    b.x = b.homeX + Math.sin(state.tick * 0.018) * 140;
    b.y = b.homeY + Math.sin(state.tick * 0.04) * 10;
  } else if (b.archetype === 'mirror_phantom') {
    const swapIdx = Math.floor(state.tick / 160) % 3;
    const positions = [
      { x: b.homeX - 270, y: 270 },
      { x: b.homeX, y: 215 },
      { x: b.homeX + 270, y: 270 },
    ];
    const realPos = positions[swapIdx];
    b.x += (realPos.x - b.x) * 0.08;
    b.y += (realPos.y - b.y) * 0.08;
    b.clones = positions.map((pos, idx) => ({
      x: pos.x,
      y: pos.y,
      isReal: idx === swapIdx,
      alpha: idx === swapIdx ? 1 : state.veilActive || state.trueSightActive ? 0.22 : 0.85,
    }));
  } else if (b.archetype === 'index_warden') {
    b.x = b.homeX + Math.sin(state.tick * 0.024) * 175;
    b.y = b.homeY + Math.cos(state.tick * 0.04) * 26;
  } else if (b.archetype === 'choir_engine') {
    b.x = b.homeX + Math.sin(state.tick * 0.02) * 150;
    b.y = b.homeY + Math.sin(state.tick * 0.05) * 32;
    // Ringing both Choir arena bells immediately disrupts Choir Engine's harmonic shield!
    const bellL = state.resonanceBells.find((bl) => bl.id === 'bell_boss_l');
    const bellR = state.resonanceBells.find((bl) => bl.id === 'bell_boss_r');
    if (bellL && bellR && bellL.rungTicks > 0 && bellR.rungTicks > 0 && b.state !== 'staggered') {
      bellL.rungTicks = 0;
      bellR.rungTicks = 0;
      b.shielded = false;
      b.exposedTicks = 260;
      b.state = 'staggered';
      b.stateTimer = 115;
      b.telegraphLabel = 'HARMONIC RESONANCE · CORE EXPOSED';
      state.pendingEvents.push({ type: 'boss_overload' });
      damageBoss(state, 58, true, false, true);
      return;
    }
  } else if (b.archetype === 'atlas_eater') {
    b.x = b.homeX + Math.sin(state.tick * 0.036) * 235;
    b.y = b.homeY + Math.cos(state.tick * 0.05) * 42;
    // Telegraphed deterministic arena plane rotation
    if (b.rotationWarningTicks && b.rotationWarningTicks > 0) {
      b.rotationWarningTicks--;
      if (b.rotationWarningTicks === 0) {
        b.arenaFlipped = !b.arenaFlipped;
        p.plane = p.plane === 'near' ? 'far' : 'near';
        state.planeFlashTicks = 18;
        state.shakeIntensity = 5;
        state.pendingEvents.push({ type: 'plane_shift', label: 'ATLAS ROTATION' });
      }
    }
  } else if (b.archetype === 'the_gardener') {
    b.x = b.homeX + Math.sin(state.tick * 0.022) * 165;
    b.y = b.homeY + Math.sin(state.tick * 0.038) * 18;
  } else if (b.archetype === 'prime_echo') {
    const speedMult = b.phase === 3 ? 1.45 : b.phase === 2 ? 1.2 : 1.0;
    b.x = b.homeX + Math.sin(state.tick * 0.028 * speedMult) * 210;
    b.y = b.homeY + Math.cos(state.tick * 0.044 * speedMult) * 42;
  } else {
    // Corruptor & Prime Engine hover
    b.y = b.homeY + Math.sin(state.tick * 0.045) * 14;
    b.x = b.homeX + Math.cos(state.tick * 0.025) * 32;
  }

  // Synchronized Dual-Pylon Overload (works across all 10 chapter arenas!)
  const bothPylonsActive = state.pylons.length > 0 && state.pylons.every((py) => py.active);
  if (bothPylonsActive && b.state !== 'staggered') {
    const rate = p.verificationCoreReady ? 1 / 52 : 1 / 72;
    b.overloadProgress = Math.min(1, b.overloadProgress + rate);
    if (state.tick % 4 === 0) {
      spawnParticles(state, b.x, b.y, 2, '#38BDF8', 'spark', 130, 16);
    }
    if (b.overloadProgress >= 1) {
      b.overloadProgress = 0;
      b.shielded = false;
      b.exposedTicks = 260;
      b.shade.active = false;
      b.recordedFrames = [];
      b.state = 'staggered';
      b.stateTimer = 115;
      b.telegraphLabel = 'SHIELD SHATTERED · STRIKE CORE';
      state.hitstopTicks = 5;
      state.shakeIntensity = 9;
      spawnParticles(state, b.x, b.y, 38, '#38BDF8', 'shard', 240, 42);
      state.pendingEvents.push({ type: 'boss_overload' });
      // Significant guaranteed overload damage!
      damageBoss(state, 55, true, false, true);
      return;
    }
  } else {
    b.overloadProgress = Math.max(0, b.overloadProgress - 0.014);
  }

  // Hacked boss slows state progression
  if (b.hackedTicks > 0 && state.tick % 2 === 0) return;

  b.stateTimer--;

  if (b.state === 'staggered') {
    b.y = b.homeY + 42 + Math.sin(state.tick * 0.3) * 4;
    if (b.stateTimer <= 0) {
      b.state = 'idle';
      b.stateTimer = 42;
      b.telegraphLabel = b.name;
    }
    return;
  }

  const fastFactor = (b.phase >= 2 ? 0.8 : 1.0) * (state.challengeMode ? 0.86 : 1.0);

  if (b.state === 'idle') {
    b.telegraphLabel = b.shielded ? 'SYNC PYLONS OR STRIKE' : b.phaseLabel || b.name;
    if (b.stateTimer <= 0) {
      const useShadeRecord =
        (b.archetype === 'corruptor' && b.attackPatternIndex % 2 === 0) ||
        (b.archetype === 'prime_engine' && b.attackPatternIndex % 3 === 1) ||
        (b.archetype === 'prime_echo' && b.attackPatternIndex % 3 === 0);

      if (b.archetype === 'atlas_eater' && b.attackPatternIndex % 2 === 1) {
        b.rotationWarningTicks = 75;
      }

      if (useShadeRecord) {
        b.state = 'recording';
        b.stateTimer = Math.round(145 * fastFactor);
        b.recordedFrames = [];
        b.telegraphLabel = 'RECORDING YOUR PATH';
        state.pendingEvents.push({ type: 'boss_record' });
      } else {
        b.state = 'telegraph';
        b.stateTimer = Math.round(48 * fastFactor);
        b.telegraphLabel =
          b.archetype === 'aether_seraph'
            ? 'STAR-LANCE BARRAGE'
            : b.archetype === 'iron_archivist'
              ? 'CRIMSON LANCE · SHIELD READY'
              : b.archetype === 'mirror_phantom'
                ? 'CONVERGING MIRROR VOLLEY'
                : b.archetype === 'prime_engine'
                  ? 'RECURSIVE FIREWALL PULSE'
                  : b.archetype === 'index_warden'
                    ? 'SILENCE INDEX BARRAGE'
                    : b.archetype === 'choir_engine'
                      ? 'DROWNED CHORD SURGE'
                      : b.archetype === 'atlas_eater'
                        ? b.rotationWarningTicks
                          ? 'ARENA ROTATION INCOMING'
                          : 'FRACTURED COMPASS VOLLEY'
                        : b.archetype === 'the_gardener'
                          ? 'BRIAR MEMORY SWEEP'
                          : b.archetype === 'prime_echo'
                            ? b.phase === 3
                              ? 'WITNESS CONVERGENCE PULSE'
                              : 'RESTORATION PROTOCOL VOLLEY'
                            : 'CORRUPTION VOLLEY';
      }
      b.attackPatternIndex++;
    }
  } else if (b.state === 'recording') {
    b.recordedFrames.push({ x: p.x, y: p.y, facing: p.facing });
    if (b.stateTimer <= 0) {
      b.state = 'telegraph';
      b.stateTimer = Math.round(46 * fastFactor);
      b.telegraphLabel = 'SHADE LAUNCH INCOMING';
    }
  } else if (b.state === 'telegraph') {
    if (b.stateTimer <= 0) {
      if (b.recordedFrames.length > 0) {
        b.state = 'shade_active';
        b.shade.frames = b.recordedFrames.slice();
        b.shade.tickIndex = 0;
        b.shade.active = true;
        b.shade.x = b.shade.frames[0].x;
        b.shade.y = b.shade.frames[0].y;
        b.shade.prevX = b.shade.x;
        b.shade.prevY = b.shade.y;
        b.shade.facing = b.shade.frames[0].facing;
        b.telegraphLabel = 'CRIMSON SHADE ACTIVE';
        state.shakeIntensity = 4;
        state.pendingEvents.push({ type: 'boss_shade' });
      } else {
        // Execute archetype-specific telegraphed projectile / wave attack
        fireBossArchetypeAttack(state);
        b.state = 'attack_active';
        b.stateTimer = 50;
      }
    }
  } else if (b.state === 'attack_active') {
    if (b.stateTimer <= 0) {
      b.state = 'idle';
      b.stateTimer = Math.round(68 * fastFactor);
    }
  } else if (b.state === 'shade_active') {
    const sh = b.shade;
    if (sh.active) {
      const frame = sh.frames[sh.tickIndex];
      if (frame) {
        sh.x = frame.x;
        sh.y = frame.y;
        sh.facing = frame.facing;
      }
      if (state.tick % 3 === 0) {
        spawnParticles(state, sh.x + 14, sh.y + 23, 1, '#E11D48', 'square', 55, 16);
      }
      if (rectsOverlap(p.x + 4, p.y + 4, p.w - 8, p.h - 8, sh.x + 3, sh.y + 4, 22, 38)) {
        damagePlayer(state, 28, sh.x);
      }
      sh.tickIndex++;
      if (sh.tickIndex >= sh.frames.length) {
        sh.active = false;
        b.recordedFrames = [];
        b.state = 'idle';
        b.stateTimer = Math.round(70 * fastFactor);
      }
    } else {
      b.state = 'idle';
      b.stateTimer = 60;
    }
  }
}

function fireBossArchetypeAttack(state: SimState): void {
  const b = state.boss;
  const p = state.player;
  const baseAngle = Math.atan2(p.y + 20 - b.y, p.x + 14 - b.x);
  const count = b.phase >= 2 ? 5 : 3;
  const spread = b.archetype === 'aether_seraph' ? 0.3 : 0.22;

  state.pendingEvents.push({ type: 'boss_attack' });

  if (b.archetype === 'mirror_phantom' && b.clones.length > 0) {
    // Each mirror clone fires a converging bolt
    for (const c of b.clones) {
      const ang = Math.atan2(p.y + 20 - c.y, p.x + 14 - c.x);
      state.projectiles.push({
        id: state.nextProjectileId++,
        fromPlayer: false,
        x: c.x,
        y: c.y,
        prevX: c.x,
        prevY: c.y,
        vx: Math.cos(ang) * 300,
        vy: Math.sin(ang) * 300,
        radius: 7,
        damage: 18,
        color: c.isReal ? '#FB7185' : '#A78BFA',
        life: 135,
        maxLife: 135,
        hitIds: [],
      });
    }
    return;
  }

  for (let i = 0; i < count; i++) {
    const offset = (i - (count - 1) / 2) * spread;
    const ang = baseAngle + offset;
    const speed = b.archetype === 'iron_archivist' ? 350 : 300;
    state.projectiles.push({
      id: state.nextProjectileId++,
      fromPlayer: false,
      x: b.x,
      y: b.y,
      prevX: b.x,
      prevY: b.y,
      vx: Math.cos(ang) * speed,
      vy: Math.sin(ang) * speed,
      radius: b.archetype === 'iron_archivist' ? 9 : 7,
      damage: b.archetype === 'iron_archivist' ? 22 : 18,
      color: b.archetype === 'aether_seraph' ? '#C4B5FD' : '#FB7185',
      life: 145,
      maxLife: 145,
      hitIds: [],
    });
  }
}

export function extractHudSnapshot(state: SimState): HudSnapshot {
  const p = state.player;
  const hero = HEROES[p.heroId];
  const sec = state.sections.find((s) => s.id === state.currentSection) ?? state.sections[0];
  const liveTraces = state.echoTraces.filter((t) => t.active && !t.dissolving);

  let nearGardenChoice: HudSnapshot['nearGardenChoice'] = null;
  for (const seed of state.memorySeeds) {
    if (seed.choiceId && !seed.chosenAction && seed.choicePrompt) {
      if (Math.hypot(p.x + p.w * 0.5 - seed.x, p.y + p.h * 0.5 - seed.y) < 88) {
        nearGardenChoice = {
          seedId: seed.id,
          choiceId: seed.choiceId,
          prompt: seed.choicePrompt,
        };
        break;
      }
    }
  }

  let contextHint = 'A/D Move · Space Jump · Shift Ability · Z/Click Attack · X Secondary · U Ultra · E Echo';
  if (nearGardenChoice) {
    contextHint = nearGardenChoice.prompt;
  } else if (state.terminal.playerInRange && !state.terminal.activated) {
    contextHint = 'Press F to inspect Archive Terminal';
  } else if (state.isRecording) {
    contextHint = 'Recording Echo Trace — Move or strike, then press E to release your past self';
  } else if (state.boss.state !== 'defeated' && state.boss.state !== 'dormant') {
    contextHint = `${state.boss.name} · ${state.boss.telegraphLabel} · Sync Pylons with Echo (E) & attack!`;
  } else if (p.inSilenceField) {
    contextHint = 'Silence Field active — Record Echoes inside cyan Resonance Niches to shield them';
  } else if (p.inWater) {
    contextHint = 'Submerged Tidal Chamber — Press Space to swim upward · Strike Resonance Bells';
  } else if (state.chapter === 8) {
    contextHint = `Perspective Lane: ${p.plane.toUpperCase()} · Touch or press F at Plane Anchors · Echo stabilizes both planes`;
  } else if (state.chapter === 10 && state.fivefoldSeals.length > 0) {
    const synced = state.fivefoldSeals.filter((s) => s.activated).length;
    contextHint = `Fivefold Synchronization: ${synced}/${state.fivefoldSeals.length} · Switch heroes (1–5) on matching seals`;
  } else if (state.currentSection === 'C') {
    contextHint = 'Seams shift geometry A ↔ B and dissolve active Echoes · Shift Seam before recording';
  }

  return {
    chapter: state.chapter,
    chapterName: `${state.chapterName} · ${state.chapterSubtitle}`,
    heroId: p.heroId,
    hp: p.hp,
    maxHp: p.maxHp,
    shieldCharges: p.shieldCharges,
    maxShieldCharges: p.maxShieldCharges,
    weaponName: hero.weapon.name,
    weaponLevel: p.weaponLevel,
    flightFuel: p.flightFuel,
    inventory: state.inventory.slice(),
    sectionId: state.currentSection,
    sectionTitle: `${sec.code} · ${sec.title}`,
    sectionSubtitle: sec.subtitle,
    sectionBannerAlpha: Math.min(1, state.sectionBannerTimer / 35),
    abilityReadyRatio:
      hero.abilityCooldownTicks > 0
        ? Math.max(0, 1 - p.abilityCooldown / hero.abilityCooldownTicks)
        : 1,
    abilityActive: p.abilityTimer > 0,
    ultraCharge: p.ultraCharge,
    ultraState: p.ultraState,
    ultraCooldownSec: Math.ceil(p.ultraCooldownTicks / 60),
    ultraName: hero.weapon.ultraName,
    ultraNoticeText: state.ultraNoticeTimer > 0 ? state.ultraNoticeText : '',
    pickupToastItem: state.pickupToastTimer > 0 ? state.pickupToastItem : null,
    pickupToastAlpha: Math.min(1, state.pickupToastTimer / 30),
    isRecording: state.isRecording,
    recordProgress: state.recordBuffer.length / state.maxRecordTicks,
    recordSecondsLeft: Math.max(0, (state.maxRecordTicks - state.recordBuffer.length) / 60),
    activeTraceCount: liveTraces.length,
    maxTraces: state.maxSimultaneousTraces,
    traceRemainingRatios: liveTraces.map((t) =>
      Math.max(0, 1 - t.tickIndex / Math.max(1, t.frames.length))
    ),
    seamState: state.seamState,
    plane: p.plane,
    inSilenceField: p.inSilenceField,
    inNiche: p.inNiche,
    inWater: p.inWater,
    fivefoldCount: state.fivefoldSeals.filter((s) => s.activated).length,
    fivefoldTotal: state.fivefoldSeals.length,
    challengeMode: state.challengeMode,
    bossActive: state.boss.state !== 'dormant' && state.boss.state !== 'defeated',
    bossName: state.boss.name,
    bossHp: state.boss.hp,
    bossMaxHp: state.boss.maxHp,
    bossPhase: state.boss.phase,
    bossMaxPhases: state.boss.maxPhases,
    bossState: state.boss.state,
    bossTelegraph: state.boss.telegraphLabel,
    bossOverload: state.boss.overloadProgress,
    bossShielded: state.boss.shielded,
    nearTerminal: state.terminal.playerInRange,
    terminalActivated: state.terminal.activated,
    nearGardenChoice,
    shardCollected: state.shard.collected,
    contextHint,
  };
}
