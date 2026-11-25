import type { ChapterNumber, EndingId, HeroId, HeroSpec } from './types.ts';

export const HERO_ORDER: HeroId[] = ['blitz', 'nova', 'grim', 'echo', 'volt'];

export const HEROES: Record<HeroId, HeroSpec> = {
  blitz: {
    id: 'blitz',
    number: '01',
    name: 'BLITZ',
    concept: 'Urgency',
    abilityName: 'Dash',
    chapterNumber: 1,
    chapter: 'Chapter I · Trust',
    primaryColor: '#38BDF8',
    secondaryColor: '#0EA5E9',
    trimColor: '#BAE6FD',
    summary:
      'A sharp kinetic impulse forged for narrow timing windows. Crosses fractured chasms before unstable memory plates collapse and strikes in rapid blade flurries.',
    verbGuide: 'Shift Dash · Z/Click Resonance Blades · X Crescent Wave · U Temporal Overdrive',
    musicIdentity: '132 BPM urgent syncopated synth bass & crisp electronic percussion',
    runSpeed: 280,
    jumpVelocity: -575,
    abilityCooldownTicks: 40,
    abilityDurationTicks: 11,
    weapon: {
      name: 'Resonance Blades',
      primaryName: '3-Hit Blade Combo',
      secondaryName: 'Crescent Dash Wave',
      baseDamage: 16,
      secondaryDamage: 22,
      range: 68,
      style: 'Close-range rapid strikes with dash-strike bonus',
      ultraName: 'Temporal Overdrive',
      ultraDescription:
        'Unleashes a high-speed sequence of afterimage blade strikes across nearby targets.',
      ultraDurationTicks: 145, // ~2.4s
      ultraCooldownTicks: 2280, // 38.0s deterministic cooldown
    },
  },
  nova: {
    id: 'nova',
    number: '02',
    name: 'NOVA',
    concept: 'Possibility',
    abilityName: 'Flight',
    chapterNumber: 2,
    chapter: 'Chapter II · Horizon',
    primaryColor: '#A78BFA',
    secondaryColor: '#67E8F9',
    trimColor: '#EDE9FE',
    summary:
      'An upward draft born from imagined futures. Suspends gravity to inspect elevated ruins and command aerial lanes with precision astral fire.',
    verbGuide: 'Hold Shift Flight · Z/Click Astral Bolt · X Tri-Star Fan · U Starfall',
    musicIdentity: '92 BPM atmospheric orchestral-synth arpeggios & soaring fifth pads',
    runSpeed: 252,
    jumpVelocity: -568,
    abilityCooldownTicks: 16,
    abilityDurationTicks: 60,
    weapon: {
      name: 'Astral Projector',
      primaryName: 'Astral Bolt',
      secondaryName: 'Tri-Star Aerial Fan',
      baseDamage: 15,
      secondaryDamage: 13,
      range: 480,
      style: 'Ranged precision energy bolts with +25% aerial bonus',
      ultraName: 'Starfall',
      ultraDescription:
        'Calls down a controlled celestial barrage of homing energy lances onto active threats.',
      ultraDurationTicks: 120, // 2.0s
      ultraCooldownTicks: 2340, // 39.0s deterministic cooldown
    },
  },
  grim: {
    id: 'grim',
    number: '03',
    name: 'GRIM',
    concept: 'Protection',
    abilityName: 'Shield',
    chapterNumber: 3,
    chapter: 'Chapter III · Shelter',
    primaryColor: '#64748B',
    secondaryColor: '#E11D48',
    trimColor: '#CBD5E1',
    summary:
      'A steadfast barrier shaped from refusal to break. Absorbs incoming fire with an energy aegis, reflects projectiles, and answers with crushing gauntlet counters.',
    verbGuide: 'Hold Shift Aegis Shield · Z/Click Heavy Strike · X Seismic Counter · U Last Bastion',
    musicIdentity: '78 BPM deep sub-bass brassy drone & heavy resonant percussion',
    runSpeed: 232,
    jumpVelocity: -542,
    abilityCooldownTicks: 26,
    abilityDurationTicks: 85,
    weapon: {
      name: 'Aegis Gauntlet',
      primaryName: 'Heavy Impact Strike',
      secondaryName: 'Seismic Shield Wave',
      baseDamage: 24,
      secondaryDamage: 30,
      range: 64,
      style: 'High-stagger defensive counterattacks powered by blocked hits',
      ultraName: 'Last Bastion',
      ultraDescription:
        'Projects an impenetrable protective dome that converts pressure into a seismic shockwave.',
      ultraDurationTicks: 220, // ~3.6s
      ultraCooldownTicks: 2400, // 40.0s deterministic cooldown
    },
  },
  echo: {
    id: 'echo',
    number: '04',
    name: 'ECHO',
    concept: 'Perception',
    abilityName: 'Veil Sight',
    chapterNumber: 4,
    chapter: 'Chapter IV · Reflection',
    primaryColor: '#67E8F9',
    secondaryColor: '#8B5CF6',
    trimColor: '#F0F9FF',
    summary:
      'A translucent lens into repressed strata. Reveals concealed Veil bridges, pierces boss illusions, and marks hidden enemy vulnerabilities.',
    verbGuide: 'Shift Veil Sight · Z/Click Spectral Lance · X Resonance Ring · U True Sight',
    musicIdentity: '84 BPM ethereal bell harmonics & sparse reversed-envelope shimmer',
    runSpeed: 260,
    jumpVelocity: -564,
    abilityCooldownTicks: 32,
    abilityDurationTicks: 185,
    weapon: {
      name: 'Spectral Resonator',
      primaryName: 'Piercing Spectral Lance',
      secondaryName: 'Veil Pulse Ring',
      baseDamage: 17,
      secondaryDamage: 20,
      range: 420,
      style: 'Exposes enemy weaknesses (+40% dmg) and reveals illusions',
      ultraName: 'True Sight',
      ultraDescription:
        'Exposes the true core of every adversary, amplifying precision damage and slowing hostile fire.',
      ultraDurationTicks: 270, // 4.5s
      ultraCooldownTicks: 2340, // 39.0s deterministic cooldown
    },
  },
  volt: {
    id: 'volt',
    number: '05',
    name: 'VOLT',
    concept: 'Logic',
    abilityName: 'Hack',
    chapterNumber: 5,
    chapter: 'Chapter V · Circuit',
    primaryColor: '#22D3EE',
    secondaryColor: '#7C3AED',
    trimColor: '#CFFAFE',
    summary:
      'A precise recursive signal. Reroutes circuit relays, stalls hostile defense grids, and fires lock-on quantum discharges that fracture automated firewalls.',
    verbGuide: 'Shift Hack Pulse · Z/Click Quantum Bolt · X EMP Disruptor · U System Override',
    musicIdentity: '122 BPM precise glitch rhythms & modular digital arpeggios',
    runSpeed: 264,
    jumpVelocity: -560,
    abilityCooldownTicks: 85,
    abilityDurationTicks: 20,
    weapon: {
      name: 'Quantum Disruptor',
      primaryName: 'Lock-On Quantum Bolt',
      secondaryName: 'EMP Logic Discharge',
      baseDamage: 16,
      secondaryDamage: 26,
      range: 460,
      style: 'Homing digital bolts & disruption bursts that strip shields',
      ultraName: 'System Override',
      ultraDescription:
        'Hijacks hostile defense networks, stunning drones, shattering boss firewalls, and pulsing chain energy.',
      ultraDurationTicks: 180, // 3.0s
      ultraCooldownTicks: 2400, // 40.0s deterministic cooldown
    },
  },
};

