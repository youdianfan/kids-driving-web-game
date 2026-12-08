import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { ALPHABET_DICTIONARY } from '../../config/alphabetConfig';
import { getLevelById, TOTAL_LEVELS } from '../../config/levelsConfig';
import { VEHICLES_CONFIG } from '../../config/vehiclesConfig';
import { useGameStore } from '../../store/useGameStore';
import { vehicleRuntime } from '../../utils/vehicleRuntime';
import { roundRectPath, uiFont } from './canvasDrawKit';

const SAFETY_TIPS = [
  '🚦 小贴士：红灯停，绿灯行，过斑马线要礼让行人哦！',
  '🐢 小贴士：路过减速带时松开油门慢慢开，既稳当又能领金币哦！',
  '👀 小贴士：倒车入库挂 R 挡看倒车影像，稳稳停进绿框 3 秒就能过关！',
  '🚶 小贴士：把车停稳后，点击右上角【下车】还可以下车散步探索城市哦！',
  '💡 小贴士：进入地下车库或黄昏路段，记得点右上角【车灯】打开近光灯！'
];

interface StarDot {
  xFrac: number;
  yFrac: number;
  r: number;
  phase: number;
  speed: number;
}

interface ExhaustPuff {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  alpha: number;
}

/**
 * 纯 HTML5 2D Canvas 游戏化 3D 关卡加载界面（全 100 关通用）
 * - 深邃星空蓝渐变背景 + 本关任务卡 + 动态模拟沥青公路进度条 + 车轮飞转冒白烟的可爱卡通小汽车
 * - 真实追踪 THREE.DefaultLoadingManager 加载进度与分阶段场景就绪信号，保证最短 0.8s 丝滑推进至 100% 后平滑淡出
 */
