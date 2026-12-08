import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { CylinderCollider, RigidBody } from '@react-three/rapier';
import * as THREE from 'three';
import type { TrafficLightConfig } from '../../config/levelsConfig';
import { useGameStore } from '../../store/useGameStore';

type SignalPhase = 'green' | 'yellow' | 'red';

const GREEN_SEC = 15;
const YELLOW_SEC = 3;
const RED_SEC = 15;
const TOTAL_CYCLE = GREEN_SEC + YELLOW_SEC + RED_SEC; // 33s exact cycle

// Cached radial glow halo sprite texture for the single active traffic light lens
let cachedSignalHaloTex: THREE.CanvasTexture | null = null;
function getSignalHaloTexture(): THREE.CanvasTexture {
  if (cachedSignalHaloTex) return cachedSignalHaloTex;
  const size = 96;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  const half = size * 0.5;
  const grad = ctx.createRadialGradient(half, half, 2, half, half, half);
  grad.addColorStop(0, 'rgba(255,255,255,0.95)');
  grad.addColorStop(0.28, 'rgba(255,255,255,0.52)');
  grad.addColorStop(0.65, 'rgba(255,255,255,0.14)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  cachedSignalHaloTex = new THREE.CanvasTexture(c);
  cachedSignalHaloTex.colorSpace = THREE.SRGBColorSpace;
  return cachedSignalHaloTex;
}

/**
 * Draw crisp glowing LED dot-matrix digital countdown screen (01..15) onto a CanvasTexture
 */
function paintLedCountdown(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  seconds: number,
  phase: SignalPhase,
  blinkDim = false
) {
  // Deep matte black LED matrix housing background
  ctx.fillStyle = '#05070b';
  ctx.fillRect(0, 0, w, h);

  // Subtle unlit LED matrix grid dots for realism
  ctx.fillStyle = 'rgba(255, 255, 255, 0.045)';
  for (let y = 10; y < h; y += 12) {
    for (let x = 10; x < w; x += 12) {
      ctx.beginPath();
      ctx.arc(x, y, 2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Thin metallic inner bezel frame
  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 6;
  ctx.strokeRect(4, 4, w - 8, h - 8);

  if (blinkDim) return;

  const color =
    phase === 'red' ? '#ff2424' : phase === 'yellow' ? '#ffbe0b' : '#00e65b';
  const numStr = String(Math.max(1, Math.min(99, seconds))).padStart(2, '0');

  ctx.save();
  ctx.font = '900 132px "JetBrains Mono", "Consolas", "Arial Black", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  ctx.shadowColor = color;
  ctx.shadowBlur = 24;
  ctx.fillText(numStr, w * 0.5, h * 0.54);
  // Second bright core pass for crisp LED punch
  ctx.shadowBlur = 8;
  ctx.fillText(numStr, w * 0.5, h * 0.54);
  ctx.restore();
}

interface LampHeadProps {
  phase: SignalPhase;
  countdownTex: THREE.CanvasTexture;
  haloTex: THREE.CanvasTexture;
  position: [number, number, number];
  rotationY?: number;
}

/**
 * Single realistic traffic signal housing with 3 strict mutually-exclusive lenses,
 * cylindrical matte-black visor hoods (遮光檐), active optical halo, and LED countdown panel
 */
function TrafficSignalHead({
  phase,
  countdownTex,
  haloTex,
  position,
  rotationY = 0
}: LampHeadProps) {
  const lamps: Array<{
    key: SignalPhase;
    y: number;
    onColor: string;
    offColor: string;
  }> = [
    { key: 'red', y: 0.58, onColor: '#ff1e1e', offColor: '#2a0808' },
    { key: 'yellow', y: 0.0, onColor: '#ffbe0b', offColor: '#2a2205' },
    { key: 'green', y: -0.58, onColor: '#00e65b', offColor: '#06240e' }
  ];

  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      {/* Main matte charcoal 3-lamp signal box */}
      <mesh castShadow>
        <boxGeometry args={[0.76, 1.94, 0.44]} />
        <meshStandardMaterial color="#111318" roughness={0.62} metalness={0.35} />
      </mesh>
      {/* Subtle reflective yellow/white safety backing border */}
      <mesh position={[0, 0, -0.01]}>
        <boxGeometry args={[0.84, 2.02, 0.34]} />
        <meshStandardMaterial color="#27272a" roughness={0.55} metalness={0.4} />
      </mesh>

      {/* 3 Strict Mutually-Exclusive Signal Lenses + Curved Visor Hoods (遮光檐) */}
      {lamps.map((lamp) => {
        const isLit = phase === lamp.key;
        return (
          <group key={lamp.key} position={[0, lamp.y, 0.22]}>
            {/* Recessed dark socket bezel */}
            <mesh rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[0.24, 0.24, 0.05, 18]} />
              <meshStandardMaterial color="#090a0d" roughness={0.85} />
            </mesh>

            {/* Signal lens dome: pitch-dark matte glass when OFF, 4.5 emissive neon when ON */}
            <mesh position={[0, 0, 0.01]} scale={[1, 1, 0.45]}>
              <sphereGeometry args={[0.21, 18, 14]} />
              <meshStandardMaterial
                color={isLit ? lamp.onColor : lamp.offColor}
                emissive={isLit ? lamp.onColor : '#000000'}
                emissiveIntensity={isLit ? 4.5 : 0}
                roughness={isLit ? 0.18 : 0.82}
                metalness={isLit ? 0.05 : 0.12}
                toneMapped={!isLit}
              />
            </mesh>

            {/* Curved upper visor hood (遮光檐) shielding lens from sunlight glare */}
            <mesh position={[0, 0.02, 0.16]} rotation={[Math.PI / 2, 0, Math.PI * 0.5]}>
              <cylinderGeometry
                args={[0.25, 0.25, 0.34, 16, 1, true, -Math.PI * 0.55, Math.PI * 1.1]}
              />
              <meshStandardMaterial
                color="#0f1115"
                roughness={0.7}
                metalness={0.3}
                side={THREE.DoubleSide}
              />
            </mesh>

            {/* Subtle optical halo strictly on the ONE currently active lamp */}
            {isLit && (
              <sprite position={[0, 0, 0.14]} scale={[0.92, 0.92, 1]}>
                <spriteMaterial
                  map={haloTex}
                  color={lamp.onColor}
                  transparent
                  opacity={0.72}
                  blending={THREE.AdditiveBlending}
                  depthWrite={false}
                  toneMapped={false}
                />
              </sprite>
            )}
          </group>
        );
      })}

      {/* High-Brightness LED Electronic Countdown Display Box Mounted Beside Signal Head */}
      <group position={[0.88, 0.3, 0]}>
        <mesh castShadow>
          <boxGeometry args={[0.86, 0.84, 0.36]} />
          <meshStandardMaterial color="#111318" roughness={0.6} metalness={0.35} />
        </mesh>
        {/* Top visor hood above LED countdown screen */}
        <mesh position={[0, 0.41, 0.25]}>
          <boxGeometry args={[0.86, 0.05, 0.24]} />
          <meshStandardMaterial color="#0f1115" roughness={0.7} />
        </mesh>
        {/* Dynamic LED Canvas Screen */}
        <mesh position={[0, 0, 0.188]}>
          <planeGeometry args={[0.74, 0.72]} />
          <meshBasicMaterial map={countdownTex} toneMapped={false} />
        </mesh>
      </group>
    </group>
  );
}

/**
 * 现代写实带 LED 电子读秒的悬臂式交通信号灯系统（全 100 关通用）：
 * - 同一时刻仅亮一盏高自发光信号灯（4.5 发光强度 + 遮光檐 + 微弱光晕），其余两盏严格深色熄灭（emissiveIntensity = 0）
 * - 15s 绿灯 -> 3s 黄灯闪烁 -> 15s 红灯循环，侧挂高清动态 LED 电子倒计时牌
 * - 南北主向与东西横向严格相位互斥（南北绿/黄时，东西必红；南北红时，东西绿/黄），同步驱动 AI 车流与行人
 */
export function TrafficLight({ light }: { light: TrafficLightConfig }) {
  const trafficLightState = useGameStore((s) => s.trafficLightState);
  const timerRef = useRef(0);
  const lastPaintedKeyRef = useRef('');
  const lastEwKeyRef = useRef('');
  const ewPhaseRef = useRef<SignalPhase>('red');
  const [ewPhase, setEwPhase] = React.useState<SignalPhase>('red');

  const haloTex = useMemo(() => getSignalHaloTexture(), []);

  // Dedicated dynamic LED countdown canvases for Main (NS) and Cross-street (EW)
  const { mainCtx, mainTex, ewCtx, ewTex } = useMemo(() => {
    const mc = document.createElement('canvas');
    mc.width = 256;
    mc.height = 256;
    const mctx = mc.getContext('2d')!;
    paintLedCountdown(mctx, 256, 256, GREEN_SEC, 'green', false);
    const mtex = new THREE.CanvasTexture(mc);
    mtex.colorSpace = THREE.SRGBColorSpace;

    const ec = document.createElement('canvas');
    ec.width = 256;
    ec.height = 256;
    const ectx = ec.getContext('2d')!;
    paintLedCountdown(ectx, 256, 256, GREEN_SEC + YELLOW_SEC, 'red', false);
    const etex = new THREE.CanvasTexture(ec);
    etex.colorSpace = THREE.SRGBColorSpace;

    return { mainCtx: mctx, mainTex: mtex, ewCtx: ectx, ewTex: etex };
  }, []);

  useEffect(() => {
    return () => {
      mainTex.dispose();
      ewTex.dispose();
    };
  }, [mainTex, ewTex]);

  useFrame(({ clock }, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    timerRef.current = (timerRef.current + dt) % TOTAL_CYCLE;
    const t = timerRef.current;

    // 1. Main (NS) phase: 0..15 Green, 15..18 Yellow, 18..33 Red
    let nextPhase: SignalPhase = 'green';
    let remaining = GREEN_SEC;
    if (t < GREEN_SEC) {
      nextPhase = 'green';
      remaining = Math.ceil(GREEN_SEC - t);
    } else if (t < GREEN_SEC + YELLOW_SEC) {
      nextPhase = 'yellow';
      remaining = Math.ceil(GREEN_SEC + YELLOW_SEC - t);
    } else {
      nextPhase = 'red';
      remaining = Math.ceil(TOTAL_CYCLE - t);
    }

    // 2. Cross-street (EW) strictly mutually exclusive phase:
    // While NS is Green/Yellow (0..18), EW is RED (18s countdown);
    // While NS is Red (18..33), EW is GREEN (12s) -> YELLOW (3s)!
    let nextEwPhase: SignalPhase = 'red';
    let ewRemaining = GREEN_SEC + YELLOW_SEC;
    if (t < GREEN_SEC + YELLOW_SEC) {
      nextEwPhase = 'red';
      ewRemaining = Math.ceil(GREEN_SEC + YELLOW_SEC - t);
    } else if (t < TOTAL_CYCLE - YELLOW_SEC) {
      nextEwPhase = 'green';
      ewRemaining = Math.ceil(TOTAL_CYCLE - YELLOW_SEC - t);
    } else {
      nextEwPhase = 'yellow';
      ewRemaining = Math.ceil(TOTAL_CYCLE - t);
    }

    const blinkDim = nextPhase === 'yellow' && Math.floor(clock.getElapsedTime() * 4) % 2 === 1;
    const mainKey = `${nextPhase}-${remaining}-${blinkDim ? 1 : 0}`;
    if (mainKey !== lastPaintedKeyRef.current) {
      lastPaintedKeyRef.current = mainKey;
      paintLedCountdown(mainCtx, 256, 256, remaining, nextPhase, blinkDim);
      mainTex.needsUpdate = true;
    }

    const ewBlinkDim = nextEwPhase === 'yellow' && Math.floor(clock.getElapsedTime() * 4) % 2 === 1;
    const ewKey = `${nextEwPhase}-${ewRemaining}-${ewBlinkDim ? 1 : 0}`;
    if (ewKey !== lastEwKeyRef.current) {
      lastEwKeyRef.current = ewKey;
      paintLedCountdown(ewCtx, 256, 256, ewRemaining, nextEwPhase, ewBlinkDim);
      ewTex.needsUpdate = true;
    }

    if (ewPhaseRef.current !== nextEwPhase) {
      ewPhaseRef.current = nextEwPhase;
      setEwPhase(nextEwPhase);
    }

    const store = useGameStore.getState();
    if (store.trafficLightState !== nextPhase || store.trafficLightCountdown !== remaining) {
      store.setTrafficLightState(nextPhase, remaining);
    }
  });

  return (
    <RigidBody type="fixed" position={light.position} rotation={[0, light.rotationY, 0]} colliders={false}>
      <CylinderCollider args={[3.1, 0.3]} position={[0, 3.1, 0]} />
      <group>
        {/* Heavy galvanized steel vertical mast + base flange */}
        <mesh position={[0, 0.14, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[0.38, 0.44, 0.28, 12]} />
          <meshStandardMaterial color="#27272a" metalness={0.6} roughness={0.5} />
        </mesh>
        <mesh position={[0, 3.25, 0]} castShadow>
          <cylinderGeometry args={[0.16, 0.24, 6.5, 14]} />
          <meshStandardMaterial color="#3f3f46" metalness={0.78} roughness={0.32} />
        </mesh>

        {/* Horizontal Cantilever Gantry Arm extending over road lanes */}
        <mesh position={[-2.65, 5.95, 0]} castShadow>
          <boxGeometry args={[5.7, 0.22, 0.22]} />
          <meshStandardMaterial color="#3f3f46" metalness={0.78} roughness={0.32} />
        </mesh>

        {/* Primary Main-Road Signal Head + LED Countdown Panel (Facing Approaching Player Traffic) */}
        <TrafficSignalHead
          phase={trafficLightState}
          countdownTex={mainTex}
          haloTex={haloTex}
          position={[-3.3, 4.95, 0]}
          rotationY={0}
        />

        {/* Secondary Cross-Street Mutually-Exclusive Signal Head (90° Perpendicular on Pole) */}
        <TrafficSignalHead
          phase={ewPhase}
          countdownTex={ewTex}
          haloTex={haloTex}
          position={[0, 4.5, -0.45]}
          rotationY={Math.PI * 0.5}
        />
      </group>
    </RigidBody>
  );
}
