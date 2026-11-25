export type HeroId = 'blitz' | 'nova' | 'grim' | 'echo' | 'volt';

export type ChapterNumber = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10;

export type ActNumber = 1 | 2;

export type GameScreen =
  | 'TITLE_MENU'
  | 'CHAPTER_SELECT'
  | 'PLAYING'
  | 'PAUSED'
  | 'REVELATION'
  | 'SHARD_SEQUENCE'
  | 'CHAPTER_COMPLETE'
  | 'CONVERGENCE'
  | 'EPILOGUE';

export type SectionId = 'A' | 'B1' | 'B2' | 'C' | 'D' | 'E' | 'F' | 'G';

export type SeamWorldState = 'A' | 'B';

export type PerspectivePlane = 'near' | 'far';

export type EndingId = 'total_recall' | 'quiet_world' | 'witness_protocol';

export type UltraState = 'charging' | 'ready' | 'active' | 'cooldown';

export type MusicState =
  | 'exploration'
  | 'puzzle'
  | 'combat'
  | 'boss'
  | 'boss_phase2'
  | 'victory'
  | 'silence';

export type SyncStatus =
  | 'guest_local'
  | 'saved_local'
  | 'syncing'
  | 'cloud_saved'
  | 'offline_pending'
  | 'sync_failed';

export type GardenChoiceValue = 'preserve' | 'release';

export interface HeroWeaponSpec {
  name: string;
  primaryName: string;
  secondaryName: string;
  baseDamage: number;
  secondaryDamage: number;
  range: number;
  style: string;
  ultraName: string;
  ultraDescription: string;
  ultraDurationTicks: number;
  ultraCooldownTicks: number; // ~38s = 2280 ticks
}

export interface HeroSpec {
  id: HeroId;
  number: string;
  name: string;
  concept: string;
  abilityName: string;
  chapterNumber: ChapterNumber;
  chapter: string;
  primaryColor: string;
  secondaryColor: string;
  trimColor: string;
  summary: string;
  verbGuide: string;
  musicIdentity: string;
  runSpeed: number;
  jumpVelocity: number;
  abilityCooldownTicks: number;
  abilityDurationTicks: number;
  weapon: HeroWeaponSpec;
}

export interface InputSnapshot {
  left: boolean;
  right: boolean;
  up: boolean;
  down: boolean;
  jumpHeld: boolean;
  jumpJustPressed: boolean;
  abilityHeld: boolean;
  abilityJustPressed: boolean;
  attackJustPressed: boolean;
  secondaryJustPressed: boolean;
  ultraJustPressed: boolean;
  recordJustPressed: boolean;
  dissolveJustPressed: boolean;
  interactJustPressed: boolean;
  resetJustPressed: boolean;
  switchHeroTo: HeroId | null;
}

export type AnimState =
  | 'idle'
  | 'run'
  | 'jump'
  | 'fall'
  | 'dash'
  | 'flight'
  | 'shield'
  | 'veil'
  | 'hack'
  | 'attack'
  | 'ultra';

export interface TraceFrame {
  x: number;
  y: number;
  vx: number;
  vy: number;
  facing: 1 | -1;
  anim: AnimState;
  abilityActive: boolean;
  attacking: boolean;
  heroId: HeroId;
  width: number;
  height: number;
  plane?: PerspectivePlane;
}

export interface EchoTrace {
  id: number;
  heroId: HeroId;
  frames: TraceFrame[];
  tickIndex: number;
  justSpawned: boolean;
  active: boolean;
  dissolving: boolean;
  dissolveProgress: number;
  x: number;
  y: number;
  prevX: number;
  prevY: number;
  facing: 1 | -1;
  anim: AnimState;
  abilityActive: boolean;
  attacking: boolean;
  width: number;
  height: number;
  plane: PerspectivePlane;
  shieldedByNiche: boolean;
  silenceExposureTicks: number;
}

