import type { LevelTheme } from '../../config/levelsConfig';
import type { VehicleId } from '../../config/vehiclesConfig';

const FONT_STACK =
  '"PingFang SC", "Microsoft YaHei", "Hiragino Sans GB", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
const NUM_FONT_STACK = '"Rajdhani", "DIN Alternate", "Arial Narrow", "Segoe UI", sans-serif';

export function uiFont(size: number, weight: number | string = 700, numeric = false): string {
  return `${weight} ${Math.round(size)}px ${numeric ? NUM_FONT_STACK : FONT_STACK}`;
}

let cachedCarbonPattern: CanvasPattern | null = null;

/**
 * 8×8 woven carbon-fiber micro-pattern cached once for 60 FPS dashboard & card textures
 */
export function getCarbonPattern(ctx: CanvasRenderingContext2D): CanvasPattern | null {
  if (cachedCarbonPattern) return cachedCarbonPattern;
  if (typeof document === 'undefined') return null;
  const tile = document.createElement('canvas');
  tile.width = 8;
  tile.height = 8;
  const tctx = tile.getContext('2d');
  if (!tctx) return null;

  tctx.fillStyle = '#0d131f';
  tctx.fillRect(0, 0, 8, 8);
  tctx.fillStyle = '#182234';
  tctx.fillRect(0, 0, 4, 4);
  tctx.fillRect(4, 4, 4, 4);
  tctx.fillStyle = 'rgba(255,255,255,0.045)';
  tctx.fillRect(0, 0, 4, 1);
  tctx.fillRect(4, 4, 4, 1);
  tctx.fillStyle = 'rgba(0,0,0,0.28)';
  tctx.fillRect(0, 3, 4, 1);
  tctx.fillRect(4, 7, 4, 1);

  cachedCarbonPattern = ctx.createPattern(tile, 'repeat');
  return cachedCarbonPattern;
}

export function roundRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const rad = Math.min(r, w * 0.5, h * 0.5);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}

/**
 * Angled racing/armor chamfered rectangle path (top-left & bottom-right chamfer or all 4)
 */
export function chamferRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  c = 12
) {
  const cut = Math.min(c, w * 0.3, h * 0.3);
  ctx.beginPath();
  ctx.moveTo(x + cut, y);
  ctx.lineTo(x + w - cut * 0.45, y);
  ctx.lineTo(x + w, y + cut * 0.45);
  ctx.lineTo(x + w, y + h - cut);
  ctx.lineTo(x + w - cut, y + h);
  ctx.lineTo(x + cut * 0.45, y + h);
  ctx.lineTo(x, y + h - cut * 0.45);
  ctx.lineTo(x, y + cut);
  ctx.closePath();
}

/**
 * Draw beveled metallic skeuomorphic button/panel with press-scale & neon glow
 */
export function drawMetallicButton(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  opts: {
    topColor: string;
    bottomColor: string;
    borderColor: string;
    glowColor?: string;
    glowBlur?: number;
    radius?: number;
    chamfer?: number;
    press?: number;
    hovered?: boolean;
    carbon?: boolean;
  }
) {
  const press = opts.press ?? 0;
  const scale = 1 - press * 0.07; // 0.93 when fully pressed
  const cx = x + w * 0.5;
  const cy = y + h * 0.5;

  ctx.save();
  ctx.translate(cx, cy + press * 1.8);
  ctx.scale(scale, scale);
  ctx.translate(-cx, -cy);

  const trace = () => {
    if (opts.chamfer) {
      chamferRectPath(ctx, x, y, w, h, opts.chamfer);
    } else {
      roundRectPath(ctx, x, y, w, h, opts.radius ?? 12);
    }
  };

  // Outer drop shadow / neon aura
  ctx.save();
  trace();
  ctx.shadowColor = opts.glowColor ?? 'rgba(0,0,0,0.65)';
  ctx.shadowBlur = opts.glowBlur ?? (opts.hovered ? 16 : 10);
  ctx.shadowOffsetY = press > 0.2 ? 1 : 4;
  const grad = ctx.createLinearGradient(x, y, x, y + h);
  grad.addColorStop(0, opts.topColor);
  grad.addColorStop(1, opts.bottomColor);
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.restore();

  // Optional carbon weave inside
  if (opts.carbon) {
    ctx.save();
    trace();
    ctx.clip();
    const pat = getCarbonPattern(ctx);
    if (pat) {
      ctx.globalAlpha = 0.55;
      ctx.fillStyle = pat;
      ctx.fillRect(x, y, w, h);
    }
    ctx.restore();
  }

  // Top metallic specular sheen band
  ctx.save();
  trace();
  ctx.clip();
  const sheen = ctx.createLinearGradient(x, y, x, y + h * 0.52);
  sheen.addColorStop(0, opts.hovered ? 'rgba(255,255,255,0.28)' : 'rgba(255,255,255,0.18)');
  sheen.addColorStop(1, 'rgba(255,255,255,0.0)');
  ctx.fillStyle = sheen;
  ctx.fillRect(x, y, w, h * 0.52);

  // Inner bottom bevel shadow
  const innerShade = ctx.createLinearGradient(x, y + h - 6, x, y + h);
  innerShade.addColorStop(0, 'rgba(0,0,0,0)');
  innerShade.addColorStop(1, 'rgba(0,0,0,0.45)');
  ctx.fillStyle = innerShade;
  ctx.fillRect(x, y + h - 6, w, 6);

  // Inner highlight flash when pressed
  if (press > 0.05) {
    ctx.fillStyle = `rgba(255,255,255,${(press * 0.14).toFixed(3)})`;
    ctx.fillRect(x, y, w, h);
  }
  ctx.restore();

  // Crisp metallic rim stroke
  trace();
  ctx.strokeStyle = opts.borderColor;
  ctx.lineWidth = opts.hovered ? 2.2 : 1.6;
  ctx.stroke();

  ctx.restore();
}

