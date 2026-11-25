import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';
import { EchoAudioEngine } from '../engine/audio.ts';
import { buildChapterState, FIXED_DT } from '../engine/levelData.ts';
import { CANVAS_H, CANVAS_W, EchoCanvasRenderer } from '../engine/renderer.ts';
import {
  applyGardenChoice as applySimGardenChoice,
  extractHudSnapshot,
  jumpToSection,
  resetToCheckpoint,
  stepSimulation,
} from '../engine/simulation.ts';
import type {
  AccessibilitySettings,
  ArchiveTerminal,
  ChapterNumber,
  EndingId,
  GameScreen,
  GardenChoiceValue,
  HeroId,
  HudSnapshot,
  InputSnapshot,
  SectionId,
  SimEvent,
  SimState,
} from '../engine/types.ts';

const BACKDROP_URL = '/src/assets/images/echo_realm_atrium_1795416695110.jpg';

export interface GameCanvasHandle {
  startChapter: (
    chapter: ChapterNumber,
    heroId?: HeroId,
    options?: { challengeMode?: boolean; combatAssist?: boolean }
  ) => void;
  restartChapter: (heroId?: HeroId) => void;
  jumpToSection: (sectionId: SectionId) => void;
  switchHero: (heroId: HeroId) => void;
  resetSection: () => void;
  toggleRecord: () => void;
  dissolveTraces: () => void;
  triggerUltra: () => void;
  applyGardenChoice: (seedId: string, value: GardenChoiceValue) => void;
  getCurrentTerminal: () => ArchiveTerminal | null;
  unlockAudio: () => void;
  playUiClick: () => void;
  playChapterUnlock: () => void;
  playAchievementUnlock: () => void;
  playTestSfx: () => void;
  playTestMusic: () => void;
}

interface GameCanvasProps {
  screen: GameScreen;
  chosenEnding: EndingId | null;
  settings: AccessibilitySettings;
  onHudUpdate: (hud: HudSnapshot) => void;
  onSimEvent: (event: SimEvent) => void;
  onTogglePause: () => void;
  onShardSequenceComplete: (chapter: ChapterNumber) => void;
}

