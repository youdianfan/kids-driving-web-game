import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import {
  BallCollider,
  CuboidCollider,
  RigidBody,
  useRapier,
  type RapierRigidBody
} from '@react-three/rapier';
import * as THREE from 'three';
import { getLevelById } from '../../config/levelsConfig';
import { PAINT_OPTIONS, VEHICLES_CONFIG } from '../../config/vehiclesConfig';
import { SPEED_LIMIT_CONFIGS, useGameStore } from '../../store/useGameStore';
import { stopAllAudioAndReset } from '../../utils/AudioManager';
import { carAudio } from '../../utils/CarAudio';
import { vehicleRuntime } from '../../utils/vehicleRuntime';
import { soundFX, voiceGuide } from '../../utils/voiceGuide';
import { CartoonCraneMesh, CartoonVehicleMesh, VEHICLE_GLB_SPECS } from './ProceduralModels';

const tmpQuat = new THREE.Quaternion();
const tmpEuler = new THREE.Euler(0, 0, 0, 'YXZ');
const tmpForward = new THREE.Vector3();
const tmpForward3D = new THREE.Vector3();
const tmpSlopeForward = new THREE.Vector3();
const tmpGroundNormal = new THREE.Vector3(0, 1, 0);
const tmpRight = new THREE.Vector3();

/**
 * 倒车时地面投射的动态弯曲引导线（儿童辅助模式）
 */
function GroundReverseGuide({
  visible,
  steerAngleRef,
  halfLength
}: {
  visible: boolean;
  steerAngleRef: React.MutableRefObject<number>;
  halfLength: number;
}) {
  const leftDotsRef = useRef<(THREE.Mesh | null)[]>([]);
  const rightDotsRef = useRef<(THREE.Mesh | null)[]>([]);

  useFrame(() => {
    if (!visible) return;
    const steer = steerAngleRef.current;
    for (let i = 0; i < 8; i++) {
      const dist = halfLength + 0.6 + i * 0.72;
      const curveX = -steer * dist * dist * 0.16;
      const leftMesh = leftDotsRef.current[i];
      const rightMesh = rightDotsRef.current[i];
      if (leftMesh) {
        leftMesh.position.set(-0.85 + curveX, 0.08, dist);
      }
      if (rightMesh) {
        rightMesh.position.set(0.85 + curveX, 0.08, dist);
      }
    }
  });

  if (!visible) return null;

  return (
    <group>
      {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => {
        const color = i < 2 ? '#ef4444' : i < 5 ? '#facc15' : '#22c55e';
        return (
          <React.Fragment key={i}>
            <mesh
              ref={(el) => {
                leftDotsRef.current[i] = el;
              }}
              rotation={[-Math.PI / 2, 0, 0]}
            >
              <planeGeometry args={[0.18, 0.45]} />
              <meshBasicMaterial color={color} transparent opacity={0.85} />
            </mesh>
            <mesh
              ref={(el) => {
                rightDotsRef.current[i] = el;
              }}
              rotation={[-Math.PI / 2, 0, 0]}
            >
              <planeGeometry args={[0.18, 0.45]} />
              <meshBasicMaterial color={color} transparent opacity={0.85} />
            </mesh>
          </React.Fragment>
        );
      })}
    </group>
  );
}

