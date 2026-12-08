export type HitboxShape =
  | { type: 'rect'; x: number; y: number; w: number; h: number; r?: number }
  | { type: 'circle'; cx: number; cy: number; radius: number };

export type HitboxKind =
  | 'button'
  | 'wheel'
  | 'wheel_horn'
  | 'pedal_brake'
  | 'pedal_gas'
  | 'gear_track'
  | 'joystick'
  | 'walk_sprint'
  | 'card'
  | 'scrollbar'
  | 'modal_backdrop';

export interface CanvasHitbox {
  id: string;
  kind: HitboxKind;
  shape: HitboxShape;
  priority: number;
  cursor?: string;
  /** Optional payload for cards, gears, foods, dash toys, etc. */
  data?: Record<string, unknown>;
  /** Click callback (invoked on pointerup inside same hitbox, or instant tap for HUD triggers) */
  onTap?: () => void;
  /** Instant press callback (invoked immediately on pointerdown for zero-latency HUD switches) */
  onPress?: (x: number, y: number) => void;
}

export interface RippleEffect {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  alpha: number;
  color: string;
}

export interface ConfettiParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  rot: number;
  vRot: number;
}

export interface UIAnimState {
  time: number;
  /** Animated press depth 0..1 per hitbox id */
  pressAnim: Map<string, number>;
  /** Currently held hitbox ids (supports multi-touch) */
  pressedIds: Set<string>;
  /** Currently hovered hitbox id (mouse) */
  hoverId: string | null;
  /** Active click/tap ripples */
  ripples: RippleEffect[];
  /** Smooth animated shifter position: 0 = P, 1 = R, 2 = D */
  gearKnobPos: number;
  /** Smooth animated speedometer needle (0..120) */
  smoothSpeed: number;
  /** Smooth pedal depression (0..1) */
  brakeDepth: number;
  gasDepth: number;
  /** Victory modal confetti */
  confetti: ConfettiParticle[];
  confettiActive: boolean;
  /** Real-time browser fullscreen state (synced with fullscreenchange & ESC key) */
  isFullscreen: boolean;
}

export function hitTestShape(shape: HitboxShape, x: number, y: number): boolean {
  if (shape.type === 'circle') {
    const dx = x - shape.cx;
    const dy = y - shape.cy;
    return dx * dx + dy * dy <= shape.radius * shape.radius;
  }
  return x >= shape.x && x <= shape.x + shape.w && y >= shape.y && y <= shape.y + shape.h;
}

export function findTopHitbox(hitboxes: CanvasHitbox[], x: number, y: number): CanvasHitbox | null {
  let best: CanvasHitbox | null = null;
  for (let i = hitboxes.length - 1; i >= 0; i--) {
    const hb = hitboxes[i];
    if (hitTestShape(hb.shape, x, y)) {
      if (!best || hb.priority >= best.priority) {
        best = hb;
      }
    }
  }
  return best;
}