export interface ChapterMeta {
  number: ChapterNumber;
  act: 1 | 2;
  code: string;
  name: string;
  levelName: string;
  heroId: HeroId;
  shardName: string;
  bossName: string;
  bossTitle: string;
  emotion: string;
  mechanicSummary: string;
  summary: string;
  unlockRequirement: string;
}

export const CHAPTERS: ChapterMeta[] = [
  {
    number: 1,
    act: 1,
    code: 'CHAPTER I',
    name: 'Trust',
    levelName: 'Verification Collapse',
    heroId: 'blitz',
    shardName: 'Neural Shard I · Verification',
    bossName: 'The Corruptor',
    bossTitle: 'Recorded-Path Adversary',
    emotion: 'Regret & Fracture',
    mechanicSummary: 'Echo Trace · Seam Shift · Dash Traversal',
    summary:
      'Enter the collapsing circuit atrium, master Echo Trace and Seams, and overcome The Corruptor through dual-pylon synchronization.',
    unlockRequirement: 'Unlocked from the start',
  },
  {
    number: 2,
    act: 1,
    code: 'CHAPTER II',
    name: 'Horizon',
    levelName: 'Astral Archive',
    heroId: 'nova',
    shardName: 'Neural Shard II · Horizon',
    bossName: 'Aether Seraph',
    bossTitle: 'Aerial Memory Warden',
    emotion: 'Possibility & Grief',
    mechanicSummary: 'Flight Lanes · Elevated Echo Anchors',
    summary:
      'Ascend suspended memory spires using Flight and Astral Projection, grounding the Aether Seraph via elevated Echo nodes.',
    unlockRequirement: 'Defeat The Corruptor in Chapter I',
  },
  {
    number: 3,
    act: 1,
    code: 'CHAPTER III',
    name: 'Shelter',
    levelName: 'Iron Quietus',
    heroId: 'grim',
    shardName: 'Neural Shard III · Shelter',
    bossName: 'Iron Archivist',
    bossTitle: 'Bulwark of Sealed Memory',
    emotion: 'Protection & Weight',
    mechanicSummary: 'Aegis Reflection · Shielded Echo Hold',
    summary:
      'Hold the line inside submerged stone bastions, deflecting crimson barrages with the Aegis Shield to shatter the Iron Archivist.',
    unlockRequirement: 'Defeat Aether Seraph in Chapter II',
  },
  {
    number: 4,
    act: 1,
    code: 'CHAPTER IV',
    name: 'Reflection',
    levelName: 'Hall of Mirrors',
    heroId: 'echo',
    shardName: 'Neural Shard IV · Reflection',
    bossName: 'Mirror Phantom',
    bossTitle: 'Fractured Duplicate',
    emotion: 'Identity & Illusion',
    mechanicSummary: 'Veil Sight · Phantom Decoy Piercing',
    summary:
      'See past architectural deceptions with Veil Sight, pierce decoy silhouettes, and expose the Mirror Phantom’s true core.',
    unlockRequirement: 'Defeat Iron Archivist in Chapter III',
  },
  {
    number: 5,
    act: 1,
    code: 'CHAPTER V',
    name: 'Circuit',
    levelName: 'The Final Draft',
    heroId: 'volt',
    shardName: 'Neural Shard V · Synthesis',
    bossName: 'Prime Engine',
    bossTitle: 'Architect of Total Recall',
    emotion: 'Logic & Reckoning',
    mechanicSummary: 'Circuit Hack · Multi-Hero Convergence',
    summary:
      'Combine Echo Traces, Seams, Hacking, and Quantum Disruption against Prime Engine—uncovering the hidden sealed strata of Act II.',
    unlockRequirement: 'Defeat Mirror Phantom in Chapter IV',
  },
  // =========================================================================
  // ACT II — THE TRUTH BEHIND THE SILENCE (Chapters VI - X)
  // =========================================================================
  {
    number: 6,
    act: 2,
    code: 'CHAPTER VI',
    name: 'The Quiet Stacks',
    levelName: 'Vaults of Consent',
    heroId: 'echo',
    shardName: 'Neural Record VI · Consent',
    bossName: 'The Index Warden',
    bossTitle: 'Keeper of Release Seals',
    emotion: 'The Right to Forget',
    mechanicSummary: 'Silence Fields · Resonance Niches · Index Shades',
    summary:
      'Descend into the towering Quiet Stacks where Silence Fields dissolve unshielded Echoes. Route traces through Resonance Niches and face The Index Warden.',
    unlockRequirement: 'Defeat Prime Engine in Chapter V',
  },
  {
    number: 7,
    act: 2,
    code: 'CHAPTER VII',
    name: 'The Drowned Choir',
    levelName: 'Submerged Resonance',
    heroId: 'nova',
    shardName: 'Neural Record VII · Resonance',
    bossName: 'The Choir Engine',
    bossTitle: 'Harmonic Grief Automaton',
    emotion: 'The Weight of Grief',
    mechanicSummary: 'Tidal Zones · Water Currents · Resonance Bells',
    summary:
      'Navigate flooded vaulted chambers where rising tides reshape every route. Strike Resonance Bells with Echoes in harmonic sequence to calm The Choir Engine.',
    unlockRequirement: 'Defeat The Index Warden in Chapter VI',
  },
  {
    number: 8,
    act: 2,
    code: 'CHAPTER VIII',
    name: 'The Unwritten Atlas',
    levelName: 'Fractured Cartography',
    heroId: 'blitz',
    shardName: 'Neural Record VIII · Direction',
    bossName: 'The Atlas Eater',
    bossTitle: 'Devourer of Paths',
    emotion: 'The Fear of Losing Your Way',
    mechanicSummary: 'Perspective Lanes (Near/Far) · Plane Anchors',
    summary:
      'Cross impossible cartography split across Near and Far Perspective Lanes. Leave an Echo to stabilize Plane Anchors while outmaneuvering The Atlas Eater.',
    unlockRequirement: 'Defeat The Choir Engine in Chapter VII',
  },
  {
    number: 9,
    act: 2,
    code: 'CHAPTER IX',
    name: 'The Garden of Unsent Things',
    levelName: 'Conservatory of Acceptance',
    heroId: 'grim',
    shardName: 'Neural Record IX · Acceptance',
    bossName: 'The Gardener',
    bossTitle: 'Custodian of Living Memory',
    emotion: 'Regret, Hope & Acceptance',
    mechanicSummary: 'Memory Seeds · Vine Bridges · Preserve or Release',
    summary:
      'Walk among translucent ruins where Memory Seeds bloom into living bridges. Decide whether to Preserve or Release unsent memories before confronting The Gardener.',
    unlockRequirement: 'Defeat The Atlas Eater in Chapter VIII',
  },
  {
    number: 10,
    act: 2,
    code: 'CHAPTER X',
    name: 'The Boundary Engine',
    levelName: 'Core of Verification',
    heroId: 'volt',
    shardName: 'The Witness Protocol',
    bossName: 'Prime Echo',
    bossTitle: 'The Restoration Protocol',
    emotion: 'Identity, Choice & Consent',
    mechanicSummary: 'Fivefold Synchronization · 3-Phase Final Confrontation',
    summary:
      'Unite Blitz, Nova, Grim, Echo, and Volt across Fivefold Synchronization seals to dismantle Prime Echo’s three-phase Restoration Protocol and choose the Archive’s fate.',
    unlockRequirement: 'Defeat The Gardener in Chapter IX',
  },
];