export interface Platform {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  seamState: 'both' | 'A' | 'B';
  plane?: 'both' | PerspectivePlane;
  kind: 'solid' | 'crumble' | 'veil' | 'barrier' | 'moving' | 'growth' | 'tidal_bridge';
  crumbleTimer: number;
  crumbleBroken: boolean;
  crumbleRespawnTimer: number;
  // Moving platform parameters
  baseX?: number;
  baseY?: number;
  moveAmpX?: number;
  moveAmpY?: number;
  moveSpeed?: number;
  prevX?: number;
  prevY?: number;
  // Growth platform (Ch IX) / Tidal bridge (Ch VII)
  growthSeedId?: string;
  grown?: boolean;
  tidalPhaseRequired?: 'low' | 'high';
}

export interface PressurePlate {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  pressed: boolean;
  pressedByEcho: boolean;
  label?: string;
  requiredHeroId?: HeroId; // Used in Ch X Fivefold Synchronization
  plane?: 'both' | PerspectivePlane;
  circuitPath: Array<{ x: number; y: number }>;
}

export interface Door {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  requiredPlateIds: string[];
  requiredBellIds?: string[];
  requiredSeedIds?: string[];
  openAmount: number;
  prevOpenAmount: number;
  hackOverrideTicks: number;
  lockedByBoss?: boolean;
  lockedByTerminal?: boolean;
  arenaGate?: boolean;
}

export interface SeamGlyph {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  cooldownTicks: number;
  pulse: number;
}

// =========================================================================
// ACT II MECHANIC ENTITIES (Chapters VI - X)
// =========================================================================

export interface SilenceField {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  active: boolean;
  pulsePeriodTicks?: number; // 0 or undefined = always active
  pulseOffsetTicks?: number;
  label?: string;
}

export interface ResonanceNiche {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  label?: string;
}

export interface TidalZone {
  id: string;
  x: number;
  w: number;
  minSurfaceY: number; // High tide (smaller Y = higher water)
  maxSurfaceY: number; // Low tide (larger Y = lower water)
  currentSurfaceY: number;
  periodTicks: number;
  phaseOffset: number;
  currentForceX: number; // Horizontal underwater current force
}

export interface ResonanceBell {
  id: string;
  x: number;
  y: number;
  radius: number;
  frequencyHz: number;
  orderIndex: number; // Sequence order or resonance pitch
  rungTicks: number; // > 0 when actively resonating
  maxRingTicks: number;
  waveRadius: number;
  label: string;
}

export interface PlaneAnchor {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  cooldownTicks: number;
  stabilizedByEcho: boolean;
  label: string;
}

export interface MemorySeed {
  id: string;
  x: number;
  y: number;
  bloomed: boolean;
  bloomProgress: number; // 0..1
  growthType: 'bridge' | 'shield_bloom' | 'overgrowth_clear';
  choiceId?: string; // Optional non-locking Preserve vs Release narrative node
  choicePrompt?: string;
  chosenAction?: GardenChoiceValue | null;
  label: string;
}

export interface FivefoldSeal {
  id: string;
  heroId: HeroId;
  x: number;
  y: number;
  w: number;
  h: number;
  activated: boolean;
  activatedByEcho: boolean;
  label: string;
}

export type RewardCategory =
  | 'weapon_upgrade'
  | 'echo_module'
  | 'phase_capacitor'
  | 'disruption_module'
  | 'boss_key'
  | 'health_cell'
  | 'ultra_fragment'
  | 'lore_fragment'
  | 'secret_relic';

export interface CollectibleItem {
  id: string;
  chapter: ChapterNumber;
  section: SectionId;
  x: number;
  y: number;
  name: string;
  description: string;
  category: RewardCategory;
  archiveEntryId?: string;
  optional?: boolean;
  challengeReward?: boolean;
  collected: boolean;
  bobPhase: number;
}

export interface InventoryItemRecord {
  id: string;
  chapter: ChapterNumber;
  name: string;
  description: string;
  category: RewardCategory;
}

