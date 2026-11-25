import {
  ALL_CHAPTERS,
  VALID_CHAPTER_SET,
  VALID_ENDING_SET,
  VALID_HERO_SET,
  defaultAccessibilitySettings,
  sanitizeAccessibilitySettings,
} from './saveSchema.ts';
import type {
  AccessibilitySettings,
  BehaviorLedger,
  CampaignSavePayload,
  ChapterNumber,
  EndingId,
  GardenChoiceValue,
  HeroId,
} from './types.ts';

export { defaultAccessibilitySettings, sanitizeAccessibilitySettings };

const LEDGER_KEY = 'echoes_behavior_ledger_v3';
const LEGACY_LEDGER_KEY_V2 = 'echoes_behavior_ledger_v2';
const LEGACY_LEDGER_KEY_V1 = 'echoes_behavior_ledger_v1';
const SETTINGS_KEY = 'echoes_accessibility_v4';
const LEGACY_SETTINGS_KEY_V3 = 'echoes_accessibility_v3';

export function createEmptyLedger(): BehaviorLedger {
  return {
    echoTracesReleased: 0,
    dualEchoSyncs: 0,
    seamsShifted: 0,
    sentriesBaited: 0,
    enemiesDefeated: 0,
    ultrasActivated: 0,
    itemsCollected: [],
    resets: 0,
    heroesUsed: ['blitz'],
    unlockedChapters: [1],
    completedChapters: [],
    shardsCollected: [],
    bossesDefeated: [],
    bossDefeated: false,
    terminalRead: false,
    shardAcquired: false,
    chosenEnding: null,
    completedEndings: [],
    discoveredArchiveIds: [],
    unlockedAchievements: [],
    chapter9Choices: {},
    challengeRoomsCleared: [],
    lastUpdatedIso: new Date().toISOString(),
  };
}

function safeNonNegInt(v: unknown): number {
  if (typeof v !== 'number' || !Number.isFinite(v) || v < 0) return 0;
  return Math.floor(v);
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

function safeStringArray(v: unknown, maxLen = 250): string[] {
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
  for (const [k, val] of Object.entries(v as Record<string, unknown>).slice(0, 20)) {
    if (k.length > 0 && k.length <= 64 && (val === 'preserve' || val === 'release')) {
      out[k] = val;
    }
  }
  return out;
}

/**
 * Strictly sanitizes potentially corrupted, incomplete, or tampered ledger data.
 * Enforces chapter unlock invariants across all 10 chapters:
 * Chapter 1 is always unlocked; Chapter N (N > 1) requires Boss N-1 defeated.
 */
export function sanitizeBehaviorLedger(raw: unknown): BehaviorLedger {
  const base = createEmptyLedger();
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return base;
  }
  const obj = raw as Record<string, unknown>;

  const heroesUsed: HeroId[] = Array.isArray(obj.heroesUsed)
    ? Array.from(
        new Set(
          obj.heroesUsed.filter(
            (h): h is HeroId => typeof h === 'string' && VALID_HERO_SET.has(h as HeroId)
          )
        )
      )
    : ['blitz'];
  if (heroesUsed.length === 0) heroesUsed.push('blitz');

  const itemsCollected = safeStringArray(obj.itemsCollected, 250);
  const discoveredArchiveIds = safeStringArray(obj.discoveredArchiveIds, 250);
  const unlockedAchievements = safeStringArray(obj.unlockedAchievements, 100);
  const chapter9Choices = safeGardenChoices(obj.chapter9Choices);

  const bossesDefeated = safeChapterArray(obj.bossesDefeated);
  const shardsCollected = safeChapterArray(obj.shardsCollected);
  const completedChapters = safeChapterArray(obj.completedChapters).filter((ch) =>
    bossesDefeated.includes(ch)
  );
  const challengeRoomsCleared = safeChapterArray(obj.challengeRoomsCleared).filter(
    (ch) => ch >= 6 && bossesDefeated.includes((ch - 1) as ChapterNumber)
  );

  const unlockedChapters: ChapterNumber[] = [1];
  for (const ch of ALL_CHAPTERS.slice(1)) {
    const prev = (ch - 1) as ChapterNumber;
    if (bossesDefeated.includes(prev)) {
      unlockedChapters.push(ch);
    }
  }

  const chosenEnding =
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

  return {
    echoTracesReleased: safeNonNegInt(obj.echoTracesReleased),
    dualEchoSyncs: safeNonNegInt(obj.dualEchoSyncs),
    seamsShifted: safeNonNegInt(obj.seamsShifted),
    sentriesBaited: safeNonNegInt(obj.sentriesBaited),
    enemiesDefeated: safeNonNegInt(obj.enemiesDefeated),
    ultrasActivated: safeNonNegInt(obj.ultrasActivated),
    itemsCollected,
    resets: safeNonNegInt(obj.resets),
    heroesUsed,
    unlockedChapters,
    completedChapters,
    shardsCollected,
    bossesDefeated,
    bossDefeated: bossesDefeated.length > 0,
    terminalRead: Boolean(obj.terminalRead),
    shardAcquired: shardsCollected.length > 0,
    chosenEnding,
    completedEndings: Array.from(completedEndingsSet),
    discoveredArchiveIds,
    unlockedAchievements,
    chapter9Choices,
    challengeRoomsCleared,
    lastUpdatedIso:
      typeof obj.lastUpdatedIso === 'string' ? obj.lastUpdatedIso : new Date().toISOString(),
  };
}

