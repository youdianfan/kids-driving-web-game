import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import { CapsuleCollider, RigidBody, type RapierRigidBody } from '@react-three/rapier';
import * as THREE from 'three';
import { useGameStore } from '../../store/useGameStore';
import { vehicleRuntime } from '../../utils/vehicleRuntime';
import { soundFX } from '../../utils/voiceGuide';
import { CartoonCharacterMesh } from './ProceduralModels';

const walkKeys = {
  up: false,
  down: false,
  left: false,
  right: false,
  sprint: false
};

/**
 * 自由上下车与第三人称步行探索角色控制器（全 100 关通用）：
 * - 复用高精度现代写实 Mixamo 骨骼人物 + 锁定 X/Z 倾倒旋转的 Rapier 动态胶囊体碰撞体（防穿墙、全地形贴地行走）
 * - 支持 Canvas 360° 虚拟摇杆 + 键盘 WASD/Shift/Space 混合操控，原生动捕 Idle / Walk / Run 步速严格同步无滑步
 * - 自动向 vehicleRuntime.crosswalkPedestrians 注册自身坐标，路上所有 AI 汽车/公交/摩托/自行车遇到步行玩家自动提前礼让刹停
 * - 在玩家停放车辆左侧驾驶门旁渲染绿色脉冲交互光环，靠近 3.5m 即可一键上车继续驾驶
 */
