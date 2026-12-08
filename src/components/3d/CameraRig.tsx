import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { getLevelById } from '../../config/levelsConfig';
import { useGameStore, type CameraZoomPreset } from '../../store/useGameStore';
import { vehicleRuntime } from '../../utils/vehicleRuntime';
import { soundFX } from '../../utils/voiceGuide';

const targetCamPos = new THREE.Vector3();
const targetLookAt = new THREE.Vector3();
const currentLookAt = new THREE.Vector3(0, 1, 20);

const MIN_DISTANCE = 2.2;
const MAX_DISTANCE = 160;
const MIN_POLAR = 0.05; // Nearly 90° vertical bird's-eye overhead
const MAX_POLAR = Math.PI * 0.56; // Ground-level + upward sky gaze (to view skyscrapers & passing aircraft!)

const PRESET_DISTANCES: Record<CameraZoomPreset, number> = {
  close: 3.4,
  normal: 9.5,
  overview: 52
};

/**
 * 360° 全自由视角摄像机：
 * - 支持任意水平 360° 旋转与 0.05..PI*0.56 垂直俯仰（可贴地仰望蓝天白云、摩天大楼顶部与飞过客机/直升机）
 * - 支持 2.2m（极近车轮/车漆/行人特写）至 160m（全城道路与停车场鸟瞰）无级缩放
 * - 支持鼠标滚轮、双指捏合（Pinch）无级缩放，以及双击空白处快速切换「特写近景 / 标准驾驶 / 全局鸟瞰」
 */
