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
import { vehicleRuntime } from '../../utils/vehicleRuntime';
import { soundFX } from '../../utils/voiceGuide';
import { CartoonCharacterMesh, type CartoonCharacterVariant } from './ProceduralModels';

export interface MotorcyclePath {
  id: string;
  x: number;
  y: number;
  zStart: number;
  zEnd: number;
  speed: number;
  bodyColor: string;
  helmetColor: string;
  riderVariant?: CartoonCharacterVariant;
  outfitTint?: string;
  phase: number;
}

const UP_AXIS = new THREE.Vector3(0, 1, 0);

/**
 * 精确两点连管结构（严格连接前叉、车架与后摇臂，零悬空零散落）
 */
function MotoTube({
  from,
  to,
  radius = 0.022,
  color = '#27272a',
  metalness = 0.82,
  roughness = 0.26
}: {
  from: [number, number, number];
  to: [number, number, number];
  radius?: number;
  color?: string;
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
 * 高精写实摩托车宽胎 + 6 辐铝合金轮毂 + 通风刹车盘（严格围绕自身圆心旋转，严禁调用 UniversalWheelRig 拆分）
 */
function StreetMotoWheel({
  position,
  tireTubeRadius = 0.084,
  wheelRef
}: {
  position: [number, number, number];
  tireTubeRadius?: number;
  wheelRef: React.RefObject<THREE.Group>;
}) {
  const rimR = 0.255;
  return (
    <group ref={wheelRef} position={position}>
      {/* Thick Matte Rubber Street Tire */}
      <mesh rotation={[0, Math.PI / 2, 0]} castShadow receiveShadow>
        <torusGeometry args={[rimR, tireTubeRadius, 14, 28]} />
        <meshStandardMaterial color="#141417" roughness={0.86} metalness={0.05} />
      </mesh>
      {/* Brushed Alloy Outer Rim Lip */}
      <mesh rotation={[0, Math.PI / 2, 0]}>
        <torusGeometry args={[rimR - 0.055, 0.02, 10, 28]} />
        <meshStandardMaterial color="#d4d4d8" metalness={0.9} roughness={0.18} />
      </mesh>
      {/* Center Hub & Axle */}
      <mesh rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.055, 0.055, 0.16, 14]} />
        <meshStandardMaterial color="#3f3f46" metalness={0.85} roughness={0.25} />
      </mesh>
      {/* Ventilated Stainless Brake Rotor */}
      <mesh position={[0.068, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.145, 0.145, 0.012, 20]} />
        <meshStandardMaterial color="#e4e4e7" metalness={0.92} roughness={0.22} />
      </mesh>
      {/* 6 Sculpted Sport Alloy Spokes */}
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <mesh key={i} rotation={[(i * Math.PI) / 3, 0, 0]}>
          <boxGeometry args={[0.028, (rimR - 0.05) * 1.9, 0.024]} />
          <meshStandardMaterial color="#a1a1aa" metalness={0.88} roughness={0.22} />
        </mesh>
      ))}
    </group>
  );
}

/**
 * 完整高精写实街车/巡航摩托车 NPC（彻底废弃残缺 2 号赛车模型，零散落零件）：
 * - 统一 +Z 前进局部坐标系（motoRoot），沿行驶方向笔直前进绝不歪斜
 * - 前后宽胎完整对称、双倒置镀金前叉、钢管编织车架、双缸发动机、金属烤漆油箱、后置黑色双人真皮座垫、
 *   双镀铬排气管、反光后视镜、LED 圆形大灯与红色尾灯
 * - 高精度 Mixamo 全盔骑手精准坐在后半部分黑色座垫正上方，上身自然前倾 15°，双手紧握车把末端、双脚稳踩脚踏
 * - 独立 useFrame(delta) 驱动 + 120m 视距 LOD 裁剪
 */
