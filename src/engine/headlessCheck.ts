import { evaluateAchievements } from './archiveAndAchievements.ts';
import { HEROES } from './heroes.ts';
import {
  createEmptyLedger,
  defaultAccessibilitySettings,
  isChapterUnlocked,
  recordChapterBossVictory,
  recordChapterShardAcquired,
  sanitizeAccessibilitySettings,
  sanitizeBehaviorLedger,
} from './ledger.ts';
import { buildChapterState, MAX_RECORD_TICKS } from './levelData.ts';
import {
  createEmptyCampaignSave,
  mergeCampaignSaves,
  sanitizeCampaignSave,
} from './saveSchema.ts';
import {
  applyGardenChoice,
  isPlatformSolid,
  resetToCheckpoint,
  stepSimulation,
} from './simulation.ts';
import type { ChapterNumber, HeroId, InputSnapshot, SimState, UltraState } from './types.ts';

export interface SingleCheckResult {
  category: string;
  name: string;
  passed: boolean;
  detail: string;
}

export interface DeterminismCheckResult {
  passed: boolean;
  totalPassed: number;
  totalChecks: number;
  durationMs: number;
  checks: SingleCheckResult[];
}

export function emptyInput(): InputSnapshot {
  return {
    left: false,
    right: false,
    up: false,
    down: false,
    jumpHeld: false,
    jumpJustPressed: false,
    abilityHeld: false,
    abilityJustPressed: false,
    attackJustPressed: false,
    secondaryJustPressed: false,
    ultraJustPressed: false,
    recordJustPressed: false,
    dissolveJustPressed: false,
    interactJustPressed: false,
    resetJustPressed: false,
    switchHeroTo: null,
  };
}

/**
 * Full headless 60 Hz deterministic test & regression suite.
 * Runs cleanly without DOM, Canvas, or AudioContext.
 */
