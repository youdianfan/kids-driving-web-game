import React, { useEffect, useRef } from 'react';
import { useGameStore, type GearMode } from '../../store/useGameStore';
import { carAudio } from '../../utils/CarAudio';
import { isBrowserFullscreen, subscribeFullscreenChange } from '../../utils/fullscreen';
import { registerRearViewCanvas, vehicleRuntime } from '../../utils/vehicleRuntime';
import { soundFX } from '../../utils/voiceGuide';
import { renderCanvasHUD } from './canvasHudRenderer';
import { renderCanvasMenu, type MenuScrollState } from './canvasMenuRenderer';
import {
  findTopHitbox,
  type CanvasHitbox,
  type UIAnimState
} from './canvasUITypes';

interface ClaimedPointer {
  hitbox: CanvasHitbox;
  startX: number;
  startY: number;
  lastX: number;
  lastY: number;
  lastTime: number;
  movedDist: number;
  isMenuScroll: boolean;
  isScrollbarDrag: boolean;
  lastGear?: GearMode;
}

const CONFETTI_COLORS = ['#fbbf24', '#34d399', '#38bdf8', '#f472b6', '#fb7185', '#a78bfa'];

function spawnVictoryConfetti(viewW: number, viewH: number) {
  const arr = [];
  for (let i = 0; i < 64; i++) {
    const angle = -Math.PI * 0.5 + (Math.random() - 0.5) * 1.4;
    const speed = 220 + Math.random() * 340;
    arr.push({
      x: viewW * (0.25 + Math.random() * 0.5),
      y: viewH * 0.42 + (Math.random() - 0.5) * 60,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 80,
      size: 6 + Math.random() * 6,
      color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
      rot: Math.random() * Math.PI * 2,
      vRot: (Math.random() - 0.5) * 9
    });
  }
  return arr;
}

/**
 * Full-Screen Retina HiDPI Pure Canvas 2D Game UI Manager:
 * - Zero HTML <button> or card <div> elements (100% Canvas 2D skeuomorphic rendering at 60 FPS)
 * - True multi-touch concurrent hit-testing (steer + gas/brake + shift + blinkers simultaneously)
 * - Seamless capture-phase event passthrough so empty 3D areas retain 360° camera orbit & pinch zoom
 */
