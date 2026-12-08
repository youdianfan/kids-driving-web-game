import { getLevelById, TOTAL_LEVELS } from '../../config/levelsConfig';
import { VEHICLES_CONFIG } from '../../config/vehiclesConfig';
import {
  SPEED_LIMIT_CONFIGS,
  useGameStore,
  type GearMode,
  type ServiceAreaZone,
  type SpeedLimitSpec
} from '../../store/useGameStore';
import { carAudio } from '../../utils/CarAudio';
import { toggleBrowserFullscreen } from '../../utils/fullscreen';
import { vehicleRuntime } from '../../utils/vehicleRuntime';
import { soundFX, voiceGuide } from '../../utils/voiceGuide';
import { WEATHER_PRESETS } from '../3d/WeatherSystem';
import {
  chamferRectPath,
  draw3DCoinIcon,
  drawFuelOrBoltIcon,
  drawMetallicButton,
  drawStarRating,
  drawTopActionIcon,
  drawVitalityRing,
  getCarbonPattern,
  roundRectPath,
  uiFont,
  type TopIconType
} from './canvasDrawKit';
import type { CanvasHitbox, UIAnimState } from './canvasUITypes';

/**
 * Draw AAA Skeuomorphic Sport Steering Wheel (Perforated Leather, Carbon Spokes, Chrome Emblem, 12-o'clock Red Band, Static Overhead Lighting)
 */
function drawSteeringWheel(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  steering: number,
  hovered: boolean
) {
  const angleRad = (steering * 165 * Math.PI) / 180;
  const rimThick = radius * 0.21;
  const rimR = radius - rimThick * 0.5;

  ctx.save();
  ctx.translate(cx, cy);

  // Soft cockpit ambient glow beneath steering wheel
  ctx.save();
  ctx.shadowColor = hovered ? 'rgba(56,189,248,0.45)' : 'rgba(0,0,0,0.75)';
  ctx.shadowBlur = hovered ? 22 : 16;
  ctx.shadowOffsetY = 6;
  ctx.beginPath();
  ctx.arc(0, 0, rimR, 0, Math.PI * 2);
  ctx.strokeStyle = '#090b10';
  ctx.lineWidth = rimThick + 2;
  ctx.stroke();
  ctx.restore();

  // ---- Rotating Wheel Assembly ----
  ctx.save();
  ctx.rotate(angleRad);

  // Behind-wheel brushed steel shift paddles (- / +)
  [-1, 1].forEach((side) => {
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(side * radius * 0.34, -radius * 0.36);
    ctx.lineTo(side * radius * 0.62, -radius * 0.44);
    ctx.lineTo(side * radius * 0.64, -radius * 0.04);
    ctx.lineTo(side * radius * 0.36, -radius * 0.08);
    ctx.closePath();
    const pg = ctx.createLinearGradient(0, -radius * 0.44, 0, -radius * 0.04);
    pg.addColorStop(0, '#94a3b8');
    pg.addColorStop(0.5, '#475569');
    pg.addColorStop(1, '#1e293b');
    ctx.fillStyle = pg;
    ctx.fill();
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.fillStyle = '#f8fafc';
    ctx.font = uiFont(radius * 0.16, 900, true);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(side < 0 ? '−' : '+', side * radius * 0.51, -radius * 0.24);
    ctx.restore();
  });

  // 3 Sculpted Carbon-Fiber & Brushed-Titanium Spokes
  const carbonPat = getCarbonPattern(ctx);
  const metalSpokeGrad = ctx.createLinearGradient(-radius, -radius * 0.2, radius, radius);
  metalSpokeGrad.addColorStop(0, '#cbd5e1');
  metalSpokeGrad.addColorStop(0.45, '#64748b');
  metalSpokeGrad.addColorStop(1, '#1e293b');

  // Left & right horizontal sculpted spokes
  [-1, 1].forEach((side) => {
    ctx.beginPath();
    ctx.moveTo(side * radius * 0.24, -radius * 0.14);
    ctx.quadraticCurveTo(side * radius * 0.56, -radius * 0.2, side * radius * 0.84, -radius * 0.1);
    ctx.lineTo(side * radius * 0.84, radius * 0.12);
    ctx.quadraticCurveTo(side * radius * 0.54, radius * 0.16, side * radius * 0.24, radius * 0.12);
    ctx.closePath();
    ctx.fillStyle = metalSpokeGrad;
    ctx.fill();
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.6;
    ctx.stroke();

    // Embedded multifunction control pod with micro LEDs
    const podX = side < 0 ? -radius * 0.66 : radius * 0.34;
    roundRectPath(ctx, podX, -radius * 0.09, radius * 0.32, radius * 0.18, 4);
    ctx.fillStyle = carbonPat ?? '#111827';
    ctx.fill();
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 1;
    ctx.stroke();
    [0.22, 0.5, 0.78].forEach((frac, bi) => {
      ctx.beginPath();
      ctx.arc(podX + radius * 0.32 * frac, 0, radius * 0.028, 0, Math.PI * 2);
      ctx.fillStyle = bi === 1 ? (side < 0 ? '#38bdf8' : '#34d399') : '#94a3b8';
      ctx.fill();
    });
  });

  // Bottom split sport carbon spoke
  ctx.beginPath();
  ctx.moveTo(-radius * 0.19, radius * 0.24);
  ctx.lineTo(radius * 0.19, radius * 0.24);
  ctx.lineTo(radius * 0.14, radius * 0.85);
  ctx.lineTo(-radius * 0.14, radius * 0.85);
  ctx.closePath();
  ctx.fillStyle = metalSpokeGrad;
  ctx.fill();
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  // Inner cutout in bottom spoke
  ctx.beginPath();
  ctx.moveTo(-radius * 0.075, radius * 0.42);
  ctx.lineTo(radius * 0.075, radius * 0.42);
  ctx.lineTo(radius * 0.055, radius * 0.76);
  ctx.lineTo(-radius * 0.055, radius * 0.76);
  ctx.closePath();
  ctx.fillStyle = '#020617';
  ctx.fill();

  // Main thick leather rim body
  ctx.beginPath();
  ctx.arc(0, 0, rimR, 0, Math.PI * 2);
  ctx.strokeStyle = '#18181b';
  ctx.lineWidth = rimThick;
  ctx.stroke();

  // Subtle rim radial thickness bevel
  ctx.beginPath();
  ctx.arc(0, 0, rimR + rimThick * 0.32, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(255,255,255,0.16)';
  ctx.lineWidth = 2.2;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(0, 0, rimR - rimThick * 0.36, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(0,0,0,0.65)';
  ctx.lineWidth = 2.2;
  ctx.stroke();

  // Perforated leather micro-dimples at 9 & 3 o'clock grip zones
  ctx.fillStyle = 'rgba(0,0,0,0.65)';
  for (let side = -1; side <= 1; side += 2) {
    const baseA = side < 0 ? Math.PI : 0;
    for (let k = -4; k <= 4; k++) {
      const a = baseA + k * 0.095;
      for (const dr of [-rimThick * 0.18, 0, rimThick * 0.18]) {
        const px = Math.cos(a) * (rimR + dr);
        const py = Math.sin(a) * (rimR + dr);
        ctx.beginPath();
        ctx.arc(px, py, 1.1, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  // Crimson inner motorsport stitching
  ctx.save();
  ctx.beginPath();
  ctx.arc(0, 0, rimR - rimThick * 0.3, 0, Math.PI * 2);
  ctx.setLineDash([3.5, 4.5]);
  ctx.strokeStyle = 'rgba(239, 68, 68, 0.8)';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.restore();

  // 12 O'clock Red Motorsport Centering Marker Band
  ctx.save();
  ctx.beginPath();
  ctx.arc(0, 0, rimR, -Math.PI / 2 - 0.095, -Math.PI / 2 + 0.095);
  ctx.strokeStyle = '#ef4444';
  ctx.lineWidth = rimThick * 0.96;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 0, rimR, -Math.PI / 2 - 0.095, -Math.PI / 2 + 0.095);
  ctx.strokeStyle = 'rgba(254, 202, 202, 0.55)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.restore();

  // Center Airbag Stitched Leather Hub
  const hubR = radius * 0.33;
  const hubGrad = ctx.createRadialGradient(-hubR * 0.3, -hubR * 0.3, hubR * 0.1, 0, 0, hubR);
  hubGrad.addColorStop(0, '#3f3f46');
  hubGrad.addColorStop(0.55, '#18181b');
  hubGrad.addColorStop(1, '#09090b');
  ctx.beginPath();
  ctx.arc(0, 0, hubR, 0, Math.PI * 2);
  ctx.fillStyle = hubGrad;
  ctx.fill();
  ctx.strokeStyle = '#71717a';
  ctx.lineWidth = 2.2;
  ctx.stroke();

  // Metallic Brand Emblem Ring + 4-Point Crest
  const crestR = hubR * 0.5;
  ctx.beginPath();
  ctx.arc(0, 0, crestR, 0, Math.PI * 2);
  ctx.fillStyle = '#0f172a';
  ctx.fill();
  ctx.strokeStyle = '#e2e8f0';
  ctx.lineWidth = 2.2;
  ctx.stroke();

  ctx.fillStyle = '#f8fafc';
  ctx.beginPath();
  ctx.moveTo(0, -crestR * 0.8);
  ctx.lineTo(crestR * 0.25, -crestR * 0.22);
  ctx.lineTo(crestR * 0.8, 0);
  ctx.lineTo(crestR * 0.25, crestR * 0.22);
  ctx.lineTo(0, crestR * 0.8);
  ctx.lineTo(-crestR * 0.25, crestR * 0.22);
  ctx.lineTo(-crestR * 0.8, 0);
  ctx.lineTo(-crestR * 0.25, -crestR * 0.22);
  ctx.closePath();
  ctx.fill();

  ctx.restore(); // end wheel rotation

  // ---- Static Overhead Dynamic Rim Specular Reflection (anchored to top light!) ----
  ctx.beginPath();
  ctx.arc(0, 0, rimR + rimThick * 0.16, -Math.PI * 0.78, -Math.PI * 0.22);
  const rimLight = ctx.createLinearGradient(-radius * 0.6, -radius, radius * 0.6, -radius * 0.5);
  rimLight.addColorStop(0, 'rgba(255,255,255,0)');
  rimLight.addColorStop(0.5, 'rgba(255,255,255,0.34)');
  rimLight.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.strokeStyle = rimLight;
  ctx.lineWidth = rimThick * 0.36;
  ctx.lineCap = 'round';
  ctx.stroke();

  ctx.restore();
}

/**
 * Draw Sculpted Metallic Amber LED Turn Signal Button (Left ◀ or Right ▶)
 */
function drawTurnSignalButton(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  dir: 'left' | 'right',
  active: boolean,
  time: number,
  press: number,
  hovered: boolean
) {
  const pulse = active ? 0.55 + 0.45 * Math.sin(time * 9.2) : 0;
  drawMetallicButton(ctx, x, y, w, h, {
    topColor: active ? '#f59e0b' : '#1e293b',
    bottomColor: active ? '#b45309' : '#090d16',
    borderColor: active ? '#fef08a' : hovered ? '#fbbf24' : '#475569',
    glowColor: active ? `rgba(251, 191, 36, ${(0.55 + pulse * 0.4).toFixed(2)})` : 'rgba(0,0,0,0.6)',
    glowBlur: active ? 16 + pulse * 10 : 8,
    chamfer: 8,
    press,
    hovered,
    carbon: !active
  });

  // Draw crisp LED chevron + label
  ctx.save();
  const cx = x + w * 0.5;
  const cy = y + h * 0.5;
  const scale = 1 - press * 0.07;
  ctx.translate(cx, cy + press * 1.5);
  ctx.scale(scale, scale);

  const arrowColor = active ? '#0f172a' : '#fbbf24';
  ctx.fillStyle = arrowColor;
  if (active) {
    ctx.shadowColor = '#fef08a';
    ctx.shadowBlur = 8;
  }

  const ax = dir === 'left' ? -w * 0.28 : w * 0.28;
  const s = dir === 'left' ? -1 : 1;
  ctx.beginPath();
  ctx.moveTo(ax + s * 7, 0);
  ctx.lineTo(ax - s * 4, -6.5);
  ctx.lineTo(ax - s * 4, 6.5);
  ctx.closePath();
  ctx.fill();

  // Secondary micro chevron behind primary
  ctx.globalAlpha = active ? 0.85 : 0.4;
  ctx.beginPath();
  ctx.moveTo(ax - s * 1, 0);
  ctx.lineTo(ax - s * 9, -5.5);
  ctx.lineTo(ax - s * 9, 5.5);
  ctx.closePath();
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.shadowBlur = 0;

  ctx.fillStyle = active ? '#0f172a' : '#e2e8f0';
  ctx.font = uiFont(11.5, 900);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(dir === 'left' ? '左转' : '右转', dir === 'left' ? 9 : -9, 0.5);
  ctx.restore();
}

/**
 * Draw Dual-Mode Analog + Digital Sport Racing Speedometer Dial (Dynamically scaled to 40 / 60 / 120 km/h speed limit tier!)
 */
function drawSportSpeedometer(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  speedKmh: number,
  gear: GearMode,
  fuelFrac: number,
  maxScale = 60
) {
  ctx.save();
  ctx.translate(cx, cy);

  // Outer machined titanium bezel
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.72)';
  ctx.shadowBlur = 16;
  ctx.shadowOffsetY = 5;
  const bezelGrad = ctx.createLinearGradient(-r, -r, r, r);
  bezelGrad.addColorStop(0, '#94a3b8');
  bezelGrad.addColorStop(0.35, '#1e293b');
  bezelGrad.addColorStop(0.7, '#090d16');
  bezelGrad.addColorStop(1, '#64748b');
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fillStyle = bezelGrad;
  ctx.fill();
  ctx.restore();

  // Recessed dark glass dial face
  const faceR = r * 0.9;
  const faceGrad = ctx.createRadialGradient(0, -faceR * 0.2, faceR * 0.1, 0, 0, faceR);
  faceGrad.addColorStop(0, '#131f33');
  faceGrad.addColorStop(0.75, '#070c17');
  faceGrad.addColorStop(1, '#02050b');
  ctx.beginPath();
  ctx.arc(0, 0, faceR, 0, Math.PI * 2);
  ctx.fillStyle = faceGrad;
  ctx.fill();

  const startAng = Math.PI * 0.78; // ~140° (bottom-left)
  const sweepAng = Math.PI * 1.44; // ~260° sweep clockwise to bottom-right
  const speedFrac = Math.max(0, Math.min(1, speedKmh / maxScale));

  // Background speed track arc
  ctx.beginPath();
  ctx.arc(0, 0, faceR * 0.82, startAng, startAng + sweepAng);
  ctx.strokeStyle = 'rgba(51, 65, 85, 0.55)';
  ctx.lineWidth = r * 0.11;
  ctx.lineCap = 'round';
  ctx.stroke();

  // Dynamic glowing speed arc (cyan -> amber -> redline)
  if (speedFrac > 0.005) {
    const endAng = startAng + sweepAng * speedFrac;
    const arcGrad = ctx.createLinearGradient(-faceR, faceR * 0.4, faceR, -faceR * 0.4);
    arcGrad.addColorStop(0, '#0ea5e9');
    arcGrad.addColorStop(0.55, '#38bdf8');
    arcGrad.addColorStop(0.8, '#f59e0b');
    arcGrad.addColorStop(1, '#ef4444');
    ctx.save();
    ctx.beginPath();
    ctx.arc(0, 0, faceR * 0.82, startAng, endAng);
    ctx.strokeStyle = arcGrad;
    ctx.lineWidth = r * 0.11;
    ctx.lineCap = 'round';
    ctx.shadowColor = speedFrac >= 0.82 ? '#ef4444' : '#38bdf8';
    ctx.shadowBlur = 10;
    ctx.stroke();
    ctx.restore();
  }

  // Subtle bottom turbo/fuel glow arc
  ctx.beginPath();
  ctx.arc(0, 0, faceR * 0.92, Math.PI * 0.34, Math.PI * 0.34 + Math.PI * 0.32 * fuelFrac);
  ctx.strokeStyle = fuelFrac < 0.2 ? '#ef4444' : '#10b981';
  ctx.lineWidth = 2.6;
  ctx.lineCap = 'round';
  ctx.stroke();

  // Dynamic graduated ticks scaled cleanly to active speed limit dial (40 / 60 / 120)
  const step = maxScale <= 40 ? 5 : maxScale <= 60 ? 5 : 10;
  const majorStep = maxScale <= 40 ? 10 : maxScale <= 60 ? 10 : 20;
  for (let v = 0; v <= maxScale; v += step) {
    const f = v / maxScale;
    const a = startAng + sweepAng * f;
    const isMajor = v % majorStep === 0;
    const isRedZone = f >= 0.82;
    const rOut = faceR * 0.87;
    const rIn = faceR * (isMajor ? 0.72 : 0.78);

    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * rIn, Math.sin(a) * rIn);
    ctx.lineTo(Math.cos(a) * rOut, Math.sin(a) * rOut);
    ctx.strokeStyle = isRedZone ? '#f87171' : isMajor ? '#e2e8f0' : 'rgba(148,163,184,0.5)';
    ctx.lineWidth = isMajor ? 2 : 1.1;
    ctx.stroke();

    if (isMajor && r >= 44) {
      const rTxt = faceR * 0.57;
      ctx.fillStyle = isRedZone ? '#fca5a5' : '#94a3b8';
      ctx.font = uiFont(r * 0.17, 700, true);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(v), Math.cos(a) * rTxt, Math.sin(a) * rTxt);
    }
  }

  // Sweeping luminous crimson pointer needle
  const needleAng = startAng + sweepAng * speedFrac;
  ctx.save();
  ctx.rotate(needleAng);
  ctx.beginPath();
  ctx.moveTo(-faceR * 0.14, -2.2);
  ctx.lineTo(faceR * 0.76, -0.7);
  ctx.lineTo(faceR * 0.76, 0.7);
  ctx.lineTo(-faceR * 0.14, 2.2);
  ctx.closePath();
  ctx.fillStyle = '#ef4444';
  ctx.shadowColor = '#ef4444';
  ctx.shadowBlur = 9;
  ctx.fill();
  ctx.restore();

  // Metallic center cap
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.13, 0, Math.PI * 2);
  ctx.fillStyle = '#334155';
  ctx.fill();
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Digital speed readout + unit at bottom center of dial
  ctx.fillStyle = speedFrac >= 0.85 ? '#fb7185' : speedFrac >= 0.6 ? '#fde047' : '#f8fafc';
  ctx.font = uiFont(r * 0.42, 900, true);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(Math.round(speedKmh)), 0, faceR * 0.34);

  ctx.fillStyle = '#64748b';
  ctx.font = uiFont(r * 0.16, 700, true);
  ctx.fillText('KM/H', 0, faceR * 0.6);

  // Active gear micro badge at top center
  const gearCol = gear === 'P' ? '#ef4444' : gear === 'R' ? '#f59e0b' : '#10b981';
  ctx.fillStyle = gearCol;
  ctx.font = uiFont(r * 0.22, 900, true);
  ctx.fillText(gear, 0, -faceR * 0.26);

  // Curved glass cover highlight
  ctx.beginPath();
  ctx.arc(0, 0, faceR * 0.96, -Math.PI * 0.85, -Math.PI * 0.15);
  ctx.strokeStyle = 'rgba(255,255,255,0.16)';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.restore();
}

/**
 * Draw Metallic 3-Tier Speed-Limit Mode Switch (🐢 宝宝慢速30 / 🚗 标准55 / 🏎️ 极速100)
 */