/**
 * Draw 3D spinning gold coin emblem with specular shine
 */
export function draw3DCoinIcon(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  time: number
) {
  ctx.save();
  const shimmer = 0.5 + 0.5 * Math.sin(time * 2.8);

  // Outer gold rim
  const rimGrad = ctx.createLinearGradient(cx - r, cy - r, cx + r, cy + r);
  rimGrad.addColorStop(0, '#fef08a');
  rimGrad.addColorStop(0.45, '#f59e0b');
  rimGrad.addColorStop(1, '#92400e');
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fillStyle = rimGrad;
  ctx.fill();
  ctx.strokeStyle = '#fde047';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  // Inner recessed coin face
  const faceGrad = ctx.createRadialGradient(
    cx - r * 0.25,
    cy - r * 0.25,
    r * 0.1,
    cx,
    cy,
    r * 0.85
  );
  faceGrad.addColorStop(0, '#fef9c3');
  faceGrad.addColorStop(0.5, '#fbbf24');
  faceGrad.addColorStop(1, '#b45309');
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.76, 0, Math.PI * 2);
  ctx.fillStyle = faceGrad;
  ctx.fill();

  // Embossed 4-point star / emblem
  ctx.fillStyle = '#78350f';
  ctx.beginPath();
  const s = r * 0.44;
  ctx.moveTo(cx, cy - s);
  ctx.lineTo(cx + s * 0.32, cy - s * 0.32);
  ctx.lineTo(cx + s, cy);
  ctx.lineTo(cx + s * 0.32, cy + s * 0.32);
  ctx.lineTo(cx, cy + s);
  ctx.lineTo(cx - s * 0.32, cy + s * 0.32);
  ctx.lineTo(cx - s, cy);
  ctx.lineTo(cx - s * 0.32, cy - s * 0.32);
  ctx.closePath();
  ctx.fill();

  // Moving diagonal specular streak
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.9, 0, Math.PI * 2);
  ctx.clip();
  const offset = (shimmer - 0.5) * r * 2.2;
  ctx.fillStyle = 'rgba(255,255,255,0.42)';
  ctx.translate(cx + offset, cy);
  ctx.rotate(Math.PI / 5);
  ctx.fillRect(-r * 0.22, -r * 1.4, r * 0.36, r * 2.8);
  ctx.restore();

  ctx.restore();
}

/**
 * Draw crisp Fuel Dispenser or Electric Lightning Bolt icon
 */
