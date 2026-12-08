import { LEVELS_CONFIG, TOTAL_LEVELS, type LevelConfig } from '../../config/levelsConfig';
import { VEHICLES_CONFIG } from '../../config/vehiclesConfig';
import { useGameStore } from '../../store/useGameStore';
import { carAudio } from '../../utils/CarAudio';
import { toggleBrowserFullscreen } from '../../utils/fullscreen';
import { soundFX } from '../../utils/voiceGuide';
import {
  chamferRectPath,
  draw3DCoinIcon,
  drawMetallicButton,
  drawStarRating,
  drawThemeIllustration,
  drawTopActionIcon,
  drawVehicleSilhouette,
  drawWrappedText,
  getCarbonPattern,
  roundRectPath,
  uiFont
} from './canvasDrawKit';
import type { CanvasHitbox, UIAnimState } from './canvasUITypes';

export interface MenuScrollState {
  scrollY: number;
  velocityY: number;
  maxScrollY: number;
  headerHeight: number;
  contentHeight: number;
  scrollbarTrack: { x: number; y: number; w: number; h: number };
  scrollbarThumb: { x: number; y: number; w: number; h: number };
}

function getParkingLabel(type: LevelConfig['parkingSlot']['type']): { text: string; color: string } {
  if (type === 'diagonal') return { text: '斜方位停车', color: '#38bdf8' };
  if (type === 'parallel') return { text: '侧方停车', color: '#fbbf24' };
  return { text: '倒车入库', color: '#34d399' };
}

/**
 * Pure Canvas 2D renderer for the Flat 100-Level Select Screen (60 FPS viewport-culled + momentum scroll)
 */
