import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { CuboidCollider, RigidBody, type RapierRigidBody } from '@react-three/rapier';
import * as THREE from 'three';
import type { ElevatorTowerConfig, ParkingSlotConfig } from '../../config/levelsConfig';
import {
  getElevatorArrivedUrl,
  getElevatorGoingUrl,
  getElevatorPressUrl
} from '../../config/voiceManifest';
import { useGameStore, type ElevatorPhase } from '../../store/useGameStore';
import { getCityTextures, getRoadArrowTexture } from '../../utils/proceduralTextures';
import { vehicleRuntime } from '../../utils/vehicleRuntime';
import { soundFX, voiceGuide } from '../../utils/voiceGuide';

const CABIN_X = 0;
const CABIN_Z = 12;
const CABIN_WIDTH = 5.4;
const CABIN_LENGTH = 8.0;
const TOWER_WIDTH = 38;
const TOWER_DEPTH = 32;
const TOWER_CENTER_Z = -8; // Spans z = [-24, +8], flush with cabin north exit at z = +8!
const ELEVATOR_SPEED_MS = 4.5; // Smooth realistic 4.5 m/s vertical ascent

/**
 * Draw dynamic Canvas 2D texture for the elevator cabin overhead LED floor screen
 */
function paintElevatorLedCanvas(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  floor: number,
  targetFloor: number,
  phase: ElevatorPhase
) {
  // Deep smoked LED matrix glass background
  ctx.fillStyle = '#060911';
  ctx.fillRect(0, 0, w, h);

  // Subtle LED matrix grid dots
  ctx.fillStyle = 'rgba(255,255,255,0.035)';
  for (let gx = 6; gx < w; gx += 10) {
    for (let gy = 6; gy < h; gy += 10) {
      ctx.fillRect(gx, gy, 2, 2);
    }
  }

  // Brushed metallic outer frame
  ctx.strokeStyle = phase === 'arrived' ? '#22c55e' : phase === 'moving' ? '#f59e0b' : '#38bdf8';
  ctx.lineWidth = 6;
  ctx.strokeRect(4, 4, w - 8, h - 8);

  const mainColor =
    phase === 'arrived' ? '#22c55e' : phase === 'moving' ? '#fbbf24' : '#38bdf8';
  const mainText =
    phase === 'moving'
      ? `▲ ${floor}F`
      : phase === 'arrived'
        ? `★ ${floor}F`
        : `${floor}F`;

  // Left: Giant glowing floor indicator
  ctx.save();
  ctx.shadowColor = mainColor;
  ctx.shadowBlur = 18;
  ctx.fillStyle = mainColor;
  ctx.font = '900 74px "Consolas", "Arial Black", monospace';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(mainText, 28, h * 0.52);
  ctx.restore();

  // Right: Status caption
  const subTitle =
    phase === 'waiting_entry'
      ? `请驶入轿厢 · 目标 ${targetFloor}F`
      : phase === 'selecting_floor'
        ? `请按 ${targetFloor}F 按钮`
        : phase === 'moving'
          ? `上升前往 ${targetFloor}F`
          : `${targetFloor}F 到了 · 请驶出`;

  ctx.fillStyle = '#f8fafc';
  ctx.font = '700 28px "Microsoft YaHei", "PingFang SC", sans-serif';
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  ctx.fillText(subTitle, w - 26, h * 0.52);
}

/**
 * Draw crisp floor number exterior placard texture (e.g. "8F")
 */
function createFloorSignTexture(floor: number, isTarget: boolean): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = isTarget ? '#052e16' : '#0f172a';
  ctx.fillRect(0, 0, 256, 128);
  ctx.strokeStyle = isTarget ? '#22c55e' : '#38bdf8';
  ctx.lineWidth = 8;
  ctx.strokeRect(6, 6, 244, 116);
  ctx.fillStyle = isTarget ? '#4ade80' : '#7dd3fc';
  ctx.font = '900 72px "Arial Black", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(`${floor}F`, 128, 66);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Draw overhead portal banner texture
 */
function createBannerTexture(title: string, subtitle: string, accent = '#38bdf8'): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 768;
  c.height = 160;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#0a1120';
  ctx.fillRect(0, 0, 768, 160);
  ctx.strokeStyle = accent;
  ctx.lineWidth = 7;
  ctx.strokeRect(5, 5, 758, 150);

  ctx.fillStyle = accent;
  ctx.font = '900 44px "Microsoft YaHei", "PingFang SC", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(title, 384, 58);

  ctx.fillStyle = '#e2e8f0';
  ctx.font = '700 26px "Microsoft YaHei", "PingFang SC", sans-serif';
  ctx.fillText(subtitle, 384, 116);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Yellow-black hazard striped safety barrier texture
 */