export const LevelLoadingScreen: React.FC = () => {
  const screen = useGameStore((s) => s.screen);
  const isLevelLoading = useGameStore((s) => s.isLevelLoading);
  const currentLevelId = useGameStore((s) => s.currentLevelId);
  const levelResetNonce = useGameStore((s) => s.levelResetNonce);

  const visible = screen === 'playing' && isLevelLoading;
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (!visible) return;

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { alpha: true });
    if (!ctx) return;

    const level = getLevelById(currentLevelId);
    const vehicle = VEHICLES_CONFIG[useGameStore.getState().selectedVehicle ?? level.vehicleId];
    const [pairA, pairB] = useGameStore.getState().currentAlphabetPair;
    const abcA = ALPHABET_DICTIONARY[pairA];
    const abcB = ALPHABET_DICTIONARY[pairB];

    // Hook into THREE.DefaultLoadingManager cleanly without breaking internal Three.js loaders
    let managerRatio = 1.0;
    let activeLoads = 0;
    const prevOnStart = THREE.DefaultLoadingManager.onStart;
    const prevOnProgress = THREE.DefaultLoadingManager.onProgress;
    const prevOnLoad = THREE.DefaultLoadingManager.onLoad;

    THREE.DefaultLoadingManager.onStart = (url, loaded, total) => {
      activeLoads = Math.max(1, total - loaded);
      managerRatio = total > 0 ? loaded / total : 0.25;
      prevOnStart?.(url, loaded, total);
    };
    THREE.DefaultLoadingManager.onProgress = (url, loaded, total) => {
      activeLoads = Math.max(0, total - loaded);
      managerRatio = total > 0 ? loaded / total : 1;
      prevOnProgress?.(url, loaded, total);
    };
    THREE.DefaultLoadingManager.onLoad = () => {
      activeLoads = 0;
      managerRatio = 1;
      prevOnLoad?.();
    };

    const stars: StarDot[] = Array.from({ length: 58 }, (_, i) => ({
      xFrac: ((i * 73 + 19) % 100) / 100,
      yFrac: ((i * 41 + 7) % 72) / 100,
      r: 1 + (i % 3) * 0.75,
      phase: i * 1.1,
      speed: 1.5 + (i % 4) * 0.7
    }));
    const puffs: ExhaustPuff[] = [];

    let viewW = window.innerWidth;
    let viewH = window.innerHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, 2.5);

    const resize = () => {
      viewW = window.innerWidth;
      viewH = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2.5);
      canvas.width = Math.max(1, Math.floor(viewW * dpr));
      canvas.height = Math.max(1, Math.floor(viewH * dpr));
      canvas.style.width = `${viewW}px`;
      canvas.style.height = `${viewH}px`;
    };
    resize();
    window.addEventListener('resize', resize);
    window.addEventListener('orientationchange', resize);

    const startTime = performance.now();
    const minDurationSec = 0.85; // 保证最短 0.8s+ 丝滑过渡，不闪烁不卡死
    let displayProgress = 0.04;
    let fadeOutElapsed = 0;
    let fadingOut = false;
    let finished = false;
    let puffAccum = 0;
    let wheelAngle = 0;
    const tipIndex = (currentLevelId + levelResetNonce) % SAFETY_TIPS.length;

    let rafId = 0;
    let lastNow = performance.now();

    const drawCuteProgressCar = (
      cx: number,
      cy: number,
      bodyCol: string,
      spin: number,
      bounce: number
    ) => {
      ctx.save();
      ctx.translate(cx, cy + bounce);

      // Soft warm headlight beam glow ahead on asphalt
      const hlGrad = ctx.createLinearGradient(24, 0, 74, 4);
      hlGrad.addColorStop(0, 'rgba(254, 240, 138, 0.55)');
      hlGrad.addColorStop(1, 'rgba(254, 240, 138, 0)');
      ctx.fillStyle = hlGrad;
      ctx.beginPath();
      ctx.moveTo(24, -4);
      ctx.lineTo(74, -14);
      ctx.lineTo(74, 12);
      ctx.lineTo(24, 4);
      ctx.closePath();
      ctx.fill();

      // Car lower chassis
      ctx.fillStyle = bodyCol;
      ctx.shadowColor = 'rgba(0,0,0,0.45)';
      ctx.shadowBlur = 10;
      ctx.shadowOffsetY = 4;
      roundRectPath(ctx, -28, -10, 56, 17, 7);
      ctx.fill();
      ctx.shadowBlur = 0;

      // Rounded cabin roof
      ctx.beginPath();
      ctx.moveTo(-17, -9);
      ctx.quadraticCurveTo(-11, -24, 2, -24);
      ctx.quadraticCurveTo(13, -24, 19, -9);
      ctx.closePath();
      ctx.fill();

      // Bright cartoon sky-blue windows
      ctx.fillStyle = '#bae6fd';
      ctx.beginPath();
      ctx.moveTo(-12, -10);
      ctx.quadraticCurveTo(-8, -20, 0, -20);
      ctx.lineTo(0, -10);
      ctx.closePath();
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(3, -10);
      ctx.lineTo(3, -20);
      ctx.quadraticCurveTo(10, -20, 14, -10);
      ctx.closePath();
      ctx.fill();

      // Glossy highlight stripe
      ctx.fillStyle = 'rgba(255,255,255,0.34)';
      roundRectPath(ctx, -22, -7, 44, 3.5, 2);
      ctx.fill();

      // Headlight & red taillight dots
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.arc(26, -3, 3.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.arc(-26, -3, 3, 0, Math.PI * 2);
      ctx.fill();

      // Spinning front & rear rubber tires with chrome spokes
      [-16, 16].forEach((wx) => {
        ctx.save();
        ctx.translate(wx, 8);
        ctx.rotate(spin);
        ctx.fillStyle = '#0f172a';
        ctx.beginPath();
        ctx.arc(0, 0, 8.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#e2e8f0';
        ctx.beginPath();
        ctx.arc(0, 0, 4.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#475569';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(-4, 0);
        ctx.lineTo(4, 0);
        ctx.moveTo(0, -4);
        ctx.lineTo(0, 4);
        ctx.stroke();
        ctx.restore();
      });

      ctx.restore();
    };

    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastNow) / 1000));
      lastNow = now;
      const elapsedSec = (now - startTime) / 1000;

      const st = useGameStore.getState();
      const carMeshReady = vehicleRuntime.playerVehicleMeshReady;
      const assetsDone = activeLoads === 0 && managerRatio >= 0.99;
      // Wait for BOTH 3D scene AND the player's actual GLB vehicle model to mount (generous 18s cap for slow mobile/overseas CDN!)
      const readyToComplete =
        (st.levelSceneReady && carMeshReady && assetsDone && elapsedSec >= minDurationSec) ||
        (st.levelSceneReady && carMeshReady && elapsedSec >= 4.5) ||
        elapsedSec >= 18.0;

      const timeRamp = Math.min(0.88, elapsedSec / minDurationSec);
      const carWeight = carMeshReady ? 0.35 : 0.08;
      const targetProgress = readyToComplete
        ? 1.0
        : Math.min(0.95, Math.max(timeRamp * 0.48 + managerRatio * 0.17 + carWeight, displayProgress));

      displayProgress += (targetProgress - displayProgress) * (1 - Math.exp(-8.5 * dt));
      if (readyToComplete && displayProgress > 0.985) {
        displayProgress = 1.0;
      }

      if (displayProgress >= 0.999 && readyToComplete) {
        fadingOut = true;
      }

      let alpha = 1;
      if (fadingOut) {
        fadeOutElapsed += dt;
        // Brief 0.14s hold at 100% then 0.28s silky fade-out
        if (fadeOutElapsed > 0.14) {
          alpha = Math.max(0, 1 - (fadeOutElapsed - 0.14) / 0.28);
          if (alpha <= 0.01 && !finished) {
            finished = true;
            useGameStore.getState().finishLevelLoading();
            return;
          }
        }
      }

      wheelAngle += dt * 16;

      // ==================== RENDER FULL-SCREEN RETINA LOADING CANVAS ====================
      ctx.save();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, viewW, viewH);
      ctx.globalAlpha = alpha;

      // 1. Deep Starry Sky Midnight-Blue Gradient Background
      const skyGrad = ctx.createLinearGradient(0, 0, 0, viewH);
      skyGrad.addColorStop(0, '#020617');
      skyGrad.addColorStop(0.48, '#0b1838');
      skyGrad.addColorStop(1, '#172554');
      ctx.fillStyle = skyGrad;
      ctx.fillRect(0, 0, viewW, viewH);

      // Soft horizon aurora glow behind center card
      const auraGrad = ctx.createRadialGradient(
        viewW * 0.5,
        viewH * 0.45,
        20,
        viewW * 0.5,
        viewH * 0.45,
        Math.max(viewW, viewH) * 0.55
      );
      auraGrad.addColorStop(0, 'rgba(56, 189, 248, 0.22)');
      auraGrad.addColorStop(0.55, 'rgba(99, 102, 241, 0.08)');
      auraGrad.addColorStop(1, 'rgba(2, 6, 23, 0)');
      ctx.fillStyle = auraGrad;
      ctx.fillRect(0, 0, viewW, viewH);

      // Twinkling stars
      for (const s of stars) {
        const tw = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(elapsedSec * s.speed + s.phase));
        ctx.fillStyle = `rgba(248, 250, 252, ${tw.toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(s.xFrac * viewW, s.yFrac * viewH, s.r, 0, Math.PI * 2);
        ctx.fill();
      }

      const isCompact = viewW < 640;

      // 2. Center Level Showcase Card
      const cardW = Math.min(540, viewW - 32);
      const cardH = isCompact ? 164 : 176;
      const cardX = (viewW - cardW) * 0.5;
      const cardY = Math.max(44, viewH * 0.26 - cardH * 0.35);

      ctx.save();
      roundRectPath(ctx, cardX, cardY, cardW, cardH, 22);
      ctx.shadowColor = 'rgba(0, 0, 0, 0.55)';
      ctx.shadowBlur = 28;
      ctx.shadowOffsetY = 10;
      const cGrad = ctx.createLinearGradient(cardX, cardY, cardX, cardY + cardH);
      cGrad.addColorStop(0, 'rgba(30, 41, 59, 0.88)');
      cGrad.addColorStop(1, 'rgba(15, 23, 42, 0.94)');
      ctx.fillStyle = cGrad;
      ctx.fill();
      ctx.restore();

      roundRectPath(ctx, cardX, cardY, cardW, cardH, 22);
      ctx.strokeStyle = 'rgba(125, 211, 252, 0.45)';
      ctx.lineWidth = 2;
      ctx.stroke();

      // Top level pill
      const pillW = 140;
      const pillX = viewW * 0.5 - pillW * 0.5;
      const pillY = cardY - 16;
      roundRectPath(ctx, pillX, pillY, pillW, 30, 15);
      const pGrad = ctx.createLinearGradient(pillX, pillY, pillX + pillW, pillY);
      pGrad.addColorStop(0, '#f59e0b');
      pGrad.addColorStop(1, '#ea580c');
      ctx.fillStyle = pGrad;
      ctx.fill();
      ctx.fillStyle = '#0f172a';
      ctx.font = uiFont(13, 900);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`第 ${level.id} / ${TOTAL_LEVELS} 关`, viewW * 0.5, pillY + 15.5);

      // Level Title
      ctx.fillStyle = '#f8fafc';
      ctx.font = uiFont(isCompact ? 20 : 25, 900);
      ctx.fillText(level.title, viewW * 0.5, cardY + 50);

      // Level Subtitle
      ctx.fillStyle = '#94a3b8';
      ctx.font = uiFont(isCompact ? 12 : 14, 600);
      ctx.fillText(level.subtitle, viewW * 0.5, cardY + 86);

      // Vehicle + ABC Preview Badges row
      const badgeY = cardY + 122;
      const abcText = st.isLearningModeEnabled
        ? `🎓 本关启蒙字母：${abcA.letter} (${abcA.chinese}) · ${abcB.letter} (${abcB.chinese})`
        : `🚗 本关座驾：${vehicle.name}`;
      ctx.font = uiFont(isCompact ? 12 : 13.5, 800);
      const bW = Math.min(cardW - 36, ctx.measureText(abcText).width + 30);
      roundRectPath(ctx, viewW * 0.5 - bW * 0.5, badgeY, bW, 30, 10);
      ctx.fillStyle = st.isLearningModeEnabled
        ? 'rgba(139, 92, 246, 0.25)'
        : 'rgba(14, 165, 233, 0.2)';
      ctx.fill();
      ctx.strokeStyle = st.isLearningModeEnabled ? '#c4b5fd' : '#7dd3fc';
      ctx.lineWidth = 1.4;
      ctx.stroke();
      ctx.fillStyle = st.isLearningModeEnabled ? '#f5d0fe' : '#bae6fd';
      ctx.fillText(abcText, viewW * 0.5, badgeY + 15.5);

      // 3. Simulated Asphalt Highway Progress Bar + Cute Driving Car with Exhaust Puffs
      const trackW = Math.min(580, viewW - 44);
      const trackH = 34;
      const trackX = (viewW - trackW) * 0.5;
      const trackY = Math.min(viewH - 135, cardY + cardH + 74);

      // Road outer yellow curbs
      roundRectPath(ctx, trackX - 3, trackY - 3, trackW + 6, trackH + 6, 19);
      ctx.fillStyle = '#eab308';
      ctx.fill();

      // Dark asphalt surface
      roundRectPath(ctx, trackX, trackY, trackW, trackH, 16);
      ctx.fillStyle = '#1e293b';
      ctx.fill();

      // Illuminated progress trail behind the car
      const fillW = Math.max(24, trackW * displayProgress);
      ctx.save();
      roundRectPath(ctx, trackX, trackY, trackW, trackH, 16);
      ctx.clip();
      const trailGrad = ctx.createLinearGradient(trackX, trackY, trackX + fillW, trackY);
      trailGrad.addColorStop(0, '#0284c7');
      trailGrad.addColorStop(0.65, '#38bdf8');
      trailGrad.addColorStop(1, '#34d399');
      ctx.fillStyle = trailGrad;
      ctx.fillRect(trackX, trackY, fillW, trackH);

      // Animated white dashed highway centerlines
      ctx.strokeStyle = 'rgba(248, 250, 252, 0.72)';
      ctx.lineWidth = 2.6;
      ctx.setLineDash([14, 12]);
      ctx.lineDashOffset = -elapsedSec * 42;
      ctx.beginPath();
      ctx.moveTo(trackX + 8, trackY + trackH * 0.5);
      ctx.lineTo(trackX + trackW - 8, trackY + trackH * 0.5);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();

      // Spawn & render rising white exhaust puffs behind the moving cartoon car
      const carX = trackX + Math.max(28, Math.min(trackW - 28, trackW * displayProgress));
      const carY = trackY - 12;
      puffAccum += dt;
      if (puffAccum > 0.065) {
        puffAccum = 0;
        puffs.push({
          x: carX - 31,
          y: carY + 3 + (Math.random() - 0.5) * 4,
          vx: -28 - Math.random() * 22,
          vy: -14 - Math.random() * 14,
          r: 4 + Math.random() * 3,
          alpha: 0.78
        });
      }
      for (let i = puffs.length - 1; i >= 0; i--) {
        const pf = puffs[i];
        pf.x += pf.vx * dt;
        pf.y += pf.vy * dt;
        pf.r += 11 * dt;
        pf.alpha -= 1.35 * dt;
        if (pf.alpha <= 0.02) {
          puffs.splice(i, 1);
          continue;
        }
        ctx.fillStyle = `rgba(241, 245, 249, ${(pf.alpha * alpha).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(pf.x, pf.y, pf.r, 0, Math.PI * 2);
        ctx.fill();
      }

      // Draw Cute Driving Cartoon Car right on top of the asphalt track!
      const carColor = level.vehicleColor || vehicle.defaultColor || '#38bdf8';
      const bounce = Math.sin(elapsedSec * 14) * 1.4;
      drawCuteProgressCar(carX, carY, carColor, wheelAngle, bounce);

      // Numeric percentage & status text below asphalt track
      const pct = Math.min(100, Math.round(displayProgress * 100));
      ctx.fillStyle = '#e0f2fe';
      ctx.font = uiFont(15, 900, true);
      ctx.textAlign = 'center';
      ctx.fillText(
        pct >= 100
          ? '✨ 场景准备就绪，即将进入！ 100%'
          : !carMeshReady
            ? `正在加载高精度 3D 车辆与人物模型...  ${pct}%`
            : `正在铺设城市道路与车流...  ${pct}%`,
        viewW * 0.5,
        trackY + trackH + 26
      );

      // 4. Bottom Rotating Children's Traffic Safety Tip Banner
      const tipIdx = (tipIndex + Math.floor(elapsedSec / 2.6)) % SAFETY_TIPS.length;
      const tipStr = SAFETY_TIPS[tipIdx];
      ctx.font = uiFont(isCompact ? 12 : 14, 700);
      const tipW = Math.min(viewW - 30, ctx.measureText(tipStr).width + 38);
      const tipX = (viewW - tipW) * 0.5;
      const tipY = viewH - 64;
      roundRectPath(ctx, tipX, tipY, tipW, 38, 19);
      ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(250, 204, 21, 0.45)';
      ctx.lineWidth = 1.4;
      ctx.stroke();
      ctx.fillStyle = '#fef08a';
      ctx.fillText(tipStr, viewW * 0.5, tipY + 19.5);

      ctx.restore();
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafId);
      THREE.DefaultLoadingManager.onStart = prevOnStart;
      THREE.DefaultLoadingManager.onProgress = prevOnProgress;
      THREE.DefaultLoadingManager.onLoad = prevOnLoad;
      window.removeEventListener('resize', resize);
      window.removeEventListener('orientationchange', resize);
    };
  }, [visible, currentLevelId, levelResetNonce]);

  if (!visible) return null;

  return (
    <canvas
      id="level-loading-canvas"
      ref={canvasRef}
      className="pointer-events-auto fixed inset-0 z-50 block h-[100dvh] w-full touch-none select-none"
    />
  );
};
