import React, { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { CuboidCollider, RigidBody, type RapierRigidBody } from '@react-three/rapier';
import * as THREE from 'three';
import { useGameStore } from '../../store/useGameStore';
import {
  isPlayerInWideFrontRadar,
  isSafeSpawnPoint,
  setRigidBodySensor
} from '../../utils/trafficSafety';
import { createManualWheelRig } from '../../utils/UniversalWheelRig';
import { vehicleRuntime } from '../../utils/vehicleRuntime';
import { CartoonCharacterMesh, type CartoonCharacterVariant } from './ProceduralModels';

export interface BicyclePath {
  id: string;
  x: number;
  y: number;
  zStart: number;
  zEnd: number;
  speed: number;
  frameColor: string;
  variant: CartoonCharacterVariant;
  phase: number;
  outfitTint?: string;
}

const UP_AXIS = new THREE.Vector3(0, 1, 0);

/**
 * 数学精确两点连管组件（保证前叉精准落于前轮中心轴、后下叉/后上叉精准落于后轮中心轴、座管直连车座底部，彻底杜绝穿模！）
 */
function FrameTube({
  from,
  to,
  radius = 0.018,
  color,
  metalness = 0.68,
  roughness = 0.24
}: {
  from: [number, number, number];
  to: [number, number, number];
  radius?: number;
  color: string;
  metalness?: number;
  roughness?: number;
}) {
  const { mid, len, quat } = useMemo(() => {
    const a = new THREE.Vector3(...from);
    const b = new THREE.Vector3(...to);
    const dir = b.clone().sub(a);
    const l = Math.max(0.001, dir.length());
    const m = a.clone().add(b).multiplyScalar(0.5);
    const q = new THREE.Quaternion().setFromUnitVectors(UP_AXIS, dir.normalize());
    return { mid: m, len: l, quat: q };
  }, [from, to]);

  return (
    <mesh position={mid} quaternion={quat} castShadow>
      <cylinderGeometry args={[radius, radius, len, 10]} />
      <meshStandardMaterial color={color} metalness={metalness} roughness={roughness} />
    </mesh>
  );
}

/**
 * 精细辐条自行车轮组件（严格围绕自身圆心旋转）
 */
function BicycleWheel({
  position,
  radius = 0.34,
  wheelRef
}: {
  position: [number, number, number];
  radius?: number;
  wheelRef: React.RefObject<THREE.Group>;
}) {
  return (
    <group ref={wheelRef} position={position}>
      <mesh rotation={[0, Math.PI / 2, 0]} castShadow>
        <torusGeometry args={[radius, 0.032, 10, 24]} />
        <meshStandardMaterial color="#18181b" roughness={0.85} />
      </mesh>
      <mesh rotation={[0, Math.PI / 2, 0]}>
        <torusGeometry args={[radius - 0.028, 0.014, 8, 24]} />
        <meshStandardMaterial color="#d4d4d8" metalness={0.88} roughness={0.2} />
      </mesh>
      <mesh rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.032, 0.032, 0.12, 12]} />
        <meshStandardMaterial color="#52525b" metalness={0.85} />
      </mesh>
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <mesh key={i} rotation={[(i * Math.PI) / 6, 0, 0]}>
          <cylinderGeometry args={[0.006, 0.006, radius * 1.9, 6]} />
          <meshStandardMaterial color="#e4e4e7" metalness={0.9} roughness={0.2} />
        </mesh>
      ))}
    </group>
  );
}

/**
 * 精细校准公路自行车 NPC：
 * - 强制统一 +Z 前进局部坐标系（bicycleRoot），每个实例独立四元数绝不互相串扰，彻底消除斜着螃蟹漂移！
 * - 臀部居中落于车座正上方、双手精准下压握住黑色车把两端（绝不悬空）、双脚同步曲柄做圆周踩踏
 * - 独立 useFrame(delta) 驱动 + 120m 视距 LOD 裁剪
 */