export function loadBehaviorLedger(): BehaviorLedger {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return createEmptyLedger();
    const raw =
      window.localStorage.getItem(LEDGER_KEY) ??
      window.localStorage.getItem(LEGACY_LEDGER_KEY_V2) ??
      window.localStorage.getItem(LEGACY_LEDGER_KEY_V1);
    if (!raw) return createEmptyLedger();
    const parsed: unknown = JSON.parse(raw);
    return sanitizeBehaviorLedger(parsed);
  } catch {
    return createEmptyLedger();
  }
}

export function saveBehaviorLedger(ledger: BehaviorLedger): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    const sanitized = sanitizeBehaviorLedger({
      ...ledger,
      lastUpdatedIso: new Date().toISOString(),
    });
    window.localStorage.setItem(LEDGER_KEY, JSON.stringify(sanitized));
  } catch {
    // Ignore storage quota / sandbox restrictions gracefully
  }
}

/**
 * Hydrates campaign progression fields from a validated CampaignSavePayload into
 * the local BehaviorLedger while keeping local telemetry stats intact.
 */
export function applyCampaignSaveToLedger(
  currentLedger: BehaviorLedger,
  save: CampaignSavePayload
): BehaviorLedger {
  const next = sanitizeBehaviorLedger({
    ...currentLedger,
    unlockedChapters: save.unlockedChapters,
    completedChapters: save.completedChapters,
    bossesDefeated: save.bossesDefeated,
    shardsCollected: save.shardsCollected,
    itemsCollected: Array.from(new Set([...currentLedger.itemsCollected, ...save.collectedItems])),
    discoveredArchiveIds: Array.from(
      new Set([...currentLedger.discoveredArchiveIds, ...save.discoveredArchiveIds])
    ),
    unlockedAchievements: Array.from(
      new Set([...currentLedger.unlockedAchievements, ...save.unlockedAchievements])
    ),
    chapter9Choices: { ...currentLedger.chapter9Choices, ...save.chapter9Choices },
    challengeRoomsCleared: save.challengeRoomsCleared,
    completedEndings: save.completedEndings,
    chosenEnding: save.chosenEnding,
    bossDefeated: save.bossesDefeated.length > 0,
    shardAcquired: save.shardsCollected.length > 0,
    lastUpdatedIso: save.updatedAtIso,
  });
  saveBehaviorLedger(next);
  return next;
}

export function recordLedgerHero(ledger: BehaviorLedger, heroId: HeroId): BehaviorLedger {
  if (ledger.heroesUsed.includes(heroId)) return ledger;
  const next = sanitizeBehaviorLedger({ ...ledger, heroesUsed: [...ledger.heroesUsed, heroId] });
  saveBehaviorLedger(next);
  return next;
}

export function recordLedgerItem(ledger: BehaviorLedger, itemId: string): BehaviorLedger {
  if (ledger.itemsCollected.includes(itemId)) return ledger;
  const next = sanitizeBehaviorLedger({
    ...ledger,
    itemsCollected: [...ledger.itemsCollected, itemId],
  });
  saveBehaviorLedger(next);
  return next;
}

export function recordArchiveDiscovery(ledger: BehaviorLedger, archiveId: string): BehaviorLedger {
  if (!archiveId || ledger.discoveredArchiveIds.includes(archiveId)) return ledger;
  const next = sanitizeBehaviorLedger({
    ...ledger,
    discoveredArchiveIds: [...ledger.discoveredArchiveIds, archiveId],
  });
  saveBehaviorLedger(next);
  return next;
}

export function recordGardenChoice(
  ledger: BehaviorLedger,
  choiceId: string,
  value: GardenChoiceValue
): BehaviorLedger {
  const next = sanitizeBehaviorLedger({
    ...ledger,
    chapter9Choices: {
      ...ledger.chapter9Choices,
      [choiceId]: value,
    },
  });
  saveBehaviorLedger(next);
  return next;
}

