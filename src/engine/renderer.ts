import { HEROES } from './heroes.ts';
import { GROUND_Y } from './levelData.ts';
import { isPlatformSolid } from './simulation.ts';
import type {
  AccessibilitySettings,
  AnimState,
  EndingId,
  HeroId,
  SimState,
} from './types.ts';

export const CANVAS_W = 1280;
export const CANVAS_H = 720;

const CODE_GLYPHS = ['0', '1', '◇', '▪', '┼', '╵', '╷', '≡', '△', '│'];

interface CodeDrop {
  x: number;
  y: number;
  speed: number;
  glyph: string;
  alpha: number;
  parallax: number;
}

export class EchoCanvasRenderer {
  private backdropImg: HTMLImageElement | null = null;
  private backdropLoaded = false;
  private codeDrops: CodeDrop[] = [];
  private monoliths: Array<{ x: number; w: number; h: number; layer: 0 | 1; broken: boolean }> = [];

  constructor(backdropUrl: string) {
    if (typeof Image !== 'undefined') {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        this.backdropLoaded = true;
      };
      img.src = backdropUrl;
      this.backdropImg = img;
    }

    for (let i = 0; i < 95; i++) {
      const seed = (i * 1973 + 419) % 10000;
      this.codeDrops.push({
        x: seed % 1400,
        y: (seed * 7) % 720,
        speed: 0.4 + ((seed % 100) / 100) * 1.1,
        glyph: CODE_GLYPHS[i % CODE_GLYPHS.length],
        alpha: 0.06 + ((seed % 60) / 100) * 0.14,
        parallax: i % 2 === 0 ? 0.25 : 0.48,
      });
    }