export const CanvasUIManager: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const hitboxesRef = useRef<CanvasHitbox[]>([]);
  const claimedPointersRef = useRef<Map<number, ClaimedPointer>>(new Map());
  const gasPointersRef = useRef<Set<number>>(new Set());
  const brakePointersRef = useRef<Set<number>>(new Set());
  const sprintPointersRef = useRef<Set<number>>(new Set());

  const scrollRef = useRef<MenuScrollState>({
    scrollY: 0,
    velocityY: 0,
    maxScrollY: 0,
    headerHeight: 80,
    contentHeight: 800,
    scrollbarTrack: { x: 0, y: 0, w: 0, h: 0 },
    scrollbarThumb: { x: 0, y: 0, w: 0, h: 0 }
  });

  const animRef = useRef<UIAnimState>({
    time: 0,
    pressAnim: new Map(),
    pressedIds: new Set(),
    hoverId: null,
    ripples: [],
    gearKnobPos: 2, // D = 2
    smoothSpeed: 0,
    brakeDepth: 0,
    gasDepth: 0,
    confetti: [],
    confettiActive: false,
    isFullscreen: isBrowserFullscreen()
  });

  // Keep Canvas UI fullscreen button icon synced in real time (including ESC key exits!)
  useEffect(() => {
    animRef.current.isFullscreen = isBrowserFullscreen();
    return subscribeFullscreenChange((isFs) => {
      animRef.current.isFullscreen = isFs;
    });
  }, []);

  // Register high-definition detached offscreen canvas for WebGL rear-view camera FBO blitting (Zero DOM!)
  useEffect(() => {
    const offscreen = document.createElement('canvas');
    offscreen.width = 512;
    offscreen.height = 320;
    registerRearViewCanvas(offscreen);
    return () => {
      registerRearViewCanvas(null);
    };
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { alpha: true });
    if (!ctx) return;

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

    const addRipple = (x: number, y: number, color = '#38bdf8', maxRadius = 46) => {
      animRef.current.ripples.push({
        x,
        y,
        radius: 6,
        maxRadius,
        alpha: 0.72,
        color
      });
    };

    const updateWheelFromPoint = (hb: CanvasHitbox, px: number, py: number) => {
      if (hb.shape.type !== 'circle') return;
      const dx = px - hb.shape.cx;
      const dy = py - hb.shape.cy;
      const diam = hb.shape.radius * 2;
      const horizFactor = dx / (diam * 0.45);
      const radialDist = Math.hypot(dx, dy);
      let next = horizFactor;
      if (radialDist > diam * 0.22 && dy < diam * 0.18) {
        const ang = Math.atan2(dx, -dy);
        const angFactor = ang / (Math.PI * 0.68);
        next = horizFactor * 0.55 + angFactor * 0.45;
      }
      useGameStore.getState().setDrivingInputs({ steering: Math.max(-1, Math.min(1, next)) });
    };

    const updateJoystickFromPoint = (hb: CanvasHitbox, px: number, py: number) => {
      if (hb.shape.type !== 'circle') return;
      const maxTravel = Math.max(24, (hb.shape.radius - 22) * 0.68);
      let nx = (px - hb.shape.cx) / maxTravel;
      let ny = -(py - hb.shape.cy) / maxTravel; // UP on screen = +Y forward!
      const mag = Math.hypot(nx, ny);
      if (mag > 1) {
        nx /= mag;
        ny /= mag;
      }
      vehicleRuntime.walkInput.x = nx;
      vehicleRuntime.walkInput.y = ny;
    };

    const updateGearFromPoint = (hb: CanvasHitbox, px: number): GearMode => {
      if (hb.shape.type !== 'rect') return useGameStore.getState().gear;
      const rel = (px - hb.shape.x) / Math.max(1, hb.shape.w);
      const next: GearMode = rel < 0.34 ? 'P' : rel < 0.66 ? 'R' : 'D';
      if (useGameStore.getState().gear !== next) {
        soundFX.playGearShift();
        useGameStore.getState().setGear(next);
      }
      return next;
    };

    const updateMenuScrollFromThumb = (py: number) => {
      const sc = scrollRef.current;
      const tr = sc.scrollbarTrack;
      const th = sc.scrollbarThumb;
      const usable = Math.max(1, tr.h - th.h);
      const frac = Math.max(0, Math.min(1, (py - tr.y - th.h * 0.5) / usable));
      sc.scrollY = frac * sc.maxScrollY;
      sc.velocityY = 0;
    };

    // ==================== MULTI-TOUCH CAPTURE-PHASE POINTER ENGINE ====================
    const onPointerDown = (e: PointerEvent) => {
      const stNow = useGameStore.getState();
      if (stNow.alphabetChallengeActive || stNow.isLevelLoading) return;
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      const x = e.clientX;
      const y = e.clientY;
      const screen = useGameStore.getState().screen;
      const hb = findTopHitbox(hitboxesRef.current, x, y);

      if (screen === 'menu') {
        soundFX.unlock();
        const isScrollDragArea = y > scrollRef.current.headerHeight;
        const isScrollbar = hb?.kind === 'scrollbar';
        if (isScrollbar) {
          e.preventDefault();
          e.stopPropagation();
          updateMenuScrollFromThumb(y);
          claimedPointersRef.current.set(e.pointerId, {
            hitbox: hb,
            startX: x,
            startY: y,
            lastX: x,
            lastY: y,
            lastTime: performance.now(),
            movedDist: 0,
            isMenuScroll: false,
            isScrollbarDrag: true
          });
          return;
        }

        if (hb) {
          animRef.current.pressedIds.add(hb.id);
          if (hb.kind === 'button') {
            addRipple(x, y, '#fbbf24', 52);
          }
          claimedPointersRef.current.set(e.pointerId, {
            hitbox: hb,
            startX: x,
            startY: y,
            lastX: x,
            lastY: y,
            lastTime: performance.now(),
            movedDist: 0,
            isMenuScroll: hb.kind === 'card',
            isScrollbarDrag: false
          });
          scrollRef.current.velocityY = 0;
        } else if (isScrollDragArea) {
          claimedPointersRef.current.set(e.pointerId, {
            hitbox: {
              id: 'menu-bg-scroll',
              kind: 'modal_backdrop',
              shape: { type: 'rect', x: 0, y: 0, w: viewW, h: viewH },
              priority: 0
            },
            startX: x,
            startY: y,
            lastX: x,
            lastY: y,
            lastTime: performance.now(),
            movedDist: 0,
            isMenuScroll: true,
            isScrollbarDrag: false
          });
          scrollRef.current.velocityY = 0;
        }
        return;
      }

      // Playing mode: pass empty 3D scene space straight through to WebGL / CameraRig!
      if (!hb) return;

      // Claim this pointer exclusively for Canvas HUD so CameraRig never orbits from HUD taps!
      e.stopPropagation();
      e.stopImmediatePropagation();
      soundFX.unlock();
      carAudio.unlock();

      animRef.current.pressedIds.add(hb.id);
      const claim: ClaimedPointer = {
        hitbox: hb,
        startX: x,
        startY: y,
        lastX: x,
        lastY: y,
        lastTime: performance.now(),
        movedDist: 0,
        isMenuScroll: false,
        isScrollbarDrag: false
      };
      claimedPointersRef.current.set(e.pointerId, claim);

      if (hb.kind === 'wheel') {
        updateWheelFromPoint(hb, x, y);
      } else if (hb.kind === 'joystick') {
        updateJoystickFromPoint(hb, x, y);
      } else if (hb.kind === 'walk_sprint') {
        sprintPointersRef.current.add(e.pointerId);
        vehicleRuntime.walkInput.sprint = true;
        addRipple(x, y, '#fb923c', 40);
      } else if (hb.kind === 'wheel_horn') {
        addRipple(x, y, '#f8fafc', 36);
        hb.onPress?.(x, y);
      } else if (hb.kind === 'pedal_brake') {
        brakePointersRef.current.add(e.pointerId);
        useGameStore.getState().setDrivingInputs({ brake: 1 });
        addRipple(x, y, '#ef4444', 44);
      } else if (hb.kind === 'pedal_gas') {
        gasPointersRef.current.add(e.pointerId);
        useGameStore.getState().setDrivingInputs({ throttle: 1 });
        addRipple(x, y, '#10b981', 44);
      } else if (hb.kind === 'gear_track') {
        claim.lastGear = updateGearFromPoint(hb, x);
        addRipple(x, y, '#fbbf24', 36);
      } else if (hb.kind === 'button') {
        addRipple(x, y, '#38bdf8', 38);
        hb.onPress?.(x, y);
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      const stNow = useGameStore.getState();
      if (stNow.alphabetChallengeActive || stNow.isLevelLoading) return;
      const x = e.clientX;
      const y = e.clientY;
      const claim = claimedPointersRef.current.get(e.pointerId);

      if (!claim) {
        // Mouse hover tracking + dynamic cursor feedback
        if (e.pointerType === 'mouse') {
          const hovered = findTopHitbox(hitboxesRef.current, x, y);
          animRef.current.hoverId =
            hovered && hovered.kind !== 'modal_backdrop' ? hovered.id : null;
          document.body.style.cursor = hovered?.cursor ?? 'default';
        }
        return;
      }

      e.stopPropagation();
      const dx = x - claim.lastX;
      const dy = y - claim.lastY;
      const now = performance.now();
      const dtMs = Math.max(4, now - claim.lastTime);
      claim.movedDist += Math.hypot(dx, dy);
      claim.lastX = x;
      claim.lastY = y;
      claim.lastTime = now;

      if (claim.isScrollbarDrag) {
        updateMenuScrollFromThumb(y);
        return;
      }

      if (claim.isMenuScroll) {
        // Cancel card press visual once user drags to scroll
        if (claim.movedDist > 8) {
          animRef.current.pressedIds.delete(claim.hitbox.id);
        }
        scrollRef.current.scrollY = Math.max(
          0,
          Math.min(scrollRef.current.maxScrollY, scrollRef.current.scrollY - dy)
        );
        scrollRef.current.velocityY = (-dy / dtMs) * 1000;
        return;
      }

      if (claim.hitbox.kind === 'wheel') {
        updateWheelFromPoint(claim.hitbox, x, y);
      } else if (claim.hitbox.kind === 'joystick') {
        updateJoystickFromPoint(claim.hitbox, x, y);
      } else if (claim.hitbox.kind === 'gear_track') {
        claim.lastGear = updateGearFromPoint(claim.hitbox, x);
      }
    };

    const onPointerUpOrCancel = (e: PointerEvent) => {
      const claim = claimedPointersRef.current.get(e.pointerId);
      if (!claim) return;

      e.stopPropagation();
      claimedPointersRef.current.delete(e.pointerId);
      animRef.current.pressedIds.delete(claim.hitbox.id);

      const isCancel = e.type === 'pointercancel';
      const x = e.clientX;
      const y = e.clientY;

      if (claim.hitbox.kind === 'wheel') {
        // Only recenter if no other finger is holding the wheel
        let stillHoldingWheel = false;
        claimedPointersRef.current.forEach((c) => {
          if (c.hitbox.kind === 'wheel') stillHoldingWheel = true;
        });
        if (!stillHoldingWheel) {
          useGameStore.getState().setDrivingInputs({ steering: 0 });
        }
      } else if (claim.hitbox.kind === 'joystick') {
        let stillHoldingJoystick = false;
        claimedPointersRef.current.forEach((c) => {
          if (c.hitbox.kind === 'joystick') stillHoldingJoystick = true;
        });
        if (!stillHoldingJoystick) {
          vehicleRuntime.walkInput.x = 0;
          vehicleRuntime.walkInput.y = 0;
        }
      } else if (claim.hitbox.kind === 'walk_sprint') {
        sprintPointersRef.current.delete(e.pointerId);
        if (sprintPointersRef.current.size === 0) {
          vehicleRuntime.walkInput.sprint = false;
        }
      } else if (claim.hitbox.kind === 'pedal_brake') {
        brakePointersRef.current.delete(e.pointerId);
        if (brakePointersRef.current.size === 0) {
          useGameStore.getState().setDrivingInputs({ brake: 0 });
        }
      } else if (claim.hitbox.kind === 'pedal_gas') {
        gasPointersRef.current.delete(e.pointerId);
        if (gasPointersRef.current.size === 0) {
          useGameStore.getState().setDrivingInputs({ throttle: 0 });
        }
      } else if (!isCancel && claim.hitbox.onTap) {
        // Card taps require minimal scroll drag (< 12px); buttons check hit or small drag
        if (claim.hitbox.kind === 'card') {
          if (claim.movedDist < 12) {
            addRipple(x, y, '#fbbf24', 60);
            claim.hitbox.onTap();
          }
        } else {
          const curHit = findTopHitbox(hitboxesRef.current, x, y);
          if (curHit?.id === claim.hitbox.id || claim.movedDist < 24) {
            claim.hitbox.onTap();
          }
        }
      }
    };

    const onWheel = (e: WheelEvent) => {
      if (useGameStore.getState().screen !== 'menu') return;
      e.preventDefault();
      e.stopPropagation();
      const sc = scrollRef.current;
      sc.scrollY = Math.max(0, Math.min(sc.maxScrollY, sc.scrollY + e.deltaY * 0.95));
      sc.velocityY = e.deltaY * 4.5;
    };

    const onDblClick = (e: MouseEvent) => {
      if (useGameStore.getState().screen === 'menu') {
        e.stopPropagation();
        return;
      }
      if (findTopHitbox(hitboxesRef.current, e.clientX, e.clientY)) {
        e.stopPropagation();
        e.stopImmediatePropagation();
      }
    };

    window.addEventListener('pointerdown', onPointerDown, { capture: true });
    window.addEventListener('pointermove', onPointerMove, { capture: true });
    window.addEventListener('pointerup', onPointerUpOrCancel, { capture: true });
    window.addEventListener('pointercancel', onPointerUpOrCancel, { capture: true });
    window.addEventListener('wheel', onWheel, { capture: true, passive: false });
    window.addEventListener('dblclick', onDblClick, { capture: true });

    // ==================== 60 FPS RENDER & ANIMATION LOOP ====================
    let rafId = 0;
    let lastFrame = performance.now();
    let prevScreen = useGameStore.getState().screen;
    let prevControlMode = useGameStore.getState().playerControlMode;
    let prevAlphabetActive = useGameStore.getState().alphabetChallengeActive;

    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastFrame) / 1000));
      lastFrame = now;

      const anim = animRef.current;
      anim.time += dt;
      const st = useGameStore.getState();

      if (
        st.screen !== prevScreen ||
        st.playerControlMode !== prevControlMode ||
        st.alphabetChallengeActive !== prevAlphabetActive
      ) {
        prevScreen = st.screen;
        prevControlMode = st.playerControlMode;
        prevAlphabetActive = st.alphabetChallengeActive;
        claimedPointersRef.current.clear();
        gasPointersRef.current.clear();
        brakePointersRef.current.clear();
        sprintPointersRef.current.clear();
        vehicleRuntime.walkInput.x = 0;
        vehicleRuntime.walkInput.y = 0;
        vehicleRuntime.walkInput.sprint = false;
        anim.pressedIds.clear();
        anim.hoverId = null;
        document.body.style.cursor = 'default';
      }

      // 1. Update Menu Momentum Scroll Physics
      if (st.screen === 'menu') {
        const sc = scrollRef.current;
        const draggingScroll = Array.from(claimedPointersRef.current.values()).some(
          (c) => c.isMenuScroll || c.isScrollbarDrag
        );
        if (!draggingScroll && Math.abs(sc.velocityY) > 6) {
          sc.scrollY += sc.velocityY * dt;
          sc.velocityY *= Math.pow(0.045, dt);
          if (sc.scrollY < 0) {
            sc.scrollY = 0;
            sc.velocityY = 0;
          } else if (sc.scrollY > sc.maxScrollY) {
            sc.scrollY = sc.maxScrollY;
            sc.velocityY = 0;
          }
        }
      }

      // 2. Smoothly animate press springs, speedometer needle, shifter knob & pedals
      const activePressed = anim.pressedIds;
      activePressed.forEach((id) => {
        const cur = anim.pressAnim.get(id) ?? 0;
        anim.pressAnim.set(id, cur + (1 - cur) * (1 - Math.exp(-26 * dt)));
      });
      anim.pressAnim.forEach((val, id) => {
        if (!activePressed.has(id)) {
          const next = val * Math.exp(-18 * dt);
          if (next < 0.01) anim.pressAnim.delete(id);
          else anim.pressAnim.set(id, next);
        }
      });

      const targetGearPos = st.gear === 'P' ? 0 : st.gear === 'R' ? 1 : 2;
      anim.gearKnobPos += (targetGearPos - anim.gearKnobPos) * (1 - Math.exp(-16 * dt));
      anim.smoothSpeed += (st.speedKmh - anim.smoothSpeed) * (1 - Math.exp(-12 * dt));

      const targetBrake = st.brake > 0.05 || brakePointersRef.current.size > 0 ? 1 : 0;
      const targetGas = st.throttle > 0.05 || gasPointersRef.current.size > 0 ? 1 : 0;
      anim.brakeDepth += (targetBrake - anim.brakeDepth) * (1 - Math.exp(-22 * dt));
      anim.gasDepth += (targetGas - anim.gasDepth) * (1 - Math.exp(-22 * dt));

      // 3. Victory confetti emitter & gravity
      if (st.levelCompleted && !anim.confettiActive) {
        anim.confettiActive = true;
        anim.confetti = spawnVictoryConfetti(viewW, viewH);
      } else if (!st.levelCompleted && anim.confettiActive) {
        anim.confettiActive = false;
        anim.confetti = [];
      }
      if (anim.confetti.length > 0) {
        for (const p of anim.confetti) {
          p.vy += 420 * dt;
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          p.rot += p.vRot * dt;
          if (p.y > viewH + 20) {
            p.y = -14;
            p.x = Math.random() * viewW;
            p.vy = 40 + Math.random() * 90;
          }
        }
      }

      // 4. Update tap ripple waves
      for (let i = anim.ripples.length - 1; i >= 0; i--) {
        const rp = anim.ripples[i];
        rp.radius += (rp.maxRadius - rp.radius) * (1 - Math.exp(-14 * dt)) + 25 * dt;
        rp.alpha -= 2.2 * dt;
        if (rp.alpha <= 0.01) anim.ripples.splice(i, 1);
      }

      // 5. Render full-screen Retina Canvas 2D Frame
      ctx.save();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, viewW, viewH);

      const frameHitboxes: CanvasHitbox[] = [];
      if (st.screen === 'menu') {
        renderCanvasMenu(ctx, viewW, viewH, anim, scrollRef.current, frameHitboxes);
      } else {
        renderCanvasHUD(ctx, viewW, viewH, anim, frameHitboxes);
      }
      hitboxesRef.current = frameHitboxes;

      // Render crisp expanding touch/click ripple feedback on top
      for (const rp of anim.ripples) {
        ctx.save();
        ctx.beginPath();
        ctx.arc(rp.x, rp.y, rp.radius, 0, Math.PI * 2);
        ctx.strokeStyle = rp.color;
        ctx.globalAlpha = Math.max(0, rp.alpha);
        ctx.lineWidth = 2.2;
        ctx.stroke();
        ctx.restore();
      }

      ctx.restore();
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      window.removeEventListener('orientationchange', resize);
      window.removeEventListener('pointerdown', onPointerDown, { capture: true });
      window.removeEventListener('pointermove', onPointerMove, { capture: true });
      window.removeEventListener('pointerup', onPointerUpOrCancel, { capture: true });
      window.removeEventListener('pointercancel', onPointerUpOrCancel, { capture: true });
      window.removeEventListener('wheel', onWheel, { capture: true });
      window.removeEventListener('dblclick', onDblClick, { capture: true });
      document.body.style.cursor = 'default';
    };
  }, []);

  return (
    <canvas
      id="game-ui-canvas"
      ref={canvasRef}
      className="pointer-events-none fixed inset-0 z-30 block h-[100dvh] w-full touch-none select-none"
    />
  );
};