function drawSpeedLimitToggle(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  spec: SpeedLimitSpec,
  compactMode: boolean,
  press: number,
  hovered: boolean
) {
  drawMetallicButton(ctx, x, y, w, h, {
    topColor: spec.topCol,
    bottomColor: spec.botCol,
    borderColor: hovered ? '#ffffff' : spec.borderCol,
    glowColor: spec.glowCol,
    glowBlur: 12,
    chamfer: 8,
    press,
    hovered
  });

  // 3 glowing tier LED indicator pips on left
  const activeTier = spec.id === 'slow' ? 0 : spec.id === 'normal' ? 1 : 2;
  const pipStartX = x + (compactMode ? 9 : 11);
  const pipGap = compactMode ? 6 : 7;
  const pipY = y + h * 0.5;
  for (let i = 0; i < 3; i++) {
    const lit = i <= activeTier;
    ctx.beginPath();
    ctx.arc(pipStartX + i * pipGap, pipY, compactMode ? 2.4 : 2.8, 0, Math.PI * 2);
    ctx.fillStyle = lit ? '#fef08a' : 'rgba(15, 23, 42, 0.55)';
    if (lit) {
      ctx.shadowColor = '#fef08a';
      ctx.shadowBlur = 6;
    }
    ctx.fill();
    ctx.shadowBlur = 0;
  }

  ctx.fillStyle = spec.accentText;
  ctx.font = uiFont(compactMode ? 11 : 12, 900);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(
    compactMode ? spec.mobileLabel : spec.shortLabel,
    pipStartX + pipGap * 3 + (compactMode ? 2 : 5),
    y + h * 0.5 + 0.5
  );
}

/**
 * Draw Mechanical Cruise Control Toggle Switch with Glowing Emerald LED
 */
function drawCruiseToggle(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  active: boolean,
  press: number,
  hovered: boolean
) {
  drawMetallicButton(ctx, x, y, w, h, {
    topColor: active ? '#065f46' : '#1e293b',
    bottomColor: active ? '#022c22' : '#090d16',
    borderColor: active ? '#34d399' : hovered ? '#94a3b8' : '#475569',
    glowColor: active ? 'rgba(16,185,129,0.55)' : 'rgba(0,0,0,0.55)',
    glowBlur: active ? 14 : 8,
    chamfer: 8,
    press,
    hovered,
    carbon: !active
  });

  // Mechanical rocker pill on left
  const swX = x + 9;
  const swY = y + h * 0.5 - 8;
  const swW = 28;
  const swH = 16;
  roundRectPath(ctx, swX, swY, swW, swH, 8);
  ctx.fillStyle = '#020617';
  ctx.fill();
  ctx.strokeStyle = active ? '#34d399' : '#475569';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  // Metallic sliding knob inside toggle
  const knobX = active ? swX + swW - 8 : swX + 8;
  ctx.beginPath();
  ctx.arc(knobX, swY + swH * 0.5, 6, 0, Math.PI * 2);
  ctx.fillStyle = active ? '#34d399' : '#94a3b8';
  if (active) {
    ctx.shadowColor = '#10b981';
    ctx.shadowBlur = 8;
  }
  ctx.fill();
  ctx.shadowBlur = 0;

  // Crisp label
  ctx.fillStyle = active ? '#a7f3d0' : '#e2e8f0';
  ctx.font = uiFont(11.5, 800);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(active ? '巡航中' : '自动巡航', swX + swW + 7, y + h * 0.5 + 0.5);
}

/**
 * Draw Brushed Aluminum Mechanical Shifter Gate [ P | R | D ] with 3D Sliding Leather/Chrome Knob
 */
function drawMechanicalShifter(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  gear: GearMode,
  knobPos: number, // 0=P, 1=R, 2=D
  hovered: boolean
) {
  ctx.save();

  // Outer brushed aluminum console bezel
  ctx.save();
  chamferRectPath(ctx, x, y, w, h, 12);
  ctx.shadowColor = 'rgba(0,0,0,0.75)';
  ctx.shadowBlur = 18;
  ctx.shadowOffsetY = 6;
  const plateGrad = ctx.createLinearGradient(x, y, x, y + h);
  plateGrad.addColorStop(0, '#475569');
  plateGrad.addColorStop(0.18, '#1e293b');
  plateGrad.addColorStop(0.82, '#0f172a');
  plateGrad.addColorStop(1, '#334155');
  ctx.fillStyle = plateGrad;
  ctx.fill();
  ctx.restore();

  // Carbon center inlay
  ctx.save();
  chamferRectPath(ctx, x + 3, y + 3, w - 6, h - 6, 10);
  ctx.clip();
  const pat = getCarbonPattern(ctx);
  if (pat) {
    ctx.fillStyle = pat;
    ctx.fillRect(x, y, w, h);
  }
  ctx.restore();

  // Outer metallic rim
  chamferRectPath(ctx, x, y, w, h, 12);
  ctx.strokeStyle = hovered ? '#cbd5e1' : '#64748b';
  ctx.lineWidth = 1.8;
  ctx.stroke();

  // Corner hex bolts
  [
    [x + 9, y + 9],
    [x + w - 9, y + 9],
    [x + 9, y + h - 9],
    [x + w - 9, y + h - 9]
  ].forEach(([bx, by]) => {
    ctx.beginPath();
    ctx.arc(bx, by, 2.3, 0, Math.PI * 2);
    ctx.fillStyle = '#94a3b8';
    ctx.fill();
  });

  // Recessed metallic sliding rail channel along lower portion
  const slotW = (w - 20) / 3;
  const railX = x + 16;
  const railY = y + h * 0.62;
  const railW = w - 32;
  const railH = 10;
  roundRectPath(ctx, railX, railY - railH * 0.5, railW, railH, 5);
  ctx.fillStyle = '#020617';
  ctx.fill();
  ctx.strokeStyle = '#475569';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  // Backlit Acrylic Gear Plaques: P (Red), R (Orange-Amber), D (Emerald Green)
  const gears: Array<{ code: GearMode; label: string; color: string; glow: string }> = [
    { code: 'P', label: '驻车', color: '#ef4444', glow: 'rgba(239,68,68,0.85)' },
    { code: 'R', label: '倒车', color: '#f59e0b', glow: 'rgba(245,158,11,0.85)' },
    { code: 'D', label: '前进', color: '#10b981', glow: 'rgba(16,185,129,0.85)' }
  ];

  gears.forEach((g, idx) => {
    const sx = x + 10 + idx * slotW + slotW * 0.5;
    const isAct = gear === g.code;

    // Detent notch on rail
    ctx.beginPath();
    ctx.arc(sx, railY, 3.2, 0, Math.PI * 2);
    ctx.fillStyle = isAct ? g.color : '#334155';
    ctx.fill();

    // Glowing gear letter plaque above rail
    ctx.save();
    if (isAct) {
      ctx.shadowColor = g.glow;
      ctx.shadowBlur = 12;
    }
    ctx.fillStyle = isAct ? g.color : '#64748b';
    ctx.font = uiFont(19, 900, true);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(g.code, sx, y + 20);
    ctx.shadowBlur = 0;

    ctx.fillStyle = isAct ? '#f8fafc' : '#475569';
    ctx.font = uiFont(10.5, 800);
    ctx.fillText(g.label, sx, y + 36);
    ctx.restore();
  });

  // 3D Leather & Chrome Shifter Knob riding smoothly along the rail!
  const knobCx = x + 10 + slotW * 0.5 + knobPos * slotW;
  const knobCy = railY;
  const knobW = Math.min(44, slotW * 0.72);
  const knobH = 22;

  const activeCol = gear === 'P' ? '#ef4444' : gear === 'R' ? '#f59e0b' : '#10b981';

  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.85)';
  ctx.shadowBlur = 10;
  ctx.shadowOffsetY = 4;
  roundRectPath(ctx, knobCx - knobW * 0.5, knobCy - knobH * 0.5, knobW, knobH, 8);
  const kGrad = ctx.createLinearGradient(knobCx, knobCy - knobH * 0.5, knobCx, knobCy + knobH * 0.5);
  kGrad.addColorStop(0, '#e2e8f0');
  kGrad.addColorStop(0.28, '#64748b');
  kGrad.addColorStop(0.6, '#1e293b');
  kGrad.addColorStop(1, '#090d16');
  ctx.fillStyle = kGrad;
  ctx.fill();
  ctx.restore();

  // Neon status stripe across the shifter handle top
  roundRectPath(ctx, knobCx - knobW * 0.34, knobCy - 2.5, knobW * 0.68, 5, 2.5);
  ctx.fillStyle = activeCol;
  ctx.shadowColor = activeCol;
  ctx.shadowBlur = 9;
  ctx.fill();
  ctx.shadowBlur = 0;

  roundRectPath(ctx, knobCx - knobW * 0.5, knobCy - knobH * 0.5, knobW, knobH, 8);
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 1.4;
  ctx.stroke();

  ctx.restore();
}

/**
 * Draw Angled Sport Metallic Anti-Slip Brake & Gas Pedals with 3D Compression Depth
 */
function drawSportPedal(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  kind: 'brake' | 'gas',
  depth: number, // 0..1
  gear: GearMode,
  hovered: boolean
) {
  ctx.save();
  const cx = x + w * 0.5;
  const cy = y + h * 0.5;
  const skewX = kind === 'brake' ? -0.09 : -0.07;

  // 3D press compression (shrinks & slides downward along pedal arm)
  const scaleX = 1 - depth * 0.05;
  const scaleY = 1 - depth * 0.09;
  const pushY = depth * 6;

  ctx.translate(cx, cy + pushY);
  ctx.transform(scaleX, 0, skewX, scaleY, 0, 0);
  ctx.translate(-w * 0.5, -h * 0.5);

  const isLockedGas = kind === 'gas' && gear === 'P';
  const isReverseGas = kind === 'gas' && gear === 'R';
  const accent =
    kind === 'brake'
      ? '#ef4444'
      : isLockedGas
        ? '#64748b'
        : isReverseGas
          ? '#f59e0b'
          : '#10b981';

  // Metallic pedal arm behind plate
  ctx.fillStyle = '#334155';
  ctx.fillRect(w * 0.42, -10, w * 0.16, 14);

  // Outer anodized housing + neon underglow
  ctx.save();
  chamferRectPath(ctx, 0, 0, w, h, 10);
  ctx.shadowColor = depth > 0.1 ? accent : 'rgba(0,0,0,0.75)';
  ctx.shadowBlur = depth > 0.1 ? 22 : hovered ? 14 : 10;
  ctx.shadowOffsetY = depth > 0.1 ? 2 : 7;
  const bodyGrad = ctx.createLinearGradient(0, 0, w, h);
  if (kind === 'brake') {
    bodyGrad.addColorStop(0, '#991b1b');
    bodyGrad.addColorStop(0.45, '#450a0a');
    bodyGrad.addColorStop(1, '#1f0909');
  } else if (isLockedGas) {
    bodyGrad.addColorStop(0, '#475569');
    bodyGrad.addColorStop(1, '#1e293b');
  } else if (isReverseGas) {
    bodyGrad.addColorStop(0, '#b45309');
    bodyGrad.addColorStop(0.5, '#451a03');
    bodyGrad.addColorStop(1, '#1c1006');
  } else {
    bodyGrad.addColorStop(0, '#047857');
    bodyGrad.addColorStop(0.48, '#064e3b');
    bodyGrad.addColorStop(1, '#051f19');
  }
  ctx.fillStyle = bodyGrad;
  ctx.fill();
  ctx.restore();

  // Inner brushed aluminum / carbon tread plate
  ctx.save();
  chamferRectPath(ctx, 5, 5, w - 10, h - 10, 7);
  ctx.clip();
  const pat = getCarbonPattern(ctx);
  if (pat) {
    ctx.globalAlpha = 0.55;
    ctx.fillStyle = pat;
    ctx.fillRect(5, 5, w - 10, h - 10);
    ctx.globalAlpha = 1;
  }

  // Anti-slip tread pattern (rubber diamond studs on brake, metallic traction bars on gas)
  if (kind === 'brake') {
    const cols = 4;
    const rows = 4;
    const cellW = (w - 22) / cols;
    const cellH = (h - 40) / rows;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const sx = 11 + (c + 0.5) * cellW;
        const sy = 14 + (r + 0.5) * cellH;
        ctx.beginPath();
        ctx.arc(sx, sy, 3.1, 0, Math.PI * 2);
        ctx.fillStyle = '#090d16';
        ctx.fill();
        ctx.strokeStyle = 'rgba(248, 113, 113, 0.42)';
        ctx.lineWidth = 1;
        ctx.stroke();
      }
    }
  } else {
    const bars = 6;
    const barGap = (h - 44) / bars;
    for (let b = 0; b < bars; b++) {
      const by = 13 + b * barGap;
      roundRectPath(ctx, 11, by, w - 22, 5.5, 2.5);
      const barGrad = ctx.createLinearGradient(11, by, w - 11, by);
      barGrad.addColorStop(0, '#94a3b8');
      barGrad.addColorStop(0.5, '#e2e8f0');
      barGrad.addColorStop(1, '#64748b');
      ctx.fillStyle = isLockedGas ? 'rgba(148,163,184,0.35)' : barGrad;
      ctx.fill();
    }
  }

  // Active neon bottom light strip
  ctx.fillStyle = accent;
  ctx.shadowColor = accent;
  ctx.shadowBlur = depth > 0.1 ? 14 : 6;
  ctx.fillRect(8, h - 29, w - 16, 2.5);
  ctx.shadowBlur = 0;

  // Engraved pedal caption plate
  ctx.fillStyle = '#f8fafc';
  ctx.font = uiFont(12, 900);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const label =
    kind === 'brake'
      ? '刹车减速'
      : isLockedGas
        ? '驻车锁定'
        : isReverseGas
          ? '油门倒车'
          : '油门前进';
  ctx.fillText(label, w * 0.5, h - 15);
  ctx.restore();

  // Metallic outer bevel border
  chamferRectPath(ctx, 0, 0, w, h, 10);
  ctx.strokeStyle = depth > 0.1 ? '#ffffff' : accent;
  ctx.lineWidth = depth > 0.1 ? 2.4 : 1.9;
  ctx.stroke();

  ctx.restore();
}

/**
 * Draw Live HD Rear-View Camera PiP directly onto the 2D HUD Canvas (Zero DOM!):
 * - Automatically expands to HD Large Centered Viewport (46% W × 36% H) when in R gear so 3+ kids clearly see rear bumper & bay lines!
 * - Includes pure Canvas 【缩小 / 放大】 toggle button (and click feed to toggle) between Center Large & Top-Right Mini!
 */