export interface Projectile {
  id: number;
  fromPlayer: boolean;
  heroId?: HeroId;
  x: number;
  y: number;
  prevX: number;
  prevY: number;
  vx: number;
  vy: number;
  radius: number;
  damage: number;
  color: string;
  life: number;
  maxLife: number;
  piercing?: boolean;
  homing?: boolean;
  exposesTarget?: boolean;
  stunsTarget?: boolean;
  reflected?: boolean;
  ringsBells?: boolean;
  hitIds: string[];
}

export interface MeleeSlash {
  id: number;
  x: number;
  y: number;
  w: number;
  h: number;
  facing: 1 | -1;
  damage: number;
  color: string;
  life: number;
  maxLife: number;
  heavy?: boolean;
  exposesTarget?: boolean;
  fromEcho?: boolean;
  hitIds: string[];
}

export interface DamageNumber {
  x: number;
  y: number;
  vy: number;
  value: string;
  color: string;
  life: number;
  maxLife: number;
}

export type SentryState = 'patrol' | 'investigating_echo' | 'alert' | 'hacked' | 'staggered' | 'defeated';

export interface MemorySentry {
  id: string;
  kind: 'sentry' | 'drone' | 'turret' | 'index_shade' | 'choir_wisp' | 'atlas_stalker' | 'thorn_sentinel';
  x: number;
  y: number;
  prevX: number;
  prevY: number;
  baseX: number;
  baseY: number;
  patrolMinX: number;
  patrolMaxX: number;
  facing: 1 | -1;
  hp: number;
  maxHp: number;
  state: SentryState;
  alertMeter: number;
  hackedTicks: number;
  staggerTicks: number;
  exposedTicks: number;
  fireCooldown: number;
  windupTicks: number;
  hitFlash: number;
  targetX: number;
  targetY: number;
  visionRange: number;
  visionAngle: number;
  targetEchoId: number | null;
  plane?: 'both' | PerspectivePlane;
  silencesEcho?: boolean; // Index Shades in Ch VI disrupt nearby unshielded Echoes
}

export interface BossPylon {
  id: string;
  label: string;
  x: number;
  y: number;
  w: number;
  h: number;
  active: boolean;
  activatedByEcho: boolean;
  requiredHeroId?: HeroId;
}

export interface CrimsonShade {
  active: boolean;
  frames: Array<{ x: number; y: number; facing: 1 | -1 }>;
  tickIndex: number;
  x: number;
  y: number;
  prevX: number;
  prevY: number;
  facing: 1 | -1;
}

export interface BossClone {
  x: number;
  y: number;
  isReal: boolean;
  alpha: number;
}

export type BossArchetype =
  | 'corruptor'       // Ch 1 (Blitz)
  | 'aether_seraph'   // Ch 2 (Nova)
  | 'iron_archivist'  // Ch 3 (Grim)
  | 'mirror_phantom'  // Ch 4 (Echo)
  | 'prime_engine'    // Ch 5 (Volt)
  | 'index_warden'    // Ch 6 (Quiet Stacks)
  | 'choir_engine'    // Ch 7 (Drowned Choir)
  | 'atlas_eater'     // Ch 8 (Unwritten Atlas)
  | 'the_gardener'    // Ch 9 (Garden of Unsent Things)
  | 'prime_echo';     // Ch 10 (Boundary Engine — Final Boss)

export type BossPhaseState =
  | 'dormant'
  | 'entrance'
  | 'idle'
  | 'recording'
  | 'telegraph'
  | 'attack_active'
  | 'shade_active'
  | 'staggered'
  | 'defeated';

