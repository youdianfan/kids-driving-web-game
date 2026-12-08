import React, { useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import { CuboidCollider, RigidBody, type RapierRigidBody } from '@react-three/rapier';
import * as THREE from 'three';
import type { AITrafficRoute } from '../../config/levelsConfig';
import { useGameStore } from '../../store/useGameStore';
import { getBusRouteTexture } from '../../utils/proceduralTextures';
import {
  isPlayerInWideFrontRadar,
  isSafeSpawnPoint,
  setRigidBodySensor
} from '../../utils/trafficSafety';
import { vehicleRuntime } from '../../utils/vehicleRuntime';
import { soundFX } from '../../utils/voiceGuide';

const busQuat = new THREE.Quaternion();
const busEuler = new THREE.Euler();

function SingleAIVehicle({ route }: { route: AITrafficRoute }) {
  const rbRef = useRef<RapierRigidBody>(null);
  const wheelRefs = useRef<(THREE.Mesh | null)[]>([]);
  const wpIndexRef = useRef(0);
  // Align bus tires flush on the road asphalt (not floating at +0.65!)
  const startGroundY = route.waypoints[0][1] > 3 ? route.waypoints[0][1] - 0.63 : 0.02;
  const posRef = useRef(new THREE.Vector3(route.waypoints[0][0], startGroundY, route.waypoints[0][2]));
  const yawRef = useRef(0);
  const currentSpeedRef = useRef(route.speed);
  const lastHonkRef = useRef(0);
  const [braking, setBraking] = useState(false);
  const brakingRef = useRef(false);
  const dormantRef = useRef(false);
  const ghostRef = useRef(false);
  const visualGroupRef = useRef<THREE.Group>(null);

  const isSchoolBus = route.vehicleType === 'school_bus';
  const routeNumber = route.routeNumber ?? (isSchoolBus ? '校车' : '182路');
  const routeSubtitle =
    routeNumber === '182路'
      ? '市中心 ↔ 阳光大道'
      : routeNumber === '615路'
        ? '火车站 ↔ 大学城'
        : '校园安全专车';

  const busLen = isSchoolBus ? 6.8 : 7.8;
  const halfL = busLen * 0.5;
  const paintColor =
    routeNumber === '182路'
      ? '#0284c7'
      : routeNumber === '615路'
        ? '#059669'
        : isSchoolBus
          ? '#eab308'
          : route.color;

  const frontLedTex = useMemo(
    () => getBusRouteTexture(routeNumber, routeSubtitle, 'led', paintColor),
    [routeNumber, routeSubtitle, paintColor]
  );
  const sideBannerTex = useMemo(
    () => getBusRouteTexture(routeNumber, routeSubtitle, 'side', paintColor),
    [routeNumber, routeSubtitle, paintColor]
  );

  useFrame((_, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    const state = useGameStore.getState();
    const rb = rbRef.current;
    if (state.screen !== 'playing' || !rb) return;

    const pPos = vehicleRuntime.position;

    if (dormantRef.current) {
      const [rx, , rz] = route.waypoints[0];
      if (isSafeSpawnPoint(rx, startGroundY, rz, route.id, 22, 15)) {
        dormantRef.current = false;
        ghostRef.current = false;
        posRef.current.set(rx, startGroundY, rz);
        setRigidBodySensor(rb, false);
        if (visualGroupRef.current) visualGroupRef.current.visible = true;
      } else {
        setRigidBodySensor(rb, true);
        rb.setNextKinematicTranslation({ x: rx, y: -120, z: rz });
        if (visualGroupRef.current) visualGroupRef.current.visible = false;
        vehicleRuntime.aiBusPositions.delete(route.id);
        return;
      }
    }

    const targetWp = route.waypoints[(wpIndexRef.current + 1) % route.waypoints.length];
    const tx = targetWp[0];
    const ty = targetWp[1] > 3 ? targetWp[1] - 0.63 : 0.02;
    const tz = targetWp[2];

    const dx = tx - posRef.current.x;
    const dz = tz - posRef.current.z;
    const distToWp = Math.hypot(dx, dz);

    if (distToWp < 1.2) {
      wpIndexRef.current = (wpIndexRef.current + 1) % route.waypoints.length;
      if (route.waypoints.length === 2 && wpIndexRef.current === 0) {
        const [rx, , rz] = route.waypoints[0];
        if (!isSafeSpawnPoint(rx, startGroundY, rz, route.id, 22, 15)) {
          dormantRef.current = true;
          setRigidBodySensor(rb, true);
          rb.setNextKinematicTranslation({ x: rx, y: -120, z: rz });
          if (visualGroupRef.current) visualGroupRef.current.visible = false;
          vehicleRuntime.aiBusPositions.delete(route.id);
          return;
        }
        posRef.current.set(rx, startGroundY, rz);
      }
      return;
    }

    const dirX = dx / distToWp;
    const dirZ = dz / distToWp;
    const targetYaw = Math.atan2(-dirX, -dirZ);
    // Smooth yaw interpolation
    let yawDiff = targetYaw - yawRef.current;
    while (yawDiff > Math.PI) yawDiff -= Math.PI * 2;
    while (yawDiff < -Math.PI) yawDiff += Math.PI * 2;
    yawRef.current += yawDiff * Math.min(1, dt * 8);

    // Anti-overlap ghost protection (< 3.6m -> sensor=true & slide clear until > 5.0m)
    const dist3D = Math.hypot(
      posRef.current.x - pPos.x,
      posRef.current.y - pPos.y,
      posRef.current.z - pPos.z
    );
    if (!ghostRef.current && dist3D < 3.6) {
      ghostRef.current = true;
      setRigidBodySensor(rb, true);
    } else if (ghostRef.current && dist3D > 5.0) {
      ghostRef.current = false;
      setRigidBodySensor(rb, false);
    }

    if (ghostRef.current) {
      const awayX = posRef.current.x - pPos.x;
      const awayZ = posRef.current.z - pPos.z;
      const awayLen = Math.hypot(awayX, awayZ) || 1;
      posRef.current.x += (awayX / awayLen) * 3.2 * dt;
      posRef.current.z += (awayZ / awayLen) * 3.2 * dt;
      currentSpeedRef.current = 0;
      rb.setNextKinematicTranslation({ x: posRef.current.x, y: posRef.current.y, z: posRef.current.z });
      return;
    }

    // Wide 14m fan-shaped forward radar for player vehicle
    let shouldStop = false;
    if (
      isPlayerInWideFrontRadar(
        posRef.current.x,
        posRef.current.y,
        posRef.current.z,
        dirX,
        dirZ,
        1.22,
        halfL,
        14.0
      )
    ) {
      shouldStop = true;
      const now = performance.now();
      if (now - lastHonkRef.current > 4500) {
        lastHonkRef.current = now;
        soundFX.playHorn(true);
      }
    }

    // Keep realistic safe following distance behind any other AI bus in the SAME lane (zero bus overlap!)
    vehicleRuntime.aiBusPositions.forEach((otherPos, otherId) => {
      if (otherId === route.id) return;
      const dxBus = otherPos.x - posRef.current.x;
      const dzBus = otherPos.z - posRef.current.z;
      const fwdBus = dxBus * dirX + dzBus * dirZ;
      const latBus = Math.abs(dxBus * -dirZ + dzBus * dirX);
      if (latBus < 2.3 && fwdBus > 0.5 && fwdBus < 14.5) {
        shouldStop = true;
      }
    });

    if (
      route.respectsTrafficLight &&
      state.trafficLightState === 'red' &&
      Math.abs(posRef.current.z) > 6 &&
      Math.abs(posRef.current.z) < 13
    ) {
      shouldStop = true;
    }

    if (shouldStop !== brakingRef.current) {
      brakingRef.current = shouldStop;
      setBraking(shouldStop);
    }

    const targetSpeed = shouldStop ? 0 : route.speed;
    currentSpeedRef.current = THREE.MathUtils.damp(currentSpeedRef.current, targetSpeed, 6, dt);

    posRef.current.x += dirX * currentSpeedRef.current * dt;
    posRef.current.z += dirZ * currentSpeedRef.current * dt;
    posRef.current.y = THREE.MathUtils.lerp(posRef.current.y, ty, 0.25);

    // Move solid Rapier kinematic body so player vehicle NEVER clips through the bus!
    rb.setNextKinematicTranslation({ x: posRef.current.x, y: posRef.current.y, z: posRef.current.z });
    busEuler.set(0, yawRef.current, 0);
    busQuat.setFromEuler(busEuler);
    rb.setNextKinematicRotation({ x: busQuat.x, y: busQuat.y, z: busQuat.z, w: busQuat.w });
    vehicleRuntime.aiBusPositions.set(route.id, { x: posRef.current.x, z: posRef.current.z });

    wheelRefs.current.forEach((w) => {
      if (w) w.rotation.x -= (currentSpeedRef.current / 0.48) * dt;
    });
  });

  return (
    <RigidBody
      ref={rbRef}
      type="kinematicPosition"
      position={[route.waypoints[0][0], startGroundY, route.waypoints[0][2]]}
      colliders={false}
    >
      {/* Solid Bus Collision Box (Zero Clipping!) */}
      <CuboidCollider args={[1.22, 1.25, halfL + 0.1]} position={[0, 1.25, 0]} />
      <group ref={visualGroupRef}>
      {/* Lower Steel Chassis & Bumpers */}
      <mesh position={[0, 0.55, 0]} castShadow>
        <boxGeometry args={[2.4, 0.42, busLen + 0.14]} />
        <meshStandardMaterial color="#18181b" roughness={0.75} metalness={0.3} />
      </mesh>
      {/* Main Glossy Bus Body */}
      <mesh position={[0, 1.5, 0]} castShadow receiveShadow>
        <boxGeometry args={[2.38, 1.76, busLen]} />
        <meshPhysicalMaterial
          color={paintColor}
          metalness={0.32}
          roughness={0.28}
          clearcoat={0.85}
          clearcoatRoughness={0.12}
        />
      </mesh>
      {/* Roof White Trim + Dual Roof AC Units */}
      <mesh position={[0, 2.42, 0]}>
        <boxGeometry args={[2.26, 0.12, busLen - 0.3]} />
        <meshStandardMaterial color="#f1f5f9" roughness={0.4} />
      </mesh>
      <mesh position={[0, 2.56, -1.0]} castShadow>
        <boxGeometry args={[1.45, 0.22, 1.35]} />
        <meshStandardMaterial color="#cbd5e1" roughness={0.45} />
      </mesh>
      <mesh position={[0, 2.56, 1.4]} castShadow>
        <boxGeometry args={[1.45, 0.22, 1.25]} />
        <meshStandardMaterial color="#cbd5e1" roughness={0.45} />
      </mesh>

      {/* Side Bus Route Banners (Clearly Showing 182路 / 615路 on BOTH sides!) */}
      <mesh position={[-1.2, 1.0, 0]} rotation={[0, -Math.PI / 2, 0]}>
        <planeGeometry args={[4.4, 0.72]} />
        <meshStandardMaterial map={sideBannerTex} roughness={0.35} />
      </mesh>
      <mesh position={[1.2, 1.0, 0]} rotation={[0, Math.PI / 2, 0]}>
        <planeGeometry args={[4.4, 0.72]} />
        <meshStandardMaterial map={sideBannerTex} roughness={0.35} />
      </mesh>

      {/* Front Windshield + Glowing LED Route Board (182路 / 615路) */}
      <mesh position={[0, 1.58, -halfL - 0.01]} rotation={[0, Math.PI, 0]}>
        <planeGeometry args={[2.12, 0.88]} />
        <meshPhysicalMaterial color="#0f172a" metalness={0.3} roughness={0.08} clearcoat={1} />
      </mesh>
      <mesh position={[0, 2.18, -halfL - 0.012]} rotation={[0, Math.PI, 0]}>
        <planeGeometry args={[1.95, 0.42]} />
        <meshStandardMaterial
          map={frontLedTex}
          emissiveMap={frontLedTex}
          emissive="#ffffff"
          emissiveIntensity={0.95}
        />
      </mesh>

      {/* Rear LED Route Display (182路 / 615路 visible when trailing behind the bus!) */}
      <mesh position={[0, 2.12, halfL + 0.012]}>
        <planeGeometry args={[1.85, 0.42]} />
        <meshStandardMaterial
          map={frontLedTex}
          emissiveMap={frontLedTex}
          emissive="#ffffff"
          emissiveIntensity={0.95}
        />
      </mesh>
      <mesh position={[0, 1.52, halfL + 0.01]}>
        <planeGeometry args={[2.0, 0.65]} />
        <meshPhysicalMaterial color="#0f172a" metalness={0.3} roughness={0.08} clearcoat={1} />
      </mesh>

      {/* Front Chrome Grille */}
      <mesh position={[0, 0.88, -halfL - 0.02]}>
        <boxGeometry args={[1.35, 0.36, 0.06]} />
        <meshStandardMaterial color="#27272a" metalness={0.7} roughness={0.3} />
      </mesh>

      {/* Multi-Bay Side Passenger Windows */}
      {[-1.2, 1.2].map((x, sideIdx) => (
        <group key={sideIdx} position={[x, 1.82, 0]} rotation={[0, Math.PI / 2, 0]}>
          <mesh>
            <planeGeometry args={[busLen - 0.65, 0.72]} />
            <meshPhysicalMaterial
              color="#0f172a"
              metalness={0.25}
              roughness={0.08}
              clearcoat={1}
              side={THREE.DoubleSide}
            />
          </mesh>
          {[-2.2, -1.1, 0, 1.1, 2.2].map((wx, mi) => (
            <mesh key={mi} position={[wx, 0, sideIdx === 0 ? -0.005 : 0.005]}>
              <planeGeometry args={[0.09, 0.74]} />
              <meshStandardMaterial color={paintColor} side={THREE.DoubleSide} />
            </mesh>
          ))}
        </group>
      ))}

      {/* Side Mirrors */}
      {[-1.34, 1.34].map((x, i) => (
        <mesh key={i} position={[x, 1.62, -halfL + 0.25]}>
          <boxGeometry args={[0.14, 0.28, 0.12]} />
          <meshStandardMaterial color="#18181b" />
        </mesh>
      ))}

      {/* Headlights */}
      {[-0.86, 0.86].map((x, i) => (
        <mesh key={`hl-${i}`} position={[x, 0.86, -halfL - 0.02]}>
          <boxGeometry args={[0.34, 0.18, 0.06]} />
          <meshStandardMaterial color="#ffffff" emissive="#fef08a" emissiveIntensity={1.6} />
        </mesh>
      ))}

      {/* Rear Brake Lights */}
      {[-0.86, 0.86].map((x, i) => (
        <mesh key={`bl-${i}`} position={[x, 0.92, halfL + 0.02]}>
          <boxGeometry args={[0.34, 0.22, 0.06]} />
          <meshStandardMaterial
            color="#dc2626"
            emissive="#ef4444"
            emissiveIntensity={braking ? 3.2 : 0.7}
          />
        </mesh>
      ))}

      {/* 4 Heavy Transit Wheels */}
      {[
        [-1.16, 0.46, -halfL + 1.45],
        [1.16, 0.46, -halfL + 1.45],
        [-1.16, 0.46, halfL - 1.55],
        [1.16, 0.46, halfL - 1.55]
      ].map(([x, y, z], i) => (
        <mesh
          key={i}
          ref={(el) => {
            wheelRefs.current[i] = el;
          }}
          position={[x, y, z]}
          rotation={[0, 0, Math.PI / 2]}
          castShadow
        >
          <cylinderGeometry args={[0.46, 0.46, 0.34, 18]} />
          <meshStandardMaterial color="#18181b" roughness={0.88} />
          <mesh position={[0, x < 0 ? 0.175 : -0.175, 0]}>
            <cylinderGeometry args={[0.28, 0.28, 0.03, 14]} />
            <meshStandardMaterial color="#cbd5e1" metalness={0.85} roughness={0.2} />
          </mesh>
        </mesh>
      ))}
      </group>
    </RigidBody>
  );
}

/**
 * 写实 AI 城市公交车流（含 182路、615路 公交车及校园专车）
 */
export function AITraffic({ routes }: { routes: AITrafficRoute[] }) {
  return (
    <group>
      {routes.map((route) => (
        <SingleAIVehicle key={route.id} route={route} />
      ))}
    </group>
  );
}
