import type {
  AccessibilitySettings,
  CampaignSavePayload,
  ChapterNumber,
  EndingId,
  GardenChoiceValue,
  HeroId,
  KeybindConfig,
  SectionId,
} from './types.ts';

export const CURRENT_SAVE_SCHEMA_VERSION = 2;

export const ALL_CHAPTERS: ChapterNumber[] = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
export const ALL_HEROES: HeroId[] = ['blitz', 'nova', 'grim', 'echo', 'volt'];
export const VALID_CHAPTER_SET = new Set<ChapterNumber>(ALL_CHAPTERS);
export const VALID_HERO_SET = new Set<HeroId>(ALL_HEROES);
export const VALID_SECTION_SET = new Set<SectionId>(['A', 'B1', 'B2', 'C', 'D', 'E', 'F', 'G']);
export const VALID_ENDING_SET = new Set<EndingId>([
  'total_recall',
  'quiet_world',
  'witness_protocol',
]);

export function defaultKeybinds(): KeybindConfig {
  return {
    moveLeft: 'KeyA',
    moveRight: 'KeyD',
    jump: 'Space',
    ability: 'ShiftLeft',
    attack: 'KeyZ',
    secondary: 'KeyX',
    ultra: 'KeyU',
    recordEcho: 'KeyE',
    dissolveEcho: 'KeyQ',
    interact: 'KeyF',
    reset: 'KeyR',
  };
}

export function sanitizeKeybinds(raw: unknown): KeybindConfig {
  const def = defaultKeybinds();
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return def;
  const obj = raw as Record<string, unknown>;
  const safeCode = (v: unknown, fallback: string) =>
    typeof v === 'string' && /^[A-Za-z0-9]{2,20}$/.test(v) ? v : fallback;
  return {
    moveLeft: safeCode(obj.moveLeft, def.moveLeft),
    moveRight: safeCode(obj.moveRight, def.moveRight),
    jump: safeCode(obj.jump, def.jump),
    ability: safeCode(obj.ability, def.ability),
    attack: safeCode(obj.attack, def.attack),
    secondary: safeCode(obj.secondary, def.secondary),
    ultra: safeCode(obj.ultra, def.ultra),
    recordEcho: safeCode(obj.recordEcho, def.recordEcho),
    dissolveEcho: safeCode(obj.dissolveEcho, def.dissolveEcho),
    interact: safeCode(obj.interact, def.interact),
    reset: safeCode(obj.reset, def.reset),
  };
}

export function defaultAccessibilitySettings(): AccessibilitySettings {
  const prefersReduced =
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  return {
    muted: false,
    masterVolume: 0.9,
    musicVolume: 0.8,
    sfxVolume: 0.95,
    reducedMotion: prefersReduced,
    highContrast: false,
    showTrajectoryGuides: true,
    textSize: 'normal',
    audioVisualIndicators: true,
    combatAssist: false,
    keybinds: defaultKeybinds(),
  };
}

export function sanitizeAccessibilitySettings(raw: unknown): AccessibilitySettings {
  const def = defaultAccessibilitySettings();
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return def;
  const obj = raw as Record<string, unknown>;
  const clamp01 = (v: unknown, fallback: number) =>
    typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.min(1, v)) : fallback;

  return {
    muted: typeof obj.muted === 'boolean' ? obj.muted : def.muted,
    masterVolume: clamp01(obj.masterVolume, def.masterVolume),
    musicVolume: clamp01(obj.musicVolume, def.musicVolume),
    sfxVolume: clamp01(obj.sfxVolume, def.sfxVolume),
    reducedMotion: typeof obj.reducedMotion === 'boolean' ? obj.reducedMotion : def.reducedMotion,
    highContrast: typeof obj.highContrast === 'boolean' ? obj.highContrast : def.highContrast,
    showTrajectoryGuides:
      typeof obj.showTrajectoryGuides === 'boolean'
        ? obj.showTrajectoryGuides
        : def.showTrajectoryGuides,
    textSize: obj.textSize === 'large' ? 'large' : 'normal',
    audioVisualIndicators:
      typeof obj.audioVisualIndicators === 'boolean'
        ? obj.audioVisualIndicators
        : def.audioVisualIndicators,
    combatAssist: typeof obj.combatAssist === 'boolean' ? obj.combatAssist : def.combatAssist,
    keybinds: sanitizeKeybinds(obj.keybinds),
  };
}

function safeChapterArray(v: unknown): ChapterNumber[] {
  if (!Array.isArray(v)) return [];
  const unique = new Set<ChapterNumber>();
  for (const item of v) {
    if (typeof item === 'number' && VALID_CHAPTER_SET.has(item as ChapterNumber)) {
      unique.add(item as ChapterNumber);
    }
  }
  return Array.from(unique).sort((a, b) => a - b);
}