export interface ChapterBoss {
  archetype: BossArchetype;
  name: string;
  title: string;
  x: number;
  y: number;
  prevX: number;
  prevY: number;
  homeX: number;
  homeY: number;
  arenaMinX: number;
  arenaMaxX: number;
  triggerX: number;
  hp: number;
  maxHp: number;
  phase: 1 | 2 | 3;
  maxPhases: 2 | 3;
  state: BossPhaseState;
  stateTimer: number;
  attackPatternIndex: number;
  overloadProgress: number;
  shielded: boolean;
  exposedTicks: number;
  hackedTicks: number;
  recordedFrames: Array<{ x: number; y: number; facing: 1 | -1 }>;
  shade: CrimsonShade;
  clones: BossClone[];
  coreRotation: number;
  hitFlash: number;
  rewardGranted: boolean;
  telegraphLabel: string;
  phaseLabel?: string;
  rotationWarningTicks?: number; // Ch VIII Atlas Eater arena rotation warning
  arenaFlipped?: boolean;
}

export interface ArchiveTerminal {
  x: number;
  y: number;
  w: number;
  h: number;
  activated: boolean;
  playerInRange: boolean;
  title: string;
  classification: string;
  origin: string;
  process: string;
  lines: string[];
  archiveEntryId?: string;
}

export interface NeuralShardEntity {
  chapter: ChapterNumber;
  shardName: string;
  x: number;
  y: number;
  collected: boolean;
  stabilizeProgress: number;
}

export interface Checkpoint {
  id: SectionId;
  x: number;
  y: number;
  title: string;
  subtitle: string;
  reached: boolean;
}

export interface DiegeticCue {
  id: string;
  x: number;
  y: number;
  text: string;
  subtext?: string;
  veilOnly?: boolean;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  life: number;
  maxLife: number;
  color: string;
  kind: 'square' | 'ring' | 'spark' | 'shard' | 'wave' | 'petal';
}

export interface PlayerEntity {
  x: number;
  y: number;
  prevX: number;
  prevY: number;
  vx: number;
  vy: number;
  w: number;
  h: number;
  facing: 1 | -1;
  grounded: boolean;
  inWater: boolean;
  inSilenceField: boolean;
  inNiche: boolean;
  plane: PerspectivePlane;
  coyoteTicks: number;
  jumpBufferTicks: number;
  heroId: HeroId;
  anim: AnimState;
  hp: number;
  maxHp: number;
  shieldCharges: number;
  maxShieldCharges: number;
  counterCharged: boolean;
  weaponLevel: number;
  echoAnchorLevel: number;
  disruptionLevel: number;
  verificationCoreReady: boolean;
  flightFuel: number;
  abilityTimer: number;
  abilityCooldown: number;
  attackCooldown: number;
  secondaryCooldown: number;
  comboStep: number;
  comboResetTicks: number;
  ultraCharge: number; // 0..100
  ultraState: UltraState;
  ultraActiveTicks: number;
  ultraCooldownTicks: number;
  ultraMaxCooldownTicks: number;
  invulnTicks: number;
  hitFlashTicks: number;
  squashX: number;
  squashY: number;
  dashAfterimages: Array<{ x: number; y: number; facing: 1 | -1; alpha: number; color: string }>;
}

export interface SimEvent {
  type:
    | 'footstep'
    | 'jump'
    | 'land'
    | 'dash'
    | 'ability'
    | 'attack'
    | 'secondary_attack'
    | 'ultra_activate'
    | 'ultra_ready'
    | 'ultra_unavailable'
    | 'enemy_attack'
    | 'enemy_hit'
    | 'enemy_defeat'
    | 'player_hit'
    | 'shield_reflect'
    | 'item_pickup'
    | 'record_start'
    | 'record_release'
    | 'trace_dissolve'
    | 'silence_disrupt'
    | 'seam_shift'
    | 'plane_shift'
    | 'bell_ring'
    | 'seed_bloom'
    | 'garden_choice'
    | 'fivefold_sync'
    | 'plate_press'
    | 'door_open'
    | 'sentry_bait'
    | 'sentry_alert'
    | 'player_reset'
    | 'boss_enter'
    | 'boss_attack'
    | 'boss_phase'
    | 'boss_record'
    | 'boss_shade'
    | 'boss_overload'
    | 'boss_defeat'
    | 'terminal_open'
    | 'shard_collect'
    | 'checkpoint'
    | 'challenge_clear';
  heroId?: HeroId;
  sectionId?: SectionId;
  chapter?: ChapterNumber;
  label?: string;
  frequencyHz?: number;
  choiceId?: string;
  choiceValue?: GardenChoiceValue;
  archiveEntryId?: string;
  item?: InventoryItemRecord;
}

