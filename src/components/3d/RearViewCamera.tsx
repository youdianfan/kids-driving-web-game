import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { useFBO } from '@react-three/drei';
import { useRapier } from '@react-three/rapier';
import * as THREE from 'three';
import { useGameStore } from '../../store/useGameStore';
import { vehicleRuntime } from '../../utils/vehicleRuntime';
import { soundFX } from '../../utils/voiceGuide';

const FBO_WIDTH = 512;
const FBO_HEIGHT = 320;

/**
 * WebGL FBO 离屏实时倒车影像渲染 + 车尾 3 射线 Rapier 倒车雷达
 */
export function RearViewCamera() {
  const { gl, scene } = useThree();
  const { rapier, world } = useRapier();

  const fbo = useFBO(FBO_WIDTH, FBO_HEIGHT, {
    samples: 0,
    type: THREE.UnsignedByteType,
    colorSpace: THREE.SRGBColorSpace,
    minFilter: THREE.LinearFilter,
    magFilter: THREE.LinearFilter,
    format: THREE.RGBAFormat,
    depthBuffer: true
  });

  const rearCamera = useMemo(() => {
    const cam = new THREE.PerspectiveCamera(74, FBO_WIDTH / FBO_HEIGHT, 0.25, 85);
    return cam;
  }, []);

  const pixelBuffer = useMemo(() => new Uint8Array(FBO_WIDTH * FBO_HEIGHT * 4), []);
  const offscreenCanvas = useMemo(() => {
    const c = document.createElement('canvas');
    c.width = FBO_WIDTH;
    c.height = FBO_HEIGHT;
    return c;
  }, []);

  const frameCounterRef = useRef(0);
  const lastRadarSyncRef = useRef(0);

  useEffect(() => {
    return () => {
      fbo.dispose();
    };
  }, [fbo]);

  useFrame(() => {
    const state = useGameStore.getState();
    if (state.screen !== 'playing') return;

    frameCounterRef.current += 1;

    // 1. 3-Ray Rapier Rear Parking Radar (Left -24°, Center 0°, Right +24°)
    const shouldScanRadar = state.gear === 'R' || state.rearViewOpen;
    if (shouldScanRadar && frameCounterRef.current % 3 === 0) {
      const pos = vehicleRuntime.position;
      const backDir = vehicleRuntime.forward.clone().negate();
      const rightDir = vehicleRuntime.right;

      const angles = [-0.42, 0, 0.42];
      const distances: [number, number, number] = [99, 99, 99];

      angles.forEach((ang, idx) => {
        const cos = Math.cos(ang);
        const sin = Math.sin(ang);
        const dirX = backDir.x * cos + rightDir.x * sin;
        const dirZ = backDir.z * cos + rightDir.z * sin;

        // Start ray slightly past the rear bumper collider so it never self-intersects
        const startOffset = 2.75;
        const sideOffset = (idx - 1) * 0.65;
        const origin = {
          x: pos.x + backDir.x * startOffset + rightDir.x * sideOffset,
          y: pos.y + 0.55,
          z: pos.z + backDir.z * startOffset + rightDir.z * sideOffset
        };
        const ray = new rapier.Ray(origin, { x: dirX, y: -0.04, z: dirZ });
        const hit = world.castRay(ray, 4.5, true);
        if (hit && hit.timeOfImpact >= 0) {
          distances[idx] = Number(hit.timeOfImpact.toFixed(2));
        }
      });

      const minDist = Math.min(distances[0], distances[1], distances[2]);
      soundFX.updateRadarBeep(minDist, state.gear === 'R');

      const now = performance.now();
      if (now - lastRadarSyncRef.current > 110) {
        lastRadarSyncRef.current = now;
        state.setRadarDistances(distances);
      }
    }

    // 2. Render WebGL FBO Rear-View Mirror at ~30fps when visible
    if (!state.rearViewOpen || !vehicleRuntime.rearViewCanvas) return;
    if (frameCounterRef.current % 2 !== 0) return;

    const pos = vehicleRuntime.position;
    const fwd = vehicleRuntime.forward;
    // Mount virtual camera just behind rear license plate pointing backward & slightly downward
    rearCamera.position.set(
      pos.x - fwd.x * 2.35,
      pos.y + 1.18,
      pos.z - fwd.z * 2.35
    );
    rearCamera.lookAt(
      pos.x - fwd.x * 13,
      pos.y - 0.25,
      pos.z - fwd.z * 13
    );
    rearCamera.updateMatrixWorld();

    const prevTarget = gl.getRenderTarget();
    const prevAutoClear = gl.autoClear;
    gl.autoClear = true;
    gl.setRenderTarget(fbo);
    gl.clear(true, true, true);
    gl.render(scene, rearCamera);
    gl.readRenderTargetPixels(fbo, 0, 0, FBO_WIDTH, FBO_HEIGHT, pixelBuffer);
    gl.setRenderTarget(prevTarget);
    gl.autoClear = prevAutoClear;

    // Blit WebGL FBO pixels to HUD PiP <canvas> (with Y-axis flip and mirror horizontal flip)
    const offCtx = offscreenCanvas.getContext('2d');
    const targetCanvas = vehicleRuntime.rearViewCanvas;
    const dstCtx = targetCanvas.getContext('2d');
    if (offCtx && dstCtx) {
      const imgData = offCtx.createImageData(FBO_WIDTH, FBO_HEIGHT);
      imgData.data.set(pixelBuffer);
      offCtx.putImageData(imgData, 0, 0);

      dstCtx.save();
      // Flip vertically (WebGL origin is bottom-left) & mirror horizontally like a real backup camera
      dstCtx.translate(targetCanvas.width, targetCanvas.height);
      dstCtx.scale(-1, -1);
      dstCtx.drawImage(offscreenCanvas, 0, 0, targetCanvas.width, targetCanvas.height);
      dstCtx.restore();
    }
  });

  return null;
}
