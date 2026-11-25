import { useCallback, useEffect, useRef, useState } from 'react';
import { AboutModal } from './components/AboutModal.tsx';
import { AccountModal, type PendingSaveMigration } from './components/AccountModal.tsx';
import { ArchiveCodexModal } from './components/ArchiveCodexModal.tsx';
import { ChapterCompleteModal } from './components/ChapterCompleteModal.tsx';
import { ChapterSelectModal } from './components/ChapterSelectModal.tsx';
import { EndingConvergence } from './components/EndingConvergence.tsx';
import { GameCanvas, type GameCanvasHandle } from './components/GameCanvas.tsx';
import { GameHud } from './components/GameHud.tsx';
import { PauseSettingsModal } from './components/PauseSettingsModal.tsx';
import { RevelationOverlay } from './components/RevelationOverlay.tsx';
import { TitleOverlay } from './components/TitleOverlay.tsx';
import {
  evaluateAchievements,
  type AchievementSpec,
} from './engine/archiveAndAchievements.ts';
import { CHAPTERS } from './engine/heroes.ts';
import {
  applyCampaignSaveToLedger,
  forgetBehaviorLedger,
  isChapterUnlocked,
  loadAccessibilitySettings,
  loadBehaviorLedger,
  recordArchiveDiscovery,
  recordChallengeRoomCleared,
  recordChapterBossVictory,
  recordChapterShardAcquired,
  recordGardenChoice,
  recordLedgerEnding,
  recordLedgerHero,
  recordLedgerItem,
  saveAccessibilitySettings,
  saveBehaviorLedger,
} from './engine/ledger.ts';
import {
  createEmptyCampaignSave,
  hasMeaningfulProgress,
  mergeCampaignSaves,
  sanitizeAccessibilitySettings,
} from './engine/saveSchema.ts';
import {
  buildCampaignSaveFromRuntime,
  clearLocalCampaignSave,
  deleteCloudAccountRecord,
  deleteCloudSaveSlot,
  exportSaveAsJson,
  fetchCloudProfileAndSaves,
  hasPendingCloudSyncFlag,
  loadLocalCampaignSave,
  parseImportedSaveJson,
  pushCloudSave,
  setPendingCloudSyncFlag,
  updateCloudDisplayName,
  writeLocalCampaignSave,
} from './engine/saveStore.ts';
import type {
  AccessibilitySettings,
  ArchiveTerminal,
  BehaviorLedger,
  CampaignSavePayload,
  ChapterNumber,
  CloudSaveRecord,
  EndingId,
  GameScreen,
  GardenChoiceValue,
  HeroId,
  HudSnapshot,
  SectionId,
  SimEvent,
  SyncStatus,
  UserProfileRecord,
} from './engine/types.ts';
import {
  auth,
  onAuthStateChanged,
  signOut,
  type User,
} from './lib/firebase.ts';

const INITIAL_HUD: HudSnapshot = {
  chapter: 1,
  chapterName: 'Chapter I · Trust · Verification Collapse',
  heroId: 'blitz',
  hp: 100,
  maxHp: 100,
  shieldCharges: 1,
  maxShieldCharges: 2,
  weaponName: 'Resonance Blades',
  weaponLevel: 1,
  flightFuel: 100,
  inventory: [],
  sectionId: 'A',
  sectionTitle: 'Section A · Fractured Atrium',
  sectionSubtitle: 'Movement, Blades & Dash',
  sectionBannerAlpha: 0,
  abilityReadyRatio: 1,
  abilityActive: false,
  ultraCharge: 35,
  ultraState: 'charging',
  ultraCooldownSec: 0,
  ultraName: 'Temporal Overdrive',
  ultraNoticeText: '',
  pickupToastItem: null,
  pickupToastAlpha: 0,
  isRecording: false,
  recordProgress: 0,
  recordSecondsLeft: 8.0,
  activeTraceCount: 0,
  maxTraces: 2,
  traceRemainingRatios: [],
  seamState: 'A',
  plane: 'near',
  inSilenceField: false,
  inNiche: false,
  inWater: false,
  fivefoldCount: 0,
  fivefoldTotal: 0,
  challengeMode: false,
  bossActive: false,
  bossName: 'THE CORRUPTOR',
  bossHp: 150,
  bossMaxHp: 150,
  bossPhase: 1,
  bossMaxPhases: 2,
  bossState: 'dormant',
  bossTelegraph: '',
  bossOverload: 0,
  bossShielded: true,
  nearTerminal: false,
  terminalActivated: false,
  nearGardenChoice: null,
  shardCollected: false,
  contextHint: 'A/D Move · Space Jump · Shift Ability · Z/Click Attack · X Secondary · U Ultra · E Echo',
};