export interface SectionDefinition {
  id: SectionId;
  code: string;
  title: string;
  subtitle: string;
  spawnX: number;
  spawnY: number;
  startX: number;
}

export type RealmTheme =
  | 'indigo'
  | 'horizon'
  | 'shelter'
  | 'reflection'
  | 'circuit'
  | 'quiet_stacks'
  | 'drowned_choir'
  | 'unwritten_atlas'
  | 'unsent_garden'
  | 'boundary_engine';

export interface SimState {
  chapter: ChapterNumber;
  chapterName: string;
  chapterSubtitle: string;
  realmTheme: RealmTheme;
  challengeMode: boolean;
  combatAssist: boolean;
  tick: number;
  worldWidth: number;
  worldHeight: number;
  cameraX: number;
  cameraY: number;
  prevCameraX: number;
  prevCameraY: number;
  shakeIntensity: number;
  hitstopTicks: number;
  seamState: SeamWorldState;
  seamFlashTicks: number;
  planeFlashTicks: number;
  currentSection: SectionId;
  sections: SectionDefinition[];
  activeCheckpointId: SectionId;
  spawnX: number;
  spawnY: number;
  player: PlayerEntity;
  isRecording: boolean;
  recordBuffer: TraceFrame[];
  maxRecordTicks: number;
  echoTraces: EchoTrace[];
  maxSimultaneousTraces: number;
  nextTraceId: number;
  nextProjectileId: number;
  platforms: Platform[];
  plates: PressurePlate[];
  doors: Door[];
  seams: SeamGlyph[];
  // Act II mechanic collections
  silenceFields: SilenceField[];
  resonanceNiches: ResonanceNiche[];
  tidalZones: TidalZone[];
  resonanceBells: ResonanceBell[];
  planeAnchors: PlaneAnchor[];
  memorySeeds: MemorySeed[];
  fivefoldSeals: FivefoldSeal[];
  sentries: MemorySentry[];
  pylons: BossPylon[];
  boss: ChapterBoss;
  terminal: ArchiveTerminal;
  shard: NeuralShardEntity;
  collectibles: CollectibleItem[];
  inventory: InventoryItemRecord[];
  projectiles: Projectile[];
  slashes: MeleeSlash[];
  damageNumbers: DamageNumber[];
  checkpoints: Checkpoint[];
  cues: DiegeticCue[];
  particles: Particle[];
  veilActive: boolean;
  trueSightActive: boolean;
  hackPulseTimer: number;
  hackPulseOrigin: { x: number; y: number };
  resetFadeTicks: number;
  shardSequenceTimer: number;
  pickupToastTimer: number;
  pickupToastItem: InventoryItemRecord | null;
  ultraNoticeTimer: number;
  ultraNoticeText: string;
  sectionBannerTimer: number;
  sectionBannerTitle: string;
  sectionBannerSubtitle: string;
  challengeCleared: boolean;
  musicState: MusicState;
  pendingEvents: SimEvent[];
}

