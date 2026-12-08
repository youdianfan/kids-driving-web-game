import React, { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { RigidBody } from '@react-three/rapier';
import * as THREE from 'three';
import type { ServiceAreaConfig } from '../../config/levelsConfig';
import { useGameStore } from '../../store/useGameStore';
import { vehicleRuntime } from '../../utils/vehicleRuntime';
import { CartoonCharacterMesh } from './ProceduralModels';

/**
 * 写实现代高速服务区玻璃幕墙餐厅 & 便利店（支持下车步行就餐与购买摆件）
 */
export function ServiceArea({ area }: { area: ServiceAreaConfig }) {
  const serviceAreaPhase = useGameStore((s) => s.serviceAreaPhase);
  const serviceAreaFoodItem = useGameStore((s) => s.serviceAreaFoodItem);
  const driverGroupRef = useRef<THREE.Group>(null);
  const phaseTimerRef = useRef(0);
  const lastPhaseRef = useRef(serviceAreaPhase);

  useFrame((_, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    const state = useGameStore.getState();
    if (state.screen !== 'playing') return;

    const pos =
      state.playerControlMode === 'walking' ? vehicleRuntime.playerCharPos : vehicleRuntime.position;
    const dist = Math.hypot(pos.x - area.position[0], pos.z - area.position[2]);
    const dy = Math.abs(pos.y - area.position[1]);

    if (dist < 6.2 && dy < 2.2) {
      if (
        state.activeInteraction?.type !== 'service_area' ||
        state.activeInteraction.areaId !== area.id
      ) {
        state.setActiveInteraction({
          type: 'service_area',
          areaId: area.id,
          label: area.label
        });
      }
    } else if (
      state.activeInteraction?.type === 'service_area' &&
      state.activeInteraction.areaId === area.id &&
      state.serviceAreaPhase === 'idle'
    ) {
      state.setActiveInteraction(null);
    }

    if (lastPhaseRef.current !== state.serviceAreaPhase) {
      lastPhaseRef.current = state.serviceAreaPhase;
      phaseTimerRef.current = 0;
    }

    if (state.serviceAreaPhase !== 'idle' && driverGroupRef.current) {
      phaseTimerRef.current += dt;
      if (state.serviceAreaPhase === 'walking_in') {
        const t = Math.min(1, phaseTimerRef.current / 1.4);
        driverGroupRef.current.position.set(THREE.MathUtils.lerp(0.6, 4.0, t), 0.05, 0);
        driverGroupRef.current.rotation.y = -Math.PI / 2;
        if (t >= 1) {
          state.setServiceAreaPhase('eating');
        }
      } else if (state.serviceAreaPhase === 'eating') {
        driverGroupRef.current.position.set(4.0, 0.05, 0);
        driverGroupRef.current.rotation.y = Math.PI / 2;
        if (phaseTimerRef.current >= 2.2) {
          state.setServiceAreaPhase('walking_out');
        }
      } else if (state.serviceAreaPhase === 'walking_out') {
        const t = Math.min(1, phaseTimerRef.current / 1.2);
        driverGroupRef.current.position.set(THREE.MathUtils.lerp(4.0, 0.6, t), 0.05, 0);
        driverGroupRef.current.rotation.y = Math.PI / 2;
        if (t >= 1) {
          state.setServiceAreaPhase('idle', null);
          state.showToast('😄 司机补给完成回到驾驶座啦！');
        }
      }
    }
  });

  const holdingItem =
    serviceAreaPhase === 'eating'
      ? serviceAreaFoodItem === 'juice'
        ? 'juice'
        : 'burger'
      : 'none';

  return (
    <group position={area.position} rotation={[0, area.rotationY, 0]}>
      {/* Marked Service Bay */}
      <mesh position={[0, 0.035, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[5.2, 7.6]} />
        <meshStandardMaterial
          color="#f43f5e"
          emissive="#e11d48"
          emissiveIntensity={0.28}
          transparent
          opacity={0.34}
        />
      </mesh>

      {/* Modern Glass-Front Highway Diner & Rest Plaza */}
      <RigidBody type="fixed" colliders="cuboid">
        <group position={[6.9, 0, 0]}>
          {/* Concrete Sidewalk Terrace */}
          <mesh position={[-1.4, 0.1, 0]} receiveShadow>
            <boxGeometry args={[7.4, 0.2, 10.2]} />
            <meshStandardMaterial color="#94a3b8" roughness={0.85} />
          </mesh>
          {/* Main Modern Timber & Steel Building */}
          <mesh position={[0, 2.3, 0]} castShadow receiveShadow>
            <boxGeometry args={[4.6, 4.4, 9.2]} />
            <meshStandardMaterial color="#334155" roughness={0.55} />
          </mesh>
          {/* Cantilevered Wood-Soffit Roof Overhang */}
          <mesh position={[-1.2, 4.65, 0]} castShadow>
            <boxGeometry args={[7.2, 0.42, 9.8]} />
            <meshStandardMaterial color="#1e293b" metalness={0.5} roughness={0.35} />
          </mesh>
          {/* Glowing Diner Neon Fascia */}
          <mesh position={[-4.75, 4.65, 0]}>
            <boxGeometry args={[0.14, 0.28, 9.4]} />
            <meshStandardMaterial color="#f97316" emissive="#fb923c" emissiveIntensity={1.6} />
          </mesh>
          {/* Warm Lit Panoramic Storefront Glass */}
          <mesh position={[-2.32, 1.9, 0]} rotation={[0, -Math.PI / 2, 0]}>
            <planeGeometry args={[7.8, 2.7]} />
            <meshPhysicalMaterial
              color="#fef3c7"
              emissive="#fde68a"
              emissiveIntensity={0.65}
              roughness={0.12}
              clearcoat={1}
            />
          </mesh>
        </group>
      </RigidBody>

      {/* Modern Outdoor Café Patio Table & Umbrella */}
      <group position={[3.9, 0.1, -1.6]}>
        <mesh position={[0, 0.65, 0]} castShadow>
          <cylinderGeometry args={[0.68, 0.68, 0.06, 18]} />
          <meshStandardMaterial color="#e2e8f0" roughness={0.35} />
        </mesh>
        <mesh position={[0, 0.32, 0]}>
          <cylinderGeometry args={[0.06, 0.1, 0.65, 8]} />
          <meshStandardMaterial color="#3f3f46" metalness={0.7} />
        </mesh>
        <mesh position={[0, 1.45, 0]}>
          <cylinderGeometry args={[0.04, 0.04, 1.8, 8]} />
          <meshStandardMaterial color="#52525b" metalness={0.8} />
        </mesh>
        <mesh position={[0, 2.35, 0]} castShadow>
          <coneGeometry args={[1.38, 0.45, 12]} />
          <meshStandardMaterial color="#b91c1c" roughness={0.75} />
        </mesh>
      </group>

      {serviceAreaPhase !== 'idle' && (
        <group ref={driverGroupRef} position={[1.0, 0.05, 0]}>
          <CartoonCharacterMesh
            mode={serviceAreaPhase === 'eating' ? 'eat' : 'walk'}
            shirtColor="#2563eb"
            hatColor="#0f172a"
            holdingItem={holdingItem}
            scale={0.95}
          />
        </group>
      )}
    </group>
  );
}
