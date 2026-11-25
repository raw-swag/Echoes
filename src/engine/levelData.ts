import { CHAPTERS } from './heroes.ts';
import { buildAct2Chapter } from './act2Levels.ts';
import type {
  ArchiveTerminal,
  BossPylon,
  ChapterBoss,
  ChapterNumber,
  Checkpoint,
  CollectibleItem,
  DiegeticCue,
  Door,
  HeroId,
  MemorySentry,
  NeuralShardEntity,
  Platform,
  PressurePlate,
  SeamGlyph,
  SectionDefinition,
  SimState,
} from './types.ts';

export const WORLD_WIDTH = 8350;
export const WORLD_HEIGHT = 720;
export const GROUND_Y = 550;
export const FIXED_HZ = 60;
export const FIXED_DT = 1 / FIXED_HZ;
export const MAX_RECORD_TICKS = 480; // 8.0 seconds at 60 Hz

export const SECTION_LIST: SectionDefinition[] = [
  { id: 'A', code: 'Section A', title: 'Fractured Atrium', subtitle: 'Movement, Blades & Dash', spawnX: 110, spawnY: GROUND_Y - 46, startX: 0 },
  { id: 'B1', code: 'Section B', title: 'Echo Trace Chamber', subtitle: 'Record Your Past Self', spawnX: 1240, spawnY: GROUND_Y - 46, startX: 1160 },
  { id: 'B2', code: 'Section B · II', title: 'Dual Synthesis Vault', subtitle: 'Simultaneous Echoes', spawnX: 2070, spawnY: GROUND_Y - 46, startX: 2010 },
  { id: 'C', code: 'Section C', title: 'Seam Corridor', subtitle: 'Shift Layout · Traces Dissolve', spawnX: 3250, spawnY: GROUND_Y - 46, startX: 3170 },
  { id: 'D', code: 'Section D', title: 'Memory Sentry Zone', subtitle: 'Bait or Disrupt Sentries', spawnX: 4460, spawnY: GROUND_Y - 46, startX: 4380 },
  { id: 'E', code: 'Section E', title: 'Corrupted Pylon Chamber', subtitle: 'Boss: The Corruptor', spawnX: 5710, spawnY: GROUND_Y - 46, startX: 5620 },
  { id: 'F', code: 'Section F', title: 'Damaged Terminal', subtitle: 'Process: Final Draft', spawnX: 7000, spawnY: GROUND_Y - 46, startX: 6920 },
  { id: 'G', code: 'Section G', title: 'Neural Shard I', subtitle: 'Verification', spawnX: 7620, spawnY: GROUND_Y - 46, startX: 7560 },
];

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
  hp = 45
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
    fireCooldown: 75,
    windupTicks: 0,
    hitFlash: 0,
    targetX: x,
    targetY: y,
    visionRange: kind === 'turret' ? 300 : 240,
    visionAngle: Math.PI,
    targetEchoId: null,
  };
}