export function CameraRig() {
  const { camera, gl } = useThree();
  const currentLevelId = useGameStore((s) => s.currentLevelId);
  const cameraMode = useGameStore((s) => s.cameraMode);
  const cameraZoomPreset = useGameStore((s) => s.cameraZoomPreset);
  const cameraZoomPresetNonce = useGameStore((s) => s.cameraZoomPresetNonce);
  const level = useMemo(() => getLevelById(currentLevelId), [currentLevelId]);

  const isDraggingRef = useRef(false);
  const lastPointerRef = useRef({ x: 0, y: 0 });
  const activePointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const pinchLastDistRef = useRef<number | null>(null);
  const lastTapTimeRef = useRef(0);
  const drivingForwardTimerRef = useRef(0);

  // Continuous spherical orbit state: polar = angle from +Y zenith (0.05 = top-down, PI/2 = horizon, >PI/2 = looking UP!)
  const orbitPolarRef = useRef(1.18); // ~68° from zenith (~22° above horizon — natural GTA chase view)
  const targetDistanceRef = useRef(9.5);
  const smoothDistanceRef = useRef(9.5);

  // Sync preset clicks / double-clicks cleanly into continuous targetDistanceRef
  useEffect(() => {
    targetDistanceRef.current = PRESET_DISTANCES[cameraZoomPreset];
    if (cameraZoomPreset === 'overview') {
      orbitPolarRef.current = 0.52; // Nice high bird's-eye angle when switching to overview
    } else if (cameraZoomPreset === 'close') {
      orbitPolarRef.current = 1.28; // Low dramatic close-up angle
    } else {
      orbitPolarRef.current = 1.18;
    }
  }, [cameraZoomPreset, cameraZoomPresetNonce]);

  useEffect(() => {
    const dom = gl.domElement;

    const onPointerDown = (e: PointerEvent) => {
      soundFX.unlock();
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      activePointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

      if (activePointersRef.current.size === 1) {
        isDraggingRef.current = true;
        vehicleRuntime.userOrbiting = true;
        lastPointerRef.current = { x: e.clientX, y: e.clientY };

        if (e.pointerType === 'touch') {
          const now = performance.now();
          if (now - lastTapTimeRef.current < 310) {
            useGameStore.getState().toggleCameraZoom();
            lastTapTimeRef.current = 0;
          } else {
            lastTapTimeRef.current = now;
          }
        }
      } else if (activePointersRef.current.size === 2) {
        isDraggingRef.current = false;
        const pts = Array.from(activePointersRef.current.values());
        pinchLastDistRef.current = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      if (!activePointersRef.current.has(e.pointerId)) return;
      activePointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

      // Smooth continuous two-finger pinch zoom (2.2m <-> 160m)
      if (activePointersRef.current.size === 2 && pinchLastDistRef.current !== null) {
        const pts = Array.from(activePointersRef.current.values());
        const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
        if (dist > 10 && pinchLastDistRef.current > 10) {
          const ratio = pinchLastDistRef.current / dist;
          targetDistanceRef.current = THREE.MathUtils.clamp(
            targetDistanceRef.current * ratio,
            MIN_DISTANCE,
            MAX_DISTANCE
          );
          pinchLastDistRef.current = dist;
        }
        return;
      }

      if (!isDraggingRef.current) return;
      const dx = e.clientX - lastPointerRef.current.x;
      const dy = e.clientY - lastPointerRef.current.y;
      lastPointerRef.current = { x: e.clientX, y: e.clientY };

      // 360° free azimuth + full 0.05 .. PI*0.56 vertical polar (drag up to tilt down to sky!)
      vehicleRuntime.cameraOrbitAzimuth -= dx * 0.0072;
      orbitPolarRef.current = THREE.MathUtils.clamp(
        orbitPolarRef.current - dy * 0.0062,
        MIN_POLAR,
        MAX_POLAR
      );
      drivingForwardTimerRef.current = 0;
    };

    const onPointerUp = (e: PointerEvent) => {
      activePointersRef.current.delete(e.pointerId);
      if (activePointersRef.current.size < 2) {
        pinchLastDistRef.current = null;
      }
      if (activePointersRef.current.size === 0) {
        isDraggingRef.current = false;
        vehicleRuntime.userOrbiting = false;
        vehicleRuntime.lastOrbitEndTime = performance.now();
      }
    };

    const onDoubleClick = () => {
      useGameStore.getState().toggleCameraZoom();
    };

    const onWheel = (e: WheelEvent) => {
      // Smooth exponential wheel zoom across the entire 2.2m .. 160m span
      const factor = Math.exp(e.deltaY * 0.0011);
      targetDistanceRef.current = THREE.MathUtils.clamp(
        targetDistanceRef.current * factor,
        MIN_DISTANCE,
        MAX_DISTANCE
      );
    };

    dom.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerUp);
    dom.addEventListener('dblclick', onDoubleClick);
    dom.addEventListener('wheel', onWheel, { passive: true });

    return () => {
      dom.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
      dom.removeEventListener('dblclick', onDoubleClick);
      dom.removeEventListener('wheel', onWheel);
    };
  }, [gl]);

  useFrame((_, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    const controlMode = useGameStore.getState().playerControlMode;
    const isWalking = controlMode === 'walking';
    const carPos = isWalking ? vehicleRuntime.playerCharPos : vehicleRuntime.position;
    const carYaw = vehicleRuntime.yaw;

    if (vehicleRuntime.resetOrbitFlag) {
      vehicleRuntime.resetOrbitFlag = false;
      vehicleRuntime.cameraOrbitAzimuth = 0;
      orbitPolarRef.current = 1.18;
      targetDistanceRef.current = isWalking ? 5.0 : 9.5;
      smoothDistanceRef.current = isWalking ? 5.0 : 9.5;
      currentLookAt.set(carPos.x, carPos.y + 1.1, carPos.z);
    }

    // Smoothly damp continuous zoom distance (comfortable 5.2m third-person distance in walking mode!)
    const desiredDist = isWalking ? Math.min(targetDistanceRef.current, 28) : targetDistanceRef.current;
    smoothDistanceRef.current = THREE.MathUtils.damp(
      smoothDistanceRef.current,
      isWalking && targetDistanceRef.current === 9.5 ? 5.2 : desiredDist,
      9,
      dt
    );

    // Gentle auto-recenter only when actively driving forward in close/standard distance (never fights walking or parked sky gazing!)
    const isMoving = !isWalking && vehicleRuntime.speedKmh > 4;
    if (
      !isDraggingRef.current &&
      isMoving &&
      cameraMode === 'follow' &&
      targetDistanceRef.current < 24 &&
      orbitPolarRef.current < Math.PI * 0.48
    ) {
      drivingForwardTimerRef.current += dt;
      if (drivingForwardTimerRef.current >= 2.0) {
        const wrapped = Math.atan2(
          Math.sin(vehicleRuntime.cameraOrbitAzimuth),
          Math.cos(vehicleRuntime.cameraOrbitAzimuth)
        );
        vehicleRuntime.cameraOrbitAzimuth = THREE.MathUtils.damp(wrapped, 0, 3.6, dt);
        orbitPolarRef.current = THREE.MathUtils.damp(orbitPolarRef.current, 1.18, 3.2, dt);
      }
    } else if (!isMoving) {
      drivingForwardTimerRef.current = 0;
    }

    const shakeY = vehicleRuntime.bumpShake * Math.sin(performance.now() * 0.04);

    if (cameraMode === 'follow') {
      const dist = smoothDistanceRef.current;
      const totalAzimuth = carYaw + vehicleRuntime.cameraOrbitAzimuth;
      const polar = orbitPolarRef.current;

      // For polar <= PI * 0.49, standard spherical orbit around vehicle;
      // For polar > PI * 0.49, keep camera safely above ground (y >= 0.55) while tilting lookAt UP into the sky!
      const effectivePolar = Math.min(polar, Math.PI * 0.485);
      const horiz = Math.sin(effectivePolar) * dist;
      const vert = Math.cos(effectivePolar) * dist + 1.05;
      const camY = Math.max(carPos.y + 0.55, carPos.y + vert + shakeY);

      targetCamPos.set(
        carPos.x + Math.sin(totalAzimuth) * horiz,
        camY,
        carPos.z + Math.cos(totalAzimuth) * horiz
      );

      // Upward sky gaze tilt when polar pushes past ground-level horizon!
      const skyTiltRad = Math.max(0, polar - Math.PI * 0.47);
      const skyLookLift = Math.tan(Math.min(skyTiltRad * 2.2, 0.95)) * Math.max(8, dist);

      const forwardLead = dist < 18 ? 1.4 : 0;
      targetLookAt.set(
        carPos.x - Math.sin(totalAzimuth) * forwardLead,
        carPos.y + 0.95 + skyLookLift,
        carPos.z - Math.cos(totalAzimuth) * forwardLead
      );

      camera.position.lerp(targetCamPos, 1 - Math.exp(-9 * dt));
      currentLookAt.lerp(targetLookAt, 1 - Math.exp(-11 * dt));
      camera.lookAt(currentLookAt);
    } else if (cameraMode === 'static') {
      const [sx, sy, sz] = level.staticCameraPosition;
      const zoomFactor = THREE.MathUtils.clamp(smoothDistanceRef.current / 9.5, 0.35, 3.5);
      const [lx, ly, lz] = level.staticCameraLookAt;
      targetCamPos.set(
        THREE.MathUtils.lerp(lx, sx, zoomFactor),
        Math.max(2, THREE.MathUtils.lerp(ly + 4, sy, zoomFactor)),
        THREE.MathUtils.lerp(lz, sz, zoomFactor)
      );
      targetLookAt.set(
        THREE.MathUtils.lerp(lx, carPos.x, 0.55),
        THREE.MathUtils.lerp(ly, carPos.y + 0.6, 0.55),
        THREE.MathUtils.lerp(lz, carPos.z, 0.55)
      );

      camera.position.lerp(targetCamPos, 1 - Math.exp(-6 * dt));
      currentLookAt.lerp(targetLookAt, 1 - Math.exp(-7 * dt));
      camera.lookAt(currentLookAt);
    } else if (cameraMode === 'topdown') {
      const height = THREE.MathUtils.clamp(smoothDistanceRef.current * 1.9, 6, 160);
      targetCamPos.set(carPos.x, carPos.y + height, carPos.z + 0.01);
      targetLookAt.set(carPos.x, carPos.y, carPos.z);

      camera.position.lerp(targetCamPos, 1 - Math.exp(-9 * dt));
      currentLookAt.lerp(targetLookAt, 1 - Math.exp(-11 * dt));
      camera.lookAt(currentLookAt);
    } else if (cameraMode === 'cockpit') {
      const eyeOffsetForward = 0.05;
      const eyeOffsetLeft = -0.32;
      const eyeX =
        carPos.x +
        vehicleRuntime.forward.x * eyeOffsetForward +
        vehicleRuntime.right.x * eyeOffsetLeft;
      const eyeZ =
        carPos.z +
        vehicleRuntime.forward.z * eyeOffsetForward +
        vehicleRuntime.right.z * eyeOffsetLeft;
      const eyeY = carPos.y + 1.24 + shakeY * 0.4;

      camera.position.set(eyeX, eyeY, eyeZ);
      targetLookAt.set(
        eyeX + vehicleRuntime.forward.x * 16,
        eyeY - 0.55,
        eyeZ + vehicleRuntime.forward.z * 16
      );
      camera.lookAt(targetLookAt);
    }
  });

  return null;
}