export function drawFuelOrBoltIcon(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  isEV: boolean
) {
  ctx.save();
  ctx.translate(cx, cy);
  if (isEV) {
    ctx.beginPath();
    ctx.moveTo(r * 0.15, -r * 0.95);
    ctx.lineTo(-r * 0.6, r * 0.08);
    ctx.lineTo(0, r * 0.08);
    ctx.lineTo(-r * 0.18, r * 0.95);
    ctx.lineTo(r * 0.62, -r * 0.1);
    ctx.lineTo(r * 0.02, -r * 0.1);
    ctx.closePath();
    ctx.fillStyle = '#34d399';
    ctx.shadowColor = '#10b981';
    ctx.shadowBlur = 8;
    ctx.fill();
  } else {
    // Classic fuel pump silhouette
    ctx.fillStyle = '#fb923c';
    ctx.strokeStyle = '#fdba74';
    ctx.lineWidth = 1.2;
    roundRectPath(ctx, -r * 0.65, -r * 0.78, r * 0.95, r * 1.52, r * 0.2);
    ctx.fill();
    ctx.stroke();
    // Display window
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(-r * 0.48, -r * 0.56, r * 0.62, r * 0.44);
    // Hose & nozzle on right
    ctx.beginPath();
    ctx.moveTo(r * 0.32, -r * 0.38);
    ctx.lineTo(r * 0.62, -r * 0.2);
    ctx.lineTo(r * 0.62, r * 0.48);
    ctx.quadraticCurveTo(r * 0.62, r * 0.72, r * 0.38, r * 0.72);
    ctx.strokeStyle = '#fb923c';
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  ctx.restore();
}

/**
 * Draw circular vitality ring with smiling face icon inside
 */
export function drawVitalityRing(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  energy: number
) {
  ctx.save();
  const frac = Math.max(0, Math.min(1, energy / 100));

  // Background track
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(51,65,85,0.9)';
  ctx.lineWidth = 3.2;
  ctx.stroke();

  // Active vitality arc
  const arcColor = frac < 0.25 ? '#fb7185' : '#f472b6';
  ctx.beginPath();
  ctx.arc(cx, cy, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * frac);
  ctx.strokeStyle = arcColor;
  ctx.lineWidth = 3.4;
  ctx.lineCap = 'round';
  ctx.shadowColor = arcColor;
  ctx.shadowBlur = 7;
  ctx.stroke();
  ctx.shadowBlur = 0;

  // Inner smile face
  ctx.fillStyle = '#fbcfe8';
  ctx.beginPath();
  ctx.arc(cx - r * 0.28, cy - r * 0.14, r * 0.12, 0, Math.PI * 2);
  ctx.arc(cx + r * 0.28, cy - r * 0.14, r * 0.12, 0, Math.PI * 2);
  ctx.fill();

  ctx.beginPath();
  ctx.arc(cx, cy + r * 0.04, r * 0.36, 0.2, Math.PI - 0.2);
  ctx.strokeStyle = '#fbcfe8';
  ctx.lineWidth = 1.7;
  ctx.lineCap = 'round';
  ctx.stroke();

  ctx.restore();
}

export type TopIconType =
  | 'home'
  | 'camera'
  | 'reset_cam'
  | 'zoom_in'
  | 'zoom_out'
  | 'rearview'
  | 'voice'
  | 'headlight_off'
  | 'headlight_low'
  | 'headlight_high'
  | 'wipers'
  | 'crane'
  | 'sound_on'
  | 'sound_off'
  | 'restart'
  | 'exit_car'
  | 'enter_car'
  | 'sprint'
  | 'jump'
  | 'interact'
  | 'fullscreen_enter'
  | 'fullscreen_exit';

/**
 * Crisp hand-drawn vector icons for top-bar metallic buttons
 */
export function drawTopActionIcon(
  ctx: CanvasRenderingContext2D,
  type: TopIconType,
  cx: number,
  cy: number,
  r: number,
  time = 0,
  active = false
) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.strokeStyle = '#f8fafc';
  ctx.fillStyle = '#f8fafc';
  ctx.lineWidth = 1.9;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  switch (type) {
    case 'home': {
      ctx.beginPath();
      ctx.moveTo(-r * 0.82, -r * 0.05);
      ctx.lineTo(0, -r * 0.85);
      ctx.lineTo(r * 0.82, -r * 0.05);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-r * 0.58, -r * 0.1);
      ctx.lineTo(-r * 0.58, r * 0.72);
      ctx.lineTo(r * 0.58, r * 0.72);
      ctx.lineTo(r * 0.58, -r * 0.1);
      ctx.stroke();
      ctx.fillRect(-r * 0.18, r * 0.2, r * 0.36, r * 0.52);
      break;
    }
    case 'camera': {
      roundRectPath(ctx, -r * 0.82, -r * 0.42, r * 1.64, r * 1.08, r * 0.25);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-r * 0.38, -r * 0.42);
      ctx.lineTo(-r * 0.2, -r * 0.72);
      ctx.lineTo(r * 0.2, -r * 0.72);
      ctx.lineTo(r * 0.38, -r * 0.42);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, r * 0.12, r * 0.34, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, r * 0.12, r * 0.12, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'reset_cam': {
      // Precision recenter reticle + curved reset arc
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.68, -Math.PI * 0.72, Math.PI * 0.85);
      ctx.stroke();
      // Arrowhead at top-left of arc
      ctx.beginPath();
      ctx.moveTo(-r * 0.78, -r * 0.56);
      ctx.lineTo(-r * 0.44, -r * 0.24);
      ctx.lineTo(-r * 0.12, -r * 0.56);
      ctx.stroke();
      // Center target dot & micro crosshairs
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.18, 0, Math.PI * 2);
      ctx.fill();
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.44);
      ctx.lineTo(0, -r * 0.28);
      ctx.moveTo(0, r * 0.28);
      ctx.lineTo(0, r * 0.44);
      ctx.moveTo(-r * 0.44, 0);
      ctx.lineTo(-r * 0.28, 0);
      ctx.moveTo(r * 0.28, 0);
      ctx.lineTo(r * 0.44, 0);
      ctx.stroke();
      break;
    }
    case 'zoom_in':
    case 'zoom_out': {
      ctx.beginPath();
      ctx.arc(-r * 0.14, -r * 0.14, r * 0.54, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(r * 0.26, r * 0.26);
      ctx.lineTo(r * 0.76, r * 0.76);
      ctx.lineWidth = 2.4;
      ctx.stroke();
      ctx.lineWidth = 1.7;
      ctx.beginPath();
      ctx.moveTo(-r * 0.38, -r * 0.14);
      ctx.lineTo(r * 0.1, -r * 0.14);
      if (type === 'zoom_in') {
        ctx.moveTo(-r * 0.14, -r * 0.38);
        ctx.lineTo(-r * 0.14, r * 0.1);
      }
      ctx.stroke();
      break;
    }
    case 'rearview': {
      // Stylized eye / rear camera radar
      ctx.beginPath();
      ctx.moveTo(-r * 0.85, 0);
      ctx.quadraticCurveTo(0, -r * 0.76, r * 0.85, 0);
      ctx.quadraticCurveTo(0, r * 0.76, -r * 0.85, 0);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.28, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'voice': {
      // Broadcast megaphone / voice wave
      ctx.beginPath();
      ctx.moveTo(-r * 0.78, -r * 0.22);
      ctx.lineTo(-r * 0.38, -r * 0.22);
      ctx.lineTo(r * 0.18, -r * 0.66);
      ctx.lineTo(r * 0.18, r * 0.66);
      ctx.lineTo(-r * 0.38, r * 0.22);
      ctx.lineTo(-r * 0.78, r * 0.22);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.arc(r * 0.22, 0, r * 0.36, -0.75, 0.75);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(r * 0.22, 0, r * 0.62, -0.75, 0.75);
      ctx.stroke();
      break;
    }
    case 'headlight_off':
    case 'headlight_low':
    case 'headlight_high': {
      const isLow = type === 'headlight_low';
      const isHigh = type === 'headlight_high';
      const col = isHigh ? '#60a5fa' : isLow ? '#4ade80' : '#cbd5e1';
      ctx.strokeStyle = col;
      ctx.fillStyle = col;
      if (isLow || isHigh) {
        ctx.shadowColor = col;
        ctx.shadowBlur = 7;
      }
      // Classic automotive D-shaped headlamp lens dome on right
      ctx.beginPath();
      ctx.arc(r * 0.12, 0, r * 0.56, -Math.PI * 0.5, Math.PI * 0.5);
      ctx.closePath();
      ctx.stroke();
      // 3 crisp light rays projecting left (angled downward for low beam, horizontal for high beam!)
      const slopeY = isHigh ? 0 : r * 0.28;
      [-r * 0.36, 0, r * 0.36].forEach((ry) => {
        ctx.beginPath();
        ctx.moveTo(-r * 0.14, ry);
        ctx.lineTo(-r * 0.84, ry + slopeY);
        ctx.stroke();
      });
      ctx.shadowBlur = 0;
      break;
    }
    case 'wipers': {
      // Curved windshield fan + animated sweeping blade!
      ctx.beginPath();
      ctx.arc(0, r * 0.56, r * 1.15, -Math.PI * 0.82, -Math.PI * 0.18);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, r * 0.56, r * 0.42, -Math.PI * 0.82, -Math.PI * 0.18);
      ctx.strokeStyle = 'rgba(248,250,252,0.45)';
      ctx.stroke();
      const sweep = active ? Math.sin(time * 5.2) * 0.55 : -0.35;
      ctx.strokeStyle = active ? '#7dd3fc' : '#f8fafc';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(0, r * 0.56);
      ctx.lineTo(Math.sin(sweep) * r * 1.05, r * 0.56 - Math.cos(sweep) * r * 1.05);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, r * 0.56, r * 0.14, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'crane': {
      // Rescue crane boom + cable + hook
      ctx.strokeStyle = '#0f172a';
      ctx.fillStyle = '#0f172a';
      ctx.lineWidth = 2.1;
      ctx.beginPath();
      ctx.moveTo(-r * 0.78, r * 0.68);
      ctx.lineTo(-r * 0.25, r * 0.68);
      ctx.moveTo(-r * 0.55, r * 0.68);
      ctx.lineTo(r * 0.48, -r * 0.68);
      ctx.lineTo(r * 0.65, -r * 0.52);
      ctx.stroke();
      // Cable & hook
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(r * 0.48, -r * 0.62);
      ctx.lineTo(r * 0.48, r * 0.22);
      ctx.arc(r * 0.32, r * 0.34, r * 0.18, 0, Math.PI * 1.25);
      ctx.stroke();
      break;
    }
    case 'sound_on':
    case 'sound_off': {
      ctx.beginPath();
      ctx.moveTo(-r * 0.72, -r * 0.24);
      ctx.lineTo(-r * 0.35, -r * 0.24);
      ctx.lineTo(r * 0.08, -r * 0.64);
      ctx.lineTo(r * 0.08, r * 0.64);
      ctx.lineTo(-r * 0.35, r * 0.24);
      ctx.lineTo(-r * 0.72, r * 0.24);
      ctx.closePath();
      ctx.fill();
      if (type === 'sound_on') {
        ctx.beginPath();
        ctx.arc(r * 0.16, 0, r * 0.38, -0.7, 0.7);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(r * 0.16, 0, r * 0.64, -0.75, 0.75);
        ctx.stroke();
      } else {
        ctx.strokeStyle = '#fecdd3';
        ctx.beginPath();
        ctx.moveTo(r * 0.28, -r * 0.3);
        ctx.lineTo(r * 0.76, r * 0.3);
        ctx.moveTo(r * 0.76, -r * 0.3);
        ctx.lineTo(r * 0.28, r * 0.3);
        ctx.stroke();
      }
      break;
    }
    case 'restart': {
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.62, -Math.PI * 0.75, Math.PI * 0.85);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-r * 0.72, -r * 0.62);
      ctx.lineTo(-r * 0.44, -r * 0.26);
      ctx.lineTo(-r * 0.08, -r * 0.56);
      ctx.stroke();
      break;
    }
    case 'exit_car': {
      // Open door silhouette + walking figure stepping out right
      ctx.beginPath();
      ctx.moveTo(-r * 0.78, -r * 0.65);
      ctx.lineTo(-r * 0.25, -r * 0.65);
      ctx.lineTo(-r * 0.25, r * 0.65);
      ctx.lineTo(-r * 0.78, r * 0.65);
      ctx.stroke();
      // Outward arrow
      ctx.beginPath();
      ctx.moveTo(-r * 0.45, 0);
      ctx.lineTo(r * 0.12, 0);
      ctx.moveTo(-r * 0.06, -r * 0.24);
      ctx.lineTo(r * 0.16, 0);
      ctx.lineTo(-r * 0.06, r * 0.24);
      ctx.stroke();
      // Walking person on right
      ctx.beginPath();
      ctx.arc(r * 0.54, -r * 0.52, r * 0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(r * 0.54, -r * 0.28);
      ctx.lineTo(r * 0.48, r * 0.24);
      ctx.lineTo(r * 0.24, r * 0.72);
      ctx.moveTo(r * 0.48, r * 0.24);
      ctx.lineTo(r * 0.76, r * 0.72);
      ctx.moveTo(r * 0.3, -r * 0.04);
      ctx.lineTo(r * 0.78, -r * 0.08);
      ctx.stroke();
      break;
    }
    case 'enter_car': {
      // Crisp car silhouette with steering wheel / entry arrow
      roundRectPath(ctx, -r * 0.78, -r * 0.16, r * 1.56, r * 0.64, r * 0.2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-r * 0.52, -r * 0.16);
      ctx.lineTo(-r * 0.3, -r * 0.66);
      ctx.lineTo(r * 0.3, -r * 0.66);
      ctx.lineTo(r * 0.52, -r * 0.16);
      ctx.stroke();
      // Wheels
      ctx.beginPath();
      ctx.arc(-r * 0.45, r * 0.52, r * 0.2, 0, Math.PI * 2);
      ctx.arc(r * 0.45, r * 0.52, r * 0.2, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'sprint': {
      // Dynamic forward runner + twin speed wind streaks
      ctx.beginPath();
      ctx.arc(r * 0.35, -r * 0.58, r * 0.21, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(r * 0.22, -r * 0.3);
      ctx.lineTo(-r * 0.06, r * 0.14);
      ctx.lineTo(r * 0.44, r * 0.35);
      ctx.lineTo(r * 0.22, r * 0.78);
      ctx.moveTo(-r * 0.06, r * 0.14);
      ctx.lineTo(-r * 0.52, r * 0.66);
      ctx.moveTo(-r * 0.36, -r * 0.14);
      ctx.lineTo(r * 0.18, -r * 0.2);
      ctx.lineTo(r * 0.66, -r * 0.02);
      ctx.stroke();
      // Speed streaks on left
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(-r * 0.84, -r * 0.35);
      ctx.lineTo(-r * 0.46, -r * 0.35);
      ctx.moveTo(-r * 0.88, r * 0.06);
      ctx.lineTo(-r * 0.54, r * 0.06);
      ctx.stroke();
      break;
    }
    case 'jump': {
      // Upward leaping chevron + kinetic arc
      ctx.beginPath();
      ctx.moveTo(0, r * 0.7);
      ctx.lineTo(0, -r * 0.62);
      ctx.moveTo(-r * 0.48, -r * 0.18);
      ctx.lineTo(0, -r * 0.68);
      ctx.lineTo(r * 0.48, -r * 0.18);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-r * 0.56, r * 0.66);
      ctx.quadraticCurveTo(0, r * 0.38, r * 0.56, r * 0.66);
      ctx.stroke();
      break;
    }
    case 'interact': {
      // Sparkling 4-point interaction diamond + hand touch ring
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.72, 0, Math.PI * 2);
      ctx.stroke();
      const s = r * 0.48;
      ctx.beginPath();
      ctx.moveTo(0, -s);
      ctx.lineTo(s * 0.3, -s * 0.3);
      ctx.lineTo(s, 0);
      ctx.lineTo(s * 0.3, s * 0.3);
      ctx.lineTo(0, s);
      ctx.lineTo(-s * 0.3, s * 0.3);
      ctx.lineTo(-s, 0);
      ctx.lineTo(-s * 0.3, -s * 0.3);
      ctx.closePath();
      ctx.fill();
      break;
    }
    case 'fullscreen_enter': {
      // Crisp 4 outward-expanding corner brackets
      const o = r * 0.72;
      const len = r * 0.42;
      ctx.lineWidth = 2.1;
      // Top-left
      ctx.beginPath();
      ctx.moveTo(-o, -o + len);
      ctx.lineTo(-o, -o);
      ctx.lineTo(-o + len, -o);
      // Top-right
      ctx.moveTo(o - len, -o);
      ctx.lineTo(o, -o);
      ctx.lineTo(o, -o + len);
      // Bottom-right
      ctx.moveTo(o, o - len);
      ctx.lineTo(o, o);
      ctx.lineTo(o - len, o);
      // Bottom-left
      ctx.moveTo(-o + len, o);
      ctx.lineTo(-o, o);
      ctx.lineTo(-o, o - len);
      ctx.stroke();
      break;
    }
    case 'fullscreen_exit': {
      // Crisp 4 inward-contracting corner brackets with glowing cyan highlight
      const o = r * 0.72;
      const mid = r * 0.24;
      ctx.strokeStyle = '#7dd3fc';
      ctx.lineWidth = 2.1;
      // Top-left pointing inward
      ctx.beginPath();
      ctx.moveTo(-o, -mid);
      ctx.lineTo(-mid, -mid);
      ctx.lineTo(-mid, -o);
      // Top-right pointing inward
      ctx.moveTo(mid, -o);
      ctx.lineTo(mid, -mid);
      ctx.lineTo(o, -mid);
      // Bottom-right pointing inward
      ctx.moveTo(o, mid);
      ctx.lineTo(mid, mid);
      ctx.lineTo(mid, o);
      // Bottom-left pointing inward
      ctx.moveTo(-mid, o);
      ctx.lineTo(-mid, mid);
      ctx.lineTo(-o, mid);
      ctx.stroke();
      break;
    }
  }
  ctx.restore();
}

