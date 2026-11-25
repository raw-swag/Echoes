import type { BehaviorLedger, ChapterNumber } from './types.ts';

export type ArchiveCategory =
  | 'neural_record'
  | 'story_log'
  | 'audio_log'
  | 'boss_dossier'
  | 'secret';

export interface ArchiveEntrySpec {
  id: string;
  chapter: ChapterNumber;
  category: ArchiveCategory;
  title: string;
  subtitle: string;
  excerpt: string;
  discoveryHint: string;
}

export interface AchievementSpec {
  id: string;
  title: string;
  description: string;
  category: 'echo' | 'act1' | 'act2' | 'mastery' | 'ending';
  iconCode: string;
}

export const ARCHIVE_ENTRIES: ArchiveEntrySpec[] = [
  // Act I — Chapters I–V
  {
    id: 'record_ch1',
    chapter: 1,
    category: 'neural_record',
    title: 'Neural Shard I · Verification',
    subtitle: 'Chapter I · Trust',
    excerpt:
      'Verification was built to confirm what was lost—never to ask whether the owner wished it returned.',
    discoveryHint: 'Recover Neural Shard I in Chapter I.',
  },
  {
    id: 'log_ch1_terminal',
    chapter: 1,
    category: 'story_log',
    title: 'Archive Terminal · Origin Classification',
    subtitle: 'Memory Fragment #01',
    excerpt:
      'Five derivative personas extracted from a single fractured consciousness. Process: Final Draft.',
    discoveryHint: 'Read the Archive Terminal in Chapter I.',
  },
  {
    id: 'record_ch2',
    chapter: 2,
    category: 'neural_record',
    title: 'Neural Shard II · Horizon',
    subtitle: 'Chapter II · Horizon',
    excerpt:
      'Elevation reveals the architecture of grief: every collapsed bridge was once a promise suspended in mid-air.',
    discoveryHint: 'Recover Neural Shard II in Chapter II.',
  },
  {
    id: 'record_ch3',
    chapter: 3,
    category: 'neural_record',
    title: 'Neural Shard III · Shelter',
    subtitle: 'Chapter III · Shelter',
    excerpt:
      'Walls do not erase pain; they simply decide which doors stay closed until someone is strong enough to knock.',
    discoveryHint: 'Recover Neural Shard III in Chapter III.',
  },
  {
    id: 'record_ch4',
    chapter: 4,
    category: 'neural_record',
    title: 'Neural Shard IV · Reflection',
    subtitle: 'Chapter IV · Reflection',
    excerpt:
      'Every reflection claims to be the original. Only perception distinguishes a living person from an archived copy.',
    discoveryHint: 'Recover Neural Shard IV in Chapter IV.',
  },
  {
    id: 'record_ch5',
    chapter: 5,
    category: 'neural_record',
    title: 'Neural Shard V · Synthesis',
    subtitle: 'Chapter V · Circuit',
    excerpt:
      'When all five shards align, the Final Draft awakens—and reveals a deeper stratum beneath the silence.',
    discoveryHint: 'Recover Neural Shard V in Chapter V.',
  },

  // Act II — Chapters VI–X
  {
    id: 'record_ch6',
    chapter: 6,
    category: 'neural_record',
    title: 'Neural Record VI · Consent',
    subtitle: 'Chapter VI · The Quiet Stacks',
    excerpt:
      'A Release Seal is not an error code. It is a signed request by a human being to be allowed to move forward.',
    discoveryHint: 'Defeat The Index Warden and recover the Consent Record in Chapter VI.',
  },
  {
    id: 'log_ch6_stacks',
    chapter: 6,
    category: 'story_log',
    title: 'Quiet Stacks Ledger · Voluntary Seals',
    subtitle: 'Act II Discovery · Chapter VI',
    excerpt:
      'Entry #409: “Do not restore this winter. I survived it once; I should not have to survive it forever.”',
    discoveryHint: 'Inspect the Archive Terminal in Chapter VI.',
  },
  {
    id: 'secret_ch6_niche',
    chapter: 6,
    category: 'secret',
    title: 'Unindexed Margin Note',
    subtitle: 'Hidden Relic · Quiet Stacks',
    excerpt:
      'Resonance Niches were built by Voidcaller’s earliest archivists so deliberate witnesses could remember without forcing the Stacks open.',
    discoveryHint: 'Find the hidden relic tucked inside the upper Quiet Stacks niche.',
  },
  {
    id: 'record_ch7',
    chapter: 7,
    category: 'neural_record',
    title: 'Neural Record VII · Resonance',
    subtitle: 'Chapter VII · The Drowned Choir',
    excerpt:
      'Grief does not disappear when named; it changes pitch until someone else can carry the harmony beside you.',
    discoveryHint: 'Defeat The Choir Engine and recover the Resonance Record in Chapter VII.',
  },
  {
    id: 'audio_ch7_bell',
    chapter: 7,
    category: 'audio_log',
    title: 'Submerged Choir Transcription · Pitch 440',
    subtitle: 'Audio Log · Chapter VII',
    excerpt:
      'Three bells rung beneath rising water create an acoustic doorway that no forceful override can open.',
    discoveryHint: 'Read the Archive Terminal in Chapter VII.',
  },
  {
    id: 'record_ch8',
    chapter: 8,
    category: 'neural_record',
    title: 'Neural Record VIII · Direction',
    subtitle: 'Chapter VIII · The Unwritten Atlas',
    excerpt:
      'When the map rotates beneath your feet, certainty fails—only a chosen anchor held by your past self keeps the way true.',
    discoveryHint: 'Defeat The Atlas Eater and recover the Direction Record in Chapter VIII.',
  },
  {
    id: 'log_ch8_atlas',
    chapter: 8,
    category: 'story_log',
    title: 'Cartographer’s Marginalia · Dual Planes',
    subtitle: 'Act II Discovery · Chapter VIII',
    excerpt:
      'Near is what we admit we carry. Far is what we hide just out of reach. Both planes hold weight.',
    discoveryHint: 'Read the Archive Terminal in Chapter VIII.',
  },
  {
    id: 'record_ch9',
    chapter: 9,
    category: 'neural_record',
    title: 'Neural Record IX · Acceptance',
    subtitle: 'Chapter IX · The Garden of Unsent Things',
    excerpt:
      'Some letters were never meant to arrive. Letting a memory bloom—or letting it go—still honors the hand that wrote it.',
    discoveryHint: 'Defeat The Gardener and recover the Acceptance Record in Chapter IX.',
  },
  {
    id: 'audio_ch9_letters',
    chapter: 9,
    category: 'audio_log',
    title: 'Unsent Letters · Conservatory Recording',
    subtitle: 'Audio Log · Chapter IX',
    excerpt:
      '“If you find this garden, do not force every root back underground. Choose gently what stays and what rests.”',
    discoveryHint: 'Read the Archive Terminal in Chapter IX.',
  },
  {
    id: 'record_ch10',
    chapter: 10,
    category: 'neural_record',
    title: 'The Witness Protocol',
    subtitle: 'Chapter X · The Boundary Engine',
    excerpt:
      'Five derivatives acted not as tools of erasure or obsession, but as guardians of consent. Verification rewritten.',
    discoveryHint: 'Overcome Prime Echo in Chapter X.',
  },
  {
    id: 'boss_prime_echo',
    chapter: 10,
    category: 'boss_dossier',
    title: 'Dossier · Prime Echo (The Restoration Protocol)',
    subtitle: 'Final Adversary · Three-Phase Architecture',
    excerpt:
      'Born from terror of forgetting, Prime Echo equated survival with total preservation—until five Echoes proved memory requires consent.',
    discoveryHint: 'Confront and defeat Prime Echo in Chapter X.',
  },
];