export function PlayerCharacterController() {
  const playerControlMode = useGameStore((s) => s.playerControlMode);
  const rbRef = useRef<RapierRigidBody>(null);
  const visualRef = useRef<THREE.Group>(null);
  const doorBeaconRef = useRef<THREE.Group>(null);
  const lastJumpNonceRef = useRef(0);
  const movingRef = useRef(false);
  const [isMoving, setIsMoving] = useState(false);
  const [animSpeed, setAnimSpeed] = useState(1.4);
  const lastSpeedSyncRef = useRef(0);
  const visualYawRef = useRef(0);

  const spawnNearDriverDoor = useMemo(() => {
    if (playerControlMode !== 'walking') {
      return [0, -50, 0] as [number, number, number];
    }
    const car = vehicleRuntime.position;
    const right = vehicleRuntime.right;
    const fwd = vehicleRuntime.forward;
    // Spawn cleanly beside left driver's door (local [-1.6, 0, 0.1])
    const sx = car.x - right.x * 1.65 - fwd.x * 0.1;
    const sy = car.y + 0.35;
    const sz = car.z - right.z * 1.65 - fwd.z * 0.1;
    vehicleRuntime.playerCharPos.set(sx, car.y, sz);
    vehicleRuntime.playerCharYaw = vehicleRuntime.yaw;
    vehicleRuntime.distToPlayerCar = 1.65;
    vehicleRuntime.canEnterCar = true;
    return [sx, sy, sz] as [number, number, number];
  }, [playerControlMode]);

  // Keyboard support for walking exploration (WASD/Arrows + Shift sprint + Space jump + F enter car)
  useEffect(() => {
    if (playerControlMode !== 'walking') {
      vehicleRuntime.crosswalkPedestrians.delete('player-walker');
      vehicleRuntime.pedestrianPositions.delete('player-walker');
      vehicleRuntime.walkInput.x = 0;
      vehicleRuntime.walkInput.y = 0;
      vehicleRuntime.walkInput.sprint = false;
      return;
    }

    lastJumpNonceRef.current = vehicleRuntime.walkInput.jumpNonce;

    const onKeyDown = (e: KeyboardEvent) => {
      if (useGameStore.getState().playerControlMode !== 'walking') return;
      const k = e.key.toLowerCase();
      if (k === 'w' || e.key === 'ArrowUp') walkKeys.up = true;
      if (k === 's' || e.key === 'ArrowDown') walkKeys.down = true;
      if (k === 'a' || e.key === 'ArrowLeft') walkKeys.left = true;
      if (k === 'd' || e.key === 'ArrowRight') walkKeys.right = true;
      if (e.key === 'Shift') walkKeys.sprint = true;
      if (e.code === 'Space') {
        vehicleRuntime.walkInput.jumpNonce += 1;
      }
      if (k === 'f') {
        if (vehicleRuntime.canEnterCar) {
          soundFX.playCarDoor(false);
          useGameStore.getState().enterVehicle();
          useGameStore.getState().showToast('🚗 已回到驾驶座，继续出发吧！');
        } else {
          useGameStore
            .getState()
            .showToast(`请靠近车辆左侧车门再上车（当前距车辆 ${Math.round(vehicleRuntime.distToPlayerCar)}m）`);
        }
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (k === 'w' || e.key === 'ArrowUp') walkKeys.up = false;
      if (k === 's' || e.key === 'ArrowDown') walkKeys.down = false;
      if (k === 'a' || e.key === 'ArrowLeft') walkKeys.left = false;
      if (k === 'd' || e.key === 'ArrowRight') walkKeys.right = false;
      if (e.key === 'Shift') walkKeys.sprint = false;
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      walkKeys.up = false;
      walkKeys.down = false;
      walkKeys.left = false;
      walkKeys.right = false;
      walkKeys.sprint = false;
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      vehicleRuntime.crosswalkPedestrians.delete('player-walker');
      vehicleRuntime.pedestrianPositions.delete('player-walker');
    };
  }, [playerControlMode]);

  useFrame(({ clock }, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    const state = useGameStore.getState();
    if (state.screen !== 'playing' || state.playerControlMode !== 'walking') return;

    const rb = rbRef.current;
    if (!rb) return;

    // Combine Canvas 360° virtual joystick with keyboard input
    const kbX = (walkKeys.right ? 1 : 0) - (walkKeys.left ? 1 : 0);
    const kbY = (walkKeys.up ? 1 : 0) - (walkKeys.down ? 1 : 0);
    let inX = vehicleRuntime.walkInput.x + kbX;
    let inY = vehicleRuntime.walkInput.y + kbY;
    const rawMag = Math.hypot(inX, inY);
    if (rawMag > 1) {
      inX /= rawMag;
      inY /= rawMag;
    }
    const inputMag = Math.min(1, rawMag);
    const isSprinting = vehicleRuntime.walkInput.sprint || walkKeys.sprint || inputMag > 0.92;

    // Camera-relative world movement direction (pushing UP walks where camera looks!)
    const camYaw = vehicleRuntime.yaw + vehicleRuntime.cameraOrbitAzimuth;
    const camFwdX = -Math.sin(camYaw);
    const camFwdZ = -Math.cos(camYaw);
    const camRightX = Math.cos(camYaw);
    const camRightZ = -Math.sin(camYaw);

    const worldMoveX = camRightX * inX + camFwdX * inY;
    const worldMoveZ = camRightZ * inX + camFwdZ * inY;

    const maxSpeed = isSprinting ? 6.4 : 3.3;
    const targetVx = worldMoveX * maxSpeed;
    const targetVz = worldMoveZ * maxSpeed;

    const linvel = rb.linvel();
    let nextVy = linvel.y;

    // Jump impulse when grounded
    if (vehicleRuntime.walkInput.jumpNonce !== lastJumpNonceRef.current) {
      lastJumpNonceRef.current = vehicleRuntime.walkInput.jumpNonce;
      if (Math.abs(linvel.y) < 0.35) {
        nextVy = 7.4;
        soundFX.playButtonClick();
      }
    }

    rb.setLinvel(
      {
        x: THREE.MathUtils.damp(linvel.x, targetVx, 14, dt),
        y: nextVy,
        z: THREE.MathUtils.damp(linvel.z, targetVz, 14, dt)
      },
      true
    );

    const pos = rb.translation();
    vehicleRuntime.playerCharPos.set(pos.x, pos.y, pos.z);

    // Fallback safety if somehow dropped below world
    if (pos.y < -12) {
      rb.setTranslation(
        {
          x: vehicleRuntime.position.x - vehicleRuntime.right.x * 1.65,
          y: vehicleRuntime.position.y + 0.6,
          z: vehicleRuntime.position.z - vehicleRuntime.right.z * 1.65
        },
        true
      );
      rb.setLinvel({ x: 0, y: 0, z: 0 }, true);
    }

    // Smooth visual rotation facing travel direction (CartoonCharacterMesh faces -Z)
    const horizSpeed = Math.hypot(linvel.x, linvel.z);
    if (inputMag > 0.08) {
      const targetYaw = Math.atan2(-worldMoveX, -worldMoveZ);
      let diff = targetYaw - visualYawRef.current;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      visualYawRef.current += diff * Math.min(1, dt * 12);
      vehicleRuntime.playerCharYaw = visualYawRef.current;
    }
    if (visualRef.current) {
      visualRef.current.rotation.y = visualYawRef.current;
    }

    // Sync Walk / Idle mocap state & speed-matched timeScale (zero foot sliding!)
    const nowMoving = horizSpeed > 0.35 || inputMag > 0.1;
    if (nowMoving !== movingRef.current) {
      movingRef.current = nowMoving;
      setIsMoving(nowMoving);
    }
    const nowMs = performance.now();
    if (nowMoving && nowMs - lastSpeedSyncRef.current > 120) {
      lastSpeedSyncRef.current = nowMs;
      setAnimSpeed(Math.max(1.0, Math.min(4.2, horizSpeed * 0.72)));
    }

    // Register walking player so ALL AI vehicles/buses/motorbikes/bikes yield cleanly!
    vehicleRuntime.crosswalkPedestrians.set('player-walker', { x: pos.x, y: pos.y, z: pos.z });
    vehicleRuntime.pedestrianPositions.set('player-walker', { x: pos.x, y: pos.y, z: pos.z });

    // Compute live distance to driver-side door for Enter-Car activation (3.5m radius)
    const car = vehicleRuntime.position;
    const doorX = car.x - vehicleRuntime.right.x * 1.35;
    const doorZ = car.z - vehicleRuntime.right.z * 1.35;
    const distToDoor = Math.hypot(pos.x - doorX, pos.y - car.y, pos.z - doorZ);
    vehicleRuntime.distToPlayerCar = distToDoor;
    vehicleRuntime.canEnterCar = distToDoor <= 3.5;

    // Animate green interaction beacon right beside driver's door
    if (doorBeaconRef.current) {
      doorBeaconRef.current.position.set(
        doorX,
        car.y + 1.9 + Math.sin(clock.getElapsedTime() * 4) * 0.16,
        doorZ
      );
      doorBeaconRef.current.rotation.y = clock.getElapsedTime() * 2.0;
    }
  });

  if (playerControlMode !== 'walking') return null;

  return (
    <group>
      {/* Dynamic Upright Human Capsule RigidBody (Locked X/Y/Z Physics Rotations) */}
      <RigidBody
        ref={rbRef}
        type="dynamic"
        position={spawnNearDriverDoor}
        lockRotations
        colliders={false}
        mass={1.0}
        linearDamping={0.4}
        ccd
      >
        <CapsuleCollider args={[0.42, 0.3]} position={[0, 0.74, 0]} friction={0.2} />
        <group ref={visualRef}>
          <CartoonCharacterMesh
            mode={isMoving ? 'walk' : 'idle'}
            variant="driver_man"
            moveSpeed={animSpeed}
            scale={0.98}
          />
        </group>
      </RigidBody>

      {/* Pulsing Green Driver-Door Interaction Beacon Guiding Player Back to Car */}
      <group ref={doorBeaconRef}>
        <mesh rotation={[Math.PI, 0, 0]}>
          <coneGeometry args={[0.26, 0.48, 8]} />
          <meshStandardMaterial color="#10b981" emissive="#34d399" emissiveIntensity={2.2} />
        </mesh>
        <mesh position={[0, 0.42, 0]}>
          <octahedronGeometry args={[0.22, 0]} />
          <meshStandardMaterial color="#6ee7b7" emissive="#10b981" emissiveIntensity={2.4} />
        </mesh>
      </group>
    </group>
  );
}