/**
 * Hand-drawn miniature vector scene illustrations for the 8 level themes on the 100-level cards
 */
export function drawThemeIllustration(
  ctx: CanvasRenderingContext2D,
  theme: LevelTheme,
  cx: number,
  cy: number,
  r: number
) {
  ctx.save();
  ctx.translate(cx, cy);

  // Dark metallic emblem socket
  const bg = ctx.createRadialGradient(-r * 0.25, -r * 0.25, r * 0.1, 0, 0, r);
  bg.addColorStop(0, '#1e293b');
  bg.addColorStop(1, '#090d16');
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fillStyle = bg;
  ctx.fill();
  ctx.strokeStyle = 'rgba(148,163,184,0.35)';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(0, 0, r - 1.5, 0, Math.PI * 2);
  ctx.clip();

  switch (theme) {
    case 'town': {
      // Sunlit boulevard road + green trees
      ctx.fillStyle = '#334155';
      ctx.beginPath();
      ctx.moveTo(-r * 0.55, r);
      ctx.lineTo(-r * 0.15, -r * 0.1);
      ctx.lineTo(r * 0.15, -r * 0.1);
      ctx.lineTo(r * 0.55, r);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(0, r * 0.9);
      ctx.lineTo(0, 0);
      ctx.stroke();
      // Left & right stylized trees
      ctx.fillStyle = '#22c55e';
      ctx.beginPath();
      ctx.arc(-r * 0.52, -r * 0.1, r * 0.3, 0, Math.PI * 2);
      ctx.arc(r * 0.52, -r * 0.15, r * 0.28, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#f59e0b';
      ctx.beginPath();
      ctx.arc(0, -r * 0.55, r * 0.22, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'intersection': {
      // Traffic signal housing + glowing R/Y/G lamps
      roundRectPath(ctx, -r * 0.3, -r * 0.72, r * 0.6, r * 1.44, r * 0.18);
      ctx.fillStyle = '#0f172a';
      ctx.fill();
      ctx.strokeStyle = '#64748b';
      ctx.lineWidth = 1.2;
      ctx.stroke();
      const lamps: [number, string][] = [
        [-r * 0.42, '#ef4444'],
        [0, '#facc15'],
        [r * 0.42, '#22c55e']
      ];
      lamps.forEach(([ly, col]) => {
        ctx.beginPath();
        ctx.arc(0, ly, r * 0.15, 0, Math.PI * 2);
        ctx.fillStyle = col;
        ctx.shadowColor = col;
        ctx.shadowBlur = 5;
        ctx.fill();
      });
      ctx.shadowBlur = 0;
      break;
    }
    case 'roundabout': {
      // Concentric rotary + central emerald island + arrows
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.68, 0, Math.PI * 2);
      ctx.strokeStyle = '#64748b';
      ctx.lineWidth = r * 0.34;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.3, 0, Math.PI * 2);
      ctx.fillStyle = '#10b981';
      ctx.fill();
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.13, 0, Math.PI * 2);
      ctx.fillStyle = '#38bdf8';
      ctx.fill();
      ctx.strokeStyle = '#f8fafc';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.68, -0.4, 1.3);
      ctx.stroke();
      break;
    }
    case 'underground': {
      // Arched concrete tunnel portal + neon light bar + B2
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(0, r * 0.25, r * 0.64, Math.PI, 0);
      ctx.lineTo(r * 0.64, r * 0.72);
      ctx.lineTo(-r * 0.64, r * 0.72);
      ctx.closePath();
      ctx.fillStyle = '#0f172a';
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#7dd3fc';
      ctx.font = uiFont(r * 0.56, 900, true);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('B2', 0, r * 0.22);
      break;
    }
    case 'highway': {
      // Cable-stayed suspension bridge + expressway deck
      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(-r * 0.42, r * 0.62);
      ctx.lineTo(-r * 0.42, -r * 0.55);
      ctx.moveTo(r * 0.42, r * 0.62);
      ctx.lineTo(r * 0.42, -r * 0.55);
      ctx.stroke();
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(-r * 0.85, r * 0.35);
      ctx.lineTo(-r * 0.42, -r * 0.5);
      ctx.lineTo(0, r * 0.35);
      ctx.lineTo(r * 0.42, -r * 0.5);
      ctx.lineTo(r * 0.85, r * 0.35);
      ctx.stroke();
      ctx.fillStyle = '#f59e0b';
      ctx.fillRect(-r * 0.9, r * 0.32, r * 1.8, r * 0.2);
      break;
    }
    case 'mountain': {
      // Snow-capped twin peaks + winding road
      ctx.fillStyle = '#475569';
      ctx.beginPath();
      ctx.moveTo(-r * 0.95, r * 0.72);
      ctx.lineTo(-r * 0.22, -r * 0.58);
      ctx.lineTo(r * 0.45, r * 0.72);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#64748b';
      ctx.beginPath();
      ctx.moveTo(-r * 0.1, r * 0.72);
      ctx.lineTo(r * 0.42, -r * 0.38);
      ctx.lineTo(r * 0.95, r * 0.72);
      ctx.closePath();
      ctx.fill();
      // Snow cap
      ctx.fillStyle = '#f8fafc';
      ctx.beginPath();
      ctx.moveTo(-r * 0.22, -r * 0.58);
      ctx.lineTo(-r * 0.42, -r * 0.18);
      ctx.lineTo(-r * 0.04, -r * 0.18);
      ctx.closePath();
      ctx.fill();
      // Winding S-curve ribbon
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-r * 0.45, r * 0.75);
      ctx.bezierCurveTo(r * 0.35, r * 0.42, -r * 0.35, r * 0.12, r * 0.28, -r * 0.02);
      ctx.stroke();
      break;
    }
    case 'multistory': {
      // Multi-deck concrete garage + ramp + P sign
      ctx.fillStyle = '#64748b';
      ctx.fillRect(-r * 0.72, r * 0.32, r * 1.44, r * 0.24);
      ctx.fillRect(-r * 0.72, -r * 0.18, r * 1.15, r * 0.22);
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(r * 0.62, r * 0.32);
      ctx.lineTo(r * 0.22, -r * 0.16);
      ctx.stroke();
      ctx.fillStyle = '#38bdf8';
      ctx.font = uiFont(r * 0.62, 900, true);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('P', -r * 0.26, -r * 0.5);
      break;
    }
    case 'skyscraper': {
      // Glass skyscraper + glowing rooftop Helipad H
      ctx.fillStyle = '#1e3a8a';
      ctx.fillRect(-r * 0.48, -r * 0.22, r * 0.96, r * 1.05);
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 1.4;
      ctx.strokeRect(-r * 0.48, -r * 0.22, r * 0.96, r * 1.05);
      // Rooftop H ring
      ctx.beginPath();
      ctx.arc(0, -r * 0.46, r * 0.34, 0, Math.PI * 2);
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 1.8;
      ctx.stroke();
      ctx.fillStyle = '#facc15';
      ctx.font = uiFont(r * 0.48, 900, true);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('H', 0, -r * 0.44);
      break;
    }
    case 'elevator_tower': {
      // Multi-story glass parking tower + glowing vertical car elevator shaft + upward chevron
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(-r * 0.7, -r * 0.65, r * 0.88, r * 1.45);
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 1.2;
      ctx.strokeRect(-r * 0.7, -r * 0.65, r * 0.88, r * 1.45);
      // Multi-floor glowing horizontal slabs
      ctx.fillStyle = '#7dd3fc';
      for (let f = 0; f < 4; f++) {
        ctx.fillRect(-r * 0.62, -r * 0.46 + f * r * 0.34, r * 0.72, r * 0.1);
      }
      // Vertical glass elevator shaft on right side
      ctx.fillStyle = 'rgba(56, 189, 248, 0.25)';
      ctx.fillRect(r * 0.22, -r * 0.68, r * 0.44, r * 1.48);
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 1.3;
      ctx.strokeRect(r * 0.22, -r * 0.68, r * 0.44, r * 1.48);
      // Glowing gold elevator cab + upward indicator
      ctx.fillStyle = '#fbbf24';
      ctx.shadowColor = '#f59e0b';
      ctx.shadowBlur = 5;
      ctx.fillRect(r * 0.27, -r * 0.14, r * 0.34, r * 0.32);
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#4ade80';
      ctx.beginPath();
      ctx.moveTo(r * 0.44, -r * 0.56);
      ctx.lineTo(r * 0.3, -r * 0.32);
      ctx.lineTo(r * 0.58, -r * 0.32);
      ctx.closePath();
      ctx.fill();
      break;
    }
  }
  ctx.restore();
}