export const GameCanvas = forwardRef<GameCanvasHandle, GameCanvasProps>(function GameCanvas(
  {
    screen,
    chosenEnding,
    settings,
    onHudUpdate,
    onSimEvent,
    onTogglePause,
    onShardSequenceComplete,
  },
  ref
) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const viewportRef = useRef({ w: CANVAS_W, h: CANVAS_H, dpr: 1 });
  const simRef = useRef<SimState>(
    buildChapterState(1, 'blitz', { combatAssist: settings.combatAssist })
  );
  const rendererRef = useRef<EchoCanvasRenderer | null>(null);
  const audioRef = useRef<EchoAudioEngine | null>(null);

  const screenRef = useRef(screen);
  screenRef.current = screen;
  const endingRef = useRef(chosenEnding);
  endingRef.current = chosenEnding;
  const settingsRef = useRef(settings);
  settingsRef.current = settings;

  const onHudRef = useRef(onHudUpdate);
  onHudRef.current = onHudUpdate;
  const onEventRef = useRef(onSimEvent);
  onEventRef.current = onSimEvent;
  const onPauseRef = useRef(onTogglePause);
  onPauseRef.current = onTogglePause;
  const onShardDoneRef = useRef(onShardSequenceComplete);
  onShardDoneRef.current = onShardSequenceComplete;

  const heldRef = useRef({
    left: false,
    right: false,
    up: false,
    down: false,
    jump: false,
    ability: false,
  });

  const edgeQueueRef = useRef({
    jumpJustPressed: false,
    abilityJustPressed: false,
    attackJustPressed: false,
    secondaryJustPressed: false,
    ultraJustPressed: false,
    recordJustPressed: false,
    dissolveJustPressed: false,
    interactJustPressed: false,
    resetJustPressed: false,
    switchHeroTo: null as HeroId | null,
  });

  const prevPadButtonsRef = useRef<boolean[]>([]);
  const shardCompleteSentRef = useRef(false);

  const flushSimEvents = (events: SimEvent[]) => {
    const audio = audioRef.current;
    for (const ev of events) {
      if (audio) {
        switch (ev.type) {
          case 'footstep': audio.playFootstep(); break;
          case 'jump': audio.playJump(); break;
          case 'land': audio.playLand(); break;
          case 'dash':
          case 'ability': if (ev.heroId) audio.playAbility(ev.heroId); break;
          case 'attack': if (ev.heroId) audio.playAttack(ev.heroId, false); break;
          case 'secondary_attack': if (ev.heroId) audio.playAttack(ev.heroId, true); break;
          case 'ultra_activate': if (ev.heroId) audio.playUltraActivate(ev.heroId); break;
          case 'ultra_ready': audio.playUltraReady(); break;
          case 'enemy_attack': audio.playEnemyAttack(); break;
          case 'enemy_hit': audio.playEnemyHit(); break;
          case 'enemy_defeat': audio.playEnemyDefeat(); break;
          case 'player_hit': audio.playPlayerHit(); break;
          case 'shield_reflect': audio.playShieldReflect(); break;
          case 'item_pickup':
            if (ev.item?.category === 'weapon_upgrade') audio.playWeaponUpgrade();
            else audio.playItemPickup();
            break;
          case 'record_start': audio.playRecordStart(); break;
          case 'record_release': audio.playRecordRelease(); break;
          case 'trace_dissolve': audio.playTraceDissolve(); break;
          case 'silence_disrupt': audio.playSilenceDisrupt(); break;
          case 'seam_shift': audio.playSeamShift(); break;
          case 'plane_shift': audio.playPlaneShift(); break;
          case 'bell_ring': audio.playBellRing(ev.frequencyHz); break;
          case 'seed_bloom': audio.playSeedBloom(); break;
          case 'fivefold_sync': audio.playFivefoldSync(); break;
          case 'plate_press': audio.playPlatePress(); break;
          case 'door_open': audio.playDoorOpen(); break;
          case 'sentry_bait': audio.playSentryBait(); break;
          case 'sentry_alert': audio.playSentryAlert(); break;
          case 'boss_attack': audio.playBossAttack(); break;
          case 'boss_phase': audio.playBossPhase(); break;
          case 'boss_record': audio.playBossRecord(); break;
          case 'boss_shade': audio.playBossShade(); break;
          case 'boss_overload': audio.playBossOverload(); break;
          case 'boss_defeat': audio.playBossDefeat(); break;
          case 'terminal_open': audio.playTerminalOpen(); break;
          case 'shard_collect': audio.playShardCollect(); break;
          default: break;
        }
      }
      onEventRef.current(ev);
    }
  };

  useImperativeHandle(ref, () => ({
    startChapter(
      chapter: ChapterNumber,
      heroId?: HeroId,
      options?: { challengeMode?: boolean; combatAssist?: boolean }
    ) {
      simRef.current = buildChapterState(chapter, heroId, {
        challengeMode: options?.challengeMode ?? false,
        combatAssist: options?.combatAssist ?? settingsRef.current.combatAssist,
      });
      shardCompleteSentRef.current = false;
      audioRef.current?.resetMusicTimeline();
      onHudRef.current(extractHudSnapshot(simRef.current));
    },
    restartChapter(heroId?: HeroId) {
      const ch = simRef.current.chapter;
      simRef.current = buildChapterState(ch, heroId ?? simRef.current.player.heroId, {
        challengeMode: simRef.current.challengeMode,
        combatAssist: settingsRef.current.combatAssist,
      });
      shardCompleteSentRef.current = false;
      audioRef.current?.resetMusicTimeline();
      onHudRef.current(extractHudSnapshot(simRef.current));
    },
    jumpToSection(sectionId: SectionId) {
      jumpToSection(simRef.current, sectionId);
      shardCompleteSentRef.current = false;
      audioRef.current?.resetMusicTimeline();
      onHudRef.current(extractHudSnapshot(simRef.current));
    },
    switchHero(heroId: HeroId) {
      edgeQueueRef.current.switchHeroTo = heroId;
    },
    resetSection() {
      resetToCheckpoint(simRef.current, true);
      onHudRef.current(extractHudSnapshot(simRef.current));
    },
    toggleRecord() {
      edgeQueueRef.current.recordJustPressed = true;
    },
    dissolveTraces() {
      edgeQueueRef.current.dissolveJustPressed = true;
    },
    triggerUltra() {
      edgeQueueRef.current.ultraJustPressed = true;
    },
    applyGardenChoice(seedId: string, value: GardenChoiceValue) {
      const sim = simRef.current;
      sim.pendingEvents = [];
      if (applySimGardenChoice(sim, seedId, value)) {
        if (sim.pendingEvents.length > 0) {
          flushSimEvents(sim.pendingEvents);
          sim.pendingEvents = [];
        }
        onHudRef.current(extractHudSnapshot(sim));
      }
    },
    getCurrentTerminal() {
      return simRef.current.terminal ?? null;
    },
    unlockAudio() {
      void audioRef.current?.unlock();
    },
    playUiClick() {
      audioRef.current?.playUiClick();
    },
    playChapterUnlock() {
      audioRef.current?.playChapterUnlock();
    },
    playAchievementUnlock() {
      audioRef.current?.playAchievementUnlock();
    },
    playTestSfx() {
      audioRef.current?.playTestSfx();
    },
    playTestMusic() {
      audioRef.current?.playTestMusic();
    },
  }));

  useEffect(() => {
    audioRef.current?.applySettings(settings);
    simRef.current.combatAssist = settings.combatAssist;
  }, [settings]);

  useEffect(() => {
    audioRef.current?.setPaused(screen === 'PAUSED');
  }, [screen]);

  useEffect(() => {
    const renderer = new EchoCanvasRenderer(BACKDROP_URL);
    rendererRef.current = renderer;
    const audio = new EchoAudioEngine();
    audio.applySettings(settingsRef.current);
    audioRef.current = audio;

    // Responsive DPR-aware backing canvas sizing (eliminates right-side black strip on wide screens)
    const syncCanvasSize = () => {
      const container = containerRef.current;
      const canvas = canvasRef.current;
      if (!container || !canvas) return;
      const cssW = Math.max(1, container.clientWidth || window.innerWidth);
      const cssH = Math.max(1, container.clientHeight || window.innerHeight);
      const dpr = Math.max(1, Math.min(2, window.devicePixelRatio || 1));
      const targetW = Math.round(cssW * dpr);
      const targetH = Math.round(cssH * dpr);
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }
      viewportRef.current = { w: cssW, h: cssH, dpr };
    };
    syncCanvasSize();

    const resizeObserver =
      typeof ResizeObserver !== 'undefined' ? new ResizeObserver(syncCanvasSize) : null;
    if (resizeObserver && containerRef.current) {
      resizeObserver.observe(containerRef.current);
    }
    window.addEventListener('resize', syncCanvasSize);

    const handleGlobalPointerUnlock = () => {
      void audio.unlock();
    };
    window.addEventListener('pointerdown', handleGlobalPointerUnlock, { passive: true });

    const clearHeldKeys = () => {
      heldRef.current.left = false;
      heldRef.current.right = false;
      heldRef.current.up = false;
      heldRef.current.down = false;
      heldRef.current.jump = false;
      heldRef.current.ability = false;
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      void audio.unlock();
      if (e.code === 'Escape') {
        if (screenRef.current === 'PLAYING' || screenRef.current === 'PAUSED') {
          e.preventDefault();
          clearHeldKeys();
          onPauseRef.current();
        }
        return;
      }

      if (screenRef.current !== 'PLAYING') return;

      const kb = settingsRef.current.keybinds;
      const code = e.code;
      if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(code)) {
        e.preventDefault();
      }

      if (code === kb.moveLeft || code === 'ArrowLeft') heldRef.current.left = true;
      if (code === kb.moveRight || code === 'ArrowRight') heldRef.current.right = true;
      if (code === 'KeyW' || code === 'ArrowUp') {
        heldRef.current.up = true;
        if (!e.repeat) edgeQueueRef.current.jumpJustPressed = true;
        heldRef.current.jump = true;
      }
      if (code === 'KeyS' || code === 'ArrowDown') heldRef.current.down = true;
      if (code === kb.jump) {
        if (!e.repeat) edgeQueueRef.current.jumpJustPressed = true;
        heldRef.current.jump = true;
      }
      if (code === kb.ability || code === 'ShiftRight' || code === 'KeyJ') {
        if (!e.repeat) edgeQueueRef.current.abilityJustPressed = true;
        heldRef.current.ability = true;
      }
      if ((code === kb.attack || code === 'KeyK') && !e.repeat) {
        edgeQueueRef.current.attackJustPressed = true;
      }
      if ((code === kb.secondary || code === 'KeyC' || code === 'KeyL') && !e.repeat) {
        edgeQueueRef.current.secondaryJustPressed = true;
      }
      if ((code === kb.ultra || code === 'KeyV') && !e.repeat) {
        edgeQueueRef.current.ultraJustPressed = true;
      }
      if (code === kb.recordEcho && !e.repeat) {
        edgeQueueRef.current.recordJustPressed = true;
      }
      if (code === kb.dissolveEcho && !e.repeat) {
        edgeQueueRef.current.dissolveJustPressed = true;
      }
      if (code === kb.interact && !e.repeat) {
        edgeQueueRef.current.interactJustPressed = true;
      }
      if (code === 'KeyG' && !e.repeat) {
        // Chapter IX Garden of Unsent Things: [G] Release in Peace choice
        const sim = simRef.current;
        const nearChoice = sim.memorySeeds.find(
          (seed) =>
            seed.choiceId &&
            !seed.chosenAction &&
            Math.hypot(sim.player.x + sim.player.w / 2 - seed.x, sim.player.y + sim.player.h / 2 - seed.y) < 110
        );
        if (nearChoice) {
          sim.pendingEvents = [];
          if (applySimGardenChoice(sim, nearChoice.id, 'release')) {
            if (sim.pendingEvents.length > 0) {
              flushSimEvents(sim.pendingEvents);
              sim.pendingEvents = [];
            }
            onHudRef.current(extractHudSnapshot(sim));
          }
        }
      }
      if (code === kb.reset && !e.repeat) {
        edgeQueueRef.current.resetJustPressed = true;
      }
      if (!e.repeat) {
        if (code === 'Digit1') edgeQueueRef.current.switchHeroTo = 'blitz';
        if (code === 'Digit2') edgeQueueRef.current.switchHeroTo = 'nova';
        if (code === 'Digit3') edgeQueueRef.current.switchHeroTo = 'grim';
        if (code === 'Digit4') edgeQueueRef.current.switchHeroTo = 'echo';
        if (code === 'Digit5') edgeQueueRef.current.switchHeroTo = 'volt';
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      const kb = settingsRef.current.keybinds;
      const code = e.code;
      if (code === kb.moveLeft || code === 'ArrowLeft') heldRef.current.left = false;
      if (code === kb.moveRight || code === 'ArrowRight') heldRef.current.right = false;
      if (code === 'KeyW' || code === 'ArrowUp') {
        heldRef.current.up = false;
        heldRef.current.jump = false;
      }
      if (code === 'KeyS' || code === 'ArrowDown') heldRef.current.down = false;
      if (code === kb.jump) heldRef.current.jump = false;
      if (code === kb.ability || code === 'ShiftRight' || code === 'KeyJ') {
        heldRef.current.ability = false;
      }
    };

    const handleMouseDown = (e: MouseEvent) => {
      if (screenRef.current !== 'PLAYING') return;
      const target = e.target as HTMLElement | null;
      if (target && target.closest('button, input, a')) return;
      void audio.unlock();
      if (e.button === 0) edgeQueueRef.current.attackJustPressed = true;
      if (e.button === 2) edgeQueueRef.current.secondaryJustPressed = true;
    };

    const handleContextMenu = (e: MouseEvent) => {
      if (screenRef.current === 'PLAYING') e.preventDefault();
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    window.addEventListener('mousedown', handleMouseDown);
    window.addEventListener('contextmenu', handleContextMenu);
    window.addEventListener('blur', clearHeldKeys);

    let rafId = 0;
    let lastTime = performance.now();
    let accumulator = 0;
    let hudEmitTimer = 0;
    const startTime = lastTime;

    const pollGamepad = (): {
      left: boolean;
      right: boolean;
      up: boolean;
      down: boolean;
      jump: boolean;
      ability: boolean;
    } => {
      const out = { left: false, right: false, up: false, down: false, jump: false, ability: false };
      if (typeof navigator === 'undefined' || typeof navigator.getGamepads !== 'function') return out;
      const pads = navigator.getGamepads();
      const pad = pads?.[0];
      if (!pad) return out;

      const ax = pad.axes[0] ?? 0;
      const ay = pad.axes[1] ?? 0;
      out.left = ax < -0.35 || pad.buttons[14]?.pressed === true;
      out.right = ax > 0.35 || pad.buttons[15]?.pressed === true;
      out.up = ay < -0.35 || pad.buttons[12]?.pressed === true;
      out.down = ay > 0.35 || pad.buttons[13]?.pressed === true;

      const pressed = pad.buttons.map((b) => b.pressed);
      const prev = prevPadButtonsRef.current;
      const just = (idx: number) => pressed[idx] === true && prev[idx] !== true;

      out.jump = pressed[0] === true;
      out.ability = pressed[1] === true || pressed[4] === true;
      if (just(0)) edgeQueueRef.current.jumpJustPressed = true; // A: Jump
      if (just(1) || just(4)) edgeQueueRef.current.abilityJustPressed = true; // B / LB: Ability
      if (just(2)) edgeQueueRef.current.attackJustPressed = true; // X: Primary Attack
      if (just(3)) edgeQueueRef.current.secondaryJustPressed = true; // Y: Secondary Attack
      if (just(5)) edgeQueueRef.current.recordJustPressed = true; // RB: Echo Trace
      if (just(6) || just(7)) edgeQueueRef.current.ultraJustPressed = true; // LT/RT: Ultra
      if (just(9)) onPauseRef.current(); // Start: Pause

      prevPadButtonsRef.current = pressed;
      return out;
    };

    const frame = (now: number) => {
      const rawDt = (now - lastTime) / 1000;
      lastTime = now;
      const clampedDt = Math.min(rawDt, 0.05);
      const elapsedSec = (now - startTime) / 1000;

      const activeScreen = screenRef.current;
      const sim = simRef.current;
      const isMenuAmbient =
        activeScreen === 'TITLE_MENU' ||
        activeScreen === 'CHAPTER_SELECT' ||
        activeScreen === 'CONVERGENCE' ||
        activeScreen === 'EPILOGUE';

      // Step character & chapter-specific procedural music cleanly when unpaused
      audio.stepMusic(
        clampedDt,
        sim.player.heroId,
        activeScreen === 'REVELATION'
          ? 'silence'
          : activeScreen === 'CHAPTER_COMPLETE'
            ? 'victory'
            : isMenuAmbient
              ? 'exploration'
              : sim.musicState,
        activeScreen === 'PLAYING' || activeScreen === 'SHARD_SEQUENCE' || activeScreen === 'CHAPTER_COMPLETE',
        isMenuAmbient,
        sim.chapter,
        sim.player.inSilenceField && !sim.player.inNiche
      );

      if (activeScreen === 'PLAYING' || activeScreen === 'SHARD_SEQUENCE') {
        const pad = activeScreen === 'PLAYING' ? pollGamepad() : { left: false, right: false, up: false, down: false, jump: false, ability: false };
        accumulator += clampedDt;
        while (accumulator >= FIXED_DT) {
          const snapshot: InputSnapshot =
            activeScreen === 'PLAYING'
              ? {
                  left: heldRef.current.left || pad.left,
                  right: heldRef.current.right || pad.right,
                  up: heldRef.current.up || pad.up,
                  down: heldRef.current.down || pad.down,
                  jumpHeld: heldRef.current.jump || pad.jump,
                  jumpJustPressed: edgeQueueRef.current.jumpJustPressed,
                  abilityHeld: heldRef.current.ability || pad.ability,
                  abilityJustPressed: edgeQueueRef.current.abilityJustPressed,
                  attackJustPressed: edgeQueueRef.current.attackJustPressed,
                  secondaryJustPressed: edgeQueueRef.current.secondaryJustPressed,
                  ultraJustPressed: edgeQueueRef.current.ultraJustPressed,
                  recordJustPressed: edgeQueueRef.current.recordJustPressed,
                  dissolveJustPressed: edgeQueueRef.current.dissolveJustPressed,
                  interactJustPressed: edgeQueueRef.current.interactJustPressed,
                  resetJustPressed: edgeQueueRef.current.resetJustPressed,
                  switchHeroTo: edgeQueueRef.current.switchHeroTo,
                }
              : {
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

          edgeQueueRef.current.jumpJustPressed = false;
          edgeQueueRef.current.abilityJustPressed = false;
          edgeQueueRef.current.attackJustPressed = false;
          edgeQueueRef.current.secondaryJustPressed = false;
          edgeQueueRef.current.ultraJustPressed = false;
          edgeQueueRef.current.recordJustPressed = false;
          edgeQueueRef.current.dissolveJustPressed = false;
          edgeQueueRef.current.interactJustPressed = false;
          edgeQueueRef.current.resetJustPressed = false;
          edgeQueueRef.current.switchHeroTo = null;

          stepSimulation(sim, snapshot);
          if (sim.pendingEvents.length > 0) {
            flushSimEvents(sim.pendingEvents);
          }

          if (sim.shard.collected && sim.shardSequenceTimer === 0 && !shardCompleteSentRef.current) {
            shardCompleteSentRef.current = true;
            onShardDoneRef.current(sim.chapter);
          }

          accumulator -= FIXED_DT;
        }

        hudEmitTimer += clampedDt;
        if (hudEmitTimer >= 0.05) {
          hudEmitTimer = 0;
          onHudRef.current(extractHudSnapshot(sim));
        }
      }

      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          const vp = viewportRef.current;
          const interpAlpha =
            activeScreen === 'PLAYING' || activeScreen === 'SHARD_SEQUENCE'
              ? Math.max(0, Math.min(1, accumulator / FIXED_DT))
              : 1;

          if (activeScreen === 'TITLE_MENU' || activeScreen === 'CHAPTER_SELECT') {
            renderer.renderTitleAttract(ctx, elapsedSec, settingsRef.current, vp.w, vp.h, vp.dpr);
          } else if (activeScreen === 'EPILOGUE' && endingRef.current) {
            renderer.renderEpilogueScene(ctx, endingRef.current, elapsedSec, settingsRef.current, vp.w, vp.h, vp.dpr);
          } else {
            renderer.renderWorld(ctx, sim, interpAlpha, settingsRef.current, vp.w, vp.h, vp.dpr);
          }
        }
      }

      rafId = window.requestAnimationFrame(frame);
    };

    rafId = window.requestAnimationFrame(frame);

    return () => {
      window.cancelAnimationFrame(rafId);
      resizeObserver?.disconnect();
      window.removeEventListener('resize', syncCanvasSize);
      window.removeEventListener('pointerdown', handleGlobalPointerUnlock);
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      window.removeEventListener('mousedown', handleMouseDown);
      window.removeEventListener('contextmenu', handleContextMenu);
      window.removeEventListener('blur', clearHeldKeys);
      audio.dispose();
    };
  }, []);

  return (
    <div
      ref={containerRef}
      className="fixed inset-0 w-full h-full bg-[#060914] overflow-hidden"
    >
      <canvas
        ref={canvasRef}
        className="block w-full h-full"
        aria-label="ECHOES interactive game playfield"
      />
    </div>
  );
});