function createBasePlayer(heroId: HeroId, spawnX: number, spawnY: number) {
  return {
    x: spawnX,
    y: spawnY,
    prevX: spawnX,
    prevY: spawnY,
    vx: 0,
    vy: 0,
    w: 28,
    h: 46,
    facing: 1 as const,
    grounded: false,
    inWater: false,
    inSilenceField: false,
    inNiche: false,
    plane: 'near' as const,
    coyoteTicks: 0,
    jumpBufferTicks: 0,
    heroId,
    anim: 'idle' as const,
    hp: 100,
    maxHp: 100,
    shieldCharges: 1,
    maxShieldCharges: 2,
    counterCharged: false,
    weaponLevel: 1,
    echoAnchorLevel: 0,
    disruptionLevel: 0,
    verificationCoreReady: false,
    flightFuel: 100,
    abilityTimer: 0,
    abilityCooldown: 0,
    attackCooldown: 0,
    secondaryCooldown: 0,
    comboStep: 0,
    comboResetTicks: 0,
    ultraCharge: 35,
    ultraState: 'charging' as const,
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

function buildChapter1(initialHero: HeroId): SimState {
  const platforms: Platform[] = [
    // Section A — Entry
    makePlatform('a_floor_1', 0, GROUND_Y, 480, 190),
    makePlatform('a_step_1', 320, 482, 130, 24),
    makePlatform('a_crumble_1', 525, GROUND_Y, 120, 26, 'both', 'crumble'),
    makePlatform('a_floor_2', 690, GROUND_Y, 470, 190),
    makePlatform('a_veil_step', 750, 468, 96, 18, 'both', 'veil'),
    makePlatform('a_veil_ledge', 875, 396, 185, 20, 'both', 'veil'),
    makePlatform('a_ceil_1', 0, 0, 80, 720),
    makePlatform('b1_header', 1840, 0, 60, 380),

    // Section B1 — Echo Trace Chamber
    makePlatform('b1_floor', 1160, GROUND_Y, 850, 190),

    // Section B2 — Dual Synthesis Vault
    makePlatform('b2_floor', 2010, GROUND_Y, 1160, 190),
    makePlatform('b2_step', 2290, 486, 92, 20),
    makePlatform('b2_upper', 2425, 424, 230, 24),
    makePlatform('b2_header', 2960, 0, 60, 380),

    // Section C — Seam Corridor
    makePlatform('c_floor_l', 3170, GROUND_Y, 430, 190),
    makePlatform('c_bridge_a', 3610, GROUND_Y, 330, 26, 'A'),
    makePlatform('c_step_b1', 3630, 482, 115, 22, 'B'),
    makePlatform('c_step_b2', 3800, 482, 115, 22, 'B'),
    makePlatform('c_floor_r', 3950, GROUND_Y, 430, 190),
    makePlatform('c_phase_wall_a', 4208, 380, 26, 170, 'A', 'barrier'),
    makePlatform('c_header', 4260, 0, 60, 380),

    // Section D — Memory Sentry Zone
    makePlatform('d_floor', 4380, GROUND_Y, 1240, 190),
    makePlatform('d_step_l', 4510, 482, 94, 20),
    makePlatform('d_catwalk', 4640, 414, 600, 22),
    makePlatform('d_step_r', 5280, 482, 94, 20),
    makePlatform('d_header', 5510, 0, 60, 380),

    // Section E — Corrupted Pylon Chamber (Boss Arena)
    makePlatform('e_floor', 5620, GROUND_Y, 1300, 190),
    makePlatform('e_plat_l', 5900, 452, 165, 20),
    makePlatform('e_plat_mid', 6185, 382, 190, 20),
    makePlatform('e_plat_r', 6495, 452, 165, 20),
    makePlatform('e_entry_header', 5650, 0, 46, 380),
    makePlatform('e_exit_header', 6850, 0, 60, 380),

    // Section F — Damaged Terminal
    makePlatform('f_floor', 6920, GROUND_Y, 640, 190),
    makePlatform('f_header', 7490, 0, 60, 380),

    // Section G — Neural Shard I
    makePlatform('g_floor', 7560, GROUND_Y, 790, 190),
    makePlatform('g_plinth_1', 7780, 522, 300, 28),
    makePlatform('g_plinth_2', 7850, 494, 160, 28),
    makePlatform('g_wall_r', 8270, 0, 80, 720),
  ];

  const plates: PressurePlate[] = [
    {
      id: 'plate_b1',
      x: 1470,
      y: GROUND_Y - 10,
      w: 76,
      h: 10,
      pressed: false,
      pressedByEcho: false,
      label: 'PLATE 01',
      circuitPath: [
        { x: 1508, y: GROUND_Y + 6 },
        { x: 1508, y: GROUND_Y + 26 },
        { x: 1870, y: GROUND_Y + 26 },
        { x: 1870, y: GROUND_Y },
      ],
    },
    {
      id: 'plate_b2_a',
      x: 2170,
      y: GROUND_Y - 10,
      w: 76,
      h: 10,
      pressed: false,
      pressedByEcho: false,
      label: 'NODE α',
      circuitPath: [
        { x: 2208, y: GROUND_Y + 6 },
        { x: 2208, y: GROUND_Y + 24 },
        { x: 2990, y: GROUND_Y + 24 },
        { x: 2990, y: GROUND_Y },
      ],
    },
    {
      id: 'plate_b2_b',
      x: 2500,
      y: 424 - 10,
      w: 76,
      h: 10,
      pressed: false,
      pressedByEcho: false,
      label: 'NODE β',
      circuitPath: [
        { x: 2538, y: 432 },
        { x: 2538, y: 458 },
        { x: 2840, y: 458 },
        { x: 2840, y: GROUND_Y + 38 },
        { x: 2990, y: GROUND_Y + 38 },
        { x: 2990, y: GROUND_Y },
      ],
    },
    {
      id: 'plate_c',
      x: 3985,
      y: GROUND_Y - 10,
      w: 74,
      h: 10,
      pressed: false,
      pressedByEcho: false,
      label: 'SEAL PLATE',
      circuitPath: [
        { x: 4022, y: GROUND_Y + 6 },
        { x: 4022, y: GROUND_Y + 26 },
        { x: 4290, y: GROUND_Y + 26 },
        { x: 4290, y: GROUND_Y },
      ],
    },
    {
      id: 'plate_d',
      x: 5400,
      y: GROUND_Y - 10,
      w: 76,
      h: 10,
      pressed: false,
      pressedByEcho: false,
      label: 'BULKHEAD',
      circuitPath: [
        { x: 5438, y: GROUND_Y + 6 },
        { x: 5438, y: GROUND_Y + 24 },
        { x: 5540, y: GROUND_Y + 24 },
        { x: 5540, y: GROUND_Y },
      ],
    },
  ];

  const doors: Door[] = [
    { id: 'door_b1', x: 1854, y: 380, w: 32, h: 170, requiredPlateIds: ['plate_b1'], openAmount: 0, prevOpenAmount: 0, hackOverrideTicks: 0 },
    { id: 'door_b2', x: 2974, y: 380, w: 32, h: 170, requiredPlateIds: ['plate_b2_a', 'plate_b2_b'], openAmount: 0, prevOpenAmount: 0, hackOverrideTicks: 0 },
    { id: 'door_c', x: 4274, y: 380, w: 32, h: 170, requiredPlateIds: ['plate_c'], openAmount: 0, prevOpenAmount: 0, hackOverrideTicks: 0 },
    { id: 'door_d', x: 5524, y: 380, w: 32, h: 170, requiredPlateIds: ['plate_d'], openAmount: 0, prevOpenAmount: 0, hackOverrideTicks: 0 },
    { id: 'door_boss_entry', x: 5658, y: 380, w: 28, h: 170, requiredPlateIds: [], openAmount: 1, prevOpenAmount: 1, hackOverrideTicks: 0, arenaGate: true },
    { id: 'door_boss_exit', x: 6864, y: 380, w: 32, h: 170, requiredPlateIds: [], openAmount: 0, prevOpenAmount: 0, hackOverrideTicks: 0, lockedByBoss: true },
    { id: 'door_f_exit', x: 7504, y: 380, w: 32, h: 170, requiredPlateIds: [], openAmount: 0, prevOpenAmount: 0, hackOverrideTicks: 0, lockedByTerminal: true },
  ];

  const seams: SeamGlyph[] = [
    { id: 'seam_c1', x: 3425, y: GROUND_Y - 12, w: 72, h: 12, cooldownTicks: 0, pulse: 0 },
    { id: 'seam_c2', x: 4092, y: GROUND_Y - 12, w: 72, h: 12, cooldownTicks: 0, pulse: 0 },
  ];

  const sentries: MemorySentry[] = [
    makeSentry('ch1_drone_a', 'drone', 940, 488, 820, 1080, 32),
    makeSentry('sentry_1', 'sentry', 4860, 472, 4680, 5040, 54),
    makeSentry('sentry_2', 'sentry', 5190, 472, 5020, 5340, 54),
  ];

  const pylons: BossPylon[] = [
    { id: 'pylon_alpha', label: 'PYLON α', x: 5765, y: GROUND_Y - 14, w: 80, h: 14, active: false, activatedByEcho: false },
    { id: 'pylon_beta', label: 'PYLON β', x: 6705, y: GROUND_Y - 14, w: 80, h: 14, active: false, activatedByEcho: false },
  ];

  const boss: ChapterBoss = {
    archetype: 'corruptor',
    name: 'THE CORRUPTOR',
    title: 'Recorded-Path Adversary',
    x: 6280,
    y: 235,
    prevX: 6280,
    prevY: 235,
    homeX: 6280,
    homeY: 235,
    arenaMinX: 5640,
    arenaMaxX: 6920,
    triggerX: 5835,
    hp: 150,
    maxHp: 150,
    phase: 1,
    maxPhases: 2,
    state: 'dormant',
    stateTimer: 0,
    attackPatternIndex: 0,
    overloadProgress: 0,
    shielded: true,
    exposedTicks: 0,
    hackedTicks: 0,
    recordedFrames: [],
    shade: { active: false, frames: [], tickIndex: 0, x: 6280, y: 235, prevX: 6280, prevY: 235, facing: -1 },
    clones: [],
    coreRotation: 0,
    hitFlash: 0,
    rewardGranted: false,
    telegraphLabel: 'CORRUPTOR DORMANT',
  };

  const collectibles: CollectibleItem[] = [
    {
      id: 'ch1_blade_component',
      chapter: 1,
      section: 'A',
      x: 780,
      y: GROUND_Y - 34,
      name: 'Resonance Blade Edge',
      description: 'Upgrades primary weapon damage (+5) and sharpens combo resonance.',
      category: 'weapon_upgrade',
      collected: false,
      bobPhase: 0,
    },
    {
      id: 'ch1_veil_ultra',
      chapter: 1,
      section: 'A',
      x: 965,
      y: 364,
      name: 'Echoed Ultra Shard',
      description: 'Optional Veil discovery: grants +45% Ultra Charge immediately.',
      category: 'ultra_fragment',
      optional: true,
      collected: false,
      bobPhase: 1.1,
    },
    {
      id: 'ch1_echo_anchor',
      chapter: 1,
      section: 'B1',
      x: 1690,
      y: GROUND_Y - 34,
      name: 'Echo Anchor',
      description: 'Expands Echo plate interaction stability and accelerates Ultra charge on release.',
      category: 'echo_module',
      collected: false,
      bobPhase: 2.0,
    },
    {
      id: 'ch1_health_b2',
      chapter: 1,
      section: 'B2',
      x: 2770,
      y: GROUND_Y - 34,
      name: 'Memory Vital Cell',
      description: 'Restores +35 HP and +1 Shield Charge.',
      category: 'health_cell',
      optional: true,
      collected: false,
      bobPhase: 2.8,
    },
    {
      id: 'ch1_phase_capacitor',
      chapter: 1,
      section: 'C',
      x: 3350,
      y: GROUND_Y - 34,
      name: 'Phase Capacitor',
      description: 'Adds +1 Max Shield Charge and improves ability cooldown recovery.',
      category: 'phase_capacitor',
      collected: false,
      bobPhase: 3.4,
    },
    {
      id: 'ch1_disruption_module',
      chapter: 1,
      section: 'D',
      x: 4930,
      y: 378,
      name: 'Disruption Module',
      description: 'Weapon strikes stagger Memory Sentries longer and boost secondary impact.',
      category: 'disruption_module',
      collected: false,
      bobPhase: 4.2,
    },
    {
      id: 'ch1_verification_core',
      chapter: 1,
      section: 'E',
      x: 5728,
      y: GROUND_Y - 34,
      name: 'Verification Core',
      description: 'Accelerates Dual-Pylon overload against The Corruptor and restores HP.',
      category: 'boss_key',
      collected: false,
      bobPhase: 5.0,
    },
  ];

  const terminal: ArchiveTerminal = {
    x: 7240,
    y: GROUND_Y - 82,
    w: 58,
    h: 82,
    activated: false,
    playerInRange: false,
    title: 'DAMAGED ARCHIVE TERMINAL · VERIFICATION ATRIUM',
    classification: 'DERIVATIVE',
    origin: 'PRIME ECHO',
    process: 'FINAL DRAFT',
    lines: [
      '“When the First Silence fractured my verification lattice, one voice could no longer reach the Quiet Stacks.”',
      '“I drafted five parallel strategies—Urgency, Possibility, Protection, Perception, Logic—so at least one of you would bring the Shards home.”',
      '“Do not hesitate when the seals ask you to stop. You were built to remember for those who forgot how.”',
    ],
  };

  const shard: NeuralShardEntity = {
    chapter: 1,
    shardName: 'NEURAL SHARD I · VERIFICATION',
    x: 7930,
    y: 416,
    collected: false,
    stabilizeProgress: 0,
  };

  const cues: DiegeticCue[] = [
    { id: 'cue_move', x: 225, y: 432, text: 'A/D MOVE · SPACE JUMP · SHIFT DASH', subtext: 'Z / CLICK ATTACK · X SECONDARY · U ULTRA' },
    { id: 'cue_veil', x: 965, y: 320, text: '“NOT EVERY SILENCE WAS AN ACCIDENT.”', subtext: '— VOIDCALLER · QUIET STACKS RECORD', veilOnly: true },
    { id: 'cue_rec', x: 1508, y: 452, text: '[E] RECORD ECHO → STAND HERE → [E] RELEASE', subtext: 'YOUR PAST SELF HOLDS THE CIRCUIT' },
    { id: 'cue_dual', x: 2490, y: 348, text: 'TWO SIMULTANEOUS ECHOES', subtext: 'HOLD NODE α & NODE β TOGETHER' },
    { id: 'cue_seam', x: 3460, y: 446, text: 'SEAM GLYPH', subtext: 'REWRITES ARCHITECTURE · DISSOLVES ACTIVE TRACES' },
    { id: 'cue_seam_order', x: 4065, y: 446, text: 'SHIFT SEAM FIRST', subtext: 'THEN RECORD ECHO ON THE SEAL PLATE' },
    { id: 'cue_sentry', x: 4680, y: 342, text: 'MEMORY SENTRIES AUDIT DUPLICATES', subtext: 'BAIT WITH ECHO OR STRIKE WITH RESONANCE BLADES' },
    { id: 'cue_boss', x: 6280, y: 318, text: 'SYNC BOTH PYLONS TO BREAK SHIELD · STRIKE CORE', subtext: 'DODGE YOUR RECORDED CRIMSON SHADE' },
    { id: 'cue_term', x: 7268, y: 424, text: '[F] INSPECT DAMAGED TERMINAL', subtext: 'ARCHIVE FRAGMENT DETECTED' },
    { id: 'cue_shard', x: 7930, y: 332, text: 'NEURAL SHARD I · VERIFICATION' },
  ];

  const checkpoints: Checkpoint[] = SECTION_LIST.map((s) => ({
    id: s.id,
    x: s.spawnX,
    y: GROUND_Y,
    title: s.title,
    subtitle: s.subtitle,
    reached: s.id === 'A',
  }));

  return {
    chapter: 1,
    chapterName: 'Chapter I · Trust',
    chapterSubtitle: 'Verification Collapse',
    realmTheme: 'indigo',
    challengeMode: false,
    combatAssist: false,
    tick: 0,
    worldWidth: WORLD_WIDTH,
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
    sections: SECTION_LIST,
    activeCheckpointId: 'A',
    spawnX: SECTION_LIST[0].spawnX,
    spawnY: SECTION_LIST[0].spawnY,
    player: createBasePlayer(initialHero, SECTION_LIST[0].spawnX, SECTION_LIST[0].spawnY),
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
    silenceFields: [],
    resonanceNiches: [],
    tidalZones: [],
    resonanceBells: [],
    planeAnchors: [],
    memorySeeds: [],
    fivefoldSeals: [],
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
    sectionBannerTimer: 165,
    sectionBannerTitle: 'Chapter I · Trust',
    sectionBannerSubtitle: 'Verification Collapse',
    challengeCleared: false,
    musicState: 'exploration',
    pendingEvents: [],
  };
}

/**
 * Builds Chapters 2 through 5 — each with bespoke emotional realm architecture,
 * section rewards, Echo Trace + hero verb puzzles, enemies, unique multi-phase Boss,
 * Archive Terminal log, and Neural Shard.
 */
function buildAdvancedChapter(chapter: 2 | 3 | 4 | 5, overrideHero?: HeroId): SimState {
  const meta = CHAPTERS[chapter - 1];
  const heroId = overrideHero ?? meta.heroId;
  const worldWidth = 4950;

  const sections: SectionDefinition[] = [
    { id: 'A', code: 'Section I', title: chapter === 2 ? 'Ascending Spires' : chapter === 3 ? 'Bastion Threshold' : chapter === 4 ? 'Mirrored Nave' : 'Recursive Gateway', subtitle: `${meta.emotion} · Weapon Trial`, spawnX: 110, spawnY: GROUND_Y - 46, startX: 0 },
    { id: 'B1', code: 'Section II', title: chapter === 2 ? 'Echo Lift Shaft' : chapter === 3 ? 'Crushing Seam Hall' : chapter === 4 ? 'Phantom Bridgeworks' : 'Dual-Seam Logic Matrix', subtitle: 'Echo Trace & Ability Synthesis', spawnX: 1120, spawnY: GROUND_Y - 46, startX: 1060 },
    { id: 'D', code: 'Section III', title: chapter === 2 ? 'Aerial Sentry Ridge' : chapter === 3 ? 'Sentry Crossfire' : chapter === 4 ? 'Duplicate Gallery' : 'Sentry Firewall', subtitle: 'Tactical Combat & Counterplay', spawnX: 2220, spawnY: GROUND_Y - 46, startX: 2150 },
    { id: 'E', code: 'Section IV', title: `${meta.bossName} Sanctum`, subtitle: `Boss · ${meta.bossTitle}`, spawnX: 3320, spawnY: GROUND_Y - 46, startX: 3240 },
    { id: 'G', code: 'Section V', title: meta.shardName, subtitle: 'Shard Convergence', spawnX: 4540, spawnY: GROUND_Y - 46, startX: 4460 },
  ];

  const platforms: Platform[] = [
    makePlatform('left_wall', 0, 0, 75, 720),
    // Section I
    makePlatform('s1_floor_a', 0, GROUND_Y, 540, 190),
    makePlatform('s1_mid', 380, 468, 130, 22),
    chapter === 2
      ? makePlatform('s1_float', 595, 440, 135, 22, 'both', 'moving', { moveAmpX: 0, moveAmpY: 48, moveSpeed: 0.032 })
      : chapter === 4
        ? makePlatform('s1_veil', 575, 510, 155, 22, 'both', 'veil')
        : makePlatform('s1_bridge', 565, GROUND_Y, 165, 26, 'both', chapter === 3 ? 'solid' : 'crumble'),
    makePlatform('s1_floor_b', 755, GROUND_Y, 345, 190),

    // Section II (Puzzle + Seam / Echo Plate)
    makePlatform('s2_floor', 1080, GROUND_Y, 1100, 190),
    makePlatform('s2_ledge_a', 1320, 458, 170, 22, chapter === 3 || chapter === 5 ? 'A' : 'both'),
    makePlatform('s2_ledge_b', 1560, 392, 195, 22, chapter === 4 ? 'both' : 'both', chapter === 4 ? 'veil' : 'solid'),
    makePlatform('s2_step_b', 1560, 480, 135, 22, chapter === 3 || chapter === 5 ? 'B' : 'both'),
    makePlatform('s2_header', 2060, 0, 56, 380),

    // Section III (Combat Gauntlet)
    makePlatform('s3_floor', 2160, GROUND_Y, 1120, 190),
    makePlatform('s3_plat_1', 2400, 456, 170, 22),
    makePlatform('s3_plat_2', 2680, 404, 210, 22, 'both', chapter === 2 || chapter === 5 ? 'moving' : 'solid', chapter === 2 || chapter === 5 ? { moveAmpX: 55, moveAmpY: 0, moveSpeed: 0.025 } : undefined),
    makePlatform('s3_plat_3', 2980, 456, 150, 22),
    makePlatform('s3_header', 3180, 0, 56, 380),

    // Section IV (Boss Arena: x 3260 .. 4460)
    makePlatform('boss_floor', 3240, GROUND_Y, 1260, 190),
    makePlatform('boss_entry_hdr', 3255, 0, 44, 380),
    makePlatform('boss_plat_l', 3470, 448, 175, 20),
    makePlatform('boss_plat_m', 3765, 368, 200, 20, chapter === 5 ? 'A' : 'both'),
    makePlatform('boss_plat_m_b', 3765, 428, 200, 20, chapter === 5 ? 'B' : 'both', chapter === 5 ? 'solid' : 'veil'),
    makePlatform('boss_plat_r', 4080, 448, 175, 20),
    makePlatform('boss_exit_hdr', 4425, 0, 56, 380),

    // Section V (Neural Shard Sanctuary)
    makePlatform('s5_floor', 4460, GROUND_Y, 500, 190),
    makePlatform('s5_plinth', 4675, 512, 160, 38),
    makePlatform('right_wall', worldWidth - 65, 0, 75, 720),
  ];

  const plates: PressurePlate[] = [
    {
      id: `ch${chapter}_plate_1`,
      x: 1620,
      y: 392 - 10,
      w: 76,
      h: 10,
      pressed: false,
      pressedByEcho: false,
      label: 'RELAY α',
      circuitPath: [
        { x: 1658, y: 400 },
        { x: 1658, y: GROUND_Y + 22 },
        { x: 2088, y: GROUND_Y + 22 },
        { x: 2088, y: GROUND_Y },
      ],
    },
    {
      id: `ch${chapter}_plate_2`,
      x: 1850,
      y: GROUND_Y - 10,
      w: 76,
      h: 10,
      pressed: false,
      pressedByEcho: false,
      label: 'RELAY β',
      circuitPath: [
        { x: 1888, y: GROUND_Y + 6 },
        { x: 1888, y: GROUND_Y + 34 },
        { x: 2088, y: GROUND_Y + 34 },
        { x: 2088, y: GROUND_Y },
      ],
    },
    {
      id: `ch${chapter}_plate_3`,
      x: 3060,
      y: GROUND_Y - 10,
      w: 76,
      h: 10,
      pressed: false,
      pressedByEcho: false,
      label: 'SANCTUM SEAL',
      circuitPath: [
        { x: 3098, y: GROUND_Y + 6 },
        { x: 3098, y: GROUND_Y + 24 },
        { x: 3208, y: GROUND_Y + 24 },
        { x: 3208, y: GROUND_Y },
      ],
    },
  ];

  const doors: Door[] = [
    {
      id: `ch${chapter}_door_1`,
      x: 2072,
      y: 380,
      w: 32,
      h: 170,
      requiredPlateIds: chapter === 5 ? [`ch${chapter}_plate_1`, `ch${chapter}_plate_2`] : [`ch${chapter}_plate_1`],
      openAmount: 0,
      prevOpenAmount: 0,
      hackOverrideTicks: 0,
    },
    {
      id: `ch${chapter}_door_2`,
      x: 3192,
      y: 380,
      w: 32,
      h: 170,
      requiredPlateIds: [`ch${chapter}_plate_3`],
      openAmount: 0,
      prevOpenAmount: 0,
      hackOverrideTicks: 0,
    },
    {
      id: `ch${chapter}_boss_entry`,
      x: 3264,
      y: 380,
      w: 28,
      h: 170,
      requiredPlateIds: [],
      openAmount: 1,
      prevOpenAmount: 1,
      hackOverrideTicks: 0,
      arenaGate: true,
    },
    {
      id: `ch${chapter}_boss_exit`,
      x: 4438,
      y: 380,
      w: 32,
      h: 170,
      requiredPlateIds: [],
      openAmount: 0,
      prevOpenAmount: 0,
      hackOverrideTicks: 0,
      lockedByBoss: true,
    },
  ];

  const seams: SeamGlyph[] =
    chapter === 3 || chapter === 5
      ? [
          { id: `ch${chapter}_seam_1`, x: 1210, y: GROUND_Y - 12, w: 72, h: 12, cooldownTicks: 0, pulse: 0 },
          ...(chapter === 5 ? [{ id: 'ch5_boss_seam', x: 3830, y: GROUND_Y - 12, w: 72, h: 12, cooldownTicks: 0, pulse: 0 }] : []),
        ]
      : [];

  const sentries: MemorySentry[] = [
    makeSentry(`ch${chapter}_enemy_1`, chapter === 2 ? 'drone' : 'sentry', 920, chapter === 2 ? 430 : 476, 810, 1020, 45 + chapter * 8),
    makeSentry(`ch${chapter}_enemy_2`, chapter === 3 ? 'turret' : 'sentry', 2530, 466, 2360, 2720, 55 + chapter * 10),
    makeSentry(`ch${chapter}_enemy_3`, chapter === 2 || chapter === 5 ? 'drone' : 'turret', 2890, chapter === 2 ? 360 : 466, 2760, 3040, 55 + chapter * 10),
  ];

  const pylons: BossPylon[] = [
    { id: `ch${chapter}_pylon_a`, label: chapter === 2 ? 'SKY NODE α' : chapter === 5 ? 'FIREWALL α' : 'PYLON α', x: 3395, y: GROUND_Y - 14, w: 80, h: 14, active: false, activatedByEcho: false },
    { id: `ch${chapter}_pylon_b`, label: chapter === 2 ? 'SKY NODE β' : chapter === 5 ? 'FIREWALL β' : 'PYLON β', x: 4255, y: GROUND_Y - 14, w: 80, h: 14, active: false, activatedByEcho: false },
  ];

  const archetypeMap: Record<2 | 3 | 4 | 5, ChapterBoss['archetype']> = {
    2: 'aether_seraph',
    3: 'iron_archivist',
    4: 'mirror_phantom',
    5: 'prime_engine',
  };

  const bossHpMap: Record<2 | 3 | 4 | 5, number> = {
    2: 170,
    3: 195,
    4: 185,
    5: 250,
  };

  const boss: ChapterBoss = {
    archetype: archetypeMap[chapter],
    name: meta.bossName.toUpperCase(),
    title: meta.bossTitle,
    x: 3860,
    y: chapter === 3 ? 410 : 230,
    prevX: 3860,
    prevY: chapter === 3 ? 410 : 230,
    homeX: 3860,
    homeY: chapter === 3 ? 410 : 230,
    arenaMinX: 3250,
    arenaMaxX: 4460,
    triggerX: 3440,
    hp: bossHpMap[chapter],
    maxHp: bossHpMap[chapter],
    phase: 1,
    maxPhases: chapter === 5 ? 3 : 2,
    state: 'dormant',
    stateTimer: 0,
    attackPatternIndex: 0,
    overloadProgress: 0,
    shielded: chapter === 5,
    exposedTicks: 0,
    hackedTicks: 0,
    recordedFrames: [],
    shade: { active: false, frames: [], tickIndex: 0, x: 3860, y: 230, prevX: 3860, prevY: 230, facing: -1 },
    clones:
      chapter === 4
        ? [
            { x: 3550, y: 290, isReal: false, alpha: 0.9 },
            { x: 3860, y: 230, isReal: true, alpha: 1 },
            { x: 4170, y: 290, isReal: false, alpha: 0.9 },
          ]
        : [],
    coreRotation: 0,
    hitFlash: 0,
    rewardGranted: false,
    telegraphLabel: `${meta.bossName.toUpperCase()} DORMANT`,
  };

  const rewardsByChapter: Record<2 | 3 | 4 | 5, CollectibleItem[]> = {
    2: [
      { id: 'ch2_astral_lens', chapter: 2, section: 'A', x: 830, y: GROUND_Y - 34, name: 'Astral Lens', description: 'Upgrades Astral Projector damage (+5) and bolt speed.', category: 'weapon_upgrade', collected: false, bobPhase: 0 },
      { id: 'ch2_horizon_thruster', chapter: 2, section: 'B1', x: 1410, y: 422, name: 'Horizon Thruster', description: 'Boosts Flight endurance and Shield Capacity.', category: 'phase_capacitor', collected: false, bobPhase: 1.5 },
      { id: 'ch2_starlight_cell', chapter: 2, section: 'D', x: 2770, y: 364, name: 'Starlight Cell', description: 'Restores +40 HP and charges +45% Ultra meter.', category: 'ultra_fragment', collected: false, bobPhase: 2.5 },
      { id: 'ch2_void_prism', chapter: 2, section: 'E', x: 3340, y: GROUND_Y - 34, name: 'Void Prism Core', description: 'Primes Sky Resonance Nodes against Aether Seraph.', category: 'boss_key', collected: false, bobPhase: 3.5 },
    ],
    3: [
      { id: 'ch3_aegis_plating', chapter: 3, section: 'A', x: 830, y: GROUND_Y - 34, name: 'Aegis Plating', description: 'Upgrades Aegis Gauntlet strike power (+6) and knockback.', category: 'weapon_upgrade', collected: false, bobPhase: 0 },
      { id: 'ch3_bulwark_core', chapter: 3, section: 'B1', x: 1410, y: 422, name: 'Bulwark Core', description: '+1 Max Shield Charge and stronger Seam resilience.', category: 'phase_capacitor', collected: false, bobPhase: 1.5 },
      { id: 'ch3_crimson_relay', chapter: 3, section: 'D', x: 2770, y: 364, name: 'Crimson Relay', description: 'Enhances Shield reflection damage and enemy stagger.', category: 'disruption_module', collected: false, bobPhase: 2.5 },
      { id: 'ch3_wardens_resolve', chapter: 3, section: 'E', x: 3340, y: GROUND_Y - 34, name: 'Warden’s Resolve', description: '+25 Max HP, full heal, and primes Archivist counter pylons.', category: 'boss_key', collected: false, bobPhase: 3.5 },
    ],
    4: [
      { id: 'ch4_resonator_fork', chapter: 4, section: 'A', x: 830, y: GROUND_Y - 34, name: 'Resonator Tuning Fork', description: 'Upgrades Spectral Resonator damage (+5) and expose window.', category: 'weapon_upgrade', collected: false, bobPhase: 0 },
      { id: 'ch4_veil_lens', chapter: 4, section: 'B1', x: 1650, y: 356, name: 'Veil Lens', description: 'Strengthens Echo Anchor & perception synergy.', category: 'echo_module', collected: false, bobPhase: 1.5 },
      { id: 'ch4_reflection_shard', chapter: 4, section: 'D', x: 2770, y: 364, name: 'Reflection Shard', description: 'Boosts precision damage against exposed targets and +40% Ultra.', category: 'ultra_fragment', collected: false, bobPhase: 2.5 },
      { id: 'ch4_clarity_seal', chapter: 4, section: 'E', x: 3340, y: GROUND_Y - 34, name: 'Clarity Seal', description: 'Restores full HP and amplifies Veil Sight against Mirror Phantom.', category: 'boss_key', collected: false, bobPhase: 3.5 },
    ],
    5: [
      { id: 'ch5_quantum_coil', chapter: 5, section: 'A', x: 830, y: GROUND_Y - 34, name: 'Quantum Coil', description: 'Upgrades Quantum Disruptor damage (+6) and target lock.', category: 'weapon_upgrade', collected: false, bobPhase: 0 },
      { id: 'ch5_override_key', chapter: 5, section: 'B1', x: 1410, y: 422, name: 'Override Key', description: 'Extends Hack stall duration and disruption impact.', category: 'disruption_module', collected: false, bobPhase: 1.5 },
      { id: 'ch5_logic_capacitor', chapter: 5, section: 'D', x: 2770, y: 364, name: 'Logic Capacitor', description: '+1 Shield Charge, +45% Ultra Charge, and full shield recharge.', category: 'phase_capacitor', collected: false, bobPhase: 2.5 },
      { id: 'ch5_final_cipher', chapter: 5, section: 'E', x: 3340, y: GROUND_Y - 34, name: 'Final Draft Cipher', description: '+25 Max HP, full heal, and primes Firewall Overload Pylons.', category: 'boss_key', collected: false, bobPhase: 3.5 },
    ],
  };

  const terminal: ArchiveTerminal = {
    x: 4540,
    y: GROUND_Y - 82,
    w: 58,
    h: 82,
    activated: true,
    playerInRange: false,
    title: `ARCHIVE FRAGMENT · ${meta.code}`,
    classification: 'DERIVATIVE',
    origin: 'PRIME ECHO',
    process: 'FINAL DRAFT',
    lines: [meta.summary],
  };

  const shard: NeuralShardEntity = {
    chapter,
    shardName: meta.shardName.toUpperCase(),
    x: 4755,
    y: 432,
    collected: false,
    stabilizeProgress: 0,
  };

  const cues: DiegeticCue[] = [
    {
      id: `ch${chapter}_cue_1`,
      x: 240,
      y: 430,
      text: `${meta.code} · ${meta.levelName.toUpperCase()}`,
      subtext: chapter === 2 ? 'HOLD SHIFT TO FLY · Z ASTRAL BOLT · U STARFALL' : chapter === 3 ? 'HOLD SHIFT AEGIS SHIELD · BLOCK & COUNTER' : chapter === 4 ? 'SHIFT VEIL SIGHT REVEALS BRIDGES & ILLUSIONS' : 'SHIFT HACK STALLS DRONES · SYNC SEAMS & ECHOES',
    },
    {
      id: `ch${chapter}_cue_2`,
      x: 1660,
      y: 332,
      text: '[E] RECORD ECHO ON RELAY TO UNSEAL PASSAGE',
      subtext: chapter === 5 ? 'HOLD BOTH RELAYS SIMULTANEOUSLY' : 'COMBINE YOUR ABILITY WITH ECHO TRACE',
    },
    {
      id: `ch${chapter}_cue_boss`,
      x: 3860,
      y: 315,
      text: `${meta.bossName.toUpperCase()} · ${meta.bossTitle.toUpperCase()}`,
      subtext:
        chapter === 2
          ? 'STRIKE MID-AIR · SYNC SKY NODES WITH AN ECHO'
          : chapter === 3
            ? 'SHIELD HEAVY STRIKES TO COUNTER · HOLD PYLONS'
            : chapter === 4
              ? 'USE VEIL SIGHT TO EXPOSE THE TRUE PHANTOM CORE'
              : 'HACK FIREWALL · SYNC PYLONS · DODGE CRIMSON SHADE',
    },
    { id: `ch${chapter}_cue_shard`, x: 4755, y: 342, text: meta.shardName.toUpperCase() },
  ];

  const themeMap: Record<2 | 3 | 4 | 5, SimState['realmTheme']> = {
    2: 'horizon',
    3: 'shelter',
    4: 'reflection',
    5: 'circuit',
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
    chapterSubtitle: meta.levelName,
    realmTheme: themeMap[chapter],
    challengeMode: false,
    combatAssist: false,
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
    player: createBasePlayer(heroId, sections[0].spawnX, sections[0].spawnY),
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
    silenceFields: [],
    resonanceNiches: [],
    tidalZones: [],
    resonanceBells: [],
    planeAnchors: [],
    memorySeeds: [],
    fivefoldSeals: [],
    sentries,
    pylons,
    boss,
    terminal,
    shard,
    collectibles: rewardsByChapter[chapter],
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
    sectionBannerTimer: 165,
    sectionBannerTitle: `${meta.code} · ${meta.name}`,
    sectionBannerSubtitle: meta.levelName,
    challengeCleared: false,
    musicState: 'exploration',
    pendingEvents: [],
  };
}

export function buildChapterState(
  chapter: ChapterNumber,
  initialHero?: HeroId,
  options?: { challengeMode?: boolean; combatAssist?: boolean }
): SimState {
  const challengeMode = Boolean(options?.challengeMode && chapter >= 6);
  const combatAssist = Boolean(options?.combatAssist);
  if (chapter === 1) {
    const st = buildChapter1(initialHero ?? 'blitz');
    st.combatAssist = combatAssist;
    return st;
  }
  if (chapter >= 6) {
    return buildAct2Chapter(chapter as 6 | 7 | 8 | 9 | 10, initialHero, challengeMode, combatAssist);
  }
  const st = buildAdvancedChapter(chapter as 2 | 3 | 4 | 5, initialHero);
  st.combatAssist = combatAssist;
  return st;
}

export function buildVerificationCollapseState(initialHero: HeroId = 'blitz'): SimState {
  return buildChapter1(initialHero);
}