let cachedHazardTex: THREE.CanvasTexture | null = null;
function getHazardStripeTexture(): THREE.CanvasTexture {
  if (cachedHazardTex) return cachedHazardTex;
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 64;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#facc15';
  ctx.fillRect(0, 0, 256, 64);
  ctx.fillStyle = '#111827';
  for (let x = -64; x < 320; x += 48) {
    ctx.beginPath();
    ctx.moveTo(x, 64);
    ctx.lineTo(x + 24, 64);
    ctx.lineTo(x + 48, 0);
    ctx.lineTo(x + 24, 0);
    ctx.closePath();
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.repeat.set(3, 1);
  cachedHazardTex = tex;
  return tex;
}

/**
 * 1.2m High Concrete + Tempered Glass Safety Guardrail with Full Solid Rapier Collider
 */
function TowerGlassGuardrail({
  position,
  length,
  rotationY = 0
}: {
  position: [number, number, number];
  length: number;
  rotationY?: number;
}) {
  return (
    <RigidBody type="fixed" position={position} rotation={[0, rotationY, 0]} colliders={false}>
      {/* Full-height solid anti-fall collider (height 1.5m) */}
      <CuboidCollider args={[0.32, 0.75, length * 0.5]} position={[0, 0.75, 0]} friction={0.25} />
      {/* 0.55m Concrete Jersey Base */}
      <mesh position={[0, 0.275, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.42, 0.55, length]} />
        <meshStandardMaterial color="#64748b" roughness={0.78} metalness={0.14} />
      </mesh>
      {/* Safety Yellow Curb Coping */}
      <mesh position={[0, 0.56, 0]}>
        <boxGeometry args={[0.45, 0.06, length]} />
        <meshStandardMaterial color="#eab308" roughness={0.5} />
      </mesh>
      {/* 0.60m Clear Tempered Glass Parapet */}
      <mesh position={[0, 0.88, 0]}>
        <boxGeometry args={[0.08, 0.6, length - 0.1]} />
        <meshPhysicalMaterial
          color="#bae6fd"
          transparent
          opacity={0.34}
          roughness={0.08}
          metalness={0.18}
          clearcoat={1}
        />
      </mesh>
      {/* Brushed Stainless Steel Top Handrail */}
      <mesh position={[0, 1.2, 0]} castShadow>
        <boxGeometry args={[0.14, 0.08, length]} />
        <meshStandardMaterial color="#cbd5e1" metalness={0.85} roughness={0.25} />
      </mesh>
    </RigidBody>
  );
}

/**
 * 多层智能汽车垂直电梯停车塔（CarElevatorTower）：
 * - 支持动态 3 ~ 10 层（每层 4.2m），钢结构玻璃幕墙 + 混凝土楼板 + 1.2m 全闭合防撞护栏
 * - 高精度 Rapier kinematicPosition 汽车升降轿厢（0.6m 实体防穿模底板 + 两侧安全护栏 + 前后电动升降警示挡杆）
 * - 实时 LED 楼层屏 + 乘梯选层闭环 + 4.5m/s 平稳液压爬升 + 抵达目标层叮咚提示与地面绿箭指引
 */
export function CarElevatorTower({
  config,
  parkingSlot
}: {
  config: ElevatorTowerConfig;
  parkingSlot: ParkingSlotConfig;
}) {
  const { totalFloors, targetFloor, floorHeight } = config;
  const targetY = (targetFloor - 1) * floorHeight;
  const towerHeight = totalFloors * floorHeight;

  const textures = useMemo(() => getCityTextures(), []);
  const hazardTex = useMemo(() => getHazardStripeTexture(), []);
  const straightArrowTex = useMemo(() => getRoadArrowTexture('straight'), []);

  const entranceBannerTex = useMemo(
    () =>
      createBannerTexture(
        `▼ 1F 智能汽车电梯入口`,
        `总高 ${totalFloors} 层 · 本关目标前往 ${targetFloor}F 空中停车场`,
        '#38bdf8'
      ),
    [totalFloors, targetFloor]
  );

  const roofCrownTex = useMemo(
    () =>
      createBannerTexture(
        `P · ${totalFloors}F 智能汽车电梯停车塔`,
        `SMART VERTICAL CAR ELEVATOR TOWER`,
        '#fbbf24'
      ),
    [totalFloors]
  );

  const targetFloorBannerTex = useMemo(
    () =>
      createBannerTexture(
        `★ ${targetFloor}F 空中停车场`,
        `请沿发光箭头驶出电梯，稳稳停入目标绿框车位！`,
        '#22c55e'
      ),
    [targetFloor]
  );

  const floorSignTextures = useMemo(() => {
    const arr: THREE.CanvasTexture[] = [];
    for (let f = 1; f <= totalFloors; f++) {
      arr.push(createFloorSignTexture(f, f === targetFloor));
    }
    return arr;
  }, [totalFloors, targetFloor]);

  // Dynamic LED floor display canvas texture inside cabin
  const { ledCanvas, ledTexture } = useMemo(() => {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 128;
    const ctx = c.getContext('2d')!;
    paintElevatorLedCanvas(ctx, 512, 128, 1, targetFloor, 'waiting_entry');
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return { ledCanvas: c, ledTexture: tex };
  }, [targetFloor]);

  // Shared exit pass/stop lamp material (both left & right cabin pillars turn green on arrival)
  const passLampMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: '#ef4444',
        emissive: '#ef4444',
        emissiveIntensity: 2.6,
        toneMapped: false
      }),
    []
  );

  // Dispose created CanvasTextures & materials on unmount
  useEffect(() => {
    return () => {
      entranceBannerTex.dispose();
      roofCrownTex.dispose();
      targetFloorBannerTex.dispose();
      ledTexture.dispose();
      floorSignTextures.forEach((t) => t.dispose());
      passLampMat.dispose();
      soundFX.stopElevatorHum();
    };
  }, [entranceBannerTex, roofCrownTex, targetFloorBannerTex, ledTexture, floorSignTextures, passLampMat]);

  // Kinematic RigidBody refs
  const cabinBodyRef = useRef<RapierRigidBody>(null);
  const frontGateBodyRef = useRef<RapierRigidBody>(null);
  const rearGateBodyRef = useRef<RapierRigidBody>(null);

  // Visual animated refs
  const frontArmPivotRef = useRef<THREE.Group>(null);
  const rearArmPivotRef = useRef<THREE.Group>(null);
  const exitArrowsGroupRef = useRef<THREE.Group>(null);

  // Live 60fps elevator state machine refs
  const cabinYRef = useRef(0);
  const insideSettleTimerRef = useRef(0);
  const confirmMoveDelayRef = useRef(0);
  const frontArmAngleRef = useRef(Math.PI * 0.48); // Open initially at 1F!
  const rearArmAngleRef = useRef(0); // Closed initially!
  const lastLedKeyRef = useRef('');
  const humActiveRef = useRef(false);

  // Reset refs cleanly on level config change
  useEffect(() => {
    cabinYRef.current = 0;
    insideSettleTimerRef.current = 0;
    confirmMoveDelayRef.current = 0;
    frontArmAngleRef.current = Math.PI * 0.48;
    rearArmAngleRef.current = 0;
    lastLedKeyRef.current = '';
    humActiveRef.current = false;
    soundFX.stopElevatorHum();
    vehicleRuntime.elevator.active = true;
    vehicleRuntime.elevator.phase = 'waiting_entry';
    vehicleRuntime.elevator.cabinX = CABIN_X;
    vehicleRuntime.elevator.cabinZ = CABIN_Z;
    vehicleRuntime.elevator.cabinY = 0;
    vehicleRuntime.elevator.cabinVelY = 0;
    vehicleRuntime.elevator.currentFloor = 1;
    vehicleRuntime.elevator.targetFloor = targetFloor;
    vehicleRuntime.elevator.totalFloors = totalFloors;
    vehicleRuntime.elevator.floorHeight = floorHeight;
    voiceGuide.preloadClips([
      getElevatorPressUrl(targetFloor),
      getElevatorGoingUrl(targetFloor),
      getElevatorArrivedUrl(targetFloor)
    ]);
  }, [totalFloors, targetFloor, floorHeight]);

  // Compute guidance arrow direction from elevator exit (0, targetY, 6) toward target parking bay
  const exitArrowAngle = useMemo(() => {
    const dx = parkingSlot.position[0] - 0;
    const dz = parkingSlot.position[2] - 0;
    return Math.atan2(-dx, -dz);
  }, [parkingSlot.position]);

  useFrame(({ clock }, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    const state = useGameStore.getState();
    if (state.screen !== 'playing') {
      if (humActiveRef.current) {
        humActiveRef.current = false;
        soundFX.stopElevatorHum();
      }
      return;
    }

    let phase: ElevatorPhase = state.elevatorPhase;
    if (phase === 'idle') {
      phase = 'waiting_entry';
      state.setElevatorState({
        phase: 'waiting_entry',
        currentFloor: 1,
        targetFloor,
        totalFloors
      });
    }

    let cabinVelY = 0;

    // 1. WAITING FOR ENTRY AT 1F
    if (phase === 'waiting_entry') {
      cabinYRef.current = 0;
      const carPos = vehicleRuntime.position;
      const inCabinX = Math.abs(carPos.x - CABIN_X) < 2.25;
      const inCabinZ = carPos.z > CABIN_Z - 3.3 && carPos.z < CABIN_Z + 3.2;
      const onFloor1 = Math.abs(carPos.y) < 2.0;
      const slowEnough = vehicleRuntime.speedKmh < 3.0;

      if (
        !state.isLevelLoading &&
        !state.alphabetChallengeActive &&
        state.playerControlMode === 'driving' &&
        inCabinX &&
        inCabinZ &&
        onFloor1 &&
        slowEnough
      ) {
        insideSettleTimerRef.current += dt;
        if (insideSettleTimerRef.current >= 0.25) {
          insideSettleTimerRef.current = 0;
          phase = 'selecting_floor';
          state.setElevatorState({
            phase: 'selecting_floor',
            currentFloor: 1,
            selectedFloor: null
          });
          state.setCruiseControl(false);
          soundFX.playElevatorGateMotor();
          voiceGuide.speakElevatorPrompt(targetFloor);
          state.showToast(`🛗 安全挡杆已关闭！请按 ${targetFloor} 楼按钮！`);
        }
      } else {
        insideSettleTimerRef.current = Math.max(0, insideSettleTimerRef.current - dt * 2);
      }
    }

    // 2. FLOOR SELECTION PANEL OPEN (Waiting for player to press target floor button)
    if (phase === 'selecting_floor') {
      cabinYRef.current = 0;
      if (state.elevatorSelectedFloor === targetFloor) {
        confirmMoveDelayRef.current += dt;
        if (confirmMoveDelayRef.current >= 0.55) {
          confirmMoveDelayRef.current = 0;
          phase = 'moving';
          state.setElevatorState({ phase: 'moving', currentFloor: 1 });
          if (!humActiveRef.current) {
            humActiveRef.current = true;
            soundFX.startElevatorHum();
          }
          state.showToast(`🛗 电梯平稳上升中，前往 ${targetFloor}F！可拖动屏幕 360° 环视高空全景`);
        }
      } else {
        confirmMoveDelayRef.current = 0;
      }
    }

    // 3. SMOOTH VERTICAL ASCENT (4.5 m/s with gentle hydraulic ease-in & ease-out)
    if (phase === 'moving') {
      const remaining = targetY - cabinYRef.current;
      if (remaining > 0.015) {
        const startDist = cabinYRef.current;
        const easeIn = THREE.MathUtils.clamp(startDist / 0.9, 0.22, 1.0);
        const easeOut = THREE.MathUtils.clamp(remaining / 1.1, 0.16, 1.0);
        const speed = ELEVATOR_SPEED_MS * Math.min(easeIn, easeOut);
        const step = Math.min(remaining, speed * dt);
        cabinYRef.current += step;
        cabinVelY = dt > 0.0001 ? step / dt : speed;

        const approxFloor = Math.min(
          targetFloor,
          Math.max(1, Math.floor((cabinYRef.current + floorHeight * 0.45) / floorHeight) + 1)
        );
        if (approxFloor !== state.elevatorCurrentFloor) {
          state.setElevatorState({ currentFloor: approxFloor });
        }
      } else {
        // Arrived smoothly at exact destination deck!
        cabinYRef.current = targetY;
        cabinVelY = 0;
        phase = 'arrived';
        if (humActiveRef.current) {
          humActiveRef.current = false;
          soundFX.stopElevatorHum();
        }
        state.setElevatorState({ phase: 'arrived', currentFloor: targetFloor });
        vehicleRuntime.lastSafePosition.set(0, targetY + 0.85, 3.0);
        vehicleRuntime.lastSafeYaw = 0;
        soundFX.playElevatorDing();
        soundFX.playElevatorGateMotor();
        voiceGuide.speakElevatorArrived(targetFloor);
        state.showToast(`🔔 叮——${targetFloor} 楼到了！挡杆已抬起，请驶出停进发光车位！`);
      }
    }

    // 4. ARRIVED AT TARGET FLOOR
    if (phase === 'arrived') {
      cabinYRef.current = targetY;
      cabinVelY = 0;
    }

    // Sync shared 60fps elevator runtime for PlayerVehicle ride-lock
    const curFloorDisplay =
      phase === 'arrived'
        ? targetFloor
        : Math.min(
            totalFloors,
            Math.max(1, Math.floor((cabinYRef.current + floorHeight * 0.45) / floorHeight) + 1)
          );
    vehicleRuntime.elevator.active = true;
    vehicleRuntime.elevator.phase = phase;
    vehicleRuntime.elevator.cabinY = cabinYRef.current;
    vehicleRuntime.elevator.cabinVelY = cabinVelY;
    vehicleRuntime.elevator.currentFloor = curFloorDisplay;

    // Update Kinematic Cabin RigidBody position (top of slab flush with cabinY!)
    const cabinRb = cabinBodyRef.current;
    if (cabinRb) {
      cabinRb.setNextKinematicTranslation({ x: CABIN_X, y: cabinYRef.current, z: CABIN_Z });
    }

    // Animate Front & Rear Safety Barriers (visual hinge rotation + solid kinematic blocker colliders)
    const frontOpen = phase === 'waiting_entry';
    const rearOpen = phase === 'arrived';

    frontArmAngleRef.current = THREE.MathUtils.damp(
      frontArmAngleRef.current,
      frontOpen ? Math.PI * 0.48 : 0,
      9,
      dt
    );
    rearArmAngleRef.current = THREE.MathUtils.damp(
      rearArmAngleRef.current,
      rearOpen ? Math.PI * 0.48 : 0,
      9,
      dt
    );

    if (frontArmPivotRef.current) {
      frontArmPivotRef.current.rotation.z = frontArmAngleRef.current;
    }
    if (rearArmPivotRef.current) {
      rearArmPivotRef.current.rotation.z = rearArmAngleRef.current;
    }

    // Move front/rear barrier colliders to block car when closed (y = cabinY + 0.72) or clear roof when open (y = cabinY + 3.8)
    if (frontGateBodyRef.current) {
      frontGateBodyRef.current.setNextKinematicTranslation({
        x: CABIN_X,
        y: cabinYRef.current + (frontOpen ? 3.8 : 0.72),
        z: CABIN_Z + CABIN_LENGTH * 0.5 - 0.12
      });
    }
    if (rearGateBodyRef.current) {
      rearGateBodyRef.current.setNextKinematicTranslation({
        x: CABIN_X,
        y: cabinYRef.current + (rearOpen ? 3.8 : 0.72),
        z: CABIN_Z - CABIN_LENGTH * 0.5 + 0.12
      });
    }

    // Update Pass/Stop status lamps on both cabin exit pillars
    if (rearOpen) {
      passLampMat.color.set('#22c55e');
      passLampMat.emissive.set('#22c55e');
      passLampMat.emissiveIntensity = 3.8;
    } else {
      passLampMat.color.set('#ef4444');
      passLampMat.emissive.set('#ef4444');
      passLampMat.emissiveIntensity = 2.6;
    }

    // Pulse exit floor arrows gently when arrived
    if (exitArrowsGroupRef.current) {
      exitArrowsGroupRef.current.visible = rearOpen;
      if (rearOpen) {
        const pulse = 1 + Math.sin(clock.getElapsedTime() * 5.0) * 0.08;
        exitArrowsGroupRef.current.scale.set(pulse, 1, pulse);
      }
    }

    // Redraw dynamic LED floor screen Canvas ONLY when floor or phase changes
    const ledKey = `${curFloorDisplay}-${phase}`;
    if (ledKey !== lastLedKeyRef.current) {
      lastLedKeyRef.current = ledKey;
      const ctx = ledCanvas.getContext('2d');
      if (ctx) {
        paintElevatorLedCanvas(ctx, ledCanvas.width, ledCanvas.height, curFloorDisplay, targetFloor, phase);
        ledTexture.needsUpdate = true;
      }
    }
  });

  const floorIndices = useMemo(
    () => Array.from({ length: totalFloors }, (_, i) => i + 1),
    [totalFloors]
  );

  return (
    <group>
      {/* ==================== 1. EXTENDED 404m GROUND FLOOR APPROACH AVENUE (z = 16..420) & GUIDANCE ARROWS ==================== */}
      <mesh position={[0, 0.014, 218]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[22, 404]} />
        <meshStandardMaterial
          map={textures.asphalt}
          roughnessMap={textures.asphaltRoughness}
          bumpMap={textures.asphaltBump}
          bumpScale={0.032}
          roughness={0.86}
        />
      </mesh>
      {/* Left & Right Sidewalks Flanking Extended Approach Avenue */}
      <mesh position={[-13.5, 0.08, 218]} receiveShadow>
        <boxGeometry args={[5, 0.16, 400]} />
        <meshStandardMaterial map={textures.sidewalk} bumpMap={textures.sidewalkBump} bumpScale={0.03} roughness={0.86} />
      </mesh>
      <mesh position={[13.5, 0.08, 218]} receiveShadow>
        <boxGeometry args={[5, 0.16, 400]} />
        <meshStandardMaterial map={textures.sidewalk} bumpMap={textures.sidewalkBump} bumpScale={0.03} roughness={0.86} />
      </mesh>
      {/* Bright White Ground Guidance Arrows Leading Straight Through Tunnel into 1F Elevator Cabin */}
      {[330, 280, 220, 150, 96, 46, 30, 19.5].map((az) => (
        <mesh key={`et-arr-${az}`} position={[0, 0.03, az]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[2.3, 4.4]} />
          <meshStandardMaterial
            map={straightArrowTex}
            transparent
            emissive="#38bdf8"
            emissiveIntensity={0.45}
            depthWrite={false}
          />
        </mesh>
      ))}
      {/* Ground Plaza Perimeter Guiding Curbs Funneling Safely into 1F Elevator Entrance */}
      <TowerGlassGuardrail position={[-10.8, 0, 14]} length={10} rotationY={Math.PI / 2} />
      <TowerGlassGuardrail position={[10.8, 0, 14]} length={10} rotationY={Math.PI / 2} />

      {/* ==================== 2. MULTI-FLOOR STEEL & GLASS PARKING TOWER STRUCTURE (3~10 FLOORS) ==================== */}
      {/* Solid Ground Base Concrete Foundation */}
      <mesh position={[0, 0.02, TOWER_CENTER_Z]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[TOWER_WIDTH + 2, TOWER_DEPTH + 2]} />
        <meshStandardMaterial map={textures.concreteDeck} roughness={0.84} />
      </mesh>

      {/* Every Floor Structural Slab, Steel Fascia, Exterior Floor Sign & Interior Ceiling Lights */}
      {floorIndices.map((f) => {
        const y = (f - 1) * floorHeight;
        const isTarget = f === targetFloor;
        const isGround = f === 1;
        return (
          <group key={`tower-floor-${f}`}>
            {/* Concrete Deck Visual Slab (for floors 2..totalFloors) */}
            {!isGround && (
              <mesh position={[0, y - 0.28, TOWER_CENTER_Z]} castShadow receiveShadow>
                <boxGeometry args={[TOWER_WIDTH, 0.56, TOWER_DEPTH]} />
                <meshStandardMaterial
                  map={textures.concreteDeck}
                  color={isTarget ? '#cbd5e1' : '#94a3b8'}
                  roughness={0.8}
                />
              </mesh>
            )}

            {/* Brushed Dark-Steel Spandrel Fascia Band Around Floor Edge */}
            <mesh position={[0, y - 0.14, TOWER_CENTER_Z + TOWER_DEPTH * 0.5 + 0.08]}>
              <boxGeometry args={[TOWER_WIDTH + 0.3, 0.42, 0.24]} />
              <meshStandardMaterial color={isTarget ? '#10b981' : '#334155'} metalness={0.72} roughness={0.32} />
            </mesh>
            <mesh position={[0, y - 0.14, TOWER_CENTER_Z - TOWER_DEPTH * 0.5 - 0.08]}>
              <boxGeometry args={[TOWER_WIDTH + 0.3, 0.42, 0.24]} />
              <meshStandardMaterial color={isTarget ? '#10b981' : '#334155'} metalness={0.72} roughness={0.32} />
            </mesh>

            {/* Glowing Exterior Floor Number Sign on Front Facade (Left & Right of Shaft) */}
            <mesh position={[-6.8, y + 2.35, TOWER_CENTER_Z + TOWER_DEPTH * 0.5 + 0.22]}>
              <planeGeometry args={[2.5, 1.25]} />
              <meshStandardMaterial
                map={floorSignTextures[f - 1]}
                emissiveMap={floorSignTextures[f - 1]}
                emissive="#ffffff"
                emissiveIntensity={isTarget ? 1.1 : 0.45}
              />
            </mesh>
            <mesh position={[6.8, y + 2.35, TOWER_CENTER_Z + TOWER_DEPTH * 0.5 + 0.22]}>
              <planeGeometry args={[2.5, 1.25]} />
              <meshStandardMaterial
                map={floorSignTextures[f - 1]}
                emissiveMap={floorSignTextures[f - 1]}
                emissive="#ffffff"
                emissiveIntensity={isTarget ? 1.1 : 0.45}
              />
            </mesh>

            {/* Interior Warm Ceiling LED Light Strips (on Target Floor & Neighboring Floors) */}
            {(isTarget || f === 1) &&
              [-11, 0, 11].map((lx) => (
                <mesh key={`led-${f}-${lx}`} position={[lx, y + floorHeight - 0.42, TOWER_CENTER_Z]}>
                  <boxGeometry args={[0.35, 0.08, TOWER_DEPTH - 6]} />
                  <meshStandardMaterial
                    color="#f8fafc"
                    emissive="#e0f2fe"
                    emissiveIntensity={isTarget ? 1.8 : 0.9}
                  />
                </mesh>
              ))}

            {/* Non-Target Floors Visual Glass Parapets */}
            {!isTarget && !isGround && (
              <>
                <mesh position={[-TOWER_WIDTH * 0.5 + 0.15, y + 0.65, TOWER_CENTER_Z]}>
                  <boxGeometry args={[0.12, 1.2, TOWER_DEPTH]} />
                  <meshPhysicalMaterial color="#93c5fd" transparent opacity={0.28} roughness={0.1} />
                </mesh>
                <mesh position={[TOWER_WIDTH * 0.5 - 0.15, y + 0.65, TOWER_CENTER_Z]}>
                  <boxGeometry args={[0.12, 1.2, TOWER_DEPTH]} />
                  <meshPhysicalMaterial color="#93c5fd" transparent opacity={0.28} roughness={0.1} />
                </mesh>
                <mesh position={[0, y + 0.65, TOWER_CENTER_Z - TOWER_DEPTH * 0.5 + 0.15]}>
                  <boxGeometry args={[TOWER_WIDTH, 1.2, 0.12]} />
                  <meshPhysicalMaterial color="#93c5fd" transparent opacity={0.28} roughness={0.1} />
                </mesh>
              </>
            )}
          </group>
        );
      })}

      {/* Full-Height Corner & Perimeter Structural Steel Columns (Clear of Parking & Driving Lanes!) */}
      {[-18.3, -9.5, 9.5, 18.3].map((cx) =>
        [-23.3, -8.0, 7.3].map((cz) => {
          // Leave elevator doorway area unobstructed
          if (Math.abs(cx) < 5 && cz > 5) return null;
          return (
            <RigidBody key={`tcol-${cx}-${cz}`} type="fixed" colliders={false}>
              <CuboidCollider
                args={[0.45, towerHeight * 0.5, 0.45]}
                position={[cx, towerHeight * 0.5, cz]}
              />
              <mesh position={[cx, towerHeight * 0.5, cz]} castShadow receiveShadow>
                <boxGeometry args={[0.78, towerHeight, 0.78]} />
                <meshStandardMaterial color="#334155" metalness={0.72} roughness={0.35} />
              </mesh>
            </RigidBody>
          );
        })
      )}

      {/* Panoramic Tinted Glass Curtain Wall Shell (Full Tower Height — Clear City View from Inside!) */}
      <mesh position={[-TOWER_WIDTH * 0.5 - 0.08, towerHeight * 0.5, TOWER_CENTER_Z]}>
        <planeGeometry args={[TOWER_DEPTH, towerHeight]} />
        <meshPhysicalMaterial
          color="#bae6fd"
          transparent
          opacity={0.16}
          roughness={0.08}
          metalness={0.2}
          side={THREE.DoubleSide}
          depthWrite={false}
        />
      </mesh>
      <mesh position={[TOWER_WIDTH * 0.5 + 0.08, towerHeight * 0.5, TOWER_CENTER_Z]}>
        <planeGeometry args={[TOWER_DEPTH, towerHeight]} />
        <meshPhysicalMaterial
          color="#bae6fd"
          transparent
          opacity={0.16}
          roughness={0.08}
          metalness={0.2}
          side={THREE.DoubleSide}
          depthWrite={false}
        />
      </mesh>

      {/* Rooftop Architectural Steel Canopy & Glowing Sky Crown Sign */}
      <mesh position={[0, towerHeight + 0.25, TOWER_CENTER_Z]} castShadow receiveShadow>
        <boxGeometry args={[TOWER_WIDTH + 0.8, 0.5, TOWER_DEPTH + 0.8]} />
        <meshStandardMaterial color="#1e293b" metalness={0.65} roughness={0.35} />
      </mesh>
      <mesh position={[0, towerHeight + 1.55, TOWER_CENTER_Z + TOWER_DEPTH * 0.5 + 0.35]}>
        <boxGeometry args={[18.5, 2.3, 0.45]} />
        <meshStandardMaterial color="#0f172a" metalness={0.75} roughness={0.28} />
      </mesh>
      <mesh position={[0, towerHeight + 1.55, TOWER_CENTER_Z + TOWER_DEPTH * 0.5 + 0.62]}>
        <planeGeometry args={[17.8, 2.05]} />
        <meshStandardMaterial
          map={roofCrownTex}
          emissiveMap={roofCrownTex}
          emissive="#ffffff"
          emissiveIntensity={0.85}
        />
      </mesh>

      {/* ==================== 3. TARGET FLOOR SOLID DECK COLLIDER & CLOSED 1.2m SAFETY GUARDRAILS ==================== */}
      <RigidBody type="fixed" colliders={false}>
        {/* Exact top surface at y = targetY (0.6m thick slab prevents all tunneling!) */}
        <CuboidCollider
          args={[TOWER_WIDTH * 0.5, 0.3, TOWER_DEPTH * 0.5]}
          position={[0, targetY - 0.3, TOWER_CENTER_Z]}
          friction={0.88}
        />
      </RigidBody>

      {/* Closed 1.2m Concrete + Glass Anti-Fall Perimeter Guardrails Around Entire Target Floor */}
      {/* West Wall */}
      <TowerGlassGuardrail position={[-TOWER_WIDTH * 0.5 + 0.25, targetY, TOWER_CENTER_Z]} length={TOWER_DEPTH} />
      {/* East Wall */}
      <TowerGlassGuardrail position={[TOWER_WIDTH * 0.5 - 0.25, targetY, TOWER_CENTER_Z]} length={TOWER_DEPTH} />
      {/* North Wall */}
      <TowerGlassGuardrail
        position={[0, targetY, TOWER_CENTER_Z - TOWER_DEPTH * 0.5 + 0.25]}
        length={TOWER_WIDTH}
        rotationY={Math.PI / 2}
      />
      {/* South-West Wall (Leaves ONLY x = [-2.8, +2.8] open for the Elevator Cabin!) */}
      <TowerGlassGuardrail
        position={[-10.9, targetY, TOWER_CENTER_Z + TOWER_DEPTH * 0.5 - 0.22]}
        length={16.2}
        rotationY={Math.PI / 2}
      />
      {/* South-East Wall */}
      <TowerGlassGuardrail
        position={[10.9, targetY, TOWER_CENTER_Z + TOWER_DEPTH * 0.5 - 0.22]}
        length={16.2}
        rotationY={Math.PI / 2}
      />

      {/* Target Floor Overhead Welcome Banner Inside Lobby */}
      <mesh position={[0, targetY + 3.45, -22.8]}>
        <planeGeometry args={[11.5, 1.8]} />
        <meshStandardMaterial
          map={targetFloorBannerTex}
          emissiveMap={targetFloorBannerTex}
          emissive="#ffffff"
          emissiveIntensity={0.85}
        />
      </mesh>

      {/* Animated Emerald Exit Guidance Arrows on Target Floor (Illuminates Upon Arrival!) */}
      <group ref={exitArrowsGroupRef} visible={false}>
        {[5.6, 1.2].map((ez) => (
          <mesh key={`ex-arr-${ez}`} position={[0, targetY + 0.036, ez]} rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[2.1, 3.8]} />
            <meshStandardMaterial
              map={straightArrowTex}
              color="#4ade80"
              emissive="#22c55e"
              emissiveIntensity={1.6}
              transparent
              depthWrite={false}
            />
          </mesh>
        ))}
        <mesh
          position={[parkingSlot.position[0] * 0.4, targetY + 0.036, -4.5]}
          rotation={[-Math.PI / 2, 0, exitArrowAngle]}
        >
          <planeGeometry args={[2.2, 4.0]} />
          <meshStandardMaterial
            map={straightArrowTex}
            color="#4ade80"
            emissive="#22c55e"
            emissiveIntensity={1.8}
            transparent
            depthWrite={false}
          />
        </mesh>
      </group>

      {/* ==================== 4. PANORAMIC GLASS VERTICAL ELEVATOR SHAFT (x = 0, z = 12) ==================== */}
      <group position={[CABIN_X, 0, CABIN_Z]}>
        {/* 4 Heavy Structural Steel Shaft Guide Columns */}
        {[
          [-3.15, -4.15],
          [3.15, -4.15],
          [-3.15, 4.15],
          [3.15, 4.15]
        ].map(([sx, sz], i) => (
          <group key={`scol-${i}`} position={[sx, 0, sz]}>
            <mesh position={[0, (towerHeight + 2.4) * 0.5, 0]} castShadow receiveShadow>
              <boxGeometry args={[0.42, towerHeight + 2.4, 0.42]} />
              <meshStandardMaterial color="#1e293b" metalness={0.82} roughness={0.28} />
            </mesh>
            {/* Glowing Vertical Cyan Accent Light Strip Along Front Shaft Columns */}
            {sz > 0 && (
              <mesh position={[0, (towerHeight + 1.5) * 0.5, 0.23]}>
                <boxGeometry args={[0.09, towerHeight + 1.2, 0.04]} />
                <meshStandardMaterial color="#38bdf8" emissive="#38bdf8" emissiveIntensity={2.2} toneMapped={false} />
              </mesh>
            )}
          </group>
        ))}

        {/* Vertical Steel Guide Rails & Elevator Traction Cables */}
        {[-2.92, 2.92].map((rx) => (
          <React.Fragment key={`rail-${rx}`}>
            <mesh position={[rx, (towerHeight + 2) * 0.5, 0]}>
              <boxGeometry args={[0.14, towerHeight + 2, 0.18]} />
              <meshStandardMaterial color="#94a3b8" metalness={0.9} roughness={0.2} />
            </mesh>
            <mesh position={[rx * 0.96, (towerHeight + 2) * 0.5, -0.45]}>
              <cylinderGeometry args={[0.03, 0.03, towerHeight + 2, 8]} />
              <meshStandardMaterial color="#cbd5e1" metalness={0.92} roughness={0.18} />
            </mesh>
          </React.Fragment>
        ))}

        {/* Horizontal Steel Shaft Ring Bracing Every Floor */}
        {floorIndices.map((f) => {
          const ry = f * floorHeight;
          return (
            <group key={`sring-${f}`} position={[0, ry, 0]}>
              <mesh position={[-3.15, 0, 0]}>
                <boxGeometry args={[0.18, 0.24, 8.3]} />
                <meshStandardMaterial color="#334155" metalness={0.78} roughness={0.3} />
              </mesh>
              <mesh position={[3.15, 0, 0]}>
                <boxGeometry args={[0.18, 0.24, 8.3]} />
                <meshStandardMaterial color="#334155" metalness={0.78} roughness={0.3} />
              </mesh>
              <mesh position={[0, 0, 4.15]}>
                <boxGeometry args={[6.4, 0.24, 0.18]} />
                <meshStandardMaterial color="#334155" metalness={0.78} roughness={0.3} />
              </mesh>
            </group>
          );
        })}

        {/* Panoramic Clear Glass Shaft Side Panels */}
        {[-3.15, 3.15].map((gx) => (
          <mesh key={`sglass-${gx}`} position={[gx, towerHeight * 0.5 + 0.6, 0]} rotation={[0, Math.PI / 2, 0]}>
            <planeGeometry args={[8.1, towerHeight + 1.2]} />
            <meshPhysicalMaterial
              color="#e0f2fe"
              transparent
              opacity={0.16}
              roughness={0.05}
              metalness={0.15}
              side={THREE.DoubleSide}
              depthWrite={false}
            />
          </mesh>
        ))}

        {/* Shaft Rooftop Mechanical Penthouse */}
        <mesh position={[0, towerHeight + 2.55, 0]} castShadow>
          <boxGeometry args={[6.8, 0.85, 8.8]} />
          <meshStandardMaterial color="#1e293b" metalness={0.75} roughness={0.3} />
        </mesh>

        {/* 1F Ground Entrance Overhead Illuminated Portal Banner */}
        <mesh position={[0, 3.85, 4.32]}>
          <boxGeometry args={[6.6, 1.38, 0.3]} />
          <meshStandardMaterial color="#0f172a" metalness={0.8} roughness={0.25} />
        </mesh>
        <mesh position={[0, 3.85, 4.49]}>
          <planeGeometry args={[6.3, 1.22]} />
          <meshStandardMaterial
            map={entranceBannerTex}
            emissiveMap={entranceBannerTex}
            emissive="#ffffff"
            emissiveIntensity={0.85}
          />
        </mesh>
      </group>

      {/* ==================== 5. HIGH-PRECISION KINEMATIC CAR ELEVATOR CABIN ==================== */}
      <RigidBody
        ref={cabinBodyRef}
        type="kinematicPosition"
        position={[CABIN_X, 0, CABIN_Z]}
        colliders={false}
      >
        {/* Thick 0.6m Anti-Tunneling Floor Slab Collider (Top strictly at local y = 0.0 -> world y = cabinY!) */}
        <CuboidCollider args={[CABIN_WIDTH * 0.52, 0.3, CABIN_LENGTH * 0.52]} position={[0, -0.3, 0]} friction={0.95} />
        {/* Solid Left & Right Cabin Side Safety Rails */}
        <CuboidCollider args={[0.18, 0.9, CABIN_LENGTH * 0.5]} position={[-CABIN_WIDTH * 0.5 - 0.14, 0.9, 0]} />
        <CuboidCollider args={[0.18, 0.9, CABIN_LENGTH * 0.5]} position={[CABIN_WIDTH * 0.5 + 0.14, 0.9, 0]} />

        {/* Metallic Diamond-Plate Cabin Platform Deck */}
        <mesh position={[0, -0.26, 0]} castShadow receiveShadow>
          <boxGeometry args={[CABIN_WIDTH + 0.36, 0.52, CABIN_LENGTH + 0.24]} />
          <meshStandardMaterial color="#334155" metalness={0.72} roughness={0.38} />
        </mesh>
        {/* Top Anti-Slip Steel Tread Plate */}
        <mesh position={[0, 0.014, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <planeGeometry args={[CABIN_WIDTH, CABIN_LENGTH]} />
          <meshStandardMaterial color="#1e293b" metalness={0.55} roughness={0.48} />
        </mesh>
        {/* Glowing Cyan Wheel Guide Tracks Inside Cabin */}
        {[-1.15, 1.15].map((tx) => (
          <mesh key={`ctrk-${tx}`} position={[tx, 0.024, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[0.24, CABIN_LENGTH - 1.2]} />
            <meshStandardMaterial color="#38bdf8" emissive="#0ea5e9" emissiveIntensity={1.6} />
          </mesh>
        ))}

        {/* Cabin Side Safety Curbs + Panoramic Tempered Glass Walls */}
        {[-CABIN_WIDTH * 0.5 - 0.08, CABIN_WIDTH * 0.5 + 0.08].map((sx) => (
          <group key={`cwall-${sx}`} position={[sx, 0, 0]}>
            <mesh position={[0, 0.24, 0]}>
              <boxGeometry args={[0.22, 0.48, CABIN_LENGTH]} />
              <meshStandardMaterial color="#facc15" roughness={0.5} />
            </mesh>
            <mesh position={[0, 1.8, 0]}>
              <boxGeometry args={[0.07, 2.7, CABIN_LENGTH - 0.3]} />
              <meshPhysicalMaterial
                color="#e0f2fe"
                transparent
                opacity={0.22}
                roughness={0.05}
                clearcoat={1}
              />
            </mesh>
          </group>
        ))}

        {/* Cabin Corner Steel Pillars & Open Panoramic Glass Roof Frame */}
        {[
          [-CABIN_WIDTH * 0.5 - 0.08, -CABIN_LENGTH * 0.5 + 0.14],
          [CABIN_WIDTH * 0.5 + 0.08, -CABIN_LENGTH * 0.5 + 0.14],
          [-CABIN_WIDTH * 0.5 - 0.08, CABIN_LENGTH * 0.5 - 0.14],
          [CABIN_WIDTH * 0.5 + 0.08, CABIN_LENGTH * 0.5 - 0.14]
        ].map(([px, pz], idx) => (
          <mesh key={`cpil-${idx}`} position={[px, 1.85, pz]} castShadow>
            <boxGeometry args={[0.24, 3.7, 0.24]} />
            <meshStandardMaterial color="#475569" metalness={0.85} roughness={0.25} />
          </mesh>
        ))}

        {/* Cabin Overhead Steel Frame & Warm LED Ceiling Light Bars */}
        <mesh position={[0, 3.66, -CABIN_LENGTH * 0.5 + 0.14]}>
          <boxGeometry args={[CABIN_WIDTH + 0.4, 0.28, 0.28]} />
          <meshStandardMaterial color="#334155" metalness={0.8} roughness={0.28} />
        </mesh>
        <mesh position={[0, 3.66, CABIN_LENGTH * 0.5 - 0.14]}>
          <boxGeometry args={[CABIN_WIDTH + 0.4, 0.28, 0.28]} />
          <meshStandardMaterial color="#334155" metalness={0.8} roughness={0.28} />
        </mesh>
        {[-1.9, 1.9].map((lx) => (
          <mesh key={`clight-${lx}`} position={[lx, 3.62, 0]}>
            <boxGeometry args={[0.18, 0.1, CABIN_LENGTH - 0.4]} />
            <meshStandardMaterial color="#ffffff" emissive="#fef9c3" emissiveIntensity={2.1} toneMapped={false} />
          </mesh>
        ))}

        {/* Cabin Dynamic LED Floor Indicator Screen (Facing Driver Inside Cabin!) */}
        <mesh position={[0, 3.32, -CABIN_LENGTH * 0.5 + 0.34]}>
          <boxGeometry args={[3.5, 0.92, 0.16]} />
          <meshStandardMaterial color="#0f172a" metalness={0.8} roughness={0.25} />
        </mesh>
        <mesh position={[0, 3.32, -CABIN_LENGTH * 0.5 + 0.43]}>
          <planeGeometry args={[3.35, 0.82]} />
          <meshStandardMaterial
            map={ledTexture}
            emissiveMap={ledTexture}
            emissive="#ffffff"
            emissiveIntensity={1.15}
            toneMapped={false}
          />
        </mesh>

        {/* Exit Traffic Pass/Stop Lamps on North Cabin Pillars */}
        {[-CABIN_WIDTH * 0.5 - 0.08, CABIN_WIDTH * 0.5 + 0.08].map((lx, i) => (
          <mesh key={`plamp-${i}`} position={[lx, 2.45, -CABIN_LENGTH * 0.5 + 0.28]} material={passLampMat}>
            <sphereGeometry args={[0.16, 14, 14]} />
          </mesh>
        ))}

        {/* FRONT Motorized Yellow-Black Warning Safety Barrier Visual (South Entry, z = +3.85) */}
        <group position={[-CABIN_WIDTH * 0.5 + 0.05, 0.88, CABIN_LENGTH * 0.5 - 0.14]}>
          {/* Hinge Motor Box */}
          <mesh position={[-0.12, -0.3, 0]}>
            <boxGeometry args={[0.38, 1.05, 0.38]} />
            <meshStandardMaterial color="#eab308" metalness={0.4} roughness={0.4} />
          </mesh>
          <group ref={frontArmPivotRef}>
            <mesh position={[CABIN_WIDTH * 0.5 - 0.05, 0, 0]} castShadow>
              <boxGeometry args={[CABIN_WIDTH - 0.1, 0.18, 0.12]} />
              <meshStandardMaterial map={hazardTex} roughness={0.45} />
            </mesh>
          </group>
        </group>

        {/* REAR Motorized Yellow-Black Warning Safety Barrier Visual (North Exit, z = -3.85) */}
        <group position={[-CABIN_WIDTH * 0.5 + 0.05, 0.88, -CABIN_LENGTH * 0.5 + 0.14]}>
          {/* Hinge Motor Box */}
          <mesh position={[-0.12, -0.3, 0]}>
            <boxGeometry args={[0.38, 1.05, 0.38]} />
            <meshStandardMaterial color="#eab308" metalness={0.4} roughness={0.4} />
          </mesh>
          <group ref={rearArmPivotRef}>
            <mesh position={[CABIN_WIDTH * 0.5 - 0.05, 0, 0]} castShadow>
              <boxGeometry args={[CABIN_WIDTH - 0.1, 0.18, 0.12]} />
              <meshStandardMaterial map={hazardTex} roughness={0.45} />
            </mesh>
          </group>
        </group>
      </RigidBody>

      {/* Dedicated Kinematic Solid Blocker Colliders for Front & Rear Safety Barriers */}
      <RigidBody
        ref={frontGateBodyRef}
        type="kinematicPosition"
        position={[CABIN_X, 3.8, CABIN_Z + CABIN_LENGTH * 0.5 - 0.12]}
        colliders={false}
      >
        <CuboidCollider args={[CABIN_WIDTH * 0.5, 0.62, 0.16]} />
      </RigidBody>
      <RigidBody
        ref={rearGateBodyRef}
        type="kinematicPosition"
        position={[CABIN_X, 0.72, CABIN_Z - CABIN_LENGTH * 0.5 + 0.12]}
        colliders={false}
      >
        <CuboidCollider args={[CABIN_WIDTH * 0.5, 0.62, 0.16]} />
      </RigidBody>
    </group>
  );
}