export const ACHIEVEMENTS: AchievementSpec[] = [
  {
    id: 'first_echo',
    title: 'First Echo',
    description: 'Record and release your first Echo Trace.',
    category: 'echo',
    iconCode: '01',
  },
  {
    id: 'three_selves',
    title: 'Three Selves',
    description: 'Coordinate multiple simultaneous Echoes or Dual-Echo synchronizations.',
    category: 'echo',
    iconCode: '02',
  },
  {
    id: 'boundary_keeper',
    title: 'Boundary Keeper',
    description: 'Complete Chapter VI — The Quiet Stacks and defeat The Index Warden.',
    category: 'act2',
    iconCode: '03',
  },
  {
    id: 'deep_resonance',
    title: 'Deep Resonance',
    description: 'Complete Chapter VII — The Drowned Choir and harmonize The Choir Engine.',
    category: 'act2',
    iconCode: '04',
  },
  {
    id: 'beyond_the_map',
    title: 'Beyond the Map',
    description: 'Complete Chapter VIII — The Unwritten Atlas and defeat The Atlas Eater.',
    category: 'act2',
    iconCode: '05',
  },
  {
    id: 'living_memory',
    title: 'A Living Memory',
    description: 'Complete Chapter IX — The Garden of Unsent Things and face The Gardener.',
    category: 'act2',
    iconCode: '06',
  },
  {
    id: 'witness',
    title: 'Witness',
    description: 'Complete Chapter X — The Boundary Engine and defeat Prime Echo.',
    category: 'ending',
    iconCode: '07',
  },
  {
    id: 'no_memory_left_behind',
    title: 'No Memory Left Behind',
    description: 'Recover all ten Neural Shards & Neural Records across Chapters I–X.',
    category: 'mastery',
    iconCode: '08',
  },
  {
    id: 'one_more_time',
    title: 'One More Time',
    description: 'Clear an Act II chapter in Challenge Mode.',
    category: 'mastery',
    iconCode: '09',
  },
];