export function recordChallengeRoomCleared(
  ledger: BehaviorLedger,
  chapter: ChapterNumber
): BehaviorLedger {
  if (chapter < 6 || ledger.challengeRoomsCleared.includes(chapter)) return ledger;
  const next = sanitizeBehaviorLedger({
    ...ledger,
    challengeRoomsCleared: [...ledger.challengeRoomsCleared, chapter],
  });
  saveBehaviorLedger(next);
  return next;
}

/**
 * Grants a chapter's boss victory idempotently and unlocks Chapter N+1 (up to Chapter X).
 */
export function recordChapterBossVictory(
  ledger: BehaviorLedger,
  chapter: ChapterNumber
): BehaviorLedger {
  const bossesDefeated = Array.from(new Set([...ledger.bossesDefeated, chapter])).sort(
    (a, b) => a - b
  ) as ChapterNumber[];
  const unlockedSet = new Set<ChapterNumber>(ledger.unlockedChapters);
  unlockedSet.add(chapter);
  if (chapter < 10) {
    unlockedSet.add((chapter + 1) as ChapterNumber);
  }
  const archiveIds = new Set(ledger.discoveredArchiveIds);
  if (chapter === 10) archiveIds.add('boss_prime_echo');

  const next = sanitizeBehaviorLedger({
    ...ledger,
    bossesDefeated,
    bossDefeated: true,
    unlockedChapters: Array.from(unlockedSet),
    discoveredArchiveIds: Array.from(archiveIds),
  });
  saveBehaviorLedger(next);
  return next;
}

export function recordChapterShardAcquired(
  ledger: BehaviorLedger,
  chapter: ChapterNumber
): BehaviorLedger {
  const bossesDefeated = Array.from(new Set([...ledger.bossesDefeated, chapter])).sort(
    (a, b) => a - b
  ) as ChapterNumber[];
  const shardsCollected = Array.from(new Set([...ledger.shardsCollected, chapter])).sort(
    (a, b) => a - b
  ) as ChapterNumber[];
  const completedChapters = Array.from(new Set([...ledger.completedChapters, chapter])).sort(
    (a, b) => a - b
  ) as ChapterNumber[];
  const archiveIds = Array.from(new Set([...ledger.discoveredArchiveIds, `record_ch${chapter}`]));

  const next = sanitizeBehaviorLedger({
    ...ledger,
    bossesDefeated,
    shardsCollected,
    completedChapters,
    discoveredArchiveIds: archiveIds,
    bossDefeated: true,
    shardAcquired: true,
  });
  saveBehaviorLedger(next);
  return next;
}

export function isChapterUnlocked(ledger: BehaviorLedger, chapter: ChapterNumber): boolean {
  if (chapter === 1) return true;
  const prev = (chapter - 1) as ChapterNumber;
  return ledger.bossesDefeated.includes(prev) && ledger.unlockedChapters.includes(chapter);
}

export function recordLedgerEnding(ledger: BehaviorLedger, ending: EndingId): BehaviorLedger {
  const completedEndings = Array.from(new Set([...ledger.completedEndings, ending]));
  const next = sanitizeBehaviorLedger({
    ...ledger,
    chosenEnding: ending,
    completedEndings,
  });
  saveBehaviorLedger(next);
  return next;
}

/**
 * Deliberate local Forget action consistent with ECHOES' core theme.
 * Permanently erases ONLY the local Behavior Ledger on this device—does NOT delete cloud account saves.
 */
export function forgetBehaviorLedger(): BehaviorLedger {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.removeItem(LEDGER_KEY);
      window.localStorage.removeItem(LEGACY_LEDGER_KEY_V2);
      window.localStorage.removeItem(LEGACY_LEDGER_KEY_V1);
    }
  } catch {
    // Ignore storage errors
  }
  return createEmptyLedger();
}

export function loadAccessibilitySettings(): AccessibilitySettings {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return defaultAccessibilitySettings();
    }
    const raw =
      window.localStorage.getItem(SETTINGS_KEY) ??
      window.localStorage.getItem(LEGACY_SETTINGS_KEY_V3);
    if (raw) {
      return sanitizeAccessibilitySettings(JSON.parse(raw));
    }
    return defaultAccessibilitySettings();
  } catch {
    return defaultAccessibilitySettings();
  }
}

export function saveAccessibilitySettings(settings: AccessibilitySettings): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(
      SETTINGS_KEY,
      JSON.stringify(sanitizeAccessibilitySettings(settings))
    );
  } catch {
    // Ignore storage errors
  }
}