function drawRearViewPipOnCanvas(
  ctx: CanvasRenderingContext2D,
  viewW: number,
  viewH: number,
  isPortrait: boolean,
  anim: UIAnimState,
  hitboxes: CanvasHitbox[]
) {
  const state = useGameStore.getState();
  if (!state.rearViewOpen) return;

  const isExpanded = state.rearViewExpanded;
  const headerH = isExpanded ? 32 : 24;

  let pipW: number;
  let imgH: number;
  let x: number;
  let y: number;

  if (isExpanded) {
    // Large HD Centered Viewport (46% screen width × 36% screen height on landscape; cleanly sized above bottom cockpit controls!)
    pipW = isPortrait
      ? Math.min(viewW - 22, 420)
      : Math.max(380, Math.min(Math.round(viewW * 0.46), 640));
    imgH = isPortrait
      ? Math.min(Math.round(pipW * 0.58), Math.round(viewH * 0.3))
      : Math.max(210, Math.min(Math.round(viewH * 0.36), Math.round(pipW * 0.62)));
    x = Math.round((viewW - pipW) * 0.5);
    y = isPortrait ? 124 : 86;
  } else {
    // Compact Top-Right Corner Mini-PiP
    pipW = isPortrait ? Math.min(200, viewW - 28) : 258;
    imgH = Math.round(pipW * 0.58);
    x = isPortrait ? viewW - pipW - 10 : viewW - pipW - 14;
    y = isPortrait ? 124 : 74;
  }

  const pipH = headerH + imgH;

  // Metallic bezel frame with glowing accent border when expanded
  ctx.save();
  roundRectPath(ctx, x, y, pipW, pipH, isExpanded ? 16 : 12);
  ctx.shadowColor = isExpanded ? 'rgba(14, 165, 233, 0.42)' : 'rgba(0,0,0,0.75)';
  ctx.shadowBlur = isExpanded ? 26 : 18;
  ctx.fillStyle = '#090d16';
  ctx.fill();
  ctx.restore();

  ctx.save();
  roundRectPath(ctx, x, y, pipW, pipH, isExpanded ? 16 : 12);
  ctx.clip();

  // Header strip
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(x, y, pipW, headerH);

  // Blinking REC dot
  if (Math.sin(anim.time * 6) > -0.2) {
    ctx.beginPath();
    ctx.arc(x + 14, y + headerH * 0.5, isExpanded ? 5 : 4, 0, Math.PI * 2);
    ctx.fillStyle = '#ef4444';
    ctx.shadowColor = '#ef4444';
    ctx.shadowBlur = 7;
    ctx.fill();
    ctx.shadowBlur = 0;
  }

  ctx.fillStyle = '#f8fafc';
  ctx.font = uiFont(isExpanded ? 13 : 11, 800);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(
    isExpanded ? 'HD 高清倒车影像 · 动态轨迹辅助' : '倒车影像 · 雷达',
    x + 26,
    y + headerH * 0.5 + 0.5
  );

  const minDist = Math.min(...state.radarDistances);
  const distCol = minDist < 0.8 ? '#ef4444' : minDist < 1.6 ? '#facc15' : '#34d399';
  ctx.fillStyle = distCol;
  ctx.font = uiFont(isExpanded ? 13 : 11, 900, true);
  ctx.textAlign = 'right';
  const btnSz = isExpanded ? 22 : 18;
  const closeX = x + pipW - btnSz - 6;
  const closeY = y + Math.round((headerH - btnSz) * 0.5);
  const sizeBtnX = closeX - btnSz - 6;
  const sizeBtnY = closeY;

  ctx.fillText(
    minDist < 4.4 ? `距障碍 ${minDist.toFixed(1)}m` : '车尾安全',
    sizeBtnX - 10,
    y + headerH * 0.5 + 0.5
  );

  // Pure Canvas 【缩小 / 放大】 Expand/Collapse Toggle Icon Button
  roundRectPath(ctx, sizeBtnX, sizeBtnY, btnSz, btnSz, 5);
  ctx.fillStyle = anim.hoverId === 'pip-resize' ? '#0284c7' : '#1e293b';
  ctx.fill();
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  ctx.save();
  ctx.translate(sizeBtnX + btnSz * 0.5, sizeBtnY + btnSz * 0.5);
  ctx.strokeStyle = '#e0f2fe';
  ctx.lineWidth = 1.7;
  ctx.lineCap = 'round';
  const s = btnSz * 0.28;
  if (isExpanded) {
    // Collapse inward arrows
    ctx.beginPath();
    ctx.moveTo(-s, -s);
    ctx.lineTo(-1, -1);
    ctx.moveTo(s, s);
    ctx.lineTo(1, 1);
    ctx.moveTo(-s * 0.2, -s * 0.9);
    ctx.lineTo(-1, -1);
    ctx.lineTo(-s * 0.9, -s * 0.2);
    ctx.moveTo(s * 0.2, s * 0.9);
    ctx.lineTo(1, 1);
    ctx.lineTo(s * 0.9, s * 0.2);
    ctx.stroke();
  } else {
    // Expand outward corners
    ctx.beginPath();
    ctx.moveTo(-s, -s * 0.2);
    ctx.lineTo(-s, -s);
    ctx.lineTo(-s * 0.2, -s);
    ctx.moveTo(s, s * 0.2);
    ctx.lineTo(s, s);
    ctx.lineTo(s * 0.2, s);
    ctx.stroke();
  }
  ctx.restore();

  hitboxes.push({
    id: 'pip-resize',
    kind: 'button',
    shape: { type: 'rect', x: sizeBtnX - 3, y: sizeBtnY - 3, w: btnSz + 6, h: btnSz + 6 },
    priority: 78,
    cursor: 'pointer',
    onTap: () => {
      soundFX.playButtonClick();
      useGameStore.getState().toggleRearViewExpanded();
    }
  });

  // Close button ✕
  roundRectPath(ctx, closeX, closeY, btnSz, btnSz, 5);
  ctx.fillStyle = '#334155';
  ctx.fill();
  ctx.fillStyle = '#f8fafc';
  ctx.font = uiFont(isExpanded ? 12 : 11, 900);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('✕', closeX + btnSz * 0.5, closeY + btnSz * 0.5 + 0.5);

  hitboxes.push({
    id: 'pip-close',
    kind: 'button',
    shape: { type: 'rect', x: closeX - 3, y: closeY - 3, w: btnSz + 6, h: btnSz + 6 },
    priority: 78,
    cursor: 'pointer',
    onTap: () => {
      soundFX.playButtonClick();
      useGameStore.getState().toggleRearView();
    }
  });

  // Clicking the camera video feed itself also cleanly toggles between Large Centered & Mini Top-Right!
  hitboxes.push({
    id: 'pip-feed-toggle',
    kind: 'button',
    shape: { type: 'rect', x, y: y + headerH, w: pipW, h: imgH },
    priority: 72,
    cursor: 'pointer',
    onTap: () => {
      soundFX.playButtonClick();
      useGameStore.getState().toggleRearViewExpanded();
    }
  });
  // Prevent orbiting when tapping PiP header
  hitboxes.push({
    id: 'pip-shield',
    kind: 'modal_backdrop',
    shape: { type: 'rect', x, y, w: pipW, h: headerH },
    priority: 70
  });

  // Blit live WebGL FBO offscreen rear-view canvas!
  const imgY = y + headerH;
  ctx.fillStyle = '#0b1220';
  ctx.fillRect(x, imgY, pipW, imgH);
  if (vehicleRuntime.rearViewCanvas) {
    try {
      ctx.drawImage(vehicleRuntime.rearViewCanvas, x, imgY, pipW, imgH);
    } catch {
      // Safe fallback if WebGL canvas not ready on first frame
    }
  }

  // Dynamic steering-curved 3-color trajectory lines (scaled to pipW × imgH)
  const sx = pipW / 240;
  const sy = imgH / 150;
  const bend = state.steering * 54;

  ctx.save();
  ctx.translate(x, imgY);
  ctx.scale(sx, sy);
  ctx.lineCap = 'round';

  // Green far zone
  ctx.strokeStyle = '#22c55e';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.moveTo(68 + bend * 0.85, 48);
  ctx.quadraticCurveTo(64 + bend * 0.5, 68, 58 + bend * 0.35, 84);
  ctx.moveTo(172 + bend * 0.85, 48);
  ctx.quadraticCurveTo(176 + bend * 0.5, 68, 182 + bend * 0.35, 84);
  ctx.stroke();

  ctx.setLineDash([6, 4]);
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(68 + bend * 0.85, 48);
  ctx.lineTo(172 + bend * 0.85, 48);
  ctx.stroke();
  ctx.setLineDash([]);

  // Yellow mid zone
  ctx.strokeStyle = '#facc15';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(58 + bend * 0.35, 84);
  ctx.quadraticCurveTo(51 + bend * 0.18, 102, 45 + bend * 0.08, 118);
  ctx.moveTo(182 + bend * 0.35, 84);
  ctx.quadraticCurveTo(189 + bend * 0.18, 102, 195 + bend * 0.08, 118);
  ctx.stroke();
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(58 + bend * 0.35, 84);
  ctx.lineTo(182 + bend * 0.35, 84);
  ctx.stroke();

  // Red danger zone
  ctx.strokeStyle = '#ef4444';
  ctx.lineWidth = 4.5;
  ctx.beginPath();
  ctx.moveTo(45 + bend * 0.08, 118);
  ctx.lineTo(36, 144);
  ctx.moveTo(195 + bend * 0.08, 118);
  ctx.lineTo(204, 144);
  ctx.stroke();
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(45 + bend * 0.08, 118);
  ctx.lineTo(195 + bend * 0.08, 118);
  ctx.stroke();

  ctx.restore();

  // Bottom 3-zone radar proximity bars
  const barW = 42;
  const barGap = 8;
  const barsTotalW = barW * 3 + barGap * 2;
  const barsStartX = x + (pipW - barsTotalW) * 0.5;
  state.radarDistances.forEach((d, idx) => {
    const col = d < 0.8 ? '#ef4444' : d < 1.8 ? '#f59e0b' : '#34d399';
    roundRectPath(ctx, barsStartX + idx * (barW + barGap), y + pipH - 12, barW, 6, 3);
    ctx.fillStyle = col;
    ctx.fill();
  });

  ctx.restore();

  // Crisp metallic outer border
  roundRectPath(ctx, x, y, pipW, pipH, isExpanded ? 16 : 12);
  ctx.strokeStyle = isExpanded ? '#38bdf8' : '#475569';
  ctx.lineWidth = isExpanded ? 2.8 : 2.4;
  ctx.stroke();
}

/**
 * Draw Contextual Interaction Popups (Manual Toll / Energy Station / Service Area Food & Toys) in Pure Canvas 2D
 */
function drawContextualPopupsOnCanvas(
  ctx: CanvasRenderingContext2D,
  viewW: number,
  viewH: number,
  isPortrait: boolean,
  anim: UIAnimState,
  hitboxes: CanvasHitbox[]
) {
  const state = useGameStore.getState();
  const inter = state.activeInteraction;
  if (!inter) return;

  const baseBottom = isPortrait ? 186 : 190;

  if (inter.type === 'toll_manual') {
    const w = Math.min(310, viewW - 28);
    const h = 104;
    const x = (viewW - w) * 0.5;
    const y = viewH - baseBottom - h;

    drawMetallicButton(ctx, x, y, w, h, {
      topColor: '#1e293b',
      bottomColor: '#0b1220',
      borderColor: '#fbbf24',
      glowColor: 'rgba(251,191,36,0.45)',
      glowBlur: 18,
      chamfer: 12,
      carbon: true
    });
    hitboxes.push({
      id: 'popup-toll-bg',
      kind: 'modal_backdrop',
      shape: { type: 'rect', x, y, w, h },
      priority: 80
    });

    ctx.fillStyle = '#fde047';
    ctx.font = uiFont(13, 800);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(inter.label, x + w * 0.5, y + 24);

    const btnId = 'popup-toll-btn';
    const bx = x + 18;
    const by = y + 46;
    const bw = w - 36;
    const bh = 44;
    drawMetallicButton(ctx, bx, by, bw, bh, {
      topColor: '#f59e0b',
      bottomColor: '#ea580c',
      borderColor: '#fef08a',
      glowColor: 'rgba(245,158,11,0.55)',
      chamfer: 9,
      press: anim.pressAnim.get(btnId) ?? 0,
      hovered: anim.hoverId === btnId
    });
    ctx.fillStyle = '#0f172a';
    ctx.font = uiFont(15, 900);
    ctx.fillText(`点击取卡抬杆 (${inter.fee} 金币)`, bx + bw * 0.5, by + bh * 0.5 + 0.5);

    hitboxes.push({
      id: btnId,
      kind: 'button',
      shape: { type: 'rect', x: bx, y: by, w: bw, h: bh },
      priority: 85,
      cursor: 'pointer',
      onTap: () => {
        soundFX.unlock();
        const st = useGameStore.getState();
        const paid = st.spendCoins(inter.fee);
        st.openTollGate(inter.gateId);
        soundFX.playGateRaise();
        soundFX.playCoin();
        voiceGuide.speak('取卡成功！栏杆抬起来啦，快开过去吧！', true);
        st.showToast(
          paid ? `取卡成功 (-${inter.fee} 金币)，栏杆已抬起！` : '爱心免单取卡成功，栏杆已抬起！'
        );
      }
    });
  } else if (inter.type === 'energy_station') {
    const isEV = inter.energyType === 'electric';
    const isFull = state.fuel >= 99.5;
    const fuelPct = Math.min(100, Math.round(state.fuel));
    const w = Math.min(isEV ? 332 : 396, viewW - 24);
    const h = isEV ? 104 : 124;
    const x = (viewW - w) * 0.5;
    const y = viewH - baseBottom - h;

    drawMetallicButton(ctx, x, y, w, h, {
      topColor: '#1e293b',
      bottomColor: '#0b1220',
      borderColor: isFull ? '#64748b' : isEV ? '#34d399' : '#fb923c',
      glowColor: isFull
        ? 'rgba(100,116,139,0.28)'
        : isEV
          ? 'rgba(16,185,129,0.4)'
          : 'rgba(249,115,22,0.4)',
      glowBlur: 18,
      chamfer: 12,
      carbon: true
    });
    hitboxes.push({
      id: 'popup-energy-bg',
      kind: 'modal_backdrop',
      shape: { type: 'rect', x, y, w, h },
      priority: 80
    });

    ctx.fillStyle = isFull ? '#a7f3d0' : '#f8fafc';
    ctx.font = uiFont(13.5, 900);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(
      isFull
        ? isEV
          ? `${inter.label} · 电量已充满 (100%)`
          : `${inter.label} · 油箱已加满 (100%)`
        : isEV
          ? `${inter.label} · 当前电量 ${fuelPct}%`
          : `${inter.label} · 油量 ${fuelPct}% · 请选择油品`,
      x + w * 0.5,
      y + 24
    );

    if (isEV) {
      const btnId = 'popup-energy-btn';
      const bx = x + 18;
      const by = y + 46;
      const bw = w - 36;
      const bh = 44;
      drawMetallicButton(ctx, bx, by, bw, bh, {
        topColor: isFull ? '#334155' : '#10b981',
        bottomColor: isFull ? '#1e293b' : '#047857',
        borderColor: isFull ? '#64748b' : '#a7f3d0',
        chamfer: 9,
        press: isFull ? 0 : anim.pressAnim.get(btnId) ?? 0,
        hovered: !isFull && anim.hoverId === btnId
      });
      if (!isFull) {
        drawFuelOrBoltIcon(ctx, bx + 26, by + bh * 0.5, 9, true);
      }
      ctx.fillStyle = isFull ? '#94a3b8' : '#ffffff';
      ctx.font = uiFont(13.5, 900);
      ctx.fillText(
        isFull ? '✓ 电量已充满 100%，不可继续充电' : '插上充电枪充满 (10金币)',
        isFull ? bx + bw * 0.5 : bx + bw * 0.5 + 10,
        by + bh * 0.5 + 0.5
      );

      hitboxes.push({
        id: btnId,
        kind: 'button',
        shape: { type: 'rect', x: bx, y: by, w: bw, h: bh },
        priority: 85,
        cursor: isFull ? 'default' : 'pointer',
        onTap: () => {
          soundFX.unlock();
          const st = useGameStore.getState();
          if (st.fuel >= 99.5) {
            voiceGuide.speak('电量已经充满啦，不用再充电啦！', false);
            st.showToast('⚡ 电量已充满 100%，不能再继续充电啦！');
            return;
          }
          st.spendCoins(10);
          st.refillFuel(100);
          soundFX.playRefuelTick();
          voiceGuide.speak('闪电充电完成！电量百分百，继续出发吧！', true);
          st.showToast('⚡ 闪电充满 100% 电量！');
        }
      });
    } else {
      // Twin 92# & 95# Gasoline Grade Selection Buttons
      const gap = 10;
      const bw = (w - 32 - gap) * 0.5;
      const bh = 62;
      const by = y + 46;

      // Left: 92# Economic Gasoline (5 coins)
      const b92Id = 'popup-fuel-92';
      const b92X = x + 16;
      drawMetallicButton(ctx, b92X, by, bw, bh, {
        topColor: isFull ? '#334155' : '#059669',
        bottomColor: isFull ? '#1e293b' : '#064e3b',
        borderColor: isFull ? '#64748b' : '#6ee7b7',
        chamfer: 9,
        press: isFull ? 0 : anim.pressAnim.get(b92Id) ?? 0,
        hovered: !isFull && anim.hoverId === b92Id
      });
      ctx.fillStyle = isFull ? '#94a3b8' : '#ffffff';
      ctx.font = uiFont(15, 900, true);
      ctx.fillText(isFull ? '✓ 92# 已加满' : '92# 汽油', b92X + bw * 0.5, by + 20);
      ctx.fillStyle = isFull ? '#64748b' : '#d1fae5';
      ctx.font = uiFont(11, 700);
      ctx.fillText(
        isFull ? '油箱已满 100% · 不可再加' : '经济实惠 · 5 金币加满',
        b92X + bw * 0.5,
        by + 44
      );
      hitboxes.push({
        id: b92Id,
        kind: 'button',
        shape: { type: 'rect', x: b92X, y: by, w: bw, h: bh },
        priority: 85,
        cursor: isFull ? 'default' : 'pointer',
        onTap: () => {
          soundFX.unlock();
          const st = useGameStore.getState();
          if (st.fuel >= 99.5) {
            voiceGuide.speak('油箱已经加满啦，不用再加油啦！', false);
            st.showToast('⛽ 油箱已加满 100%，不能再继续加油啦！');
            return;
          }
          st.spendCoins(5);
          st.refillFuel(100);
          soundFX.playRefuelTick();
          voiceGuide.speak('92号汽油已加满！经济实惠，继续安心出发吧！', true);
          st.showToast('⛽ 已加满 92# 汽油 (-5 金币)！');
        }
      });

      // Right: 95# High-Octane Performance Gasoline (10 coins + 15s Turbo Boost!)
      const b95Id = 'popup-fuel-95';
      const b95X = b92X + bw + gap;
      drawMetallicButton(ctx, b95X, by, bw, bh, {
        topColor: isFull ? '#334155' : '#ea580c',
        bottomColor: isFull ? '#1e293b' : '#9a3412',
        borderColor: isFull ? '#64748b' : '#fde047',
        glowColor: isFull ? undefined : 'rgba(251,191,36,0.45)',
        chamfer: 9,
        press: isFull ? 0 : anim.pressAnim.get(b95Id) ?? 0,
        hovered: !isFull && anim.hoverId === b95Id
      });
      ctx.fillStyle = isFull ? '#94a3b8' : '#fef08a';
      ctx.font = uiFont(15, 900, true);
      ctx.fillText(isFull ? '✓ 95# 已加满' : '95# 汽油 ⚡', b95X + bw * 0.5, by + 20);
      ctx.fillStyle = isFull ? '#64748b' : '#ffedd5';
      ctx.font = uiFont(11, 700);
      ctx.fillText(
        isFull ? '油箱已满 100% · 不可再加' : '10 金币加满 + 加速增益',
        b95X + bw * 0.5,
        by + 44
      );
      hitboxes.push({
        id: b95Id,
        kind: 'button',
        shape: { type: 'rect', x: b95X, y: by, w: bw, h: bh },
        priority: 85,
        cursor: isFull ? 'default' : 'pointer',
        onTap: () => {
          soundFX.unlock();
          const st = useGameStore.getState();
          if (st.fuel >= 99.5) {
            voiceGuide.speak('油箱已经加满啦，不用再加油啦！', false);
            st.showToast('⛽ 油箱已加满 100%，不能再继续加油啦！');
            return;
          }
          st.spendCoins(10);
          st.refillFuel(100);
          st.activateTurboBoost(15);
          soundFX.playRefuelTick();
          soundFX.playCoin();
          voiceGuide.speak('95号高标号汽油加满啦！获得15秒劲享加速增益！', true);
          st.showToast('🔥 已加满 95# 汽油，激活 15 秒动力加速增益！');
        }
      });
    }
  } else if (inter.type === 'service_area') {
    drawToddlerServiceAreaModalOnCanvas(ctx, viewW, viewH, isPortrait, anim, hitboxes, inter);
  }
}

/**
 * Pure Canvas 2D Large Cartoon Vector Illustrations Designed Specifically for 3+ Year Old Kids!
 */