export function renderCanvasMenu(
  ctx: CanvasRenderingContext2D,
  viewW: number,
  viewH: number,
  anim: UIAnimState,
  scroll: MenuScrollState,
  hitboxes: CanvasHitbox[]
) {
  const state = useGameStore.getState();
  const { coins, completedLevels, sfxEnabled, isLearningModeEnabled } = state;
  const completedSet = new Set(completedLevels);

  const nextLevelId = (() => {
    for (let i = 1; i <= TOTAL_LEVELS; i++) {
      if (!completedSet.has(i)) return i;
    }
    return 1;
  })();

  const isMobile = viewW < 640;
  const isTablet = viewW >= 640 && viewW < 1100;
  const cols = isMobile ? 2 : isTablet ? 4 : 5;
  const headerH = isMobile ? 112 : 80;
  scroll.headerHeight = headerH;

  // ==================== 1. Deep Racing Command Backdrop ====================
  const bgGrad = ctx.createRadialGradient(viewW * 0.5, headerH, 40, viewW * 0.5, viewH * 0.6, Math.max(viewW, viewH) * 0.9);
  bgGrad.addColorStop(0, '#0f1d36');
  bgGrad.addColorStop(0.5, '#070e1d');
  bgGrad.addColorStop(1, '#030712');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, viewW, viewH);

  // Subtle tactical micro-grid pattern
  ctx.save();
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.045)';
  ctx.lineWidth = 1;
  const gridStep = 44;
  const gridOffset = -(scroll.scrollY % gridStep);
  ctx.beginPath();
  for (let gx = 0; gx < viewW; gx += gridStep) {
    ctx.moveTo(gx, headerH);
    ctx.lineTo(gx, viewH);
  }
  for (let gy = headerH + gridOffset; gy < viewH; gy += gridStep) {
    ctx.moveTo(0, gy);
    ctx.lineTo(viewW, gy);
  }
  ctx.stroke();
  ctx.restore();

  // ==================== 2. 100-Card Flat Responsive Grid (Viewport-Culled) ====================
  const padX = isMobile ? 12 : Math.max(20, Math.min(44, (viewW - 1340) * 0.5 + 24));
  const scrollbarSpace = isMobile ? 10 : 18;
  const availW = viewW - padX * 2 - scrollbarSpace;
  const gapX = isMobile ? 10 : 14;
  const gapY = isMobile ? 11 : 14;
  const cardW = (availW - gapX * (cols - 1)) / cols;
  const cardH = isMobile ? 174 : 168;
  const topPad = headerH + 16;
  const rows = Math.ceil(LEVELS_CONFIG.length / cols);
  const contentH = topPad + rows * (cardH + gapY) + 34;
  scroll.contentHeight = contentH;
  scroll.maxScrollY = Math.max(0, contentH - viewH);

  // Clip scrollable card viewport strictly below header
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, headerH, viewW, viewH - headerH);
  ctx.clip();

  const carbonPat = getCarbonPattern(ctx);

  for (let i = 0; i < LEVELS_CONFIG.length; i++) {
    const level = LEVELS_CONFIG[i];
    const col = i % cols;
    const row = Math.floor(i / cols);
    const x = padX + col * (cardW + gapX);
    const y = topPad + row * (cardH + gapY) - scroll.scrollY;

    // Viewport culling for guaranteed 60 FPS across all 100 cards
    if (y + cardH < headerH - 20 || y > viewH + 20) continue;

    const cardId = `level-card-${level.id}`;
    const isCompleted = completedSet.has(level.id);
    const isNext = level.id === nextLevelId;
    const isHovered = anim.hoverId === cardId;
    const press = anim.pressAnim.get(cardId) ?? 0;

    // Register clickable hitbox (clipped to viewport below header)
    const hitY = Math.max(headerH, y);
    const hitBottom = Math.min(viewH, y + cardH);
    if (hitBottom > hitY + 8) {
      hitboxes.push({
        id: cardId,
        kind: 'card',
        shape: { type: 'rect', x, y: hitY, w: cardW, h: hitBottom - hitY },
        priority: 10,
        cursor: 'pointer',
        data: { levelId: level.id },
        onTap: () => {
          soundFX.unlock();
          carAudio.unlock();
          soundFX.playButtonClick();
          useGameStore.getState().startLevel(level.id);
        }
      });
    }

    const liftY = isHovered ? -3 : 0;
    const scale = 1 - press * 0.04;
    const cx = x + cardW * 0.5;
    const cy = y + cardH * 0.5 + liftY;

    ctx.save();
    ctx.translate(cx, cy + press * 2);
    ctx.scale(scale, scale);
    ctx.translate(-x - cardW * 0.5, -y - cardH * 0.5);

    // Card chamfered armor base
    chamferRectPath(ctx, x, y, cardW, cardH, 13);
    ctx.save();
    ctx.shadowColor = isHovered
      ? 'rgba(251, 191, 36, 0.42)'
      : isNext
        ? 'rgba(56, 189, 248, 0.32)'
        : 'rgba(0, 0, 0, 0.55)';
    ctx.shadowBlur = isHovered ? 20 : isNext ? 14 : 9;
    ctx.shadowOffsetY = isHovered ? 6 : 4;
    const cardGrad = ctx.createLinearGradient(x, y, x, y + cardH);
    if (isNext) {
      cardGrad.addColorStop(0, '#162847');
      cardGrad.addColorStop(1, '#0b1426');
    } else if (isCompleted) {
      cardGrad.addColorStop(0, '#0e2824');
      cardGrad.addColorStop(1, '#081519');
    } else {
      cardGrad.addColorStop(0, '#141e33');
      cardGrad.addColorStop(1, '#0a101d');
    }
    ctx.fillStyle = cardGrad;
    ctx.fill();
    ctx.restore();

    // Subtle carbon weave overlay clipped to card
    ctx.save();
    chamferRectPath(ctx, x, y, cardW, cardH, 13);
    ctx.clip();
    if (carbonPat) {
      ctx.globalAlpha = 0.34;
      ctx.fillStyle = carbonPat;
      ctx.fillRect(x, y, cardW, cardH);
      ctx.globalAlpha = 1;
    }

    // Top metallic gloss band
    const topSheen = ctx.createLinearGradient(x, y, x, y + 38);
    topSheen.addColorStop(0, 'rgba(255,255,255,0.09)');
    topSheen.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = topSheen;
    ctx.fillRect(x, y, cardW, 38);

    // Animated golden light-sweep on hover or next recommended card
    if (isHovered || isNext) {
      const sweepPhase = ((anim.time * 0.75 + i * 0.1) % 2.4) - 0.5;
      const sx = x + sweepPhase * cardW;
      const sweepGrad = ctx.createLinearGradient(sx - 35, y, sx + 35, y + cardH);
      sweepGrad.addColorStop(0, 'rgba(251,191,36,0)');
      sweepGrad.addColorStop(0.5, isHovered ? 'rgba(251,191,36,0.16)' : 'rgba(56,189,248,0.08)');
      sweepGrad.addColorStop(1, 'rgba(251,191,36,0)');
      ctx.fillStyle = sweepGrad;
      ctx.fillRect(x, y, cardW, cardH);
    }

    // Top-left angled level ribbon (第 X 关)
    const ribbonW = isMobile ? 64 : 74;
    const ribbonH = 24;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + ribbonW, y);
    ctx.lineTo(x + ribbonW - 10, y + ribbonH);
    ctx.lineTo(x, y + ribbonH);
    ctx.closePath();
    const ribGrad = ctx.createLinearGradient(x, y, x + ribbonW, y + ribbonH);
    if (isNext) {
      ribGrad.addColorStop(0, '#f59e0b');
      ribGrad.addColorStop(1, '#ea580c');
    } else if (isCompleted) {
      ribGrad.addColorStop(0, '#10b981');
      ribGrad.addColorStop(1, '#047857');
    } else {
      ribGrad.addColorStop(0, '#0284c7');
      ribGrad.addColorStop(1, '#1d4ed8');
    }
    ctx.fillStyle = ribGrad;
    ctx.fill();

    ctx.fillStyle = isNext ? '#0f172a' : '#f8fafc';
    ctx.font = uiFont(isMobile ? 11 : 12, 900);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(`第 ${level.id} 关`, x + 10, y + ribbonH * 0.5 + 0.5);

    // Randomized ABC Learning Task Badge right beside the level ribbon!
    const abcLabel = 'A–Z';
    const abcX = x + ribbonW - 2;
    const abcY = y + 4;
    const abcW = isMobile ? 42 : 46;
    const abcH = 18;
    roundRectPath(ctx, abcX, abcY, abcW, abcH, 6);
    ctx.fillStyle = isLearningModeEnabled ? 'rgba(139, 92, 246, 0.3)' : 'rgba(51, 65, 85, 0.45)';
    ctx.fill();
    ctx.strokeStyle = isLearningModeEnabled ? '#c4b5fd' : '#64748b';
    ctx.lineWidth = 1.1;
    ctx.stroke();
    ctx.fillStyle = isLearningModeEnabled ? '#f5d0fe' : '#94a3b8';
    ctx.font = uiFont(isMobile ? 10 : 10.5, 900, true);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(abcLabel, abcX + abcW * 0.5, abcY + abcH * 0.5 + 0.5);

    // Top-right coin reward pill (+40..+300)
    const coinX = x + cardW - 10;
    ctx.font = uiFont(12, 800, true);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#fde047';
    const coinStr = `+${level.rewardCoins}`;
    ctx.fillText(coinStr, coinX, y + 14);
    const coinTextW = ctx.measureText(coinStr).width;
    draw3DCoinIcon(ctx, coinX - coinTextW - 10, y + 14, 6.5, anim.time + i * 0.25);

    // Hand-drawn miniature scene vector illustration (right middle)
    const illusR = isMobile ? 20 : 23;
    const illusCx = x + cardW - illusR - 11;
    const illusCy = y + 60;
    drawThemeIllustration(ctx, level.theme, illusCx, illusCy, illusR);

    // Special target-floor badge right under elevator tower miniature icon (e.g. "8F电梯")
    if (level.elevatorTower) {
      const flTag = `${level.elevatorTower.targetFloor}F电梯`;
      const flW = isMobile ? 40 : 44;
      const flH = 15;
      const flX = illusCx - flW * 0.5;
      const flY = illusCy + illusR - 4;
      roundRectPath(ctx, flX, flY, flW, flH, 5);
      ctx.fillStyle = '#0f172a';
      ctx.fill();
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 1.1;
      ctx.stroke();
      ctx.fillStyle = '#fde047';
      ctx.font = uiFont(9.5, 900, true);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(flTag, illusCx, flY + flH * 0.5 + 0.5);
    }

    // Crisp landmark title (stripped prefix '第 X 关 · ')
    const shortTitle = level.title.replace(/^第\s*\d+\s*关\s*·\s*/, '');
    const titleMaxW = cardW - illusR * 2 - 28;
    ctx.fillStyle = '#f8fafc';
    ctx.font = uiFont(isMobile ? 13 : 14.5, 800);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    drawWrappedText(ctx, shortTitle, x + 11, y + 32, titleMaxW, 18, 1);

    // Vivid route/task subtitle (wrapped 2 lines)
    ctx.fillStyle = '#94a3b8';
    ctx.font = uiFont(isMobile ? 10.5 : 11, 500);
    drawWrappedText(ctx, level.subtitle, x + 11, y + 54, titleMaxW, 15, 2);

    // Subtle metallic divider line
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.16)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x + 10, y + cardH - 54);
    ctx.lineTo(x + cardW - 10, y + cardH - 54);
    ctx.stroke();

    // Vehicle silhouette + vehicle name
    const vCfg = VEHICLES_CONFIG[level.vehicleId];
    const isPolice = level.defaultPaintId === 'police' || level.defaultRoofDeco === 'police_light';
    const vColor = isPolice ? '#e2e8f0' : level.vehicleColor;
    drawVehicleSilhouette(ctx, level.vehicleId, x + 11, y + cardH - 46, 26, vColor, isPolice);
    ctx.fillStyle = '#e2e8f0';
    ctx.font = uiFont(isMobile ? 10.5 : 11, 700);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(isPolice ? 'LSPD 警车' : vCfg.name, x + 42, y + cardH - 40);

    // Parking mode pill on right
    const pInfo = getParkingLabel(level.parkingSlot.type);
    ctx.font = uiFont(10, 800);
    const pW = ctx.measureText(pInfo.text).width + 12;
    const pX = x + cardW - pW - 9;
    const pY = y + cardH - 49;
    roundRectPath(ctx, pX, pY, pW, 18, 5);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
    ctx.fill();
    ctx.strokeStyle = pInfo.color;
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = pInfo.color;
    ctx.textAlign = 'center';
    ctx.fillText(pInfo.text, pX + pW * 0.5, pY + 9.5);

    // Bottom row: 3 sculpted 3D stars + status text
    drawStarRating(ctx, x + 18, y + cardH - 16, 6.2, isCompleted ? 3 : 0);
    ctx.font = uiFont(10.5, 700);
    ctx.textAlign = 'right';
    ctx.fillStyle = isCompleted ? '#34d399' : isNext ? '#fbbf24' : '#64748b';
    ctx.fillText(isCompleted ? '★ 已通关' : isNext ? '▶ 推荐挑战' : '已解锁', x + cardW - 10, y + cardH - 16);

    ctx.restore(); // end clip

    // Armor metallic border stroke
    chamferRectPath(ctx, x, y, cardW, cardH, 13);
    ctx.strokeStyle = isHovered
      ? '#fbbf24'
      : isNext
        ? '#f59e0b'
        : isCompleted
          ? 'rgba(52, 211, 153, 0.55)'
          : 'rgba(100, 116, 139, 0.42)';
    ctx.lineWidth = isHovered || isNext ? 2.2 : 1.3;
    ctx.stroke();

    ctx.restore();
  }

  ctx.restore(); // end viewport clip

  // ==================== 3. Sleek Metallic Right Scrollbar ====================
  if (scroll.maxScrollY > 0) {
    const trackX = viewW - (isMobile ? 9 : 14);
    const trackY = headerH + 10;
    const trackW = isMobile ? 5 : 7;
    const trackH = viewH - headerH - 20;
    const thumbH = Math.max(44, (viewH / contentH) * trackH);
    const thumbFrac = scroll.scrollY / scroll.maxScrollY;
    const thumbY = trackY + thumbFrac * (trackH - thumbH);

    scroll.scrollbarTrack = { x: trackX - 10, y: trackY, w: trackW + 18, h: trackH };
    scroll.scrollbarThumb = { x: trackX, y: thumbY, w: trackW, h: thumbH };

    roundRectPath(ctx, trackX, trackY, trackW, trackH, trackW * 0.5);
    ctx.fillStyle = 'rgba(30, 41, 59, 0.65)';
    ctx.fill();

    const thumbGrad = ctx.createLinearGradient(trackX, thumbY, trackX, thumbY + thumbH);
    thumbGrad.addColorStop(0, '#38bdf8');
    thumbGrad.addColorStop(1, '#2563eb');
    roundRectPath(ctx, trackX, thumbY, trackW, thumbH, trackW * 0.5);
    ctx.fillStyle = thumbGrad;
    ctx.fill();

    hitboxes.push({
      id: 'menu-scrollbar',
      kind: 'scrollbar',
      shape: { type: 'rect', x: trackX - 10, y: trackY, w: trackW + 20, h: trackH },
      priority: 40,
      cursor: 'ns-resize'
    });
  }

  // ==================== 4. Floating Metallic Game Header Banner ====================
  ctx.save();
  // Header metallic plate
  const hGrad = ctx.createLinearGradient(0, 0, 0, headerH);
  hGrad.addColorStop(0, 'rgba(15, 23, 42, 0.97)');
  hGrad.addColorStop(1, 'rgba(7, 12, 24, 0.95)');
  ctx.fillStyle = hGrad;
  ctx.fillRect(0, 0, viewW, headerH);

  // Subtle carbon inside header
  if (carbonPat) {
    ctx.globalAlpha = 0.25;
    ctx.fillStyle = carbonPat;
    ctx.fillRect(0, 0, viewW, headerH);
    ctx.globalAlpha = 1;
  }

  // Animated racing neon light-line along bottom of header
  const lineGrad = ctx.createLinearGradient(0, 0, viewW, 0);
  const pulsePos = (anim.time * 0.22) % 1;
  lineGrad.addColorStop(0, 'rgba(56, 189, 248, 0.3)');
  lineGrad.addColorStop(Math.max(0.01, Math.min(0.99, pulsePos)), 'rgba(251, 191, 36, 0.95)');
  lineGrad.addColorStop(1, 'rgba(56, 189, 248, 0.3)');
  ctx.fillStyle = lineGrad;
  ctx.fillRect(0, headerH - 2, viewW, 2);

  // Block clicks on header background from hitting cards behind it
  hitboxes.push({
    id: 'menu-header-shield',
    kind: 'modal_backdrop',
    shape: { type: 'rect', x: 0, y: 0, w: viewW, h: headerH },
    priority: 50
  });

  // Left: Racing Emblem + Title
  const logoCx = padX + 22;
  const logoCy = isMobile ? 32 : headerH * 0.5;
  ctx.save();
  const shieldGrad = ctx.createLinearGradient(logoCx - 20, logoCy - 20, logoCx + 20, logoCy + 20);
  shieldGrad.addColorStop(0, '#fbbf24');
  shieldGrad.addColorStop(1, '#ea580c');
  chamferRectPath(ctx, logoCx - 20, logoCy - 20, 40, 40, 9);
  ctx.fillStyle = shieldGrad;
  ctx.shadowColor = 'rgba(245, 158, 11, 0.55)';
  ctx.shadowBlur = 12;
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = '#fef08a';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  // Stylized steering wheel emblem inside logo
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(logoCx, logoCy, 11, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(logoCx - 10, logoCy);
  ctx.lineTo(logoCx + 10, logoCy);
  ctx.moveTo(logoCx, logoCy);
  ctx.lineTo(logoCx, logoCy + 10);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(logoCx, logoCy, 3.5, 0, Math.PI * 2);
  ctx.fillStyle = '#0f172a';
  ctx.fill();
  ctx.restore();

  const titleX = logoCx + 30;
  ctx.fillStyle = '#f8fafc';
  ctx.font = uiFont(isMobile ? 16 : 21, 900);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(
    isMobile ? '都市极速驾驶 · 100 关' : '都市极速驾驶与停车 · 100 关全能挑战',
    titleX,
    isMobile ? 24 : headerH * 0.5 - 10
  );

  ctx.fillStyle = '#94a3b8';
  ctx.font = uiFont(isMobile ? 11 : 12, 600);
  ctx.fillText(
    `次世代写实大世界 · 全 100 关自由选关 · 已通关 ${completedLevels.length} / ${TOTAL_LEVELS} 关`,
    titleX,
    isMobile ? 43 : headerH * 0.5 + 13
  );

  // Right Controls: Coin Pouch + ABC Learning Toggle + Audio Toggle + Fullscreen + Neon Play CTA Button
  const ctaH = isMobile ? 38 : 44;
  const fsW = isMobile ? 38 : 44;
  const fsH = ctaH;
  const fsX = viewW - padX - fsW;
  const fsY = isMobile ? headerH - ctaH - 10 : (headerH - ctaH) * 0.5;

  const ctaW = isMobile ? Math.min(126, Math.max(96, viewW - padX * 2 - 238)) : 176;
  const ctaX = fsX - ctaW - 8;
  const ctaY = fsY;

  const sfxW = isMobile ? 36 : 84;
  const sfxH = ctaH;
  const sfxX = ctaX - sfxW - 8;
  const sfxY = ctaY;

  const abcToggleW = isMobile ? 74 : 124;
  const abcToggleH = ctaH;
  const abcToggleX = sfxX - abcToggleW - 8;
  const abcToggleY = ctaY;

  const coinBadgeW = isMobile ? 68 : 88;
  const coinBadgeH = ctaH;
  const coinBadgeX = abcToggleX - coinBadgeW - 8;
  const coinBadgeY = ctaY;

  // Top-right Fullscreen Toggle Button (【全屏 / 退出全屏】)
  const fsId = 'menu-fullscreen-btn';
  drawMetallicButton(ctx, fsX, fsY, fsW, fsH, {
    topColor: anim.isFullscreen ? '#0284c7' : '#1e293b',
    bottomColor: anim.isFullscreen ? '#0c4a6e' : '#0f172a',
    borderColor: anim.isFullscreen ? '#7dd3fc' : '#64748b',
    glowColor: anim.isFullscreen ? 'rgba(56, 189, 248, 0.5)' : undefined,
    glowBlur: anim.isFullscreen ? 12 : 0,
    chamfer: 9,
    press: anim.pressAnim.get(fsId) ?? 0,
    hovered: anim.hoverId === fsId
  });
  drawTopActionIcon(
    ctx,
    anim.isFullscreen ? 'fullscreen_exit' : 'fullscreen_enter',
    fsX + fsW * 0.5,
    fsY + fsH * 0.5,
    9.5
  );
  hitboxes.push({
    id: fsId,
    kind: 'button',
    shape: { type: 'rect', x: fsX, y: fsY, w: fsW, h: fsH },
    priority: 60,
    cursor: 'pointer',
    onTap: () => {
      soundFX.unlock();
      soundFX.playButtonClick();
      toggleBrowserFullscreen();
    }
  });

  // Coin pouch badge
  drawMetallicButton(ctx, coinBadgeX, coinBadgeY, coinBadgeW, coinBadgeH, {
    topColor: '#292012',
    bottomColor: '#171109',
    borderColor: '#f59e0b',
    glowColor: 'rgba(245, 158, 11, 0.28)',
    chamfer: 9
  });
  draw3DCoinIcon(ctx, coinBadgeX + 18, coinBadgeY + coinBadgeH * 0.5, 9.5, anim.time);
  ctx.fillStyle = '#fde047';
  ctx.font = uiFont(isMobile ? 13.5 : 15, 900, true);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(coins), coinBadgeX + 33, coinBadgeY + coinBadgeH * 0.5 + 1);

  // ABC Kids Learning Mode Toggle Button (【ABC学习：开/关】)
  const abcBtnId = 'menu-abc-toggle-btn';
  drawMetallicButton(ctx, abcToggleX, abcToggleY, abcToggleW, abcToggleH, {
    topColor: isLearningModeEnabled ? '#7c3aed' : '#1e293b',
    bottomColor: isLearningModeEnabled ? '#4c1d95' : '#0f172a',
    borderColor: isLearningModeEnabled ? '#ddd6fe' : '#64748b',
    glowColor: isLearningModeEnabled ? 'rgba(139, 92, 246, 0.5)' : undefined,
    glowBlur: isLearningModeEnabled ? 12 : 0,
    chamfer: 9,
    press: anim.pressAnim.get(abcBtnId) ?? 0,
    hovered: anim.hoverId === abcBtnId
  });
  ctx.fillStyle = isLearningModeEnabled ? '#fef08a' : '#94a3b8';
  ctx.font = uiFont(isMobile ? 11.5 : 12.5, 900);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(
    isMobile
      ? isLearningModeEnabled
        ? 'ABC:开'
        : 'ABC:关'
      : isLearningModeEnabled
        ? '🎓 ABC学习:开'
        : 'ABC学习:关',
    abcToggleX + abcToggleW * 0.5,
    abcToggleY + abcToggleH * 0.5 + 0.5
  );
  hitboxes.push({
    id: abcBtnId,
    kind: 'button',
    shape: { type: 'rect', x: abcToggleX, y: abcToggleY, w: abcToggleW, h: abcToggleH },
    priority: 60,
    cursor: 'pointer',
    onTap: () => {
      soundFX.unlock();
      soundFX.playButtonClick();
      useGameStore.getState().toggleLearningMode();
    }
  });

  // Sound toggle button
  const sfxId = 'menu-sfx-btn';
  drawMetallicButton(ctx, sfxX, sfxY, sfxW, sfxH, {
    topColor: sfxEnabled ? '#1e293b' : '#4c1d24',
    bottomColor: sfxEnabled ? '#0f172a' : '#290d12',
    borderColor: sfxEnabled ? '#38bdf8' : '#f43f5e',
    chamfer: 9,
    press: anim.pressAnim.get(sfxId) ?? 0,
    hovered: anim.hoverId === sfxId
  });
  drawTopActionIcon(
    ctx,
    sfxEnabled ? 'sound_on' : 'sound_off',
    isMobile ? sfxX + sfxW * 0.5 : sfxX + 22,
    sfxY + sfxH * 0.5,
    9.5
  );
  if (!isMobile) {
    ctx.fillStyle = sfxEnabled ? '#e2e8f0' : '#fda4af';
    ctx.font = uiFont(12.5, 800);
    ctx.textAlign = 'left';
    ctx.fillText(sfxEnabled ? '音效开' : '静音', sfxX + 38, sfxY + sfxH * 0.5 + 0.5);
  }
  hitboxes.push({
    id: sfxId,
    kind: 'button',
    shape: { type: 'rect', x: sfxX, y: sfxY, w: sfxW, h: sfxH },
    priority: 60,
    cursor: 'pointer',
    onTap: () => {
      soundFX.unlock();
      useGameStore.getState().setSfxEnabled(!sfxEnabled);
    }
  });

  // Prominent Neon-Breathing CTA: ▶ 立即出车 · 第 X 关
  const ctaId = 'menu-play-cta';
  const breath = 0.5 + 0.5 * Math.sin(anim.time * 3.4);
  drawMetallicButton(ctx, ctaX, ctaY, ctaW, ctaH, {
    topColor: '#10b981',
    bottomColor: '#047857',
    borderColor: '#6ee7b7',
    glowColor: `rgba(16, 185, 129, ${(0.45 + breath * 0.35).toFixed(2)})`,
    glowBlur: 14 + breath * 10,
    chamfer: 10,
    press: anim.pressAnim.get(ctaId) ?? 0,
    hovered: anim.hoverId === ctaId
  });
  ctx.fillStyle = '#ffffff';
  ctx.font = uiFont(isMobile ? 13 : 14.5, 900);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(`▶ 立即出车 · 第 ${nextLevelId} 关`, ctaX + ctaW * 0.5, ctaY + ctaH * 0.5 + 0.5);

  hitboxes.push({
    id: ctaId,
    kind: 'button',
    shape: { type: 'rect', x: ctaX, y: ctaY, w: ctaW, h: ctaH },
    priority: 60,
    cursor: 'pointer',
    onTap: () => {
      soundFX.unlock();
      carAudio.unlock();
      soundFX.playButtonClick();
      useGameStore.getState().startLevel(nextLevelId);
    }
  });

  ctx.restore();
}
