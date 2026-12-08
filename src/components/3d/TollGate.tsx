import React, { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { CuboidCollider, CylinderCollider, RigidBody } from '@react-three/rapier';
import * as THREE from 'three';
import type { TollGateConfig } from '../../config/levelsConfig';
import { useGameStore } from '../../store/useGameStore';
import { vehicleRuntime } from '../../utils/vehicleRuntime';
import { soundFX, voiceGuide } from '../../utils/voiceGuide';
import { CartoonCharacterMesh } from './ProceduralModels';

/**
 * 写实高速与停车场收费站（钢结构龙门架、玻璃岗亭、ETC 自动扣费抬杆与人工取卡抬杆）
 */
export function TollGate({ gate }: { gate: TollGateConfig }) {
  const isOpened = useGameStore((s) => !!s.tollGatesOpened[gate.id]);
  const armPivotRef = useRef<THREE.Group>(null);
  const armAngleRef = useRef(0);
  const etcTriggeredRef = useRef(false);

  useFrame((_, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    const targetAngle = isOpened ? Math.PI / 2 : 0;
    armAngleRef.current = THREE.MathUtils.damp(armAngleRef.current, targetAngle, 6, dt);
    if (armPivotRef.current) {
      armPivotRef.current.rotation.z = armAngleRef.current;
    }

    const state = useGameStore.getState();
    if (state.screen !== 'playing') return;

    const pos =
      state.playerControlMode === 'walking' ? vehicleRuntime.playerCharPos : vehicleRuntime.position;
    const dist = Math.hypot(pos.x - gate.position[0], pos.z - gate.position[2]);
    const dy = Math.abs(pos.y - gate.position[1]);

    if (isOpened) {
      if (
        state.activeInteraction?.type === 'toll_manual' &&
        state.activeInteraction.gateId === gate.id
      ) {
        state.setActiveInteraction(null);
      }
      return;
    }

    if (dy > 2.5) return;

    if (gate.mode === 'etc') {
      if (dist < 8.2 && !etcTriggeredRef.current) {
        etcTriggeredRef.current = true;
        const paid = state.spendCoins(gate.fee);
        state.openTollGate(gate.id);
        soundFX.playEtcBeep();
        soundFX.playGateRaise();
        if (paid) {
          state.showToast(`💳 ETC 自动扣费 -${gate.fee} 金币，栏杆已抬起！`);
          voiceGuide.speak('嘀！ETC 自动扣费成功，栏杆抬起，欢迎通行！');
        } else {
          state.showToast('💳 爱心儿童 ETC 免单放行！');
          voiceGuide.speak('嘀！小小驾驶家爱心通道放行，快通过吧！');
        }
      }
    } else {
      if (dist < 6.8) {
        if (
          state.activeInteraction?.type !== 'toll_manual' ||
          state.activeInteraction.gateId !== gate.id
        ) {
          state.setActiveInteraction({
            type: 'toll_manual',
            gateId: gate.id,
            fee: gate.fee,
            label: gate.label
          });
        }
      } else if (
        state.activeInteraction?.type === 'toll_manual' &&
        state.activeInteraction.gateId === gate.id
      ) {
        state.setActiveInteraction(null);
      }
    }
  });

  const isEtc = gate.mode === 'etc';
  const accentColor = isEtc ? '#0284c7' : '#d97706';

  return (
    <group position={gate.position} rotation={[0, gate.rotationY, 0]}>
      {/* Concrete Island & Modern Glass Toll Booth */}
      <RigidBody type="fixed" colliders="cuboid">
        <group position={[-3.35, 0, 0]}>
          <mesh position={[0, 0.22, 0]} receiveShadow>
            <boxGeometry args={[2.3, 0.44, 4.4]} />
            <meshStandardMaterial color="#64748b" roughness={0.85} />
          </mesh>
          <mesh position={[0, 1.55, 0]} castShadow receiveShadow>
            <boxGeometry args={[1.95, 2.4, 2.5]} />
            <meshStandardMaterial color="#e2e8f0" metalness={0.35} roughness={0.4} />
          </mesh>
          {/* Dark Reflective Booth Window */}
          <mesh position={[0.99, 1.75, 0]} rotation={[0, Math.PI / 2, 0]}>
            <planeGeometry args={[1.7, 1.05]} />
            <meshPhysicalMaterial color="#0f172a" metalness={0.4} roughness={0.08} clearcoat={1} />
          </mesh>
          <mesh position={[0, 2.86, 0]} castShadow>
            <boxGeometry args={[2.3, 0.26, 2.9]} />
            <meshStandardMaterial color={accentColor} metalness={0.4} roughness={0.35} />
          </mesh>
        </group>
      </RigidBody>

      {/* Ticket Booth Operator with Solid Collider (Zero Clipping!) */}
      <RigidBody
        type="fixed"
        position={[-2.15, 0.05, 0.85]}
        rotation={[0, -Math.PI / 2, 0]}
        colliders={false}
      >
        <CylinderCollider args={[0.92, 0.44]} position={[0, 0.92, 0]} />
        <CartoonCharacterMesh
          mode={isOpened ? 'wave' : 'idle'}
          variant="worker_man"
          holdingItem={!isEtc && isOpened ? 'ticket' : 'none'}
          scale={0.95}
        />
      </RigidBody>

      {/* Right Steel Gantry Column */}
      <RigidBody type="fixed" colliders="cuboid">
        <mesh position={[3.15, 2.0, 0]} castShadow>
          <boxGeometry args={[0.62, 4.0, 0.72]} />
          <meshStandardMaterial color="#475569" metalness={0.6} roughness={0.38} />
        </mesh>
      </RigidBody>

      {/* Brushed Steel Overhead Canopy */}
      <mesh position={[0, 4.1, 0]} castShadow>
        <boxGeometry args={[8.8, 0.88, 2.3]} />
        <meshStandardMaterial color="#1e293b" metalness={0.55} roughness={0.35} />
      </mesh>
      {/* Overhead LED Lane Signboard */}
      <mesh position={[0, 4.1, 1.17]}>
        <boxGeometry args={[5.4, 0.46, 0.06]} />
        <meshStandardMaterial
          color={isOpened ? '#22c55e' : accentColor}
          emissive={isOpened ? '#22c55e' : accentColor}
          emissiveIntensity={1.6}
        />
      </mesh>

      {/* Hydraulic Boom Barrier Box + Striped Arm */}
      <mesh position={[-2.15, 0.65, 0]} castShadow>
        <boxGeometry args={[0.45, 1.25, 0.45]} />
        <meshStandardMaterial color="#f59e0b" metalness={0.45} roughness={0.35} />
      </mesh>
      <group ref={armPivotRef} position={[-2.1, 1.05, 0]}>
        <mesh position={[2.45, 0, 0]} castShadow>
          <boxGeometry args={[4.9, 0.14, 0.12]} />
          <meshStandardMaterial color="#dc2626" roughness={0.35} />
        </mesh>
        {[-1.6, -0.4, 0.8, 2.0].map((x, idx) => (
          <mesh key={idx} position={[2.45 + x, 0, 0]}>
            <boxGeometry args={[0.45, 0.15, 0.13]} />
            <meshStandardMaterial color="#f8fafc" />
          </mesh>
        ))}
      </group>

      {!isOpened && (
        <RigidBody type="fixed" colliders={false}>
          <CuboidCollider args={[2.5, 1.1, 0.35]} position={[0.3, 1.1, 0]} />
        </RigidBody>
      )}

      {!isEtc && !isOpened && (
        <mesh position={[0, 0.035, 3.4]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[4.2, 4.4]} />
          <meshStandardMaterial
            color="#eab308"
            emissive="#eab308"
            emissiveIntensity={0.45}
            transparent
            opacity={0.42}
          />
        </mesh>
      )}
    </group>
  );
}
