import React, { Suspense, useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { useGLTF } from '@react-three/drei';
import { CuboidCollider, RigidBody } from '@react-three/rapier';
import * as THREE from 'three';
import { getLevelById, type ParkingSlotConfig } from '../../config/levelsConfig';
import { VEHICLES_CONFIG } from '../../config/vehiclesConfig';
import { useGameStore } from '../../store/useGameStore';
import { getParkingPTexture } from '../../utils/proceduralTextures';
import { vehicleRuntime } from '../../utils/vehicleRuntime';
import { soundFX, voiceGuide } from '../../utils/voiceGuide';

const HOLD_DURATION_SEC = 3.0;

const NEIGHBOR_COLORS = [
  '#e2e8f0',
  '#1e3a8a',
  '#b91c1c',
  '#334155',
  '#0f766e',
  '#d97706',
  '#475569',
  '#f8fafc'
];

let cachedGroundPTex: THREE.CanvasTexture | null = null;
function getGroundWhitePTexture(): THREE.CanvasTexture {
  if (cachedGroundPTex) return cachedGroundPTex;
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, 256, 256);
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.arc(128, 128, 86, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.font = '900 128px "Arial Black", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('P', 128, 134);
  cachedGroundPTex = new THREE.CanvasTexture(c);
  cachedGroundPTex.colorSpace = THREE.SRGBColorSpace;
  return cachedGroundPTex;
}

/**
 * 静态写实邻车（克隆已预加载的 sedan.glb / suv.glb，带完整 Rapier 刚体防穿模）
 */
function StaticLotNeighborCar({
  position,
  rotationY,
  color,
  useSuv
}: {
  position: [number, number, number];
  rotationY: number;
  color: string;
  useSuv: boolean;
}) {
  const { scene } = useGLTF(useSuv ? '/models/vehicles/suv.glb' : '/models/vehicles/sedan.glb', false);

  const { cloned, normScale, offset, rotY } = useMemo(() => {
    const c = scene.clone(true);
    const paintCol = new THREE.Color(color);
    c.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (!mesh.isMesh) return;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      const mat = mesh.material as THREE.MeshStandardMaterial;
      if (!mat) return;
      const nm = `${mesh.name} ${mat.name || ''}`.toLowerCase();
      if (
        (nm.includes('body') || nm.includes('paint') || nm.includes('ext1')) &&
        !nm.includes('wheel') &&
        !nm.includes('tire') &&
        !nm.includes('glass')
      ) {
        mesh.material = new THREE.MeshPhysicalMaterial({
          color: paintCol,
          metalness: 0.56,
          roughness: 0.22,
          clearcoat: 1.0,
          clearcoatRoughness: 0.1,
          envMapIntensity: 1.4
        });
      }
    });
    c.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(c);
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    box.getSize(size);
    box.getCenter(center);
    const targetL = useSuv ? 4.55 : 4.35;
    const s = targetL / Math.max(0.01, Math.max(size.z, size.x));
    const ry = useSuv ? 0 : Math.PI;
    return {
      cloned: c,
      normScale: s,
      offset: new THREE.Vector3(
        -center.x * s * (ry === Math.PI ? -1 : 1),
        -box.min.y * s,
        -center.z * s * (ry === Math.PI ? -1 : 1)
      ),
      rotY: ry
    };
  }, [scene, color, useSuv]);

  return (
    <RigidBody type="fixed" position={position} rotation={[0, rotationY, 0]} colliders={false}>
      <CuboidCollider args={[0.98, 0.78, 2.15]} position={[0, 0.78, 0]} />
      <group position={[offset.x, offset.y, offset.z]} rotation={[0, rotY, 0]} scale={normScale}>
        <primitive object={cloned} />
      </group>
    </RigidBody>
  );
}

/**
 * 标准多车位写实停车场 + 倒车入库 / 侧方停车 / 斜方位停车 三合一检测（全 100 关统一生效）：
 * - 在目标车位两侧自动生成 6~7 个连续标准白色标线车位（含清晰白色边框、内部白色 P 标线与黑黄橡胶车轮挡块）
 * - 其中 4~5 个车位停放不同款式和颜色的写实静态邻车（带实体碰撞体），留出目标空车位及 1 个相邻空位
 * - 目标车位上方悬浮旋转立体【P】标记与蓝/黄/绿发光光环
 */
