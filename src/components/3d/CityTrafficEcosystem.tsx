import React, { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import { useGLTF } from '@react-three/drei';
import {
  CuboidCollider,
  CylinderCollider,
  RigidBody,
  type RapierRigidBody
} from '@react-three/rapier';
import * as THREE from 'three';
import type { LevelConfig } from '../../config/levelsConfig';
import {
  buildTrafficEcosystemForLevel,
  type EcosystemPedestrianSpec,
  type EcosystemVehicleSpec
} from '../../config/trafficEcosystemConfig';
import { useGameStore } from '../../store/useGameStore';
import { getBusRouteTexture } from '../../utils/proceduralTextures';
import {
  isPlayerInWideFrontRadar,
  isSafeSpawnPoint,
  setRigidBodySensor
} from '../../utils/trafficSafety';
import { createManualWheelRig, createUniversalWheelRig } from '../../utils/UniversalWheelRig';
import { vehicleRuntime } from '../../utils/vehicleRuntime';
import { soundFX } from '../../utils/voiceGuide';
import { BicycleNPC } from './BicycleNPC';
import { MotorbikeNPC } from './MotorbikeNPC';
import { CartoonCharacterMesh } from './ProceduralModels';

const tmpQuat = new THREE.Quaternion();
const tmpTargetQuat = new THREE.Quaternion();
const tmpEuler = new THREE.Euler();

const WHEEL_PATTERNS = ['wheel', 'tire', 'tyre', 'rim', 'hub', 'fl', 'fr', 'rl', 'rr'];

/**
 * 高精写实 GLB 社会车辆（家用轿车 / 黄色出租车 / 都市 SUV），内置 4 轮滚动 + 前轮转向双层节点！
 */
function RealisticAICarGLB({
  kind,
  color,
  speedRef,
  steerRef,
  braking
}: {
  kind: 'sedan' | 'taxi' | 'suv';
  color: string;
  speedRef: React.MutableRefObject<number>;
  steerRef: React.MutableRefObject<number>;
  braking: boolean;
}) {
  const isSuv = kind === 'suv';
  const url = isSuv ? '/models/vehicles/suv.glb' : '/models/vehicles/sedan.glb';
  const { scene } = useGLTF(url, false);

  const { vehicleRoot, wheelRig } = useMemo(() => {
    const c = scene.clone(true);
    const paintCol = new THREE.Color(kind === 'taxi' ? '#facc15' : color);

    c.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (!mesh.isMesh) return;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      const nm = (mesh.name || '').toLowerCase();
      const mat = mesh.material as THREE.MeshStandardMaterial;
      if (!mat) return;
      const m = mat.clone();
      const matName = (m.name || '').toLowerCase();
      const isWheel = WHEEL_PATTERNS.some((p) => nm.includes(p) || matName.includes(p));
      const isGlass =
        nm.includes('glass') ||
        nm.includes('window') ||
        nm.includes('windshield') ||
        matName.includes('glass');
      const isBody =
        !isWheel &&
        !isGlass &&
        (nm.includes('body') ||
          nm.includes('paint') ||
          nm.includes('chassis') ||
          nm.includes('door') ||
          nm.includes('hood') ||
          matName.includes('body') ||
          matName.includes('paint') ||
          matName.includes('carpaint'));

      if (isBody) {
        mesh.material = new THREE.MeshPhysicalMaterial({
          name: mat.name,
          color: paintCol,
          metalness: 0.58,
          roughness: 0.2,
          clearcoat: 1.0,
          clearcoatRoughness: 0.08,
          envMapIntensity: 1.45
        });
      } else if (isGlass) {
        mesh.material = new THREE.MeshPhysicalMaterial({
          name: mat.name,
          color: '#0f172a',
          metalness: 0.25,
          roughness: 0.08,
          clearcoat: 1.0,
          transparent: true,
          opacity: 0.85,
          envMapIntensity: 1.6
        });
      } else {
        mesh.material = m;
      }
    });

    c.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(c);
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    box.getSize(size);
    box.getCenter(center);

    const targetL = isSuv ? 4.72 : 4.48;
    const s = targetL / Math.max(0.01, Math.max(size.z, size.x));
    const ry = isSuv ? 0 : Math.PI;

    const root = new THREE.Group();
    const modelWrap = new THREE.Group();
    modelWrap.position.set(
      -center.x * s * (ry === Math.PI ? -1 : 1),
      -box.min.y * s,
      -center.z * s * (ry === Math.PI ? -1 : 1)
    );
    modelWrap.rotation.set(0, ry, 0);
    modelWrap.scale.setScalar(s);
    modelWrap.add(c);
    root.add(modelWrap);
    root.updateMatrixWorld(true);

    // UniversalWheelRig handles both sedan.glb and suv.glb (Object_72..85 tire materials!) cleanly!
    const rig = createUniversalWheelRig(root, { forwardAxis: '-z' });
    return { vehicleRoot: root, wheelRig: rig };
  }, [scene, kind, color, isSuv]);

  useFrame((_, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    wheelRig.update(speedRef.current, steerRef.current, dt);
  });

  const rearZ = isSuv ? 2.28 : 2.16;

  return (
    <group>
      <primitive object={vehicleRoot} />

      {/* Taxi Illuminated Roof Sign & Side Checkered Emblem */}
      {kind === 'taxi' && (
        <group position={[0, 1.54, 0.08]}>
          <mesh castShadow>
            <boxGeometry args={[0.56, 0.16, 0.22]} />
            <meshStandardMaterial
              color="#fef08a"
              emissive="#facc15"
              emissiveIntensity={1.65}
              roughness={0.2}
            />
          </mesh>
          <mesh position={[0, -0.09, 0]}>
            <boxGeometry args={[0.62, 0.04, 0.26]} />
            <meshStandardMaterial color="#18181b" roughness={0.6} />
          </mesh>
        </group>
      )}

      {/* Bright Glowing Brake Lights When Yielding / Waiting at Red Light */}
      {braking &&
        [-0.68, 0.68].map((bx, i) => (
          <mesh key={`cbl-${i}`} position={[bx, isSuv ? 0.96 : 0.78, rearZ]}>
            <boxGeometry args={[0.3, 0.12, 0.04]} />
            <meshStandardMaterial color="#ef4444" emissive="#ef4444" emissiveIntensity={3.4} />
          </mesh>
        ))}
    </group>
  );
}