function savesSignificantlyDiffer(a: CampaignSavePayload, b: CampaignSavePayload): boolean {
  const sig = (s: CampaignSavePayload) =>
    JSON.stringify({
      ch: s.currentChapter,
      b: s.bossesDefeated,
      sh: s.shardsCollected,
      ach: s.unlockedAchievements,
      end: s.completedEndings,
      ch9: s.chapter9Choices,
      chal: s.challengeRoomsCleared,
    });
  return sig(a) !== sig(b);
}

export default function App() {
  const canvasRef = useRef<GameCanvasHandle | null>(null);

  const [screen, setScreen] = useState<GameScreen>('TITLE_MENU');
  const [codexOpen, setCodexOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [aboutOpen, setAboutOpen] = useState(false);
  const [activeChapter, setActiveChapter] = useState<ChapterNumber>(1);
  const [continueChapter, setContinueChapter] = useState<ChapterNumber>(1);
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [activeTerminal, setActiveTerminal] = useState<ArchiveTerminal | null>(null);
  const [settings, setSettings] = useState<AccessibilitySettings>(() =>
    loadAccessibilitySettings()
  );
  const [ledger, setLedger] = useState<BehaviorLedger>(() => loadBehaviorLedger());
  const [chosenEnding, setChosenEnding] = useState<EndingId | null>(null);
  const [achievementToast, setAchievementToast] = useState<AchievementSpec | null>(null);

  // Account & Cloud SQL Sync State
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfileRecord | null>(null);
  const [cloudSave, setCloudSave] = useState<CloudSaveRecord | null>(null);
  const [localSave, setLocalSave] = useState<CampaignSavePayload>(() =>
    createEmptyCampaignSave()
  );
  const [syncStatus, setSyncStatus] = useState<SyncStatus>('guest_local');
  const [syncMessage, setSyncMessage] = useState('');
  const [pendingMigration, setPendingMigration] = useState<PendingSaveMigration | null>(null);

  // Latest refs for async sync callbacks
  const userRef = useRef<User | null>(null);
  userRef.current = user;
  const ledgerRef = useRef(ledger);
  ledgerRef.current = ledger;
  const settingsRef = useRef(settings);
  settingsRef.current = settings;
  const localSaveRef = useRef(localSave);
  localSaveRef.current = localSave;
  const cloudSaveRef = useRef(cloudSave);
  cloudSaveRef.current = cloudSave;
  const hudRef = useRef(hud);
  hudRef.current = hud;
  const activeChapterRef = useRef(activeChapter);
  activeChapterRef.current = activeChapter;
  const pendingMigrationRef = useRef(pendingMigration);
  pendingMigrationRef.current = pendingMigration;
  const syncDebounceRef = useRef<number | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  // Apply global UI text-size accessibility scaling
  useEffect(() => {
    document.documentElement.style.fontSize = settings.textSize === 'large' ? '18px' : '16px';
    return () => {
      document.documentElement.style.fontSize = '16px';
    };
  }, [settings.textSize]);

  const showAchievementToast = useCallback((spec: AchievementSpec) => {
    setAchievementToast(spec);
    canvasRef.current?.playAchievementUnlock();
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => {
      setAchievementToast(null);
    }, 4200);
  }, []);

  const hydrateFromCampaignSave = useCallback((payload: CampaignSavePayload) => {
    setLocalSave(payload);
    localSaveRef.current = payload;
    const hydratedLedger = applyCampaignSaveToLedger(ledgerRef.current, payload);
    setLedger(hydratedLedger);
    ledgerRef.current = hydratedLedger;
    const nextSettings = sanitizeAccessibilitySettings(payload.accessibility);
    setSettings(nextSettings);
    settingsRef.current = nextSettings;
    saveAccessibilitySettings(nextSettings);
    if (payload.chosenEnding) {
      setChosenEnding(payload.chosenEnding);
    }
    const targetCh = isChapterUnlocked(hydratedLedger, payload.currentChapter)
      ? payload.currentChapter
      : hydratedLedger.unlockedChapters[hydratedLedger.unlockedChapters.length - 1] ?? 1;
    setContinueChapter(targetCh);
  }, []);

  // Boot: load primary local IndexedDB save
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const saved = await loadLocalCampaignSave();
      if (cancelled) return;
      if (saved) {
        hydrateFromCampaignSave(saved);
      } else {
        // Seed initial localSave snapshot from existing localStorage ledger if present
        const seeded = buildCampaignSaveFromRuntime({
          previousSave: null,
          ledger: ledgerRef.current,
          accessibility: settingsRef.current,
          currentChapter:
            ledgerRef.current.unlockedChapters[ledgerRef.current.unlockedChapters.length - 1] ?? 1,
          currentSection: 'A',
          activeHeroId: 'blitz',
        });
        setLocalSave(seeded);
        localSaveRef.current = seeded;
        setContinueChapter(seeded.currentChapter);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [hydrateFromCampaignSave]);

  const pushLocalSaveToCloud = useCallback(
    async (
      payloadToPush: CampaignSavePayload,
      options?: { forceOverwrite?: boolean; createBackupBeforeOverwrite?: boolean }
    ) => {
      const currentUser = userRef.current;
      if (!currentUser) {
        setSyncStatus('guest_local');
        return;
      }
      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        setPendingCloudSyncFlag(true);
        setSyncStatus('offline_pending');
        setSyncMessage('Offline — will sync automatically when reconnected.');
        return;
      }
      setSyncStatus('syncing');
      setSyncMessage('');
      try {
        const idToken = await currentUser.getIdToken();
        const outcome = await pushCloudSave({
          idToken,
          savePayload: payloadToPush,
          slotKey: 'primary',
          expectedVersion: cloudSaveRef.current?.saveVersion ?? 0,
          forceOverwrite: options?.forceOverwrite ?? false,
          createBackupBeforeOverwrite: options?.createBackupBeforeOverwrite ?? false,
        });

        if (outcome.status === 'conflict') {
          setCloudSave(outcome.cloudSave);
          cloudSaveRef.current = outcome.cloudSave;
          setPendingMigration({
            reason: 'version_conflict',
            localSave: payloadToPush,
            cloudSave: outcome.cloudSave,
          });
          setSyncStatus('sync_failed');
          setSyncMessage('Newer save found in Cloud SQL — review in Account.');
          return;
        }

        setCloudSave(outcome.save);
        cloudSaveRef.current = outcome.save;
        const syncedLocal = await writeLocalCampaignSave(outcome.save.savePayload);
        setLocalSave(syncedLocal);
        localSaveRef.current = syncedLocal;
        setPendingCloudSyncFlag(false);
        setSyncStatus('cloud_saved');
        setSyncMessage(`Synced v${outcome.save.saveVersion}`);
      } catch (err) {
        setPendingCloudSyncFlag(true);
        if (typeof navigator !== 'undefined' && !navigator.onLine) {
          setSyncStatus('offline_pending');
          setSyncMessage('Offline — changes queued locally.');
        } else {
          setSyncStatus('sync_failed');
          setSyncMessage(err instanceof Error ? err.message : 'Cloud sync error.');
        }
      }
    },
    []
  );

  const persistProgressSnapshot = useCallback(
    (
      nextLedger: BehaviorLedger,
      nextSettings: AccessibilitySettings,
      overrideChapter?: ChapterNumber,
      immediateCloud = false
    ) => {
      const ch = overrideChapter ?? activeChapterRef.current;
      const highestUnlocked =
        nextLedger.unlockedChapters[nextLedger.unlockedChapters.length - 1] ?? 1;
      const resumeCh = isChapterUnlocked(nextLedger, ch) ? ch : highestUnlocked;
      setContinueChapter(resumeCh);

      const snapshot = buildCampaignSaveFromRuntime({
        previousSave: localSaveRef.current,
        ledger: nextLedger,
        accessibility: nextSettings,
        currentChapter: resumeCh,
        currentSection: hudRef.current.sectionId,
        activeHeroId: hudRef.current.heroId,
      });

      setLocalSave(snapshot);
      localSaveRef.current = snapshot;
      void writeLocalCampaignSave(snapshot);

      if (!userRef.current) {
        setSyncStatus('guest_local');
        return;
      }

      if (pendingMigrationRef.current) {
        setSyncStatus('saved_local');
        return;
      }

      setSyncStatus('saved_local');
      if (syncDebounceRef.current) {
        window.clearTimeout(syncDebounceRef.current);
      }
      if (immediateCloud) {
        void pushLocalSaveToCloud(snapshot);
      } else {
        syncDebounceRef.current = window.setTimeout(() => {
          void pushLocalSaveToCloud(localSaveRef.current);
        }, 900);
      }
    },
    [pushLocalSaveToCloud]
  );

  // Firebase Auth listener + initial Cloud SQL reconciliation
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (fbUser) => {
      setUser(fbUser);
      userRef.current = fbUser;

      if (!fbUser) {
        setProfile(null);
        setCloudSave(null);
        cloudSaveRef.current = null;
        setPendingMigration(null);
        setSyncStatus('guest_local');
        setSyncMessage('');
        return;
      }

      setSyncStatus('syncing');
      setSyncMessage('Loading Cloud SQL profile…');
      try {
        const idToken = await fbUser.getIdToken();
        const { profile: cloudProfile, saves } = await fetchCloudProfileAndSaves(idToken);
        setProfile(cloudProfile);
        const primaryCloud = saves.find((s) => s.slotKey === 'primary') ?? null;
        setCloudSave(primaryCloud);
        cloudSaveRef.current = primaryCloud;

        const currentLocal = (await loadLocalCampaignSave()) ?? localSaveRef.current;
        const localHasProg = hasMeaningfulProgress(currentLocal);
        const cloudHasProg = Boolean(primaryCloud && hasMeaningfulProgress(primaryCloud.savePayload));

        if (primaryCloud && localHasProg && cloudHasProg && savesSignificantlyDiffer(currentLocal, primaryCloud.savePayload)) {
          setPendingMigration({
            reason: 'guest_migration',
            localSave: currentLocal,
            cloudSave: primaryCloud,
          });
          setSyncStatus('saved_local');
          setSyncMessage('Choose how to merge local and cloud saves.');
          setAccountOpen(true);
        } else if (primaryCloud && (!localHasProg || !savesSignificantlyDiffer(currentLocal, primaryCloud.savePayload))) {
          const savedLocally = await writeLocalCampaignSave(primaryCloud.savePayload);
          hydrateFromCampaignSave(savedLocally);
          setPendingCloudSyncFlag(false);
          setSyncStatus('cloud_saved');
          setSyncMessage(`Loaded v${primaryCloud.saveVersion} from Cloud SQL`);
        } else {
          await pushLocalSaveToCloud(currentLocal, { forceOverwrite: !primaryCloud });
        }
      } catch (err) {
        setPendingCloudSyncFlag(true);
        setSyncStatus(
          typeof navigator !== 'undefined' && !navigator.onLine ? 'offline_pending' : 'sync_failed'
        );
        setSyncMessage(err instanceof Error ? err.message : 'Unable to reach Cloud SQL.');
      }
    });

    return () => unsubscribe();
  }, [hydrateFromCampaignSave, pushLocalSaveToCloud]);

  // Online recovery retry
  useEffect(() => {
    const onOnline = () => {
      if (userRef.current && !pendingMigrationRef.current && hasPendingCloudSyncFlag()) {
        void pushLocalSaveToCloud(localSaveRef.current);
      }
    };
    window.addEventListener('online', onOnline);
    return () => window.removeEventListener('online', onOnline);
  }, [pushLocalSaveToCloud]);

  const updateSettings = useCallback(
    (next: AccessibilitySettings) => {
      canvasRef.current?.unlockAudio();
      setSettings(next);
      settingsRef.current = next;
      saveAccessibilitySettings(next);
      persistProgressSnapshot(ledgerRef.current, next);
    },
    [persistProgressSnapshot]
  );

  const handleToggleMute = useCallback(() => {
    canvasRef.current?.unlockAudio();
    const next = { ...settingsRef.current, muted: !settingsRef.current.muted };
    setSettings(next);
    settingsRef.current = next;
    saveAccessibilitySettings(next);
  }, []);

  const handleStartChapterNumber = useCallback(
    (
      chapter: ChapterNumber,
      overrideHero?: HeroId,
      options?: { challengeMode?: boolean }
    ) => {
      if (!isChapterUnlocked(ledgerRef.current, chapter)) return;
      const heroId = overrideHero ?? CHAPTERS[chapter - 1].heroId;
      canvasRef.current?.unlockAudio();
      canvasRef.current?.playUiClick();
      canvasRef.current?.startChapter(chapter, heroId, {
        challengeMode: options?.challengeMode ?? false,
        combatAssist: settingsRef.current.combatAssist,
      });
      setActiveChapter(chapter);
      activeChapterRef.current = chapter;
      setContinueChapter(chapter);
      const nextLedger = recordLedgerHero(ledgerRef.current, heroId);
      setLedger(nextLedger);
      ledgerRef.current = nextLedger;
      setCodexOpen(false);
      setAccountOpen(false);
      setAboutOpen(false);
      setScreen('PLAYING');
    },
    []
  );

  const handleContinueCampaign = useCallback(() => {
    const targetCh = isChapterUnlocked(ledgerRef.current, continueChapter)
      ? continueChapter
      : 1;
    handleStartChapterNumber(targetCh);
  }, [continueChapter, handleStartChapterNumber]);

  const handleStartChapter1 = useCallback(() => {
    handleStartChapterNumber(1, 'blitz');
  }, [handleStartChapterNumber]);

  const handleJumpSection = useCallback((sectionId: SectionId) => {
    canvasRef.current?.unlockAudio();
    canvasRef.current?.startChapter(1, 'blitz', {
      combatAssist: settingsRef.current.combatAssist,
    });
    canvasRef.current?.jumpToSection(sectionId);
    setActiveChapter(1);
    activeChapterRef.current = 1;
    setCodexOpen(false);
    setAccountOpen(false);
    setAboutOpen(false);
    setScreen('PLAYING');
  }, []);

  const handlePlayAsHero = useCallback(
    (heroId: HeroId) => {
      canvasRef.current?.unlockAudio();
      const nextLedger = recordLedgerHero(ledgerRef.current, heroId);
      setLedger(nextLedger);
      ledgerRef.current = nextLedger;
      if (screen === 'TITLE_MENU' || screen === 'CHAPTER_SELECT') {
        canvasRef.current?.startChapter(1, heroId, {
          combatAssist: settingsRef.current.combatAssist,
        });
        setActiveChapter(1);
        activeChapterRef.current = 1;
      } else {
        canvasRef.current?.switchHero(heroId);
      }
      setCodexOpen(false);
      setScreen('PLAYING');
    },
    [screen]
  );

  const handleSwitchHero = useCallback((heroId: HeroId) => {
    canvasRef.current?.unlockAudio();
    canvasRef.current?.switchHero(heroId);
    const nextLedger = recordLedgerHero(ledgerRef.current, heroId);
    setLedger(nextLedger);
    ledgerRef.current = nextLedger;
  }, []);

  const handleTogglePause = useCallback(() => {
    setCodexOpen(false);
    setAccountOpen(false);
    setAboutOpen(false);
    setScreen((prev) => (prev === 'PLAYING' ? 'PAUSED' : prev === 'PAUSED' ? 'PLAYING' : prev));
  }, []);

  const applyAchievementsAndSync = useCallback(
    (
      candidateLedger: BehaviorLedger,
      shouldSyncCloud: boolean,
      immediateCloud = false,
      overrideChapter?: ChapterNumber,
      simultaneousTraces?: number
    ) => {
      const { unlockedIds, newlyUnlocked } = evaluateAchievements(candidateLedger, {
        simultaneousTraces,
      });
      let finalLedger = candidateLedger;
      if (newlyUnlocked.length > 0) {
        finalLedger = {
          ...candidateLedger,
          unlockedAchievements: unlockedIds,
        };
        saveBehaviorLedger(finalLedger);
        showAchievementToast(newlyUnlocked[0]);
      }
      setLedger(finalLedger);
      ledgerRef.current = finalLedger;
      if (shouldSyncCloud || newlyUnlocked.length > 0) {
        persistProgressSnapshot(finalLedger, settingsRef.current, overrideChapter, immediateCloud);
      }
    },
    [persistProgressSnapshot, showAchievementToast]
  );

  const handleSimEvent = useCallback(
    (ev: SimEvent) => {
      if (ev.type === 'terminal_open') {
        setActiveTerminal(canvasRef.current?.getCurrentTerminal() ?? null);
        setScreen('REVELATION');
      } else if (ev.type === 'shard_collect') {
        setScreen('SHARD_SEQUENCE');
      }

      const prev = ledgerRef.current;
      let next = prev;
      let shouldSync = false;
      let immediateCloud = false;
      let nextChapterHint: ChapterNumber | undefined;
      let simultaneousTraces: number | undefined;

      switch (ev.type) {
        case 'record_release':
          next = { ...prev, echoTracesReleased: prev.echoTracesReleased + 1 };
          simultaneousTraces = hudRef.current.activeTraceCount + 1;
          saveBehaviorLedger(next);
          break;
        case 'fivefold_sync':
          next = { ...prev, dualEchoSyncs: prev.dualEchoSyncs + 1 };
          saveBehaviorLedger(next);
          shouldSync = true;
          break;
        case 'seam_shift':
          next = { ...prev, seamsShifted: prev.seamsShifted + 1 };
          saveBehaviorLedger(next);
          break;
        case 'sentry_bait':
          next = { ...prev, sentriesBaited: prev.sentriesBaited + 1 };
          saveBehaviorLedger(next);
          break;
        case 'enemy_defeat':
          next = { ...prev, enemiesDefeated: prev.enemiesDefeated + 1 };
          saveBehaviorLedger(next);
          break;
        case 'ultra_activate':
          next = { ...prev, ultrasActivated: prev.ultrasActivated + 1 };
          saveBehaviorLedger(next);
          break;
        case 'item_pickup':
          if (ev.item) {
            next = recordLedgerItem(prev, ev.item.id);
            if (ev.archiveEntryId) {
              next = recordArchiveDiscovery(next, ev.archiveEntryId);
            }
            shouldSync = true;
          }
          break;
        case 'garden_choice':
          if (ev.choiceId && ev.choiceValue) {
            next = recordGardenChoice(prev, ev.choiceId, ev.choiceValue);
            shouldSync = true;
          }
          break;
        case 'challenge_clear':
          if (ev.chapter) {
            next = recordChallengeRoomCleared(prev, ev.chapter);
            shouldSync = true;
            immediateCloud = true;
          }
          break;
        case 'checkpoint':
          shouldSync = true;
          break;
        case 'player_reset':
          next = { ...prev, resets: prev.resets + 1 };
          saveBehaviorLedger(next);
          break;
        case 'boss_defeat':
          if (ev.chapter) {
            next = recordChapterBossVictory(prev, ev.chapter);
            shouldSync = true;
            immediateCloud = true;
            if (ev.chapter < 10) {
              nextChapterHint = (ev.chapter + 1) as ChapterNumber;
            }
          }
          break;
        case 'terminal_open':
          next = { ...prev, terminalRead: true };
          if (ev.archiveEntryId) {
            next = recordArchiveDiscovery(next, ev.archiveEntryId);
          } else if (activeChapterRef.current === 1) {
            next = recordArchiveDiscovery(next, 'log_ch1_terminal');
          }
          saveBehaviorLedger(next);
          shouldSync = true;
          break;
        case 'shard_collect':
          if (ev.chapter) {
            next = recordChapterShardAcquired(prev, ev.chapter);
            shouldSync = true;
            immediateCloud = true;
            if (ev.chapter < 10) {
              nextChapterHint = (ev.chapter + 1) as ChapterNumber;
            }
          }
          break;
        default:
          return;
      }

      applyAchievementsAndSync(next, shouldSync, immediateCloud, nextChapterHint, simultaneousTraces);
    },
    [applyAchievementsAndSync]
  );

  const handleShardSequenceComplete = useCallback((chapter: ChapterNumber) => {
    setActiveChapter(chapter);
    activeChapterRef.current = chapter;
    canvasRef.current?.playChapterUnlock();
    if (chapter === 10) {
      setScreen('CONVERGENCE');
    } else {
      setScreen('CHAPTER_COMPLETE');
    }
  }, []);

  const handleSelectEnding = useCallback(
    (ending: EndingId) => {
      canvasRef.current?.playUiClick();
      setChosenEnding(ending);
      const nextLedger = recordLedgerEnding(ledgerRef.current, ending);
      applyAchievementsAndSync(nextLedger, true, true);
      setScreen('EPILOGUE');
    },
    [applyAchievementsAndSync]
  );

  const handleForgetLedger = useCallback(() => {
    const clean = forgetBehaviorLedger();
    void clearLocalCampaignSave();
    setLedger(clean);
    ledgerRef.current = clean;
    const emptySave = {
      ...createEmptyCampaignSave(),
      accessibility: settingsRef.current,
    };
    setLocalSave(emptySave);
    localSaveRef.current = emptySave;
    setChosenEnding(null);
    setContinueChapter(1);
  }, []);

  // Account Modal Handlers
  const handleUpdateDisplayName = useCallback(async (displayName: string) => {
    const fbUser = userRef.current;
    if (!fbUser) throw new Error('Not signed in.');
    const idToken = await fbUser.getIdToken();
    const updated = await updateCloudDisplayName(idToken, displayName);
    setProfile(updated);
  }, []);

  const handleManualSync = useCallback(async () => {
    if (!userRef.current) return;
    await pushLocalSaveToCloud(localSaveRef.current);
  }, [pushLocalSaveToCloud]);

  const handleResolveMigration = useCallback(
    async (choice: 'keep_cloud' | 'upload_local' | 'merge') => {
      const mig = pendingMigrationRef.current;
      if (!mig) return;

      if (choice === 'keep_cloud') {
        const saved = await writeLocalCampaignSave(mig.cloudSave.savePayload);
        hydrateFromCampaignSave(saved);
        setPendingMigration(null);
        setPendingCloudSyncFlag(false);
        setSyncStatus('cloud_saved');
        setSyncMessage(`Loaded Cloud SQL v${mig.cloudSave.saveVersion}`);
        return;
      }

      if (choice === 'upload_local') {
        setPendingMigration(null);
        await pushLocalSaveToCloud(mig.localSave, {
          forceOverwrite: true,
          createBackupBeforeOverwrite: true,
        });
        return;
      }

      // Merge compatible progress (non-destructive union)
      const merged = mergeCampaignSaves(mig.localSave, mig.cloudSave.savePayload);
      const saved = await writeLocalCampaignSave(merged);
      hydrateFromCampaignSave(saved);
      setPendingMigration(null);
      await pushLocalSaveToCloud(saved, {
        forceOverwrite: true,
        createBackupBeforeOverwrite: true,
      });
    },
    [hydrateFromCampaignSave, pushLocalSaveToCloud]
  );

  const handleExportBackup = useCallback(() => {
    const json = exportSaveAsJson(localSaveRef.current);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `echoes-save-backup-ch${localSaveRef.current.currentChapter}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }, []);

  const handleImportBackup = useCallback(
    async (rawJson: string): Promise<{ ok: boolean; message: string }> => {
      const parsed = parseImportedSaveJson(rawJson);
      if (!parsed) {
        return { ok: false, message: 'Invalid or corrupted ECHOES save JSON file.' };
      }
      const saved = await writeLocalCampaignSave(parsed);
      hydrateFromCampaignSave(saved);
      if (userRef.current) {
        await pushLocalSaveToCloud(saved, {
          forceOverwrite: true,
          createBackupBeforeOverwrite: true,
        });
      }
      return {
        ok: true,
        message: `Imported backup (Chapter ${saved.currentChapter} · ${saved.shardsCollected.length}/10 Records).`,
      };
    },
    [hydrateFromCampaignSave, pushLocalSaveToCloud]
  );

  const handleSignOut = useCallback(async () => {
    await signOut(auth);
  }, []);

  const handleDeleteCloudSave = useCallback(async () => {
    const fbUser = userRef.current;
    if (!fbUser) return;
    const idToken = await fbUser.getIdToken();
    await deleteCloudSaveSlot(idToken, 'primary');
    setCloudSave(null);
    cloudSaveRef.current = null;
    setSyncStatus('saved_local');
    setSyncMessage('Cloud save deleted; local save retained.');
  }, []);

  const handleDeleteAccountData = useCallback(async () => {
    const fbUser = userRef.current;
    if (!fbUser) return;
    const idToken = await fbUser.getIdToken();
    await deleteCloudAccountRecord(idToken);
    await signOut(auth);
  }, []);

  const chapterMeta = CHAPTERS[activeChapter - 1] ?? CHAPTERS[0];
  const anySubModalOpen = codexOpen || accountOpen || aboutOpen;
  const accountLabel = user
    ? profile?.displayName || user.displayName || user.email || 'Signed In'
    : null;

  return (
    <main className="relative w-full min-h-[100dvh] h-[100dvh] overflow-hidden bg-[#060914] text-[#E6ECF8]">
      {/* Isolated Pure HTML5 Canvas 2D Engine */}
      <GameCanvas
        ref={canvasRef}
        screen={screen}
        chosenEnding={chosenEnding}
        settings={settings}
        onHudUpdate={setHud}
        onSimEvent={handleSimEvent}
        onTogglePause={handleTogglePause}
        onShardSequenceComplete={handleShardSequenceComplete}
      />

      {/* Title Screen Shell */}
      {screen === 'TITLE_MENU' && !anySubModalOpen && (
        <TitleOverlay
          muted={settings.muted}
          ledger={ledger}
          continueChapter={continueChapter}
          accountLabel={accountLabel}
          syncStatus={syncStatus}
          disableHotkeys={anySubModalOpen}
          onToggleMute={handleToggleMute}
          onStartChapter={handleContinueCampaign}
          onOpenChapters={() => {
            canvasRef.current?.playUiClick();
            setScreen('CHAPTER_SELECT');
          }}
          onJumpSection={handleJumpSection}
          onOpenCodex={() => {
            canvasRef.current?.playUiClick();
            setCodexOpen(true);
          }}
          onOpenAccount={() => {
            canvasRef.current?.playUiClick();
            setAccountOpen(true);
          }}
          onOpenAbout={() => {
            canvasRef.current?.playUiClick();
            setAboutOpen(true);
          }}
        />
      )}

      {/* Ten-Chapter Progression Select */}
      {screen === 'CHAPTER_SELECT' && !anySubModalOpen && (
        <ChapterSelectModal
          ledger={ledger}
          onStartChapter={(ch, opts) => handleStartChapterNumber(ch, undefined, opts)}
          onOpenConvergence={() => setScreen('CONVERGENCE')}
          onClose={() => setScreen('TITLE_MENU')}
        />
      )}

      {/* Low-Occlusion Active Gameplay & Combat HUD */}
      {screen === 'PLAYING' && (
        <GameHud
          hud={hud}
          muted={settings.muted}
          achievementToast={achievementToast}
          onToggleMute={handleToggleMute}
          onOpenPause={() => setScreen('PAUSED')}
          onResetSection={() => canvasRef.current?.resetSection()}
          onSwitchHero={handleSwitchHero}
          onToggleRecord={() => canvasRef.current?.toggleRecord()}
          onTriggerUltra={() => canvasRef.current?.triggerUltra()}
          onGardenChoice={(seedId: string, choice: GardenChoiceValue) => {
            canvasRef.current?.applyGardenChoice(seedId, choice);
          }}
        />
      )}

      {/* Neural Shard / Record In-World Stabilization Caption */}
      {screen === 'SHARD_SEQUENCE' && (
        <div className="fixed inset-0 z-20 pointer-events-none flex flex-col items-center justify-end pb-14 px-6 text-center">
          <div className="space-y-2 bg-[#060914]/80 px-6 py-4 border border-[#F8F6F0]/25 rounded">
            <div className="text-xs font-mono-tabular tracking-[0.22em] text-[#38BDF8]">
              {chapterMeta.code} · {activeChapter >= 6 ? 'RECORD RECOVERED' : 'SHARD RECOVERED'}
            </div>
            <div className="font-display text-xl md:text-2xl tracking-wider text-[#F8F6F0]">
              {chapterMeta.shardName.toUpperCase()}
            </div>
            <p className="text-xs md:text-sm text-[#CBD5E1] max-w-md">
              {activeChapter === 10
                ? '“Five derivatives acted as one witness. The Boundary Engine yields to your verdict.”'
                : '“Derivative acknowledged. The next stratum of the Echo Realm responds to your signal.”'}
            </p>
          </div>
        </div>
      )}

      {/* Chapter Completion & Next Chapter Unlock Modal */}
      {screen === 'CHAPTER_COMPLETE' && (
        <ChapterCompleteModal
          chapter={activeChapter}
          inventory={hud.inventory}
          onNextChapter={(nextCh) => handleStartChapterNumber(nextCh)}
          onEnterConvergence={() => setScreen('CONVERGENCE')}
          onOpenChapterSelect={() => setScreen('CHAPTER_SELECT')}
        />
      )}

      {/* Archive Terminal Narrative Revelation */}
      {screen === 'REVELATION' && (
        <RevelationOverlay
          chapter={activeChapter}
          terminal={activeTerminal}
          onContinue={() => setScreen('PLAYING')}
        />
      )}

      {/* Pause, Audio Mixer, Accessibility, Keybinds & Local Behavior Ledger Modal */}
      {screen === 'PAUSED' && !anySubModalOpen && (
        <PauseSettingsModal
          chapter={activeChapter}
          settings={settings}
          ledger={ledger}
          onUpdateSettings={updateSettings}
          onTestSfx={() => canvasRef.current?.playTestSfx()}
          onTestMusic={() => canvasRef.current?.playTestMusic()}
          onForgetLedger={handleForgetLedger}
          onResume={() => {
            canvasRef.current?.playUiClick();
            setScreen('PLAYING');
          }}
          onResetSection={() => canvasRef.current?.resetSection()}
          onJumpSection={handleJumpSection}
          onOpenChapters={() => {
            canvasRef.current?.playUiClick();
            setScreen('CHAPTER_SELECT');
          }}
          onOpenCodex={() => {
            canvasRef.current?.playUiClick();
            setCodexOpen(true);
          }}
          onOpenAccount={() => {
            canvasRef.current?.playUiClick();
            setAccountOpen(true);
          }}
          onOpenAbout={() => {
            canvasRef.current?.playUiClick();
            setAboutOpen(true);
          }}
          onReturnTitle={() => {
            canvasRef.current?.playUiClick();
            setScreen('TITLE_MENU');
          }}
        />
      )}

      {/* Three Endings Convergence & Bespoke Epilogue */}
      {(screen === 'CONVERGENCE' || screen === 'EPILOGUE') && (
        <EndingConvergence
          mode={screen}
          chosenEnding={chosenEnding}
          ledger={ledger}
          onSelectEnding={handleSelectEnding}
          onBackToConvergence={() => setScreen('CONVERGENCE')}
          onPlayAgain={handleStartChapter1}
          onReturnTitle={() => setScreen('TITLE_MENU')}
        />
      )}

      {/* World, Heroes, Memory Archive, Achievements & Verification Codex Modal */}
      {codexOpen && (
        <ArchiveCodexModal
          ledger={ledger}
          onClose={() => setCodexOpen(false)}
          onPlayAsHero={handlePlayAsHero}
        />
      )}

      {/* Account & Cloud SQL Save Sync Modal */}
      {accountOpen && (
        <AccountModal
          user={user}
          profile={profile}
          cloudSave={cloudSave}
          localSave={localSave}
          syncStatus={syncStatus}
          syncMessage={syncMessage}
          pendingMigration={pendingMigration}
          onUpdateDisplayName={handleUpdateDisplayName}
          onManualSync={handleManualSync}
          onResolveMigration={handleResolveMigration}
          onExportBackup={handleExportBackup}
          onImportBackup={handleImportBackup}
          onSignOut={handleSignOut}
          onDeleteCloudSave={handleDeleteCloudSave}
          onDeleteAccountData={handleDeleteAccountData}
          onClose={() => setAccountOpen(false)}
        />
      )}

      {/* About & Developer Credits Modal */}
      {aboutOpen && <AboutModal onClose={() => setAboutOpen(false)} />}
    </main>
  );
}