    for (let i = 0; i < 42; i++) {
      const seed = (i * 997 + 131) % 1000;
      this.monoliths.push({
        x: i * 195 + (seed % 85),
        w: 44 + (seed % 76),
        h: 190 + ((seed * 3) % 270),
        layer: i % 2 === 0 ? 0 : 1,
        broken: i % 3 !== 0,
      });
    }
  }

  private computeViewport(viewW: number, viewH: number, dpr: number) {
    const safeW = Math.max(1, viewW);
    const safeH = Math.max(1, viewH);
    const safeDpr = Math.max(1, Math.min(2, dpr || 1));
    const scale = Math.min(safeW / CANVAS_W, safeH / CANVAS_H);
    const logicalW = safeW / scale;
    const logicalH = safeH / scale;
    const padX = (logicalW - CANVAS_W) * 0.5;
    const padY = (logicalH - CANVAS_H) * 0.5;
    return { scale, dpr: safeDpr, logicalW, logicalH, padX, padY };
  }

  public renderWorld(
    ctx: CanvasRenderingContext2D,
    state: SimState,
    alpha: number,
    settings: AccessibilitySettings,
    viewW = CANVAS_W,
    viewH = CANVAS_H,
    dpr = 1
  ): void {
    const vp = this.computeViewport(viewW, viewH, dpr);
    const camX = state.prevCameraX + (state.cameraX - state.prevCameraX) * alpha;
    const camY = state.prevCameraY + (state.cameraY - state.prevCameraY) * alpha;
    const shakeMag = settings.reducedMotion ? 0 : state.shakeIntensity;
    const shakeX = shakeMag > 0 ? Math.sin(state.tick * 2.7) * shakeMag : 0;
    const shakeY = shakeMag > 0 ? Math.cos(state.tick * 3.1) * shakeMag * 0.7 : 0;
    const stab = state.shard.stabilizeProgress;

    ctx.save();
    ctx.setTransform(vp.scale * vp.dpr, 0, 0, vp.scale * vp.dpr, 0, 0);

    this.drawSkyAndBackdrop(
      ctx,
      camX,
      state.tick,
      state.seamState === 'B',
      stab,
      settings,
      0.24,
      state.realmTheme,
      vp.logicalW,
      vp.logicalH
    );
    this.drawParallaxArchitecture(ctx, camX, state.tick, state.seamState === 'B', stab, vp.logicalW, vp.logicalH);
    this.drawCodeRain(ctx, camX, state.tick, stab, settings.reducedMotion, vp.logicalW, vp.logicalH);

    ctx.save();
    ctx.translate(Math.round(vp.padX - camX + shakeX), Math.round(vp.padY - camY + shakeY));

    // Seamless foundation floor extension beyond world edges on wide/tall viewports
    if (vp.padX > 1 || vp.padY > 1) {
      const extLeft = camX - vp.padX - 80;
      const extWidth = vp.logicalW + 160;
      const extHeight = Math.max(240, vp.logicalH - GROUND_Y + 120);
      ctx.fillStyle = '#0D1226';
      ctx.fillRect(extLeft, GROUND_Y, extWidth, extHeight);
      ctx.fillStyle = '#1E294A';
      ctx.fillRect(extLeft, GROUND_Y, extWidth, 2);
    }

    this.drawDreamFog(ctx, camX, state.tick, state.seamState === 'B', stab, vp.padX);
    this.drawDiegeticCues(ctx, state, camX);
    this.drawAct2BackdropZones(ctx, state, camX);
    this.drawCircuitConduits(ctx, state, camX);
    this.drawPlatforms(ctx, state, camX, settings, vp.padX);
    this.drawAct2InteractiveNodes(ctx, state, camX, settings);
    this.drawSeamGlyphs(ctx, state, camX);
    this.drawPressurePlates(ctx, state, camX);
    this.drawBossPylons(ctx, state, camX);
    this.drawDoors(ctx, state, alpha, camX);
    this.drawCheckpoints(ctx, state, camX);
    this.drawCollectibles(ctx, state, camX);
    this.drawTerminal(ctx, state, camX);
    this.drawNeuralShard(ctx, state, camX);
    this.drawSentries(ctx, state, alpha, camX, settings);
    this.drawBossAndShade(ctx, state, alpha, camX, settings);

    if (state.isRecording && settings.showTrajectoryGuides && state.recordBuffer.length > 1) {
      this.drawTrajectoryRibbon(
        ctx,
        state.recordBuffer.map((f) => ({ x: f.x + f.width * 0.5, y: f.y + f.height * 0.5 })),
        '#67E8F9',
        0.38,
        true
      );
    }

    this.drawEchoTraces(ctx, state, alpha, settings);

    // Hack pulse ring
    if (state.hackPulseTimer > 0) {
      const progress = 1 - state.hackPulseTimer / 28;
      ctx.save();
      ctx.strokeStyle = `rgba(34, 211, 238, ${(1 - progress) * 0.72})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(state.hackPulseOrigin.x, state.hackPulseOrigin.y, 24 + progress * 270, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Combat slashes & projectiles
    this.drawSlashesAndProjectiles(ctx, state, alpha);

    // Present Player
    const px = state.player.prevX + (state.player.x - state.player.prevX) * alpha;
    const py = state.player.prevY + (state.player.y - state.player.prevY) * alpha;

    for (const img of state.player.dashAfterimages) {
      ctx.save();
      ctx.globalAlpha = img.alpha * 0.48;
      this.drawHeroSilhouette(
        ctx,
        img.x,
        img.y,
        state.player.w,
        state.player.h,
        img.facing,
        state.player.heroId,
        'dash',
        true,
        state.tick,
        1,
        1,
        false
      );
      ctx.restore();
    }

    // Grim Last Bastion protective dome
    if (state.player.heroId === 'grim' && state.player.ultraState === 'active') {
      ctx.save();
      ctx.strokeStyle = '#FB7185';
      ctx.fillStyle = 'rgba(225, 29, 72, 0.14)';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(px + state.player.w * 0.5, py + state.player.h * 0.5, 56, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    if (state.veilActive) {
      ctx.save();
      const pulse = 90 + Math.sin(state.tick * 0.1) * 6;
      const veilGrad = ctx.createRadialGradient(
        px + state.player.w * 0.5,
        py + state.player.h * 0.5,
        18,
        px + state.player.w * 0.5,
        py + state.player.h * 0.5,
        pulse * 2.5
      );
      veilGrad.addColorStop(0, state.trueSightActive ? 'rgba(248, 246, 240, 0.2)' : 'rgba(103, 232, 249, 0.14)');
      veilGrad.addColorStop(0.6, 'rgba(139, 92, 246, 0.06)');
      veilGrad.addColorStop(1, 'rgba(139, 92, 246, 0)');
      ctx.fillStyle = veilGrad;
      ctx.beginPath();
      ctx.arc(px + state.player.w * 0.5, py + state.player.h * 0.5, pulse * 2.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Hit flash tint on player
    ctx.save();
    if (state.player.hitFlashTicks > 0 && state.tick % 2 === 0) {
      ctx.globalAlpha = 0.65;
    }
    this.drawHeroSilhouette(
      ctx,
      px,
      py,
      state.player.w,
      state.player.h,
      state.player.facing,
      state.player.heroId,
      state.player.anim,
      state.player.abilityTimer > 0,
      state.tick,
      state.player.squashX,
      state.player.squashY,
      false
    );
    ctx.restore();

    if (state.isRecording) {
      ctx.save();
      const cx = px + state.player.w * 0.5;
      const cy = py + state.player.h * 0.5;
      const pct = state.recordBuffer.length / state.maxRecordTicks;
      ctx.strokeStyle = 'rgba(103, 232, 249, 0.25)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(cx, cy, 32, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = '#38BDF8';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(cx, cy, 32, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (1 - pct));
      ctx.stroke();
      ctx.restore();
    }

    this.drawParticles(ctx, state);
    this.drawDamageNumbers(ctx, state);

    ctx.restore();

    // Screen-space atmospheric transitions across full viewport
    if (state.seamFlashTicks > 0) {
      const a = (state.seamFlashTicks / 18) * 0.24;
      ctx.fillStyle = `rgba(139, 92, 246, ${a})`;
      ctx.fillRect(0, 0, vp.logicalW, vp.logicalH);
    }
    if (state.planeFlashTicks > 0) {
      const a = (state.planeFlashTicks / 16) * 0.22;
      ctx.fillStyle =
        state.player.plane === 'far'
          ? `rgba(139, 92, 246, ${a})`
          : `rgba(56, 189, 248, ${a})`;
      ctx.fillRect(0, 0, vp.logicalW, vp.logicalH);
    }
    if (state.resetFadeTicks > 0) {
      const a = (state.resetFadeTicks / 16) * 0.55;
      ctx.fillStyle = `rgba(8, 11, 24, ${a})`;
      ctx.fillRect(0, 0, vp.logicalW, vp.logicalH);
    }
    if (stab > 0) {
      const flash = Math.sin(stab * Math.PI) * 0.28 + stab * 0.14;
      ctx.fillStyle = `rgba(248, 246, 240, ${flash})`;
      ctx.fillRect(0, 0, vp.logicalW, vp.logicalH);
    }

    const vig = ctx.createRadialGradient(
      vp.logicalW * 0.5,
      vp.logicalH * 0.48,
      vp.logicalW * 0.34,
      vp.logicalW * 0.5,
      vp.logicalH * 0.5,
      vp.logicalW * 0.72
    );
    vig.addColorStop(0, 'rgba(6, 9, 20, 0)');
    vig.addColorStop(1, 'rgba(6, 9, 20, 0.48)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, vp.logicalW, vp.logicalH);

    ctx.restore();
  }

  public renderTitleAttract(
    ctx: CanvasRenderingContext2D,
    timeSec: number,
    settings: AccessibilitySettings,
    viewW = CANVAS_W,
    viewH = CANVAS_H,
    dpr = 1
  ): void {
    const vp = this.computeViewport(viewW, viewH, dpr);
    const t = settings.reducedMotion ? 0 : timeSec;
    const camX = Math.sin(t * 0.14) * 90 + 110;

    ctx.save();
    ctx.setTransform(vp.scale * vp.dpr, 0, 0, vp.scale * vp.dpr, 0, 0);

    this.drawSkyAndBackdrop(
      ctx,
      camX,
      Math.floor(t * 60),
      false,
      0,
      settings,
      0.52,
      'indigo',
      vp.logicalW,
      vp.logicalH
    );
    this.drawParallaxArchitecture(ctx, camX * 0.7, Math.floor(t * 60), false, 0, vp.logicalW, vp.logicalH);
    this.drawCodeRain(ctx, camX, Math.floor(t * 60), 0, settings.reducedMotion, vp.logicalW, vp.logicalH);

    // Position the right-side hero bridge gracefully across any screen width (e.g. 1680x840, 1920x1080, 1366x768)
    const rightShift = Math.max(0, vp.logicalW - CANVAS_W) * 0.65;
    const bridgeY = 556 + vp.padY;
    const bridgeX = 540 + rightShift * 0.35;
    const bridgeW = Math.max(680, vp.logicalW - bridgeX + 40);

    ctx.fillStyle = '#121830';
    ctx.fillRect(bridgeX, bridgeY, bridgeW, 26);
    ctx.fillStyle = '#253159';
    ctx.fillRect(bridgeX, bridgeY, bridgeW, 3);
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.45)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(bridgeX + 20, bridgeY + 12);
    ctx.lineTo(bridgeX + bridgeW - 24, bridgeY + 12);
    ctx.stroke();

    const plateX = 760 + rightShift;
    ctx.fillStyle = '#38BDF8';
    ctx.fillRect(plateX, bridgeY - 6, 68, 6);

    const ghostX = plateX + 20 + Math.sin(t * 1.4) * 4;
    const ghostY = bridgeY - 46;
    this.drawGhostTransform(ctx, ghostX, ghostY, 28, 46, 1, 'blitz', 'idle', false, Math.floor(t * 60), 0.9, 1 - ((t * 0.18) % 1));

    const cycle = (t * 0.28) % 1;
    const blitzX = 870 + rightShift + cycle * 210;
    const blitzY = bridgeY - 46 - Math.sin(Math.min(1, cycle * 3) * Math.PI) * 14;
    const isDash = cycle > 0.45 && cycle < 0.62;

    ctx.save();
    ctx.strokeStyle = 'rgba(103, 232, 249, 0.28)';
    ctx.setLineDash([4, 6]);
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(ghostX + 14, ghostY + 24);
    ctx.quadraticCurveTo((ghostX + blitzX) * 0.5, bridgeY - 78, blitzX + 14, blitzY + 24);
    ctx.stroke();
    ctx.restore();

    this.drawHeroSilhouette(ctx, blitzX, blitzY, 28, 46, 1, 'blitz', isDash ? 'dash' : 'run', isDash, Math.floor(t * 60), isDash ? 1.2 : 1, isDash ? 0.85 : 1, false);

    const leftScrim = ctx.createLinearGradient(0, 0, vp.logicalW * 0.68, 0);
    leftScrim.addColorStop(0, 'rgba(6, 9, 20, 0.86)');
    leftScrim.addColorStop(0.55, 'rgba(6, 9, 20, 0.50)');
    leftScrim.addColorStop(1, 'rgba(6, 9, 20, 0.06)');
    ctx.fillStyle = leftScrim;
    ctx.fillRect(0, 0, vp.logicalW, vp.logicalH);

    ctx.restore();
  }

  public renderEpilogueScene(
    ctx: CanvasRenderingContext2D,
    ending: EndingId,
    timeSec: number,
    settings: AccessibilitySettings,
    viewW = CANVAS_W,
    viewH = CANVAS_H,
    dpr = 1
  ): void {
    const vp = this.computeViewport(viewW, viewH, dpr);
    const t = settings.reducedMotion ? 0 : timeSec;
    ctx.save();
    ctx.setTransform(vp.scale * vp.dpr, 0, 0, vp.scale * vp.dpr, 0, 0);

    const grad = ctx.createLinearGradient(0, 0, 0, vp.logicalH);
    if (ending === 'total_recall') {
      grad.addColorStop(0, '#141728');
      grad.addColorStop(0.55, '#222842');
      grad.addColorStop(1, '#3B3A4D');
    } else if (ending === 'quiet_world') {
      grad.addColorStop(0, '#050814');
      grad.addColorStop(0.6, '#0D1228');
      grad.addColorStop(1, '#181533');
    } else {
      grad.addColorStop(0, '#071122');
      grad.addColorStop(0.55, '#10213D');
      grad.addColorStop(1, '#1B2D4B');
    }
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, vp.logicalW, vp.logicalH);

    const floorY = 560 + vp.padY;
    ctx.fillStyle = '#0B1022';
    ctx.fillRect(0, floorY, vp.logicalW, vp.logicalH - floorY);

    const heroes: HeroId[] = ['blitz', 'nova', 'grim', 'echo', 'volt'];
    const centerX = vp.logicalW * 0.68;
    const rightShift = Math.max(0, vp.logicalW - CANVAS_W) * 0.6;

    if (ending === 'total_recall') {
      const glow = ctx.createRadialGradient(centerX, 340 + vp.padY, 12, centerX, 340 + vp.padY, 260);
      glow.addColorStop(0, 'rgba(248, 246, 240, 0.65)');
      glow.addColorStop(0.4, 'rgba(225, 29, 72, 0.15)');
      glow.addColorStop(1, 'rgba(248, 246, 240, 0)');
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, vp.logicalW, vp.logicalH);

      heroes.forEach((hid, idx) => {
        const offset = (idx - 2) * (58 - Math.min(44, t * 4));
        ctx.save();
        ctx.globalAlpha = Math.max(0.22, 0.9 - t * 0.05);
        this.drawHeroSilhouette(ctx, centerX + offset - 14, floorY - 46, 28, 46, idx < 2 ? 1 : -1, hid, 'idle', false, Math.floor(t * 60), 1, 1, false);
        ctx.restore();
      });
    } else if (ending === 'quiet_world') {
      for (let i = 0; i < 5; i++) {
        const px = 640 + rightShift + i * 112;
        ctx.fillStyle = '#121730';
        ctx.fillRect(px, 210 + vp.padY, 44, floorY - (210 + vp.padY));
        ctx.strokeStyle = 'rgba(139, 92, 246, 0.5)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(px + 22, 320 + vp.padY + Math.sin(t + i) * 4, 12, 0, Math.PI * 2);
        ctx.stroke();
        this.drawHeroSilhouette(ctx, px + 8, floorY - 46, 28, 46, i % 2 === 0 ? 1 : -1, heroes[i], 'idle', false, Math.floor(t * 60), 1, 1, false);
      }
    } else {
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.5)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(580 + rightShift, floorY);
      ctx.lineTo(vp.logicalW - 40, floorY);
      ctx.stroke();

      heroes.forEach((hid, idx) => {
        const hx = 630 + rightShift + idx * 118;
        this.drawGhostTransform(ctx, hx - 22, floorY - 46, 28, 46, 1, hid, 'idle', false, Math.floor(t * 60), 0.35, 0.6);
        this.drawHeroSilhouette(ctx, hx, floorY - 46, 28, 46, 1, hid, 'idle', false, Math.floor(t * 60), 1, 1, false);
      });
    }

    const scrim = ctx.createLinearGradient(0, 0, vp.logicalW * 0.62, 0);
    scrim.addColorStop(0, 'rgba(6, 9, 20, 0.92)');
    scrim.addColorStop(0.7, 'rgba(6, 9, 20, 0.68)');
    scrim.addColorStop(1, 'rgba(6, 9, 20, 0)');
    ctx.fillStyle = scrim;
    ctx.fillRect(0, 0, vp.logicalW, vp.logicalH);

    ctx.restore();
  }

  private drawSkyAndBackdrop(
    ctx: CanvasRenderingContext2D,
    camX: number,
    _tick: number,
    isSeamB: boolean,
    stab: number,
    settings: AccessibilitySettings,
    backdropAlpha = 0.24,
    theme: SimState['realmTheme'] = 'indigo',
    logicalW = CANVAS_W,
    logicalH = CANVAS_H
  ): void {
    const grad = ctx.createLinearGradient(0, 0, 0, logicalH);
    if (settings.highContrast) {
      grad.addColorStop(0, '#04060E');
      grad.addColorStop(1, '#0B1024');
    } else if (isSeamB) {
      grad.addColorStop(0, '#0A071A');
      grad.addColorStop(0.55, '#151030');
      grad.addColorStop(1, '#1E1740');
    } else if (theme === 'horizon') {
      grad.addColorStop(0, '#0A0E24');
      grad.addColorStop(0.55, '#191B3D');
      grad.addColorStop(1, '#222854');
    } else if (theme === 'shelter') {
      grad.addColorStop(0, '#090C14');
      grad.addColorStop(0.6, '#151B28');
      grad.addColorStop(1, '#241822');
    } else if (theme === 'reflection') {
      grad.addColorStop(0, '#070F20');
      grad.addColorStop(0.55, '#10223A');
      grad.addColorStop(1, '#1E1B42');
    } else if (theme === 'circuit') {
      grad.addColorStop(0, '#050B16');
      grad.addColorStop(0.55, '#0B1D31');
      grad.addColorStop(1, '#161B3A');
    } else if (theme === 'quiet_stacks') {
      grad.addColorStop(0, '#050712');
      grad.addColorStop(0.55, '#101428');
      grad.addColorStop(1, '#1A1C36');
    } else if (theme === 'drowned_choir') {
      grad.addColorStop(0, '#040C1B');
      grad.addColorStop(0.55, '#0B1E38');
      grad.addColorStop(1, '#112E4D');
    } else if (theme === 'unwritten_atlas') {
      grad.addColorStop(0, '#08071A');
      grad.addColorStop(0.55, '#151238');
      grad.addColorStop(1, '#1F1B4D');
    } else if (theme === 'unsent_garden') {
      grad.addColorStop(0, '#070E1A');
      grad.addColorStop(0.55, '#0E1F2E');
      grad.addColorStop(1, '#182A3B');
    } else if (theme === 'boundary_engine') {
      grad.addColorStop(0, '#060916');
      grad.addColorStop(0.5, '#12183A');
      grad.addColorStop(1, '#231942');
    } else {
      grad.addColorStop(0, '#060916');
      grad.addColorStop(0.58, '#0D132B');
      grad.addColorStop(1, '#141D3D');
    }
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, logicalW, logicalH);

    if (this.backdropLoaded && this.backdropImg && !settings.highContrast) {
      ctx.save();
      ctx.globalAlpha = backdropAlpha * (1 - stab * 0.4);
      // Aspect-preserving object-cover placement spanning full viewport width + parallax pan buffer
      const targetW = logicalW + 240;
      const targetH = logicalH;
      const imgW = this.backdropImg.naturalWidth || 1600;
      const imgH = this.backdropImg.naturalHeight || 900;
      const coverScale = Math.max(targetW / imgW, targetH / imgH);
      const drawW = imgW * coverScale;
      const drawH = imgH * coverScale;
      const offsetX = -((camX * 0.06) % 240) - (drawW - targetW) * 0.5;
      const offsetY = (targetH - drawH) * 0.5;
      ctx.drawImage(this.backdropImg, offsetX, offsetY, drawW, drawH);
      ctx.restore();
    }
  }

  private drawParallaxArchitecture(
    ctx: CanvasRenderingContext2D,
    camX: number,
    tick: number,
    isSeamB: boolean,
    stab: number,
    logicalW = CANVAS_W,
    logicalH = CANVAS_H
  ): void {
    const wrapSpan = Math.max(2400, logicalW + 960);
    for (const m of this.monoliths) {
      const parallax = m.layer === 0 ? 0.16 : 0.32;
      const sx = m.x - camX * parallax;
      const wrappedX = ((sx % wrapSpan) + wrapSpan) % wrapSpan - 300;
      if (wrappedX < -160 || wrappedX > logicalW + 160) continue;

      const baseY = logicalH - m.h + (m.layer === 0 ? 30 : 80);
      const floatOff = m.broken ? Math.sin(tick * 0.012 + m.x) * (4 * (1 - stab)) : 0;

      ctx.fillStyle = m.layer === 0 ? 'rgba(13, 19, 43, 0.72)' : 'rgba(19, 27, 56, 0.78)';
      ctx.fillRect(wrappedX, baseY + floatOff, m.w, m.h + 40);

      ctx.strokeStyle = stab > 0.2
        ? `rgba(248, 246, 240, ${0.15 + stab * 0.25})`
        : isSeamB
          ? 'rgba(139, 92, 246, 0.2)'
          : 'rgba(56, 189, 248, 0.14)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(wrappedX + m.w * 0.35, baseY + floatOff + 18);
      ctx.lineTo(wrappedX + m.w * 0.35, baseY + floatOff + m.h * 0.7);
      ctx.lineTo(wrappedX + m.w * 0.65, baseY + floatOff + m.h * 0.7 + 16);
      ctx.stroke();

      if (m.broken) {
        ctx.fillStyle = m.layer === 0 ? 'rgba(18, 26, 56, 0.6)' : 'rgba(26, 36, 74, 0.68)';
        ctx.fillRect(wrappedX + 4, baseY - 26 + floatOff * 1.4, m.w - 8, 16);
      }
    }
  }

  private drawCodeRain(
    ctx: CanvasRenderingContext2D,
    camX: number,
    tick: number,
    stab: number,
    reducedMotion: boolean,
    logicalW = CANVAS_W,
    logicalH = CANVAS_H
  ): void {
    ctx.save();
    ctx.font = '11px "JetBrains Mono", monospace';
    const spanX = logicalW + 80;
    const spanY = logicalH + 40;
    for (const drop of this.codeDrops) {
      const y = reducedMotion
        ? drop.y % spanY
        : (drop.y + tick * drop.speed * (1 - stab * 0.92)) % spanY - 20;
      const sx = (((drop.x - camX * drop.parallax) % spanX) + spanX) % spanX - 40;
      ctx.fillStyle = stab > 0.25
        ? `rgba(248, 246, 240, ${drop.alpha * 1.6})`
        : `rgba(103, 232, 249, ${drop.alpha})`;
      ctx.fillText(drop.glyph, sx, y);
    }
    ctx.restore();
  }

  private drawDreamFog(
    ctx: CanvasRenderingContext2D,
    camX: number,
    tick: number,
    isSeamB: boolean,
    stab: number,
    padX = 0
  ): void {
    const startX = Math.floor((camX - padX) / 400) * 400 - 400;
    for (let x = startX; x < camX + CANVAS_W + padX + 400; x += 320) {
      const drift = Math.sin(tick * 0.008 + x * 0.01) * 28;
      const fogGrad = ctx.createRadialGradient(x + drift, GROUND_Y + 30, 12, x + drift, GROUND_Y + 30, 210);
      if (stab > 0.2) fogGrad.addColorStop(0, `rgba(248, 246, 240, ${0.08 + stab * 0.08})`);
      else if (isSeamB) fogGrad.addColorStop(0, 'rgba(139, 92, 246, 0.09)');
      else fogGrad.addColorStop(0, 'rgba(56, 189, 248, 0.06)');
      fogGrad.addColorStop(1, 'rgba(8, 11, 24, 0)');
      ctx.fillStyle = fogGrad;
      ctx.fillRect(x + drift - 210, GROUND_Y - 180, 420, 320);
    }
  }

  private drawDiegeticCues(ctx: CanvasRenderingContext2D, state: SimState, camX: number): void {
    ctx.save();
    ctx.textAlign = 'center';
    for (const cue of state.cues) {
      if (cue.x < camX - 300 || cue.x > camX + CANVAS_W + 300) continue;
      if (cue.veilOnly && !state.veilActive) continue;

      const dist = Math.abs(state.player.x - cue.x);
      const visibility = cue.veilOnly ? 0.92 : Math.max(0.22, Math.min(0.88, 1.15 - dist / 620));

      ctx.font = '600 11px "JetBrains Mono", monospace';
      ctx.fillStyle = cue.veilOnly
        ? `rgba(103, 232, 249, ${visibility})`
        : `rgba(226, 234, 248, ${visibility})`;
      ctx.fillText(cue.text, cue.x, cue.y);

      if (cue.subtext) {
        ctx.font = '400 10px "Manrope", sans-serif';
        ctx.fillStyle = cue.veilOnly
          ? `rgba(167, 139, 250, ${visibility * 0.9})`
          : `rgba(148, 163, 184, ${visibility * 0.85})`;
        ctx.fillText(cue.subtext, cue.x, cue.y + 16);
      }
    }
    ctx.restore();
  }

  private drawCollectibles(ctx: CanvasRenderingContext2D, state: SimState, camX: number): void {
    for (const item of state.collectibles) {
      if (item.collected) continue;
      if (item.x < camX - 80 || item.x > camX + CANVAS_W + 80) continue;

      const bob = Math.sin(item.bobPhase) * 5;
      const y = item.y + bob;
      const color =
        item.category === 'weapon_upgrade'
          ? '#38BDF8'
          : item.category === 'boss_key'
            ? '#F8F6F0'
            : item.category === 'ultra_fragment'
              ? '#A78BFA'
              : item.category === 'health_cell'
                ? '#34D399'
                : '#67E8F9';

      ctx.save();
      ctx.translate(item.x, y);

      // Halo ring
      ctx.strokeStyle = `${color}55`;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(0, 0, 17 + Math.sin(item.bobPhase * 1.5) * 2, 0, Math.PI * 2);
      ctx.stroke();

      // Core geometric artifact
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(0, -10);
      ctx.lineTo(9, 0);
      ctx.lineTo(0, 10);
      ctx.lineTo(-9, 0);
      ctx.closePath();
      ctx.fill();

      ctx.font = '600 9px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = color;
      ctx.fillText(item.name.toUpperCase(), 0, -18);
      ctx.restore();
    }
  }

  private drawSlashesAndProjectiles(ctx: CanvasRenderingContext2D, state: SimState, alpha: number): void {
    // Melee slashes
    for (const sl of state.slashes) {
      const a = Math.max(0, sl.life / sl.maxLife);
      ctx.save();
      ctx.globalAlpha = sl.fromEcho ? a * 0.55 : a * 0.85;
      ctx.strokeStyle = sl.color;
      ctx.fillStyle = `${sl.color}28`;
      ctx.lineWidth = sl.heavy ? 3.5 : 2.2;
      if (sl.w > 120) {
        // Radial ring wave (Echo secondary / Grim Last Bastion)
        ctx.beginPath();
        ctx.arc(sl.x + sl.w * 0.5, sl.y + sl.h * 0.5, sl.w * 0.45 * (1.2 - a * 0.4), 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      } else {
        // Crescent slash arc
        const cx = sl.x + sl.w * 0.5;
        const cy = sl.y + sl.h * 0.5;
        ctx.beginPath();
        ctx.arc(
          cx - sl.facing * 14,
          cy,
          sl.w * 0.52,
          sl.facing === 1 ? -0.95 : Math.PI - 0.95,
          sl.facing === 1 ? 0.95 : Math.PI + 0.95
        );
        ctx.stroke();
      }
      ctx.restore();
    }

    // Projectiles
    for (const pr of state.projectiles) {
      const x = pr.prevX + (pr.x - pr.prevX) * alpha;
      const y = pr.prevY + (pr.y - pr.prevY) * alpha;
      ctx.save();
      ctx.fillStyle = pr.color;
      ctx.beginPath();
      ctx.arc(x, y, pr.radius, 0, Math.PI * 2);
      ctx.fill();

      // Tail streak
      ctx.strokeStyle = `${pr.color}88`;
      ctx.lineWidth = Math.max(2, pr.radius * 0.7);
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x - pr.vx * 0.03, y - pr.vy * 0.03);
      ctx.stroke();
      ctx.restore();
    }
  }

  private drawDamageNumbers(ctx: CanvasRenderingContext2D, state: SimState): void {
    ctx.save();
    ctx.font = '700 11px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    for (const dn of state.damageNumbers) {
      ctx.globalAlpha = Math.max(0, dn.life / dn.maxLife);
      ctx.fillStyle = dn.color;
      ctx.fillText(dn.value, dn.x, dn.y);
    }
    ctx.restore();
  }

  private drawCircuitConduits(ctx: CanvasRenderingContext2D, state: SimState, camX: number): void {
    ctx.save();
    for (const plate of state.plates) {
      if (plate.x < camX - 900 || plate.x > camX + CANVAS_W + 900) continue;
      if (plate.circuitPath.length < 2) continue;

      ctx.beginPath();
      ctx.moveTo(plate.circuitPath[0].x, plate.circuitPath[0].y);
      for (let i = 1; i < plate.circuitPath.length; i++) {
        ctx.lineTo(plate.circuitPath[i].x, plate.circuitPath[i].y);
      }
      ctx.strokeStyle = plate.pressed ? '#38BDF8' : 'rgba(56, 189, 248, 0.2)';
      ctx.lineWidth = plate.pressed ? 2.5 : 1.5;
      ctx.stroke();

      if (plate.pressed) {
        const segIdx = Math.floor((state.tick * 0.08) % (plate.circuitPath.length - 1));
        const frac = (state.tick * 0.08) % 1;
        const a = plate.circuitPath[segIdx];
        const b = plate.circuitPath[segIdx + 1];
        const dx = a.x + (b.x - a.x) * frac;
        const dy = a.y + (b.y - a.y) * frac;
        ctx.fillStyle = '#E0F2FE';
        ctx.fillRect(dx - 3, dy - 3, 6, 6);
      }
    }
    ctx.restore();
  }

  private drawPlatforms(
    ctx: CanvasRenderingContext2D,
    state: SimState,
    camX: number,
    settings: AccessibilitySettings,
    padX = 0
  ): void {
    for (const p of state.platforms) {
      if (p.x + p.w < camX - padX - 80 || p.x > camX + CANVAS_W + padX + 80) continue;

      const solid = isPlatformSolid(p, state);
      if (p.kind === 'veil' && !solid) {
        ctx.save();
        ctx.strokeStyle = 'rgba(103, 232, 249, 0.16)';
        ctx.setLineDash([5, 7]);
        ctx.lineWidth = 1;
        ctx.strokeRect(p.x + 1, p.y + 1, p.w - 2, p.h - 2);
        ctx.restore();
        continue;
      }
      if (!solid && (p.seamState === 'A' || p.seamState === 'B')) {
        ctx.save();
        ctx.strokeStyle = p.seamState === 'A' ? 'rgba(56, 189, 248, 0.3)' : 'rgba(139, 92, 246, 0.35)';
        ctx.setLineDash([6, 6]);
        ctx.lineWidth = 1.5;
        ctx.strokeRect(p.x + 1, p.y + 1, p.w - 2, p.h - 2);
        ctx.restore();
        continue;
      }
      if (p.kind === 'crumble' && p.crumbleBroken) {
        ctx.save();
        ctx.strokeStyle = 'rgba(100, 116, 139, 0.25)';
        ctx.setLineDash([4, 6]);
        ctx.strokeRect(p.x + 1, p.y + 1, p.w - 2, p.h - 2);
        ctx.restore();
        continue;
      }

      const jitterX = p.kind === 'crumble' && p.crumbleTimer > 0 && !settings.reducedMotion
        ? Math.sin(state.tick * 1.9) * 2.5
        : 0;

      ctx.save();
      ctx.translate(jitterX, 0);

      if (p.kind === 'veil') ctx.fillStyle = 'rgba(103, 232, 249, 0.24)';
      else if (p.kind === 'barrier') ctx.fillStyle = p.seamState === 'A' ? 'rgba(56, 189, 248, 0.22)' : 'rgba(139, 92, 246, 0.25)';
      else if (p.kind === 'moving') ctx.fillStyle = '#192647';
      else if (p.seamState === 'B') ctx.fillStyle = '#20193F';
      else if (p.seamState === 'A') ctx.fillStyle = '#13223D';
      else ctx.fillStyle = settings.highContrast ? '#161F3D' : '#121830';
      ctx.fillRect(p.x, p.y, p.w, p.h);

      let capColor = '#33416B';
      if (p.kind === 'veil') capColor = '#67E8F9';
      else if (p.kind === 'moving') capColor = '#A78BFA';
      else if (p.kind === 'crumble') capColor = p.crumbleTimer > 0 ? '#FB7185' : '#64748B';
      else if (p.seamState === 'A') capColor = '#38BDF8';
      else if (p.seamState === 'B') capColor = '#A78BFA';
      else if (state.shard.stabilizeProgress > 0.3) capColor = '#F8F6F0';

      ctx.fillStyle = capColor;
      ctx.fillRect(p.x, p.y, p.w, 3);
      ctx.strokeStyle = p.kind === 'barrier' ? capColor : 'rgba(148, 163, 184, 0.16)';
      ctx.lineWidth = p.kind === 'barrier' ? 2 : 1;
      ctx.strokeRect(p.x + 0.5, p.y + 0.5, p.w - 1, p.h - 1);

      if (p.kind === 'solid' && p.w >= 140 && p.h >= 24) {
        ctx.strokeStyle = p.seamState === 'B' ? 'rgba(167, 139, 250, 0.22)' : 'rgba(56, 189, 248, 0.14)';
        ctx.lineWidth = 1;
        for (let cx = p.x + 28; cx < p.x + p.w - 40; cx += 110) {
          ctx.beginPath();
          ctx.moveTo(cx, p.y + 12);
          ctx.lineTo(cx + 46, p.y + 12);
          ctx.lineTo(cx + 58, p.y + 22);
          ctx.stroke();
        }
      }
      ctx.restore();
    }
  }

  private drawSeamGlyphs(ctx: CanvasRenderingContext2D, state: SimState, camX: number): void {
    for (const s of state.seams) {
      if (s.x + s.w < camX - 60 || s.x > camX + CANVAS_W + 60) continue;
      const cx = s.x + s.w * 0.5;
      const cy = s.y + s.h * 0.5;
      const pulse = 0.65 + Math.sin(s.pulse) * 0.35;

      ctx.save();
      ctx.fillStyle = '#1E163B';
      ctx.fillRect(s.x, s.y + 4, s.w, 8);
      ctx.fillStyle = state.seamState === 'A' ? '#38BDF8' : '#A78BFA';
      ctx.fillRect(s.x + 6, s.y + 2, s.w - 12, 3);

      ctx.strokeStyle = `rgba(167, 139, 250, ${pulse})`;
      ctx.lineWidth = 1.8;
      const dy = cy - 22 + Math.sin(s.pulse) * 3;
      ctx.beginPath();
      ctx.moveTo(cx, dy - 12);
      ctx.lineTo(cx + 10, dy);
      ctx.lineTo(cx, dy + 12);
      ctx.lineTo(cx - 10, dy);
      ctx.closePath();
      ctx.stroke();
      ctx.fillStyle = state.seamState === 'A' ? '#38BDF8' : '#C4B5FD';
      ctx.fillRect(cx - 2.5, dy - 2.5, 5, 5);
      ctx.restore();
    }
  }

  private drawPressurePlates(ctx: CanvasRenderingContext2D, state: SimState, camX: number): void {
    for (const pl of state.plates) {
      if (pl.x + pl.w < camX - 60 || pl.x > camX + CANVAS_W + 60) continue;
      const drop = pl.pressed ? 4 : 0;
      ctx.save();
      ctx.fillStyle = '#18223E';
      ctx.fillRect(pl.x - 4, pl.y + 6, pl.w + 8, 6);
      ctx.fillStyle = pl.pressed ? '#38BDF8' : '#334155';
      ctx.fillRect(pl.x, pl.y + drop, pl.w, pl.h - drop);
      ctx.fillStyle = pl.pressed ? '#E0F2FE' : '#64748B';
      ctx.fillRect(pl.x + 8, pl.y + drop, pl.w - 16, 2);

      if (pl.label) {
        ctx.font = '600 9px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.fillStyle = pl.pressed ? '#67E8F9' : 'rgba(148, 163, 184, 0.7)';
        ctx.fillText(pl.label, pl.x + pl.w * 0.5, pl.y + 24);
      }
      ctx.restore();
    }
  }

  private drawBossPylons(ctx: CanvasRenderingContext2D, state: SimState, camX: number): void {
    for (const py of state.pylons) {
      if (py.x + py.w < camX - 100 || py.x > camX + CANVAS_W + 100) continue;
      const cx = py.x + py.w * 0.5;
      ctx.save();
      ctx.fillStyle = '#16203D';
      ctx.fillRect(cx - 10, py.y - 54, 20, 54);
      ctx.strokeStyle = py.active ? '#38BDF8' : 'rgba(100, 116, 139, 0.4)';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(cx - 10, py.y - 54, 20, 54);
      ctx.fillStyle = py.active ? '#67E8F9' : '#334155';
      ctx.fillRect(cx - 4, py.y - 44, 8, 22);
      ctx.fillStyle = py.active ? '#38BDF8' : '#263354';
      ctx.fillRect(py.x, py.y + (py.active ? 4 : 0), py.w, py.h - (py.active ? 4 : 0));

      ctx.font = '600 10px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = py.active ? '#BAE6FD' : '#94A3B8';
      ctx.fillText(py.label, cx, py.y + 28);

      if (py.active && state.boss.state !== 'dormant' && state.boss.state !== 'defeated') {
        ctx.strokeStyle = state.boss.overloadProgress > 0 ? '#67E8F9' : 'rgba(56, 189, 248, 0.42)';
        ctx.lineWidth = state.boss.overloadProgress > 0 ? 3.5 : 1.5;
        ctx.beginPath();
        ctx.moveTo(cx, py.y - 46);
        ctx.lineTo(state.boss.x, state.boss.y);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  private drawDoors(ctx: CanvasRenderingContext2D, state: SimState, alpha: number, camX: number): void {
    for (const d of state.doors) {
      if (d.x + d.w < camX - 60 || d.x > camX + CANVAS_W + 60) continue;
      const openAmt = d.prevOpenAmount + (d.openAmount - d.prevOpenAmount) * alpha;
      const drawH = d.h * (1 - openAmt);

      ctx.save();
      ctx.fillStyle = '#1E294A';
      ctx.fillRect(d.x - 4, d.y - 8, d.w + 8, 10);
      if (drawH > 2) {
        ctx.fillStyle = d.lockedByBoss ? '#2A1224' : '#182342';
        ctx.fillRect(d.x, d.y, d.w, drawH);
        const accent = d.lockedByBoss ? '#E11D48' : d.hackOverrideTicks > 0 ? '#22D3EE' : d.lockedByTerminal ? '#F8F6F0' : '#38BDF8';
        ctx.strokeStyle = accent;
        ctx.lineWidth = 1.5;
        ctx.strokeRect(d.x + 1, d.y + 1, d.w - 2, drawH - 2);
        ctx.fillStyle = accent;
        ctx.fillRect(d.x + d.w * 0.5 - 2, d.y + 12, 4, Math.max(0, drawH - 24));
      }
      ctx.restore();
    }
  }

  private drawCheckpoints(ctx: CanvasRenderingContext2D, state: SimState, camX: number): void {
    for (const cp of state.checkpoints) {
      if (cp.x < camX - 60 || cp.x > camX + CANVAS_W + 60) continue;
      const active = cp.id === state.activeCheckpointId;
      ctx.save();
      ctx.fillStyle = '#1B2547';
      ctx.fillRect(cp.x - 2, cp.y - 34, 4, 34);
      ctx.fillStyle = active ? '#38BDF8' : cp.reached ? '#64748B' : '#334155';
      ctx.beginPath();
      ctx.moveTo(cp.x, cp.y - 44);
      ctx.lineTo(cp.x + 6, cp.y - 36);
      ctx.lineTo(cp.x, cp.y - 28);
      ctx.lineTo(cp.x - 6, cp.y - 36);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }

  private drawTerminal(ctx: CanvasRenderingContext2D, state: SimState, camX: number): void {
    const t = state.terminal;
    if (t.x < camX - 120 || t.x > camX + CANVAS_W + 120) return;
    ctx.save();
    ctx.fillStyle = '#17203B';
    ctx.fillRect(t.x, t.y + 26, t.w, t.h - 26);
    ctx.strokeStyle = t.activated ? '#F8F6F0' : '#38BDF8';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(t.x, t.y + 26, t.w, t.h - 26);
    ctx.fillStyle = t.activated ? 'rgba(248, 246, 240, 0.16)' : 'rgba(56, 189, 248, 0.18)';
    ctx.fillRect(t.x + 6, t.y, t.w - 12, 28);
    ctx.strokeRect(t.x + 6, t.y, t.w - 12, 28);
    ctx.fillStyle = t.activated ? '#F8F6F0' : '#67E8F9';
    for (let i = 0; i < 3; i++) {
      ctx.fillRect(t.x + 12, t.y + 6 + i * 7, 18 + ((i * 7) % 16), 2);
    }
    if (t.playerInRange && !t.activated) {
      const bob = Math.sin(state.tick * 0.1) * 3;
      ctx.font = '600 11px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#F8F6F0';
      ctx.fillText('[F] READ LOG', t.x + t.w * 0.5, t.y - 14 + bob);
    }
    ctx.restore();
  }

  private drawNeuralShard(ctx: CanvasRenderingContext2D, state: SimState, camX: number): void {
    const sh = state.shard;
    if (sh.x < camX - 160 || sh.x > camX + CANVAS_W + 160) return;
    if (sh.collected && sh.stabilizeProgress > 0.85) return;

    const bob = Math.sin(state.tick * 0.05) * 8;
    const cy = sh.y + bob;
    const scale = sh.collected ? 1 + sh.stabilizeProgress * 2.2 : 1;

    ctx.save();
    ctx.translate(sh.x, cy);
    ctx.scale(scale, scale);

    const glow = ctx.createRadialGradient(0, 0, 4, 0, 0, 56);
    glow.addColorStop(0, 'rgba(248, 246, 240, 0.65)');
    glow.addColorStop(0.5, 'rgba(56, 189, 248, 0.18)');
    glow.addColorStop(1, 'rgba(56, 189, 248, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, 0, 56, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = 'rgba(56, 189, 248, 0.65)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.ellipse(0, 0, 32, 12, state.tick * 0.025, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(167, 139, 250, 0.55)';
    ctx.beginPath();
    ctx.ellipse(0, 0, 28, 10, -state.tick * 0.02 + 1.1, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = '#F8F6F0';
    ctx.beginPath();
    ctx.moveTo(0, -22);
    ctx.lineTo(14, 0);
    ctx.lineTo(0, 22);
    ctx.lineTo(-14, 0);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#38BDF8';
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.restore();
  }

  private drawSentries(
    ctx: CanvasRenderingContext2D,
    state: SimState,
    alpha: number,
    camX: number,
    settings: AccessibilitySettings
  ): void {
    for (const s of state.sentries) {
      if (s.state === 'defeated') continue;
      const sx = s.prevX + (s.x - s.prevX) * alpha;
      const sy = s.prevY + (s.y - s.prevY) * alpha;
      if (sx < camX - 260 || sx > camX + CANVAS_W + 260) continue;

      ctx.save();

      if (s.state === 'investigating_echo') {
        ctx.strokeStyle = '#38BDF8';
        ctx.lineWidth = 2;
        ctx.setLineDash([5, 4]);
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(s.targetX, s.targetY + 24);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.font = '600 9px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#67E8F9';
        ctx.fillText('DUPLICATE', sx, sy - 30);
      } else if (s.state !== 'hacked' && s.state !== 'staggered') {
        const coneLen = s.visionRange;
        const spread = 0.28;
        const coneGrad = ctx.createRadialGradient(sx, sy, 8, sx, sy, coneLen);
        if (s.state === 'alert') {
          coneGrad.addColorStop(0, 'rgba(225, 29, 72, 0.36)');
          coneGrad.addColorStop(1, 'rgba(225, 29, 72, 0.02)');
        } else {
          coneGrad.addColorStop(0, state.veilActive || settings.highContrast ? 'rgba(251, 113, 133, 0.24)' : 'rgba(148, 163, 184, 0.16)');
          coneGrad.addColorStop(1, 'rgba(148, 163, 184, 0.01)');
        }
        ctx.fillStyle = coneGrad;
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.arc(sx, sy, coneLen, s.visionAngle - spread, s.visionAngle + spread);
        ctx.closePath();
        ctx.fill();
      }

      ctx.translate(sx, sy);

      // Enemy HP Bar directly above drone
      const hpRatio = s.hp / Math.max(1, s.maxHp);
      ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
      ctx.fillRect(-18, -26, 36, 4);
      ctx.fillStyle = s.exposedTicks > 0 ? '#67E8F9' : '#FB7185';
      ctx.fillRect(-18, -26, 36 * hpRatio, 4);

      // Attack windup telegraph ring
      if (s.windupTicks > 0) {
        ctx.strokeStyle = '#FDA4AF';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, 22 - (s.windupTicks / 28) * 10, 0, Math.PI * 2);
        ctx.stroke();
      }

      ctx.fillStyle = s.hitFlash > 0 ? '#F8F6F0' : '#18213D';
      ctx.strokeStyle =
        s.state === 'alert' ? '#E11D48' : s.state === 'investigating_echo' ? '#38BDF8' : s.state === 'hacked' ? '#22D3EE' : '#64748B';
      ctx.lineWidth = 1.8;

      if (s.kind === 'turret') {
        ctx.fillRect(-14, -14, 28, 28);
        ctx.strokeRect(-14, -14, 28, 28);
      } else {
        ctx.beginPath();
        ctx.moveTo(0, -16);
        ctx.lineTo(16, 10);
        ctx.lineTo(-16, 10);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }

      ctx.fillStyle = s.state === 'alert' ? '#FB7185' : s.state === 'investigating_echo' ? '#67E8F9' : '#E2E8F0';
      ctx.beginPath();
      ctx.arc(s.facing * 3, 1, 4.5, 0, Math.PI * 2);
      ctx.fill();

      if (s.state === 'hacked') {
        ctx.font = '600 9px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#22D3EE';
        ctx.fillText('STALLED', 0, -32);
      } else if (s.exposedTicks > 0) {
        ctx.font = '600 9px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#67E8F9';
        ctx.fillText('EXPOSED', 0, -32);
      }

      ctx.restore();
    }
  }

  private drawBossAndShade(
    ctx: CanvasRenderingContext2D,
    state: SimState,
    alpha: number,
    camX: number,
    settings: AccessibilitySettings
  ): void {
    const b = state.boss;
    if (b.state === 'dormant' || b.state === 'defeated') return;
    const bx = b.prevX + (b.x - b.prevX) * alpha;
    const by = b.prevY + (b.y - b.prevY) * alpha;
    if (bx < camX - 500 || bx > camX + CANVAS_W + 500) return;

    // Mirror Phantom illusion decoys (Chapter 4)
    if (b.archetype === 'mirror_phantom' && b.clones.length > 0) {
      for (const c of b.clones) {
        if (c.isReal) continue;
        ctx.save();
        ctx.globalAlpha = c.alpha;
        ctx.translate(c.x, c.y);
        ctx.strokeStyle = '#A78BFA';
        ctx.fillStyle = 'rgba(30, 20, 58, 0.8)';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(0, -26);
        ctx.lineTo(24, 0);
        ctx.lineTo(0, 26);
        ctx.lineTo(-24, 0);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        if (state.veilActive || state.trueSightActive) {
          ctx.font = '600 9px "JetBrains Mono", monospace';
          ctx.textAlign = 'center';
          ctx.fillStyle = '#94A3B8';
          ctx.fillText('DECOY', 0, -34);
        }
        ctx.restore();
      }
    }

    if (b.state === 'recording' || b.state === 'telegraph' || b.state === 'shade_active') {
      if (b.recordedFrames.length > 1 && settings.showTrajectoryGuides) {
        this.drawTrajectoryRibbon(
          ctx,
          b.recordedFrames.map((f) => ({ x: f.x + 14, y: f.y + 23 })),
          '#E11D48',
          b.state === 'telegraph' ? 0.65 : 0.35,
          true
        );
      }
      if (b.state === 'recording') {
        ctx.save();
        ctx.strokeStyle = 'rgba(225, 29, 72, 0.55)';
        ctx.lineWidth = 1.5;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.moveTo(bx, by);
        ctx.lineTo(state.player.x + 14, state.player.y + 23);
        ctx.stroke();
        ctx.restore();
      }
      if (b.state === 'telegraph' && b.recordedFrames.length > 0) {
        const origin = b.recordedFrames[0];
        const pulse = 18 + Math.sin(state.tick * 0.4) * 6;
        ctx.save();
        ctx.strokeStyle = '#FB7185';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.arc(origin.x + 14, origin.y + 23, pulse, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
    }

    if (b.shade.active) {
      const shx = b.shade.prevX + (b.shade.x - b.shade.prevX) * alpha;
      const shy = b.shade.prevY + (b.shade.y - b.shade.prevY) * alpha;
      ctx.save();
      ctx.globalAlpha = 0.45;
      ctx.fillStyle = '#FB7185';
      ctx.fillRect(shx - 3, shy + 2, 28, 42);
      ctx.globalAlpha = 0.88;
      ctx.fillStyle = '#9F1239';
      ctx.fillRect(shx + 2, shy, 24, 44);
      ctx.strokeStyle = '#FDA4AF';
      ctx.lineWidth = 1.6;
      ctx.strokeRect(shx + 2, shy, 24, 44);
      ctx.fillStyle = '#FFF1F2';
      ctx.fillRect(shx + (b.shade.facing === 1 ? 14 : 6), shy + 10, 8, 3);
      ctx.restore();
    }

    // Main Boss Body tailored by archetype
    ctx.save();
    ctx.translate(bx, by);

    const accentColor =
      b.archetype === 'aether_seraph'
        ? '#A78BFA'
        : b.archetype === 'iron_archivist'
          ? '#94A3B8'
          : b.archetype === 'mirror_phantom'
            ? '#67E8F9'
            : b.archetype === 'prime_engine'
              ? '#F8F6F0'
              : '#E11D48';

    // Shield Barrier Ring
    if (b.shielded) {
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.55)';
      ctx.lineWidth = 2.4;
      ctx.setLineDash([8, 6]);
      ctx.beginPath();
      ctx.arc(0, 0, 52, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // Outer fractured ring
    ctx.save();
    ctx.rotate(b.coreRotation);
    ctx.strokeStyle = b.hitFlash > 0 ? '#F8F6F0' : accentColor;
    ctx.lineWidth = 2.4;
    for (let i = 0; i < 4; i++) {
      ctx.beginPath();
      ctx.arc(0, 0, 44, i * (Math.PI / 2) + 0.18, (i + 1) * (Math.PI / 2) - 0.18);
      ctx.stroke();
    }
    ctx.restore();

    // Inner chassis
    ctx.save();
    ctx.rotate(-b.coreRotation * 1.4);
    ctx.fillStyle = b.hitFlash > 0 ? '#F8F6F0' : '#1E1128';
    ctx.strokeStyle = b.exposedTicks > 0 || state.trueSightActive ? '#67E8F9' : accentColor;
    ctx.lineWidth = 2;
    if (b.archetype === 'iron_archivist') {
      ctx.fillRect(-30, -30, 60, 60);
      ctx.strokeRect(-30, -30, 60, 60);
    } else {
      ctx.beginPath();
      ctx.moveTo(0, -30);
      ctx.lineTo(30, 0);
      ctx.lineTo(0, 30);
      ctx.lineTo(-30, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();

    // Core eye
    ctx.fillStyle = b.state === 'staggered' ? '#67E8F9' : b.archetype === 'mirror_phantom' && (state.veilActive || state.trueSightActive) ? '#F8F6F0' : '#E11D48';
    ctx.beginPath();
    ctx.arc(0, 0, 10, 0, Math.PI * 2);
    ctx.fill();

    if (b.overloadProgress > 0) {
      ctx.strokeStyle = '#38BDF8';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(0, 0, 58, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * b.overloadProgress);
      ctx.stroke();
    }

    ctx.font = '600 10px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = b.state === 'staggered' ? '#67E8F9' : '#FDA4AF';
    ctx.fillText(b.telegraphLabel, 0, -64);

    ctx.restore();
  }

  private drawEchoTraces(
    ctx: CanvasRenderingContext2D,
    state: SimState,
    alpha: number,
    settings: AccessibilitySettings
  ): void {
    for (const tr of state.echoTraces) {
      const tx = tr.prevX + (tr.x - tr.prevX) * alpha;
      const ty = tr.prevY + (tr.y - tr.prevY) * alpha;
      const remain = Math.max(0, 1 - tr.tickIndex / Math.max(1, tr.frames.length));
      const fade = tr.dissolving ? 1 - tr.dissolveProgress : 1;

      if (settings.showTrajectoryGuides && tr.frames.length > 2 && !tr.dissolving) {
        this.drawTrajectoryRibbon(
          ctx,
          tr.frames.filter((_, idx) => idx % 4 === 0).map((f) => ({ x: f.x + f.width * 0.5, y: f.y + f.height * 0.5 })),
          '#38BDF8',
          0.26,
          true
        );
      }

      this.drawGhostTransform(ctx, tx, ty, tr.width, tr.height, tr.facing, tr.heroId, tr.anim, tr.abilityActive, state.tick + tr.id * 17, fade, remain);
    }
  }

  private drawGhostTransform(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    w: number,
    h: number,
    facing: 1 | -1,
    heroId: HeroId,
    anim: AnimState,
    abilityActive: boolean,
    tick: number,
    fade: number,
    remainingRatio: number
  ): void {
    ctx.save();
    ctx.globalAlpha = 0.28 * fade;
    this.drawHeroSilhouette(ctx, x - 2.5, y, w, h, facing, heroId, anim, abilityActive, tick, 1, 1, true, '#38BDF8');
    ctx.globalAlpha = 0.24 * fade;
    this.drawHeroSilhouette(ctx, x + 2.5, y, w, h, facing, heroId, anim, abilityActive, tick, 1, 1, true, '#8B5CF6');
    ctx.globalAlpha = 0.62 * fade;
    this.drawHeroSilhouette(ctx, x, y, w, h, facing, heroId, anim, abilityActive, tick, 1, 1, true, '#67E8F9');
    ctx.globalAlpha = 0.5 * fade;
    ctx.fillStyle = '#E0F2FE';
    const sliceY = y + ((tick * 1.6) % h);
    ctx.fillRect(x - 4, sliceY, w + 8, 1.5);

    if (fade > 0.2) {
      const cx = x + w * 0.5;
      const cy = y - 14;
      ctx.globalAlpha = 0.78 * fade;
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.25)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(cx, cy, 7, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = '#67E8F9';
      ctx.beginPath();
      ctx.arc(cx, cy, 7, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * remainingRatio);
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawHeroSilhouette(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    w: number,
    h: number,
    facing: 1 | -1,
    heroId: HeroId,
    anim: AnimState,
    abilityActive: boolean,
    tick: number,
    squashX: number,
    squashY: number,
    isGhost: boolean,
    ghostTint?: string
  ): void {
    const spec = HEROES[heroId];
    const primary = isGhost ? ghostTint ?? '#67E8F9' : spec.primaryColor;
    const bodyFill = isGhost ? ghostTint ?? '#38BDF8' : '#0E152C';
    const trim = isGhost ? '#E0F2FE' : spec.trimColor;

    ctx.save();
    ctx.translate(x + w * 0.5, y + h);
    ctx.scale(facing * squashX, squashY);

    const runBob = anim === 'run' ? Math.sin(tick * 0.36) * 2.2 : 0;
    const lean = anim === 'dash' || anim === 'attack' ? 0.22 : anim === 'run' ? 0.08 : 0;
    ctx.rotate(lean);

    const stride = anim === 'run' ? Math.sin(tick * 0.38) * 6 : anim === 'jump' ? 4 : 0;
    ctx.fillStyle = bodyFill;
    ctx.fillRect(-7 + stride * 0.5, -14, 5, 14);
    ctx.fillRect(2 - stride * 0.5, -14, 5, 14);

    if (heroId === 'blitz') {
      ctx.fillStyle = bodyFill;
      ctx.beginPath();
      ctx.moveTo(-9, -34 + runBob);
      ctx.lineTo(10, -34 + runBob);
      ctx.lineTo(7, -13 + runBob);
      ctx.lineTo(-8, -13 + runBob);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = primary;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-6, -32 + runBob);
      ctx.quadraticCurveTo(-18, -30 + Math.sin(tick * 0.28) * 4, -24 - (anim === 'dash' ? 14 : 0), -25 + Math.cos(tick * 0.24) * 4);
      ctx.stroke();

      // Resonance Blade glow in hand
      ctx.strokeStyle = '#67E8F9';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(8, -24 + runBob);
      ctx.lineTo(anim === 'attack' ? 24 : 16, anim === 'attack' ? -28 : -18 + runBob);
      ctx.stroke();

      ctx.fillStyle = bodyFill;
      ctx.fillRect(-7, -45 + runBob, 15, 12);
      ctx.fillStyle = primary;
      ctx.fillRect(1, -41 + runBob, 8, 3);
    } else if (heroId === 'nova') {
      ctx.fillStyle = bodyFill;
      ctx.beginPath();
      ctx.moveTo(0, -37 + runBob);
      ctx.lineTo(11, -13 + runBob);
      ctx.lineTo(-11, -13 + runBob);
      ctx.closePath();
      ctx.fill();

      const wingSpan = abilityActive ? 22 : 11;
      ctx.strokeStyle = primary;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-4, -31 + runBob);
      ctx.lineTo(-wingSpan, -39 - (abilityActive ? Math.sin(tick * 0.4) * 5 : 0));
      ctx.lineTo(-wingSpan * 0.7, -23);
      ctx.stroke();

      ctx.fillStyle = bodyFill;
      ctx.beginPath();
      ctx.arc(0, -40 + runBob, 6.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = spec.secondaryColor;
      ctx.fillRect(1, -42 + runBob, 6, 2.5);
    } else if (heroId === 'grim') {
      ctx.fillStyle = bodyFill;
      ctx.fillRect(-13, -36 + runBob, 26, 24);
      ctx.strokeStyle = primary;
      ctx.lineWidth = 2;
      ctx.strokeRect(-13, -36 + runBob, 26, 24);
      ctx.fillStyle = '#334155';
      ctx.fillRect(-15, -38 + runBob, 9, 10);
      ctx.fillRect(6, -38 + runBob, 9, 10);
      ctx.fillStyle = bodyFill;
      ctx.fillRect(-8, -46 + runBob, 16, 11);
      ctx.fillStyle = spec.secondaryColor;
      ctx.fillRect(-2, -42 + runBob, 9, 3);

      if (abilityActive) {
        ctx.strokeStyle = '#E11D48';
        ctx.fillStyle = 'rgba(225, 29, 72, 0.22)';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(15, -46);
        ctx.lineTo(24, -24);
        ctx.lineTo(15, -2);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
    } else if (heroId === 'echo') {
      ctx.fillStyle = isGhost ? primary : 'rgba(20, 34, 62, 0.85)';
      ctx.beginPath();
      ctx.moveTo(-8, -36 + runBob);
      ctx.lineTo(8, -36 + runBob);
      ctx.lineTo(12, -10 + runBob);
      ctx.lineTo(0, -15 + runBob);
      ctx.lineTo(-12, -10 + runBob);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = primary;
      ctx.lineWidth = 1.4;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(0, -40 + runBob, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = trim;
      ctx.fillRect(1, -41 + runBob, 6, 2);
    } else {
      ctx.fillStyle = bodyFill;
      ctx.beginPath();
      ctx.moveTo(0, -37 + runBob);
      ctx.lineTo(11, -26 + runBob);
      ctx.lineTo(8, -13 + runBob);
      ctx.lineTo(-8, -13 + runBob);
      ctx.lineTo(-11, -26 + runBob);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = primary;
      ctx.lineWidth = 1.6;
      ctx.stroke();

      ctx.fillStyle = bodyFill;
      ctx.beginPath();
      ctx.moveTo(0, -48 + runBob);
      ctx.lineTo(8, -41 + runBob);
      ctx.lineTo(0, -34 + runBob);
      ctx.lineTo(-8, -41 + runBob);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = primary;
      ctx.fillRect(0, -42 + runBob, 7, 2.5);
    }

    if (!isGhost) {
      ctx.strokeStyle = primary;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(8, -33 + runBob);
      ctx.lineTo(8, -15 + runBob);
      ctx.stroke();
    }

    ctx.restore();
  }

  private drawTrajectoryRibbon(
    ctx: CanvasRenderingContext2D,
    points: Array<{ x: number; y: number }>,
    color: string,
    alpha: number,
    dashed: boolean
  ): void {
    if (points.length < 2) return;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.6;
    if (dashed) ctx.setLineDash([4, 6]);
    ctx.beginPath();
    ctx.moveTo(points[0].x, points[0].y);
    for (let i = 1; i < points.length; i++) ctx.lineTo(points[i].x, points[i].y);
    ctx.stroke();
    ctx.restore();
  }

  private drawAct2BackdropZones(
    ctx: CanvasRenderingContext2D,
    state: SimState,
    camX: number
  ): void {
    // 1. Silence Fields (Chapter VI)
    for (const sf of state.silenceFields) {
      if (sf.x + sf.w < camX - 120 || sf.x > camX + CANVAS_W + 120) continue;
      ctx.save();
      if (sf.active) {
        const grad = ctx.createLinearGradient(sf.x, sf.y, sf.x, sf.y + sf.h);
        grad.addColorStop(0, 'rgba(139, 92, 246, 0.06)');
        grad.addColorStop(0.5, 'rgba(139, 92, 246, 0.16)');
        grad.addColorStop(1, 'rgba(15, 23, 42, 0.28)');
        ctx.fillStyle = grad;
        ctx.fillRect(sf.x, sf.y, sf.w, sf.h);
        ctx.strokeStyle = 'rgba(167, 139, 250, 0.45)';
        ctx.setLineDash([6, 6]);
        ctx.lineWidth = 1.4;
        ctx.strokeRect(sf.x, sf.y, sf.w, sf.h);
        ctx.setLineDash([]);
        ctx.font = '600 9px "JetBrains Mono", monospace';
        ctx.fillStyle = 'rgba(196, 181, 253, 0.85)';
        ctx.textAlign = 'center';
        ctx.fillText(sf.label ?? 'SILENCE FIELD', sf.x + sf.w * 0.5, sf.y + 16);
      } else {
        ctx.strokeStyle = 'rgba(167, 139, 250, 0.16)';
        ctx.setLineDash([4, 8]);
        ctx.strokeRect(sf.x, sf.y, sf.w, sf.h);
      }
      ctx.restore();
    }

    // 2. Resonance Niches (Chapter VI — Echo sanctuary inside Silence Fields)
    for (const rn of state.resonanceNiches) {
      if (rn.x + rn.w < camX - 120 || rn.x > camX + CANVAS_W + 120) continue;
      ctx.save();
      ctx.fillStyle = 'rgba(56, 189, 248, 0.12)';
      ctx.fillRect(rn.x, rn.y, rn.w, rn.h);
      ctx.strokeStyle = 'rgba(103, 232, 249, 0.72)';
      ctx.lineWidth = 1.8;
      ctx.strokeRect(rn.x, rn.y, rn.w, rn.h);
      ctx.font = '600 9px "JetBrains Mono", monospace';
      ctx.fillStyle = '#67E8F9';
      ctx.textAlign = 'center';
      ctx.fillText(rn.label ?? 'RESONANCE NICHE', rn.x + rn.w * 0.5, rn.y - 6);
      ctx.restore();
    }

    // 3. Tidal Zones (Chapter VII — Drowned Choir)
    for (const tz of state.tidalZones) {
      if (tz.x + tz.w < camX - 120 || tz.x > camX + CANVAS_W + 120) continue;
      ctx.save();
      const waterH = GROUND_Y + 60 - tz.currentSurfaceY;
      const wGrad = ctx.createLinearGradient(0, tz.currentSurfaceY, 0, GROUND_Y + 40);
      wGrad.addColorStop(0, 'rgba(56, 189, 248, 0.24)');
      wGrad.addColorStop(1, 'rgba(14, 116, 144, 0.42)');
      ctx.fillStyle = wGrad;
      ctx.fillRect(tz.x, tz.currentSurfaceY, tz.w, Math.max(0, waterH));

      // Animated wave surface
      ctx.strokeStyle = 'rgba(103, 232, 249, 0.8)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let x = tz.x; x <= tz.x + tz.w; x += 24) {
        const wy = tz.currentSurfaceY + Math.sin(x * 0.03 + state.tick * 0.08) * 3;
        if (x === tz.x) ctx.moveTo(x, wy);
        else ctx.lineTo(x, wy);
      }
      ctx.stroke();

      // Subtle directional current arrows
      const dir = Math.sign(tz.currentForceX || 1);
      ctx.fillStyle = 'rgba(186, 230, 253, 0.45)';
      ctx.font = '600 10px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      const drift = ((state.tick * 1.4 * dir) % 120 + 120) % 120;
      for (let x = tz.x + 60; x < tz.x + tz.w - 40; x += 140) {
        ctx.fillText(dir > 0 ? '>>>' : '<<<', x + (drift - 60) * 0.35, tz.currentSurfaceY + 26);
      }
      ctx.restore();
    }
  }

  private drawAct2InteractiveNodes(
    ctx: CanvasRenderingContext2D,
    state: SimState,
    camX: number,
    settings: AccessibilitySettings
  ): void {
    // 1. Resonance Bells (Chapter VII)
    for (const bell of state.resonanceBells) {
      if (bell.x < camX - 180 || bell.x > camX + CANVAS_W + 180) continue;
      ctx.save();
      const ringing = bell.rungTicks > 0;
      if (ringing) {
        const waveAlpha = Math.max(0.15, (bell.rungTicks / bell.maxRingTicks) * 0.8);
        ctx.strokeStyle = `rgba(103, 232, 249, ${waveAlpha})`;
        ctx.lineWidth = settings.audioVisualIndicators ? 2.6 : 1.6;
        ctx.beginPath();
        ctx.arc(bell.x, bell.y, Math.max(bell.radius + 6, bell.waveRadius), 0, Math.PI * 2);
        ctx.stroke();
        if (settings.audioVisualIndicators) {
          ctx.strokeStyle = `rgba(167, 139, 250, ${waveAlpha * 0.7})`;
          ctx.beginPath();
          ctx.arc(bell.x, bell.y, Math.max(bell.radius + 14, bell.waveRadius * 0.65), 0, Math.PI * 2);
          ctx.stroke();
        }
      }
      // Bell silhouette
      ctx.fillStyle = ringing ? '#38BDF8' : '#1E294A';
      ctx.strokeStyle = ringing ? '#E0F2FE' : '#67E8F9';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(bell.x, bell.y, bell.radius, Math.PI, 0);
      ctx.lineTo(bell.x + bell.radius + 4, bell.y + 12);
      ctx.lineTo(bell.x - bell.radius - 4, bell.y + 12);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.font = '600 9px "JetBrains Mono", monospace';
      ctx.fillStyle = ringing ? '#E0F2FE' : '#94A3B8';
      ctx.textAlign = 'center';
      ctx.fillText(bell.label, bell.x, bell.y - bell.radius - 8);
      ctx.restore();
    }

    // 2. Plane Anchors (Chapter VIII)
    for (const anchor of state.planeAnchors) {
      if (anchor.x < camX - 120 || anchor.x > camX + CANVAS_W + 120) continue;
      ctx.save();
      const cx = anchor.x + anchor.w * 0.5;
      const cy = anchor.y + anchor.h * 0.5;
      const color = anchor.stabilizedByEcho
        ? '#67E8F9'
        : state.player.plane === 'far'
          ? '#A78BFA'
          : '#38BDF8';
      ctx.strokeStyle = color;
      ctx.fillStyle = `${color}22`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(cx, anchor.y);
      ctx.lineTo(anchor.x + anchor.w, cy);
      ctx.lineTo(cx, anchor.y + anchor.h);
      ctx.lineTo(anchor.x, cy);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.font = '600 9px "JetBrains Mono", monospace';
      ctx.fillStyle = color;
      ctx.textAlign = 'center';
      ctx.fillText(
        anchor.stabilizedByEcho ? 'BOTH PLANES LOCKED' : anchor.label,
        cx,
        anchor.y - 8
      );
      ctx.restore();
    }

    // 3. Memory Seeds (Chapter IX)
    for (const seed of state.memorySeeds) {
      if (seed.x < camX - 120 || seed.x > camX + CANVAS_W + 120) continue;
      ctx.save();
      const r = 10 + seed.bloomProgress * 12;
      const color =
        seed.chosenAction === 'release'
          ? '#A78BFA'
          : seed.bloomed
            ? '#67E8F9'
            : '#38BDF8';
      ctx.strokeStyle = color;
      ctx.fillStyle = `${color}30`;
      ctx.lineWidth = 1.8;
      for (let k = 0; k < 4; k++) {
        const ang = (k * Math.PI) / 2 + state.tick * 0.015;
        ctx.beginPath();
        ctx.ellipse(
          seed.x + Math.cos(ang) * (r * 0.45),
          seed.y + Math.sin(ang) * (r * 0.45),
          r * 0.55,
          r * 0.25,
          ang,
          0,
          Math.PI * 2
        );
        ctx.fill();
        ctx.stroke();
      }
      ctx.font = '600 9px "JetBrains Mono", monospace';
      ctx.fillStyle = '#E2E8F0';
      ctx.textAlign = 'center';
      const statusText = seed.chosenAction
        ? seed.chosenAction === 'preserve'
          ? 'PRESERVED'
          : 'RELEASED'
        : seed.bloomed
          ? 'BLOOMED'
          : seed.label;
      ctx.fillText(statusText, seed.x, seed.y - 24);
      ctx.restore();
    }

    // 4. Fivefold Synchronization Seals (Chapter X)
    for (const seal of state.fivefoldSeals) {
      if (seal.x < camX - 120 || seal.x > camX + CANVAS_W + 120) continue;
      ctx.save();
      const spec = HEROES[seal.heroId];
      const cx = seal.x + seal.w * 0.5;
      const cy = seal.y + seal.h * 0.5;
      ctx.strokeStyle = seal.activated ? spec.primaryColor : `${spec.primaryColor}88`;
      ctx.fillStyle = seal.activated ? `${spec.primaryColor}35` : 'rgba(15, 23, 42, 0.55)';
      ctx.lineWidth = seal.activated ? 2.4 : 1.5;
      ctx.beginPath();
      ctx.arc(cx, cy, 22, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.font = '700 9px "JetBrains Mono", monospace';
      ctx.fillStyle = seal.activated ? '#F8F6F0' : spec.primaryColor;
      ctx.textAlign = 'center';
      ctx.fillText(seal.activated ? 'SYNCED' : spec.name, cx, cy + 3);
      ctx.fillText(seal.label, cx, seal.y - 8);
      ctx.restore();
    }

    // 5. Growth platform subtle visual indicator when not yet bloomed & Plane platform badges
    for (const plat of state.platforms) {
      if (plat.x + plat.w < camX - 80 || plat.x > camX + CANVAS_W + 80) continue;
      if (plat.kind === 'growth' && !plat.grown) {
        ctx.save();
        ctx.strokeStyle = 'rgba(103, 232, 249, 0.32)';
        ctx.setLineDash([5, 5]);
        ctx.strokeRect(plat.x, plat.y, plat.w, plat.h);
        ctx.font = '600 9px "JetBrains Mono", monospace';
        ctx.fillStyle = 'rgba(103, 232, 249, 0.65)';
        ctx.textAlign = 'center';
        ctx.fillText('DORMANT VINE BRIDGE', plat.x + plat.w * 0.5, plat.y - 6);
        ctx.restore();
      } else if (plat.plane && plat.plane !== 'both') {
        const solid = isPlatformSolid(plat, state);
        if (!solid) {
          ctx.save();
          ctx.strokeStyle =
            plat.plane === 'far' ? 'rgba(167, 139, 250, 0.42)' : 'rgba(56, 189, 248, 0.42)';
          ctx.setLineDash([5, 5]);
          ctx.strokeRect(plat.x, plat.y, plat.w, plat.h);
          ctx.font = '600 9px "JetBrains Mono", monospace';
          ctx.fillStyle = plat.plane === 'far' ? '#A78BFA' : '#38BDF8';
          ctx.textAlign = 'center';
          ctx.fillText(`${plat.plane.toUpperCase()} PLANE`, plat.x + plat.w * 0.5, plat.y - 6);
          ctx.restore();
        }
      }
    }
  }

  private drawParticles(ctx: CanvasRenderingContext2D, state: SimState): void {
    ctx.save();
    for (const pt of state.particles) {
      const a = Math.max(0, pt.life / pt.maxLife);
      ctx.globalAlpha = a;
      if (pt.kind === 'ring' || pt.kind === 'wave') {
        const radius = pt.size + (1 - a) * (pt.kind === 'wave' ? 46 : 28);
        ctx.strokeStyle = pt.color;
        ctx.lineWidth = pt.kind === 'wave' ? 2 : 1.6;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, radius, 0, Math.PI * 2);
        ctx.stroke();
      } else if (pt.kind === 'petal') {
        ctx.fillStyle = pt.color;
        ctx.beginPath();
        ctx.ellipse(pt.x, pt.y, pt.size * 1.4, pt.size * 0.7, state.tick * 0.08 + pt.x, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = pt.color;
        ctx.fillRect(pt.x - pt.size * 0.5, pt.y - pt.size * 0.5, pt.size, pt.size);
      }
    }
    ctx.restore();
  }
}
