import React, { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { useGameStore } from '../../store/useGameStore';

interface FlightPlan {
  type: 'airliner' | 'helicopter';
  start: [number, number, number];
  end: [number, number, number];
  speed: number;
  intervalSec: number;
  initialDelaySec: number;
}

/**
 * 写实 3D 民航客机（后掠机翼、双涡扇发动机、红绿翼尖航行闪灯、机腹防撞频闪灯与半透明白色双尾迹云）
 */
function CommercialAirliner({ plan }: { plan: FlightPlan }) {
  const groupRef = useRef<THREE.Group>(null);
  const leftStrobeRef = useRef<THREE.MeshStandardMaterial>(null);
  const rightStrobeRef = useRef<THREE.MeshStandardMaterial>(null);
  const bellyStrobeRef = useRef<THREE.MeshStandardMaterial>(null);

  const startVec = useMemo(() => new THREE.Vector3(...plan.start), [plan.start]);
  const endVec = useMemo(() => new THREE.Vector3(...plan.end), [plan.end]);
  const travelDist = useMemo(() => startVec.distanceTo(endVec), [startVec, endVec]);
  const headingYaw = useMemo(() => {
    const dir = endVec.clone().sub(startVec).normalize();
    return Math.atan2(-dir.x, -dir.z);
  }, [startVec, endVec]);

  const timerRef = useRef(-plan.initialDelaySec);
  const flightDuration = travelDist / Math.max(1, plan.speed);
  const totalCycle = flightDuration + plan.intervalSec;

  useFrame(({ clock }, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    if (!groupRef.current) return;
    if (useGameStore.getState().screen !== 'playing') return;

    timerRef.current += dt;
    if (timerRef.current < 0) {
      groupRef.current.visible = false;
      return;
    }

    const cycleT = timerRef.current % totalCycle;
    if (cycleT > flightDuration) {
      groupRef.current.visible = false;
      return;
    }

    groupRef.current.visible = true;
    const progress = cycleT / flightDuration;
    groupRef.current.position.lerpVectors(startVec, endVec, progress);
    // Gentle atmospheric cruise banking
    groupRef.current.rotation.set(0, headingYaw, Math.sin(clock.getElapsedTime() * 0.4) * 0.03);

    // Blinking aviation navigation strobes
    const pulse = Math.sin(clock.getElapsedTime() * 7.5) > 0.35;
    if (leftStrobeRef.current) leftStrobeRef.current.emissiveIntensity = pulse ? 3.8 : 0.9;
    if (rightStrobeRef.current) rightStrobeRef.current.emissiveIntensity = pulse ? 3.8 : 0.9;
    if (bellyStrobeRef.current) {
      const flash = Math.sin(clock.getElapsedTime() * 5.2) > 0.72;
      bellyStrobeRef.current.emissiveIntensity = flash ? 4.2 : 0.1;
    }
  });

  return (
    <group ref={groupRef} visible={false} scale={1.35}>
      {/* Main Glossy White Airliner Fuselage (Faces -Z Forward) */}
      <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
        <cylinderGeometry args={[0.92, 0.88, 12.5, 20]} />
        <meshPhysicalMaterial
          color="#f8fafc"
          metalness={0.25}
          roughness={0.18}
          clearcoat={0.95}
          clearcoatRoughness={0.08}
        />
      </mesh>
      {/* Aerodynamic Nose Cone */}
      <mesh position={[0, -0.05, -6.9]} rotation={[-Math.PI / 2, 0, 0]}>
        <coneGeometry args={[0.9, 2.2, 20]} />
        <meshPhysicalMaterial color="#f8fafc" metalness={0.25} roughness={0.18} clearcoat={0.95} />
      </mesh>
      {/* Cockpit Dark Glass Band */}
      <mesh position={[0, 0.32, -6.15]}>
        <boxGeometry args={[1.18, 0.34, 0.78]} />
        <meshPhysicalMaterial color="#0f172a" metalness={0.5} roughness={0.08} clearcoat={1} />
      </mesh>
      {/* Airline Blue Belly Accent Stripe */}
      <mesh position={[0, -0.45, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.93, 0.89, 11.8, 16, 1, true, Math.PI * 0.65, Math.PI * 0.7]} />
        <meshStandardMaterial color="#0284c7" roughness={0.3} side={THREE.DoubleSide} />
      </mesh>
      {/* Tapered Tail Cone */}
      <mesh position={[0, 0.12, 7.6]} rotation={[Math.PI / 2, 0, 0]}>
        <coneGeometry args={[0.88, 3.0, 18]} />
        <meshPhysicalMaterial color="#f8fafc" metalness={0.25} roughness={0.2} clearcoat={0.9} />
      </mesh>

      {/* Swept Main Wings + Winglets */}
      {[-1, 1].map((side) => (
        <group key={`wing-${side}`}>
          <mesh
            position={[side * 4.4, -0.15, 0.25]}
            rotation={[0, side * 0.34, side * -0.06]}
            castShadow
          >
            <boxGeometry args={[8.4, 0.18, 2.1]} />
            <meshPhysicalMaterial color="#e2e8f0" metalness={0.35} roughness={0.25} clearcoat={0.8} />
          </mesh>
          {/* Upturned Winglet */}
          <mesh position={[side * 8.35, 0.42, 1.55]} rotation={[0.18, 0, side * 0.35]}>
            <boxGeometry args={[0.12, 1.05, 0.85]} />
            <meshStandardMaterial color="#0284c7" roughness={0.3} />
          </mesh>
          {/* Wingtip Navigation Strobe (Left = Red, Right = Green) */}
          <mesh position={[side * 8.5, 0.45, 1.55]}>
            <sphereGeometry args={[0.18, 10, 10]} />
            <meshStandardMaterial
              ref={side < 0 ? leftStrobeRef : rightStrobeRef}
              color={side < 0 ? '#ef4444' : '#22c55e'}
              emissive={side < 0 ? '#ef4444' : '#22c55e'}
              emissiveIntensity={2.8}
              toneMapped={false}
            />
          </mesh>
          {/* Underwing Turbofan Jet Engine Nacelle */}
          <group position={[side * 3.1, -0.68, -0.45]}>
            <mesh rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[0.52, 0.46, 2.2, 16]} />
              <meshPhysicalMaterial color="#cbd5e1" metalness={0.65} roughness={0.22} clearcoat={0.8} />
            </mesh>
            <mesh position={[0, 0, -1.12]}>
              <circleGeometry args={[0.45, 14]} />
              <meshStandardMaterial color="#18181b" roughness={0.7} />
            </mesh>
            {/* Long Translucent White Condensation Contrail Behind Each Jet Engine */}
            <mesh position={[0, 0, 26]} rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[0.28, 1.45, 50, 10, 1, true]} />
              <meshBasicMaterial
                color="#f8fafc"
                transparent
                opacity={0.26}
                depthWrite={false}
                side={THREE.DoubleSide}
              />
            </mesh>
          </group>
        </group>
      ))}

      {/* Vertical Tail Fin & Horizontal Stabilizers */}
      <mesh position={[0, 2.25, 6.85]} rotation={[-0.38, 0, 0]}>
        <boxGeometry args={[0.2, 3.6, 2.4]} />
        <meshPhysicalMaterial color="#0284c7" metalness={0.3} roughness={0.25} clearcoat={0.85} />
      </mesh>
      <mesh position={[0, 0.3, 7.1]}>
        <boxGeometry args={[5.2, 0.14, 1.35]} />
        <meshStandardMaterial color="#e2e8f0" metalness={0.35} roughness={0.28} />
      </mesh>

      {/* Belly White Strobe Beacon */}
      <mesh position={[0, -0.98, 0]}>
        <sphereGeometry args={[0.16, 10, 10]} />
        <meshStandardMaterial
          ref={bellyStrobeRef}
          color="#ffffff"
          emissive="#ffffff"
          emissiveIntensity={2.8}
          toneMapped={false}
        />
      </mesh>
    </group>
  );
}