export function runHeadlessDeterminismCheck(): DeterminismCheckResult {
  const t0 = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const checks: SingleCheckResult[] = [];
  const add = (category: string, name: string, passed: boolean, detail: string) => {
    checks.push({ category, name, passed, detail });
  };

  // =========================================================================
  // 1. CORE DETERMINISM & ECHO TRACE REGRESSION TESTS
  // =========================================================================
  {
    const runA = buildChapterState(1, 'blitz');
    const runB = buildChapterState(1, 'blitz');
    for (let tick = 0; tick < 120; tick++) {
      const inp = emptyInput();
      inp.right = tick >= 5 && tick < 70;
      inp.jumpJustPressed = tick === 20;
      inp.jumpHeld = tick >= 20 && tick < 35;
      inp.abilityJustPressed = tick === 42;
      inp.attackJustPressed = tick === 55;
      stepSimulation(runA, inp);
      stepSimulation(runB, inp);
    }
    const match =
      runA.player.x === runB.player.x &&
      runA.player.y === runB.player.y &&
      runA.player.vx === runB.player.vx &&
      runA.player.hp === runB.player.hp;
    add(
      'Core',
      '60 Hz Fixed-Step Determinism',
      match,
      match
        ? `Bit-identical coordinates (${runA.player.x.toFixed(2)}, ${runA.player.y.toFixed(2)}) across 120 ticks`
        : 'Coordinate divergence detected'
    );
  }

  // Echo Trace exact recorded-transform playback + Frame-0 BUG-01 regression + 8s auto-release
  {
    const sim = buildChapterState(1, 'blitz');
    for (let i = 0; i < 15; i++) stepSimulation(sim, emptyInput());
    const startRec = emptyInput();
    startRec.recordJustPressed = true;
    stepSimulation(sim, startRec);

    const recordedXs: number[] = [];
    for (let i = 0; i < 30; i++) {
      const m = emptyInput();
      m.right = true;
      stepSimulation(sim, m);
      recordedXs.push(sim.player.x);
    }
    const rel = emptyInput();
    rel.recordJustPressed = true;
    stepSimulation(sim, rel);

    const trace = sim.echoTraces[0];
    const frame0Exact = Boolean(trace && trace.tickIndex === 0 && Math.abs(trace.x - trace.frames[0].x) < 0.0001);
    let exactPlayback = frame0Exact;
    if (trace) {
      for (let k = 1; k <= 15; k++) {
        stepSimulation(sim, emptyInput());
        if (Math.abs(trace.x - trace.frames[k].x) > 0.0001) exactPlayback = false;
      }
    }

    // Verify 8.0s (480 tick) auto-release limit
    const simCap = buildChapterState(1, 'blitz');
    const r = emptyInput();
    r.recordJustPressed = true;
    stepSimulation(simCap, r);
    for (let t = 0; t < MAX_RECORD_TICKS; t++) stepSimulation(simCap, emptyInput());
    const autoReleased = !simCap.isRecording && simCap.echoTraces.length === 1 && simCap.echoTraces[0].frames.length === MAX_RECORD_TICKS;

    add(
      'Echo Trace',
      'Exact Kinematic Transform & 8s Recording Cap (BUG-01)',
      exactPlayback && autoReleased,
      exactPlayback && autoReleased
        ? `Frame-0 exact on release tick, 0.00px drift, auto-released at ${MAX_RECORD_TICKS} ticks (8.0s)`
        : `frame0=${frame0Exact}, playback=${exactPlayback}, autoReleased=${autoReleased}`
    );
  }

  // Dual simultaneous Echoes holding staggered plates + Hero Switch persistence + Sentry bait
  {
    const sim = buildChapterState(1, 'blitz');
    // Place on Plate B2_A (x: 2170)
    sim.player.x = 2188;
    sim.player.prevX = 2188;
    sim.player.y = 504;
    sim.player.prevY = 504;

    const r1 = emptyInput();
    r1.recordJustPressed = true;
    stepSimulation(sim, r1);
    for (let i = 0; i < 40; i++) stepSimulation(sim, emptyInput());
    stepSimulation(sim, r1); // Release Echo 1 on Node alpha

    // Switch hero to Nova & move to Node beta (x: 2510, y: 378)
    const sw = emptyInput();
    sw.switchHeroTo = 'nova';
    stepSimulation(sim, sw);
    sim.player.x = 2515;
    sim.player.prevX = 2515;
    sim.player.y = 378;
    sim.player.prevY = 378;

    stepSimulation(sim, r1); // Start Echo 2
    for (let i = 0; i < 16; i++) stepSimulation(sim, emptyInput());
    stepSimulation(sim, r1); // Release Echo 2 on Node beta

    // Walk player away so ONLY Echo 1 & Echo 2 hold the two plates!
    sim.player.x = 2820;
    sim.player.y = 504;
    for (let i = 0; i < 6; i++) stepSimulation(sim, emptyInput());

    const plateA = sim.plates.find((pl) => pl.id === 'plate_b2_a')!;
    const plateB = sim.plates.find((pl) => pl.id === 'plate_b2_b')!;
    const door2 = sim.doors.find((d) => d.id === 'door_b2')!;
    const dualActive = sim.echoTraces.length === 2 && plateA.pressedByEcho && plateB.pressedByEcho && door2.openAmount > 0.1;

    // Sentry bait test in Section D
    const simSentry = buildChapterState(1, 'blitz');
    simSentry.player.x = 4780;
    simSentry.player.y = 368; // On upper catwalk
    stepSimulation(simSentry, r1);
    for (let i = 0; i < 20; i++) stepSimulation(simSentry, emptyInput());
    stepSimulation(simSentry, r1);
    simSentry.player.x = 4460;
    simSentry.player.y = 504;
    for (let i = 0; i < 10; i++) stepSimulation(simSentry, emptyInput());
    const sentryBaited = simSentry.sentries.some((s) => s.state === 'investigating_echo');

    add(
      'Echo Trace',
      'Dual Simultaneous Echoes, Hero Switch & Sentry Bait',
      dualActive && sentryBaited,
      dualActive && sentryBaited
        ? '2 simultaneous Echoes held Nodes α & β after hero switch; Sentry locked onto Echo duplicate'
        : `dualActive=${dualActive}, sentryBaited=${sentryBaited}`
    );
  }

  // Seam geometry shift, Trace dissolution, Safe Barrier Ejection (BUG-02) & Reset cleanup (BUG-01b)
  {
    const sim = buildChapterState(1, 'blitz');
    sim.player.x = 3390;
    sim.player.prevX = 3390;
    sim.player.y = 504;
    sim.player.prevY = 504;
    const rec = emptyInput();
    rec.recordJustPressed = true;
    stepSimulation(sim, rec);
    for (let i = 0; i < 8; i++) stepSimulation(sim, emptyInput());
    stepSimulation(sim, rec);

    for (let i = 0; i < 24; i++) {
      const m = emptyInput();
      m.right = true;
      stepSimulation(sim, m);
    }
    const seamFlipped = sim.seamState === 'B';
    const traceDissolved = sim.echoTraces.every((t) => t.dissolving || !t.active);

    // Test reset cleanup of stale door hack overrides
    sim.doors[0].hackOverrideTicks = 99;
    sim.seams[0].cooldownTicks = 40;
    resetToCheckpoint(sim, true);
    const cleanReset = sim.doors[0].hackOverrideTicks === 0 && sim.seams[0].cooldownTicks === 0 && sim.echoTraces.length === 0;

    add(
      'Environment',
      'Seam Shift, Trace Dissolution & Reset Cleanup (BUG-01/02)',
      seamFlipped && traceDissolved && cleanReset,
      seamFlipped && traceDissolved && cleanReset
        ? 'Seam shifted A→B, dissolved active trace, and reset cleared stale door/seam timers'
        : `seamFlipped=${seamFlipped}, traceDissolved=${traceDissolved}, cleanReset=${cleanReset}`
    );
  }

  // =========================================================================
  // 2. ALL 5 HEROES — ABILITIES, WEAPONS & COMBAT VERIFICATION
  // =========================================================================
  {
    // BLITZ: Dash + Resonance Blades melee hit + Crescent secondary
    const sim = buildChapterState(1, 'blitz');
    const drone = sim.sentries.find((s) => s.id === 'ch1_drone_a')!;
    const startHp = drone.hp;
    sim.player.x = drone.x - 45;
    sim.player.y = drone.y - 12;
    sim.player.facing = 1;
    const dashInp = emptyInput();
    dashInp.abilityJustPressed = true;
    stepSimulation(sim, dashInp);
    const dashed = sim.player.abilityTimer > 0 && sim.player.vx > 600;
    const atkInp = emptyInput();
    atkInp.attackJustPressed = true;
    stepSimulation(sim, atkInp);
    stepSimulation(sim, emptyInput());
    const meleeHit = drone.hp < startHp;
    add(
      'Heroes',
      'Blitz · Dash & Resonance Blades Combat',
      dashed && meleeHit,
      dashed && meleeHit
        ? `Dash velocity ${Math.round(sim.player.vx)}px/s; Resonance Blade dealt ${startHp - drone.hp} dmg`
        : `dashed=${dashed}, meleeHit=${meleeHit}`
    );
  }

  {
    // NOVA: Flight fuel consumption + ground recharge (BUG-03) + Astral Projector projectile
    const sim = buildChapterState(2, 'nova');
    for (let i = 0; i < 15; i++) stepSimulation(sim, emptyInput());
    const startY = sim.player.y;
    const flyStart = emptyInput();
    flyStart.abilityJustPressed = true;
    flyStart.abilityHeld = true;
    stepSimulation(sim, flyStart);
    for (let i = 0; i < 30; i++) {
      const hold = emptyInput();
      hold.abilityHeld = true;
      stepSimulation(sim, hold);
    }
    const flewUp = sim.player.y < startY - 30;
    const fuelConsumed = sim.player.flightFuel < 90;
    const fire = emptyInput();
    fire.attackJustPressed = true;
    stepSimulation(sim, fire);
    const firedBolt = sim.projectiles.some((pr) => pr.fromPlayer && pr.heroId === 'nova');
    add(
      'Heroes',
      'Nova · Flight Fuel Limits (BUG-03) & Astral Projector',
      flewUp && fuelConsumed && firedBolt,
      flewUp && fuelConsumed && firedBolt
        ? `Lifted ${Math.round(startY - sim.player.y)}px, fuel drained to ${Math.round(sim.player.flightFuel)}%, Astral Bolt fired`
        : `flewUp=${flewUp}, fuel=${sim.player.flightFuel}, fired=${firedBolt}`
    );
  }

  {
    // GRIM: Aegis Shield projectile reflection + counter charge + Aegis Gauntlet
    const sim = buildChapterState(3, 'grim');
    for (let i = 0; i < 10; i++) stepSimulation(sim, emptyInput());
    const sh = emptyInput();
    sh.abilityJustPressed = true;
    sh.abilityHeld = true;
    stepSimulation(sim, sh);
    // Inject an incoming enemy projectile right in front of Grim
    sim.projectiles.push({
      id: 9999,
      fromPlayer: false,
      x: sim.player.x + 14,
      y: sim.player.y + 20,
      prevX: sim.player.x + 28,
      prevY: sim.player.y + 20,
      vx: -280,
      vy: 0,
      radius: 8,
      damage: 20,
      color: '#FB7185',
      life: 40,
      maxLife: 40,
      hitIds: [],
    });
    const hpBefore = sim.player.hp;
    const holdSh = emptyInput();
    holdSh.abilityHeld = true;
    stepSimulation(sim, holdSh);
    const reflected = sim.projectiles.some((pr) => pr.reflected && pr.fromPlayer && pr.vx > 0);
    const zeroDamage = sim.player.hp === hpBefore && sim.player.counterCharged;
    add(
      'Heroes',
      'Grim · Aegis Shield Reflection & Counter Charge',
      reflected && zeroDamage,
      reflected && zeroDamage
        ? 'Blocked projectile at 0 HP loss, reflected bolt back, and armed Counter Charge'
        : `reflected=${reflected}, zeroDamage=${zeroDamage}`
    );
  }

  {
    // ECHO: Veil Sight solidifies Veil platform + Spectral Resonator exposes target
    const sim = buildChapterState(4, 'echo');
    const veilPlat = sim.platforms.find((pl) => pl.kind === 'veil')!;
    const hiddenBefore = !isPlatformSolid(veilPlat, sim);
    const veilInp = emptyInput();
    veilInp.abilityJustPressed = true;
    stepSimulation(sim, veilInp);
    const solidAfter = isPlatformSolid(veilPlat, sim);

    const enemy = sim.sentries[0];
    sim.player.x = enemy.x - 100;
    sim.player.y = enemy.y - 16;
    sim.player.facing = 1;
    const atk = emptyInput();
    atk.attackJustPressed = true;
    stepSimulation(sim, atk);
    for (let i = 0; i < 16; i++) stepSimulation(sim, emptyInput());
    const exposed = enemy.exposedTicks > 0 && enemy.hp < enemy.maxHp;

    add(
      'Heroes',
      'Echo · Veil Sight Solidification & Spectral Expose',
      hiddenBefore && solidAfter && exposed,
      hiddenBefore && solidAfter && exposed
        ? 'Veil platform solidified on activation; Spectral Lance marked enemy EXPOSED (+45% dmg)'
        : `hiddenBefore=${hiddenBefore}, solidAfter=${solidAfter}, exposed=${exposed}`
    );
  }

  {
    // VOLT: Hack stalls nearby sentry + Quantum Disruptor lock-on
    const sim = buildChapterState(5, 'volt');
    const enemy = sim.sentries[0];
    sim.player.x = enemy.x - 110;
    sim.player.y = enemy.y - 10;
    const hackInp = emptyInput();
    hackInp.abilityJustPressed = true;
    stepSimulation(sim, hackInp);
    const stalled = enemy.state === 'hacked' && enemy.hackedTicks >= 200;
    const fire = emptyInput();
    fire.secondaryJustPressed = true;
    stepSimulation(sim, fire);
    const empFired = sim.projectiles.some((pr) => pr.fromPlayer && pr.stunsTarget);
    add(
      'Heroes',
      'Volt · Hack Disruption & Quantum EMP',
      stalled && empFired,
      stalled && empFired
        ? `Hack stalled sentry for ${enemy.hackedTicks} ticks; EMP Disruptor launched`
        : `stalled=${stalled}, empFired=${empFired}`
    );
  }

  // =========================================================================
  // 3. ULTRA ABILITY SYSTEM & DETERMINISTIC COOLDOWN ENFORCEMENT
  // =========================================================================
  {
    const readUltraState = (s: SimState): UltraState => s.player.ultraState;
    const allHeroes: HeroId[] = ['blitz', 'nova', 'grim', 'echo', 'volt'];
    let allUltrasValid = true;
    const failures: string[] = [];
    for (const hid of allHeroes) {
      const sim = buildChapterState(1, hid);
      // Cannot fire when charging (< 100%)
      sim.player.ultraCharge = 50;
      sim.player.ultraState = 'charging';
      const uInp = emptyInput();
      uInp.ultraJustPressed = true;
      stepSimulation(sim, uInp);
      if (readUltraState(sim) === 'active') {
        allUltrasValid = false;
        failures.push(`${hid}:fired_while_charging`);
      }

      // Ready -> Activate -> Active duration -> Enters deterministic ~38s+ cooldown
      sim.player.ultraCharge = 100;
      sim.player.ultraState = 'ready';
      stepSimulation(sim, uInp);
      if (readUltraState(sim) !== 'active' || sim.player.ultraCharge !== 0) {
        allUltrasValid = false;
        failures.push(`${hid}:failed_activate`);
      }

      // Advance past hitstop (4 ticks) + active duration into cooldown
      const dur = HEROES[hid].weapon.ultraDurationTicks + 8;
      for (let t = 0; t < dur; t++) stepSimulation(sim, emptyInput());
      if (readUltraState(sim) !== 'cooldown' || sim.player.ultraCooldownTicks < 2000) {
        allUltrasValid = false;
        failures.push(`${hid}:no_cooldown(${readUltraState(sim)},${sim.player.ultraCooldownTicks})`);
      }

      // Death / Reset MUST NOT bypass Ultra cooldown!
      const cdBefore = sim.player.ultraCooldownTicks;
      resetToCheckpoint(sim, true);
      if (readUltraState(sim) !== 'cooldown' || sim.player.ultraCooldownTicks !== cdBefore) {
        allUltrasValid = false;
        failures.push(`${hid}:reset_bypassed_cd`);
      }

      // Hero switch MUST NOT bypass Ultra cooldown!
      const swInp = emptyInput();
      swInp.switchHeroTo = hid === 'blitz' ? 'nova' : 'blitz';
      stepSimulation(sim, swInp);
      if (readUltraState(sim) !== 'cooldown' || sim.player.ultraCooldownTicks < cdBefore - 2) {
        allUltrasValid = false;
        failures.push(`${hid}:switch_bypassed_cd`);
      }
    }
    add(
      'Ultra System',
      'All 5 Hero Ultras & Anti-Bypass Deterministic Cooldown',
      allUltrasValid,
      allUltrasValid
        ? 'All 5 Ultras activated cleanly, enforced 38–40s tick cooldowns, and survived death/reset/hero-switch without bypass'
        : `Failures: ${failures.join(', ')}`
    );
  }

  // =========================================================================
  // 4. SECTION REWARDS & INVENTORY PROGRESSION
  // =========================================================================
  {
    const sim = buildChapterState(1, 'blitz');
    const bladePickup = sim.collectibles.find((c) => c.id === 'ch1_blade_component')!;
    const corePickup = sim.collectibles.find((c) => c.id === 'ch1_verification_core')!;
    sim.player.x = bladePickup.x - 10;
    sim.player.y = bladePickup.y - 20;
    stepSimulation(sim, emptyInput());
    sim.player.x = corePickup.x - 10;
    sim.player.y = corePickup.y - 20;
    stepSimulation(sim, emptyInput());

    const ok =
      bladePickup.collected &&
      corePickup.collected &&
      sim.player.weaponLevel === 2 &&
      sim.player.verificationCoreReady &&
      sim.inventory.length === 2;
    add(
      'Progression',
      'Section Reward Pickups & Stat Upgrades',
      ok,
      ok
        ? `Collected 2 Chapter I modules -> weaponLevel=${sim.player.weaponLevel}, verificationCoreReady=true`
        : `weaponLevel=${sim.player.weaponLevel}, inv=${sim.inventory.length}`
    );
  }

  // =========================================================================
  // 5. ALL 10 CHAPTERS, MULTI-PHASE BOSSES & SEQUENTIAL UNLOCK INVARIANTS
  // =========================================================================
  {
    let ledger = createEmptyLedger();
    let allTenPassed = true;
    const chapterNotes: string[] = [];

    for (const ch of [1, 2, 3, 4, 5, 6, 7, 8, 9, 10] as ChapterNumber[]) {
      if (!isChapterUnlocked(ledger, ch)) {
        allTenPassed = false;
        break;
      }
      const sim = buildChapterState(ch);
      // Enter boss arena & trigger boss entrance
      sim.player.x = sim.boss.triggerX + 30;
      sim.player.y = 504;
      for (let i = 0; i < 80; i++) stepSimulation(sim, emptyInput());
      const awakened = sim.boss.state !== 'dormant' && sim.boss.state !== 'entrance';

      // Verify Chapter 4 Mirror Phantom has 3 illusion clones exposed by Veil Sight
      if (ch === 4) {
        const has3Clones = sim.boss.clones.length === 3 && sim.boss.clones.filter((c) => c.isReal).length === 1;
        if (!has3Clones) allTenPassed = false;
      }

      // Engage boss via weapons until phase transition & defeat, observing pendingEvents every tick
      let defeatEvents = 0;
      let phaseShiftSeen = false;
      const collectEvents = () => {
        for (const ev of sim.pendingEvents) {
          if (ev.type === 'boss_phase') phaseShiftSeen = true;
          if (ev.type === 'boss_defeat') defeatEvents++;
        }
      };

      for (let step = 0; step < 150 && sim.boss.state !== 'defeated'; step++) {
        sim.boss.shielded = false;
        sim.player.hp = sim.player.maxHp;
        sim.player.x = sim.boss.x - 42;
        sim.player.y = sim.boss.y - 16;
        sim.player.facing = 1;
        sim.player.attackCooldown = 0;
        const atk = emptyInput();
        atk.attackJustPressed = true;
        stepSimulation(sim, atk);
        collectEvents();
        for (let k = 0; k < 6; k++) {
          stepSimulation(sim, emptyInput());
          collectEvents();
        }
      }

      // Extra ticks to verify boss_defeat is NEVER emitted twice (idempotent reward)
      for (let k = 0; k < 10; k++) {
        stepSimulation(sim, emptyInput());
        collectEvents();
      }

      const bossOk = awakened && sim.boss.state === 'defeated' && defeatEvents === 1 && phaseShiftSeen;
      if (!bossOk) allTenPassed = false;
      chapterNotes.push(`Ch${ch}:${sim.boss.archetype}(P${sim.boss.phase},defeat=${defeatEvents})`);

      // Grant boss victory + shard/record in ledger -> unlocks Ch+1
      ledger = recordChapterBossVictory(ledger, ch);
      ledger = recordChapterShardAcquired(ledger, ch);
    }

    const allUnlocked = ledger.unlockedChapters.length === 10 && ledger.shardsCollected.length === 10;
    add(
      'Chapters & Bosses',
      'All 10 Chapters (Act I & II), Multi-Phase Bosses & Unlock Progression',
      allTenPassed && allUnlocked,
      allTenPassed && allUnlocked
        ? `Cleared all 10 chapters (${chapterNotes.slice(5).join(', ')}); 10/10 Shards & Records verified`
        : `allTenPassed=${allTenPassed}, notes=[${chapterNotes.join(', ')}], unlocked=${ledger.unlockedChapters.join(',')}`
    );
  }

  // =========================================================================
  // 6. SAVE CORRUPTION SANITIZATION, TAMPER PROTECTION & CLOUD MERGE
  // =========================================================================
  {
    const tampered = sanitizeBehaviorLedger({
      echoTracesReleased: 'broken_string',
      heroesUsed: ['invalid_hero'],
      unlockedChapters: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10], // Attempting to bypass bosses!
      bossesDefeated: [],
      chosenEnding: 'fake_ending',
    });
    const rejectedBypass =
      tampered.echoTracesReleased === 0 &&
      tampered.heroesUsed[0] === 'blitz' &&
      tampered.unlockedChapters.length === 1 &&
      tampered.unlockedChapters[0] === 1 &&
      !isChapterUnlocked(tampered, 2) &&
      tampered.chosenEnding === null;

    const tamperedCloud = sanitizeCampaignSave({
      currentChapter: 10,
      unlockedChapters: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10],
      bossesDefeated: [],
    });
    const cloudRejected =
      tamperedCloud.currentChapter === 1 &&
      tamperedCloud.unlockedChapters.length === 1;

    const saveA = sanitizeCampaignSave({
      ...createEmptyCampaignSave(),
      saveVersion: 3,
      currentChapter: 4,
      bossesDefeated: [1, 2, 3],
      shardsCollected: [1, 2, 3],
      unlockedAchievements: ['first_echo'],
    });
    const saveB = sanitizeCampaignSave({
      ...createEmptyCampaignSave(),
      saveVersion: 5,
      currentChapter: 7,
      bossesDefeated: [1, 2, 3, 4, 5, 6],
      shardsCollected: [1, 2, 3, 4, 5, 6],
      unlockedAchievements: ['boundary_keeper'],
      chapter9Choices: { garden_choice_1: 'release' },
    });
    const merged = mergeCampaignSaves(saveA, saveB);
    const mergeOk =
      merged.bossesDefeated.length === 6 &&
      merged.unlockedChapters.includes(7) &&
      merged.unlockedAchievements.includes('first_echo') &&
      merged.unlockedAchievements.includes('boundary_keeper') &&
      merged.chapter9Choices.garden_choice_1 === 'release';

    add(
      'Persistence',
      'Save Sanitization, Boss-Bypass Rejection & Non-Destructive Cloud Merge',
      rejectedBypass && cloudRejected && mergeOk,
      rejectedBypass && cloudRejected && mergeOk
        ? 'Rejected unauthorized Chapter 2–10 bypasses in local & cloud saves; non-destructive merge verified'
        : `rejectedBypass=${rejectedBypass}, cloudRejected=${cloudRejected}, mergeOk=${mergeOk}`
    );
  }

  // =========================================================================
  // 7. ACT II SIGNATURE MECHANICS & REAL ACHIEVEMENTS VERIFICATION
  // =========================================================================
  {
    // Ch VI: Silence Field disrupts unshielded Echo vs Resonance Niche protects Echo
    const sim6 = buildChapterState(6, 'echo');
    const field = sim6.silenceFields[0];
    const niche = sim6.resonanceNiches[0];
    let silenceOk = false;
    if (field && niche) {
      // Spawn Echo inside Silence Field outside Niche
      sim6.player.x = field.x + 20;
      sim6.player.y = field.y + field.h - 60;
      const rec = emptyInput();
      rec.recordJustPressed = true;
      stepSimulation(sim6, rec);
      for (let i = 0; i < 6; i++) stepSimulation(sim6, emptyInput());
      stepSimulation(sim6, rec);
      for (let i = 0; i < 40; i++) stepSimulation(sim6, emptyInput());
      const disruptedOutside = sim6.echoTraces.every((t) => t.dissolving || !t.active);

      // Spawn Echo inside Resonance Niche
      sim6.echoTraces = [];
      sim6.player.x = niche.x + 12;
      sim6.player.y = niche.y + niche.h - 52;
      stepSimulation(sim6, rec);
      for (let i = 0; i < 40; i++) stepSimulation(sim6, emptyInput());
      stepSimulation(sim6, rec);
      for (let i = 0; i < 20; i++) stepSimulation(sim6, emptyInput());
      const survivedInNiche = sim6.echoTraces.some((t) => t.active && !t.dissolving && t.shieldedByNiche);
      silenceOk = disruptedOutside && survivedInNiche;
    }

    // Ch VII: Resonance Bell ringing via melee strike
    const sim7 = buildChapterState(7, 'nova');
    const bell = sim7.resonanceBells[0];
    let bellOk = false;
    if (bell) {
      sim7.player.x = bell.x - 42;
      sim7.player.y = bell.y - 24;
      sim7.player.facing = 1;
      const atk = emptyInput();
      atk.attackJustPressed = true;
      stepSimulation(sim7, atk);
      stepSimulation(sim7, emptyInput());
      bellOk = bell.rungTicks > 0;
    }

    // Ch VIII: Perspective Plane Anchor toggle
    const sim8 = buildChapterState(8, 'blitz');
    const anchor = sim8.planeAnchors[0];
    let planeOk = false;
    if (anchor) {
      const before = sim8.player.plane;
      sim8.player.x = anchor.x + 4;
      sim8.player.y = anchor.y + 4;
      const inter = emptyInput();
      inter.interactJustPressed = true;
      stepSimulation(sim8, inter);
      planeOk = sim8.player.plane !== before;
    }

    // Ch IX: Garden Memory Seed choice blooms vine bridge without locking
    const sim9 = buildChapterState(9, 'grim');
    const choiceSeed = sim9.memorySeeds.find((s) => Boolean(s.choiceId));
    let gardenOk = false;
    if (choiceSeed) {
      const applied = applyGardenChoice(sim9, choiceSeed.id, 'preserve');
      const vineGrown = sim9.platforms.some(
        (p) => p.kind === 'growth' && p.growthSeedId === choiceSeed.id && p.grown
      );
      gardenOk = applied && choiceSeed.bloomed && vineGrown;
    }

    // Achievements evaluation check
    let achLedger = createEmptyLedger();
    achLedger.echoTracesReleased = 2;
    achLedger = recordChapterBossVictory(achLedger, 6);
    const achEval = evaluateAchievements(achLedger);
    const achOk =
      achEval.unlockedIds.includes('first_echo') &&
      achEval.unlockedIds.includes('boundary_keeper');

    add(
      'Act II & Retention',
      'Silence/Niche, Harmonic Bells, Perspective Planes, Memory Garden & Achievements',
      silenceOk && bellOk && planeOk && gardenOk && achOk,
      silenceOk && bellOk && planeOk && gardenOk && achOk
        ? 'Verified Ch VI Silence/Niche, Ch VII Bell strike, Ch VIII Plane shift, Ch IX Garden bloom, and Achievements'
        : `silence=${silenceOk}, bell=${bellOk}, plane=${planeOk}, garden=${gardenOk}, ach=${achOk}`
    );
  }

  // =========================================================================
  // 8. AUDIO DEFAULTS, CHANNEL SETTINGS & DYNAMIC MUSIC STATE TRANSITIONS
  // =========================================================================
  {
    const def = defaultAccessibilitySettings();
    const clamped = sanitizeAccessibilitySettings({
      masterVolume: 2.5,
      musicVolume: -0.4,
      sfxVolume: 0.75,
      muted: false,
    });
    const defaultsOk =
      def.masterVolume === 0.9 &&
      def.musicVolume === 0.8 &&
      def.sfxVolume === 0.95 &&
      !def.muted &&
      clamped.masterVolume === 1 &&
      clamped.musicVolume === 0 &&
      clamped.sfxVolume === 0.75;

    const sim = buildChapterState(1, 'blitz');
    stepSimulation(sim, emptyInput());
    const expState = sim.musicState;
    // Start recording Echo -> transitions to puzzle music state
    const rec = emptyInput();
    rec.recordJustPressed = true;
    stepSimulation(sim, rec);
    const puzzleState = sim.musicState;
    // Move near sentry -> transitions to combat music state
    const s0 = sim.sentries[0];
    sim.player.x = s0.x - 160;
    sim.player.y = s0.y - 20;
    stepSimulation(sim, emptyInput());
    const combatState = sim.musicState;

    const musicOk = expState === 'exploration' && puzzleState === 'puzzle' && combatState === 'combat';
    add(
      'Audio & Music',
      'Calibrated Default Volumes (90/80/95) & Music State Transitions',
      defaultsOk && musicOk,
      defaultsOk && musicOk
        ? `Defaults 90%/80%/95% verified; music states transitioned ${expState} → ${puzzleState} → ${combatState}`
        : `defaultsOk=${defaultsOk}, states=${expState}/${puzzleState}/${combatState}`
    );
  }

  const t1 = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const totalPassed = checks.filter((c) => c.passed).length;

  return {
    passed: totalPassed === checks.length,
    totalPassed,
    totalChecks: checks.length,
    durationMs: Math.round((t1 - t0) * 100) / 100,
    checks,
  };
}