export function BicycleNPC({ path }: { path: BicyclePath }) {
  const rbRef = useRef<RapierRigidBody>(null);
  const visualGroupRef = useRef<THREE.Group>(null);
  const frontWheelRef = useRef<THREE.Group>(null);
  const rearWheelRef = useRef<THREE.Group>(null);
  const bikeWheelRigRef = useRef<ReturnType<typeof createManualWheelRig> | null>(null);
  const crankRef = useRef<THREE.Group>(null);
  const leftPedalRef = useRef<THREE.Mesh>(null);
  const rightPedalRef = useRef<THREE.Mesh>(null);

  const progressRef = useRef(path.phase);
  const speedRef = useRef(path.speed);
  const pedalPhaseRef = useRef(path.phase * Math.PI * 2);
  const dormantRef = useRef(false);
  const initializedSpawnRef = useRef(false);
  const ghostRef = useRef(false);
  // Instance-private quaternion & euler (fixes the shared-quaternion sideways crab drift bug!)
  const localQuatRef = useRef(new THREE.Quaternion());
  const localEulerRef = useRef(new THREE.Euler());

  const moveDirZ = path.zEnd < path.zStart ? -1 : 1;
  const initZ = THREE.MathUtils.lerp(path.zStart, path.zEnd, path.phase);
  // bicycleRoot faces strictly +Z: yaw = Math.atan2(dirX, dirZ) aligns +Z directly onto travel tangent!
  const travelYaw = Math.atan2(0, moveDirZ);

  useFrame((_, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    const rb = rbRef.current;
    if (!rb) return;
    const state = useGameStore.getState();
    if (state.screen !== 'playing') return;

    const pPos = vehicleRuntime.position;

    // 1. Mandatory 22m Safe Initial Spawn Check
    if (!initializedSpawnRef.current) {
      initializedSpawnRef.current = true;
      if (!isSafeSpawnPoint(path.x, path.y, initZ, path.id, 22, 8)) {
        dormantRef.current = true;
        setRigidBodySensor(rb, true);
        rb.setNextKinematicTranslation({ x: path.x, y: -120, z: path.zStart });
        if (visualGroupRef.current) visualGroupRef.current.visible = false;
        return;
      }
    }

    // 2. Dormant Safe-Respawn Wait Queue
    if (dormantRef.current) {
      if (isSafeSpawnPoint(path.x, path.y, path.zStart, path.id, 22, 8)) {
        dormantRef.current = false;
        ghostRef.current = false;
        progressRef.current = 0;
        speedRef.current = 1.5;
        setRigidBodySensor(rb, false);
        rb.setNextKinematicTranslation({ x: path.x, y: path.y, z: path.zStart });
      } else {
        setRigidBodySensor(rb, true);
        rb.setNextKinematicTranslation({ x: path.x, y: -120, z: path.zStart });
        if (visualGroupRef.current) visualGroupRef.current.visible = false;
        return;
      }
    }

    const currentZ = THREE.MathUtils.lerp(path.zStart, path.zEnd, progressRef.current);

    // 3. Anti-Overlap Ghost Separation (dist < 3.0m -> sensor = true until > 4.8m!)
    const dist3D = Math.hypot(path.x - pPos.x, path.y - pPos.y, currentZ - pPos.z);
    if (!ghostRef.current && dist3D < 3.0) {
      ghostRef.current = true;
      setRigidBodySensor(rb, true);
    } else if (ghostRef.current && dist3D > 4.8) {
      ghostRef.current = false;
      setRigidBodySensor(rb, false);
    }

    // 4. Wide Forward Radar Yield + Crosswalk + Red Light
    let shouldYield =
      ghostRef.current ||
      isPlayerInWideFrontRadar(path.x, path.y, currentZ, 0, moveDirZ, 0.45, 0.95, 11.0);

    vehicleRuntime.crosswalkPedestrians.forEach((cwPos) => {
      if (Math.abs(cwPos.y - path.y) > 2.0) return;
      const dzAhead = (cwPos.z - currentZ) * moveDirZ;
      if (Math.abs(cwPos.x - path.x) < 2.1 && dzAhead > 0.3 && dzAhead < 5.5) {
        shouldYield = true;
      }
    });

    if (
      state.trafficLightState === 'red' &&
      Math.abs(currentZ) > 6.5 &&
      Math.abs(currentZ) < 12.5 &&
      currentZ * moveDirZ < 0
    ) {
      shouldYield = true;
    }

    const targetSpeed = shouldYield ? 0 : path.speed;
    speedRef.current = THREE.MathUtils.damp(speedRef.current, targetSpeed, 7, dt);

    const span = Math.max(1, Math.abs(path.zEnd - path.zStart));
    const nextProgress = progressRef.current + (speedRef.current * dt) / span;
    if (nextProgress >= 1) {
      if (!isSafeSpawnPoint(path.x, path.y, path.zStart, path.id, 22, 8)) {
        dormantRef.current = true;
        progressRef.current = 0;
        setRigidBodySensor(rb, true);
        rb.setNextKinematicTranslation({ x: path.x, y: -120, z: path.zStart });
        if (visualGroupRef.current) visualGroupRef.current.visible = false;
        return;
      }
      progressRef.current = 0;
    } else {
      progressRef.current = nextProgress;
    }
    const nextZ = THREE.MathUtils.lerp(path.zStart, path.zEnd, progressRef.current);

    rb.setNextKinematicTranslation({ x: path.x, y: path.y, z: nextZ });

    // Lock bicycleRoot strictly onto travel tangent (+Z forward aligned with nextWaypoint!)
    localEulerRef.current.set(0, travelYaw, 0);
    localQuatRef.current.setFromEuler(localEulerRef.current);
    rb.setNextKinematicRotation({
      x: localQuatRef.current.x,
      y: localQuatRef.current.y,
      z: localQuatRef.current.z,
      w: localQuatRef.current.w
    });

    // 120m Distance LOD Culling
    const distSq = (path.x - pPos.x) ** 2 + (nextZ - pPos.z) ** 2;
    if (visualGroupRef.current) {
      visualGroupRef.current.visible = distSq <= 125 * 125;
    }
    if (distSq > 125 * 125) return;

    if (!bikeWheelRigRef.current && frontWheelRef.current && rearWheelRef.current) {
      bikeWheelRigRef.current = createManualWheelRig([
        {
          id: 'bike-front',
          isFront: true,
          spinPivot: frontWheelRef.current,
          radius: 0.34,
          spinAxis: 'x',
          spinSign: -1
        },
        {
          id: 'bike-rear',
          isFront: false,
          spinPivot: rearWheelRef.current,
          radius: 0.34,
          spinAxis: 'x',
          spinSign: -1
        }
      ]);
    }
    bikeWheelRigRef.current?.update(speedRef.current, 0, dt);

    // Synchronized circular crank pedaling phase
    pedalPhaseRef.current += speedRef.current * 1.95 * dt;
    const crankAngle = pedalPhaseRef.current;
    if (crankRef.current) {
      crankRef.current.rotation.x = -crankAngle;
    }
    if (leftPedalRef.current) leftPedalRef.current.rotation.x = crankAngle;
    if (rightPedalRef.current) rightPedalRef.current.rotation.x = crankAngle;
  });

  const fc = path.frameColor;

  return (
    <RigidBody
      ref={rbRef}
      type="kinematicPosition"
      position={[path.x, path.y, initZ]}
      colliders={false}
    >
      <CuboidCollider args={[0.4, 0.8, 0.94]} position={[0, 0.8, 0]} />
      {/* bicycleRoot strictly unified to +Z forward (inner calibrated -Z bike + rider rotated 180° to face +Z!) */}
      <group ref={visualGroupRef} name="bicycleRoot">
        <group rotation={[0, Math.PI, 0]}>
          {/* Front & Rear Spoked Wheels Centered Exactly at [0, 0.35, ±0.56] */}
          <BicycleWheel position={[0, 0.35, -0.56]} radius={0.34} wheelRef={frontWheelRef} />
          <BicycleWheel position={[0, 0.35, 0.56]} radius={0.34} wheelRef={rearWheelRef} />

          {/* Exact Joint-to-Joint Diamond Frame */}
          <FrameTube from={[0, 0.69, -0.45]} to={[0, 0.85, -0.41]} radius={0.023} color={fc} />
          <FrameTube from={[-0.036, 0.69, -0.45]} to={[-0.058, 0.35, -0.56]} radius={0.015} color={fc} />
          <FrameTube from={[0.036, 0.69, -0.45]} to={[0.058, 0.35, -0.56]} radius={0.015} color={fc} />
          <FrameTube from={[-0.04, 0.69, -0.45]} to={[0.04, 0.69, -0.45]} radius={0.017} color={fc} />
          <FrameTube from={[0, 0.82, -0.42]} to={[0, 0.79, 0.2]} radius={0.019} color={fc} />
          <FrameTube from={[0, 0.7, -0.44]} to={[0, 0.36, 0.08]} radius={0.022} color={fc} />
          <FrameTube from={[0, 0.36, 0.08]} to={[0, 0.81, 0.21]} radius={0.021} color={fc} />
          <FrameTube from={[0, 0.81, 0.21]} to={[0, 0.93, 0.24]} radius={0.015} color="#cbd5e1" metalness={0.85} />
          <FrameTube from={[-0.03, 0.36, 0.08]} to={[-0.058, 0.35, 0.56]} radius={0.013} color={fc} />
          <FrameTube from={[0.03, 0.36, 0.08]} to={[0.058, 0.35, 0.56]} radius={0.013} color={fc} />
          <FrameTube from={[-0.024, 0.79, 0.2]} to={[-0.058, 0.35, 0.56]} radius={0.013} color={fc} />
          <FrameTube from={[0.024, 0.79, 0.2]} to={[0.058, 0.35, 0.56]} radius={0.013} color={fc} />

          {/* Bottom Bracket, Chainring, Crank Arms & Revolving Horizontal Pedals (R = 0.15m) */}
          <group ref={crankRef} position={[0, 0.36, 0.08]}>
            <mesh position={[0.04, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[0.1, 0.1, 0.018, 18]} />
              <meshStandardMaterial color="#3f3f46" metalness={0.85} roughness={0.25} />
            </mesh>
            <mesh position={[-0.07, 0.075, 0]}>
              <boxGeometry args={[0.02, 0.15, 0.026]} />
              <meshStandardMaterial color="#a1a1aa" metalness={0.85} />
            </mesh>
            <mesh ref={leftPedalRef} position={[-0.13, 0.15, 0]}>
              <boxGeometry args={[0.11, 0.024, 0.08]} />
              <meshStandardMaterial color="#18181b" roughness={0.8} />
            </mesh>
            <mesh position={[0.07, -0.075, 0]}>
              <boxGeometry args={[0.02, 0.15, 0.026]} />
              <meshStandardMaterial color="#a1a1aa" metalness={0.85} />
            </mesh>
            <mesh ref={rightPedalRef} position={[0.13, -0.15, 0]}>
              <boxGeometry args={[0.11, 0.024, 0.08]} />
              <meshStandardMaterial color="#18181b" roughness={0.8} />
            </mesh>
          </group>

          {/* Ergonomic Saddle at [0, 0.94, 0.25] */}
          <mesh position={[0, 0.94, 0.25]} castShadow>
            <boxGeometry args={[0.16, 0.055, 0.28]} />
            <meshStandardMaterial color="#18181b" roughness={0.62} />
          </mesh>

          {/* Stem & Swept Handlebars with Black Rubber Grips at [±0.23, 0.98, -0.40] */}
          <FrameTube from={[0, 0.85, -0.41]} to={[0, 0.98, -0.4]} radius={0.016} color="#d4d4d8" metalness={0.85} />
          <mesh position={[0, 0.98, -0.4]} rotation={[0, 0, Math.PI / 2]} castShadow>
            <cylinderGeometry args={[0.017, 0.017, 0.54, 10]} />
            <meshStandardMaterial color="#27272a" metalness={0.75} />
          </mesh>
          {[-0.23, 0.23].map((gx, i) => (
            <mesh key={`bg-${i}`} position={[gx, 0.98, -0.4]} rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[0.024, 0.024, 0.13, 10]} />
              <meshStandardMaterial color="#09090b" roughness={0.85} />
            </mesh>
          ))}

          {/* LED Headlight & Red Rear Reflector */}
          <mesh position={[0, 0.94, -0.47]}>
            <sphereGeometry args={[0.038, 10, 10]} />
            <meshStandardMaterial color="#ffffff" emissive="#fef9c3" emissiveIntensity={2.0} />
          </mesh>
          <mesh position={[0, 0.9, 0.39]}>
            <boxGeometry args={[0.05, 0.055, 0.028]} />
            <meshStandardMaterial color="#ef4444" emissive="#dc2626" emissiveIntensity={2.0} />
          </mesh>

          {/* High-Poly Realistic Mixamo Rider: Centered Directly ON Saddle, Hands Gripping Black Handlebars, Circular Pedaling! */}
          <group position={[0, 0.74, 0.26]}>
            <CartoonCharacterMesh
              mode="ride_bike"
              variant={path.variant}
              outfitTint={path.outfitTint}
              pedalPhaseRef={pedalPhaseRef}
              scale={0.86}
            />
          </group>
        </group>
      </group>
    </RigidBody>
  );
}
