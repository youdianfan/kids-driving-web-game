import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import { CylinderCollider, RigidBody, type RapierRigidBody } from '@react-three/rapier';
import * as THREE from 'three';
import type { LevelConfig } from '../../config/levelsConfig';
import { useGameStore } from '../../store/useGameStore';
import { vehicleRuntime } from '../../utils/vehicleRuntime';
import { BicycleNPC, type BicyclePath } from './BicycleNPC';
import { MotorbikeNPC, type MotorcyclePath } from './MotorbikeNPC';
import { CartoonCharacterMesh, type CartoonCharacterVariant } from './ProceduralModels';

const streetTargetQuat = new THREE.Quaternion();
const streetEuler = new THREE.Euler();

const PED_VARIANTS: CartoonCharacterVariant[] = [
  'casual_woman',
  'casual_man2',
  'driver_man',
  'worker_man'
];

const OUTFIT_TINTS = ['#e2e8f0', '#93c5fd', '#fca5a5', '#86efac', '#fde68a', '#c4b5fd'];

interface PedestrianPath {
  id: string;
  x: number;
  y: number;
  zStart: number;
  zEnd: number;
  speed: number;
  phase: number;
  respectsRedLight?: boolean;
  crosswalkZ?: number;
}

/**
 * 独立自主写实 3D 行人（完全按 delta 驱动、绝不随玩家停车静止；
 * 支持 Quaternion.slerp 平滑转身、原生 Mixamo 动捕 Walk <-> Idle 淡入淡出、斑马线红灯自动停步观察路况与实体圆柱防穿模）
 */
function WalkingPedestrian({ path }: { path: PedestrianPath }) {
  const rbRef = useRef<RapierRigidBody>(null);
  const progressRef = useRef(path.phase);
  const dirRef = useRef(1);
  const currentQuatRef = useRef(new THREE.Quaternion());
  const initRotRef = useRef(false);
  const stoppedRef = useRef(false);
  const [isStopped, setIsStopped] = useState(false);

  const initZ = THREE.MathUtils.lerp(path.zStart, path.zEnd, path.phase);

  useEffect(() => {
    vehicleRuntime.pedestrianPositions.set(path.id, { x: path.x, y: path.y, z: initZ });
    return () => {
      vehicleRuntime.pedestrianPositions.delete(path.id);
    };
  }, [path.id, path.x, path.y, initZ]);

  useFrame((_, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    const rb = rbRef.current;
    if (!rb) return;
    const state = useGameStore.getState();
    if (state.screen !== 'playing') return;

    const currentZ = THREE.MathUtils.lerp(path.zStart, path.zEnd, progressRef.current);
    const travelSign = (path.zEnd - path.zStart) * dirRef.current >= 0 ? 1 : -1;

    const pPos = vehicleRuntime.position;
    const latDist = Math.abs(pPos.x - path.x);
    const fwdDist = (pPos.z - currentZ) * travelSign;
    let shouldStop = latDist < 1.95 && fwdDist > -0.6 && fwdDist < 4.4;

    if (path.respectsRedLight && state.trafficLightState === 'red') {
      const cwZ = path.crosswalkZ ?? 0;
      const distToCw = (cwZ - currentZ) * travelSign;
      if (distToCw > 0.2 && distToCw < 4.0) {
        shouldStop = true;
      }
    }

    if (shouldStop !== stoppedRef.current) {
      stoppedRef.current = shouldStop;
      setIsStopped(shouldStop);
    }

    if (!shouldStop) {
      const span = Math.max(1, Math.abs(path.zEnd - path.zStart));
      progressRef.current += (dirRef.current * path.speed * dt) / span;
      if (progressRef.current >= 1) {
        progressRef.current = 1;
        dirRef.current = -1;
      } else if (progressRef.current <= 0) {
        progressRef.current = 0;
        dirRef.current = 1;
      }
    }

    const nextZ = THREE.MathUtils.lerp(path.zStart, path.zEnd, progressRef.current);
    rb.setNextKinematicTranslation({ x: path.x, y: path.y, z: nextZ });

    const movingNegZ = (path.zEnd - path.zStart) * dirRef.current < 0;
    streetEuler.set(0, movingNegZ ? 0 : Math.PI, 0);
    streetTargetQuat.setFromEuler(streetEuler);
    if (!initRotRef.current) {
      currentQuatRef.current.copy(streetTargetQuat);
      initRotRef.current = true;
    } else {
      currentQuatRef.current.slerp(streetTargetQuat, Math.min(1, dt * 6.5));
    }
    rb.setNextKinematicRotation({
      x: currentQuatRef.current.x,
      y: currentQuatRef.current.y,
      z: currentQuatRef.current.z,
      w: currentQuatRef.current.w
    });

    vehicleRuntime.pedestrianPositions.set(path.id, { x: path.x, y: path.y, z: nextZ });
  });

  const charCode = path.id.charCodeAt(path.id.length - 1);
  const variant = PED_VARIANTS[charCode % PED_VARIANTS.length];
  const outfitTint = OUTFIT_TINTS[charCode % OUTFIT_TINTS.length];

  return (
    <RigidBody
      ref={rbRef}
      type="kinematicPosition"
      position={[path.x, path.y, initZ]}
      colliders={false}
    >
      <CylinderCollider args={[0.92, 0.46]} position={[0, 0.92, 0]} />
      <CartoonCharacterMesh
        mode={isStopped ? 'idle' : 'walk'}
        variant={variant}
        outfitTint={outfitTint}
        moveSpeed={path.speed}
        scale={0.98}
      />
    </RigidBody>
  );
}