function safeStringArray(v: unknown, maxLen = 200): string[] {
  if (!Array.isArray(v)) return [];
  const unique = new Set<string>();
  for (const item of v) {
    if (typeof item === 'string' && item.length > 0 && item.length <= 80) {
      unique.add(item);
      if (unique.size >= maxLen) break;
    }
  }
  return Array.from(unique);
}

function safeGardenChoices(v: unknown): Record<string, GardenChoiceValue> {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return {};
  const out: Record<string, GardenChoiceValue> = {};
  const entries = Object.entries(v as Record<string, unknown>).slice(0, 20);
  for (const [k, val] of entries) {
    if (k.length > 0 && k.length <= 64 && (val === 'preserve' || val === 'release')) {
      out[k] = val;
    }
  }
  return out;
}

export function createEmptyCampaignSave(): CampaignSavePayload {
  return {
    schemaVersion: CURRENT_SAVE_SCHEMA_VERSION,
    saveVersion: 1,
    updatedAtIso: new Date().toISOString(),
    currentChapter: 1,
    currentSection: 'A',
    activeHeroId: 'blitz',
    unlockedChapters: [1],
    completedChapters: [],
    bossesDefeated: [],
    shardsCollected: [],
    unlockedHeroes: [...ALL_HEROES],
    collectedItems: [],
    discoveredArchiveIds: [],
    unlockedAchievements: [],
    chapter9Choices: {},
    challengeRoomsCleared: [],
    completedEndings: [],
    chosenEnding: null,
    accessibility: defaultAccessibilitySettings(),
  };
}

/**
 * Strictly validates, migrates, and sanitizes campaign save payloads.
 * Enforces sequential boss-unlock invariants (Ch 1 always unlocked; Ch N requires boss N-1 defeated).
 * Strips any unexpected/transient keys (such as raw Echo movement frames or Behavior Ledger telemetry).
 */
export function sanitizeCampaignSave(raw: unknown): CampaignSavePayload {
  const base = createEmptyCampaignSave();
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return base;
  const obj = raw as Record<string, unknown>;

  const bossesDefeated = safeChapterArray(obj.bossesDefeated);
  const shardsCollected = safeChapterArray(obj.shardsCollected);
  const completedChapters = safeChapterArray(obj.completedChapters).filter((ch) =>
    bossesDefeated.includes(ch)
  );
  const challengeRoomsCleared = safeChapterArray(obj.challengeRoomsCleared).filter(
    (ch) => ch >= 6 && bossesDefeated.includes((ch - 1) as ChapterNumber)
  );

  // Enforce sequential unlock invariant across all 10 chapters
  const unlockedChapters: ChapterNumber[] = [1];
  for (const ch of [2, 3, 4, 5, 6, 7, 8, 9, 10] as ChapterNumber[]) {
    const prev = (ch - 1) as ChapterNumber;
    if (bossesDefeated.includes(prev)) {
      unlockedChapters.push(ch);
    }
  }

  const rawChapter =
    typeof obj.currentChapter === 'number' && VALID_CHAPTER_SET.has(obj.currentChapter as ChapterNumber)
      ? (obj.currentChapter as ChapterNumber)
      : 1;
  const currentChapter: ChapterNumber = unlockedChapters.includes(rawChapter)
    ? rawChapter
    : unlockedChapters[unlockedChapters.length - 1];

  const currentSection: SectionId =
    typeof obj.currentSection === 'string' && VALID_SECTION_SET.has(obj.currentSection as SectionId)
      ? (obj.currentSection as SectionId)
      : 'A';

  const activeHeroId: HeroId =
    typeof obj.activeHeroId === 'string' && VALID_HERO_SET.has(obj.activeHeroId as HeroId)
      ? (obj.activeHeroId as HeroId)
      : 'blitz';

  const chosenEnding: EndingId | null =
    typeof obj.chosenEnding === 'string' && VALID_ENDING_SET.has(obj.chosenEnding as EndingId)
      ? (obj.chosenEnding as EndingId)
      : null;

  const completedEndingsSet = new Set<EndingId>();
  if (Array.isArray(obj.completedEndings)) {
    for (const item of obj.completedEndings) {
      if (typeof item === 'string' && VALID_ENDING_SET.has(item as EndingId)) {
        completedEndingsSet.add(item as EndingId);
      }
    }
  }
  if (chosenEnding) completedEndingsSet.add(chosenEnding);

  const saveVersion =
    typeof obj.saveVersion === 'number' && Number.isFinite(obj.saveVersion) && obj.saveVersion >= 1
      ? Math.floor(obj.saveVersion)
      : 1;

  const updatedAtIso =
    typeof obj.updatedAtIso === 'string' && !Number.isNaN(Date.parse(obj.updatedAtIso))
      ? obj.updatedAtIso
      : new Date().toISOString();

  return {
    schemaVersion: CURRENT_SAVE_SCHEMA_VERSION,
    saveVersion,
    updatedAtIso,
    currentChapter,
    currentSection,
    activeHeroId,
    unlockedChapters,
    completedChapters,
    bossesDefeated,
    shardsCollected,
    unlockedHeroes: [...ALL_HEROES],
    collectedItems: safeStringArray(obj.collectedItems, 250),
    discoveredArchiveIds: safeStringArray(obj.discoveredArchiveIds, 250),
    unlockedAchievements: safeStringArray(obj.unlockedAchievements, 100),
    chapter9Choices: safeGardenChoices(obj.chapter9Choices),
    challengeRoomsCleared,
    completedEndings: Array.from(completedEndingsSet),
    chosenEnding,
    accessibility: sanitizeAccessibilitySettings(obj.accessibility),
  };
}