/**
 * 写实大型商用车辆（双层观光公交、单层 182/615 公交、黄色校车、厢式货车/集装箱卡车）
 * 支持前轮转向 + 四轮按车速真实滚动 + 发光路线屏 + 刹车尾灯
 */
function RealisticHeavyVehicleMesh({
  spec,
  speedRef,
  steerRef,
  braking
}: {
  spec: EcosystemVehicleSpec;
  speedRef: React.MutableRefObject<number>;
  steerRef: React.MutableRefObject<number>;
  braking: boolean;
}) {
  const wheelSpinRefs = useRef<(THREE.Group | null)[]>([]);
  const frontSteerRefs = useRef<(THREE.Group | null)[]>([]);

  const isDouble = spec.kind === 'double_decker';
  const isSchool = spec.kind === 'school_bus';
  const isCargo = spec.kind === 'cargo_van';
  const routeNumber =
    spec.routeNumber ?? (isDouble ? '观光1线' : isSchool ? '校车' : '182路');
  const routeSubtitle =
    routeNumber === '观光1线'
      ? '都市双层观光专线'
      : routeNumber === '182路'
        ? '市中心 ↔ 阳光大道'
        : routeNumber === '615路'
          ? '火车站 ↔ 大学城'
          : '校园安全专车';

  const len = isCargo ? 6.6 : isDouble ? 8.4 : isSchool ? 6.8 : 7.8;
  const halfL = len * 0.5;
  const bodyH = isDouble ? 3.55 : isCargo ? 2.45 : 1.76;
  const paintColor = isDouble ? '#dc2626' : isSchool ? '#eab308' : spec.color;

  const frontLedTex = useMemo(
    () => (isCargo ? null : getBusRouteTexture(routeNumber, routeSubtitle, 'led', paintColor)),
    [isCargo, routeNumber, routeSubtitle, paintColor]
  );
  const sideBannerTex = useMemo(
    () => (isCargo ? null : getBusRouteTexture(routeNumber, routeSubtitle, 'side', paintColor)),
    [isCargo, routeNumber, routeSubtitle, paintColor]
  );

  const wheelRigRef = useRef<ReturnType<typeof createManualWheelRig> | null>(null);

  useFrame((_, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    if (!wheelRigRef.current && wheelSpinRefs.current.filter(Boolean).length === 4) {
      wheelRigRef.current = createManualWheelRig(
        [0, 1, 2, 3].map((idx) => ({
          id: `heavy-w-${idx}`,
          isFront: idx < 2,
          steerPivot: idx < 2 ? frontSteerRefs.current[idx] ?? undefined : undefined,
          spinPivot: wheelSpinRefs.current[idx]!,
          radius: 0.46,
          spinAxis: 'x',
          spinSign: -1
        }))
      );
    }
    wheelRigRef.current?.update(speedRef.current, steerRef.current, dt);
  });

  const wheelPositions: Array<[number, number, number, boolean]> = [
    [-1.14, 0.46, -halfL + 1.4, true],
    [1.14, 0.46, -halfL + 1.4, true],
    [-1.14, 0.46, halfL - 1.5, false],
    [1.14, 0.46, halfL - 1.5, false]
  ];

  return (
    <group>
      {/* Lower Steel Chassis & Bumpers */}
      <mesh position={[0, 0.54, 0]} castShadow>
        <boxGeometry args={[2.36, 0.42, len + 0.14]} />
        <meshStandardMaterial color="#18181b" roughness={0.75} metalness={0.35} />
      </mesh>

      {isCargo ? (
        <>
          {/* Truck Metallic Cab */}
          <mesh position={[0, 1.42, -halfL + 1.15]} castShadow receiveShadow>
            <boxGeometry args={[2.24, 1.66, 2.05]} />
            <meshPhysicalMaterial
              color={paintColor}
              metalness={0.42}
              roughness={0.26}
              clearcoat={0.85}
            />
          </mesh>
          {/* Cab Windshield */}
          <mesh position={[0, 1.66, -halfL + 0.11]} rotation={[0, Math.PI, 0]}>
            <planeGeometry args={[1.98, 0.78]} />
            <meshPhysicalMaterial color="#0f172a" metalness={0.35} roughness={0.08} clearcoat={1} />
          </mesh>
          {/* Corrugated Urban Cargo / Container Box */}
          <mesh position={[0, 1.88, 0.92]} castShadow receiveShadow>
            <boxGeometry args={[2.34, 2.38, len - 2.2]} />
            <meshStandardMaterial color="#f1f5f9" roughness={0.48} metalness={0.22} />
          </mesh>
          {/* Accent Express Logistics Stripe */}
          <mesh position={[-1.18, 1.72, 0.92]} rotation={[0, -Math.PI / 2, 0]}>
            <planeGeometry args={[len - 2.6, 0.48]} />
            <meshStandardMaterial color="#0284c7" roughness={0.4} />
          </mesh>
          <mesh position={[1.18, 1.72, 0.92]} rotation={[0, Math.PI / 2, 0]}>
            <planeGeometry args={[len - 2.6, 0.48]} />
            <meshStandardMaterial color="#0284c7" roughness={0.4} />
          </mesh>
        </>
      ) : (
        <>
          {/* Main Glossy Bus Body (Single-Decker / Double-Decker / School Bus) */}
          <mesh position={[0, 0.62 + bodyH * 0.5, 0]} castShadow receiveShadow>
            <boxGeometry args={[2.38, bodyH, len]} />
            <meshPhysicalMaterial
              color={paintColor}
              metalness={0.32}
              roughness={0.26}
              clearcoat={0.88}
              clearcoatRoughness={0.12}
            />
          </mesh>
          {/* Roof White Cap & AC Pods */}
          <mesh position={[0, 0.66 + bodyH, 0]}>
            <boxGeometry args={[2.26, 0.12, len - 0.3]} />
            <meshStandardMaterial color="#f1f5f9" roughness={0.4} />
          </mesh>
          <mesh position={[0, 0.8 + bodyH, -0.8]} castShadow>
            <boxGeometry args={[1.42, 0.22, 1.35]} />
            <meshStandardMaterial color="#cbd5e1" roughness={0.45} />
          </mesh>

          {/* Lower & Upper Panoramic Tinted Side Windows */}
          {[-1.2, 1.2].map((sx, sideIdx) => (
            <group key={`win-${sideIdx}`}>
              <mesh position={[sx, 1.82, 0]} rotation={[0, Math.PI / 2, 0]}>
                <planeGeometry args={[len - 0.65, 0.72]} />
                <meshPhysicalMaterial
                  color="#0f172a"
                  metalness={0.3}
                  roughness={0.08}
                  clearcoat={1}
                  side={THREE.DoubleSide}
                />
              </mesh>
              {isDouble && (
                <>
                  {/* Upper Deck Panoramic Windows */}
                  <mesh position={[sx, 3.44, 0]} rotation={[0, Math.PI / 2, 0]}>
                    <planeGeometry args={[len - 0.55, 0.88]} />
                    <meshPhysicalMaterial
                      color="#0f172a"
                      metalness={0.35}
                      roughness={0.07}
                      clearcoat={1}
                      side={THREE.DoubleSide}
                    />
                  </mesh>
                  {/* Gold Mid-Deck Accent Belt */}
                  <mesh position={[sx + (sideIdx === 0 ? -0.005 : 0.005), 2.58, 0]} rotation={[0, Math.PI / 2, 0]}>
                    <planeGeometry args={[len - 0.2, 0.24]} />
                    <meshStandardMaterial color="#facc15" roughness={0.35} side={THREE.DoubleSide} />
                  </mesh>
                </>
              )}
              {sideBannerTex && (
                <mesh
                  position={[sx + (sideIdx === 0 ? -0.004 : 0.004), 1.02, 0]}
                  rotation={[0, sideIdx === 0 ? -Math.PI / 2 : Math.PI / 2, 0]}
                >
                  <planeGeometry args={[4.4, 0.72]} />
                  <meshStandardMaterial map={sideBannerTex} roughness={0.35} />
                </mesh>
              )}
            </group>
          ))}

          {/* Front Windshields (Lower + Upper for Double Decker) & Glowing LED Route Board */}
          <mesh position={[0, 1.58, -halfL - 0.01]} rotation={[0, Math.PI, 0]}>
            <planeGeometry args={[2.12, 0.88]} />
            <meshPhysicalMaterial color="#0f172a" metalness={0.3} roughness={0.08} clearcoat={1} />
          </mesh>
          {isDouble && (
            <mesh position={[0, 3.42, -halfL - 0.01]} rotation={[0, Math.PI, 0]}>
              <planeGeometry args={[2.14, 0.92]} />
              <meshPhysicalMaterial color="#0f172a" metalness={0.35} roughness={0.08} clearcoat={1} />
            </mesh>
          )}
          {frontLedTex && (
            <>
              <mesh position={[0, isDouble ? 2.54 : 2.18, -halfL - 0.015]} rotation={[0, Math.PI, 0]}>
                <planeGeometry args={[1.98, 0.44]} />
                <meshStandardMaterial
                  map={frontLedTex}
                  emissiveMap={frontLedTex}
                  emissive="#ffffff"
                  emissiveIntensity={1.0}
                />
              </mesh>
              <mesh position={[0, isDouble ? 2.54 : 2.12, halfL + 0.015]}>
                <planeGeometry args={[1.88, 0.42]} />
                <meshStandardMaterial
                  map={frontLedTex}
                  emissiveMap={frontLedTex}
                  emissive="#ffffff"
                  emissiveIntensity={1.0}
                />
              </mesh>
            </>
          )}
        </>
      )}

      {/* Side Mirrors */}
      {[-1.32, 1.32].map((mx, i) => (
        <mesh key={`bm-${i}`} position={[mx, 1.62, -halfL + 0.25]}>
          <boxGeometry args={[0.14, 0.28, 0.12]} />
          <meshStandardMaterial color="#18181b" />
        </mesh>
      ))}

      {/* Headlights & Dynamic Rear Brake Lights */}
      {[-0.84, 0.84].map((lx, i) => (
        <React.Fragment key={`hlbl-${i}`}>
          <mesh position={[lx, 0.86, -halfL - 0.02]}>
            <boxGeometry args={[0.34, 0.18, 0.06]} />
            <meshStandardMaterial color="#ffffff" emissive="#fef08a" emissiveIntensity={1.6} />
          </mesh>
          <mesh position={[lx, 0.92, halfL + 0.02]}>
            <boxGeometry args={[0.34, 0.22, 0.06]} />
            <meshStandardMaterial
              color="#dc2626"
              emissive="#ef4444"
              emissiveIntensity={braking ? 3.4 : 0.7}
            />
          </mesh>
        </React.Fragment>
      ))}

      {/* 4 Steering & Rolling Heavy Transit Wheels */}
      {wheelPositions.map(([wx, wy, wz, isFront], i) => (
        <group
          key={`hw-${i}`}
          position={[wx, wy, wz]}
          ref={(el) => {
            if (isFront) frontSteerRefs.current[i] = el;
          }}
        >
          <group
            ref={(el) => {
              wheelSpinRefs.current[i] = el;
            }}
          >
            <mesh rotation={[0, 0, Math.PI / 2]} castShadow>
              <cylinderGeometry args={[0.46, 0.46, 0.34, 18]} />
              <meshStandardMaterial color="#18181b" roughness={0.88} />
            </mesh>
            <mesh position={[wx < 0 ? -0.175 : 0.175, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[0.28, 0.28, 0.03, 14]} />
              <meshStandardMaterial color="#cbd5e1" metalness={0.85} roughness={0.2} />
            </mesh>
          </group>
        </group>
      ))}
    </group>
  );
}

/**
 * 单个独立时间驱动 AI 机动车辆（支持任意多点路径/环岛循环、10m 雷达避让玩家/前车/斑马线行人、
 * 十字路口红绿灯智能排队停靠、120m 视距 LOD 裁剪、实体刚体零穿模）
 */
function EcosystemMotorVehicle({ spec }: { spec: EcosystemVehicleSpec }) {
  const rbRef = useRef<RapierRigidBody>(null);
  const visualGroupRef = useRef<THREE.Group>(null);
  const speedRef = useRef(spec.speed);
  const steerRef = useRef(0);
  const lastHonkRef = useRef(0);
  const brakingRef = useRef(false);
  const [braking, setBraking] = useState(false);

  const isHeavy =
    spec.kind === 'city_bus' ||
    spec.kind === 'double_decker' ||
    spec.kind === 'school_bus' ||
    spec.kind === 'cargo_van';
  const vehicleLen =
    spec.kind === 'double_decker'
      ? 8.4
      : spec.kind === 'city_bus'
        ? 7.8
        : spec.kind === 'school_bus'
          ? 6.8
          : spec.kind === 'cargo_van'
            ? 6.6
            : spec.kind === 'suv'
              ? 4.75
              : 4.5;
  const halfL = vehicleLen * 0.5;
  const halfW = isHeavy ? 1.2 : 1.0;
  const halfH = spec.kind === 'double_decker' ? 2.1 : isHeavy ? 1.25 : 0.82;

  // Precompute segment lengths & initial position from initialProgress
  const { startPos, startWpIdx, startYaw } = useMemo(() => {
    const wps = spec.waypoints;
    if (wps.length === 2) {
      const t = Math.max(0.01, Math.min(0.99, spec.initialProgress));
      const p = new THREE.Vector3(
        THREE.MathUtils.lerp(wps[0][0], wps[1][0], t),
        THREE.MathUtils.lerp(wps[0][1], wps[1][1], t),
        THREE.MathUtils.lerp(wps[0][2], wps[1][2], t)
      );
      const dx = wps[1][0] - wps[0][0];
      const dz = wps[1][2] - wps[0][2];
      return { startPos: p, startWpIdx: 0, startYaw: Math.atan2(-dx, -dz) };
    }
    const idx = Math.floor(spec.initialProgress * wps.length) % wps.length;
    const nextIdx = (idx + 1) % wps.length;
    const p = new THREE.Vector3(...wps[idx]);
    const dx = wps[nextIdx][0] - wps[idx][0];
    const dz = wps[nextIdx][2] - wps[idx][2];
    return { startPos: p, startWpIdx: idx, startYaw: Math.atan2(-dx, -dz) };
  }, [spec.waypoints, spec.initialProgress]);

  const posRef = useRef(startPos.clone());
  const wpIndexRef = useRef(startWpIdx);
  const yawRef = useRef(startYaw);
  const dormantRef = useRef(false);
  const initializedSpawnRef = useRef(false);
  const pendingSpawnPosRef = useRef<THREE.Vector3>(startPos.clone());
  const ghostRef = useRef(false);

  useEffect(() => {
    return () => {
      vehicleRuntime.aiVehiclePositions.delete(spec.id);
      vehicleRuntime.aiBusPositions.delete(spec.id);
    };
  }, [spec.id]);

  useFrame((_, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    const rb = rbRef.current;
    const state = useGameStore.getState();
    if (!rb || state.screen !== 'playing') return;

    const pPos = vehicleRuntime.position;

    // ---- 1. Mandatory 22m Safe Initial Spawn Check ----
    if (!initializedSpawnRef.current) {
      initializedSpawnRef.current = true;
      if (!isSafeSpawnPoint(startPos.x, startPos.y, startPos.z, spec.id, 22, 15)) {
        dormantRef.current = true;
        pendingSpawnPosRef.current.copy(startPos);
        setRigidBodySensor(rb, true);
        rb.setNextKinematicTranslation({ x: startPos.x, y: -120, z: startPos.z });
        if (visualGroupRef.current) visualGroupRef.current.visible = false;
        vehicleRuntime.aiVehiclePositions.delete(spec.id);
        vehicleRuntime.aiBusPositions.delete(spec.id);
        return;
      }
    }

    // ---- 2. Dormant Safe-Respawn Wait Queue (NEVER spawn/respawn within 22m of player or 15m of other AI!) ----
    if (dormantRef.current) {
      const sp = pendingSpawnPosRef.current;
      if (isSafeSpawnPoint(sp.x, sp.y, sp.z, spec.id, 22, 15)) {
        dormantRef.current = false;
        ghostRef.current = false;
        posRef.current.copy(sp);
        speedRef.current = Math.min(spec.speed, 3.0);
        setRigidBodySensor(rb, false);
        rb.setNextKinematicTranslation({ x: sp.x, y: sp.y, z: sp.z });
        if (visualGroupRef.current) {
          const distSq = (sp.x - pPos.x) ** 2 + (sp.z - pPos.z) ** 2;
          visualGroupRef.current.visible = distSq <= 125 * 125;
        }
      } else {
        setRigidBodySensor(rb, true);
        rb.setNextKinematicTranslation({ x: sp.x, y: -120, z: sp.z });
        if (visualGroupRef.current) visualGroupRef.current.visible = false;
        vehicleRuntime.aiVehiclePositions.delete(spec.id);
        vehicleRuntime.aiBusPositions.delete(spec.id);
        return;
      }
    }

    const wps = spec.waypoints;
    const nextIdx = (wpIndexRef.current + 1) % wps.length;
    const targetWp = wps[nextIdx];
    const dx = targetWp[0] - posRef.current.x;
    const dz = targetWp[2] - posRef.current.z;
    const distToWp = Math.hypot(dx, dz);

    if (distToWp < 1.35) {
      if (wps.length === 2) {
        // Reaching avenue end: enforce mandatory 22m safe respawn check before re-entering at wps[0]!
        wpIndexRef.current = 0;
        const [rx, ry, rz] = wps[0];
        if (!isSafeSpawnPoint(rx, ry, rz, spec.id, 22, 15)) {
          dormantRef.current = true;
          pendingSpawnPosRef.current.set(rx, ry, rz);
          setRigidBodySensor(rb, true);
          rb.setNextKinematicTranslation({ x: rx, y: -120, z: rz });
          if (visualGroupRef.current) visualGroupRef.current.visible = false;
          vehicleRuntime.aiVehiclePositions.delete(spec.id);
          vehicleRuntime.aiBusPositions.delete(spec.id);
          return;
        }
        posRef.current.set(rx, ry, rz);
      } else {
        wpIndexRef.current = nextIdx;
      }
      return;
    }

    const dirX = dx / distToWp;
    const dirZ = dz / distToWp;
    const targetYaw = Math.atan2(-dirX, -dirZ);
    let yawDiff = targetYaw - yawRef.current;
    while (yawDiff > Math.PI) yawDiff -= Math.PI * 2;
    while (yawDiff < -Math.PI) yawDiff += Math.PI * 2;
    yawRef.current += yawDiff * Math.min(1, dt * 7.5);
    steerRef.current = THREE.MathUtils.clamp(yawDiff * 2.2, -0.52, 0.52);

    // ---- 3. Anti-Overlap Physical Separation & Ghost Protection (dist < 3.6m -> sensor=true & slide clear until > 5.0m!) ----
    const dist3DToPlayer = Math.hypot(
      posRef.current.x - pPos.x,
      posRef.current.y - pPos.y,
      posRef.current.z - pPos.z
    );
    if (!ghostRef.current && dist3DToPlayer < 3.6) {
      ghostRef.current = true;
      setRigidBodySensor(rb, true);
    } else if (ghostRef.current && dist3DToPlayer > 5.0) {
      ghostRef.current = false;
      setRigidBodySensor(rb, false);
    }

    if (ghostRef.current) {
      // Smoothly glide laterally/backward away from the player so the player is 100% NEVER locked or crushed!
      const awayX = posRef.current.x - pPos.x;
      const awayZ = posRef.current.z - pPos.z;
      const awayLen = Math.hypot(awayX, awayZ) || 1;
      posRef.current.x += (awayX / awayLen) * 3.4 * dt;
      posRef.current.z += (awayZ / awayLen) * 3.4 * dt;
      speedRef.current = 0;
      if (!brakingRef.current) {
        brakingRef.current = true;
        setBraking(true);
      }
      rb.setNextKinematicTranslation({
        x: posRef.current.x,
        y: posRef.current.y,
        z: posRef.current.z
      });
      tmpEuler.set(0, yawRef.current, 0);
      tmpQuat.setFromEuler(tmpEuler);
      rb.setNextKinematicRotation({
        x: tmpQuat.x,
        y: tmpQuat.y,
        z: tmpQuat.z,
        w: tmpQuat.w
      });
      return;
    }

    // ---- 4. 14m Wide Fan-Shaped Forward Radar (Player + Other AI Vehicles + Crosswalk Pedestrians + Red Light) ----
    let shouldStop = false;

    // 1. Wide 14m Fan Radar for Player (covers vehicle width + 0.8m side safety margin on both sides!)
    if (
      isPlayerInWideFrontRadar(
        posRef.current.x,
        posRef.current.y,
        posRef.current.z,
        dirX,
        dirZ,
        halfW,
        halfL,
        14.0
      )
    ) {
      shouldStop = true;
      const now = performance.now();
      if (now - lastHonkRef.current > 4800) {
        lastHonkRef.current = now;
        soundFX.playHorn(true);
      }
    }

    // 2. Other AI motor vehicles safe bumper-to-bumper following distance
    if (!shouldStop) {
      vehicleRuntime.aiVehiclePositions.forEach((other, otherId) => {
        if (otherId === spec.id || shouldStop) return;
        if (Math.abs(other.y - posRef.current.y) > 2.2) return;
        const ox = other.x - posRef.current.x;
        const oz = other.z - posRef.current.z;
        const fwdO = ox * dirX + oz * dirZ;
        const latO = Math.abs(ox * -dirZ + oz * dirX);
        const safeDist = halfL + other.len * 0.5 + 4.4;
        if (latO < 2.25 && fwdO > 0.5 && fwdO < safeDist) {
          shouldStop = true;
        }
      });
    }

    // 3. Crosswalk pedestrians yield
    if (!shouldStop) {
      vehicleRuntime.crosswalkPedestrians.forEach((cw) => {
        if (shouldStop || Math.abs(cw.y - posRef.current.y) > 2.0) return;
        const cx = cw.x - posRef.current.x;
        const cz = cw.z - posRef.current.z;
        const fwdC = cx * dirX + cz * dirZ;
        const latC = Math.abs(cx * -dirZ + cz * dirX);
        if (latC < halfW + 1.8 && fwdC > 0.5 && fwdC < halfL + 6.5) {
          shouldStop = true;
        }
      });
    }

    // 4. Intersection Traffic Light Rule (NS obeys state.trafficLightState; EW obeys opposite phase!)
    if (!shouldStop && spec.respectsTrafficLight) {
      const movingNS = Math.abs(dirZ) > Math.abs(dirX);
      if (movingNS) {
        const stopZ = spec.stopLineZ ?? 10.4;
        const approachingLine =
          (dirZ < 0 && posRef.current.z > stopZ && posRef.current.z < stopZ + 6.2) ||
          (dirZ > 0 && posRef.current.z < -stopZ && posRef.current.z > -(stopZ + 6.2));
        if (approachingLine && state.trafficLightState !== 'green') {
          shouldStop = true;
        }
      } else {
        // Cross street (EW) stops while NS is green or yellow; proceeds cleanly when NS is red!
        const stopX = spec.stopLineX ?? 10.4;
        const approachingLine =
          (dirX < 0 && posRef.current.x > stopX && posRef.current.x < stopX + 6.2) ||
          (dirX > 0 && posRef.current.x < -stopX && posRef.current.x > -(stopX + 6.2));
        if (approachingLine && state.trafficLightState !== 'red') {
          shouldStop = true;
        }
      }
    }

    if (shouldStop !== brakingRef.current) {
      brakingRef.current = shouldStop;
      setBraking(shouldStop);
    }

    const targetSpeed = shouldStop ? 0 : spec.speed;
    speedRef.current = THREE.MathUtils.damp(speedRef.current, targetSpeed, shouldStop ? 8 : 4.5, dt);

    posRef.current.x += dirX * speedRef.current * dt;
    posRef.current.z += dirZ * speedRef.current * dt;
    posRef.current.y = THREE.MathUtils.lerp(posRef.current.y, targetWp[1], 0.25);

    rb.setNextKinematicTranslation({
      x: posRef.current.x,
      y: posRef.current.y,
      z: posRef.current.z
    });
    tmpEuler.set(0, yawRef.current, 0);
    tmpQuat.setFromEuler(tmpEuler);
    rb.setNextKinematicRotation({
      x: tmpQuat.x,
      y: tmpQuat.y,
      z: tmpQuat.z,
      w: tmpQuat.w
    });

    vehicleRuntime.aiVehiclePositions.set(spec.id, {
      x: posRef.current.x,
      y: posRef.current.y,
      z: posRef.current.z,
      yaw: yawRef.current,
      len: vehicleLen
    });
    if (isHeavy) {
      vehicleRuntime.aiBusPositions.set(spec.id, { x: posRef.current.x, z: posRef.current.z });
    }

    // 120m Distance LOD Visibility Culling for 60 FPS on iPad & Mobile
    if (visualGroupRef.current) {
      const distSq = (posRef.current.x - pPos.x) ** 2 + (posRef.current.z - pPos.z) ** 2;
      visualGroupRef.current.visible = distSq <= 125 * 125;
    }
  });

  return (
    <RigidBody
      ref={rbRef}
      type="kinematicPosition"
      position={[startPos.x, startPos.y, startPos.z]}
      colliders={false}
    >
      <CuboidCollider args={[halfW, halfH, halfL]} position={[0, halfH, 0]} />
      <group ref={visualGroupRef}>
        {isHeavy ? (
          <RealisticHeavyVehicleMesh
            spec={spec}
            speedRef={speedRef}
            steerRef={steerRef}
            braking={braking}
          />
        ) : (
          <Suspense fallback={null}>
            <RealisticAICarGLB
              kind={spec.kind as 'sedan' | 'taxi' | 'suv'}
              color={spec.color}
              speedRef={speedRef}
              steerRef={steerRef}
              braking={braking}
            />
          </Suspense>
        )}
      </group>
    </RigidBody>
  );
}

/**
 * 高精度写实都市行人（支持人行道双向漫步互相微避让 + 斑马线红绿灯驻足等待 Idle / 绿灯过街 + 120m LOD 裁剪）
 */
function EcosystemPedestrian({ spec }: { spec: EcosystemPedestrianSpec }) {
  const rbRef = useRef<RapierRigidBody>(null);
  const visualGroupRef = useRef<THREE.Group>(null);
  const progressRef = useRef(spec.phase);
  const dirRef = useRef(1);
  const dodgeOffsetRef = useRef(0);
  const currentQuatRef = useRef(new THREE.Quaternion());
  const initRotRef = useRef(false);
  const stoppedRef = useRef(false);
  const [isStopped, setIsStopped] = useState(false);

  const initPos = useMemo(
    () =>
      new THREE.Vector3(
        THREE.MathUtils.lerp(spec.start[0], spec.end[0], spec.phase),
        THREE.MathUtils.lerp(spec.start[1], spec.end[1], spec.phase),
        THREE.MathUtils.lerp(spec.start[2], spec.end[2], spec.phase)
      ),
    [spec.start, spec.end, spec.phase]
  );

  useEffect(() => {
    vehicleRuntime.pedestrianPositions.set(spec.id, {
      x: initPos.x,
      y: initPos.y,
      z: initPos.z
    });
    return () => {
      vehicleRuntime.pedestrianPositions.delete(spec.id);
      vehicleRuntime.crosswalkPedestrians.delete(spec.id);
    };
  }, [spec.id, initPos]);

  useFrame((clockState, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    const rb = rbRef.current;
    const state = useGameStore.getState();
    if (!rb || state.screen !== 'playing') return;

    const sx = spec.start[0];
    const sy = spec.start[1];
    const sz = spec.start[2];
    const ex = spec.end[0];
    const ey = spec.end[1];
    const ez = spec.end[2];

    const segDx = ex - sx;
    const segDz = ez - sz;
    const span = Math.max(0.5, Math.hypot(segDx, segDz));
    const dirX = (segDx / span) * dirRef.current;
    const dirZ = (segDz / span) * dirRef.current;

    const baseX = THREE.MathUtils.lerp(sx, ex, progressRef.current);
    const baseY = THREE.MathUtils.lerp(sy, ey, progressRef.current);
    const baseZ = THREE.MathUtils.lerp(sz, ez, progressRef.current);

    const pPos = vehicleRuntime.position;
    let shouldStop = false;

    // 1. Crosswalk Traffic-Light & Safety Logic
    if (spec.role === 'crosswalk') {
      const nearCurb = progressRef.current < 0.14 || progressRef.current > 0.86;
      const onRoadway = progressRef.current >= 0.16 && progressRef.current <= 0.84;

      if (nearCurb) {
        if (spec.respectsRedLight) {
          // At intersection: pedestrians cross when NS vehicles have RED light!
          if (state.trafficLightState !== 'red') {
            shouldStop = true;
          }
        } else {
          // School-zone crosswalk: periodic friendly walk/wait cycle (9s wait, 11s cross)
          const cycle = (clockState.clock.elapsedTime + spec.phase * 15) % 20;
          if (cycle < 9) {
            shouldStop = true;
          }
        }
      }

      if (onRoadway) {
        vehicleRuntime.crosswalkPedestrians.set(spec.id, { x: baseX, y: baseY, z: baseZ });
      } else {
        vehicleRuntime.crosswalkPedestrians.delete(spec.id);
      }
    }

    // 2. Yield immediately if player car is right in front of pedestrian
    if (Math.abs(pPos.y - baseY) < 2.2) {
      const toPX = pPos.x - baseX;
      const toPZ = pPos.z - baseZ;
      const fwdP = toPX * dirX + toPZ * dirZ;
      const latP = Math.abs(toPX * -dirZ + toPZ * dirX);
      if (latP < 1.85 && fwdP > -0.4 && fwdP < 4.2) {
        shouldStop = true;
      }
    }

    // 3. Gentle Sidewalk Mutual Avoidance (Micro lateral sidestep so pedestrians never merge!)
    let targetDodge = 0;
    if (spec.role === 'sidewalk' && !shouldStop) {
      vehicleRuntime.pedestrianPositions.forEach((other, otherId) => {
        if (otherId === spec.id || Math.abs(other.y - baseY) > 1.5) return;
        const ox = other.x - baseX;
        const oz = other.z - baseZ;
        const fwd = ox * dirX + oz * dirZ;
        const lat = ox * -dirZ + oz * dirX;
        if (fwd > -0.4 && fwd < 2.4 && Math.abs(lat) < 0.72) {
          targetDodge = lat >= 0 ? -0.36 : 0.36;
        }
      });
    }
    dodgeOffsetRef.current = THREE.MathUtils.damp(dodgeOffsetRef.current, targetDodge, 5, dt);

    if (shouldStop !== stoppedRef.current) {
      stoppedRef.current = shouldStop;
      setIsStopped(shouldStop);
    }

    if (!shouldStop) {
      progressRef.current += (dirRef.current * spec.speed * dt) / span;
      if (progressRef.current >= 1) {
        progressRef.current = 1;
        dirRef.current = -1;
      } else if (progressRef.current <= 0) {
        progressRef.current = 0;
        dirRef.current = 1;
      }
    }

    const nextBaseX = THREE.MathUtils.lerp(sx, ex, progressRef.current);
    const nextBaseZ = THREE.MathUtils.lerp(sz, ez, progressRef.current);
    const nextX = nextBaseX + -dirZ * dodgeOffsetRef.current;
    const nextZ = nextBaseZ + dirX * dodgeOffsetRef.current;

    rb.setNextKinematicTranslation({ x: nextX, y: baseY, z: nextZ });

    const targetYaw = Math.atan2(-dirX, -dirZ);
    tmpEuler.set(0, targetYaw, 0);
    tmpTargetQuat.setFromEuler(tmpEuler);
    if (!initRotRef.current) {
      currentQuatRef.current.copy(tmpTargetQuat);
      initRotRef.current = true;
    } else {
      currentQuatRef.current.slerp(tmpTargetQuat, Math.min(1, dt * 6.5));
    }
    rb.setNextKinematicRotation({
      x: currentQuatRef.current.x,
      y: currentQuatRef.current.y,
      z: currentQuatRef.current.z,
      w: currentQuatRef.current.w
    });

    vehicleRuntime.pedestrianPositions.set(spec.id, { x: nextX, y: baseY, z: nextZ });

    // 120m Distance LOD Culling for 60 FPS performance across all 100 levels
    if (visualGroupRef.current) {
      const distSq = (nextX - pPos.x) ** 2 + (nextZ - pPos.z) ** 2;
      visualGroupRef.current.visible = distSq <= 122 * 122;
    }
  });

  return (
    <RigidBody
      ref={rbRef}
      type="kinematicPosition"
      position={[initPos.x, initPos.y, initPos.z]}
      colliders={false}
    >
      <CylinderCollider args={[0.92, 0.44]} position={[0, 0.92, 0]} />
      <group ref={visualGroupRef}>
        <CartoonCharacterMesh
          mode={isStopped ? 'idle' : 'walk'}
          variant={spec.variant}
          outfitTint={spec.outfitTint}
          moveSpeed={spec.speed}
          scale={0.98}
        />
      </group>
    </RigidBody>
  );
}

/**
 * 全 100 关统一 3D 城市动态交通与人群生态系统：
 * 1. MotorVehicleTraffic（双层/单层公交、校车、出租车、轿车、SUV、货车，四轮滚动+前轮转向+红绿灯/10m雷达礼让）
 * 2. MotorbikeTraffic（完整双轮+全盔写实骑手+尾灯+压弯倾角）
 * 3. BicycleTraffic（绿色非机动车道+精准坐姿+圆周踩踏）
 * 4. PedestrianCrowd（高精度现代都市行人+人行道微避让+红绿灯斑马线等待/过街）
 * 全部由独立 useFrame(delta) 驱动，支持 120m 视距 LOD 裁剪，稳跑 60 FPS！
 */
export function CityTrafficEcosystem({ level }: { level: LevelConfig }) {
  const ecosystem = useMemo(() => buildTrafficEcosystemForLevel(level), [level]);

  return (
    <group>
      {/* Layer 1: MotorVehicleTraffic */}
      {ecosystem.vehicles.map((v) => (
        <EcosystemMotorVehicle key={v.id} spec={v} />
      ))}

      {/* Layer 2: MotorbikeTraffic */}
      {ecosystem.motorbikes.map((m) => (
        <MotorbikeNPC key={m.id} path={m} />
      ))}

      {/* Layer 3: BicycleTraffic */}
      {ecosystem.bicycles.map((b) => (
        <BicycleNPC key={b.id} path={b} />
      ))}

      {/* Layer 4: PedestrianCrowd */}
      {ecosystem.pedestrians.map((p) => (
        <EcosystemPedestrian key={p.id} spec={p} />
      ))}
    </group>
  );
}