export function PlayerVehicle() {
  const { rapier, world } = useRapier();
  const bodyRef = useRef<RapierRigidBody>(null);
  const currentLevelId = useGameStore((s) => s.currentLevelId);
  const selectedVehicle = useGameStore((s) => s.selectedVehicle);
  const selectedPaint = useGameStore((s) => s.selectedPaint);
  const selectedRoofDeco = useGameStore((s) => s.selectedRoofDeco);
  const selectedDashToy = useGameStore((s) => s.selectedDashToy);
  const gear = useGameStore((s) => s.gear);
  const cameraMode = useGameStore((s) => s.cameraMode);
  const kidsAssistMode = useGameStore((s) => s.kidsAssistMode);
  const craneRescueActive = useGameStore((s) => s.craneRescueActive);
  const craneRescueNonce = useGameStore((s) => s.craneRescueNonce);
  const levelResetNonce = useGameStore((s) => s.levelResetNonce);
  const isLevelLoading = useGameStore((s) => s.isLevelLoading);
  const alphabetChallengeActive = useGameStore((s) => s.alphabetChallengeActive);
  const serviceAreaPhase = useGameStore((s) => s.serviceAreaPhase);
  const wipersActive = useGameStore((s) => s.wipersActive);
  const headlightMode = useGameStore((s) => s.headlightMode);
  const playerControlMode = useGameStore((s) => s.playerControlMode);
  const turnSignal = useGameStore((s) => s.turnSignal);

  const level = useMemo(() => getLevelById(currentLevelId), [currentLevelId]);
  const vehicleId = selectedVehicle ?? level.vehicleId;
  const config = VEHICLES_CONFIG[vehicleId];

  // Dynamic safe drivable envelope for the current level (prevents runaway driving on outer grass lawn!)
  const playableBounds = useMemo(() => {
    let minX = Math.min(level.spawnPosition[0], level.parkingSlot.position[0]) - 14;
    let maxX = Math.max(level.spawnPosition[0], level.parkingSlot.position[0]) + 14;
    let minZ = Math.min(level.spawnPosition[2], level.parkingSlot.position[2]) - 28;
    let maxZ = Math.max(level.spawnPosition[2], level.parkingSlot.position[2]) + 28;

    const expand = (x: number, z: number, padX = 14, padZ = 18) => {
      minX = Math.min(minX, x - padX);
      maxX = Math.max(maxX, x + padX);
      minZ = Math.min(minZ, z - padZ);
      maxZ = Math.max(maxZ, z + padZ);
    };

    level.checkpoints.forEach((cp) => expand(cp.position[0], cp.position[2], 14, 18));
    level.energyStations.forEach((st) => expand(st.position[0], st.position[2], 22, 24));
    level.serviceAreas.forEach((sa) => expand(sa.position[0], sa.position[2], 46, 54));

    if (level.theme === 'roundabout') {
      minX = Math.min(minX, -22);
      maxX = Math.max(maxX, 29);
    } else if (level.theme === 'intersection') {
      minX = Math.min(minX, -28);
      maxX = Math.max(maxX, 28);
    } else if (level.theme === 'mountain') {
      minX = Math.min(minX, -34);
      maxX = Math.max(maxX, 34);
    } else if (level.theme === 'multistory' || level.theme === 'elevator_tower') {
      minX = Math.min(minX, -26);
      maxX = Math.max(maxX, 26);
      minZ = Math.min(minZ, -46);
    } else if (level.theme === 'underground' || level.theme === 'skyscraper') {
      minX = Math.min(minX, -24);
      maxX = Math.max(maxX, 24);
    }

    return { minX, maxX, minZ, maxZ };
  }, [level]);

  const paintObj = useMemo(() => {
    if (selectedPaint === 'level_default') {
      if (level.defaultPaintId) {
        return PAINT_OPTIONS.find((p) => p.id === level.defaultPaintId);
      }
      return undefined;
    }
    return PAINT_OPTIONS.find((p) => p.id === selectedPaint);
  }, [selectedPaint, level.defaultPaintId]);

  const bodyColor = paintObj ? paintObj.color : level.vehicleColor || config.defaultColor;
  const stripeColor = paintObj?.stripeColor;
  const roofDeco =
    selectedRoofDeco !== 'none' ? selectedRoofDeco : level.defaultRoofDeco ?? 'none';

  const steerAngleRef = useRef(0);
  const wheelSpinRef = useRef(0);
  const currentSpeedMsRef = useRef(0);
  const keysRef = useRef<Record<string, boolean>>({});
  const triggeredZonesRef = useRef<Set<string>>(new Set());
  const bumpedIdsRef = useRef<Map<string, number>>(new Map());
  const redLightWarnedRef = useRef(false);
  const lowFuelWarnedRef = useRef(false);
  const lastPedWarnRef = useRef(0);
  const lastOffRoadRescueRef = useRef(0);
  const brakeReverseHoldRef = useRef(0);
  const lastParkHintRef = useRef(0);
  const lastHudSyncRef = useRef(0);
  const craneTimerRef = useRef(0);
  const craneStartPosRef = useRef(new THREE.Vector3());
  const craneEndPosRef = useRef(new THREE.Vector3());
  const craneTargetYawRef = useRef(0);
  const lastHandledRescueNonceRef = useRef(craneRescueNonce);

  // Permanently mounted twin SpotLight refs & targets (NEVER conditionally unmounted — prevents WebGL shader compilation stall!)
  const leftSpotRef = useRef<THREE.SpotLight>(null);
  const rightSpotRef = useRef<THREE.SpotLight>(null);
  const leftSpotTarget = useMemo(() => new THREE.Object3D(), []);
  const rightSpotTarget = useMemo(() => new THREE.Object3D(), []);

  useEffect(() => {
    if (leftSpotRef.current) {
      leftSpotRef.current.target = leftSpotTarget;
    }
    if (rightSpotRef.current) {
      rightSpotRef.current.target = rightSpotTarget;
    }
    leftSpotTarget.updateMatrixWorld();
    rightSpotTarget.updateMatrixWorld();
  }, [leftSpotTarget, rightSpotTarget, headlightMode, vehicleId, roofDeco]);

  // Guarantee 100% silence & clean oscillator teardown whenever PlayerVehicle unmounts (returning to menu or switching levels)
  useEffect(() => {
    return () => {
      stopAllAudioAndReset();
    };
  }, []);

  // Layer 1 Anti-Fall Physics Warm-Up Lock: Keep car kinematic for first 320ms while static terrain colliders settle!
  const [physicsUnlocked, setPhysicsUnlocked] = useState(false);

  useEffect(() => {
    setPhysicsUnlocked(false);
    const t = setTimeout(() => {
      setPhysicsUnlocked(true);
    }, 320);
    return () => clearTimeout(t);
  }, [level.id, levelResetNonce]);

  // Keyboard support for PC players
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      soundFX.unlock();
      carAudio.unlock();
      const k = e.key.toLowerCase();
      keysRef.current[k] = true;
      const store = useGameStore.getState();
      if (store.playerControlMode === 'walking' || store.alphabetChallengeActive || store.isLevelLoading) return;
      if (k === 'h') soundFX.playHorn(true);
      else if (k === 'c') store.cycleCameraMode();
      else if (k === 'v') store.toggleRearView();
      else if (k === 't') store.toggleCruiseControl();
      else if (k === 'u') store.toggleWipers();
      else if (k === 'l') {
        store.cycleHeadlightMode();
        const m = useGameStore.getState().headlightMode;
        store.showToast(
          m === 'high' ? '🔵 远光灯已开启 (45m 强光)' : m === 'low' ? '🟢 近光灯已开启 (18m 照明)' : '车灯已关闭'
        );
      } else if (k === 'f') {
        if (store.elevatorPhase === 'selecting_floor' || store.elevatorPhase === 'moving') {
          store.showToast('🛗 电梯运行期间请留在车内，到达楼层后再下车哦！');
        } else if (vehicleRuntime.speedKmh < 3.5 && !store.levelCompleted) {
          soundFX.playCarDoor(true);
          store.exitVehicle();
          store.showToast('🚶 已下车！左摇杆或 WASD 自由步行探索，靠近车门按 F /【上车】返回');
        } else if (!store.levelCompleted) {
          store.showToast('请先刹停车辆（车速 < 3 km/h）再下车！');
        }
      } else if (k === 'q') store.setTurnSignal(store.turnSignal === 'left' ? 'off' : 'left');
      else if (k === 'e') store.setTurnSignal(store.turnSignal === 'right' ? 'off' : 'right');
      else if (k === 'x') store.setTurnSignal(store.turnSignal === 'hazard' ? 'off' : 'hazard');
      else if (k === 'p' || k === '1') {
        store.setGear('P');
        soundFX.playGearShift();
      } else if (k === 'r' || k === '2') {
        store.setGear('R');
        soundFX.playGearShift();
      } else if (k === '3') {
        store.setGear('D');
        soundFX.playGearShift();
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      keysRef.current[e.key.toLowerCase()] = false;
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, []);

  // Reset vehicle position cleanly at elevated safe height (y >= 0.85) on level change or restart — NEVER falls through ground!
  useEffect(() => {
    const rb = bodyRef.current;
    const [sx, sy, sz] = level.spawnPosition;
    const safeSpawnY = Math.max(0.85, sy);
    vehicleRuntime.position.set(sx, safeSpawnY, sz);
    vehicleRuntime.yaw = level.spawnYaw;
    vehicleRuntime.lastSafePosition.set(sx, safeSpawnY, sz);
    vehicleRuntime.lastSafeYaw = level.spawnYaw;
    vehicleRuntime.speedKmh = 0;
    vehicleRuntime.steerAngle = 0;
    vehicleRuntime.cameraOrbitAzimuth = 0;
    vehicleRuntime.resetOrbitFlag = true;
    currentSpeedMsRef.current = 0;
    triggeredZonesRef.current.clear();
    bumpedIdsRef.current.clear();
    redLightWarnedRef.current = false;
    lowFuelWarnedRef.current = false;
    lastHandledRescueNonceRef.current = useGameStore.getState().craneRescueNonce;

    if (rb) {
      rb.setTranslation({ x: sx, y: safeSpawnY, z: sz }, true);
      const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, level.spawnYaw, 0));
      rb.setRotation({ x: q.x, y: q.y, z: q.z, w: q.w }, true);
      rb.setLinvel({ x: 0, y: 0, z: 0 }, true);
      rb.setAngvel({ x: 0, y: 0, z: 0 }, true);
    }
  }, [level, levelResetNonce]);

  // Announce ultra-crisp <2s driving start voice ONCE right after loading & ABC learning finish!
  const introSpokenKeyRef = useRef('');
  useEffect(() => {
    if (isLevelLoading || alphabetChallengeActive) return;
    const key = `${level.id}-${levelResetNonce}`;
    if (introSpokenKeyRef.current === key) return;
    introSpokenKeyRef.current = key;
    const shortStartVoice =
      level.theme === 'elevator_tower'
        ? '出发吧！请开进前方汽车电梯！'
        : level.parkingSlot.type === 'reverse'
          ? '出发吧！前方车位请倒车入库！'
          : level.parkingSlot.type === 'parallel'
            ? '出发吧！前方车位请侧方停车！'
            : '出发吧！请开进前方停车位！';
    const t = setTimeout(() => {
      const st = useGameStore.getState();
      if (st.screen === 'playing' && !st.isLevelLoading && !st.alphabetChallengeActive) {
        voiceGuide.speak(shortStartVoice, !st.isLearningModeEnabled);
      }
    }, 280);
    return () => clearTimeout(t);
  }, [level, levelResetNonce, isLevelLoading, alphabetChallengeActive]);

  // Strictly manual cartoon crane rescue: ONLY runs when player clicks the top-right 【小吊车】 button!
  useEffect(() => {
    const state = useGameStore.getState();
    if (
      !state.craneRescueActive ||
      craneRescueNonce === 0 ||
      craneRescueNonce === lastHandledRescueNonceRef.current
    ) {
      return;
    }
    lastHandledRescueNonceRef.current = craneRescueNonce;
    const rb = bodyRef.current;
    craneTimerRef.current = 0.001;
    if (rb) {
      const p = rb.translation();
      craneStartPosRef.current.set(p.x, p.y, p.z);
    } else {
      craneStartPosRef.current.copy(vehicleRuntime.position);
    }
    craneEndPosRef.current.copy(vehicleRuntime.lastSafePosition);
    craneTargetYawRef.current = vehicleRuntime.lastSafeYaw;
    soundFX.playCraneLift();
    voiceGuide.speak('小吊车来帮忙啦！稳稳把小汽车放回安全车道上哦！', true);
  }, [craneRescueNonce]);

  useFrame((_, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    const rb = bodyRef.current;
    if (!rb) return;

    const state = useGameStore.getState();
    if (state.screen !== 'playing') {
      carAudio.silence();
      soundFX.silenceEngine();
      return;
    }

    // 1. Handle Cartoon Crane Rescue Animation
    if (state.craneRescueActive) {
      craneTimerRef.current += dt;
      const duration = 1.65;
      const t = Math.min(1, craneTimerRef.current / duration);
      // Smooth arc upward and back to safe road
      const x = THREE.MathUtils.lerp(craneStartPosRef.current.x, craneEndPosRef.current.x, t);
      const z = THREE.MathUtils.lerp(craneStartPosRef.current.z, craneEndPosRef.current.z, t);
      const baseY = THREE.MathUtils.lerp(craneStartPosRef.current.y, craneEndPosRef.current.y, t);
      const arcY = baseY + Math.sin(t * Math.PI) * 4.5 + 0.35;
      const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, craneTargetYawRef.current, 0));

      rb.setTranslation({ x, y: arcY, z }, true);
      rb.setRotation({ x: q.x, y: q.y, z: q.z, w: q.w }, true);
      rb.setLinvel({ x: 0, y: 0, z: 0 }, true);
      rb.setAngvel({ x: 0, y: 0, z: 0 }, true);

      vehicleRuntime.position.set(x, arcY, z);
      vehicleRuntime.yaw = craneTargetYawRef.current;
      vehicleRuntime.speedKmh = 0;
      currentSpeedMsRef.current = 0;

      if (t >= 1) {
        state.setCraneRescueActive(false);
        state.showToast('🏗️ 小吊车已安全复位！');
      }
      return;
    }

    // Read pose
    const pos = rb.translation();
    const rot = rb.rotation();

    // Layer 3 Real-Time Underground Self-Healing Guard: If vehicle EVER drops below y = -0.5, silently restore to safe road!
    if (!Number.isFinite(pos.y) || pos.y < -0.5) {
      const [sx, sy, sz] = level.spawnPosition;
      const safeY = Math.max(0.85, sy);
      const safeQ = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, level.spawnYaw, 0));
      rb.setTranslation({ x: sx, y: safeY, z: sz }, true);
      rb.setRotation({ x: safeQ.x, y: safeQ.y, z: safeQ.z, w: safeQ.w }, true);
      rb.setLinvel({ x: 0, y: 0, z: 0 }, true);
      rb.setAngvel({ x: 0, y: 0, z: 0 }, true);
      vehicleRuntime.position.set(sx, safeY, sz);
      vehicleRuntime.yaw = level.spawnYaw;
      vehicleRuntime.speedKmh = 0;
      currentSpeedMsRef.current = 0;
      return;
    }

    // Layer 4 Off-Road Grass Lawn Auto-Stop & Safe-Lane Return Guard:
    // If vehicle somehow escapes past road boundaries onto the outer grass lawn, halt immediately & return to nearest safe road checkpoint!
    if (
      pos.x < playableBounds.minX ||
      pos.x > playableBounds.maxX ||
      pos.z < playableBounds.minZ ||
      pos.z > playableBounds.maxZ
    ) {
      const safePos = vehicleRuntime.lastSafePosition;
      const safeY = Math.max(0.85, safePos.y);
      const safeYaw = vehicleRuntime.lastSafeYaw;
      const safeQ = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, safeYaw, 0));
      rb.setTranslation({ x: safePos.x, y: safeY, z: safePos.z }, true);
      rb.setRotation({ x: safeQ.x, y: safeQ.y, z: safeQ.z, w: safeQ.w }, true);
      rb.setLinvel({ x: 0, y: 0, z: 0 }, true);
      rb.setAngvel({ x: 0, y: 0, z: 0 }, true);
      vehicleRuntime.position.set(safePos.x, safeY, safePos.z);
      vehicleRuntime.yaw = safeYaw;
      vehicleRuntime.speedKmh = 0;
      currentSpeedMsRef.current = 0;
      if (state.cruiseControl) state.setCruiseControl(false);
      const nowOffRoad = performance.now();
      if (nowOffRoad - lastOffRoadRescueRef.current > 2200) {
        lastOffRoadRescueRef.current = nowOffRoad;
        state.showToast('🌿 驶出公路草坪啦！已自动帮您稳稳回到安全车道！');
      }
      return;
    }

    tmpQuat.set(rot.x, rot.y, rot.z, rot.w);
    tmpEuler.setFromQuaternion(tmpQuat, 'YXZ');
    const yaw = tmpEuler.y;
    tmpForward.set(-Math.sin(yaw), 0, -Math.cos(yaw)).normalize();
    tmpForward3D.set(0, 0, -1).applyQuaternion(tmpQuat).normalize();
    tmpRight.set(Math.cos(yaw), 0, -Math.sin(yaw)).normalize();

    // Keep car cleanly locked at safe spawn height during 320ms physics warm-up or Loading Screen!
    if (!physicsUnlocked || state.isLevelLoading) {
      const [sx, sy, sz] = level.spawnPosition;
      const safeY = Math.max(0.85, sy);
      const safeQ = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, level.spawnYaw, 0));
      if (rb.isKinematic()) {
        rb.setNextKinematicTranslation({ x: sx, y: safeY, z: sz });
        rb.setNextKinematicRotation({ x: safeQ.x, y: safeQ.y, z: safeQ.z, w: safeQ.w });
      } else {
        rb.setTranslation({ x: sx, y: safeY, z: sz }, true);
        rb.setRotation({ x: safeQ.x, y: safeQ.y, z: safeQ.z, w: safeQ.w }, true);
        rb.setLinvel({ x: 0, y: 0, z: 0 }, true);
        rb.setAngvel({ x: 0, y: 0, z: 0 }, true);
      }
      vehicleRuntime.position.set(sx, safeY, sz);
      vehicleRuntime.yaw = level.spawnYaw;
      vehicleRuntime.forward.set(-Math.sin(level.spawnYaw), 0, -Math.cos(level.spawnYaw));
      vehicleRuntime.right.set(Math.cos(level.spawnYaw), 0, -Math.sin(level.spawnYaw));
      vehicleRuntime.speedKmh = 0;
      currentSpeedMsRef.current = 0;
      carAudio.silence();
      soundFX.silenceEngine();
      return;
    }

    // Pause driving when completed or driver is out in service area (No automatic crane rescue — strictly manual button!)
    if (state.playerControlMode === 'walking') {
      const lv = rb.linvel();
      rb.setLinvel({ x: 0, y: Math.min(0, lv.y), z: 0 }, true);
      rb.setAngvel({ x: 0, y: 0, z: 0 }, true);
      vehicleRuntime.position.set(pos.x, pos.y, pos.z);
      vehicleRuntime.yaw = yaw;
      vehicleRuntime.forward.copy(tmpForward);
      vehicleRuntime.right.copy(tmpRight);
      vehicleRuntime.speedKmh = 0;
      currentSpeedMsRef.current = 0;
      carAudio.silence();
      soundFX.silenceEngine();
      return;
    }

    // Lock car completely at starting point while Loading Screen or ABC Learning Challenge is active!
    if (state.alphabetChallengeActive || state.isLevelLoading) {
      const lv = rb.linvel();
      rb.setLinvel({ x: 0, y: Math.min(0, lv.y), z: 0 }, true);
      rb.setAngvel({ x: 0, y: 0, z: 0 }, true);
      vehicleRuntime.position.set(pos.x, pos.y, pos.z);
      vehicleRuntime.yaw = yaw;
      vehicleRuntime.forward.copy(tmpForward);
      vehicleRuntime.right.copy(tmpRight);
      vehicleRuntime.speedKmh = 0;
      currentSpeedMsRef.current = 0;
      carAudio.silence();
      soundFX.silenceEngine();
      return;
    }

    // Lock & smoothly ride with the Multi-Floor Car Elevator Cabin during floor selection & vertical ascent!
    if (
      vehicleRuntime.elevator.active &&
      (state.elevatorPhase === 'selecting_floor' || state.elevatorPhase === 'moving')
    ) {
      const targetRideY = vehicleRuntime.elevator.cabinY + 0.04;
      const climbVelY = state.elevatorPhase === 'moving' ? vehicleRuntime.elevator.cabinVelY : 0;
      // Keep car firmly planted & jitter-free on the kinematic elevator floor!
      if (state.elevatorPhase === 'moving' || Math.abs(pos.y - targetRideY) > 0.14) {
        rb.setTranslation({ x: pos.x, y: targetRideY, z: pos.z }, true);
      }
      rb.setLinvel({ x: 0, y: climbVelY, z: 0 }, true);
      rb.setAngvel({ x: 0, y: 0, z: 0 }, true);
      vehicleRuntime.position.set(pos.x, targetRideY, pos.z);
      vehicleRuntime.yaw = yaw;
      vehicleRuntime.forward.copy(tmpForward);
      vehicleRuntime.right.copy(tmpRight);
      vehicleRuntime.speedKmh = 0;
      currentSpeedMsRef.current = 0;
      carAudio.update(0, 0, config.energyType === 'electric', true);
      return;
    }

    const drivingLocked = state.levelCompleted || serviceAreaPhase !== 'idle';

    // Combine touch HUD + keyboard inputs
    const keys = keysRef.current;
    let keySteer = 0;
    if (keys['a'] || keys['arrowleft']) keySteer -= 1;
    if (keys['d'] || keys['arrowright']) keySteer += 1;
    const steerInput = keySteer !== 0 ? keySteer : state.steering;

    // Realistic P / R / D Gear + Dedicated Brake & Throttle Pedals (with Kids Assist 1-Pedal Reverse Compatibility!)
    // Turn signals are strictly manual via HUD buttons / Q & E — steering NEVER touches turnSignal!
    const throttleInput = Math.max(state.throttle, keys['w'] || keys['arrowup'] ? 1 : 0);
    const brakeInput = Math.max(state.brake, keys['s'] || keys['arrowdown'] ? 1 : 0);
    const handbrakeInput = keys[' '] ? 1 : 0;

    // Auto-cancel cruise control if player hits brake or leaves D gear
    if ((brakeInput > 0.1 || handbrakeInput > 0.1 || state.gear !== 'D') && state.cruiseControl) {
      state.setCruiseControl(false);
    }

    // One-touch Turtle Cruise Control (15 km/h = 4.17 m/s)
    const distToParking = Math.hypot(
      pos.x - level.parkingSlot.position[0],
      pos.z - level.parkingSlot.position[2]
    );
    let cruiseTargetMs = 0;
    if (state.cruiseControl && !drivingLocked && state.gear === 'D') {
      cruiseTargetMs = distToParking < 10 ? 2.1 : 4.17;
      if (distToParking < 3.5) {
        state.setCruiseControl(false);
        voiceGuide.speak('马上到车位啦！自动巡航已自动减速停下！');
      }
    }

    const energyMultiplier = state.fuel <= 1 ? 0.32 : 1;
    const speedSpec = SPEED_LIMIT_CONFIGS[state.speedLimitMode];
    const octane95CapMult = Date.now() < state.turboBoostUntil ? 1.15 : 1.0;
    const maxForwardMs = (speedSpec.maxKmh / 3.6) * energyMultiplier * octane95CapMult;
    const maxReverseMs = (speedSpec.reverseMaxKmh / 3.6) * energyMultiplier;

    // Sample exact road/ramp surface normal directly beneath vehicle for true 3D slope-tangent drive (ZERO 4 km/h uphill/downhill lock!)
    const groundRay = new rapier.Ray({ x: pos.x, y: pos.y + 0.65, z: pos.z }, { x: 0, y: -1, z: 0 });
    const groundHit = world.castRayAndGetNormal(
      groundRay,
      1.85,
      true,
      rapier.QueryFilterFlags.EXCLUDE_SENSORS
    );
    const onGround = Boolean(groundHit && groundHit.normal && groundHit.normal.y > 0.45);
    if (onGround && groundHit?.normal) {
      tmpGroundNormal.set(groundHit.normal.x, groundHit.normal.y, groundHit.normal.z).normalize();
    } else {
      tmpGroundNormal.set(0, 1, 0);
    }
    // Project horizontal vehicle heading onto exact ground/ramp tangent plane!
    const dotFN = tmpForward.dot(tmpGroundNormal);
    tmpSlopeForward.copy(tmpForward).addScaledVector(tmpGroundNormal, -dotFN).normalize();
    const slopePitchRad = Math.asin(THREE.MathUtils.clamp(tmpSlopeForward.y, -0.5, 0.5));

    const linvel = rb.linvel();
    const rapierSlopeSpeedMs =
      linvel.x * tmpSlopeForward.x + linvel.y * tmpSlopeForward.y + linvel.z * tmpSlopeForward.z;
    let currentForwardMs = currentSpeedMsRef.current;
    // Only snap down speed on genuine hard obstacle drops, NEVER strip speed from ramp incline contact!
    if (Math.abs(rapierSlopeSpeedMs - currentForwardMs) > 2.2) {
      currentForwardMs = THREE.MathUtils.lerp(currentForwardMs, rapierSlopeSpeedMs, 0.35);
    }
    let targetSpeedMs = currentForwardMs;

    if (drivingLocked || handbrakeInput > 0.1 || state.gear === 'P') {
      // P gear locks wheels solidly to prevent rolling!
      targetSpeedMs = THREE.MathUtils.damp(currentForwardMs, 0, 26, dt);
      brakeReverseHoldRef.current = 0;
      if (state.gear === 'P' && throttleInput > 0.2 && !drivingLocked) {
        const nowP = performance.now();
        if (nowP - lastParkHintRef.current > 2400) {
          lastParkHintRef.current = nowP;
          state.showToast('🅿️ 当前为 P 驻车挡，请先切换到 D 前进或 R 倒车挡！');
        }
      }
    } else if (brakeInput > 0.05) {
      // Dedicated Brake Pedal: smoothly brakes to full stop in ANY gear (weather-aware wet/snow tire grip!)
      if (Math.abs(currentForwardMs) > 0.35) {
        const grip = vehicleRuntime.weatherGripFactor || 1.0;
        const decel = 25 * grip * brakeInput * dt;
        targetSpeedMs =
          currentForwardMs > 0
            ? Math.max(0, currentForwardMs - decel)
            : Math.min(0, currentForwardMs + decel);
        brakeReverseHoldRef.current = 0;
      } else {
        targetSpeedMs = 0;
        // Kids Assist One-Pedal Reverse Compatibility: holding red pedal past full stop in D shifts to R & reverses!
        if (state.kidsAssistMode && state.gear === 'D') {
          brakeReverseHoldRef.current += dt;
          if (brakeReverseHoldRef.current > 0.35) {
            state.setGear('R');
            soundFX.playGearShift();
            const revAccel = config.acceleration * 0.85 * brakeInput;
            targetSpeedMs = THREE.MathUtils.clamp(currentForwardMs - revAccel * dt, -maxReverseMs, 0);
          }
        } else if (state.kidsAssistMode && state.gear === 'R' && brakeReverseHoldRef.current > 0.35) {
          const revAccel = config.acceleration * 0.85 * brakeInput;
          targetSpeedMs = THREE.MathUtils.clamp(currentForwardMs - revAccel * dt, -maxReverseMs, 0);
        }
      }
    } else if (throttleInput > 0.05) {
      brakeReverseHoldRef.current = 0;
      if (state.gear === 'R') {
        // R Gear + Throttle Pedal -> smooth reverse drive!
        if (currentForwardMs > 0.35) {
          targetSpeedMs = Math.max(0, currentForwardMs - 24 * throttleInput * dt);
        } else {
          const revAccel = config.acceleration * 0.92 * throttleInput;
          targetSpeedMs = THREE.MathUtils.clamp(currentForwardMs - revAccel * dt, -maxReverseMs, 0);
        }
      } else {
        // D Gear + Throttle Pedal -> smooth progressive forward acceleration + true 3D uphill gravity compensation!
        if (currentForwardMs < -0.35) {
          targetSpeedMs = Math.min(0, currentForwardMs + 24 * throttleInput * dt);
        } else {
          const speedKmhNow = Math.abs(currentForwardMs) * 3.6;
          // Automatic uphill gravity compensation: cancels g * sin(pitch) when pitch > 3° (0.052 rad) so climbs reach 35~60 km/h effortlessly!
          const climbingPitch = Math.max(0, slopePitchRad);
          const gravityCompAccel = climbingPitch > 0.052 ? 20.0 * Math.sin(climbingPitch) * 1.15 : 0;
          const octane95Boost = Date.now() < state.turboBoostUntil ? 1.2 : 1.0;
          const curveFactor = speedKmhNow < 12 ? 0.52 : speedKmhNow < 35 ? 0.64 : 0.56;
          const accel =
            config.acceleration *
              speedSpec.accelMult *
              curveFactor *
              octane95Boost *
              throttleInput +
            gravityCompAccel * throttleInput;
          targetSpeedMs = THREE.MathUtils.clamp(currentForwardMs + accel * dt, 0, maxForwardMs);
        }
      }
    } else if (state.cruiseControl && cruiseTargetMs > 0) {
      brakeReverseHoldRef.current = 0;
      targetSpeedMs = THREE.MathUtils.damp(currentForwardMs, cruiseTargetMs, 4.5, dt);
    } else {
      brakeReverseHoldRef.current = 0;
      targetSpeedMs = THREE.MathUtils.damp(currentForwardMs, 0, 1.9, dt);
    }

    // 7-Ray Surface-Normal-Aware Bumper Anti-Penetration Guard:
    // Uses castRayAndGetNormal and IGNORES all drivable roads/uphill/downhill ramps (hit.normal.y > 0.45),
    // while solidly stopping the car at vertical walls, pillars, trees, guardrails & AI vehicles!
    if (Math.abs(targetSpeedMs) > 0.1) {
      const moveSign = targetSpeedMs > 0 ? 1 : -1;
      const dirX = tmpSlopeForward.x * moveSign;
      const dirY = tmpSlopeForward.y * moveSign + 0.08;
      const dirZ = tmpSlopeForward.z * moveSign;
      const dirLen = Math.hypot(dirX, dirY, dirZ) || 1;
      const ndx = dirX / dirLen;
      const ndy = dirY / dirLen;
      const ndz = dirZ / dirLen;
      const bumperOffset = config.length * 0.5 + 0.06;
      const rayMaxDist = Math.min(1.6, 0.34 + Math.abs(targetSpeedMs) * dt * 2.1);
      const lateralOffsets = [
        -config.width * 0.46,
        -config.width * 0.3,
        -config.width * 0.15,
        0,
        config.width * 0.15,
        config.width * 0.3,
        config.width * 0.46
      ];

      let blocked = false;
      for (const lat of lateralOffsets) {
        const rayOrigin = {
          x: pos.x + tmpSlopeForward.x * moveSign * bumperOffset + tmpRight.x * lat,
          y: pos.y + 0.88 + Math.max(0, tmpSlopeForward.y * moveSign * bumperOffset),
          z: pos.z + tmpSlopeForward.z * moveSign * bumperOffset + tmpRight.z * lat
        };
        const ray = new rapier.Ray(rayOrigin, { x: ndx, y: ndy, z: ndz });
        const hit = world.castRayAndGetNormal(
          ray,
          rayMaxDist,
          true,
          rapier.QueryFilterFlags.EXCLUDE_SENSORS
        );
        // CRITICAL: Ignore drivable slopes/ramps/ground (normal.y > 0.45) — ONLY block steep vertical obstacles!
        if (
          hit &&
          hit.timeOfImpact >= 0 &&
          hit.timeOfImpact < rayMaxDist &&
          Math.abs(hit.normal.y) <= 0.45
        ) {
          blocked = true;
          break;
        }
      }
      if (blocked) {
        targetSpeedMs = -moveSign * Math.min(1.4, Math.abs(currentForwardMs) * 0.22);
      }
    }

    // Dedicated OBB Pedestrian Anti-Penetration Shield (blocks front, rear, and angled approaches with zero pass-through!)
    if (vehicleRuntime.pedestrianPositions.size > 0) {
      const pedHalfW = config.width * 0.5 + 0.56;
      const pedHalfL = config.length * 0.5 + 0.62;
      let hitPedestrian = false;
      let pushSign = 0;

      vehicleRuntime.pedestrianPositions.forEach((ped) => {
        if (Math.abs(ped.y - pos.y) > 2.2) return;
        const dx = ped.x - pos.x;
        const dz = ped.z - pos.z;
        const localRight = dx * tmpRight.x + dz * tmpRight.z;
        const localFwd = dx * tmpForward.x + dz * tmpForward.z;
        if (Math.abs(localRight) < pedHalfW && Math.abs(localFwd) < pedHalfL) {
          // Moving toward the pedestrian along vehicle heading?
          if ((localFwd > 0 && targetSpeedMs > 0) || (localFwd < 0 && targetSpeedMs < 0)) {
            hitPedestrian = true;
            pushSign = localFwd >= 0 ? -1 : 1;
          }
        }
      });

      if (hitPedestrian) {
        targetSpeedMs = pushSign * Math.max(0.8, Math.min(1.8, Math.abs(currentForwardMs) * 0.28));
        const nowWarn = performance.now();
        if (nowWarn - lastPedWarnRef.current > 3200) {
          lastPedWarnRef.current = nowWarn;
          soundFX.playHorn(true);
          state.showToast('🚸 请注意礼让行人，车辆已自动防撞拦截！');
        }
      }
    }

    // Smooth front-wheel steering visual (±32° = ±0.558 rad) + speed-sensitive physical turning
    const targetVisualSteer = -steerInput * ((32 * Math.PI) / 180);
    steerAngleRef.current = THREE.MathUtils.damp(steerAngleRef.current, targetVisualSteer, 12, dt);

    const speedMag = Math.abs(targetSpeedMs);
    let angVelY = 0;
    if (speedMag > 0.12 && !drivingLocked) {
      const moveSign = targetSpeedMs >= 0 ? 1 : -1;
      const lowSpeedRamp = THREE.MathUtils.clamp(speedMag / 3.2, 0.28, 1.0);
      // Dampen turn sensitivity smoothly above 45 km/h so 120 km/h highway driving feels solid like GTA
      const highSpeedStability = THREE.MathUtils.clamp(1.18 - (speedMag * 3.6) / 165, 0.42, 1.0);
      angVelY = -steerInput * config.turnRate * moveSign * lowSpeedRamp * highSpeedStability;
    }

    // Kids Assist Mode: gentle auto-alignment inside parking slot when angle < 15° & slow
    if (state.kidsAssistMode && !drivingLocked && distToParking < 3.6 && speedMag < 2.2) {
      const desiredYaw = level.parkingSlot.targetYaw;
      let diff = Math.atan2(Math.sin(desiredYaw - yaw), Math.cos(desiredYaw - yaw));
      if (level.parkingSlot.type === 'parallel' && Math.abs(diff) > Math.PI / 2) {
        const flipped = desiredYaw + Math.PI;
        diff = Math.atan2(Math.sin(flipped - yaw), Math.cos(flipped - yaw));
      }
      if (Math.abs(diff) < (15 * Math.PI) / 180 && Math.abs(steerInput) < 0.15) {
        angVelY += diff * 2.5;
      }
    }

    // Allow natural ramp pitch while preventing rollover on Z (roll)
    const stabilizeX = -tmpEuler.x * 2.2;
    const stabilizeZ = -tmpEuler.z * 8.5;

    // Apply true 3D slope-tangent velocity so uphill climbs & downhill descents NEVER stall at 4 km/h!
    const slopeVelX = (onGround ? tmpSlopeForward.x : tmpForward.x) * targetSpeedMs;
    const slopeVelZ = (onGround ? tmpSlopeForward.z : tmpForward.z) * targetSpeedMs;
    const slopeVelY = onGround
      ? tmpSlopeForward.y * targetSpeedMs - (Math.abs(slopePitchRad) > 0.03 ? 0.32 : 0.15)
      : linvel.y;

    rb.setLinvel(
      {
        x: slopeVelX,
        y: slopeVelY,
        z: slopeVelZ
      },
      true
    );
    rb.setAngvel({ x: stabilizeX, y: angVelY, z: stabilizeZ }, true);

    // Spin wheels visually
    wheelSpinRef.current -= (targetSpeedMs / Math.max(0.25, config.wheelRadius)) * dt;
    currentSpeedMsRef.current = targetSpeedMs;

    // Update shared runtime pose
    vehicleRuntime.position.set(pos.x, pos.y, pos.z);
    vehicleRuntime.quaternion.copy(tmpQuat);
    vehicleRuntime.yaw = yaw;
    vehicleRuntime.speedKmh = Math.abs(targetSpeedMs) * 3.6;
    vehicleRuntime.signedSpeedMs = targetSpeedMs;
    vehicleRuntime.steerAngle = steerAngleRef.current;
    vehicleRuntime.forward.copy(tmpForward);
    vehicleRuntime.right.copy(tmpRight);
    vehicleRuntime.bumpShake = THREE.MathUtils.damp(vehicleRuntime.bumpShake, 0, 8, dt);

    // Update nearest safe checkpoint for crane rescue
    for (const cp of level.checkpoints) {
      const d = Math.hypot(pos.x - cp.position[0], pos.z - cp.position[2]);
      if (d < 8 && Math.abs(pos.y - cp.position[1]) < 3) {
        vehicleRuntime.lastSafePosition.set(cp.position[0], cp.position[1], cp.position[2]);
        vehicleRuntime.lastSafeYaw = cp.yaw;
      }
    }

    // Speed bumps check
    const now = performance.now();
    for (const bump of level.speedBumps) {
      const dx = Math.abs(pos.x - bump.position[0]);
      const dz = Math.abs(pos.z - bump.position[2]);
      const dy = Math.abs(pos.y - bump.position[1]);
      if (dx < bump.width * 0.5 && dz < 1.1 && dy < 1.6 && speedMag > 0.8) {
        const lastHit = bumpedIdsRef.current.get(bump.id) ?? 0;
        if (now - lastHit > 2500) {
          bumpedIdsRef.current.set(bump.id, now);
          soundFX.playSpeedBump();
          vehicleRuntime.bumpShake = (1 - config.bumpDamping * 0.65) * 0.25;
          if (vehicleRuntime.speedKmh <= 22) {
            state.addCoins(5);
            soundFX.playCoin();
            state.showToast('🐢 减速带慢行奖励 +5 金币！');
          } else {
            state.showToast('⚠️ 过减速带慢一点更稳哦！');
          }
        }
      }
    }

    // Red light violation gentle educational hint (Level 2)
    for (const tl of level.trafficLights) {
      if (
        state.trafficLightState === 'red' &&
        pos.z < tl.stopLineZ &&
        pos.z > tl.stopLineZ - 5 &&
        Math.abs(pos.x) < 7 &&
        speedMag > 1.5
      ) {
        if (!redLightWarnedRef.current) {
          redLightWarnedRef.current = true;
          voiceGuide.speak('哎呀，现在是红灯哦！记住红灯停、绿灯行，下次我们一起等绿灯亮了再走吧！', true);
          state.showToast('🚦 红灯停、绿灯行，注意交通规则哦！');
        }
      }
    }

    // Voice trigger zones (immediately interrupt older intro voice if player drives fast!)
    for (const vz of level.voiceTriggers) {
      if (triggeredZonesRef.current.has(vz.id)) continue;
      const d = Math.hypot(pos.x - vz.position[0], pos.z - vz.position[2]);
      if (d < vz.radius) {
        triggeredZonesRef.current.add(vz.id);
        voiceGuide.speak(vz.text, true);
      }
    }

    // Charity coin balloons pickup (spawned when coins < 20, or always collectible when visible)
    if (state.coins < 20) {
      for (const b of level.charityBalloons) {
        if (state.collectedBalloons[b.id]) continue;
        const d = Math.hypot(pos.x - b.position[0], pos.z - b.position[2]);
        if (d < 2.6) {
          state.collectBalloon(b.id, 15);
          soundFX.playCoin();
          state.showToast('🎈 拾取公益金币气球 +15 金币！');
        }
      }
    }

    // Warm low-frequency filtered engine / silent EV audio (only reacts to throttle & speed, NEVER revs on brake!)
    carAudio.update(
      vehicleRuntime.speedKmh,
      throttleInput,
      config.energyType === 'electric',
      state.gear === 'P'
    );

    // Sync HUD telemetry at ~12Hz
    if (now - lastHudSyncRef.current > 85) {
      lastHudSyncRef.current = now;
      state.setSpeedKmh(Math.round(vehicleRuntime.speedKmh));
      if (speedMag > 0.6 && !drivingLocked) {
        state.drainFuel(config.energyDrainRate * 0.085);
        state.drainEnergy(0.04);
      }
      if (state.fuel < 15 && !lowFuelWarnedRef.current) {
        lowFuelWarnedRef.current = true;
        voiceGuide.speak(
          config.energyType === 'electric'
            ? '小电车电量偏低啦，记得去绿色充电站充充电哦！'
            : '小汽车油量不多啦，路过加油站可以去加满油哦！'
        );
      }
    }
  });

  const isCockpitView = cameraMode === 'cockpit';
  const safeInitialSpawn: [number, number, number] = [
    level.spawnPosition[0],
    Math.max(0.85, level.spawnPosition[1]),
    level.spawnPosition[2]
  ];
  const isKinematicWarmup = !physicsUnlocked || isLevelLoading;

  // Permanently mounted headlight SpotLight parameters (toggling only updates uniforms — 0ms instant response, ZERO shader recompilation!)
  const headlightSpecKey = roofDeco === 'police_light' ? 'police' : config.id;
  const [hlFx, hlFy, hlFz] = VEHICLE_GLB_SPECS[headlightSpecKey].frontSignal;
  const hlX = Math.max(0.58, hlFx * 0.88);
  const hlY = Math.max(0.54, hlFy + 0.04);
  const hlZ = hlFz - 0.1;
  const isHighBeam = headlightMode === 'high';
  const isLowBeam = headlightMode === 'low';
  const spotColor = isHighBeam ? '#ffffff' : '#fff6e0';
  // During LevelLoadingScreen pre-compile, keep a tiny non-zero warm-up intensity if off; once playing, strictly 0 / 18 / 45
  const spotIntensity = isHighBeam ? 45 : isLowBeam ? 18 : isLevelLoading ? 0.001 : 0;
  const spotDistance = isHighBeam ? 55 : 22;
  const spotAngle = isHighBeam ? 0.36 : 0.48;
  const spotPenumbra = isHighBeam ? 0.75 : 0.85;
  const spotTargetDist = isHighBeam ? 42 : 14;
  const spotTargetY = isHighBeam ? 0.6 : 0.0;

  return (
    <RigidBody
      ref={bodyRef}
      type={isKinematicWarmup ? 'kinematicPosition' : 'dynamic'}
      position={safeInitialSpawn}
      rotation={[0, level.spawnYaw, 0]}
      mass={2.2}
      linearDamping={0.12}
      angularDamping={4.5}
      colliders={false}
      ccd
    >
      {/* Permanently Mounted Twin Headlight SpotLights (ALWAYS mounted from Frame 1, castShadow={false}, intensity=0 when off!) */}
      <primitive
        object={leftSpotTarget}
        position={[-hlX * 1.05, spotTargetY, hlZ - spotTargetDist]}
      />
      <primitive
        object={rightSpotTarget}
        position={[hlX * 1.05, spotTargetY, hlZ - spotTargetDist]}
      />
      <spotLight
        ref={leftSpotRef}
        position={[-hlX, hlY, hlZ]}
        color={spotColor}
        intensity={spotIntensity}
        distance={spotDistance}
        angle={spotAngle}
        penumbra={spotPenumbra}
        decay={1.0}
        castShadow={false}
      />
      <spotLight
        ref={rightSpotRef}
        position={[hlX, hlY, hlZ]}
        color={spotColor}
        intensity={spotIntensity}
        distance={spotDistance}
        angle={spotAngle}
        penumbra={spotPenumbra}
        decay={1.0}
        castShadow={false}
      />
      {/* 4 Smooth Round Wheel-Contact BallColliders (bottom at -0.02 -> tires kiss asphalt & glide effortlessly up ramps/crests with ZERO snag!) */}
      {[
        [-config.width * 0.39, 0.42, -config.length * 0.35],
        [config.width * 0.39, 0.42, -config.length * 0.35],
        [-config.width * 0.39, 0.42, config.length * 0.35],
        [config.width * 0.39, 0.42, config.length * 0.35]
      ].map(([wx, wy, wz], idx) => (
        <BallCollider
          key={`wc-${idx}`}
          args={[0.44]}
          position={[wx, wy, wz]}
          friction={0.0}
          restitution={0.05}
        />
      ))}
      {/* High-Clearance Anti-Tunnel Chassis Bumper Collider (Bottom at y = 0.42m >= 0.38m -> ZERO ramp belly scraping!) */}
      <CuboidCollider
        args={[config.width * 0.46, 0.38, config.length * 0.45]}
        position={[0, 0.8, 0]}
        friction={0.0}
        restitution={kidsAssistMode ? 0.25 : 0.08}
      />

      <CartoonVehicleMesh
        config={config}
        bodyColor={bodyColor}
        stripeColor={stripeColor}
        roofDeco={roofDeco}
        dashToy={selectedDashToy}
        steerAngleRef={steerAngleRef}
        wheelSpinRef={wheelSpinRef}
        isReversing={gear === 'R'}
        isCockpitView={isCockpitView}
        hideDriver={serviceAreaPhase !== 'idle' || playerControlMode === 'walking'}
        wipersActive={wipersActive}
        headlightMode={headlightMode}
        turnSignal={turnSignal}
      />

      {/* Kids Assist Reverse Ground Projection Guide */}
      <GroundReverseGuide
        visible={kidsAssistMode && gear === 'R'}
        steerAngleRef={steerAngleRef}
        halfLength={config.length * 0.5}
      />

      {/* Cartoon Rescue Crane Hook */}
      <CartoonCraneMesh visible={craneRescueActive} />
    </RigidBody>
  );
}
