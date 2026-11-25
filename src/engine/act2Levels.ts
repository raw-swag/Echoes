import { CHAPTERS } from './heroes.ts';
import type {
  ArchiveTerminal,
  BossArchetype,
  BossPylon,
  ChapterBoss,
  ChapterNumber,
  Checkpoint,
  CollectibleItem,
  DiegeticCue,
  Door,
  FivefoldSeal,
  HeroId,
  MemorySeed,
  MemorySentry,
  NeuralShardEntity,
  PlaneAnchor,
  Platform,
  PlayerEntity,
  PressurePlate,
  RealmTheme,
  ResonanceBell,
  ResonanceNiche,
  SeamGlyph,
  SectionDefinition,
  SilenceField,
  SimState,
  TidalZone,
} from './types.ts';

const GROUND_Y = 550;
const WORLD_HEIGHT = 720;
const MAX_RECORD_TICKS = 480;

function makePlatform(
  id: string,
  x: number,
  y: number,
  w: number,
  h: number,
  seamState: Platform['seamState'] = 'both',
  kind: Platform['kind'] = 'solid',
  extra?: Partial<Platform>
): Platform {
  return {
    id,
    x,
    y,
    w,
    h,
    seamState,
    plane: 'both',
    kind,
    crumbleTimer: 0,
    crumbleBroken: false,
    crumbleRespawnTimer: 0,
    baseX: x,
    baseY: y,
    prevX: x,
    prevY: y,
    ...extra,
  };
}

function makeSentry(
  id: string,
  kind: MemorySentry['kind'],
  x: number,
  y: number,
  patrolMinX: number,
  patrolMaxX: number,
  hp: number,
  extra?: Partial<MemorySentry>
): MemorySentry {
  return {
    id,
    kind,
    x,
    y,
    prevX: x,
    prevY: y,
    baseX: x,
    baseY: y,
    patrolMinX,
    patrolMaxX,
    facing: -1,
    hp,
    maxHp: hp,
    state: 'patrol',
    alertMeter: 0,
    hackedTicks: 0,
    staggerTicks: 0,
    exposedTicks: 0,
    fireCooldown: 70,
    windupTicks: 0,
    hitFlash: 0,
    targetX: x,
    targetY: y,
    visionRange: kind === 'turret' ? 310 : 255,
    visionAngle: Math.PI,
    targetEchoId: null,
    plane: 'both',
    silencesEcho: kind === 'index_shade',
    ...extra,
  };
}

function createAct2Player(heroId: HeroId, spawnX: number, spawnY: number): PlayerEntity {
  return {
    x: spawnX,
    y: spawnY,
    prevX: spawnX,
    prevY: spawnY,
    vx: 0,
    vy: 0,
    w: 28,
    h: 46,
    facing: 1,
    grounded: false,
    inWater: false,
    inSilenceField: false,
    inNiche: false,
    plane: 'near',
    coyoteTicks: 0,
    jumpBufferTicks: 0,
    heroId,
    anim: 'idle',
    hp: 115,
    maxHp: 115,
    shieldCharges: 2,
    maxShieldCharges: 2,
    counterCharged: false,
    weaponLevel: 2,
    echoAnchorLevel: 1,
    disruptionLevel: 1,
    verificationCoreReady: false,
    flightFuel: 100,
    abilityTimer: 0,
    abilityCooldown: 0,
    attackCooldown: 0,
    secondaryCooldown: 0,
    comboStep: 0,
    comboResetTicks: 0,
    ultraCharge: 45,
    ultraState: 'charging',
    ultraActiveTicks: 0,
    ultraCooldownTicks: 0,
    ultraMaxCooldownTicks: 2280,
    invulnTicks: 0,
    hitFlashTicks: 0,
    squashX: 1,
    squashY: 1,
    dashAfterimages: [],
  };
}