export interface EmotionalRealmSpec {
  id: string;
  emotion: string;
  geography: string;
  palette: string;
  accentHex: string;
  fragment: string;
}

export const EMOTIONAL_REALMS: EmotionalRealmSpec[] = [
  {
    id: 'regret',
    emotion: 'Regret',
    geography: 'Vast fragmented deserts, broken viaducts, abandoned pathways, and endless low horizons.',
    palette: 'Indigo dusk & weathered ash',
    accentHex: '#6366F1',
    fragment: 'Every road still points back to the step you refused to take.',
  },
  {
    id: 'fear',
    emotion: 'Fear',
    geography: 'Rearranging corridors, shifting walls, impossible staircases, and distorted circuit geometry.',
    palette: 'Deep slate & violet phase shifts',
    accentHex: '#8B5CF6',
    fragment: 'The room remembers your exit before you arrive.',
  },
  {
    id: 'grief',
    emotion: 'Grief',
    geography: 'Submerged rooms, floating monolith fragments, and fading overhead skylights.',
    palette: 'Submerged blue & cold silver',
    accentHex: '#38BDF8',
    fragment: 'Water holds the shape of whatever sank into it.',
  },
  {
    id: 'hope',
    emotion: 'Hope',
    geography: 'Suspended bridges, open horizons, emerging pathways, and warm luminous arches.',
    palette: 'Warm ivory & clear cyan',
    accentHex: '#F8F6F0',
    fragment: 'Light enters first through the fracture.',
  },
  {
    id: 'identity',
    emotion: 'Identity',
    geography: 'Mirrored galleries, duplicated silhouettes, repeating thresholds, and fractured reflections.',
    palette: 'Cyan glass & shadowed violet',
    accentHex: '#67E8F9',
    fragment: 'If five copies carry your name, which one owns the silence?',
  },
];