/**
 * 街道生态总成：原生动捕自然行走行人 + 精细校准自行车（BicycleNPC）+ 完整双轮全盔摩托车（MotorbikeNPC）
 */
export function StreetLife({ level }: { level: LevelConfig }) {
  const { pedestrians, bicycles, motorcycles } = useMemo(() => {
    const peds: PedestrianPath[] = [];
    const bikes: BicyclePath[] = [];
    const motos: MotorcyclePath[] = [];

    if (level.theme === 'town') {
      peds.push(
        { id: 't-p1', x: -10.8, y: 0.18, zStart: -96, zEnd: 96, speed: 1.5, phase: 0.15 },
        { id: 't-p2', x: -9.4, y: 0.18, zStart: 92, zEnd: -92, speed: 1.38, phase: 0.55 },
        { id: 't-p3', x: 10.8, y: 0.18, zStart: 18, zEnd: 56, speed: 1.45, phase: 0.3 },
        { id: 't-p4', x: 11.4, y: 0.18, zStart: 50, zEnd: 20, speed: 1.32, phase: 0.65 },
        { id: 't-p5', x: 10.8, y: 0.18, zStart: -45, zEnd: 15, speed: 1.42, phase: 0.4 }
      );
      bikes.push(
        {
          id: 't-b1',
          x: -6.85,
          y: 0.02,
          zStart: -104,
          zEnd: 104,
          speed: 4.8,
          frameColor: '#0ea5e9',
          variant: 'casual_woman',
          outfitTint: '#bae6fd',
          phase: 0.18
        },
        {
          id: 't-b2',
          x: -6.85,
          y: 0.02,
          zStart: -104,
          zEnd: 104,
          speed: 4.3,
          frameColor: '#ef4444',
          variant: 'driver_man',
          outfitTint: '#fecaca',
          phase: 0.62
        },
        {
          id: 't-b3',
          x: 6.85,
          y: 0.02,
          zStart: 104,
          zEnd: -50,
          speed: 4.5,
          frameColor: '#eab308',
          variant: 'worker_man',
          outfitTint: '#fef08a',
          phase: 0.12
        }
      );
      motos.push(
        {
          id: 't-m1',
          x: -1.75,
          y: 0.02,
          zStart: -105,
          zEnd: 105,
          speed: 13.5,
          bodyColor: '#dc2626',
          helmetColor: '#f8fafc',
          riderVariant: 'driver_man',
          outfitTint: '#1e293b',
          phase: 0.25
        },
        {
          id: 't-m2',
          x: -4.85,
          y: 0.02,
          zStart: -105,
          zEnd: 105,
          speed: 15.0,
          bodyColor: '#16a34a',
          helmetColor: '#111827',
          riderVariant: 'casual_man2',
          outfitTint: '#334155',
          phase: 0.72
        }
      );
    } else if (level.theme === 'intersection') {
      peds.push(
        {
          id: 'i-p1',
          x: -9.8,
          y: 0.02,
          zStart: -22,
          zEnd: 22,
          speed: 1.4,
          phase: 0.2,
          respectsRedLight: true,
          crosswalkZ: 0
        },
        {
          id: 'i-p2',
          x: -9.8,
          y: 0.02,
          zStart: -14,
          zEnd: -92,
          speed: 1.35,
          phase: 0.6
        },
        {
          id: 'i-p3',
          x: 10.6,
          y: 0.02,
          zStart: 22,
          zEnd: -22,
          speed: 1.45,
          phase: 0.45,
          respectsRedLight: true,
          crosswalkZ: 0
        }
      );
      bikes.push(
        {
          id: 'i-b1',
          x: -7.5,
          y: 0.02,
          zStart: -104,
          zEnd: 104,
          speed: 4.6,
          frameColor: '#10b981',
          variant: 'casual_woman',
          outfitTint: '#a7f3d0',
          phase: 0.25
        },
        {
          id: 'i-b2',
          x: -7.5,
          y: 0.02,
          zStart: -104,
          zEnd: 104,
          speed: 4.1,
          frameColor: '#f43f5e',
          variant: 'driver_man',
          outfitTint: '#e2e8f0',
          phase: 0.75
        }
      );
      motos.push({
        id: 'i-m1',
        x: -4.8,
        y: 0.02,
        zStart: -104,
        zEnd: 104,
        speed: 14.0,
        bodyColor: '#0ea5e9',
        helmetColor: '#f8fafc',
        riderVariant: 'driver_man',
        phase: 0.2
      });
    } else if (level.theme === 'roundabout') {
      peds.push(
        { id: 'r-p1', x: -9.5, y: 0.02, zStart: 22, zEnd: 90, speed: 1.38, phase: 0.3 },
        { id: 'r-p2', x: 9.5, y: 0.02, zStart: 22, zEnd: 90, speed: 1.5, phase: 0.7 }
      );
      bikes.push({
        id: 'r-b1',
        x: -6.9,
        y: 0.02,
        zStart: 96,
        zEnd: 18,
        speed: 4.4,
        frameColor: '#22c55e',
        variant: 'casual_woman',
        phase: 0.35
      });
      motos.push({
        id: 'r-m1',
        x: -1.8,
        y: 0.02,
        zStart: 18,
        zEnd: 98,
        speed: 12.5,
        bodyColor: '#f97316',
        helmetColor: '#111827',
        riderVariant: 'casual_man2',
        phase: 0.45
      });
    } else if (level.theme === 'highway') {
      peds.push({
        id: 'h-p1',
        x: 19.6,
        y: 0.12,
        zStart: -54,
        zEnd: -42,
        speed: 1.25,
        phase: 0.4
      });
      motos.push(
        {
          id: 'h-m1',
          x: -5.6,
          y: 0.02,
          zStart: -135,
          zEnd: 135,
          speed: 21.0,
          bodyColor: '#dc2626',
          helmetColor: '#111827',
          riderVariant: 'driver_man',
          phase: 0.2
        },
        {
          id: 'h-m2',
          x: -1.6,
          y: 0.02,
          zStart: -135,
          zEnd: 135,
          speed: 23.0,
          bodyColor: '#eab308',
          helmetColor: '#f8fafc',
          riderVariant: 'casual_man2',
          phase: 0.68
        }
      );
    } else if (level.theme === 'mountain') {
      peds.push({
        id: 'm-p1',
        x: 11.2,
        y: 0.02,
        zStart: 56,
        zEnd: 88,
        speed: 1.35,
        phase: 0.4
      });
    } else if (level.theme === 'skyscraper') {
      peds.push({
        id: 's-p1',
        x: 15.2,
        y: 12.12,
        zStart: -15,
        zEnd: -5,
        speed: 1.2,
        phase: 0.5
      });
    }

    return { pedestrians: peds, bicycles: bikes, motorcycles: motos };
  }, [level.theme]);

  return (
    <group>
      {pedestrians.map((p) => (
        <WalkingPedestrian key={p.id} path={p} />
      ))}
      {bicycles.map((b) => (
        <BicycleNPC key={b.id} path={b} />
      ))}
      {motorcycles.map((m) => (
        <MotorbikeNPC key={m.id} path={m} />
      ))}
    </group>
  );
}