export function computeCompletionPercent(save: CampaignSavePayload): number {
  const chapterScore = (save.completedChapters.length / 10) * 60;
  const shardScore = (save.shardsCollected.length / 10) * 20;
  const endingScore = save.completedEndings.length > 0 ? 10 : 0;
  const achievementScore = Math.min(10, (save.unlockedAchievements.length / 9) * 10);
  return Math.min(100, Math.round(chapterScore + shardScore + endingScore + achievementScore));
}

/**
 * Safely merges compatible guest and cloud saves without destroying unlocked chapters,
 * recovered Shards/Records, achievements, archive entries, or witnessed endings.
 */
export function mergeCampaignSaves(
  cloudRaw: CampaignSavePayload,
  localRaw: CampaignSavePayload
): CampaignSavePayload {
  const cloud = sanitizeCampaignSave(cloudRaw);
  const local = sanitizeCampaignSave(localRaw);

  const bossesDefeated = Array.from(new Set([...cloud.bossesDefeated, ...local.bossesDefeated])).sort(
    (a, b) => a - b
  ) as ChapterNumber[];
  const shardsCollected = Array.from(new Set([...cloud.shardsCollected, ...local.shardsCollected])).sort(
    (a, b) => a - b
  ) as ChapterNumber[];
  const completedChapters = Array.from(
    new Set([...cloud.completedChapters, ...local.completedChapters])
  ).sort((a, b) => a - b) as ChapterNumber[];
  const challengeRoomsCleared = Array.from(
    new Set([...cloud.challengeRoomsCleared, ...local.challengeRoomsCleared])
  ).sort((a, b) => a - b) as ChapterNumber[];
  const collectedItems = Array.from(new Set([...cloud.collectedItems, ...local.collectedItems]));
  const discoveredArchiveIds = Array.from(
    new Set([...cloud.discoveredArchiveIds, ...local.discoveredArchiveIds])
  );
  const unlockedAchievements = Array.from(
    new Set([...cloud.unlockedAchievements, ...local.unlockedAchievements])
  );
  const completedEndings = Array.from(
    new Set([...cloud.completedEndings, ...local.completedEndings])
  );

  const cloudNewer = Date.parse(cloud.updatedAtIso) >= Date.parse(local.updatedAtIso);
  const chapter9Choices: Record<string, GardenChoiceValue> = cloudNewer
    ? { ...local.chapter9Choices, ...cloud.chapter9Choices }
    : { ...cloud.chapter9Choices, ...local.chapter9Choices };

  const highestChapter = Math.max(cloud.currentChapter, local.currentChapter) as ChapterNumber;

  return sanitizeCampaignSave({
    schemaVersion: CURRENT_SAVE_SCHEMA_VERSION,
    saveVersion: Math.max(cloud.saveVersion, local.saveVersion) + 1,
    updatedAtIso: new Date().toISOString(),
    currentChapter: highestChapter,
    currentSection: cloudNewer ? cloud.currentSection : local.currentSection,
    activeHeroId: cloudNewer ? cloud.activeHeroId : local.activeHeroId,
    unlockedChapters: [], // Recalculated securely by sanitizeCampaignSave from bossesDefeated
    completedChapters,
    bossesDefeated,
    shardsCollected,
    unlockedHeroes: [...ALL_HEROES],
    collectedItems,
    discoveredArchiveIds,
    unlockedAchievements,
    chapter9Choices,
    challengeRoomsCleared,
    completedEndings,
    chosenEnding: cloudNewer
      ? cloud.chosenEnding ?? local.chosenEnding
      : local.chosenEnding ?? cloud.chosenEnding,
    accessibility: local.accessibility,
  });
}

export function hasMeaningfulProgress(save: CampaignSavePayload): boolean {
  return (
    save.bossesDefeated.length > 0 ||
    save.shardsCollected.length > 0 ||
    save.collectedItems.length > 0 ||
    save.discoveredArchiveIds.length > 0 ||
    save.unlockedAchievements.length > 0 ||
    save.completedEndings.length > 0
  );
}