/**
 * 写实 3D 城市巡逻直升机（高速旋转主旋翼 + 尾桨、流线玻璃驾驶舱、双起落架滑橇与红闪航标灯）
 */
function PatrolHelicopter({ plan }: { plan: FlightPlan }) {
  const groupRef = useRef<THREE.Group>(null);
  const mainRotorRef = useRef<THREE.Group>(null);
  const tailRotorRef = useRef<THREE.Group>(null);
  const beaconMatRef = useRef<THREE.MeshStandardMaterial>(null);

  const startVec = useMemo(() => new THREE.Vector3(...plan.start), [plan.start]);
  const endVec = useMemo(() => new THREE.Vector3(...plan.end), [plan.end]);
  const travelDist = useMemo(() => startVec.distanceTo(endVec), [startVec, endVec]);
  const headingYaw = useMemo(() => {
    const dir = endVec.clone().sub(startVec).normalize();
    return Math.atan2(-dir.x, -dir.z);
  }, [startVec, endVec]);

  const timerRef = useRef(-plan.initialDelaySec);
  const flightDuration = travelDist / Math.max(1, plan.speed);
  const totalCycle = flightDuration + plan.intervalSec;

  useFrame(({ clock }, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    if (!groupRef.current) return;
    if (useGameStore.getState().screen !== 'playing') return;

    timerRef.current += dt;
    if (timerRef.current < 0) {
      groupRef.current.visible = false;
      return;
    }

    const cycleT = timerRef.current % totalCycle;
    if (cycleT > flightDuration) {
      groupRef.current.visible = false;
      return;
    }

    groupRef.current.visible = true;
    const progress = cycleT / flightDuration;
    groupRef.current.position.lerpVectors(startVec, endVec, progress);
    // Slight forward nose-down cruise pitch (-0.12 rad)
    groupRef.current.rotation.set(-0.12, headingYaw, Math.sin(clock.getElapsedTime() * 0.9) * 0.04);

    if (mainRotorRef.current) mainRotorRef.current.rotation.y += dt * 26;
    if (tailRotorRef.current) tailRotorRef.current.rotation.x += dt * 36;
    if (beaconMatRef.current) {
      beaconMatRef.current.emissiveIntensity = Math.sin(clock.getElapsedTime() * 8) > 0.2 ? 3.8 : 0.2;
    }
  });

  return (
    <group ref={groupRef} visible={false} scale={1.3}>
      {/* Sleek Streamlined Helicopter Cabin */}
      <mesh scale={[1.15, 1.0, 2.05]} castShadow>
        <sphereGeometry args={[1.15, 20, 18]} />
        <meshPhysicalMaterial
          color="#1d4ed8"
          metalness={0.48}
          roughness={0.2}
          clearcoat={1.0}
          clearcoatRoughness={0.08}
        />
      </mesh>
      {/* White Patrol Side Stripe */}
      <mesh position={[0, -0.15, 0]} scale={[1.18, 0.32, 1.9]}>
        <sphereGeometry args={[1.14, 16, 12]} />
        <meshStandardMaterial color="#f8fafc" roughness={0.28} />
      </mesh>
      {/* Panoramic Tinted Cockpit Canopy */}
      <mesh position={[0, 0.16, -1.22]} scale={[1.02, 0.85, 1.15]}>
        <sphereGeometry args={[0.98, 18, 16, 0, Math.PI * 2, 0, Math.PI * 0.6]} />
        <meshPhysicalMaterial color="#0f172a" metalness={0.4} roughness={0.06} clearcoat={1} />
      </mesh>
      {/* Tail Boom & Vertical Fin */}
      <mesh position={[0, 0.28, 3.85]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.18, 0.34, 4.9, 12]} />
        <meshPhysicalMaterial color="#1d4ed8" metalness={0.45} roughness={0.25} clearcoat={0.9} />
      </mesh>
      <mesh position={[0, 0.85, 6.1]} rotation={[-0.25, 0, 0]}>
        <boxGeometry args={[0.14, 1.65, 0.95]} />
        <meshStandardMaterial color="#f8fafc" roughness={0.3} />
      </mesh>

      {/* Twin Landing Skids */}
      {[-0.95, 0.95].map((sx, idx) => (
        <group key={`skid-${idx}`} position={[sx, -1.35, -0.1]}>
          <mesh rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.06, 0.06, 3.8, 8]} />
            <meshStandardMaterial color="#334155" metalness={0.8} roughness={0.3} />
          </mesh>
          {[-0.9, 0.9].map((sz, j) => (
            <mesh key={j} position={[sx < 0 ? 0.2 : -0.2, 0.38, sz]} rotation={[0, 0, sx < 0 ? -0.42 : 0.42]}>
              <cylinderGeometry args={[0.045, 0.045, 0.85, 8]} />
              <meshStandardMaterial color="#334155" metalness={0.8} roughness={0.3} />
            </mesh>
          ))}
        </group>
      ))}

      {/* Spinning Main Rotor Mast & 4 Long Blades */}
      <mesh position={[0, 1.38, -0.1]}>
        <cylinderGeometry args={[0.14, 0.18, 0.72, 10]} />
        <meshStandardMaterial color="#18181b" metalness={0.85} roughness={0.3} />
      </mesh>
      <group ref={mainRotorRef} position={[0, 1.72, -0.1]}>
        {[0, Math.PI / 2].map((ang, i) => (
          <mesh key={i} rotation={[0, ang, 0]}>
            <boxGeometry args={[9.4, 0.05, 0.34]} />
            <meshStandardMaterial color="#18181b" metalness={0.5} roughness={0.4} />
          </mesh>
        ))}
        {/* Semi-transparent Motion Blur Rotor Disc */}
        <mesh rotation={[-Math.PI / 2, 0, 0]}>
          <circleGeometry args={[4.6, 28]} />
          <meshBasicMaterial color="#94a3b8" transparent opacity={0.14} side={THREE.DoubleSide} depthWrite={false} />
        </mesh>
      </group>

      {/* Spinning Tail Rotor */}
      <group ref={tailRotorRef} position={[0.26, 0.95, 6.2]}>
        <mesh>
          <boxGeometry args={[0.04, 1.55, 0.14]} />
          <meshStandardMaterial color="#18181b" />
        </mesh>
        <mesh rotation={[Math.PI / 2, 0, 0]}>
          <boxGeometry args={[0.04, 1.55, 0.14]} />
          <meshStandardMaterial color="#18181b" />
        </mesh>
      </group>

      {/* Red Anti-Collision Beacon + Nose Spotlight */}
      <mesh position={[0, 1.72, 6.1]}>
        <sphereGeometry args={[0.14, 10, 10]} />
        <meshStandardMaterial
          ref={beaconMatRef}
          color="#ef4444"
          emissive="#ef4444"
          emissiveIntensity={3.2}
          toneMapped={false}
        />
      </mesh>
      <mesh position={[0, -0.45, -2.35]}>
        <sphereGeometry args={[0.16, 10, 10]} />
        <meshStandardMaterial color="#fffbeb" emissive="#fef08a" emissiveIntensity={3.0} toneMapped={false} />
      </mesh>
    </group>
  );
}

/**
 * 城市天空动态飞行系统（高度 Y = 65~95m，每隔 15~25 秒交替派遣写实民航客机与城市巡逻直升机飞越城市上空）
 */
export function SkyTraffic() {
  const plans = useMemo<FlightPlan[]>(
    () => [
      {
        type: 'airliner',
        start: [-220, 88, -120],
        end: [240, 92, 110],
        speed: 32,
        intervalSec: 18,
        initialDelaySec: 1.5
      },
      {
        type: 'helicopter',
        start: [180, 68, 95],
        end: [-190, 72, -85],
        speed: 19,
        intervalSec: 21,
        initialDelaySec: 11
      },
      {
        type: 'airliner',
        start: [210, 82, -160],
        end: [-220, 86, 140],
        speed: 35,
        intervalSec: 24,
        initialDelaySec: 22
      }
    ],
    []
  );

  return (
    <group>
      {plans.map((plan, idx) =>
        plan.type === 'airliner' ? (
          <CommercialAirliner key={`sky-${idx}`} plan={plan} />
        ) : (
          <PatrolHelicopter key={`sky-${idx}`} plan={plan} />
        )
      )}
    </group>
  );
}