/**
 * Crisp side-profile vehicle silhouette emblem for level cards
 */
export function drawVehicleSilhouette(
  ctx: CanvasRenderingContext2D,
  vehicleId: VehicleId,
  x: number,
  y: number,
  w: number,
  accentColor: string,
  isPolice = false
) {
  ctx.save();
  ctx.translate(x, y);
  const h = w * 0.42;

  ctx.fillStyle = accentColor;
  ctx.beginPath();
  if (vehicleId === 'pickup') {
    ctx.moveTo(0, h * 0.72);
    ctx.lineTo(0, h * 0.35);
    ctx.lineTo(w * 0.22, h * 0.32);
    ctx.lineTo(w * 0.34, 0);
    ctx.lineTo(w * 0.62, 0);
    ctx.lineTo(w * 0.65, h * 0.34);
    ctx.lineTo(w, h * 0.34);
    ctx.lineTo(w, h * 0.72);
  } else if (vehicleId === 'suv') {
    ctx.moveTo(0, h * 0.74);
    ctx.lineTo(0, h * 0.34);
    ctx.lineTo(w * 0.2, h * 0.3);
    ctx.lineTo(w * 0.32, 0);
    ctx.lineTo(w * 0.86, 0);
    ctx.lineTo(w, h * 0.34);
    ctx.lineTo(w, h * 0.74);
  } else if (vehicleId === 'ev') {
    // Sleek coupe roofline
    ctx.moveTo(0, h * 0.74);
    ctx.lineTo(0, h * 0.44);
    ctx.quadraticCurveTo(w * 0.22, h * 0.24, w * 0.46, h * 0.04);
    ctx.quadraticCurveTo(w * 0.75, h * 0.04, w, h * 0.42);
    ctx.lineTo(w, h * 0.74);
  } else {
    // Sedan / Police cruiser
    ctx.moveTo(0, h * 0.74);
    ctx.lineTo(0, h * 0.38);
    ctx.lineTo(w * 0.22, h * 0.32);
    ctx.lineTo(w * 0.36, h * 0.04);
    ctx.lineTo(w * 0.72, h * 0.04);
    ctx.lineTo(w * 0.86, h * 0.34);
    ctx.lineTo(w, h * 0.38);
    ctx.lineTo(w, h * 0.74);
  }
  ctx.closePath();
  ctx.fill();

  // Police lightbar
  if (isPolice) {
    ctx.fillStyle = '#ef4444';
    ctx.fillRect(w * 0.46, -h * 0.12, w * 0.08, h * 0.14);
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(w * 0.54, -h * 0.12, w * 0.08, h * 0.14);
  }

  // Wheels
  ctx.fillStyle = '#0f172a';
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 1.2;
  [w * 0.22, w * 0.78].forEach((wx) => {
    ctx.beginPath();
    ctx.arc(wx, h * 0.76, h * 0.24, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  });

  ctx.restore();
}

/**
 * Draw 3 sculpted 3D star rating emblems
 */
export function drawStarRating(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  starRadius: number,
  litCount: number
) {
  ctx.save();
  const gap = starRadius * 2.35;
  for (let i = 0; i < 3; i++) {
    const cx = x + i * gap;
    const cy = y;
    const lit = i < litCount;

    ctx.beginPath();
    for (let p = 0; p < 10; p++) {
      const ang = -Math.PI / 2 + (p * Math.PI) / 5;
      const rad = p % 2 === 0 ? starRadius : starRadius * 0.46;
      const px = cx + Math.cos(ang) * rad;
      const py = cy + Math.sin(ang) * rad;
      if (p === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();

    if (lit) {
      const g = ctx.createLinearGradient(cx, cy - starRadius, cx, cy + starRadius);
      g.addColorStop(0, '#fef08a');
      g.addColorStop(0.55, '#f59e0b');
      g.addColorStop(1, '#b45309');
      ctx.fillStyle = g;
      ctx.shadowColor = 'rgba(251,191,36,0.75)';
      ctx.shadowBlur = 7;
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.strokeStyle = '#fef9c3';
      ctx.lineWidth = 0.9;
      ctx.stroke();
    } else {
      ctx.fillStyle = 'rgba(30,41,59,0.9)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(100,116,139,0.55)';
      ctx.lineWidth = 1;
      ctx.stroke();
    }
  }
  ctx.restore();
}

/**
 * Word-wrap CJK/Latin text cleanly into maxLines with ellipsis
 */
export function drawWrappedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number,
  maxLines: number
) {
  let line = '';
  let lineIdx = 0;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    const test = line + ch;
    if (ctx.measureText(test).width > maxWidth && line.length > 0) {
      if (lineIdx === maxLines - 1) {
        ctx.fillText(line.slice(0, Math.max(1, line.length - 1)) + '…', x, y + lineIdx * lineHeight);
        return;
      }
      ctx.fillText(line, x, y + lineIdx * lineHeight);
      line = ch;
      lineIdx++;
    } else {
      line = test;
    }
  }
  if (line) {
    ctx.fillText(line, x, y + lineIdx * lineHeight);
  }
}