export function buildAct2Chapter(
  chapter: 6 | 7 | 8 | 9 | 10,
  initialHero?: HeroId,
  challengeMode = false,
  combatAssist = false
): SimState {
  const meta = CHAPTERS.find((c) => c.number === chapter) ?? CHAPTERS[5];
  const heroId: HeroId = initialHero ?? meta.heroId;
  const worldWidth = 5450;
  const hpMult = challengeMode ? 1.28 : 1.0;

  const sections: SectionDefinition[] = [
    {
      id: 'A',
      code: `${meta.code} · A`,
      title: meta.levelName,
      subtitle: meta.emotion,
      spawnX: 110,
      spawnY: GROUND_Y - 46,
      startX: 0,
    },
    {
      id: 'B1',
      code: `${meta.code} · B`,
      title:
        chapter === 6
          ? 'Silence Vault'
          : chapter === 7
            ? 'Tidal Nave'
            : chapter === 8
              ? 'Dual-Plane Span'
              : chapter === 9
                ? 'Conservatory Walk'
                : 'Fivefold Threshold',
      subtitle: meta.mechanicSummary,
      spawnX: 1210,
      spawnY: GROUND_Y - 46,
      startX: 1140,
    },
    {
      id: 'C',
      code: `${meta.code} · C`,
      title:
        chapter === 6
          ? 'Shelf of Release Seals'
          : chapter === 7
            ? 'Resonance Belfry'
            : chapter === 8
              ? 'Shifting Compass'
              : chapter === 9
                ? 'Unsent Alcoves'
                : 'Verification Gauntlet',
      subtitle: challengeMode ? 'Challenge Mode · Elevated Threat' : 'Coordinate Echoes & Realm Mechanics',
      spawnX: 2350,
      spawnY: GROUND_Y - 46,
      startX: 2280,
    },
    {
      id: 'E',
      code: `${meta.code} · D`,
      title: `${meta.bossName} Chamber`,
      subtitle: meta.bossTitle,
      spawnX: 3630,
      spawnY: GROUND_Y - 46,
      startX: 3560,
    },
    {
      id: 'G',
      code: `${meta.code} · E`,
      title: meta.shardName,
      subtitle: chapter === 10 ? 'Final Convergence Unlocked' : 'Record Stabilized',
      spawnX: 4920,
      spawnY: GROUND_Y - 46,
      startX: 4860,
    },
  ];

  // Shared solid spine across the 5450px chapter
  const platforms: Platform[] = [
    makePlatform(`ch${chapter}_left_wall`, 0, 0, 76, 720),
    // Section A (0..1140)
    makePlatform(`ch${chapter}_a_floor_1`, 0, GROUND_Y, 520, 190),
    makePlatform(`ch${chapter}_a_step_1`, 360, 476, 125, 22),
    makePlatform(`ch${chapter}_a_mid`, 585, 468, 165, 22, 'both', chapter === 8 ? 'solid' : 'moving', chapter === 8 ? { plane: 'near' } : { moveAmpX: 48, moveSpeed: 0.028 }),
    makePlatform(`ch${chapter}_a_floor_2`, 810, GROUND_Y, 370, 190),
    // Section B1 (1140..2280)
    makePlatform(`ch${chapter}_b_floor_1`, 1140, GROUND_Y, 1140, 190),
    makePlatform(`ch${chapter}_b_ledge_1`, 1320, 456, 175, 22),
    makePlatform(`ch${chapter}_b_ledge_2`, 1605, 396, 210, 22, 'both', chapter === 6 ? 'solid' : 'solid'),
    makePlatform(`ch${chapter}_b_header`, 2160, 0, 60, 380),
    // Section C (2280..3560)
    makePlatform(`ch${chapter}_c_floor_l`, 2280, GROUND_Y, 430, 190),
    makePlatform(`ch${chapter}_c_floor_r`, 3120, GROUND_Y, 460, 190),
    makePlatform(`ch${chapter}_c_header`, 3460, 0, 60, 380),
    // Section E Boss Arena (3560..4860)
    makePlatform(`ch${chapter}_e_floor`, 3560, GROUND_Y, 1300, 190),
    makePlatform(`ch${chapter}_e_plat_l`, 3740, 444, 150, 22),
    makePlatform(`ch${chapter}_e_plat_mid`, 4085, 382, 230, 22),
    makePlatform(`ch${chapter}_e_plat_r`, 4470, 444, 150, 22),
    makePlatform(`ch${chapter}_e_header`, 4760, 0, 60, 380),
    // Section G Sanctuary (4860..5450)
    makePlatform(`ch${chapter}_g_floor`, 4860, GROUND_Y, 620, 190),
    makePlatform(`ch${chapter}_right_wall`, worldWidth - 76, 0, 76, 720),
  ];

  const plates: PressurePlate[] = [];
  const doors: Door[] = [
    {
      id: `ch${chapter}_door_arena_in`,
      x: 3560,
      y: 380,
      w: 24,
      h: 170,
      requiredPlateIds: [],
      openAmount: 1,
      prevOpenAmount: 1,
      hackOverrideTicks: 0,
      arenaGate: true,
    },
    {
      id: `ch${chapter}_door_boss_exit`,
      x: 4778,
      y: 380,
      w: 26,
      h: 170,
      requiredPlateIds: [],
      openAmount: 0,
      prevOpenAmount: 0,
      hackOverrideTicks: 0,
      lockedByBoss: true,
    },
  ];
  const seams: SeamGlyph[] = [];
  const silenceFields: SilenceField[] = [];
  const resonanceNiches: ResonanceNiche[] = [];
  const tidalZones: TidalZone[] = [];
  const resonanceBells: ResonanceBell[] = [];
  const planeAnchors: PlaneAnchor[] = [];
  const memorySeeds: MemorySeed[] = [];
  const fivefoldSeals: FivefoldSeal[] = [];
  const sentries: MemorySentry[] = [];
  const collectibles: CollectibleItem[] = [];
  const cues: DiegeticCue[] = [];

  // =========================================================================
  // CHAPTER-SPECIFIC ACT II MECHANICS & PUZZLE TOPOLOGY
  // =========================================================================

  if (chapter === 6) {
    // CHAPTER VI — THE QUIET STACKS (Silence Fields, Resonance Niches, Index Shades)
    platforms.push(
      makePlatform('ch6_c_mid', 2740, 480, 340, 24),
      makePlatform('ch6_c_veil_secret_1', 2600, 392, 110, 18, 'both', 'veil'),
      makePlatform('ch6_c_veil_secret_2', 2765, 326, 150, 18, 'both', 'veil')
    );

    silenceFields.push(
      { id: 'sf_b1', x: 1460, y: 260, w: 460, h: 290, active: true, label: 'SILENCE FIELD' },
      { id: 'sf_c1', x: 2640, y: 240, w: 540, h: 310, active: true, pulsePeriodTicks: 300, pulseOffsetTicks: 0, label: 'PULSING SILENCE' },
      { id: 'sf_boss', x: 4040, y: 220, w: 320, h: 330, active: true, pulsePeriodTicks: 360, pulseOffsetTicks: 120, label: 'WARDEN SILENCE' }
    );

    resonanceNiches.push(
      { id: 'rn_b1', x: 1625, y: 314, w: 165, h: 82, label: 'RESONANCE NICHE' },
      { id: 'rn_c1', x: 2810, y: 396, w: 185, h: 84, label: 'RESONANCE NICHE' },
      { id: 'rn_boss_l', x: 3730, y: 364, w: 170, h: 80, label: 'NICHE A' },
      { id: 'rn_boss_r', x: 4460, y: 364, w: 170, h: 80, label: 'NICHE B' }
    );

    plates.push(
      {
        id: 'ch6_plate_b1',
        x: 1675,
        y: 386,
        w: 66,
        h: 10,
        pressed: false,
        pressedByEcho: false,
        label: 'NICHE SEAL',
        circuitPath: [{ x: 1708, y: 396 }, { x: 2178, y: 396 }, { x: 2178, y: 465 }],
      },
      {
        id: 'ch6_plate_c1',
        x: 2875,
        y: 470,
        w: 66,
        h: 10,
        pressed: false,
        pressedByEcho: false,
        label: 'INDEX RELAY',
        circuitPath: [{ x: 2908, y: 480 }, { x: 3478, y: 480 }],
      }
    );

    doors.push(
      {
        id: 'ch6_door_b1',
        x: 2178,
        y: 380,
        w: 24,
        h: 170,
        requiredPlateIds: ['ch6_plate_b1'],
        openAmount: 0,
        prevOpenAmount: 0,
        hackOverrideTicks: 0,
      },
      {
        id: 'ch6_door_c1',
        x: 3478,
        y: 380,
        w: 24,
        h: 170,
        requiredPlateIds: ['ch6_plate_c1'],
        openAmount: 0,
        prevOpenAmount: 0,
        hackOverrideTicks: 0,
      }
    );

    sentries.push(
      makeSentry('ch6_shade_1', 'index_shade', 1940, 488, 1830, 2110, Math.round(62 * hpMult)),
      makeSentry('ch6_shade_2', 'index_shade', 3240, 488, 3140, 3420, Math.round(68 * hpMult)),
      makeSentry('ch6_drone_1', 'drone', 2520, 420, 2360, 2660, Math.round(52 * hpMult))
    );

    collectibles.push(
      { id: 'ch6_silver_stylus', chapter: 6, section: 'A', x: 960, y: GROUND_Y - 34, name: 'Silver Index Stylus', description: 'Upgrades weapon resonance (+5 DMG) inside Silence Fields.', category: 'weapon_upgrade', collected: false, bobPhase: 0 },
      { id: 'ch6_niche_resonator', chapter: 6, section: 'B1', x: 1405, y: 422, name: 'Niche Resonator', description: 'Extends Echo stability and +20% Ultra charge.', category: 'echo_module', collected: false, bobPhase: 1.4 },
      { id: 'ch6_secret_margin_note', chapter: 6, section: 'C', x: 2840, y: 292, name: 'Unindexed Margin Note', description: 'Hidden Archive Relic revealing the purpose of Resonance Niches.', category: 'secret_relic', archiveEntryId: 'secret_ch6_niche', optional: true, collected: false, bobPhase: 2.3 },
      { id: 'ch6_consent_key', chapter: 6, section: 'E', x: 3655, y: GROUND_Y - 34, name: 'Seal of Consent', description: '+20 Max HP, full heal, and speeds Index Warden Pylon Overload.', category: 'boss_key', collected: false, bobPhase: 3.1 }
    );

    cues.push(
      { id: 'ch6_cue_1', x: 260, y: 424, text: 'CHAPTER VI · THE QUIET STACKS', subtext: 'SILENCE FIELDS DISSOLVE UNSHIELDED ECHOES · USE RESONANCE NICHES' },
      { id: 'ch6_cue_2', x: 1705, y: 288, text: 'RESONANCE NICHE PROTECTS YOUR ECHO', subtext: 'RECORD INSIDE THE CYAN ALCOVE TO HOLD THE SEAL' },
      { id: 'ch6_cue_3', x: 2840, y: 256, text: 'VEIL LEDGE · HIDDEN RELIC', subtext: 'ECHO VEIL SIGHT REVEALS THE UPPER STACKS', veilOnly: true },
      { id: 'ch6_cue_boss', x: 4190, y: 295, text: 'THE INDEX WARDEN · KEEPER OF RELEASE SEALS', subtext: 'ANCHOR ECHO IN NICHE A & STAND IN NICHE B TO SHATTER ITS SEAL' }
    );
  } else if (chapter === 7) {
    // CHAPTER VII — THE DROWNED CHOIR (Tidal Zones, Water Currents, Resonance Bells)
    platforms.push(
      makePlatform('ch7_c_bridge_1', 2730, 494, 155, 22, 'both', 'solid'),
      makePlatform('ch7_c_bridge_2', 2920, 446, 165, 22, 'both', 'solid'),
      makePlatform('ch7_b_bell_ledge', 1880, 452, 165, 22)
    );

    tidalZones.push(
      { id: 'tide_b1', x: 1180, w: 980, minSurfaceY: 420, maxSurfaceY: 542, currentSurfaceY: 500, periodTicks: 340, phaseOffset: 0, currentForceX: 75 },
      { id: 'tide_c1', x: 2340, w: 1120, minSurfaceY: 410, maxSurfaceY: 545, currentSurfaceY: 485, periodTicks: 300, phaseOffset: 1.5, currentForceX: -85 },
      { id: 'tide_boss', x: 3620, w: 1140, minSurfaceY: 446, maxSurfaceY: 548, currentSurfaceY: 515, periodTicks: 360, phaseOffset: 0.7, currentForceX: 60 }
    );

    resonanceBells.push(
      { id: 'bell_b1', x: 1710, y: 340, radius: 26, frequencyHz: 329.63, orderIndex: 1, rungTicks: 0, maxRingTicks: 360, waveRadius: 0, label: 'BELL I · E4' },
      { id: 'bell_b2', x: 1965, y: 394, radius: 26, frequencyHz: 440.0, orderIndex: 2, rungTicks: 0, maxRingTicks: 360, waveRadius: 0, label: 'BELL II · A4' },
      { id: 'bell_c1', x: 2805, y: 422, radius: 26, frequencyHz: 392.0, orderIndex: 1, rungTicks: 0, maxRingTicks: 360, waveRadius: 0, label: 'CHOIR I · G4' },
      { id: 'bell_c2', x: 3000, y: 374, radius: 26, frequencyHz: 523.25, orderIndex: 2, rungTicks: 0, maxRingTicks: 360, waveRadius: 0, label: 'CHOIR II · C5' },
      { id: 'bell_boss_l', x: 3815, y: 386, radius: 24, frequencyHz: 440.0, orderIndex: 1, rungTicks: 0, maxRingTicks: 300, waveRadius: 0, label: 'HARMONIC L' },
      { id: 'bell_boss_r', x: 4545, y: 386, radius: 24, frequencyHz: 554.37, orderIndex: 2, rungTicks: 0, maxRingTicks: 300, waveRadius: 0, label: 'HARMONIC R' }
    );

    doors.push(
      {
        id: 'ch7_door_b1',
        x: 2178,
        y: 380,
        w: 24,
        h: 170,
        requiredPlateIds: [],
        requiredBellIds: ['bell_b1', 'bell_b2'],
        openAmount: 0,
        prevOpenAmount: 0,
        hackOverrideTicks: 0,
      },
      {
        id: 'ch7_door_c1',
        x: 3478,
        y: 380,
        w: 24,
        h: 170,
        requiredPlateIds: [],
        requiredBellIds: ['bell_c1', 'bell_c2'],
        openAmount: 0,
        prevOpenAmount: 0,
        hackOverrideTicks: 0,
      }
    );

    sentries.push(
      makeSentry('ch7_wisp_1', 'choir_wisp', 1520, 410, 1340, 1780, Math.round(58 * hpMult)),
      makeSentry('ch7_wisp_2', 'choir_wisp', 3260, 430, 3140, 3420, Math.round(64 * hpMult)),
      makeSentry('ch7_turret_1', 'turret', 2620, 492, 2620, 2620, Math.round(56 * hpMult))
    );

    collectibles.push(
      { id: 'ch7_tuning_crest', chapter: 7, section: 'A', x: 960, y: GROUND_Y - 34, name: 'Choir Tuning Crest', description: 'Upgrades harmonic weapon output (+5 DMG).', category: 'weapon_upgrade', collected: false, bobPhase: 0 },
      { id: 'ch7_tidal_capacitor', chapter: 7, section: 'B1', x: 1405, y: 422, name: 'Tidal Capacitor', description: '+1 Shield Charge and full flight/buoyancy restoration.', category: 'phase_capacitor', collected: false, bobPhase: 1.3 },
      { id: 'ch7_drowned_aria', chapter: 7, section: 'C', x: 3000, y: 412, name: 'Drowned Aria Core', description: '+45% Ultra Charge & unlocks acoustic choir log.', category: 'ultra_fragment', archiveEntryId: 'audio_ch7_bell', collected: false, bobPhase: 2.2 },
      { id: 'ch7_choir_key', chapter: 7, section: 'E', x: 3655, y: GROUND_Y - 34, name: 'Resonance Diapason', description: '+20 Max HP, full heal, and amplifies Choir Engine overload.', category: 'boss_key', collected: false, bobPhase: 3.1 }
    );

    cues.push(
      { id: 'ch7_cue_1', x: 260, y: 424, text: 'CHAPTER VII · THE DROWNED CHOIR', subtext: 'STRIKE RESONANCE BELLS (Z/X) · TIDES LIFT AND DRIFT YOUR PATH' },
      { id: 'ch7_cue_2', x: 1840, y: 310, text: 'RING BOTH BELLS TOGETHER USING AN ECHO OR FAST STRIKES', subtext: 'VISUAL SOUNDWAVES SHOW ACTIVE RESONANCE' },
      { id: 'ch7_cue_boss', x: 4190, y: 295, text: 'THE CHOIR ENGINE · HARMONIC GRIEF AUTOMATON', subtext: 'RING HARMONIC BELLS OR SYNC PYLONS TO SILENCE ITS SHIELD' }
    );
  } else if (chapter === 8) {
    // CHAPTER VIII — THE UNWRITTEN ATLAS (Perspective Lanes Near/Far + Plane Anchors)
    platforms.push(
      makePlatform('ch8_b_near_1', 1480, 488, 175, 22, 'both', 'solid', { plane: 'near' }),
      makePlatform('ch8_b_far_1', 1730, 424, 190, 22, 'both', 'solid', { plane: 'far' }),
      makePlatform('ch8_c_near_gap', 2740, 492, 165, 22, 'both', 'solid', { plane: 'near' }),
      makePlatform('ch8_c_far_gap', 2925, 456, 175, 22, 'both', 'solid', { plane: 'far' })
    );

    planeAnchors.push(
      { id: 'pa_b1', x: 1365, y: 404, w: 46, h: 52, cooldownTicks: 0, stabilizedByEcho: false, label: 'PLANE ANCHOR [F]' },
      { id: 'pa_c1', x: 2595, y: 498, w: 46, h: 52, cooldownTicks: 0, stabilizedByEcho: false, label: 'PLANE ANCHOR [F]' },
      { id: 'pa_boss', x: 4175, y: 330, w: 46, h: 52, cooldownTicks: 0, stabilizedByEcho: false, label: 'ATLAS ANCHOR' }
    );

    plates.push(
      {
        id: 'ch8_plate_b1',
        x: 1800,
        y: 414,
        w: 66,
        h: 10,
        pressed: false,
        pressedByEcho: false,
        plane: 'far',
        label: 'FAR RELAY',
        circuitPath: [{ x: 1833, y: 424 }, { x: 2178, y: 424 }],
      },
      {
        id: 'ch8_plate_c1',
        x: 3255,
        y: GROUND_Y - 10,
        w: 66,
        h: 10,
        pressed: false,
        pressedByEcho: false,
        label: 'COMPASS LOCK',
        circuitPath: [{ x: 3288, y: GROUND_Y }, { x: 3478, y: 465 }],
      }
    );

    doors.push(
      {
        id: 'ch8_door_b1',
        x: 2178,
        y: 380,
        w: 24,
        h: 170,
        requiredPlateIds: ['ch8_plate_b1'],
        openAmount: 0,
        prevOpenAmount: 0,
        hackOverrideTicks: 0,
      },
      {
        id: 'ch8_door_c1',
        x: 3478,
        y: 380,
        w: 24,
        h: 170,
        requiredPlateIds: ['ch8_plate_c1'],
        openAmount: 0,
        prevOpenAmount: 0,
        hackOverrideTicks: 0,
      }
    );

    sentries.push(
      makeSentry('ch8_stalker_1', 'atlas_stalker', 1980, 488, 1840, 2120, Math.round(64 * hpMult)),
      makeSentry('ch8_stalker_2', 'atlas_stalker', 3290, 488, 3160, 3420, Math.round(70 * hpMult)),
      makeSentry('ch8_drone_1', 'drone', 2840, 360, 2680, 3050, Math.round(56 * hpMult))
    );

    collectibles.push(
      { id: 'ch8_sextant_edge', chapter: 8, section: 'A', x: 960, y: GROUND_Y - 34, name: 'Fractured Sextant', description: 'Upgrades blade & kinetic strike damage (+5 DMG).', category: 'weapon_upgrade', collected: false, bobPhase: 0 },
      { id: 'ch8_compass_anchor', chapter: 8, section: 'B1', x: 1795, y: 388, name: 'Plane Stabilizer', description: 'Strengthens Echo Plane Anchor stabilization & +20% Ultra.', category: 'echo_module', collected: false, bobPhase: 1.5 },
      { id: 'ch8_atlas_cell', chapter: 8, section: 'C', x: 3005, y: 422, name: 'Unwritten Bearing', description: 'Restores +35 HP and +1 Shield Charge.', category: 'health_cell', collected: false, bobPhase: 2.3 },
      { id: 'ch8_atlas_key', chapter: 8, section: 'E', x: 3655, y: GROUND_Y - 34, name: 'True North Core', description: '+20 Max HP, full heal, and counters Atlas Eater rotations.', category: 'boss_key', collected: false, bobPhase: 3.1 }
    );

    cues.push(
      { id: 'ch8_cue_1', x: 260, y: 424, text: 'CHAPTER VIII · THE UNWRITTEN ATLAS', subtext: 'TOUCH OR PRESS [F] AT PLANE ANCHORS TO SHIFT NEAR ↔ FAR LANES' },
      { id: 'ch8_cue_2', x: 1410, y: 344, text: 'LEAVE AN ECHO ON A PLANE ANCHOR TO STABILIZE BOTH PLANES', subtext: 'SOLIDIFIES NEAR & FAR BRIDGES SIMULTANEOUSLY' },
      { id: 'ch8_cue_boss', x: 4190, y: 295, text: 'THE ATLAS EATER · DEVOURER OF PATHS', subtext: 'WATCH ROTATION WARNINGS · SYNC PYLONS WITH YOUR ECHO' }
    );
  } else if (chapter === 9) {
    // CHAPTER IX — THE GARDEN OF UNSENT THINGS (Memory Seeds, Vine Bridges, Preserve vs. Release)
    platforms.push(
      makePlatform('ch9_growth_b1', 1825, 456, 230, 20, 'both', 'growth', { growthSeedId: 'seed_b1', grown: false }),
      makePlatform('ch9_growth_c1', 2745, 492, 345, 22, 'both', 'growth', { growthSeedId: 'seed_c1', grown: false }),
      makePlatform('ch9_growth_boss', 3925, 412, 130, 18, 'both', 'growth', { growthSeedId: 'seed_boss', grown: false })
    );

    memorySeeds.push(
      {
        id: 'seed_b1',
        x: 1685,
        y: 382,
        bloomed: false,
        bloomProgress: 0,
        growthType: 'bridge',
        choiceId: 'unsent_letter_winter',
        choicePrompt: 'Unsent Winter Letter — [F] Preserve Memory or [G] Release Gently',
        chosenAction: null,
        label: 'MEMORY SEED · BRIDGE',
      },
      {
        id: 'seed_c1',
        x: 2645,
        y: 534,
        bloomed: false,
        bloomProgress: 0,
        growthType: 'bridge',
        choiceId: 'unsent_promise_harbor',
        choicePrompt: 'Unsent Harbor Promise — [F] Preserve Memory or [G] Release Gently',
        chosenAction: null,
        label: 'MEMORY SEED · VINE SPAN',
      },
      {
        id: 'seed_boss',
        x: 4195,
        y: 368,
        bloomed: false,
        bloomProgress: 0,
        growthType: 'shield_bloom',
        label: 'BLOOM SHIELD',
      }
    );

    doors.push(
      {
        id: 'ch9_door_b1',
        x: 2178,
        y: 380,
        w: 24,
        h: 170,
        requiredPlateIds: [],
        requiredSeedIds: ['seed_b1'],
        openAmount: 0,
        prevOpenAmount: 0,
        hackOverrideTicks: 0,
      },
      {
        id: 'ch9_door_c1',
        x: 3478,
        y: 380,
        w: 24,
        h: 170,
        requiredPlateIds: [],
        requiredSeedIds: ['seed_c1'],
        openAmount: 0,
        prevOpenAmount: 0,
        hackOverrideTicks: 0,
      }
    );

    sentries.push(
      makeSentry('ch9_thorn_1', 'thorn_sentinel', 1940, 488, 1800, 2110, Math.round(66 * hpMult)),
      makeSentry('ch9_thorn_2', 'thorn_sentinel', 3250, 488, 3140, 3420, Math.round(72 * hpMult)),
      makeSentry('ch9_wisp_1', 'choir_wisp', 2520, 412, 2360, 2660, Math.round(58 * hpMult))
    );

    collectibles.push(
      { id: 'ch9_amber_petal', chapter: 9, section: 'A', x: 960, y: GROUND_Y - 34, name: 'Amber Petal Edge', description: 'Upgrades weapon strike power (+5 DMG).', category: 'weapon_upgrade', collected: false, bobPhase: 0 },
      { id: 'ch9_living_root', chapter: 9, section: 'B1', x: 1405, y: 422, name: 'Living Root Aegis', description: '+1 Max Shield Charge and rapid shield recovery.', category: 'phase_capacitor', collected: false, bobPhase: 1.4 },
      { id: 'ch9_unsent_spool', chapter: 9, section: 'C', x: 2910, y: 454, name: 'Conservatory Spool', description: '+45% Ultra Charge & unlocks Unsent Letters audio log.', category: 'ultra_fragment', archiveEntryId: 'audio_ch9_letters', collected: false, bobPhase: 2.3 },
      { id: 'ch9_garden_key', chapter: 9, section: 'E', x: 3655, y: GROUND_Y - 34, name: 'Seed of Acceptance', description: '+20 Max HP, full heal, and weakens The Gardener’s thorn barrier.', category: 'boss_key', collected: false, bobPhase: 3.1 }
    );

    cues.push(
      { id: 'ch9_cue_1', x: 260, y: 424, text: 'CHAPTER IX · THE GARDEN OF UNSENT THINGS', subtext: 'BLOOM MEMORY SEEDS ([F] OR STRIKE) TO GROW VINE BRIDGES' },
      { id: 'ch9_cue_2', x: 1685, y: 318, text: 'MEMORY SEED · CHOOSE [F] PRESERVE OR [G] RELEASE', subtext: 'NEITHER CHOICE LOCKS YOU OUT — BOTH SHAPE THE GARDEN' },
      { id: 'ch9_cue_boss', x: 4190, y: 295, text: 'THE GARDENER · CUSTODIAN OF LIVING MEMORY', subtext: 'BLOOM THE CENTRAL SEED & SYNC PYLONS WITH YOUR ECHO' }
    );
  } else {
    // CHAPTER X — THE BOUNDARY ENGINE (Fivefold Synchronization + 3-Phase Final Boss: Prime Echo)
    platforms.push(
      makePlatform('ch10_c_bridge_a', 2740, 492, 175, 22, 'A'),
      makePlatform('ch10_c_bridge_b', 2925, 456, 175, 22, 'B'),
      makePlatform('ch10_c_veil_top', 2815, 368, 170, 18, 'both', 'veil')
    );

    seams.push({ id: 'ch10_seam_c', x: 2645, y: GROUND_Y - 56, w: 36, h: 56, cooldownTicks: 0, pulse: 0 });

    // Fivefold Synchronization Seals across Sections B1, C, and E!
    fivefoldSeals.push(
      { id: 'seal_blitz', heroId: 'blitz', x: 1410, y: 410, w: 54, h: 46, activated: false, activatedByEcho: false, label: 'I · BLITZ (DASH)' },
      { id: 'seal_nova', heroId: 'nova', x: 1700, y: 350, w: 54, h: 46, activated: false, activatedByEcho: false, label: 'II · NOVA (FLIGHT)' },
      { id: 'seal_grim', heroId: 'grim', x: 2475, y: 504, w: 54, h: 46, activated: false, activatedByEcho: false, label: 'III · GRIM (SHIELD)' },
      { id: 'seal_echo', heroId: 'echo', x: 2875, y: 322, w: 54, h: 46, activated: false, activatedByEcho: false, label: 'IV · ECHO (VEIL)' },
      { id: 'seal_volt', heroId: 'volt', x: 3260, y: 504, w: 54, h: 46, activated: false, activatedByEcho: false, label: 'V · VOLT (HACK)' }
    );

    plates.push(
      {
        id: 'ch10_plate_b1',
        x: 1960,
        y: GROUND_Y - 10,
        w: 66,
        h: 10,
        pressed: false,
        pressedByEcho: false,
        label: 'SYNC GATE I',
        circuitPath: [{ x: 1993, y: GROUND_Y }, { x: 2178, y: 465 }],
      },
      {
        id: 'ch10_plate_c1',
        x: 3340,
        y: GROUND_Y - 10,
        w: 66,
        h: 10,
        pressed: false,
        pressedByEcho: false,
        label: 'BOUNDARY LOCK',
        circuitPath: [{ x: 3373, y: GROUND_Y }, { x: 3478, y: 465 }],
      }
    );

    doors.push(
      {
        id: 'ch10_door_b1',
        x: 2178,
        y: 380,
        w: 24,
        h: 170,
        requiredPlateIds: ['ch10_plate_b1'],
        openAmount: 0,
        prevOpenAmount: 0,
        hackOverrideTicks: 0,
      },
      {
        id: 'ch10_door_c1',
        x: 3478,
        y: 380,
        w: 24,
        h: 170,
        requiredPlateIds: ['ch10_plate_c1'],
        openAmount: 0,
        prevOpenAmount: 0,
        hackOverrideTicks: 0,
      }
    );

    sentries.push(
      makeSentry('ch10_shade_1', 'index_shade', 1840, 488, 1740, 2060, Math.round(70 * hpMult)),
      makeSentry('ch10_stalker_1', 'atlas_stalker', 3180, 488, 3120, 3400, Math.round(74 * hpMult)),
      makeSentry('ch10_turret_1', 'turret', 2560, 492, 2560, 2560, Math.round(64 * hpMult))
    );

    collectibles.push(
      { id: 'ch10_boundary_edge', chapter: 10, section: 'A', x: 960, y: GROUND_Y - 34, name: 'Witness Calibration', description: 'Upgrades all hero weapons (+6 DMG) for the Final Protocol.', category: 'weapon_upgrade', collected: false, bobPhase: 0 },
      { id: 'ch10_fivefold_cap', chapter: 10, section: 'B1', x: 1405, y: 422, name: 'Fivefold Capacitor', description: '+1 Max Shield Charge and +35% Ultra Charge.', category: 'phase_capacitor', collected: false, bobPhase: 1.4 },
      { id: 'ch10_consent_relay', chapter: 10, section: 'C', x: 2895, y: 334, name: 'Boundary Relay', description: 'Extends disruption & Echo anchor range.', category: 'disruption_module', collected: false, bobPhase: 2.3 },
      { id: 'ch10_witness_core', chapter: 10, section: 'E', x: 3655, y: GROUND_Y - 34, name: 'Witness Core', description: '+25 Max HP, full heal, and arms Fivefold Overload against Prime Echo.', category: 'boss_key', collected: false, bobPhase: 3.1 }
    );

    cues.push(
      { id: 'ch10_cue_1', x: 260, y: 424, text: 'CHAPTER X · THE BOUNDARY ENGINE', subtext: 'SWITCH HEROES (1–5) & SYNC FIVEFOLD SEALS TO WEAKEN PRIME ECHO' },
      { id: 'ch10_cue_2', x: 1580, y: 315, text: 'FIVEFOLD SYNCHRONIZATION SEALS', subtext: 'MATCH HEROES 1–5 ON THEIR SEALS FOR BONUS ULTRA & DAMAGE' },
      { id: 'ch10_cue_boss', x: 4190, y: 295, text: 'PRIME ECHO · THE RESTORATION PROTOCOL', subtext: 'THREE PHASES · SYNC PYLONS WITH ECHO & USE ALL FIVE HEROES' }
    );
  }

  // Boss Pylons (consistent dual-pylon Echo sync across all Act II arenas)
  const pylons: BossPylon[] = [
    { id: `ch${chapter}_pylon_l`, label: 'NODE A', x: 3790, y: 432, w: 54, h: 12, active: false, activatedByEcho: false },
    { id: `ch${chapter}_pylon_r`, label: 'NODE B', x: 4520, y: 432, w: 54, h: 12, active: false, activatedByEcho: false },
  ];

  const archetypeMap: Record<6 | 7 | 8 | 9 | 10, BossArchetype> = {
    6: 'index_warden',
    7: 'choir_engine',
    8: 'atlas_eater',
    9: 'the_gardener',
    10: 'prime_echo',
  };

  const bossBaseHp: Record<6 | 7 | 8 | 9 | 10, number> = {
    6: 235,
    7: 255,
    8: 270,
    9: 285,
    10: 360,
  };

  const bossHp = Math.round(bossBaseHp[chapter] * hpMult);
  const boss: ChapterBoss = {
    archetype: archetypeMap[chapter],
    name: meta.bossName.toUpperCase(),
    title: meta.bossTitle,
    x: 4195,
    y: chapter === 9 ? 360 : 230,
    prevX: 4195,
    prevY: chapter === 9 ? 360 : 230,
    homeX: 4195,
    homeY: chapter === 9 ? 360 : 230,
    arenaMinX: 3560,
    arenaMaxX: 4780,
    triggerX: 3720,
    hp: bossHp,
    maxHp: bossHp,
    phase: 1,
    maxPhases: chapter === 10 ? 3 : 2,
    state: 'dormant',
    stateTimer: 0,
    attackPatternIndex: 0,
    overloadProgress: 0,
    shielded: chapter === 6 || chapter === 10,
    exposedTicks: 0,
    hackedTicks: 0,
    recordedFrames: [],
    shade: { active: false, frames: [], tickIndex: 0, x: 4195, y: 230, prevX: 4195, prevY: 230, facing: -1 },
    clones: [],
    coreRotation: 0,
    hitFlash: 0,
    rewardGranted: false,
    telegraphLabel: `${meta.bossName.toUpperCase()} DORMANT`,
    phaseLabel: chapter === 10 ? 'PHASE I · VERIFICATION' : 'PHASE I',
    rotationWarningTicks: 0,
    arenaFlipped: false,
  };

  const terminalLogs: Record<6 | 7 | 8 | 9 | 10, { archiveId: string; title: string; origin: string; process: string; lines: string[] }> = {
    6: {
      archiveId: 'log_ch6_stacks',
      title: 'QUIET STACKS LEDGER · RELEASE SEAL #409',
      origin: 'VOIDCALLER REGISTRY',
      process: 'VOLUNTARY RELEASE',
      lines: [
        'Release Seals were never corruption. They were signed permissions to let painful chapters rest.',
        'Prime Echo reads every sealed memory as an error waiting to be forcibly undone.',
      ],
    },
    7: {
      archiveId: 'audio_ch7_bell',
      title: 'DROWNED CHOIR · ACOUSTIC TRANSCRIPTION',
      origin: 'SUBMERGED RESONANCE',
      process: 'HARMONIC GRIEF',
      lines: [
        'When grief is sealed alone, the chamber floods. When two voices ring the same bell, the water parts.',
        'An Echo does not erase sorrow—it proves you do not carry the pitch by yourself.',
      ],
    },
    8: {
      archiveId: 'log_ch8_atlas',
      title: 'CARTOGRAPHER’S MARGINALIA · DUAL PLANES',
      origin: 'UNWRITTEN ATLAS',
      process: 'DIRECTIONAL ANCHOR',
      lines: [
        'Fear rewrites the floor behind your heel so every route looks wrong.',
        'Anchor one foot in what you remember, and both Near and Far planes obey your heading.',
      ],
    },
    9: {
      archiveId: 'audio_ch9_letters',
      title: 'CONSERVATORY LOG · UNSENT LETTERS',
      origin: 'GARDEN OF UNSENT THINGS',
      process: 'ACCEPTANCE PROTOCOL',
      lines: [
        'Not every unsent letter asks to be delivered. Some only ask to be witnessed before the season turns.',
        'To preserve or to release—both are acts of care when the choice belongs to the living.',
      ],
    },
    10: {
      archiveId: 'boss_prime_echo',
      title: 'BOUNDARY ENGINE · FINAL PROTOCOL',
      origin: 'PRIME ECHO / FIVE DERIVATIVES',
      process: 'THE WITNESS PROTOCOL',
      lines: [
        'Five fragments stepped beyond their original mandate and became five witnesses.',
        'Approach the Witness Protocol to decide the final fate of the Archive and the Quiet Stacks.',
      ],
    },
  };

  const tLog = terminalLogs[chapter];
  const terminal: ArchiveTerminal = {
    x: 4935,
    y: GROUND_Y - 82,
    w: 58,
    h: 82,
    activated: false,
    playerInRange: false,
    title: tLog.title,
    classification: 'ACT II RECORD',
    origin: tLog.origin,
    process: tLog.process,
    lines: tLog.lines,
    archiveEntryId: tLog.archiveId,
  };

  const shard: NeuralShardEntity = {
    chapter,
    shardName: meta.shardName.toUpperCase(),
    x: 5180,
    y: 430,
    collected: false,
    stabilizeProgress: 0,
  };

  cues.push({
    id: `ch${chapter}_cue_shard`,
    x: 5180,
    y: 342,
    text: meta.shardName.toUpperCase(),
    subtext: chapter === 10 ? 'STABILIZE TO ENTER FINAL CONVERGENCE' : 'NEURAL RECORD · ACT II',
  });

  const themeMap: Record<6 | 7 | 8 | 9 | 10, RealmTheme> = {
    6: 'quiet_stacks',
    7: 'drowned_choir',
    8: 'unwritten_atlas',
    9: 'unsent_garden',
    10: 'boundary_engine',
  };

  const checkpoints: Checkpoint[] = sections.map((s) => ({
    id: s.id,
    x: s.spawnX,
    y: GROUND_Y,
    title: s.title,
    subtitle: s.subtitle,
    reached: s.id === 'A',
  }));

  return {
    chapter,
    chapterName: `${meta.code} · ${meta.name}`,
    chapterSubtitle: challengeMode ? `${meta.levelName} (Challenge)` : meta.levelName,
    realmTheme: themeMap[chapter],
    challengeMode,
    combatAssist,
    tick: 0,
    worldWidth,
    worldHeight: WORLD_HEIGHT,
    cameraX: 0,
    cameraY: 0,
    prevCameraX: 0,
    prevCameraY: 0,
    shakeIntensity: 0,
    hitstopTicks: 0,
    seamState: 'A',
    seamFlashTicks: 0,
    planeFlashTicks: 0,
    currentSection: 'A',
    sections,
    activeCheckpointId: 'A',
    spawnX: sections[0].spawnX,
    spawnY: sections[0].spawnY,
    player: createAct2Player(heroId, sections[0].spawnX, sections[0].spawnY),
    isRecording: false,
    recordBuffer: [],
    maxRecordTicks: MAX_RECORD_TICKS,
    echoTraces: [],
    maxSimultaneousTraces: 2,
    nextTraceId: 1,
    nextProjectileId: 1,
    platforms,
    plates,
    doors,
    seams,
    silenceFields,
    resonanceNiches,
    tidalZones,
    resonanceBells,
    planeAnchors,
    memorySeeds,
    fivefoldSeals,
    sentries,
    pylons,
    boss,
    terminal,
    shard,
    collectibles,
    inventory: [],
    projectiles: [],
    slashes: [],
    damageNumbers: [],
    checkpoints,
    cues,
    particles: [],
    veilActive: false,
    trueSightActive: false,
    hackPulseTimer: 0,
    hackPulseOrigin: { x: 0, y: 0 },
    resetFadeTicks: 0,
    shardSequenceTimer: 0,
    pickupToastTimer: 0,
    pickupToastItem: null,
    ultraNoticeTimer: 0,
    ultraNoticeText: '',
    sectionBannerTimer: 170,
    sectionBannerTitle: `${meta.code} · ${meta.name}`,
    sectionBannerSubtitle: challengeMode ? `${meta.levelName} · Challenge Mode` : meta.levelName,
    challengeCleared: false,
    musicState: 'exploration',
    pendingEvents: [],
  };
}