export function ParkingSlot({ slot }: { slot: ParkingSlotConfig }) {
  const parkingStatus = useGameStore((s) => s.parkingStatus);
  const levelCompleted = useGameStore((s) => s.levelCompleted);
  const currentLevelId = useGameStore((s) => s.currentLevelId);
  const levelResetNonce = useGameStore((s) => s.levelResetNonce);
  const selectedVehicle = useGameStore((s) => s.selectedVehicle);

  const level = useMemo(() => getLevelById(currentLevelId), [currentLevelId]);
  const vehicleConfig = VEHICLES_CONFIG[selectedVehicle ?? level.vehicleId];

  const holdTimerRef = useRef(0);
  const lastSyncRef = useRef(0);
  const approachSpokenRef = useRef(false);
  const floatingMarkerRef = useRef<THREE.Group>(null);
  const haloRingRef = useRef<THREE.Mesh>(null);
  const confettiRef = useRef<THREE.Group>(null);

  // Reset hold timer & approach voice flag cleanly whenever switching or restarting a level
  useEffect(() => {
    holdTimerRef.current = 0;
    approachSpokenRef.current = false;
  }, [currentLevelId, levelResetNonce]);

  const haloColor =
    levelCompleted || parkingStatus === 'green'
      ? '#22c55e'
      : parkingStatus === 'yellow'
        ? '#facc15'
        : '#0ea5e9';

  const pBadgeTex = useMemo(() => getParkingPTexture(haloColor), [haloColor]);
  const whitePTex = useMemo(() => getGroundWhitePTexture(), []);

  // Build 6-bay realistic standard parking row around the player's target bay (offset 0 = player's empty target!)
  const neighborBays = useMemo(() => {
    const isParallel = slot.type === 'parallel';
    const isDiagonal = slot.type === 'diagonal';
    // Step spacing so bays sit flush side-by-side (or end-to-end for curbside parallel bays!)
    const stepX = isParallel ? 0 : slot.width + (isDiagonal ? 0.55 : 0.28);
    const stepZ = isParallel ? slot.length + 0.55 : 0;
    // 6-to-7 bays total: offsets [-3, -2, -1, +1, +2] (+ target 0 = 6 bays; keep +1 empty so 2 open spaces!)
    const offsets = isParallel ? [-2, -1, 1, 2, 3] : [-3, -2, -1, 1, 2];

    return offsets.map((k, idx) => {
      const lx = k * stepX;
      const lz = k * stepZ;
      // Leave bay +1 open as a realistic extra empty bay; occupy the other 4 neighboring bays with varied cars!
      const hasCar = k !== 1;
      const colorIdx = (currentLevelId * 3 + idx * 5) % NEIGHBOR_COLORS.length;
      const useSuv = (currentLevelId + idx) % 2 === 1;
      return {
        key: `nbay-${k}`,
        lx,
        lz,
        hasCar,
        color: NEIGHBOR_COLORS[colorIdx],
        useSuv,
        carYaw: slot.targetYaw - slot.bayYaw
      };
    });
  }, [slot.type, slot.width, slot.length, slot.targetYaw, slot.bayYaw, currentLevelId]);

  useFrame(({ clock }, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    const t = clock.getElapsedTime();

    if (floatingMarkerRef.current) {
      floatingMarkerRef.current.position.y = 3.25 + Math.sin(t * 3.0) * 0.24;
      floatingMarkerRef.current.rotation.y = t * 1.15;
    }

    if (haloRingRef.current) {
      const pulse = 1 + Math.sin(t * 3.5) * 0.045;
      haloRingRef.current.scale.set(pulse, pulse, 1);
    }

    if (confettiRef.current && levelCompleted) {
      confettiRef.current.rotation.y = t * 1.8;
      confettiRef.current.position.y = 2.0 + Math.sin(t * 4) * 0.35;
    }

    const state = useGameStore.getState();
    if (state.screen !== 'playing' || state.levelCompleted) return;

    const carPos = vehicleRuntime.position;
    const dy = Math.abs(carPos.y - slot.position[1]);
    if (dy > 2.2) {
      holdTimerRef.current = 0;
      return;
    }

    // Real-time parking-zone approach voice: IMMEDIATELY interrupts any lingering opening voice!
    if (!approachSpokenRef.current && !state.alphabetChallengeActive && !state.isLevelLoading) {
      const distToBay = Math.hypot(carPos.x - slot.position[0], carPos.z - slot.position[2]);
      if (distToBay < 14.5) {
        approachSpokenRef.current = true;
        const approachText =
          slot.type === 'reverse'
            ? '到停车场啦！请倒车入库！'
            : slot.type === 'parallel'
              ? '到停车场啦！请侧方停车！'
              : '到停车场啦！请停进发光车位！';
        voiceGuide.speak(approachText, true);
      }
    }

    const halfW = vehicleConfig.width * 0.42;
    const halfL = vehicleConfig.length * 0.38;
    const fwd = vehicleRuntime.forward;
    const right = vehicleRuntime.right;

    const wheelOffsets: [number, number][] = [
      [-halfW, halfL],
      [halfW, halfL],
      [-halfW, -halfL],
      [halfW, -halfL]
    ];

    const cosBay = Math.cos(-slot.bayYaw);
    const sinBay = Math.sin(-slot.bayYaw);

    // 宽松停车判定：不死抠压线，只要车辆主体进入车位范围内 + 整体方向正确 + 停稳 3 秒即通关！
    const relCenterX = carPos.x - slot.position[0];
    const relCenterZ = carPos.z - slot.position[2];
    const centerLx = relCenterX * cosBay - relCenterZ * sinBay;
    const centerLz = relCenterX * sinBay + relCenterZ * cosBay;

    const centerMarginX = state.kidsAssistMode ? 0.85 : 0.65;
    const centerMarginZ = state.kidsAssistMode ? 0.95 : 0.75;
    const centerInside =
      Math.abs(centerLx) <= slot.width * 0.5 + centerMarginX &&
      Math.abs(centerLz) <= slot.length * 0.5 + centerMarginZ;

    const wheelMarginX = state.kidsAssistMode ? 0.9 : 0.72;
    const wheelMarginZ = state.kidsAssistMode ? 1.0 : 0.82;
    const limitX = slot.width * 0.5 + wheelMarginX;
    const limitZ = slot.length * 0.5 + wheelMarginZ;

    let wheelsInside = 0;
    for (const [ox, oz] of wheelOffsets) {
      const wx = carPos.x + right.x * ox + fwd.x * oz - slot.position[0];
      const wz = carPos.z + right.z * ox + fwd.z * oz - slot.position[2];
      const lx = wx * cosBay - wz * sinBay;
      const lz = wx * sinBay + wz * cosBay;
      if (Math.abs(lx) <= limitX && Math.abs(lz) <= limitZ) {
        wheelsInside += 1;
      }
    }

    // 主体入位条件：车辆中心进入车位且至少 3 个车轮在宽容边界内（无需完美不压线）
    const inParkingBay = centerInside && wheelsInside >= 3;

    const targetFwdX = -Math.sin(slot.targetYaw);
    const targetFwdZ = -Math.cos(slot.targetYaw);
    const dot = fwd.x * targetFwdX + fwd.z * targetFwdZ;

    let angleOk = false;
    let hint = level.parkingInstruction;

    if (slot.type === 'reverse') {
      // 整体车头朝向大致正确即可（允许 ±50° 宽容夹角）
      const minDot = Math.cos((50 * Math.PI) / 180);
      angleOk = dot >= minDot;
      if (inParkingBay && !angleOk) {
        hint = '🔄 整体方向偏反啦，把车尾朝向车位内侧即可！';
      }
    } else if (slot.type === 'parallel') {
      // 侧方停车顺向/逆向均可，车身整体大致顺直即可（允许 ±42° 宽容夹角）
      const minAbsDot = Math.cos((42 * Math.PI) / 180);
      angleOk = Math.abs(dot) >= minAbsDot;
      if (inParkingBay && !angleOk) {
        hint = '↔️ 稍微顺着路边车位摆正一下车身就变绿啦！';
      }
    } else {
      // 斜方位停车整体方向大致一致即可（允许 ±50° 宽容夹角）
      const minDot = Math.cos((50 * Math.PI) / 180);
      angleOk = dot >= minDot;
      if (inParkingBay && !angleOk) {
        hint = '↗️ 顺着车位大致方向稍微调正车头就变绿啦！';
      }
    }

    let status: 'red' | 'yellow' | 'green' = 'red';
    if (inParkingBay && angleOk) {
      status = 'green';
      if (vehicleRuntime.speedKmh < 8.5) {
        holdTimerRef.current = Math.min(HOLD_DURATION_SEC, holdTimerRef.current + dt);
        const remain = Math.max(0, HOLD_DURATION_SEC - holdTimerRef.current);
        hint = `✅ 已停入车位！保持停稳 ${remain.toFixed(1)} 秒即可过关！`;
      } else {
        hint = '🛑 已进入车位，松开油门踩刹车停稳 3 秒即可过关！';
      }
    } else if (wheelsInside >= 2 || centerInside) {
      status = 'yellow';
      holdTimerRef.current = Math.max(0, holdTimerRef.current - dt * 1.5);
      if (!inParkingBay) {
        hint = '🟡 快停进去啦，再往车位里面开一点点！';
      }
    } else {
      status = 'red';
      holdTimerRef.current = 0;
    }

    if (holdTimerRef.current >= HOLD_DURATION_SEC) {
      state.completeCurrentLevel();
      soundFX.playSuccessFanfare();
      voiceGuide.speak('哇，宝贝真棒呀！停车成功啦！', true);
      return;
    }

    const now = performance.now();
    if (now - lastSyncRef.current > 90) {
      lastSyncRef.current = now;
      state.setParkingProgress(status, holdTimerRef.current / HOLD_DURATION_SEC, hint);
    }
  });

  const halfW = slot.width * 0.5;
  const halfL = slot.length * 0.5;
  const lineThick = 0.18;
  const haloRadius = Math.max(slot.width, slot.length) * 0.58;
  const stopBlockZ = slot.type === 'reverse' ? halfL - 0.35 : -halfL + 0.35;

  return (
    <group position={slot.position} rotation={[0, slot.bayYaw, 0]}>
      {/* ==================== Standard Multi-Bay White Parking Markings + Static Neighbor Cars ==================== */}
      {neighborBays.map((nb) => (
        <group key={nb.key} position={[nb.lx, 0, nb.lz]}>
          {/* Crisp White Solid Painted Parking Bay Perimeter Lines */}
          <mesh position={[0, 0.028, -halfL]} rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[slot.width + 0.14, 0.14]} />
            <meshStandardMaterial color="#f8fafc" roughness={0.78} />
          </mesh>
          <mesh position={[0, 0.028, halfL]} rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[slot.width + 0.14, 0.14]} />
            <meshStandardMaterial color="#f8fafc" roughness={0.78} />
          </mesh>
          <mesh position={[-halfW, 0.028, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[0.14, slot.length]} />
            <meshStandardMaterial color="#f8fafc" roughness={0.78} />
          </mesh>
          <mesh position={[halfW, 0.028, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[0.14, slot.length]} />
            <meshStandardMaterial color="#f8fafc" roughness={0.78} />
          </mesh>

          {/* Crisp Painted White "P" Inside Each Parking Stall */}
          <mesh position={[0, 0.03, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[1.65, 1.65]} />
            <meshStandardMaterial map={whitePTex} transparent roughness={0.8} depthWrite={false} />
          </mesh>

          {/* Realistic Black & Yellow Rubber Wheel-Stop Curb */}
          {slot.type !== 'parallel' && (
            <group position={[0, 0.09, stopBlockZ]}>
              <mesh castShadow receiveShadow>
                <boxGeometry args={[slot.width * 0.68, 0.14, 0.2]} />
                <meshStandardMaterial color="#18181b" roughness={0.88} />
              </mesh>
              {[-0.55, 0, 0.55].map((sx, si) => (
                <mesh key={si} position={[sx, 0.005, 0]}>
                  <boxGeometry args={[0.26, 0.145, 0.21]} />
                  <meshStandardMaterial color="#facc15" roughness={0.65} />
                </mesh>
              ))}
            </group>
          )}

          {/* Photorealistic Static Neighboring Parked Car with Full Rapier Collider */}
          {nb.hasCar && (
            <Suspense fallback={null}>
              <StaticLotNeighborCar
                position={[0, 0.02, 0]}
                rotationY={nb.carYaw}
                color={nb.color}
                useSuv={nb.useSuv}
              />
            </Suspense>
          )}
        </group>
      ))}

      {/* ==================== Player's Target Parking Stall (White Base Lines + Glowing Blue/Yellow/Green Beacon) ==================== */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.022, 0]} receiveShadow>
        <planeGeometry args={[slot.width, slot.length]} />
        <meshStandardMaterial
          color={haloColor}
          emissive={haloColor}
          emissiveIntensity={0.45}
          transparent
          opacity={0.26}
        />
      </mesh>

      <mesh ref={haloRingRef} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.04, 0]}>
        <ringGeometry args={[haloRadius - 0.3, haloRadius, 48]} />
        <meshStandardMaterial
          color={haloColor}
          emissive={haloColor}
          emissiveIntensity={2.0}
          transparent
          opacity={0.85}
          side={THREE.DoubleSide}
        />
      </mesh>

      <mesh position={[0, 0.65, 0]}>
        <cylinderGeometry args={[haloRadius - 0.14, haloRadius - 0.14, 1.3, 40, 1, true]} />
        <meshBasicMaterial
          color={haloColor}
          transparent
          opacity={0.14}
          side={THREE.DoubleSide}
          depthWrite={false}
        />
      </mesh>

      {/* Crisp Illuminated Target Bay Lines */}
      <mesh position={[0, 0.05, -halfL]}>
        <boxGeometry args={[slot.width + lineThick, 0.05, lineThick]} />
        <meshStandardMaterial color={haloColor} emissive={haloColor} emissiveIntensity={1.5} />
      </mesh>
      <mesh position={[0, 0.05, halfL]}>
        <boxGeometry args={[slot.width + lineThick, 0.05, lineThick]} />
        <meshStandardMaterial color={haloColor} emissive={haloColor} emissiveIntensity={1.5} />
      </mesh>
      <mesh position={[-halfW, 0.05, 0]}>
        <boxGeometry args={[lineThick, 0.05, slot.length]} />
        <meshStandardMaterial color={haloColor} emissive={haloColor} emissiveIntensity={1.5} />
      </mesh>
      <mesh position={[halfW, 0.05, 0]}>
        <boxGeometry args={[lineThick, 0.05, slot.length]} />
        <meshStandardMaterial color={haloColor} emissive={haloColor} emissiveIntensity={1.5} />
      </mesh>

      {/* Direction Arrow Painted Inside Target Bay */}
      <group position={[0, 0.06, 0]} rotation={[0, slot.targetYaw - slot.bayYaw, 0]}>
        <mesh position={[0, 0, 0.35]}>
          <boxGeometry args={[0.36, 0.02, 1.45]} />
          <meshStandardMaterial color="#ffffff" emissive="#bae6fd" emissiveIntensity={0.75} />
        </mesh>
        <mesh position={[0, 0, -0.75]} rotation={[-Math.PI / 2, 0, 0]}>
          <coneGeometry args={[0.58, 0.85, 3]} />
          <meshStandardMaterial color="#ffffff" emissive="#bae6fd" emissiveIntensity={0.75} />
        </mesh>
      </group>

      {/* Black & Yellow Rubber Wheel Stop Block Inside Target Bay */}
      {slot.type !== 'parallel' && (
        <group position={[0, 0.09, stopBlockZ]}>
          <mesh castShadow>
            <boxGeometry args={[slot.width * 0.68, 0.14, 0.2]} />
            <meshStandardMaterial color="#18181b" roughness={0.88} />
          </mesh>
          {[-0.55, 0, 0.55].map((sx, si) => (
            <mesh key={si} position={[sx, 0.005, 0]}>
              <boxGeometry args={[0.26, 0.145, 0.21]} />
              <meshStandardMaterial color="#facc15" roughness={0.65} />
            </mesh>
          ))}
        </group>
      )}

      {/* Floating Rotating 3D Parking "P" Sign Badge + Downward Pointer Arrow */}
      <group ref={floatingMarkerRef} position={[0, 3.25, 0]}>
        <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
          <cylinderGeometry args={[0.92, 0.92, 0.16, 28]} />
          <meshStandardMaterial
            color={haloColor}
            emissive={haloColor}
            emissiveIntensity={0.55}
            metalness={0.45}
            roughness={0.25}
          />
        </mesh>
        <mesh position={[0, 0, 0.09]}>
          <circleGeometry args={[0.88, 28]} />
          <meshStandardMaterial
            map={pBadgeTex}
            emissiveMap={pBadgeTex}
            emissive="#ffffff"
            emissiveIntensity={0.55}
            transparent
          />
        </mesh>
        <mesh position={[0, 0, -0.09]} rotation={[0, Math.PI, 0]}>
          <circleGeometry args={[0.88, 28]} />
          <meshStandardMaterial
            map={pBadgeTex}
            emissiveMap={pBadgeTex}
            emissive="#ffffff"
            emissiveIntensity={0.55}
            transparent
          />
        </mesh>
        <mesh position={[0, -1.25, 0]} rotation={[Math.PI, 0, 0]}>
          <coneGeometry args={[0.34, 0.62, 12]} />
          <meshStandardMaterial color={haloColor} emissive={haloColor} emissiveIntensity={1.6} />
        </mesh>
      </group>

      {levelCompleted && (
        <group ref={confettiRef} position={[0, 2.0, 0]}>
          {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => {
            const ang = (i / 8) * Math.PI * 2;
            const colors = ['#38bdf8', '#facc15', '#f472b6', '#4ade80'];
            return (
              <mesh key={i} position={[Math.cos(ang) * 2.1, (i % 3) * 0.45, Math.sin(ang) * 2.1]}>
                <octahedronGeometry args={[0.25, 0]} />
                <meshStandardMaterial
                  color={colors[i % colors.length]}
                  emissive={colors[i % colors.length]}
                  emissiveIntensity={0.8}
                />
              </mesh>
            );
          })}
        </group>
      )}
    </group>
  );
}