export interface HudSnapshot {
  chapter: ChapterNumber;
  chapterName: string;
  heroId: HeroId;
  hp: number;
  maxHp: number;
  shieldCharges: number;
  maxShieldCharges: number;
  weaponName: string;
  weaponLevel: number;
  flightFuel: number;
  inventory: InventoryItemRecord[];
  sectionId: SectionId;
  sectionTitle: string;
  sectionSubtitle: string;
  sectionBannerAlpha: number;
  abilityReadyRatio: number;
  abilityActive: boolean;
  ultraCharge: number;
  ultraState: UltraState;
  ultraCooldownSec: number;
  ultraName: string;
  ultraNoticeText: string;
  pickupToastItem: InventoryItemRecord | null;
  pickupToastAlpha: number;
  isRecording: boolean;
  recordProgress: number;
  recordSecondsLeft: number;
  activeTraceCount: number;
  maxTraces: number;
  traceRemainingRatios: number[];
  seamState: SeamWorldState;
  plane: PerspectivePlane;
  inSilenceField: boolean;
  inNiche: boolean;
  inWater: boolean;
  fivefoldCount: number;
  fivefoldTotal: number;
  challengeMode: boolean;
  bossActive: boolean;
  bossName: string;
  bossHp: number;
  bossMaxHp: number;
  bossPhase: number;
  bossMaxPhases: number;
  bossState: BossPhaseState;
  bossTelegraph: string;
  bossOverload: number;
  bossShielded: boolean;
  nearTerminal: boolean;
  terminalActivated: boolean;
  nearGardenChoice: { seedId: string; choiceId: string; prompt: string } | null;
  shardCollected: boolean;
  contextHint: string;
}

export interface BehaviorLedger {
  echoTracesReleased: number;
  dualEchoSyncs: number;
  seamsShifted: number;
  sentriesBaited: number;
  enemiesDefeated: number;
  ultrasActivated: number;
  itemsCollected: string[];
  resets: number;
  heroesUsed: HeroId[];
  unlockedChapters: ChapterNumber[];
  completedChapters: ChapterNumber[];
  shardsCollected: ChapterNumber[];
  bossesDefeated: ChapterNumber[];
  bossDefeated: boolean;
  terminalRead: boolean;
  shardAcquired: boolean;
  chosenEnding: EndingId | null;
  completedEndings: EndingId[];
  discoveredArchiveIds: string[];
  unlockedAchievements: string[];
  chapter9Choices: Record<string, GardenChoiceValue>;
  challengeRoomsCleared: ChapterNumber[];
  lastUpdatedIso: string;
}

export interface KeybindConfig {
  moveLeft: string;
  moveRight: string;
  jump: string;
  ability: string;
  attack: string;
  secondary: string;
  ultra: string;
  recordEcho: string;
  dissolveEcho: string;
  interact: string;
  reset: string;
}

export interface AccessibilitySettings {
  muted: boolean;
  masterVolume: number; // 0..1
  musicVolume: number;  // 0..1
  sfxVolume: number;    // 0..1
  reducedMotion: boolean;
  highContrast: boolean;
  showTrajectoryGuides: boolean;
  textSize: 'normal' | 'large';
  audioVisualIndicators: boolean;
  combatAssist: boolean;
  keybinds: KeybindConfig;
}

export interface CampaignSavePayload {
  schemaVersion: 2;
  saveVersion: number;
  updatedAtIso: string;
  currentChapter: ChapterNumber;
  currentSection: SectionId;
  activeHeroId: HeroId;
  unlockedChapters: ChapterNumber[];
  completedChapters: ChapterNumber[];
  bossesDefeated: ChapterNumber[];
  shardsCollected: ChapterNumber[];
  unlockedHeroes: HeroId[];
  collectedItems: string[];
  discoveredArchiveIds: string[];
  unlockedAchievements: string[];
  chapter9Choices: Record<string, GardenChoiceValue>;
  challengeRoomsCleared: ChapterNumber[];
  completedEndings: EndingId[];
  chosenEnding: EndingId | null;
  accessibility: AccessibilitySettings;
}

export interface UserProfileRecord {
  uid: string;
  email: string;
  displayName: string;
  createdAt: string;
  updatedAt: string;
}

export interface CloudSaveRecord {
  slotKey: 'primary' | 'backup';
  schemaVersion: number;
  saveVersion: number;
  currentChapter: ChapterNumber;
  shardsCount: number;
  completionPercent: number;
  savePayload: CampaignSavePayload;
  updatedAt: string;
}