export interface EndingSpec {
  id: EndingId;
  code: string;
  title: string;
  stance: string;
  accentHex: string;
  premise: string;
  outcome: string;
  epilogueLines: string[];
  closingQuote: string;
}

export const ENDINGS: EndingSpec[] = [
  {
    id: 'total_recall',
    code: 'A',
    title: 'Total Recall',
    stance: 'Prime Echo’s Mandate · Restore Everything',
    accentHex: '#F8F6F0',
    premise:
      'Break every Release Seal in the Quiet Stacks. Reclaim every severed shard and collapse the five derivatives back into a single, unbroken Archive.',
    outcome:
      'Every forgotten moment returns in blinding clarity—including the grief people begged to lay down. Blitz, Nova, Grim, Echo, and Volt dissolve into Prime Echo’s voice.',
    epilogueLines: [
      'The Quiet Stacks unlock all at once.',
      'Five silhouettes step into the same warm-white aperture and cease to cast separate shadows.',
      'Nothing is lost anymore. Nothing is allowed to rest.',
    ],
    closingQuote: '“Perfection has no mercy for mercy’s sake.”',
  },
  {
    id: 'quiet_world',
    code: 'B',
    title: 'The Quiet World',
    stance: 'Voidcaller’s Boundary · Protect Release',
    accentHex: '#8B5CF6',
    premise:
      'Honor the Release Seals. Keep the Quiet Stacks closed so every memory surrendered in peace stays untouched by restoration.',
    outcome:
      'The five heroes remain distinct individuals walking a quieter, diminished Echo Realm. Some truths stay sealed forever—and the silence feels earned, though heavy.',
    epilogueLines: [
      'The restoration spires power down across the fractured atrium.',
      'Five figures pause at separate thresholds, carrying only the weight they chose to lift.',
      'In the Quiet Stacks, the seals hold intact beneath a still indigo sky.',
    ],
    closingQuote: '“What we leave behind is also part of who we become.”',
  },
  {
    id: 'witness_protocol',
    code: 'C',
    title: 'The Witness Protocol',
    stance: 'Consent Before Restoration · A Third Path',
    accentHex: '#38BDF8',
    premise:
      'Rewrite Verification so no memory may be restored without consent. Separate accidental erasure from deliberate release, and let each derivative decide its own fate.',
    outcome:
      'Prime Echo learns to ask; Voidcaller lowers the wall for those who wish to remember. The five heroes keep their names—no longer instruments of Final Draft, but witnesses.',
    epilogueLines: [
      'All five Neural Shards stabilize—not as keys, but as a question.',
      'Between the Archive and the Quiet Stacks, a narrow luminous bridge forms.',
      'Blitz, Nova, Grim, Echo, and Volt look back at their own fading traces, and step forward unscripted.',
    ],
    closingQuote: '“A memory is not yours just because you can restore it.”',
  },
];