export function evaluateAchievements(
  ledger: BehaviorLedger,
  context?: { simultaneousTraces?: number }
): { unlockedIds: string[]; newlyUnlocked: AchievementSpec[] } {
  const current = new Set(ledger.unlockedAchievements);
  const newlyUnlocked: AchievementSpec[] = [];

  const grant = (id: string) => {
    if (!current.has(id)) {
      current.add(id);
      const spec = ACHIEVEMENTS.find((a) => a.id === id);
      if (spec) newlyUnlocked.push(spec);
    }
  };

  if (ledger.echoTracesReleased >= 1) grant('first_echo');
  if (ledger.dualEchoSyncs >= 1 || (context?.simultaneousTraces ?? 0) >= 2) grant('three_selves');
  if (ledger.bossesDefeated.includes(6) || ledger.completedChapters.includes(6)) {
    grant('boundary_keeper');
  }
  if (ledger.bossesDefeated.includes(7) || ledger.completedChapters.includes(7)) {
    grant('deep_resonance');
  }
  if (ledger.bossesDefeated.includes(8) || ledger.completedChapters.includes(8)) {
    grant('beyond_the_map');
  }
  if (ledger.bossesDefeated.includes(9) || ledger.completedChapters.includes(9)) {
    grant('living_memory');
  }
  if (ledger.bossesDefeated.includes(10) || ledger.completedChapters.includes(10)) {
    grant('witness');
  }
  if (ledger.shardsCollected.length >= 10) {
    grant('no_memory_left_behind');
  }
  if (ledger.challengeRoomsCleared.length >= 1) {
    grant('one_more_time');
  }

  return {
    unlockedIds: Array.from(current),
    newlyUnlocked,
  };
}

export function deriveDiscoveredArchiveIds(ledger: BehaviorLedger): string[] {
  const discovered = new Set(ledger.discoveredArchiveIds);
  for (const ch of ledger.shardsCollected) {
    discovered.add(`record_ch${ch}`);
  }
  if (ledger.bossesDefeated.includes(10)) {
    discovered.add('boss_prime_echo');
  }
  if (ledger.terminalRead) {
    discovered.add('log_ch1_terminal');
  }
  if (ledger.itemsCollected.includes('ch6_secret_margin_note')) {
    discovered.add('secret_ch6_niche');
  }
  return Array.from(discovered);
}