export function MotorbikeNPC({ path }: { path: MotorcyclePath }) {
  const rbRef = useRef<RapierRigidBody>(null);
  const visualGroupRef = useRef<THREE.Group>(null);
  const leanGroupRef = useRef<THREE.Group>(null);
  const frontWheelRef = useRef<THREE.Group>(null);
  const rearWheelRef = useRef<THREE.Group>(null);

  const progressRef = useRef(path.phase);
  const speedRef = useRef(path.speed);
  const lastHonkRef = useRef(0);
  const rideClockRef = useRef(path.phase * 12);
  const dormantRef = useRef(false);
  const initializedSpawnRef = useRef(false);
  const ghostRef = useRef(false);
  const lateralDodgeRef = useRef(0);
  // Instance-private quaternion & euler (NEVER shared across instances!)
  const localQuatRef = useRef(new THREE.Quaternion());
  const localEulerRef = useRef(new THREE.Euler());

  const moveDirZ = path.zEnd < path.zStart ? -1 : 1;
  const initZ = THREE.MathUtils.lerp(path.zStart, path.zEnd, path.phase);
  // motoRoot faces strictly +Z: yaw = 0 moves toward +Z, yaw = Math.PI moves toward -Z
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
      if (!isSafeSpawnPoint(path.x, path.y, initZ, path.id, 22, 12)) {
        dormantRef.current = true;
        setRigidBodySensor(rb, true);
        rb.setNextKinematicTranslation({ x: path.x, y: -120, z: path.zStart });
        if (visualGroupRef.current) visualGroupRef.current.visible = false;
        return;
      }
    }

    // 2. Dormant Safe-Respawn Wait Queue (NEVER spawn/respawn within 22m of player!)
    if (dormantRef.current) {
      if (isSafeSpawnPoint(path.x, path.y, path.zStart, path.id, 22, 12)) {
        dormantRef.current = false;
        ghostRef.current = false;
        progressRef.current = 0;
        lateralDodgeRef.current = 0;
        speedRef.current = 2.5;
        setRigidBodySensor(rb, false);
        rb.setNextKinematicTranslation({ x: path.x, y: path.y, z: path.zStart });
      } else {
        setRigidBodySensor(rb, true);
        rb.setNextKinematicTranslation({ x: path.x, y: -120, z: path.zStart });
        if (visualGroupRef.current) visualGroupRef.current.visible = false;
        return;
      }
    }

    const z = THREE.MathUtils.lerp(path.zStart, path.zEnd, progressRef.current);
    const curX = path.x + lateralDodgeRef.current;

    // 3. Anti-Overlap Ghost Separation (dist < 3.4m -> sensor = true & glide aside until > 5.0m!)
    const dist3D = Math.hypot(curX - pPos.x, path.y - pPos.y, z - pPos.z);
    if (!ghostRef.current && dist3D < 3.4) {
      ghostRef.current = true;
      setRigidBodySensor(rb, true);
    } else if (ghostRef.current && dist3D > 5.0) {
      ghostRef.current = false;
      setRigidBodySensor(rb, false);
    }

    if (ghostRef.current) {
      const awaySign = curX >= pPos.x ? 1 : -1;
      lateralDodgeRef.current = THREE.MathUtils.clamp(
        lateralDodgeRef.current + awaySign * 2.8 * dt,
        -2.5,
        2.5
      );
      speedRef.current = 0;
      rb.setNextKinematicTranslation({ x: path.x + lateralDodgeRef.current, y: path.y, z });
      return;
    } else if (Math.abs(lateralDodgeRef.current) > 0.01) {
      lateralDodgeRef.current = THREE.MathUtils.damp(lateralDodgeRef.current, 0, 3, dt);
    }

    // 4. 14m Wide Forward Fan Radar + AI Vehicles + Crosswalk Pedestrians + Red Light
    const blockedByPlayer = isPlayerInWideFrontRadar(
      curX,
      path.y,
      z,
      0,
      moveDirZ,
      0.55,
      1.15,
      14.0
    );

    let blockedByVehicle = false;
    vehicleRuntime.aiVehiclePositions.forEach((vPos) => {
      if (Math.abs(vPos.y - path.y) > 2.2) return;
      if (Math.abs(vPos.x - curX) < 2.2) {
        const dzAhead = (vPos.z - z) * moveDirZ;
        if (dzAhead > -1.0 && dzAhead < 11.5) {
          blockedByVehicle = true;
        }
      }
    });

    let blockedByCrosswalk = false;
    vehicleRuntime.crosswalkPedestrians.forEach((cwPos) => {
      if (Math.abs(cwPos.y - path.y) > 2.0) return;
      const dzAhead = (cwPos.z - z) * moveDirZ;
      if (Math.abs(cwPos.x - curX) < 2.6 && dzAhead > 0.5 && dzAhead < 9.5) {
        blockedByCrosswalk = true;
      }
    });

    const blockedByRed =
      state.trafficLightState === 'red' && Math.abs(z) > 6 && Math.abs(z) < 13 && z * moveDirZ < 0;

    let targetSpeed = path.speed;
    if (blockedByPlayer || blockedByVehicle || blockedByCrosswalk || blockedByRed) {
      targetSpeed = 0;
      if (blockedByPlayer) {
        const now = performance.now();
        if (now - lastHonkRef.current > 5000) {
          lastHonkRef.current = now;
          soundFX.playHorn(true);
        }
      }
    }

    speedRef.current = THREE.MathUtils.damp(speedRef.current, targetSpeed, 6.5, dt);
    const span = Math.max(1, Math.abs(path.zEnd - path.zStart));
    const nextProgress = progressRef.current + (speedRef.current * dt) / span;

    if (nextProgress >= 1) {
      // Safe Respawn Check before wrapping to zStart!
      if (!isSafeSpawnPoint(path.x, path.y, path.zStart, path.id, 22, 12)) {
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
    rb.setNextKinematicTranslation({ x: path.x + lateralDodgeRef.current, y: path.y, z: nextZ });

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

    // Spin front & rear wheels strictly around their own local X hub centers (forward = -Z inside inner group)
    const wheelSpin = (speedRef.current / 0.34) * dt;
    if (frontWheelRef.current) frontWheelRef.current.rotation.x -= wheelSpin;
    if (rearWheelRef.current) rearWheelRef.current.rotation.x -= wheelSpin;

    // Subtle natural riding lean while moving
    rideClockRef.current += dt;
    if (leanGroupRef.current) {
      const leanTarget =
        speedRef.current > 2 ? Math.sin(rideClockRef.current * 1.15) * 0.065 : 0;
      leanGroupRef.current.rotation.z = THREE.MathUtils.damp(
        leanGroupRef.current.rotation.z,
        leanTarget,
        7,
        dt
      );
    }
  });

  const paint = path.bodyColor;

  return (
    <RigidBody
      ref={rbRef}
      type="kinematicPosition"
      position={[path.x, path.y, initZ]}
      colliders={false}
    >
      <CuboidCollider args={[0.48, 0.78, 1.15]} position={[0, 0.78, 0]} />
      {/* motoRoot strictly aligned with +Z forward */}
      <group ref={visualGroupRef} name="motoRoot">
        <group ref={leanGroupRef} rotation={[0, Math.PI, 0]}>
          {/* ===== Front & Rear Complete Street Tires & Alloy Rims (Zero Detached Parts!) ===== */}
          <StreetMotoWheel position={[0, 0.34, -0.72]} tireTubeRadius={0.078} wheelRef={frontWheelRef} />
          <StreetMotoWheel position={[0, 0.34, 0.72]} tireTubeRadius={0.094} wheelRef={rearWheelRef} />

          {/* ===== Inverted Gold/Chrome Telescopic Front Forks & Triple Clamp ===== */}
          {[-0.105, 0.105].map((fx, i) => (
            <React.Fragment key={`fork-${i}`}>
              <MotoTube from={[fx, 0.34, -0.72]} to={[fx, 0.66, -0.58]} radius={0.022} color="#e4e4e7" metalness={0.94} roughness={0.14} />
              <MotoTube from={[fx, 0.64, -0.59]} to={[fx, 0.94, -0.45]} radius={0.028} color="#d97706" metalness={0.86} roughness={0.22} />
            </React.Fragment>
          ))}
          {/* Upper & Lower Triple Tree Bridges */}
          <mesh position={[0, 0.93, -0.45]} castShadow>
            <boxGeometry args={[0.26, 0.035, 0.08]} />
            <meshStandardMaterial color="#18181b" metalness={0.8} roughness={0.3} />
          </mesh>
          <mesh position={[0, 0.74, -0.53]}>
            <boxGeometry args={[0.25, 0.032, 0.07]} />
            <meshStandardMaterial color="#18181b" metalness={0.8} roughness={0.3} />
          </mesh>
          {/* Contoured Front Fender Over Front Tire */}
          <mesh position={[0, 0.54, -0.68]} rotation={[0.38, 0, 0]} castShadow>
            <boxGeometry args={[0.17, 0.032, 0.36]} />
            <meshPhysicalMaterial color={paint} metalness={0.55} roughness={0.22} clearcoat={1} />
          </mesh>

          {/* ===== Wide Street Handlebars, Rubber Grips & Twin Side Mirrors ===== */}
          <MotoTube from={[0, 0.94, -0.45]} to={[0, 0.99, -0.41]} radius={0.018} color="#cbd5e1" />
          <MotoTube from={[-0.31, 0.98, -0.32]} to={[0, 0.99, -0.41]} radius={0.017} color="#27272a" />
          <MotoTube from={[0.31, 0.98, -0.32]} to={[0, 0.99, -0.41]} radius={0.017} color="#27272a" />
          {[-0.27, 0.27].map((gx, i) => (
            <group key={`grip-${i}`} position={[gx, 0.98, -0.335]} rotation={[0, gx < 0 ? 0.28 : -0.28, Math.PI / 2]}>
              <mesh>
                <cylinderGeometry args={[0.023, 0.023, 0.14, 12]} />
                <meshStandardMaterial color="#09090b" roughness={0.88} />
              </mesh>
            </group>
          ))}
          {/* Twin Rear-View Mirrors */}
          {[-0.27, 0.27].map((mx, i) => (
            <group key={`mm-${i}`} position={[mx, 1.07, -0.36]}>
              <MotoTube from={[0, -0.09, 0.02]} to={[mx < 0 ? -0.04 : 0.04, 0, 0]} radius={0.007} color="#18181b" />
              <mesh position={[mx < 0 ? -0.05 : 0.05, 0.01, 0]} castShadow>
                <boxGeometry args={[0.11, 0.06, 0.032]} />
                <meshPhysicalMaterial color="#18181b" metalness={0.5} roughness={0.25} clearcoat={0.9} />
              </mesh>
              <mesh position={[mx < 0 ? -0.05 : 0.05, 0.01, 0.018]}>
                <planeGeometry args={[0.09, 0.045]} />
                <meshPhysicalMaterial color="#e2e8f0" metalness={0.95} roughness={0.05} />
              </mesh>
            </group>
          ))}

          {/* ===== Round Chrome LED Headlight + Instrument Pod + Smoked Flyscreen ===== */}
          <group position={[0, 0.89, -0.58]}>
            <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
              <cylinderGeometry args={[0.105, 0.092, 0.13, 18]} />
              <meshStandardMaterial color="#18181b" metalness={0.75} roughness={0.28} />
            </mesh>
            <mesh position={[0, 0, -0.068]} rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[0.094, 0.094, 0.014, 18]} />
              <meshStandardMaterial color="#ffffff" emissive="#fef9c3" emissiveIntensity={2.2} />
            </mesh>
          </group>
          {/* Small Tinted Sport Windscreen Above Headlight */}
          <mesh position={[0, 1.04, -0.51]} rotation={[-0.55, 0, 0]}>
            <boxGeometry args={[0.24, 0.19, 0.018]} />
            <meshPhysicalMaterial color="#0f172a" transparent opacity={0.58} roughness={0.08} clearcoat={1} />
          </mesh>

          {/* ===== Steel Trellis Frame, Twin-Cylinder Engine, Swingarm & Rear Shocks ===== */}
          {[-0.12, 0.12].map((sx, i) => (
            <React.Fragment key={`frm-${i}`}>
              <MotoTube from={[sx, 0.86, -0.43]} to={[sx, 0.68, 0.14]} radius={0.02} color="#334155" />
              <MotoTube from={[sx, 0.72, -0.46]} to={[sx, 0.42, -0.14]} radius={0.018} color="#334155" />
              <MotoTube from={[sx, 0.42, -0.14]} to={[sx, 0.42, 0.24]} radius={0.018} color="#334155" />
              {/* Rear Swingarm Connecting Frame Pivot Directly to Rear Wheel Axle [±0.125, 0.34, +0.72] */}
              <MotoTube from={[sx, 0.42, 0.2]} to={[sx * 1.06, 0.34, 0.72]} radius={0.022} color="#52525b" metalness={0.85} />
              {/* Angled Coil Rear Shock Absorbers */}
              <MotoTube from={[sx * 1.04, 0.72, 0.36]} to={[sx * 1.06, 0.39, 0.68]} radius={0.024} color="#ef4444" metalness={0.4} roughness={0.4} />
              {/* Dual Chrome Swept Exhaust Pipes & Mufflers */}
              <MotoTube from={[sx * 1.15, 0.4, -0.06]} to={[sx * 1.4, 0.34, 0.38]} radius={0.025} color="#e4e4e7" metalness={0.94} roughness={0.16} />
              <MotoTube from={[sx * 1.4, 0.34, 0.38]} to={[sx * 1.45, 0.44, 0.78]} radius={0.044} color="#d4d4d8" metalness={0.92} roughness={0.2} />
            </React.Fragment>
          ))}
          {/* Twin-Cylinder Engine Block & Radiator */}
          <mesh position={[0, 0.49, -0.02]} castShadow>
            <boxGeometry args={[0.28, 0.34, 0.42]} />
            <meshStandardMaterial color="#27272a" metalness={0.78} roughness={0.38} />
          </mesh>
          <mesh position={[0, 0.56, -0.34]} rotation={[0.25, 0, 0]}>
            <boxGeometry args={[0.26, 0.24, 0.06]} />
            <meshStandardMaterial color="#18181b" metalness={0.65} roughness={0.45} />
          </mesh>

          {/* ===== Sculpted Clearcoat Metallic Fuel Tank (Strictly In Front of Rider!) ===== */}
          <mesh position={[0, 0.85, -0.18]} castShadow receiveShadow>
            <boxGeometry args={[0.35, 0.25, 0.46]} />
            <meshPhysicalMaterial
              color={paint}
              metalness={0.62}
              roughness={0.2}
              clearcoat={1.0}
              clearcoatRoughness={0.08}
            />
          </mesh>
          {/* Chrome Fuel Filler Cap */}
          <mesh position={[0, 0.98, -0.22]}>
            <cylinderGeometry args={[0.042, 0.042, 0.018, 14]} />
            <meshStandardMaterial color="#e4e4e7" metalness={0.92} roughness={0.18} />
          </mesh>

          {/* ===== Rear Black Leather Dual-Rider Saddle (Rider Sits Directly On Top!) ===== */}
          <mesh position={[0, 0.76, 0.28]} castShadow receiveShadow>
            <boxGeometry args={[0.3, 0.11, 0.56]} />
            <meshStandardMaterial color="#141417" roughness={0.68} />
          </mesh>
          {/* Tail Cowl, Rear Fender & Glowing Crimson LED Taillight */}
          <mesh position={[0, 0.8, 0.64]} rotation={[-0.14, 0, 0]} castShadow>
            <boxGeometry args={[0.26, 0.14, 0.28]} />
            <meshPhysicalMaterial color={paint} metalness={0.6} roughness={0.22} clearcoat={1} />
          </mesh>
          <mesh position={[0, 0.81, 0.79]}>
            <boxGeometry args={[0.17, 0.065, 0.035]} />
            <meshStandardMaterial color="#dc2626" emissive="#ef4444" emissiveIntensity={2.6} />
          </mesh>
          {/* Rear License Plate Bracket */}
          <mesh position={[0, 0.64, 0.86]} rotation={[0.42, 0, 0]}>
            <boxGeometry args={[0.14, 0.1, 0.015]} />
            <meshStandardMaterial color="#f8fafc" roughness={0.4} />
          </mesh>

          {/* ===== Left & Right Rider Metal Footpegs ===== */}
          {[-0.24, 0.24].map((px, i) => (
            <mesh key={`peg-${i}`} position={[px, 0.34, 0.18]} rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[0.018, 0.018, 0.14, 10]} />
              <meshStandardMaterial color="#94a3b8" metalness={0.85} roughness={0.25} />
            </mesh>
          ))}

          {/* ===== High-Poly Realistic Mixamo Rider Seated Strictly On Rear Black Leather Saddle ===== */}
          <group position={[0, 0.58, 0.3]}>
            <CartoonCharacterMesh
              mode="ride_moto"
              variant={path.riderVariant ?? 'driver_man'}
              outfitTint={path.outfitTint ?? '#1e293b'}
              helmetColor={path.helmetColor}
              scale={0.86}
            />
          </group>
        </group>
      </group>
    </RigidBody>
  );
}