function drawServiceCardIllustration(
  ctx: CanvasRenderingContext2D,
  kind:
    | 'burger'
    | 'fries'
    | 'icecream'
    | 'juice'
    | 'lucky_cat'
    | 'mini_dino'
    | 'ducky'
    | 'police_car'
    | 'carousel'
    | 'slide',
  cx: number,
  cy: number,
  size: number,
  time: number
) {
  ctx.save();
  ctx.translate(cx, cy);
  const r = size * 0.44;
  const bob = Math.sin(time * 3.5) * 2.2;
  ctx.translate(0, bob);

  if (kind === 'burger') {
    ctx.fillStyle = '#d97706';
    roundRectPath(ctx, -r * 0.88, r * 0.28, r * 1.76, r * 0.36, r * 0.16);
    ctx.fill();
    ctx.fillStyle = '#7c2d12';
    roundRectPath(ctx, -r * 0.94, r * 0.04, r * 1.88, r * 0.28, r * 0.14);
    ctx.fill();
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.moveTo(-r * 0.92, r * 0.05);
    ctx.lineTo(r * 0.92, r * 0.05);
    ctx.lineTo(r * 0.35, r * 0.26);
    ctx.lineTo(-r * 0.1, r * 0.12);
    ctx.lineTo(-r * 0.52, r * 0.28);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#22c55e';
    ctx.lineWidth = r * 0.18;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-r * 0.88, -r * 0.06);
    ctx.quadraticCurveTo(-r * 0.45, -r * 0.22, 0, -r * 0.05);
    ctx.quadraticCurveTo(r * 0.45, r * 0.08, r * 0.88, -r * 0.08);
    ctx.stroke();
    ctx.fillStyle = '#ef4444';
    roundRectPath(ctx, -r * 0.78, -r * 0.2, r * 1.56, r * 0.14, r * 0.07);
    ctx.fill();
    ctx.fillStyle = '#f59e0b';
    ctx.beginPath();
    ctx.arc(0, -r * 0.14, r * 0.88, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#fef3c7';
    [
      [-0.4, -0.58],
      [0, -0.68],
      [0.42, -0.56],
      [-0.18, -0.44],
      [0.22, -0.42]
    ].forEach(([sx, sy]) => {
      ctx.beginPath();
      ctx.ellipse(sx * r, sy * r, r * 0.08, r * 0.045, 0.2, 0, Math.PI * 2);
      ctx.fill();
    });
  } else if (kind === 'fries') {
    const cols = ['#fde047', '#facc15', '#eab308', '#fde047', '#facc15', '#fde047'];
    [-0.52, -0.32, -0.12, 0.08, 0.28, 0.48].forEach((fx, i) => {
      ctx.fillStyle = cols[i];
      const h = r * (0.9 + (i % 3) * 0.14);
      roundRectPath(ctx, fx * r - r * 0.09, -h * 0.88, r * 0.18, h, r * 0.05);
      ctx.fill();
    });
    ctx.fillStyle = '#dc2626';
    ctx.beginPath();
    ctx.moveTo(-r * 0.72, -r * 0.08);
    ctx.lineTo(r * 0.72, -r * 0.08);
    ctx.lineTo(r * 0.56, r * 0.82);
    ctx.lineTo(-r * 0.56, r * 0.82);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, r * 0.34, r * 0.24, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 3.5;
    ctx.stroke();
  } else if (kind === 'icecream') {
    ctx.fillStyle = '#d97706';
    ctx.beginPath();
    ctx.moveTo(-r * 0.48, r * 0.02);
    ctx.lineTo(r * 0.48, r * 0.02);
    ctx.lineTo(0, r * 0.96);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#92400e';
    ctx.lineWidth = 1.8;
    ctx.stroke();
    ctx.fillStyle = '#f472b6';
    ctx.beginPath();
    ctx.arc(-r * 0.26, -r * 0.08, r * 0.36, 0, Math.PI * 2);
    ctx.arc(r * 0.26, -r * 0.08, r * 0.36, 0, Math.PI * 2);
    ctx.arc(0, -r * 0.36, r * 0.44, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fbcfe8';
    ctx.beginPath();
    ctx.arc(0, -r * 0.62, r * 0.28, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.arc(0, -r * 0.86, r * 0.15, 0, Math.PI * 2);
    ctx.fill();
    ['#fde047', '#38bdf8', '#4ade80'].forEach((sc, idx) => {
      ctx.fillStyle = sc;
      ctx.fillRect((-0.26 + idx * 0.24) * r, (-0.36 + (idx % 2) * 0.16) * r, r * 0.14, r * 0.06);
    });
  } else if (kind === 'juice') {
    ctx.strokeStyle = '#f43f5e';
    ctx.lineWidth = r * 0.14;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(r * 0.16, r * 0.1);
    ctx.lineTo(r * 0.16, -r * 0.78);
    ctx.lineTo(r * 0.56, -r * 0.94);
    ctx.stroke();
    ctx.fillStyle = '#f97316';
    ctx.beginPath();
    ctx.arc(-r * 0.52, -r * 0.32, r * 0.34, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fde047';
    ctx.beginPath();
    ctx.arc(-r * 0.52, -r * 0.32, r * 0.26, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fb923c';
    ctx.beginPath();
    ctx.moveTo(-r * 0.54, -r * 0.25);
    ctx.lineTo(r * 0.54, -r * 0.25);
    ctx.lineTo(r * 0.42, r * 0.86);
    ctx.lineTo(-r * 0.42, r * 0.86);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#e0f2fe';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.45)';
    ctx.fillRect(-r * 0.34, -r * 0.12, r * 0.12, r * 0.82);
  } else if (kind === 'lucky_cat') {
    ctx.fillStyle = '#fffbeb';
    ctx.beginPath();
    ctx.arc(0, r * 0.28, r * 0.55, 0, Math.PI * 2);
    ctx.arc(0, -r * 0.28, r * 0.48, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-r * 0.44, -r * 0.48);
    ctx.lineTo(-r * 0.26, -r * 0.9);
    ctx.lineTo(-r * 0.06, -r * 0.65);
    ctx.moveTo(r * 0.44, -r * 0.48);
    ctx.lineTo(r * 0.26, -r * 0.9);
    ctx.lineTo(r * 0.06, -r * 0.65);
    ctx.fill();
    ctx.fillStyle = '#dc2626';
    roundRectPath(ctx, -r * 0.42, r * 0.02, r * 0.84, r * 0.18, r * 0.08);
    ctx.fill();
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.arc(0, r * 0.18, r * 0.16, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fffbeb';
    ctx.beginPath();
    ctx.arc(r * 0.56, -r * 0.12 + Math.sin(time * 6) * 3, r * 0.19, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.arc(-r * 0.18, -r * 0.3, r * 0.09, Math.PI, 0);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(r * 0.18, -r * 0.3, r * 0.09, Math.PI, 0);
    ctx.stroke();
  } else if (kind === 'mini_dino') {
    ctx.fillStyle = '#22c55e';
    ctx.beginPath();
    ctx.arc(0, r * 0.26, r * 0.48, 0, Math.PI * 2);
    ctx.fill();
    roundRectPath(ctx, -r * 0.28, -r * 0.68, r * 0.82, r * 0.54, r * 0.24);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-r * 0.35, r * 0.45);
    ctx.lineTo(-r * 0.88, r * 0.24);
    ctx.lineTo(-r * 0.45, r * 0.15);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#facc15';
    [-0.5, -0.2, 0.1].forEach((sy) => {
      ctx.beginPath();
      ctx.arc(-r * 0.36, sy * r, r * 0.12, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(r * 0.22, -r * 0.45, r * 0.14, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(r * 0.25, -r * 0.45, r * 0.08, 0, Math.PI * 2);
    ctx.fill();
  } else if (kind === 'ducky') {
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.ellipse(0, r * 0.32, r * 0.68, r * 0.44, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(r * 0.22, -r * 0.28, r * 0.42, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f97316';
    ctx.beginPath();
    ctx.ellipse(r * 0.68, -r * 0.24, r * 0.24, r * 0.12, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(r * 0.34, -r * 0.36, r * 0.09, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(r * 0.37, -r * 0.39, r * 0.035, 0, Math.PI * 2);
    ctx.fill();
  } else if (kind === 'police_car') {
    ctx.fillStyle = '#111827';
    roundRectPath(ctx, -r * 0.88, -r * 0.06, r * 1.76, r * 0.56, r * 0.18);
    ctx.fill();
    ctx.fillStyle = '#f8fafc';
    roundRectPath(ctx, -r * 0.48, -r * 0.46, r * 0.96, r * 0.46, r * 0.16);
    ctx.fill();
    const blink = Math.sin(time * 10) > 0;
    ctx.fillStyle = blink ? '#ef4444' : '#991b1b';
    ctx.fillRect(-r * 0.22, -r * 0.62, r * 0.22, r * 0.16);
    ctx.fillStyle = blink ? '#1d4ed8' : '#38bdf8';
    ctx.fillRect(0, -r * 0.62, r * 0.22, r * 0.16);
    ctx.fillStyle = '#334155';
    ctx.beginPath();
    ctx.arc(-r * 0.48, r * 0.5, r * 0.24, 0, Math.PI * 2);
    ctx.arc(r * 0.48, r * 0.5, r * 0.24, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#cbd5e1';
    ctx.beginPath();
    ctx.arc(-r * 0.48, r * 0.5, r * 0.11, 0, Math.PI * 2);
    ctx.arc(r * 0.48, r * 0.5, r * 0.11, 0, Math.PI * 2);
    ctx.fill();
  } else if (kind === 'carousel') {
    ctx.fillStyle = '#ec4899';
    ctx.beginPath();
    ctx.moveTo(-r * 0.86, -r * 0.15);
    ctx.lineTo(0, -r * 0.88);
    ctx.lineTo(r * 0.86, -r * 0.15);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#fde047';
    ctx.fillRect(-r * 0.88, -r * 0.18, r * 1.76, r * 0.18);
    ctx.fillStyle = '#f59e0b';
    roundRectPath(ctx, -r * 0.84, r * 0.56, r * 1.68, r * 0.28, r * 0.1);
    ctx.fill();
    [-0.48, 0, 0.48].forEach((hx, i) => {
      const hy = r * 0.2 + Math.sin(time * 5 + i * 1.6) * 5;
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(hx * r, 0);
      ctx.lineTo(hx * r, r * 0.56);
      ctx.stroke();
      ctx.fillStyle = ['#ffffff', '#38bdf8', '#fde047'][i];
      roundRectPath(ctx, hx * r - r * 0.16, hy - r * 0.12, r * 0.32, r * 0.22, r * 0.08);
      ctx.fill();
    });
  } else if (kind === 'slide') {
    ctx.strokeStyle = '#3b82f6';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-r * 0.64, r * 0.78);
    ctx.lineTo(-r * 0.64, -r * 0.45);
    ctx.moveTo(-r * 0.4, r * 0.78);
    ctx.lineTo(-r * 0.4, -r * 0.45);
    ctx.stroke();
    ['#ef4444', '#facc15', '#22c55e', '#38bdf8'].forEach((col, i) => {
      ctx.strokeStyle = col;
      ctx.lineWidth = r * 0.13;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-r * 0.42, -r * 0.42 + i * r * 0.11);
      ctx.quadraticCurveTo(r * 0.1, -r * 0.15 + i * r * 0.11, r * 0.78, r * 0.48 + i * r * 0.09);
      ctx.stroke();
    });
    ctx.fillStyle = '#fde047';
    ctx.beginPath();
    ctx.arc(r * 0.52, -r * 0.58, r * 0.24, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

/**
 * Center-Screen Toddler-Friendly Big-Card Pure Canvas 2D Service Area Complex Modal
 */
function drawToddlerServiceAreaModalOnCanvas(
  ctx: CanvasRenderingContext2D,
  viewW: number,
  viewH: number,
  isPortrait: boolean,
  anim: UIAnimState,
  hitboxes: CanvasHitbox[],
  inter: { type: 'service_area'; areaId: string; label: string; zone?: ServiceAreaZone }
) {
  const state = useGameStore.getState();
  const activeZone: ServiceAreaZone = inter.zone ?? 'food_court';

  const cardCols = activeZone === 'playground' ? 2 : isPortrait ? 2 : 4;
  const cardRows = activeZone === 'playground' ? 1 : isPortrait ? 2 : 1;
  const cardW = activeZone === 'playground' ? (isPortrait ? 142 : 210) : isPortrait ? 142 : 148;
  const cardH = isPortrait ? 152 : 174;
  const gap = isPortrait ? 12 : 16;

  const gridW = cardCols * cardW + (cardCols - 1) * gap;
  const gridH = cardRows * cardH + (cardRows - 1) * gap;
  const panelW = Math.min(viewW - 20, Math.max(gridW + 44, isPortrait ? 320 : 660));
  const headerH = 104;
  const panelH = headerH + gridH + 28;
  const px = (viewW - panelW) * 0.5;
  const py = Math.max(54, (viewH - panelH) * 0.46);

  ctx.save();
  ctx.fillStyle = 'rgba(2, 6, 23, 0.48)';
  ctx.fillRect(0, 0, viewW, viewH);

  hitboxes.push({
    id: 'sa-modal-shield',
    kind: 'modal_backdrop',
    shape: { type: 'rect', x: 0, y: 0, w: viewW, h: viewH },
    priority: 95
  });

  ctx.save();
  roundRectPath(ctx, px, py, panelW, panelH, 24);
  ctx.shadowColor = 'rgba(0, 0, 0, 0.72)';
  ctx.shadowBlur = 32;
  ctx.shadowOffsetY = 10;
  const bgGrad = ctx.createLinearGradient(px, py, px, py + panelH);
  bgGrad.addColorStop(0, '#1e293b');
  bgGrad.addColorStop(1, '#0f172a');
  ctx.fillStyle = bgGrad;
  ctx.fill();
  ctx.restore();

  roundRectPath(ctx, px, py, panelW, panelH, 24);
  ctx.strokeStyle =
    activeZone === 'food_court' ? '#fbbf24' : activeZone === 'supermarket' ? '#38bdf8' : '#f472b6';
  ctx.lineWidth = 3.2;
  ctx.stroke();

  ctx.fillStyle = '#fef08a';
  ctx.font = uiFont(isPortrait ? 17 : 20, 900);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(`✨ ${inter.label}`, px + 22, py + 28);

  const closeR = 18;
  const closeCx = px + panelW - 28;
  const closeCy = py + 28;
  ctx.beginPath();
  ctx.arc(closeCx, closeCy, closeR, 0, Math.PI * 2);
  ctx.fillStyle = '#334155';
  ctx.fill();
  ctx.strokeStyle = '#94a3b8';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = uiFont(16, 900);
  ctx.textAlign = 'center';
  ctx.fillText('✕', closeCx, closeCy + 1);
  hitboxes.push({
    id: 'sa-modal-close',
    kind: 'button',
    shape: { type: 'circle', cx: closeCx, cy: closeCy, radius: closeR + 6 },
    priority: 108,
    cursor: 'pointer',
    onTap: () => {
      soundFX.playButtonClick();
      useGameStore.getState().setActiveInteraction(null);
    }
  });

  const tabSpecs: { id: ServiceAreaZone; label: string; col: string }[] = [
    { id: 'food_court', label: '🍔 美食广场', col: '#f59e0b' },
    { id: 'supermarket', label: '🛒 精品超市', col: '#0ea5e9' },
    { id: 'playground', label: '🎡 儿童乐园', col: '#ec4899' }
  ];
  const tabGap = 8;
  const tabW = (panelW - 44 - tabGap * 2) / 3;
  const tabH = 38;
  const tabY = py + 54;
  tabSpecs.forEach((tab, idx) => {
    const tx = px + 22 + idx * (tabW + tabGap);
    const isAct = activeZone === tab.id;
    roundRectPath(ctx, tx, tabY, tabW, tabH, 12);
    ctx.fillStyle = isAct ? tab.col : 'rgba(51, 65, 85, 0.72)';
    ctx.fill();
    ctx.strokeStyle = isAct ? '#ffffff' : 'rgba(148,163,184,0.4)';
    ctx.lineWidth = isAct ? 2.2 : 1.2;
    ctx.stroke();
    ctx.fillStyle = isAct ? '#0f172a' : '#e2e8f0';
    ctx.font = uiFont(isPortrait ? 12.5 : 14.5, 900);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(tab.label, tx + tabW * 0.5, tabY + tabH * 0.5 + 0.5);
    hitboxes.push({
      id: `sa-tab-${tab.id}`,
      kind: 'button',
      shape: { type: 'rect', x: tx, y: tabY, w: tabW, h: tabH },
      priority: 105,
      cursor: 'pointer',
      onTap: () => {
        soundFX.playButtonClick();
        useGameStore.getState().setActiveInteraction({ ...inter, zone: tab.id });
      }
    });
  });

  type BigCardItem = {
    id: string;
    icon:
      | 'burger'
      | 'fries'
      | 'icecream'
      | 'juice'
      | 'lucky_cat'
      | 'mini_dino'
      | 'ducky'
      | 'police_car'
      | 'carousel'
      | 'slide';
    title: string;
    badge: string;
    accent: string;
    bgTop: string;
    bgBot: string;
    onSelect: () => void;
  };

  let cards: BigCardItem[] = [];
  if (activeZone === 'food_court') {
    cards = [
      {
        id: 'sa-food-burger',
        icon: 'burger',
        title: '美味汉堡',
        badge: '🪙 10 · 活力满',
        accent: '#fbbf24',
        bgTop: '#451a03',
        bgBot: '#1c0a00',
        onSelect: () => {
          const st = useGameStore.getState();
          st.spendCoins(10);
          st.refillEnergy(70);
          soundFX.playCoin();
          soundFX.playSuccessFanfare();
          st.setServiceAreaPhase('walking_in', 'burger');
          voiceGuide.speak('买一个美味大汉堡，活力满满！', true);
          st.showToast('🍔 吃下美味大汉堡，活力满满！');
        }
      },
      {
        id: 'sa-food-fries',
        icon: 'fries',
        title: '黄金薯条',
        badge: '🪙 8 · 活力满',
        accent: '#f97316',
        bgTop: '#431407',
        bgBot: '#1c0a00',
        onSelect: () => {
          const st = useGameStore.getState();
          st.spendCoins(8);
          st.refillEnergy(55);
          soundFX.playCoin();
          soundFX.playSuccessFanfare();
          st.setServiceAreaPhase('walking_in', 'burger');
          voiceGuide.speak('来一份黄金脆薯条，活力满满！', true);
          st.showToast('🍟 酥脆黄金薯条，活力满满！');
        }
      },
      {
        id: 'sa-food-icecream',
        icon: 'icecream',
        title: '草莓冰淇淋',
        badge: '🪙 8 · 甜滋滋',
        accent: '#f472b6',
        bgTop: '#500724',
        bgBot: '#21030f',
        onSelect: () => {
          const st = useGameStore.getState();
          st.spendCoins(8);
          st.refillEnergy(50);
          soundFX.playCoin();
          soundFX.playSuccessFanfare();
          st.setServiceAreaPhase('walking_in', 'icecream');
          voiceGuide.speak('吃一个草莓冰淇淋，甜甜蜜蜜！', true);
          st.showToast('🍦 草莓冰淇淋，甜甜蜜蜜！');
        }
      },
      {
        id: 'sa-food-juice',
        icon: 'juice',
        title: '鲜榨橙汁',
        badge: '🪙 8 · 补能量',
        accent: '#fb923c',
        bgTop: '#3b1c06',
        bgBot: '#180c02',
        onSelect: () => {
          const st = useGameStore.getState();
          st.spendCoins(8);
          st.refillEnergy(60);
          soundFX.playCoin();
          soundFX.playSuccessFanfare();
          st.setServiceAreaPhase('walking_in', 'juice');
          voiceGuide.speak('喝一杯鲜榨大橙汁，活力满满！', true);
          st.showToast('🍊 鲜榨大橙汁，活力满满！');
        }
      }
    ];
  } else if (activeZone === 'supermarket') {
    const toyMap: Array<{
      id: 'lucky_cat' | 'mini_dino' | 'ducky' | 'police_car';
      title: string;
      price: number;
      accent: string;
      voice: string;
    }> = [
      { id: 'lucky_cat', title: '招财猫', price: 15, accent: '#fbbf24', voice: '招财小猫咪摆在车里啦，好可爱！' },
      { id: 'mini_dino', title: '小恐龙', price: 18, accent: '#4ade80', voice: '绿色小恐龙摆在车里啦，太酷啦！' },
      { id: 'ducky', title: '小黄鸭', price: 12, accent: '#fde047', voice: '摇摆小黄鸭摆在车里啦，嘎嘎嘎！' },
      { id: 'police_car', title: '警车模型', price: 20, accent: '#38bdf8', voice: '帅气小警车摆在车里啦，出发吧！' }
    ];
    cards = toyMap.map((t) => {
      const owned = state.ownedDashToys.includes(t.id);
      const eq = state.selectedDashToy === t.id;
      return {
        id: `sa-toy-${t.id}`,
        icon: t.id,
        title: t.title,
        badge: eq ? '✅ 已摆在车里' : owned ? '点击摆上车' : `🪙 ${t.price} 金币`,
        accent: eq ? '#34d399' : t.accent,
        bgTop: eq ? '#064e3b' : '#172554',
        bgBot: eq ? '#022c22' : '#091026',
        onSelect: () => {
          const st = useGameStore.getState();
          const ok = st.buyOrSelectDashToy(t.id, t.price);
          if (ok) {
            soundFX.playCoin();
            soundFX.playAlphabetSuccess();
            voiceGuide.speak(t.voice, true);
            st.showToast(`🎁 ${t.title}已摆在中控台啦！（切换车内视角可见）`);
          } else {
            st.showToast('金币还差一点点，通关即可赚取金币哦！');
          }
        }
      };
    });
  } else {
    cards = [
      {
        id: 'sa-play-carousel',
        icon: 'carousel',
        title: '坐旋转木马',
        badge: '✨ 免费玩 · +10金币',
        accent: '#f472b6',
        bgTop: '#4a044e',
        bgBot: '#1f0324',
        onSelect: () => {
          const st = useGameStore.getState();
          st.refillEnergy(40);
          st.addCoins(10);
          soundFX.playSuccessFanfare();
          soundFX.startCarouselMusic();
          st.setServiceAreaPhase('eating', 'carousel');
          voiceGuide.speak('哇！坐上旋转木马转圈圈，真开心！', true);
          st.showToast('🎠 坐旋转木马转圈圈，开心 +10 金币！');
        }
      },
      {
        id: 'sa-play-slide',
        icon: 'slide',
        title: '玩彩虹滑梯',
        badge: '✨ 免费玩 · +10金币',
        accent: '#38bdf8',
        bgTop: '#0c4a6e',
        bgBot: '#062033',
        onSelect: () => {
          const st = useGameStore.getState();
          st.refillEnergy(40);
          st.addCoins(10);
          soundFX.playSuccessFanfare();
          st.setServiceAreaPhase('eating', 'slide');
          voiceGuide.speak('咻！玩彩虹滑梯滑下来，太好玩啦！', true);
          st.showToast('🌈 咻——玩彩虹滑梯，开心 +10 金币！');
        }
      }
    ];
  }

  const startX = px + (panelW - gridW) * 0.5;
  const startY = py + headerH;
  cards.forEach((card, idx) => {
    const col = idx % cardCols;
    const row = Math.floor(idx / cardCols);
    const cx = startX + col * (cardW + gap);
    const cy = startY + row * (cardH + gap);
    const hovered = anim.hoverId === card.id;
    const press = anim.pressAnim.get(card.id) ?? 0;
    const lift = hovered ? -4 : 0;

    ctx.save();
    ctx.translate(0, lift + press * 3);
    roundRectPath(ctx, cx, cy, cardW, cardH, 18);
    ctx.shadowColor = hovered ? card.accent : 'rgba(0,0,0,0.5)';
    ctx.shadowBlur = hovered ? 20 : 10;
    const cGrad = ctx.createLinearGradient(cx, cy, cx, cy + cardH);
    cGrad.addColorStop(0, card.bgTop);
    cGrad.addColorStop(1, card.bgBot);
    ctx.fillStyle = cGrad;
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = hovered ? '#ffffff' : card.accent;
    ctx.lineWidth = hovered ? 3 : 2.2;
    ctx.stroke();

    drawServiceCardIllustration(
      ctx,
      card.icon,
      cx + cardW * 0.5,
      cy + cardH * 0.36,
      Math.min(cardW, cardH) * 0.62,
      anim.time + idx * 0.8
    );

    ctx.fillStyle = '#ffffff';
    ctx.font = uiFont(isPortrait ? 15 : 17, 900);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(card.title, cx + cardW * 0.5, cy + cardH - 42);

    const bw = cardW - 22;
    roundRectPath(ctx, cx + 11, cy + cardH - 28, bw, 20, 10);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.82)';
    ctx.fill();
    ctx.fillStyle = '#fde047';
    ctx.font = uiFont(11, 800);
    ctx.fillText(card.badge, cx + cardW * 0.5, cy + cardH - 17.5);
    ctx.restore();

    hitboxes.push({
      id: card.id,
      kind: 'button',
      shape: { type: 'rect', x: cx, y: cy, w: cardW, h: cardH },
      priority: 106,
      cursor: 'pointer',
      onTap: () => {
        soundFX.unlock();
        card.onSelect();
      }
    });
  });

  ctx.restore();
}

/**
 * Subtle Rain Atmospheric Edge-Droplet Overlay (ZERO 2D fake wipers on HUD! Wiping is performed by the real 3D car windshield wipers!)
 */
function drawRainWindshieldOverlayOnCanvas(
  ctx: CanvasRenderingContext2D,
  viewW: number,
  viewH: number,
  anim: UIAnimState
) {
  const state = useGameStore.getState();
  const isRain = state.weather === 'light_rain' || state.weather === 'heavy_rain';
  if (!isRain || vehicleRuntime.inTunnel || state.playerControlMode !== 'driving') return;

  const heavy = state.weather === 'heavy_rain';
  const dropCount = heavy ? 42 : 22;

  ctx.save();
  for (let i = 0; i < dropCount; i++) {
    const seedX = Math.sin(i * 127.1 + 31.7) * 43758.5453;
    const fx = seedX - Math.floor(seedX);
    const seedY = Math.sin(i * 269.5 + 11.3) * 43758.5453;
    const baseFy = seedY - Math.floor(seedY);
    const fallSpeed = (heavy ? 0.12 : 0.065) * (0.7 + (i % 4) * 0.25);
    const fy = (baseFy + anim.time * fallSpeed) % 1;

    const x = fx * viewW;
    const y = fy * viewH * 0.72;
    const distFromCenter = Math.hypot((x - viewW * 0.5) / (viewW * 0.5), (y - viewH * 0.45) / (viewH * 0.5));
    if (distFromCenter < (heavy ? 0.45 : 0.6)) continue;

    // When real 3D wipers are running, droplets cleanly clear away!
    const alpha = state.wipersActive ? 0.08 : heavy ? 0.44 : 0.3;
    const r = (heavy ? 4.0 : 3.0) + (i % 3) * 1.3;

    ctx.beginPath();
    ctx.ellipse(x, y, r * 0.78, r * 1.32, 0, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(186, 230, 253, ${alpha})`;
    ctx.fill();
    ctx.beginPath();
    ctx.arc(x - r * 0.22, y - r * 0.3, r * 0.25, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(255, 255, 255, ${alpha * 1.25})`;
    ctx.fill();
  }
  ctx.restore();
}

/**
 * Draw AAA Level-Completed Celebration Modal with Confetti & 3 Sculpted Golden Stars in Pure Canvas 2D
 */
function drawVictoryModalOnCanvas(
  ctx: CanvasRenderingContext2D,
  viewW: number,
  viewH: number,
  anim: UIAnimState,
  hitboxes: CanvasHitbox[]
) {
  const state = useGameStore.getState();
  if (!state.levelCompleted) return;
  const level = getLevelById(state.currentLevelId);

  // Fullscreen dark backdrop blocking 3D clicks
  ctx.fillStyle = 'rgba(2, 6, 23, 0.72)';
  ctx.fillRect(0, 0, viewW, viewH);
  hitboxes.push({
    id: 'victory-backdrop',
    kind: 'modal_backdrop',
    shape: { type: 'rect', x: 0, y: 0, w: viewW, h: viewH },
    priority: 90
  });

  // Celebratory animated confetti
  anim.confetti.forEach((p) => {
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.rot);
    ctx.fillStyle = p.color;
    ctx.fillRect(-p.size * 0.5, -p.size * 0.3, p.size, p.size * 0.6);
    ctx.restore();
  });

  const mw = Math.min(410, viewW - 28);
  const mh = 340;
  const mx = (viewW - mw) * 0.5;
  const my = (viewH - mh) * 0.5;

  drawMetallicButton(ctx, mx, my, mw, mh, {
    topColor: '#16233d',
    bottomColor: '#070d1c',
    borderColor: '#fbbf24',
    glowColor: 'rgba(251, 191, 36, 0.45)',
    glowBlur: 28,
    chamfer: 18,
    carbon: true
  });

  // 3 Giant Sculpted Golden Stars at top
  drawStarRating(ctx, mx + mw * 0.5 - 48, my + 48, 20, 3);

  ctx.fillStyle = '#fef08a';
  ctx.font = uiFont(26, 900);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('完美停车通关！', mx + mw * 0.5, my + 98);

  ctx.fillStyle = '#cbd5e1';
  ctx.font = uiFont(13.5, 700);
  ctx.fillText(`${level.title} (${level.id} / ${TOTAL_LEVELS})`, mx + mw * 0.5, my + 128);

  // Reward coin showcase pill
  const rw = 216;
  const rh = 44;
  const rx = mx + (mw - rw) * 0.5;
  const ry = my + 150;
  drawMetallicButton(ctx, rx, ry, rw, rh, {
    topColor: '#452b09',
    bottomColor: '#1f1305',
    borderColor: '#f59e0b',
    chamfer: 10
  });
  draw3DCoinIcon(ctx, rx + 30, ry + rh * 0.5, 13, anim.time);
  ctx.fillStyle = '#fde047';
  ctx.font = uiFont(18, 900, true);
  ctx.textAlign = 'left';
  ctx.fillText(`奖励 +${state.lastRewardCoins} 金币`, rx + 52, ry + rh * 0.5 + 1);

  // Primary Next Level CTA
  if (state.currentLevelId < TOTAL_LEVELS) {
    const nextId = 'victory-next-btn';
    const nx = mx + 24;
    const ny = my + 214;
    const nw = mw - 48;
    const nh = 48;
    drawMetallicButton(ctx, nx, ny, nw, nh, {
      topColor: '#10b981',
      bottomColor: '#047857',
      borderColor: '#6ee7b7',
      glowColor: 'rgba(16,185,129,0.55)',
      glowBlur: 18,
      chamfer: 10,
      press: anim.pressAnim.get(nextId) ?? 0,
      hovered: anim.hoverId === nextId
    });
    ctx.fillStyle = '#ffffff';
    ctx.font = uiFont(16, 900);
    ctx.textAlign = 'center';
    ctx.fillText(`▶ 挑战第 ${state.currentLevelId + 1} 关`, nx + nw * 0.5, ny + nh * 0.5 + 0.5);

    hitboxes.push({
      id: nextId,
      kind: 'button',
      shape: { type: 'rect', x: nx, y: ny, w: nw, h: nh },
      priority: 95,
      cursor: 'pointer',
      onTap: () => {
        soundFX.playButtonClick();
        useGameStore.getState().startLevel(state.currentLevelId + 1);
      }
    });
  }

  // Secondary Row: Replay + Return to 100 Levels
  const secY = my + 274;
  const secH = 42;
  const secW = (mw - 58) * 0.5;

  const repId = 'victory-replay-btn';
  drawMetallicButton(ctx, mx + 24, secY, secW, secH, {
    topColor: '#334155',
    bottomColor: '#1e293b',
    borderColor: '#64748b',
    chamfer: 9,
    press: anim.pressAnim.get(repId) ?? 0,
    hovered: anim.hoverId === repId
  });
  ctx.fillStyle = '#f8fafc';
  ctx.font = uiFont(13.5, 800);
  ctx.textAlign = 'center';
  ctx.fillText('再玩一次', mx + 24 + secW * 0.5, secY + secH * 0.5 + 0.5);
  hitboxes.push({
    id: repId,
    kind: 'button',
    shape: { type: 'rect', x: mx + 24, y: secY, w: secW, h: secH },
    priority: 95,
    cursor: 'pointer',
    onTap: () => {
      soundFX.playButtonClick();
      useGameStore.getState().restartLevel();
    }
  });

  const menuId = 'victory-menu-btn';
  const menuX = mx + 34 + secW;
  drawMetallicButton(ctx, menuX, secY, secW, secH, {
    topColor: '#334155',
    bottomColor: '#1e293b',
    borderColor: '#38bdf8',
    chamfer: 9,
    press: anim.pressAnim.get(menuId) ?? 0,
    hovered: anim.hoverId === menuId
  });
  ctx.fillStyle = '#e0f2fe';
  ctx.font = uiFont(13.5, 800);
  ctx.fillText('返回 100 关列表', menuX + secW * 0.5, secY + secH * 0.5 + 0.5);
  hitboxes.push({
    id: menuId,
    kind: 'button',
    shape: { type: 'rect', x: menuX, y: secY, w: secW, h: secH },
    priority: 95,
    cursor: 'pointer',
    onTap: () => {
      soundFX.playButtonClick();
      useGameStore.getState().goToMenu();
    }
  });
}

/**
 * Draw AAA Pure Canvas 2D 360° Omnidirectional Virtual Joystick (for Walking Exploration Mode)
 */
function drawWalkingVirtualJoystick(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  outerR: number,
  inputX: number,
  inputY: number,
  active: boolean,
  hovered: boolean
) {
  ctx.save();
  ctx.translate(cx, cy);

  // Outer ambient drop shadow & titanium ring
  ctx.save();
  ctx.shadowColor = active
    ? 'rgba(56, 189, 248, 0.52)'
    : hovered
      ? 'rgba(56, 189, 248, 0.28)'
      : 'rgba(0, 0, 0, 0.72)';
  ctx.shadowBlur = active ? 22 : 14;
  ctx.beginPath();
  ctx.arc(0, 0, outerR, 0, Math.PI * 2);
  const baseGrad = ctx.createRadialGradient(-outerR * 0.2, -outerR * 0.2, outerR * 0.1, 0, 0, outerR);
  baseGrad.addColorStop(0, 'rgba(30, 41, 59, 0.76)');
  baseGrad.addColorStop(0.75, 'rgba(15, 23, 42, 0.84)');
  baseGrad.addColorStop(1, 'rgba(2, 6, 23, 0.92)');
  ctx.fillStyle = baseGrad;
  ctx.fill();
  ctx.restore();

  // Outer machined rim
  ctx.beginPath();
  ctx.arc(0, 0, outerR, 0, Math.PI * 2);
  ctx.strokeStyle = active ? '#38bdf8' : hovered ? '#94a3b8' : '#475569';
  ctx.lineWidth = 2.6;
  ctx.stroke();

  // Inner concentric guide ring
  ctx.beginPath();
  ctx.arc(0, 0, outerR * 0.56, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.22)';
  ctx.lineWidth = 1.4;
  ctx.setLineDash([5, 5]);
  ctx.stroke();
  ctx.setLineDash([]);

  // 4 Directional compass chevrons (N/E/S/W)
  const chevDist = outerR * 0.78;
  [
    { a: -Math.PI / 2, lit: inputY > 0.35 },
    { a: 0, lit: inputX > 0.35 },
    { a: Math.PI / 2, lit: inputY < -0.35 },
    { a: Math.PI, lit: inputX < -0.35 }
  ].forEach(({ a, lit }) => {
    ctx.save();
    ctx.rotate(a);
    ctx.fillStyle = lit ? '#38bdf8' : 'rgba(148, 163, 184, 0.45)';
    ctx.beginPath();
    ctx.moveTo(chevDist + 7, 0);
    ctx.lineTo(chevDist - 3, -5.5);
    ctx.lineTo(chevDist - 3, 5.5);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  });

  // Compute clamped thumb position (inputY > 0 means UP => negative canvas Y)
  const maxTravel = outerR * 0.54;
  const mag = Math.min(1, Math.hypot(inputX, inputY));
  const thumbX = inputX * maxTravel;
  const thumbY = -inputY * maxTravel;

  // Directional glowing vector beam when pushed
  if (mag > 0.08) {
    const beamGrad = ctx.createLinearGradient(0, 0, thumbX, thumbY);
    beamGrad.addColorStop(0, 'rgba(56, 189, 248, 0.05)');
    beamGrad.addColorStop(1, 'rgba(56, 189, 248, 0.55)');
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(thumbX, thumbY);
    ctx.strokeStyle = beamGrad;
    ctx.lineWidth = outerR * 0.22;
    ctx.lineCap = 'round';
    ctx.stroke();
  }

  // Tactile 3D Metallic Thumb Cap
  const thumbR = outerR * 0.38;
  ctx.save();
  ctx.translate(thumbX, thumbY);
  ctx.shadowColor = active ? 'rgba(56, 189, 248, 0.65)' : 'rgba(0,0,0,0.75)';
  ctx.shadowBlur = active ? 16 : 10;
  ctx.shadowOffsetY = 3;
  const capGrad = ctx.createRadialGradient(-thumbR * 0.3, -thumbR * 0.3, thumbR * 0.1, 0, 0, thumbR);
  capGrad.addColorStop(0, active ? '#7dd3fc' : '#64748b');
  capGrad.addColorStop(0.55, active ? '#0284c7' : '#334155');
  capGrad.addColorStop(1, active ? '#0c4a6e' : '#0f172a');
  ctx.beginPath();
  ctx.arc(0, 0, thumbR, 0, Math.PI * 2);
  ctx.fillStyle = capGrad;
  ctx.fill();
  ctx.restore();

  // Thumb metallic inner bezel & grip dots
  ctx.beginPath();
  ctx.arc(thumbX, thumbY, thumbR, 0, Math.PI * 2);
  ctx.strokeStyle = active ? '#bae6fd' : '#94a3b8';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(thumbX, thumbY, thumbR * 0.45, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(255,255,255,0.28)';
  ctx.lineWidth = 1.4;
  ctx.stroke();

  // Subtle bottom caption
  ctx.fillStyle = active ? '#7dd3fc' : '#94a3b8';
  ctx.font = uiFont(10.5, 800);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(mag > 0.9 ? '疾跑中' : '360° 步行', 0, outerR + 13);

  ctx.restore();
}

/**
 * Draw Sculpted Circular Metallic Action Button for Walking Mode (Enter Car / Sprint / Jump / Interact)
 */
function drawCircularWalkActionButton(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  icon: TopIconType,
  label: string,
  sublabel: string | undefined,
  opts: {
    topCol: string;
    botCol: string;
    borderCol: string;
    glowCol?: string;
    press: number;
    hovered: boolean;
    pulse?: boolean;
    dimmed?: boolean;
    time: number;
  }
) {
  ctx.save();
  ctx.translate(cx, cy + opts.press * 2.5);
  const scale = 1 - opts.press * 0.08;
  ctx.scale(scale, scale);

  if (opts.pulse) {
    const p = 0.5 + 0.5 * Math.sin(opts.time * 5.2);
    ctx.beginPath();
    ctx.arc(0, 0, r + 4 + p * 6, 0, Math.PI * 2);
    ctx.strokeStyle = opts.borderCol;
    ctx.globalAlpha = 0.48 - p * 0.34;
    ctx.lineWidth = 2.6;
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  ctx.save();
  ctx.shadowColor = opts.glowCol ?? 'rgba(0,0,0,0.72)';
  ctx.shadowBlur = opts.glowCol ? 18 : 12;
  ctx.shadowOffsetY = 4;
  const grad = ctx.createLinearGradient(0, -r, 0, r);
  grad.addColorStop(0, opts.topCol);
  grad.addColorStop(1, opts.botCol);
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fillStyle = grad;
  ctx.globalAlpha = opts.dimmed ? 0.65 : 1;
  ctx.fill();
  ctx.restore();

  // Metallic outer ring
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.strokeStyle = opts.hovered ? '#ffffff' : opts.borderCol;
  ctx.lineWidth = 2.2;
  ctx.stroke();

  // Top gloss reflection crescent
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.88, -Math.PI * 0.82, -Math.PI * 0.18);
  ctx.strokeStyle = 'rgba(255,255,255,0.28)';
  ctx.lineWidth = 2.4;
  ctx.lineCap = 'round';
  ctx.stroke();

  // Crisp vector icon + label
  const iconOffsetY = sublabel ? -r * 0.28 : -r * 0.18;
  drawTopActionIcon(ctx, icon, 0, iconOffsetY, r * 0.33, opts.time, !opts.dimmed);

  ctx.fillStyle = opts.dimmed ? '#cbd5e1' : '#ffffff';
  ctx.font = uiFont(r >= 38 ? 13 : 11.5, 900);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, 0, sublabel ? r * 0.24 : r * 0.42);

  if (sublabel) {
    ctx.fillStyle = opts.dimmed ? '#94a3b8' : '#fef08a';
    ctx.font = uiFont(9.5, 800, true);
    ctx.fillText(sublabel, 0, r * 0.56);
  }

  ctx.restore();
}

/**
 * Master Pure Canvas 2D Driving HUD Renderer (Landscape & Portrait)
 */
export function renderCanvasHUD(
  ctx: CanvasRenderingContext2D,
  viewW: number,
  viewH: number,
  anim: UIAnimState,
  hitboxes: CanvasHitbox[]
) {
  const state = useGameStore.getState();
  const level = getLevelById(state.currentLevelId);
  const vehicle = VEHICLES_CONFIG[state.selectedVehicle ?? level.vehicleId];
  const isEV = vehicle.energyType === 'electric';
  const isPortrait = viewH > viewW;
  const compact = viewW < 760;

  // ==================== 1. TOP STATUS & ACTION BAR ====================
  const pad = isPortrait ? 8 : compact ? 10 : 14;
  const topY = pad;
  const btnH = isPortrait ? 34 : compact ? 36 : 40;
  const topGap = isPortrait ? 5 : 7;

  // --- Top-Left Status Cluster ---
  let curX = pad;

  // Home button
  const homeId = 'hud-home';
  drawMetallicButton(ctx, curX, topY, btnH, btnH, {
    topColor: '#0284c7',
    bottomColor: '#0369a1',
    borderColor: '#7dd3fc',
    chamfer: 8,
    press: anim.pressAnim.get(homeId) ?? 0,
    hovered: anim.hoverId === homeId
  });
  drawTopActionIcon(ctx, 'home', curX + btnH * 0.5, topY + btnH * 0.5, btnH * 0.28);
  hitboxes.push({
    id: homeId,
    kind: 'button',
    shape: { type: 'rect', x: curX, y: topY, w: btnH, h: btnH },
    priority: 40,
    cursor: 'pointer',
    onTap: () => {
      soundFX.playButtonClick();
      useGameStore.getState().goToMenu();
    }
  });
  curX += btnH + topGap;

  // 3D Gold Coin Counter Badge
  const coinW = isPortrait ? 64 : compact ? 74 : 88;
  drawMetallicButton(ctx, curX, topY, coinW, btnH, {
    topColor: '#2d210f',
    bottomColor: '#120d06',
    borderColor: '#f59e0b',
    glowColor: 'rgba(245,158,11,0.28)',
    chamfer: 8
  });
  draw3DCoinIcon(ctx, curX + (isPortrait ? 15 : 18), topY + btnH * 0.5, isPortrait ? 8.5 : 9.5, anim.time);
  ctx.fillStyle = '#fde047';
  ctx.font = uiFont(isPortrait ? 13 : compact ? 14 : 15, 900, true);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(state.coins), curX + (isPortrait ? 28 : 33), topY + btnH * 0.5 + 1);
  curX += coinW + topGap;

  // Realistic Fuel / Battery Segmented Gauge Badge
  const fuelW = isPortrait ? 84 : compact ? 92 : 124;
  drawMetallicButton(ctx, curX, topY, fuelW, btnH, {
    topColor: '#162033',
    bottomColor: '#090e1a',
    borderColor: state.fuel < 20 ? '#ef4444' : isEV ? '#34d399' : '#fb923c',
    chamfer: 8,
    carbon: true
  });
  drawFuelOrBoltIcon(ctx, curX + (isPortrait ? 14 : 16), topY + btnH * 0.5, isPortrait ? 7.5 : 8.5, isEV);
  const barX = curX + (isPortrait ? 25 : 29);
  const barW = fuelW - (isPortrait ? 56 : compact ? 60 : 68);
  const barY = topY + btnH * 0.5 - 5;
  roundRectPath(ctx, barX, barY, barW, 10, 4);
  ctx.fillStyle = '#020617';
  ctx.fill();
  const fFrac = Math.max(0, Math.min(1, state.fuel / 100));
  if (fFrac > 0) {
    roundRectPath(ctx, barX + 1, barY + 1, Math.max(4, (barW - 2) * fFrac), 8, 3);
    ctx.fillStyle = state.fuel < 20 ? '#ef4444' : isEV ? '#10b981' : '#f97316';
    ctx.fill();
  }
  ctx.fillStyle = '#f8fafc';
  ctx.font = uiFont(isPortrait ? 10 : 11, 800, true);
  ctx.textAlign = 'right';
  ctx.fillText(`${Math.round(state.fuel)}%`, curX + fuelW - 6, topY + btnH * 0.5 + 0.5);
  curX += fuelW + topGap;

  // Circular Vitality Ring Gauge Badge (only when screen is wide enough to avoid top-row crowding)
  if (!isPortrait && (!compact || viewW >= 440)) {
    const vitW = compact ? 42 : 48;
    drawMetallicButton(ctx, curX, topY, vitW, btnH, {
      topColor: '#1d1830',
      bottomColor: '#0b0a17',
      borderColor: '#f472b6',
      chamfer: 8
    });
    drawVitalityRing(ctx, curX + vitW * 0.5, topY + btnH * 0.5, btnH * 0.34, state.energy);
    curX += vitW + topGap;
  }

  // Mini Glowing 3-Lamp Traffic Light + Live LED Countdown Indicator (when level has traffic lights)
  if (level.trafficLights.length > 0 && viewW >= 540) {
    const tlW = 94;
    drawMetallicButton(ctx, curX, topY, tlW, btnH, {
      topColor: '#18181b',
      bottomColor: '#09090b',
      borderColor: '#52525b',
      chamfer: 8
    });
    const lamps: Array<{ st: 'red' | 'yellow' | 'green'; on: string; off: string }> = [
      { st: 'red', on: '#ff1e1e', off: '#2a0808' },
      { st: 'yellow', on: '#ffbe0b', off: '#2a2205' },
      { st: 'green', on: '#00e65b', off: '#06240e' }
    ];
    lamps.forEach((l, li) => {
      const lit = state.trafficLightState === l.st;
      ctx.save();
      ctx.beginPath();
      ctx.arc(curX + 15 + li * 17, topY + btnH * 0.5, 5.8, 0, Math.PI * 2);
      ctx.fillStyle = lit ? l.on : l.off;
      if (lit) {
        ctx.shadowColor = l.on;
        ctx.shadowBlur = 10;
      }
      ctx.fill();
      ctx.restore();
    });
    const cdCol =
      state.trafficLightState === 'red'
        ? '#ff4d4d'
        : state.trafficLightState === 'yellow'
          ? '#ffbe0b'
          : '#00e65b';
    ctx.fillStyle = cdCol;
    ctx.font = uiFont(13, 900, true);
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.fillText(
      String(Math.max(1, state.trafficLightCountdown)).padStart(2, '0'),
      curX + tlW - 9,
      topY + btnH * 0.5 + 0.5
    );
  }

  // --- Top-Right Metallic Action Buttons ---
  const camLabels: Record<string, string> = {
    follow: '追尾跟随',
    static: '静态上帝',
    topdown: '90°俯视',
    cockpit: '车内驾驶'
  };

  interface TopActionDef {
    id: string;
    icon: TopIconType;
    label?: string;
    topCol: string;
    botCol: string;
    borderCol: string;
    active?: boolean;
    onTap: () => void;
  }

  const isWalking = state.playerControlMode === 'walking';
  const canExitCar = vehicleRuntime.speedKmh < 3.5 && !state.levelCompleted;

  const actions: TopActionDef[] = [
    {
      id: 'hud-cam',
      icon: 'camera',
      label: compact ? undefined : isWalking ? '步行视角' : camLabels[state.cameraMode],
      topCol: '#4f46e5',
      botCol: '#312e81',
      borderCol: '#a5b4fc',
      onTap: () => {
        soundFX.playButtonClick();
        if (useGameStore.getState().playerControlMode === 'walking') {
          vehicleRuntime.resetOrbitFlag = true;
          useGameStore.getState().showToast('可单指滑动空白区域 360° 环视城市！');
        } else {
          useGameStore.getState().cycleCameraMode();
        }
      }
    },
    {
      id: 'hud-reset-cam',
      icon: 'reset_cam',
      label: compact ? undefined : '回正视角',
      topCol: '#0d9488',
      botCol: '#115e59',
      borderCol: '#5eead4',
      onTap: () => {
        soundFX.playButtonClick();
        vehicleRuntime.resetOrbitFlag = true;
        useGameStore.getState().resetCameraView();
        useGameStore.getState().showToast('视角已一键恢复默认朝向');
      }
    },
    {
      id: 'hud-zoom',
      icon: state.cameraZoomClose ? 'zoom_out' : 'zoom_in',
      topCol: '#0284c7',
      botCol: '#075985',
      borderCol: '#7dd3fc',
      onTap: () => {
        soundFX.playButtonClick();
        useGameStore.getState().toggleCameraZoom();
      }
    },
    ...(isWalking
      ? []
      : [
          {
            id: 'hud-rear',
            icon: 'rearview' as TopIconType,
            topCol: state.rearViewOpen ? '#059669' : '#334155',
            botCol: state.rearViewOpen ? '#064e3b' : '#0f172a',
            borderCol: state.rearViewOpen ? '#6ee7b7' : '#64748b',
            onTap: () => {
              soundFX.playButtonClick();
              useGameStore.getState().toggleRearView();
            }
          }
        ]),
    {
      id: 'hud-voice',
      icon: 'voice',
      topCol: '#d97706',
      botCol: '#92400e',
      borderCol: '#fcd34d',
      onTap: () => {
        soundFX.unlock();
        soundFX.playButtonClick();
        voiceGuide.replay();
      }
    },
    ...(isWalking
      ? []
      : [
          {
            id: 'hud-headlight',
            icon: (state.headlightMode === 'high'
              ? 'headlight_high'
              : state.headlightMode === 'low'
                ? 'headlight_low'
                : 'headlight_off') as TopIconType,
            label: compact
              ? undefined
              : state.headlightMode === 'high'
                ? '远光灯'
                : state.headlightMode === 'low'
                  ? '近光灯'
                  : '车灯',
            topCol:
              state.headlightMode === 'high'
                ? '#1d4ed8'
                : state.headlightMode === 'low'
                  ? '#047857'
                  : '#334155',
            botCol:
              state.headlightMode === 'high'
                ? '#1e3a8a'
                : state.headlightMode === 'low'
                  ? '#064e3b'
                  : '#0f172a',
            borderCol:
              state.headlightMode === 'high'
                ? '#60a5fa'
                : state.headlightMode === 'low'
                  ? '#4ade80'
                  : '#64748b',
            onTap: () => {
              soundFX.unlock();
              soundFX.playButtonClick();
              useGameStore.getState().cycleHeadlightMode();
              const m = useGameStore.getState().headlightMode;
              useGameStore
                .getState()
                .showToast(
                  m === 'high'
                    ? '🔵 远光灯已开启 (45m 强光)'
                    : m === 'low'
                      ? '🟢 近光灯已开启 (18m 照明)'
                      : '车灯已关闭'
                );
            }
          },
          {
            id: 'hud-wipers',
            icon: 'wipers' as TopIconType,
            label: compact ? undefined : state.wipersActive ? '雨刮开' : '雨刮',
            topCol: state.wipersActive ? '#0284c7' : '#334155',
            botCol: state.wipersActive ? '#0c4a6e' : '#0f172a',
            borderCol: state.wipersActive ? '#7dd3fc' : '#64748b',
            active: state.wipersActive,
            onTap: () => {
              soundFX.unlock();
              soundFX.playButtonClick();
              useGameStore.getState().toggleWipers();
            }
          },
          {
            id: 'hud-exit-car',
            icon: 'exit_car' as TopIconType,
            label: compact ? undefined : '下车',
            topCol: canExitCar ? '#059669' : '#334155',
            botCol: canExitCar ? '#065f46' : '#0f172a',
            borderCol: canExitCar ? '#6ee7b7' : '#64748b',
            onTap: () => {
              soundFX.unlock();
              const st = useGameStore.getState();
              if (st.elevatorPhase === 'selecting_floor' || st.elevatorPhase === 'moving') {
                soundFX.playButtonClick();
                st.showToast('🛗 电梯运行期间请留在车内，到达楼层后再下车哦！');
                return;
              }
              if (vehicleRuntime.speedKmh < 3.5 && !st.levelCompleted) {
                soundFX.playCarDoor(true);
                st.exitVehicle();
                st.showToast('🚶 已下车！拖动左下摇杆自由探索，靠近车门点击【上车】返回');
              } else if (!st.levelCompleted) {
                soundFX.playButtonClick();
                st.showToast('请先减速停稳车辆（速度 < 3 km/h）再下车！');
              }
            }
          }
        ]),
    isWalking
      ? {
          id: 'hud-return-car',
          icon: 'enter_car',
          label: compact ? undefined : '回车辆',
          topCol: '#10b981',
          botCol: '#047857',
          borderCol: '#a7f3d0',
          onTap: () => {
            soundFX.unlock();
            soundFX.playCarDoor(false);
            useGameStore.getState().enterVehicle();
            useGameStore.getState().showToast('🚗 已一键返回驾驶座！');
          }
        }
      : {
          id: 'hud-crane',
          icon: 'crane',
          label: compact ? undefined : '小吊车',
          topCol: '#facc15',
          botCol: '#ca8a04',
          borderCol: '#fef08a',
          onTap: () => {
            soundFX.unlock();
            useGameStore.getState().triggerCraneRescue();
          }
        },
    {
      id: 'hud-weather',
      icon: 'wipers' as TopIconType,
      label: WEATHER_PRESETS[state.weather].shortLabel,
      topCol:
        state.weather === 'light_rain' || state.weather === 'heavy_rain'
          ? '#0284c7'
          : state.weather === 'sunset'
            ? '#ea580c'
            : state.weather === 'snowy'
              ? '#475569'
              : '#1e293b',
      botCol: '#0f172a',
      borderCol:
        state.weather === 'light_rain' || state.weather === 'heavy_rain'
          ? '#7dd3fc'
          : state.weather === 'sunset'
            ? '#fdba74'
            : '#94a3b8',
      onTap: () => {
        soundFX.unlock();
        soundFX.playButtonClick();
        useGameStore.getState().cycleWeather();
        const nextW = WEATHER_PRESETS[useGameStore.getState().weather];
        useGameStore.getState().showToast(`🌦️ 天气已切换：${nextW.shortLabel} ${nextW.label}`);
      }
    },
    {
      id: 'hud-sfx',
      icon: state.sfxEnabled ? 'sound_on' : 'sound_off',
      topCol: state.sfxEnabled ? '#334155' : '#be123c',
      botCol: state.sfxEnabled ? '#0f172a' : '#881337',
      borderCol: state.sfxEnabled ? '#94a3b8' : '#fda4af',
      onTap: () => {
        useGameStore.getState().setSfxEnabled(!useGameStore.getState().sfxEnabled);
      }
    },
    {
      id: 'hud-fullscreen',
      icon: anim.isFullscreen ? 'fullscreen_exit' : 'fullscreen_enter',
      topCol: anim.isFullscreen ? '#0284c7' : '#334155',
      botCol: anim.isFullscreen ? '#0c4a6e' : '#0f172a',
      borderCol: anim.isFullscreen ? '#7dd3fc' : '#94a3b8',
      onTap: () => {
        soundFX.playButtonClick();
        toggleBrowserFullscreen();
      }
    }
  ];

  // Smart 2-row right-to-left layout on portrait phones so ZERO buttons ever overflow off the left screen edge!
  let row1RightX = viewW - pad;
  let row2RightX = viewW - pad;
  let usedRow2 = false;
  const actionGap = isPortrait ? 5 : 6;

  for (let i = actions.length - 1; i >= 0; i--) {
    const a = actions[i];
    ctx.font = uiFont(12, 800);
    const labelW = a.label ? ctx.measureText(a.label).width + 10 : 0;
    const w = btnH + labelW;

    let x = row1RightX - w;
    let yPos = topY;

    if (isPortrait && (usedRow2 || x < curX + 4)) {
      usedRow2 = true;
      x = row2RightX - w;
      row2RightX = x - actionGap;
      yPos = topY + btnH + 6;
    } else {
      row1RightX = x - actionGap;
    }

    drawMetallicButton(ctx, x, yPos, w, btnH, {
      topColor: a.topCol,
      bottomColor: a.botCol,
      borderColor: a.borderCol,
      chamfer: 8,
      press: anim.pressAnim.get(a.id) ?? 0,
      hovered: anim.hoverId === a.id
    });
    drawTopActionIcon(
      ctx,
      a.icon,
      a.label ? x + 18 : x + w * 0.5,
      yPos + btnH * 0.5,
      btnH * 0.27,
      anim.time,
      a.active
    );
    if (a.label) {
      ctx.fillStyle = a.id === 'hud-crane' ? '#0f172a' : '#f8fafc';
      ctx.font = uiFont(12, 900);
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(a.label, x + 32, yPos + btnH * 0.5 + 0.5);
    }

    hitboxes.push({
      id: a.id,
      kind: 'button',
      shape: { type: 'rect', x, y: yPos, w, h: btnH },
      priority: 40,
      cursor: 'pointer',
      onTap: a.onTap
    });
  }

  // --- Center Telemetry Mission & Parking Status Banner ---
  const bannerY = usedRow2 ? topY + btnH * 2 + 13 : topY + btnH + 10;
  const distCarM = Math.round(vehicleRuntime.distToPlayerCar);
  const shortTitle = level.title.replace(/^第\s*\d+\s*关\s*·\s*/, '');
  const missionText = isWalking
    ? isPortrait
      ? vehicleRuntime.canEnterCar
        ? '🚶 已靠近车门，点击右下【上车】返回'
        : `🚶 步行探索中 · 距车辆 ${distCarM}m`
      : `🚶 步行探索中 · ${level.title}  |  ${
          vehicleRuntime.canEnterCar
            ? '已靠近驾驶门，点击右下【上车】或按 F 返回驾驶！'
            : `距停放车辆 ${distCarM}m · 可步行前往加油站/服务区或点击右上【回车辆】`
        }`
    : isPortrait
      ? `第${level.id}关·${shortTitle} | ${state.parkingHint}`
      : `${level.title}  |  ${state.parkingHint}`;
  const bannerFontSize = isPortrait ? 11 : compact ? 11.5 : 13;
  ctx.font = uiFont(bannerFontSize, 800);
  const maxBannerW = viewW - (isPortrait ? 18 : 36);
  const textW = Math.min(maxBannerW, ctx.measureText(missionText).width + 26);
  const bx = (viewW - textW) * 0.5;
  const bh = isPortrait ? 26 : 30;

  const stCol =
    state.parkingStatus === 'green'
      ? { top: '#059669', bot: '#064e3b', border: '#6ee7b7', txt: '#ffffff' }
      : state.parkingStatus === 'yellow'
        ? { top: '#d97706', bot: '#92400e', border: '#fde047', txt: '#ffffff' }
        : { top: 'rgba(15,23,42,0.72)', bot: 'rgba(6,10,20,0.78)', border: 'rgba(148,163,184,0.48)', txt: '#f8fafc' };

  drawMetallicButton(ctx, bx, bannerY, textW, bh, {
    topColor: stCol.top,
    bottomColor: stCol.bot,
    borderColor: stCol.border,
    chamfer: 8
  });
  ctx.save();
  roundRectPath(ctx, bx + 8, bannerY, textW - 16, bh, 4);
  ctx.clip();
  ctx.fillStyle = stCol.txt;
  ctx.font = uiFont(bannerFontSize, 800);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  // Ellipsize gracefully on narrow portrait screens so text never clips awkwardly mid-character
  let drawMission = missionText;
  const availBannerTxt = textW - 18;
  if (ctx.measureText(drawMission).width > availBannerTxt) {
    while (drawMission.length > 6 && ctx.measureText(`${drawMission}…`).width > availBannerTxt) {
      drawMission = drawMission.slice(0, -1);
    }
    drawMission = `${drawMission}…`;
  }
  ctx.fillText(drawMission, viewW * 0.5, bannerY + bh * 0.5 + 0.5);
  ctx.restore();

  // Parking Hold Progress Bar
  let subY = bannerY + bh + 6;
  if (state.parkingHoldProgress > 0 && !state.levelCompleted) {
    const pw = 210;
    const ph = 12;
    const px = (viewW - pw) * 0.5;
    roundRectPath(ctx, px, subY, pw, ph, 6);
    ctx.fillStyle = 'rgba(15,23,42,0.88)';
    ctx.fill();
    ctx.strokeStyle = '#6ee7b7';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    const fillW = Math.max(8, (pw - 4) * Math.min(1, state.parkingHoldProgress));
    const pGrad = ctx.createLinearGradient(px, subY, px + pw, subY);
    pGrad.addColorStop(0, '#10b981');
    pGrad.addColorStop(1, '#a3e635');
    roundRectPath(ctx, px + 2, subY + 2, fillW, ph - 4, 4);
    ctx.fillStyle = pGrad;
    ctx.fill();
    subY += ph + 6;
  }

  // Floating Toast Notification Banner
  if (state.toastMessage) {
    ctx.font = uiFont(12, 800);
    const tw = Math.min(viewW - 36, ctx.measureText(state.toastMessage).width + 32);
    const tx = (viewW - tw) * 0.5;
    drawMetallicButton(ctx, tx, subY, tw, 28, {
      topColor: 'rgba(15,23,42,0.92)',
      bottomColor: 'rgba(5,8,16,0.95)',
      borderColor: '#fbbf24',
      chamfer: 7
    });
    ctx.fillStyle = '#fde047';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(state.toastMessage, viewW * 0.5, subY + 14.5);
  }

  // ==================== 2. BOTTOM DRIVING COCKPIT OR WALKING EXPLORATION CONSOLE ====================
  if (isWalking) {
    // ---- PURE CANVAS 2D WALKING EXPLORATION CONSOLE (360° Joystick + Action Cluster) ----
    const wMargin = isPortrait ? 18 : Math.max(22, Math.min(34, viewW * 0.028));
    const joyR = isPortrait ? Math.min(72, viewW * 0.19) : viewW < 920 ? 74 : 84;
    const joyCx = wMargin + joyR + 6;
    const joyCy = viewH - wMargin - joyR - 14;

    const joyActive =
      anim.pressedIds.has('hud-joystick') ||
      Math.hypot(vehicleRuntime.walkInput.x, vehicleRuntime.walkInput.y) > 0.05;

    drawWalkingVirtualJoystick(
      ctx,
      joyCx,
      joyCy,
      joyR,
      vehicleRuntime.walkInput.x,
      vehicleRuntime.walkInput.y,
      joyActive,
      anim.hoverId === 'hud-joystick'
    );
    hitboxes.push({
      id: 'hud-joystick',
      kind: 'joystick',
      shape: { type: 'circle', cx: joyCx, cy: joyCy, radius: joyR + 22 },
      priority: 45,
      cursor: 'grab'
    });

    // ---- Bottom-Right Circular Action Cluster: 【上车】(Primary), 【加速跑】, 【跳跃】, 【互动】 ----
    const enterR = isPortrait ? 38 : 44;
    const subR = isPortrait ? 28 : 32;
    const enterCx = viewW - wMargin - enterR - 4;
    const enterCy = viewH - wMargin - enterR - 8;

    const canEnter = vehicleRuntime.canEnterCar;
    const enterId = 'hud-enter-car';
    drawCircularWalkActionButton(
      ctx,
      enterCx,
      enterCy,
      enterR,
      'enter_car',
      '上车',
      canEnter ? '按 F / 点击' : `距车 ${distCarM}m`,
      {
        topCol: canEnter ? '#10b981' : '#334155',
        botCol: canEnter ? '#047857' : '#0f172a',
        borderCol: canEnter ? '#6ee7b7' : '#64748b',
        glowCol: canEnter ? 'rgba(16, 185, 129, 0.72)' : undefined,
        press: anim.pressAnim.get(enterId) ?? 0,
        hovered: anim.hoverId === enterId,
        pulse: canEnter,
        dimmed: !canEnter,
        time: anim.time
      }
    );
    hitboxes.push({
      id: enterId,
      kind: 'button',
      shape: { type: 'circle', cx: enterCx, cy: enterCy, radius: enterR + 6 },
      priority: 46,
      cursor: 'pointer',
      onPress: () => {
        soundFX.unlock();
        if (vehicleRuntime.canEnterCar) {
          soundFX.playCarDoor(false);
          useGameStore.getState().enterVehicle();
          useGameStore.getState().showToast('🚗 已回到驾驶座，继续出发吧！');
        } else {
          soundFX.playButtonClick();
          useGameStore
            .getState()
            .showToast(`请靠近车辆左侧驾驶门再上车（距车辆 ${Math.round(vehicleRuntime.distToPlayerCar)}m，或点右上【回车辆】）`);
        }
      }
    });

    // Sprint Button (arc left of Enter Car)
    const sprintCx = enterCx - enterR - subR - 14;
    const sprintCy = enterCy + 10;
    const sprintId = 'hud-walk-sprint';
    const sprinting = anim.pressedIds.has(sprintId) || vehicleRuntime.walkInput.sprint;
    drawCircularWalkActionButton(ctx, sprintCx, sprintCy, subR, 'sprint', '加速跑', undefined, {
      topCol: sprinting ? '#f97316' : '#1e293b',
      botCol: sprinting ? '#c2410c' : '#090d16',
      borderCol: sprinting ? '#fed7aa' : '#fb923c',
      glowCol: sprinting ? 'rgba(249, 115, 22, 0.7)' : undefined,
      press: anim.pressAnim.get(sprintId) ?? 0,
      hovered: anim.hoverId === sprintId,
      time: anim.time
    });
    hitboxes.push({
      id: sprintId,
      kind: 'walk_sprint',
      shape: { type: 'circle', cx: sprintCx, cy: sprintCy, radius: subR + 6 },
      priority: 46,
      cursor: 'pointer'
    });

    // Jump Button (arc top-left of Enter Car)
    const jumpCx = enterCx - enterR * 0.82 - subR * 0.72;
    const jumpCy = enterCy - enterR * 0.92 - subR * 0.56;
    const jumpId = 'hud-walk-jump';
    drawCircularWalkActionButton(ctx, jumpCx, jumpCy, subR, 'jump', '跳跃', undefined, {
      topCol: '#0284c7',
      botCol: '#0c4a6e',
      borderCol: '#7dd3fc',
      glowCol: 'rgba(14, 165, 233, 0.42)',
      press: anim.pressAnim.get(jumpId) ?? 0,
      hovered: anim.hoverId === jumpId,
      time: anim.time
    });
    hitboxes.push({
      id: jumpId,
      kind: 'button',
      shape: { type: 'circle', cx: jumpCx, cy: jumpCy, radius: subR + 6 },
      priority: 46,
      cursor: 'pointer',
      onPress: () => {
        soundFX.unlock();
        vehicleRuntime.walkInput.jumpNonce += 1;
      }
    });

    // Interact Button (above Enter Car — lights up brightly when near gas/service/toll!)
    const interCx = enterCx + 4;
    const interCy = enterCy - enterR - subR - 14;
    const interId = 'hud-walk-interact';
    const hasInter = state.activeInteraction !== null;
    drawCircularWalkActionButton(ctx, interCx, interCy, subR, 'interact', '互动', undefined, {
      topCol: hasInter ? '#f59e0b' : '#1e293b',
      botCol: hasInter ? '#b45309' : '#090d16',
      borderCol: hasInter ? '#fef08a' : '#475569',
      glowCol: hasInter ? 'rgba(251, 191, 36, 0.7)' : undefined,
      press: anim.pressAnim.get(interId) ?? 0,
      hovered: anim.hoverId === interId,
      pulse: hasInter,
      dimmed: !hasInter,
      time: anim.time
    });
    hitboxes.push({
      id: interId,
      kind: 'button',
      shape: { type: 'circle', cx: interCx, cy: interCy, radius: subR + 6 },
      priority: 46,
      cursor: 'pointer',
      onPress: () => {
        soundFX.unlock();
        soundFX.playButtonClick();
        const cur = useGameStore.getState().activeInteraction;
        if (cur) {
          useGameStore.getState().showToast(`✨ 已靠近 ${cur.label}，请在屏幕中央面板点击操作！`);
        } else {
          useGameStore
            .getState()
            .showToast('附近暂无设施，可步行前往加油站(92#/95#)、服务区或收费亭互动！');
        }
      }
    });
  } else if (isPortrait) {
    // ==================== PORTRAIT MOBILE FLOATING CONTROLS (ZERO DARK BOTTOM MASK! ZERO OVERLAP!) ====================
    const mPad = 10;
    const botY = viewH - 14;

    // 1. Bottom-Left: Steering Wheel + Compact Left/Right Turn Signals floating cleanly above wheel
    const wheelR = Math.min(60, Math.max(50, viewW * 0.158));
    const wheelCx = mPad + wheelR;
    const wheelCy = botY - wheelR;

    const sigW = Math.min(58, wheelR - 2);
    const sigH = 28;
    const sigGap = 6;
    const sigStartX = Math.max(mPad, wheelCx - sigW - sigGap * 0.5);
    const sigY = wheelCy - wheelR - sigH - 8;

    const leftSigId = 'hud-sig-left';
    const rightSigId = 'hud-sig-right';
    drawTurnSignalButton(
      ctx,
      sigStartX,
      sigY,
      sigW,
      sigH,
      'left',
      state.turnSignal === 'left' || state.turnSignal === 'hazard',
      anim.time,
      anim.pressAnim.get(leftSigId) ?? 0,
      anim.hoverId === leftSigId
    );
    drawTurnSignalButton(
      ctx,
      sigStartX + sigW + sigGap,
      sigY,
      sigW,
      sigH,
      'right',
      state.turnSignal === 'right' || state.turnSignal === 'hazard',
      anim.time,
      anim.pressAnim.get(rightSigId) ?? 0,
      anim.hoverId === rightSigId
    );
    hitboxes.push(
      {
        id: leftSigId,
        kind: 'button',
        shape: { type: 'rect', x: sigStartX, y: sigY, w: sigW, h: sigH },
        priority: 45,
        cursor: 'pointer',
        onPress: () => {
          soundFX.unlock();
          carAudio.unlock();
          soundFX.playButtonClick();
          const cur = useGameStore.getState().turnSignal;
          useGameStore.getState().setTurnSignal(cur === 'left' ? 'off' : 'left');
        }
      },
      {
        id: rightSigId,
        kind: 'button',
        shape: { type: 'rect', x: sigStartX + sigW + sigGap, y: sigY, w: sigW, h: sigH },
        priority: 45,
        cursor: 'pointer',
        onPress: () => {
          soundFX.unlock();
          carAudio.unlock();
          soundFX.playButtonClick();
          const cur = useGameStore.getState().turnSignal;
          useGameStore.getState().setTurnSignal(cur === 'right' ? 'off' : 'right');
        }
      }
    );

    drawSteeringWheel(ctx, wheelCx, wheelCy, wheelR, state.steering, anim.hoverId === 'hud-wheel');
    hitboxes.push(
      {
        id: 'hud-wheel',
        kind: 'wheel',
        shape: { type: 'circle', cx: wheelCx, cy: wheelCy, radius: wheelR + 12 },
        priority: 40,
        cursor: 'grab'
      },
      {
        id: 'hud-wheel-horn',
        kind: 'wheel_horn',
        shape: { type: 'circle', cx: wheelCx, cy: wheelCy, radius: wheelR * 0.32 },
        priority: 46,
        cursor: 'pointer',
        onPress: () => {
          soundFX.unlock();
          soundFX.playHorn(true);
        }
      }
    );

    // 2. Bottom-Right: Compact Anti-Slip Brake & Gas Pedals + Floating Restart Pill above Gas
    const gasW = Math.min(52, viewW * 0.135);
    const gasH = 92;
    const brakeW = Math.min(54, viewW * 0.142);
    const brakeH = 78;
    const pedalGap = 7;
    const gasX = viewW - mPad - gasW;
    const gasY = botY - gasH;
    const brakeX = gasX - brakeW - pedalGap;
    const brakeY = botY - brakeH;

    drawSportPedal(ctx, brakeX, brakeY, brakeW, brakeH, 'brake', anim.brakeDepth, state.gear, anim.hoverId === 'hud-brake');
    drawSportPedal(ctx, gasX, gasY, gasW, gasH, 'gas', anim.gasDepth, state.gear, anim.hoverId === 'hud-gas');
    hitboxes.push(
      {
        id: 'hud-brake',
        kind: 'pedal_brake',
        shape: { type: 'rect', x: brakeX - 3, y: brakeY - 3, w: brakeW + 6, h: brakeH + 6 },
        priority: 45,
        cursor: 'pointer'
      },
      {
        id: 'hud-gas',
        kind: 'pedal_gas',
        shape: { type: 'rect', x: gasX - 3, y: gasY - 3, w: gasW + 6, h: gasH + 6 },
        priority: 45,
        cursor: 'pointer'
      }
    );

    // Compact Restart Pill + 3-Tier Speed-Limit Switch neatly floating right above pedals
    const speedSpec = SPEED_LIMIT_CONFIGS[state.speedLimitMode];
    const repId = 'hud-restart-btn';
    const repW = 54;
    const repH = 28;
    const repX = viewW - mPad - repW;
    const repY = gasY - repH - 10;
    drawMetallicButton(ctx, repX, repY, repW, repH, {
      topColor: 'rgba(51,65,85,0.88)',
      bottomColor: 'rgba(15,23,42,0.92)',
      borderColor: '#64748b',
      chamfer: 7,
      press: anim.pressAnim.get(repId) ?? 0,
      hovered: anim.hoverId === repId
    });
    drawTopActionIcon(ctx, 'restart', repX + 13, repY + repH * 0.5, 6.8);
    ctx.fillStyle = '#e2e8f0';
    ctx.font = uiFont(10.5, 800);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('重玩', repX + 24, repY + repH * 0.5 + 0.5);
    hitboxes.push({
      id: repId,
      kind: 'button',
      shape: { type: 'rect', x: repX, y: repY, w: repW, h: repH },
      priority: 45,
      cursor: 'pointer',
      onTap: () => {
        soundFX.playButtonClick();
        useGameStore.getState().restartLevel();
      }
    });

    // Mobile Speed-Limit Toggle Pill floating cleanly left of Restart pill (above Brake pedal!)
    const spdId = 'hud-speed-limit';
    const spdW = 64;
    const spdH = 28;
    const spdX = repX - spdW - 6;
    const spdY = repY;
    drawSpeedLimitToggle(
      ctx,
      spdX,
      spdY,
      spdW,
      spdH,
      speedSpec,
      true,
      anim.pressAnim.get(spdId) ?? 0,
      anim.hoverId === spdId
    );
    hitboxes.push({
      id: spdId,
      kind: 'button',
      shape: { type: 'rect', x: spdX, y: spdY, w: spdW, h: spdH },
      priority: 45,
      cursor: 'pointer',
      onTap: () => {
        soundFX.unlock();
        soundFX.playButtonClick();
        useGameStore.getState().cycleSpeedLimitMode();
        const nextSpec = SPEED_LIMIT_CONFIGS[useGameStore.getState().speedLimitMode];
        const emoji = nextSpec.id === 'slow' ? '🐢' : nextSpec.id === 'normal' ? '🚗' : '🏎️';
        useGameStore.getState().showToast(`${emoji} 限速切换：${nextSpec.label}（上限 ${nextSpec.maxKmh} km/h）`);
      }
    });

    // 3. Bottom-Center (STRICTLY FITTED BETWEEN WHEEL & BRAKE PEDAL — ZERO OVERLAP!):
    // Mechanical [ P | R | D ] Shifter + Mini Speedometer Dial cleanly floating right above Shifter
    const gapLeft = wheelCx + wheelR + 8;
    const gapRight = brakeX - 8;
    const availMidW = gapRight - gapLeft;
    const shiftH = 56;
    const shiftW = Math.max(96, Math.min(132, availMidW));
    const shiftX = gapLeft + (availMidW - shiftW) * 0.5;
    // If ultra-narrow device (< 345px), lift shifter gracefully so it never touches wheel or brake!
    const shiftY = availMidW >= 96 ? botY - shiftH : wheelCy - wheelR - shiftH - 10;

    drawMechanicalShifter(
      ctx,
      shiftX,
      shiftY,
      shiftW,
      shiftH,
      state.gear,
      anim.gearKnobPos,
      anim.hoverId === 'hud-shifter'
    );
    hitboxes.push({
      id: 'hud-shifter',
      kind: 'gear_track',
      shape: { type: 'rect', x: shiftX, y: shiftY, w: shiftW, h: shiftH },
      priority: 45,
      cursor: 'ew-resize'
    });

    // Floating Mini Sport Speedometer Dial centered neatly above Shifter (dynamically scaled to active speed limit!)
    const dialR = 26;
    const dialCx = shiftX + shiftW * 0.5;
    const dialCy = shiftY - dialR - 10;
    drawSportSpeedometer(ctx, dialCx, dialCy, dialR, anim.smoothSpeed, state.gear, state.fuel / 100, speedSpec.dialMax);
  } else {
    // ==================== LANDSCAPE FLOATING AAA COCKPIT CONTROLS ====================
    const margin = Math.max(16, Math.min(28, viewW * 0.022));

    // ---- Bottom-Left: Enlarged Sport Steering Wheel + Turn-Signal Metal Paddles ----
    const wheelR = viewW < 920 ? Math.min(84, viewW * 0.105) : Math.min(106, Math.max(96, viewW * 0.088));
    const wheelCx = margin + wheelR + 4;
    const wheelCy = viewH - margin - wheelR;

    const sigW = 78;
    const sigH = 40;
    const sigGap = 12;
    const sigStartX = wheelCx - sigW - sigGap * 0.5;
    const sigY = wheelCy - wheelR - sigH - 12;

    const leftSigId = 'hud-sig-left';
    const rightSigId = 'hud-sig-right';
    drawTurnSignalButton(
      ctx,
      sigStartX,
      sigY,
      sigW,
      sigH,
      'left',
      state.turnSignal === 'left' || state.turnSignal === 'hazard',
      anim.time,
      anim.pressAnim.get(leftSigId) ?? 0,
      anim.hoverId === leftSigId
    );
    drawTurnSignalButton(
      ctx,
      sigStartX + sigW + sigGap,
      sigY,
      sigW,
      sigH,
      'right',
      state.turnSignal === 'right' || state.turnSignal === 'hazard',
      anim.time,
      anim.pressAnim.get(rightSigId) ?? 0,
      anim.hoverId === rightSigId
    );
    hitboxes.push(
      {
        id: leftSigId,
        kind: 'button',
        shape: { type: 'rect', x: sigStartX, y: sigY, w: sigW, h: sigH },
        priority: 45,
        cursor: 'pointer',
        onPress: () => {
          soundFX.unlock();
          carAudio.unlock();
          soundFX.playButtonClick();
          const cur = useGameStore.getState().turnSignal;
          useGameStore.getState().setTurnSignal(cur === 'left' ? 'off' : 'left');
        }
      },
      {
        id: rightSigId,
        kind: 'button',
        shape: { type: 'rect', x: sigStartX + sigW + sigGap, y: sigY, w: sigW, h: sigH },
        priority: 45,
        cursor: 'pointer',
        onPress: () => {
          soundFX.unlock();
          carAudio.unlock();
          soundFX.playButtonClick();
          const cur = useGameStore.getState().turnSignal;
          useGameStore.getState().setTurnSignal(cur === 'right' ? 'off' : 'right');
        }
      }
    );

    drawSteeringWheel(ctx, wheelCx, wheelCy, wheelR, state.steering, anim.hoverId === 'hud-wheel');
    hitboxes.push(
      {
        id: 'hud-wheel',
        kind: 'wheel',
        shape: { type: 'circle', cx: wheelCx, cy: wheelCy, radius: wheelR + 18 },
        priority: 40,
        cursor: 'grab'
      },
      {
        id: 'hud-wheel-horn',
        kind: 'wheel_horn',
        shape: { type: 'circle', cx: wheelCx, cy: wheelCy, radius: wheelR * 0.32 },
        priority: 46,
        cursor: 'pointer',
        onPress: () => {
          soundFX.unlock();
          soundFX.playHorn(true);
        }
      }
    );

    // ---- Adjacent to Wheel: Dual-Mode Sport Speedometer + Cruise Toggle + 3-Tier Speed-Limit Switch ----
    const speedSpec = SPEED_LIMIT_CONFIGS[state.speedLimitMode];
    const dialR = viewW < 920 ? 44 : 54;
    const dialCx = wheelCx + wheelR + dialR + 16;
    const dialCy = viewH - margin - dialR - 4;

    const cruiseId = 'hud-cruise';
    const cruiseW = dialR * 2 + 6;
    const cruiseH = 32;
    const cruiseX = dialCx - cruiseW * 0.5;
    const cruiseY = dialCy - dialR - cruiseH - 8;

    // 3-Tier Speed-Limit Switch stacked cleanly right above Cruise Toggle!
    const spdId = 'hud-speed-limit';
    const spdW = cruiseW;
    const spdH = 32;
    const spdX = cruiseX;
    const spdY = cruiseY - spdH - 7;
    drawSpeedLimitToggle(
      ctx,
      spdX,
      spdY,
      spdW,
      spdH,
      speedSpec,
      false,
      anim.pressAnim.get(spdId) ?? 0,
      anim.hoverId === spdId
    );
    hitboxes.push({
      id: spdId,
      kind: 'button',
      shape: { type: 'rect', x: spdX, y: spdY, w: spdW, h: spdH },
      priority: 45,
      cursor: 'pointer',
      onTap: () => {
        soundFX.unlock();
        soundFX.playButtonClick();
        useGameStore.getState().cycleSpeedLimitMode();
        const nextSpec = SPEED_LIMIT_CONFIGS[useGameStore.getState().speedLimitMode];
        const emoji = nextSpec.id === 'slow' ? '🐢' : nextSpec.id === 'normal' ? '🚗' : '🏎️';
        useGameStore
          .getState()
          .showToast(`${emoji} 已切换：${nextSpec.label}（上限 ${nextSpec.maxKmh} km/h）`);
      }
    });

    drawCruiseToggle(
      ctx,
      cruiseX,
      cruiseY,
      cruiseW,
      cruiseH,
      state.cruiseControl,
      anim.pressAnim.get(cruiseId) ?? 0,
      anim.hoverId === cruiseId
    );
    hitboxes.push({
      id: cruiseId,
      kind: 'button',
      shape: { type: 'rect', x: cruiseX, y: cruiseY, w: cruiseW, h: cruiseH },
      priority: 45,
      cursor: 'pointer',
      onTap: () => {
        soundFX.unlock();
        soundFX.playButtonClick();
        const prev = useGameStore.getState().cruiseControl;
        useGameStore.getState().toggleCruiseControl();
        if (!prev) {
          voiceGuide.speak('自动巡航已开启！', true);
        }
      }
    });

    drawSportSpeedometer(
      ctx,
      dialCx,
      dialCy,
      dialR,
      anim.smoothSpeed,
      state.gear,
      state.fuel / 100,
      speedSpec.dialMax
    );
    hitboxes.push({
      id: 'hud-dial-shield',
      kind: 'modal_backdrop',
      shape: { type: 'circle', cx: dialCx, cy: dialCy, radius: dialR },
      priority: 30
    });

    // ---- Bottom-Center: Brushed Aluminum Mechanical Shifter Gate [ P | R | D ] ----
    const shiftW = viewW < 920 ? 196 : 226;
    const shiftH = 84;
    const shiftX = (viewW - shiftW) * 0.5;
    const shiftY = viewH - margin - shiftH - 2;
    drawMechanicalShifter(
      ctx,
      shiftX,
      shiftY,
      shiftW,
      shiftH,
      state.gear,
      anim.gearKnobPos,
      anim.hoverId === 'hud-shifter'
    );
    hitboxes.push({
      id: 'hud-shifter',
      kind: 'gear_track',
      shape: { type: 'rect', x: shiftX, y: shiftY, w: shiftW, h: shiftH },
      priority: 45,
      cursor: 'ew-resize'
    });

    // ---- Bottom-Right: Angled Metallic Anti-Slip Pedals (Wide Brake + Tall Sport Gas) ----
    const gasW = viewW < 920 ? 74 : 84;
    const gasH = viewW < 920 ? 128 : 144;
    const brakeW = viewW < 920 ? 88 : 102;
    const brakeH = viewW < 920 ? 104 : 116;

    const gasX = viewW - margin - gasW;
    const gasY = viewH - margin - gasH;
    const brakeX = gasX - brakeW - 18;
    const brakeY = viewH - margin - brakeH;

    drawSportPedal(
      ctx,
      brakeX,
      brakeY,
      brakeW,
      brakeH,
      'brake',
      anim.brakeDepth,
      state.gear,
      anim.hoverId === 'hud-brake'
    );
    drawSportPedal(
      ctx,
      gasX,
      gasY,
      gasW,
      gasH,
      'gas',
      anim.gasDepth,
      state.gear,
      anim.hoverId === 'hud-gas'
    );

    hitboxes.push(
      {
        id: 'hud-brake',
        kind: 'pedal_brake',
        shape: { type: 'rect', x: brakeX - 8, y: brakeY - 6, w: brakeW + 16, h: brakeH + 12 },
        priority: 45,
        cursor: 'pointer'
      },
      {
        id: 'hud-gas',
        kind: 'pedal_gas',
        shape: { type: 'rect', x: gasX - 8, y: gasY - 6, w: gasW + 16, h: gasH + 12 },
        priority: 45,
        cursor: 'pointer'
      }
    );
  }

  // ==================== 3. RAIN WINDSHIELD FX, LIVE REAR-VIEW PiP, CONTEXT POPUPS, ELEVATOR KEYPAD & VICTORY MODAL ====================
  drawRainWindshieldOverlayOnCanvas(ctx, viewW, viewH, anim);
  drawRearViewPipOnCanvas(ctx, viewW, viewH, isPortrait, anim, hitboxes);
  drawContextualPopupsOnCanvas(ctx, viewW, viewH, isPortrait, anim, hitboxes);
  drawElevatorStatusBannerOnCanvas(ctx, viewW, viewH, isPortrait, anim);
  drawElevatorKeypadModalOnCanvas(ctx, viewW, viewH, isPortrait, anim, hitboxes);
  drawVictoryModalOnCanvas(ctx, viewW, viewH, anim, hitboxes);
}

/**
 * Compact Non-Blocking Floating Altitude HUD Pill While Riding the Panoramic Glass Car Elevator
 */
function drawElevatorStatusBannerOnCanvas(
  ctx: CanvasRenderingContext2D,
  viewW: number,
  _viewH: number,
  isPortrait: boolean,
  anim: UIAnimState
) {
  const state = useGameStore.getState();
  if (state.elevatorPhase !== 'moving') return;

  const total = Math.max(2, state.elevatorTargetFloor - 1);
  const progress = Math.max(0, Math.min(1, (vehicleRuntime.elevator.cabinY || 0) / (total * 4.2)));
  const w = isPortrait ? Math.min(320, viewW - 24) : 410;
  const h = 58;
  const x = (viewW - w) * 0.5;
  const y = isPortrait ? 132 : 84;

  ctx.save();
  roundRectPath(ctx, x, y, w, h, 14);
  ctx.shadowColor = 'rgba(251, 191, 36, 0.35)';
  ctx.shadowBlur = 18;
  const bg = ctx.createLinearGradient(x, y, x, y + h);
  bg.addColorStop(0, 'rgba(15, 23, 42, 0.92)');
  bg.addColorStop(1, 'rgba(7, 11, 20, 0.95)');
  ctx.fillStyle = bg;
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = '#fbbf24';
  ctx.lineWidth = 1.8;
  ctx.stroke();

  // Animated upward chevron pulse
  const arrowBounce = Math.sin(anim.time * 8) * 2.5;
  ctx.fillStyle = '#fbbf24';
  ctx.font = uiFont(isPortrait ? 14 : 15, 900);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('▲', x + 16, y + 21 + arrowBounce);

  ctx.fillStyle = '#fef08a';
  ctx.font = uiFont(isPortrait ? 13 : 14.5, 900);
  ctx.fillText(
    `电梯平稳上升 · ${state.elevatorCurrentFloor}F → ${state.elevatorTargetFloor}F`,
    x + 36,
    y + 21
  );

  ctx.fillStyle = '#94a3b8';
  ctx.font = uiFont(isPortrait ? 10 : 11, 700);
  ctx.textAlign = 'right';
  ctx.fillText('可 360° 拖动环视城市全景', x + w - 14, y + 21);

  // Smooth glowing ascent progress bar
  const barX = x + 16;
  const barY = y + 39;
  const barW = w - 32;
  const barH = 8;
  roundRectPath(ctx, barX, barY, barW, barH, 4);
  ctx.fillStyle = '#1e293b';
  ctx.fill();
  const fillW = Math.max(10, barW * progress);
  const fGrad = ctx.createLinearGradient(barX, barY, barX + barW, barY);
  fGrad.addColorStop(0, '#0ea5e9');
  fGrad.addColorStop(0.6, '#fbbf24');
  fGrad.addColorStop(1, '#22c55e');
  roundRectPath(ctx, barX, barY, fillW, barH, 4);
  ctx.fillStyle = fGrad;
  ctx.fill();

  ctx.restore();
}

/**
 * Pure HTML5 2D Canvas Luxury Brushed-Steel 《电梯楼层按键面板》 (1F ~ 10F Circular Metallic Backlit Buttons)
 */
function drawElevatorKeypadModalOnCanvas(
  ctx: CanvasRenderingContext2D,
  viewW: number,
  viewH: number,
  isPortrait: boolean,
  anim: UIAnimState,
  hitboxes: CanvasHitbox[]
) {
  const state = useGameStore.getState();
  if (state.elevatorPhase !== 'selecting_floor') return;

  const totalFloors = Math.max(3, Math.min(10, state.elevatorTotalFloors));
  const targetFloor = state.elevatorTargetFloor;
  const selectedFloor = state.elevatorSelectedFloor;
  const wrongFloor = state.elevatorWrongFloor;
  const wrongAgeMs = performance.now() - state.elevatorWrongAt;

  // Grid dimensions: up to 5 buttons per row (2 rows for 6~10 floors, 1 row for 3~5 floors)
  const cols = totalFloors <= 5 ? totalFloors : Math.ceil(totalFloors / 2);
  const rows = totalFloors <= 5 ? 1 : 2;
  const btnR = isPortrait ? (cols >= 5 ? 25 : 28) : 32;
  const gapX = isPortrait ? 12 : 18;
  const gapY = isPortrait ? 14 : 18;
  const gridW = cols * btnR * 2 + (cols - 1) * gapX;
  const gridH = rows * btnR * 2 + (rows - 1) * gapY;

  const panelW = Math.min(viewW - 24, Math.max(gridW + 56, isPortrait ? 310 : 410));
  const headerH = 104;
  const footerH = 44;
  const panelH = headerH + gridH + footerH + 26;
  const px = (viewW - panelW) * 0.5;
  const py = Math.max(64, (viewH - panelH) * 0.48);

  // Subtle dark spotlight backdrop (still allows seeing the glass elevator shaft around it!)
  ctx.save();
  ctx.fillStyle = 'rgba(2, 6, 23, 0.45)';
  ctx.fillRect(0, 0, viewW, viewH);

  // Shield clicks inside panel from leaking to 3D orbit
  hitboxes.push({
    id: 'elevator-keypad-backdrop',
    kind: 'modal_backdrop',
    shape: { type: 'rect', x: 0, y: 0, w: viewW, h: viewH },
    priority: 110
  });

  // Outer brushed dark-titanium metallic elevator control faceplate
  ctx.save();
  chamferRectPath(ctx, px, py, panelW, panelH, 16);
  ctx.shadowColor = 'rgba(0, 0, 0, 0.85)';
  ctx.shadowBlur = 32;
  ctx.shadowOffsetY = 10;
  const plateGrad = ctx.createLinearGradient(px, py, px + panelW, py + panelH);
  plateGrad.addColorStop(0, '#1e293b');
  plateGrad.addColorStop(0.5, '#0f172a');
  plateGrad.addColorStop(1, '#090d16');
  ctx.fillStyle = plateGrad;
  ctx.fill();
  ctx.restore();

  // Subtle carbon weave + metallic rim
  ctx.save();
  chamferRectPath(ctx, px, py, panelW, panelH, 16);
  ctx.clip();
  const pat = getCarbonPattern(ctx);
  if (pat) {
    ctx.globalAlpha = 0.3;
    ctx.fillStyle = pat;
    ctx.fillRect(px, py, panelW, panelH);
    ctx.globalAlpha = 1;
  }
  ctx.restore();

  chamferRectPath(ctx, px, py, panelW, panelH, 16);
  ctx.strokeStyle = '#64748b';
  ctx.lineWidth = 2.4;
  ctx.stroke();

  // 4 Decorative Stainless Corner Screws
  [
    [px + 14, py + 14],
    [px + panelW - 14, py + 14],
    [px + 14, py + panelH - 14],
    [px + panelW - 14, py + panelH - 14]
  ].forEach(([bx, by]) => {
    ctx.beginPath();
    ctx.arc(bx, by, 3.8, 0, Math.PI * 2);
    ctx.fillStyle = '#475569';
    ctx.fill();
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 1;
    ctx.stroke();
  });

  // Top Recessed Digital LED Header Display
  const ledX = px + 22;
  const ledY = py + 18;
  const ledW = panelW - 44;
  const ledH = 74;
  roundRectPath(ctx, ledX, ledY, ledW, ledH, 10);
  ctx.fillStyle = '#04070e';
  ctx.fill();
  ctx.strokeStyle = selectedFloor === targetFloor ? '#fbbf24' : '#38bdf8';
  ctx.lineWidth = 1.8;
  ctx.stroke();

  // Left: Current Floor LED Badge (1F)
  const badgeW = 58;
  roundRectPath(ctx, ledX + 10, ledY + 12, badgeW, ledH - 24, 8);
  ctx.fillStyle = 'rgba(56, 189, 248, 0.14)';
  ctx.fill();
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.fillStyle = '#7dd3fc';
  ctx.font = uiFont(22, 900, true);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('1F', ledX + 10 + badgeW * 0.5, ledY + ledH * 0.5 + 1);

  // Right: Bold Golden Mission Target Floor Prompt
  ctx.textAlign = 'left';
  ctx.fillStyle = '#94a3b8';
  ctx.font = uiFont(isPortrait ? 11 : 12, 800);
  ctx.fillText('智能汽车电梯控制面板 · 请选择目标楼层', ledX + badgeW + 22, ledY + 24);

  ctx.fillStyle = selectedFloor === targetFloor ? '#4ade80' : '#fde047';
  ctx.shadowColor = selectedFloor === targetFloor ? '#22c55e' : '#f59e0b';
  ctx.shadowBlur = 10;
  ctx.font = uiFont(isPortrait ? 16 : 19, 900);
  ctx.fillText(
    selectedFloor === targetFloor
      ? `✅ 已选定 ${targetFloor} 楼！电梯马上启动...`
      : `任务目标：前往 ${targetFloor} 楼停车场`,
    ledX + badgeW + 22,
    ledY + 51
  );
  ctx.shadowBlur = 0;

  // Render 3D Metallic Backlit Circular Floor Buttons (1F .. totalFloors)
  const startX = px + (panelW - gridW) * 0.5 + btnR;
  const startY = py + headerH + 10 + btnR;

  for (let i = 0; i < totalFloors; i++) {
    const floor = i + 1;
    const col = i % cols;
    const row = Math.floor(i / cols);
    const btnId = `elev-floor-btn-${floor}`;
    const isHovered = anim.hoverId === btnId;
    const press = anim.pressAnim.get(btnId) ?? 0;
    const isCorrectSelected = selectedFloor === floor;
    const isShakingWrong = wrongFloor === floor && wrongAgeMs < 550;
    const shakeOffsetX = isShakingWrong
      ? Math.sin((wrongAgeMs / 550) * Math.PI * 5) * (1 - wrongAgeMs / 550) * 8
      : 0;

    const cx = startX + col * (btnR * 2 + gapX) + shakeOffsetX;
    const cy = startY + row * (btnR * 2 + gapY) + press * 2;

    // Outer Backlit LED Ring Halo
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, btnR + 3.5, 0, Math.PI * 2);
    const ringCol = isCorrectSelected
      ? '#fbbf24'
      : isShakingWrong
        ? '#f43f5e'
        : isHovered
          ? '#38bdf8'
          : 'rgba(148, 163, 184, 0.35)';
    ctx.shadowColor = isCorrectSelected
      ? '#fbbf24'
      : isShakingWrong
        ? '#f43f5e'
        : isHovered
          ? '#38bdf8'
          : 'transparent';
    ctx.shadowBlur = isCorrectSelected ? 22 : isShakingWrong || isHovered ? 14 : 0;
    ctx.fillStyle = ringCol;
    ctx.fill();
    ctx.restore();

    // Sculpted Brushed-Steel Circular Button Face
    const faceGrad = ctx.createRadialGradient(
      cx - btnR * 0.28,
      cy - btnR * 0.32,
      btnR * 0.1,
      cx,
      cy,
      btnR
    );
    if (isCorrectSelected) {
      faceGrad.addColorStop(0, '#fef08a');
      faceGrad.addColorStop(0.5, '#f59e0b');
      faceGrad.addColorStop(1, '#b45309');
    } else if (isShakingWrong) {
      faceGrad.addColorStop(0, '#fda4af');
      faceGrad.addColorStop(0.5, '#be123c');
      faceGrad.addColorStop(1, '#4c0519');
    } else {
      faceGrad.addColorStop(0, isHovered ? '#475569' : '#334155');
      faceGrad.addColorStop(0.65, '#1e293b');
      faceGrad.addColorStop(1, '#090d16');
    }
    ctx.beginPath();
    ctx.arc(cx, cy, btnR, 0, Math.PI * 2);
    ctx.fillStyle = faceGrad;
    ctx.fill();

    // Inner specular bevel
    ctx.beginPath();
    ctx.arc(cx, cy, btnR - 2.2, 0, Math.PI * 2);
    ctx.strokeStyle = isCorrectSelected ? '#ffffff' : 'rgba(255,255,255,0.22)';
    ctx.lineWidth = 1.4;
    ctx.stroke();

    // Floor label (1F .. 10F)
    ctx.fillStyle = isCorrectSelected ? '#0f172a' : '#f8fafc';
    ctx.font = uiFont(isPortrait ? 16 : 19, 900, true);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`${floor}F`, cx, cy + 1);

    // Register clickable circular hitbox (disabled once target floor is already confirmed!)
    if (selectedFloor !== targetFloor) {
      hitboxes.push({
        id: btnId,
        kind: 'button',
        shape: { type: 'circle', cx, cy, radius: btnR + 4 },
        priority: 120,
        cursor: 'pointer',
        onTap: () => {
          soundFX.unlock();
          const st = useGameStore.getState();
          if (st.elevatorPhase !== 'selecting_floor' || st.elevatorSelectedFloor === targetFloor) return;
          if (floor === targetFloor) {
            soundFX.playButtonClick();
            soundFX.playAlphabetSuccess();
            st.selectElevatorFloor(floor);
            voiceGuide.speakElevatorGoing(floor);
          } else {
            soundFX.playAlphabetGentleOops();
            st.markElevatorWrongFloor(floor);
            voiceGuide.speakElevatorWrongFloor(floor, targetFloor);
          }
        }
      });
    }
  }

  // Footer gentle hint + Replay voice button
  const footY = py + panelH - 22;
  ctx.fillStyle = '#94a3b8';
  ctx.font = uiFont(isPortrait ? 11 : 12, 700);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(
    `👆 点击金属发光按钮「${targetFloor}F」启动垂直电梯`,
    px + panelW * 0.5,
    footY
  );

  ctx.restore();
}
