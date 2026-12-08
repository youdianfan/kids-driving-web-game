import React, { Component, Suspense, useEffect, useMemo, useRef, type ReactNode } from 'react';
import { useFrame } from '@react-three/fiber';
import { useGLTF } from '@react-three/drei';
import * as THREE from 'three';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';
import type { DashToyId, RoofDecoId, VehicleConfig, VehicleId } from '../../config/vehiclesConfig';
import { useGameStore, type HeadlightMode } from '../../store/useGameStore';
import { createUniversalWheelRig } from '../../utils/UniversalWheelRig';
import { vehicleRuntime } from '../../utils/vehicleRuntime';
import { soundFX } from '../../utils/voiceGuide';

export type CartoonCharacterVariant = 'driver_man' | 'casual_man2' | 'casual_woman' | 'worker_man';

export type CharacterPoseMode =
  | 'idle'
  | 'walk'
  | 'wave'
  | 'eat'
  | 'sit'
  | 'ride_bike'
  | 'ride_moto';

/**
 * 全部采用高颜值标准 Mixamo 骨骼现代写实都市人物 GLB（彻底移除礼帽老头与夸张卡通女孩）
 * 搭配 Three.js 官方 Xbot.glb 原生动作捕捉 Walk / Idle 骨骼剪辑进行四元数重定向，告别滑步与木偶感！
 */
const CHARACTER_MODEL_URLS: Record<CartoonCharacterVariant, string> = {
  driver_man: '/models/characters/modern_man.glb',
  casual_man2: '/models/characters/modern_commuter.glb',
  casual_woman: '/models/characters/modern_woman.glb',
  worker_man: '/models/characters/modern_woman2.glb'
};

const MOCAP_SOURCE_URL = '/models/characters/xbot.glb';

// Cached procedural radial Gaussian starburst halo texture for realistic LED/Xenon headlamp glare
let cachedHeadlightHaloTex: THREE.CanvasTexture | null = null;
function getHeadlightHaloTexture(): THREE.CanvasTexture {
  if (cachedHeadlightHaloTex) return cachedHeadlightHaloTex;
  const size = 128;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  const img = ctx.createImageData(size, size);
  const data = img.data;
  const half = (size - 1) * 0.5;

  for (let y = 0; y < size; y++) {
    const dy = (y - half) / half;
    for (let x = 0; x < size; x++) {
      const dx = (x - half) / half;
      const r2 = dx * dx + dy * dy;
      const r = Math.sqrt(r2);
      // Smooth circular outer fade reaching strictly 0 at r >= 0.96
      const outerMask = r >= 0.96 ? 0 : Math.pow(Math.max(0, 1 - r / 0.96), 1.6);
      // Bright Gaussian bulb core + subtle horizontal automotive lens flare streak
      const core = Math.exp(-r2 * 9.0);
      const wideGlow = Math.exp(-r2 * 2.8) * 0.42;
      const flare = Math.exp(-dy * dy * 48.0) * Math.exp(-dx * dx * 3.2) * 0.48;
      const alpha = Math.min(1, (core + wideGlow + flare) * outerMask);
      const idx = (y * size + x) * 4;
      data[idx] = 255;
      data[idx + 1] = 255;
      data[idx + 2] = 255;
      data[idx + 3] = Math.round(alpha * 255);
    }
  }
  ctx.putImageData(img, 0, 0);
  cachedHeadlightHaloTex = new THREE.CanvasTexture(c);
  cachedHeadlightHaloTex.colorSpace = THREE.SRGBColorSpace;
  cachedHeadlightHaloTex.needsUpdate = true;
  return cachedHeadlightHaloTex;
}

// Cached ultra-soft twin-lobe ground light carpet (narrow at headlamps -> wide ahead, 100% alpha=0 at all edges)
let cachedGroundCarpetTex: THREE.CanvasTexture | null = null;
function getHeadlightGroundCarpetTexture(): THREE.CanvasTexture {
  if (cachedGroundCarpetTex) return cachedGroundCarpetTex;
  const w = 256;
  const h = 256;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  const img = ctx.createImageData(w, h);
  const data = img.data;

  const smoothstep = (e0: number, e1: number, x: number) => {
    const k = Math.max(0, Math.min(1, (x - e0) / (e1 - e0)));
    return k * k * (3 - 2 * k);
  };

  for (let y = 0; y < h; y++) {
    // Canvas top (y=0) maps to v=1 -> local +Y -> rotated -PI/2 -> FAR AHEAD (-Z)!
    // Canvas bottom (y=h-1) maps to v=0 -> local -Y -> rotated -PI/2 -> RIGHT AT HEADLAMPS (+Z)!
    const t = 1 - y / (h - 1); // t=0 at headlamps, t=1 far ahead
    const rampIn = smoothstep(0.0, 0.08, t);
    const fadeOut = Math.pow(Math.max(0, 1 - t), 1.55) * smoothstep(1.0, 0.82, t);
    const longEnv = rampIn * fadeOut;

    // Narrow twin beam origins at car headlamps (t=0), widening gently forward (t->1)
    const halfSep = 0.085 + 0.125 * t;
    const sigma = 0.036 + 0.195 * Math.pow(t, 0.88);
    const leftCx = 0.5 - halfSep;
    const rightCx = 0.5 + halfSep;

    for (let x = 0; x < w; x++) {
      const u = x / (w - 1);
      // Guarantee strictly zero alpha before reaching left/right edges
      const edgeU = smoothstep(0.0, 0.14, u) * smoothstep(1.0, 0.86, u);
      const dl = (u - leftCx) / sigma;
      const dr = (u - rightCx) / sigma;
      const leftBeam = Math.exp(-dl * dl * 1.9);
      const rightBeam = Math.exp(-dr * dr * 1.9);
      const combined = Math.min(1.0, (leftBeam + rightBeam) * 0.82);
      const alpha = Math.min(1.0, combined * longEnv * edgeU);
      const idx = (y * w + x) * 4;
      data[idx] = 255;
      data[idx + 1] = 255;
      data[idx + 2] = 255;
      data[idx + 3] = Math.round(alpha * 255);
    }
  }
  ctx.putImageData(img, 0, 0);
  cachedGroundCarpetTex = new THREE.CanvasTexture(c);
  cachedGroundCarpetTex.colorSpace = THREE.SRGBColorSpace;
  cachedGroundCarpetTex.needsUpdate = true;
  return cachedGroundCarpetTex;
}

export const VEHICLE_GLB_SPECS: Record<
  VehicleId | 'police',
  {
    url: string;
    targetLength: number;
    rotationY: number;
    hasBakedWipers?: boolean;
    frontSignal: [number, number, number];
    rearSignal: [number, number, number];
    reverseLamp: [number, number, number];
  }
> = {
  sedan: {
    url: '/models/vehicles/sedan.glb',
    targetLength: 4.5,
    rotationY: Math.PI,
    hasBakedWipers: true,
    frontSignal: [0.64, 0.64, -1.91],
    rearSignal: [0.6, 0.8, 2.04],
    reverseLamp: [0.36, 0.8, 2.09]
  },
  suv: {
    url: '/models/vehicles/suv.glb',
    targetLength: 4.75,
    rotationY: 0,
    hasBakedWipers: true,
    frontSignal: [0.7, 0.84, -2.04],
    rearSignal: [0.7, 1.04, 2.13],
    reverseLamp: [0.48, 1.04, 2.2]
  },
  pickup: {
    url: '/models/vehicles/pickup.glb',
    targetLength: 5.15,
    rotationY: Math.PI - 0.388,
    hasBakedWipers: true,
    frontSignal: [0.76, 0.88, -2.08],
    rearSignal: [0.76, 0.92, 2.15],
    reverseLamp: [0.46, 0.92, 2.18]
  },
  ev: {
    url: '/models/vehicles/ev.glb',
    targetLength: 4.45,
    rotationY: Math.PI,
    hasBakedWipers: true,
    frontSignal: [0.71, 0.46, -1.96],
    rearSignal: [0.7, 0.68, 1.96],
    reverseLamp: [0.46, 0.68, 2.0]
  },
  police: {
    url: '/models/vehicles/police.glb',
    targetLength: 4.65,
    rotationY: Math.PI,
    hasBakedWipers: true,
    frontSignal: [0.74, 0.64, -1.86],
    rearSignal: [0.68, 0.8, 2.15],
    reverseLamp: [0.4, 0.8, 2.19]
  }
};

// Lightweight core assets are preloaded cleanly by preloadAssets.ts (avoids 77MB network stampede on CDN!)

/**
 * 将 Three.js 官方 Xbot 原生 Mixamo 动捕剪辑（walk / idle）通过世界空间四元数公式精准重定向至目标写实骨骼模型
 */
function buildRetargetedMixamoClip(
  sourceClip: THREE.AnimationClip,
  srcRestLocals: Record<string, THREE.Quaternion>,
  srcRestWorlds: Record<string, THREE.Quaternion>,
  tgtBoneNames: Record<string, string>,
  tgtRestLocals: Record<string, THREE.Quaternion>,
  tgtRestWorlds: Record<string, THREE.Quaternion>
): THREE.AnimationClip {
  const newTracks: THREE.KeyframeTrack[] = [];
  const qSrcKey = new THREE.Quaternion();
  const qInvSrcLocal = new THREE.Quaternion();
  const qInvSrcWorld = new THREE.Quaternion();
  const qDeltaWorld = new THREE.Quaternion();
  const qInvTgtWorld = new THREE.Quaternion();
  const qTgtKey = new THREE.Quaternion();

  for (const track of sourceClip.tracks) {
    // Only retarget rotational skeletal tracks (skip root translation & scale so characters stay flush on ground with zero floating/sliding!)
    if (!track.name.endsWith('.quaternion')) continue;
    const rawBone = track.name.slice(0, -'.quaternion'.length);
    const clean = rawBone.replace(/[^a-zA-Z0-9]/g, '').replace(/^mixamorig/i, '');
    const tgtName = tgtBoneNames[clean];
    const srcRL = srcRestLocals[clean];
    const srcRW = srcRestWorlds[clean];
    const tgtRL = tgtRestLocals[clean];
    const tgtRW = tgtRestWorlds[clean];
    if (!tgtName || !srcRL || !srcRW || !tgtRL || !tgtRW) continue;

    qInvSrcLocal.copy(srcRL).invert();
    qInvSrcWorld.copy(srcRW).invert();
    qInvTgtWorld.copy(tgtRW).invert();

    const vals = track.values;
    const outVals = new Float32Array(vals.length);
    for (let i = 0; i < vals.length; i += 4) {
      qSrcKey.set(vals[i], vals[i + 1], vals[i + 2], vals[i + 3]);
      // World-space delta rotation from source rest pose: R_srcW * (inv(R_srcL) * Q_src) * inv(R_srcW)
      qDeltaWorld.copy(srcRW).multiply(qInvSrcLocal).multiply(qSrcKey).multiply(qInvSrcWorld);
      // Apply identical world-space delta to target bone: R_tgtL * (inv(R_tgtW) * Delta_W * R_tgtW)
      qTgtKey.copy(tgtRL).multiply(qInvTgtWorld).multiply(qDeltaWorld).multiply(tgtRW);
      outVals[i] = qTgtKey.x;
      outVals[i + 1] = qTgtKey.y;
      outVals[i + 2] = qTgtKey.z;
      outVals[i + 3] = qTgtKey.w;
    }

    newTracks.push(
      new THREE.QuaternionKeyframeTrack(`${tgtName}.quaternion`, track.times.slice(), outVals)
    );
  }

  return new THREE.AnimationClip(sourceClip.name, sourceClip.duration, newTracks);
}

class CharacterErrorBoundary extends Component<
  { fallback: ReactNode; children: ReactNode },
  { hasError: boolean }
> {
  state = { hasError: false };
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  render() {
    return this.state.hasError ? this.props.fallback : this.props.children;
  }
}

const tmpCharEuler = new THREE.Euler();
const tmpCharQuat = new THREE.Quaternion();
const tmpInvWorld = new THREE.Quaternion();
const tmpLocalDelta = new THREE.Quaternion();

/**
 * 高精细平滑 3D 人物 GLB 渲染器（ReadyPlayerMe & Michelle，非低模马赛克风格）
 * 使用标准 Mixamo 骨骼世界空间四元数映射，杜绝任何 T-Pose，支持行走/驾驶/骑行/挥手/进食动画
 */
function SmoothHighPolyCharacter({
  variant,
  mode,
  holdingItem,
  helmetColor,
  outfitTint,
  moveSpeed = 1.4,
  pedalPhaseRef,
  scale
}: {
  variant: CartoonCharacterVariant;
  mode: CharacterPoseMode;
  holdingItem: 'none' | 'burger' | 'juice' | 'ticket';
  helmetColor?: string;
  outfitTint?: string;
  moveSpeed?: number;
  pedalPhaseRef?: React.MutableRefObject<number>;
  scale: number;
}) {
  const url = CHARACTER_MODEL_URLS[variant];
  const { scene } = useGLTF(url, false);
  const { scene: mocapScene, animations: mocapAnimations } = useGLTF(MOCAP_SOURCE_URL, false);
  const mixerRef = useRef<THREE.AnimationMixer | null>(null);
  const actionsRef = useRef<{ walk?: THREE.AnimationAction; idle?: THREE.AnimationAction }>({});
  const activeClipRef = useRef<'walk' | 'idle' | null>(null);

  const {
    cloned,
    normScale,
    yOffset,
    armDropZ,
    bones,
    restLocals,
    restWorlds,
    retargetedClips
  } = useMemo(() => {
    const clone = SkeletonUtils.clone(scene);
    const tintColor = outfitTint ? new THREE.Color(outfitTint) : null;

    clone.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (mesh.isMesh) {
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        const clonedMats = mats.map((m) => {
          if (!m) return m;
          const std = m.clone() as THREE.MeshStandardMaterial;
          if (std.isMeshStandardMaterial) {
            std.roughness = Math.max(std.roughness ?? 0.62, 0.58);
            std.metalness = Math.min(std.metalness ?? 0.08, 0.1);
            if (tintColor && !std.name.toLowerCase().includes('skin')) {
              // Subtle outfit hue variation while preserving realistic cloth texture & facial tones
              std.color.lerp(tintColor, 0.16);
            }
          }
          return std;
        });
        mesh.material = Array.isArray(mesh.material) ? clonedMats : clonedMats[0];
      }
    });

    clone.updateMatrixWorld(true);
    const boneMap: Record<string, THREE.Object3D> = {};
    const boneNameMap: Record<string, string> = {};
    const restLocalMap: Record<string, THREE.Quaternion> = {};
    const restWorldMap: Record<string, THREE.Quaternion> = {};

    clone.traverse((obj) => {
      const clean = obj.name.replace(/[^a-zA-Z0-9]/g, '').replace(/^mixamorig/i, '');
      if (clean && !boneMap[clean] && ((obj as THREE.Bone).isBone || /Hips|Spine|Neck|Head|Shoulder|Arm|Hand|Leg|Foot|Toe/i.test(clean))) {
        boneMap[clean] = obj;
        boneNameMap[clean] = obj.name;
        restLocalMap[clean] = obj.quaternion.clone();
        const wq = new THREE.Quaternion();
        obj.getWorldQuaternion(wq);
        restWorldMap[clean] = wq;
      }
    });

    // Extract source rest-pose transforms from official Three.js Xbot mocap rig
    mocapScene.updateMatrixWorld(true);
    const srcRestLocalMap: Record<string, THREE.Quaternion> = {};
    const srcRestWorldMap: Record<string, THREE.Quaternion> = {};
    mocapScene.traverse((obj) => {
      const clean = obj.name.replace(/[^a-zA-Z0-9]/g, '').replace(/^mixamorig/i, '');
      if (clean && !srcRestLocalMap[clean]) {
        srcRestLocalMap[clean] = obj.quaternion.clone();
        const wq = new THREE.Quaternion();
        obj.getWorldQuaternion(wq);
        srcRestWorldMap[clean] = wq;
      }
    });

    const walkSrc = mocapAnimations.find((a) => a.name.toLowerCase() === 'walk');
    const idleSrc = mocapAnimations.find((a) => a.name.toLowerCase() === 'idle');
    const clips: { walk?: THREE.AnimationClip; idle?: THREE.AnimationClip } = {};
    if (walkSrc) {
      clips.walk = buildRetargetedMixamoClip(
        walkSrc,
        srcRestLocalMap,
        srcRestWorldMap,
        boneNameMap,
        restLocalMap,
        restWorldMap
      );
    }
    if (idleSrc) {
      clips.idle = buildRetargetedMixamoClip(
        idleSrc,
        srcRestLocalMap,
        srcRestWorldMap,
        boneNameMap,
        restLocalMap,
        restWorldMap
      );
    }

    // Normalize exact character height to 1.68m using Head & Foot skeleton positions
    let computedScale = 0.9;
    let computedYOffset = 0;
    if (boneMap.Head && boneMap.LeftFoot) {
      const hp = new THREE.Vector3();
      const fp = new THREE.Vector3();
      boneMap.Head.getWorldPosition(hp);
      boneMap.LeftFoot.getWorldPosition(fp);
      const rawH = Math.max(0.005, hp.y - fp.y);
      computedScale = 1.46 / rawH;
      computedYOffset = -fp.y * computedScale + 0.05;
    }

    // Automatically measure rest arm angle (T-pose ~90° vs A-pose ~30°) so arms ALWAYS drop naturally!
    let computedArmDrop = 1.38;
    if (boneMap.LeftArm && boneMap.LeftForeArm) {
      const la = new THREE.Vector3();
      const lfa = new THREE.Vector3();
      boneMap.LeftArm.getWorldPosition(la);
      boneMap.LeftForeArm.getWorldPosition(lfa);
      const dx = Math.abs(lfa.x - la.x);
      const dy = lfa.y - la.y;
      const restAngleFromDown = Math.atan2(dx, Math.max(0.001, -dy));
      computedArmDrop = THREE.MathUtils.clamp(restAngleFromDown - 0.14, 0.25, 1.42);
    }

    return {
      cloned: clone,
      normScale: computedScale,
      yOffset: computedYOffset,
      armDropZ: computedArmDrop,
      bones: boneMap,
      restLocals: restLocalMap,
      restWorlds: restWorldMap,
      retargetedClips: clips
    };
  }, [scene, mocapScene, mocapAnimations, outfitTint]);

  const setCharRot = (name: string, rx: number, ry: number, rz: number) => {
    const b = bones[name];
    const rl = restLocals[name];
    const rw = restWorlds[name];
    if (!b || !rl || !rw) return;
    tmpCharEuler.set(rx, ry, rz, 'YXZ');
    tmpCharQuat.setFromEuler(tmpCharEuler);
    tmpInvWorld.copy(rw).invert();
    tmpLocalDelta.copy(tmpInvWorld).multiply(tmpCharQuat).multiply(rw);
    b.quaternion.copy(rl).multiply(tmpLocalDelta);
  };

  // Setup AnimationMixer once per cloned rig for native mocap Walk <-> Idle crossfade!
  useEffect(() => {
    const mixer = new THREE.AnimationMixer(cloned);
    mixerRef.current = mixer;
    const walkAction = retargetedClips.walk ? mixer.clipAction(retargetedClips.walk) : undefined;
    const idleAction = retargetedClips.idle ? mixer.clipAction(retargetedClips.idle) : undefined;
    actionsRef.current = { walk: walkAction, idle: idleAction };
    activeClipRef.current = null;
    return () => {
      mixer.stopAllAction();
      mixerRef.current = null;
      actionsRef.current = {};
      activeClipRef.current = null;
    };
  }, [cloned, retargetedClips]);

  // Smoothly crossfade between native mocap Walk & Idle, or pause mixer for procedural sit/ride/wave/eat poses
  useEffect(() => {
    const { walk, idle } = actionsRef.current;
    const useMocap = (mode === 'walk' && walk) || (mode === 'idle' && idle);

    if (useMocap) {
      const nextKey: 'walk' | 'idle' = mode === 'walk' ? 'walk' : 'idle';
      const nextAction = nextKey === 'walk' ? walk! : idle!;
      const prevKey = activeClipRef.current;
      if (prevKey !== nextKey) {
        nextAction.reset().setEffectiveTimeScale(1).setEffectiveWeight(1).play();
        if (prevKey && actionsRef.current[prevKey]) {
          actionsRef.current[prevKey]!.crossFadeTo(nextAction, 0.28, true);
        }
        activeClipRef.current = nextKey;
      }
    } else {
      if (walk) walk.stop();
      if (idle) idle.stop();
      activeClipRef.current = null;
      // Restore all bones to clean rest pose before applying procedural pose
      Object.keys(bones).forEach((k) => {
        if (restLocals[k]) bones[k].quaternion.copy(restLocals[k]);
      });
    }
  }, [mode, bones, restLocals]);

  const applyProceduralPose = (t: number) => {
    setCharRot('Spine', 0, 0, 0);
    setCharRot('Head', 0, 0, 0);

    if (mode === 'sit') {
      setCharRot('Spine', 0.05, 0, 0);
      setCharRot('LeftArm', -0.82, -0.22, -armDropZ * 0.78);
      setCharRot('RightArm', -0.82, 0.22, armDropZ * 0.78);
      setCharRot('LeftForeArm', -0.44, -0.18, 0);
      setCharRot('RightForeArm', -0.44, 0.18, 0);
      setCharRot('LeftUpLeg', -1.42, 0.08, 0);
      setCharRot('RightUpLeg', -1.42, -0.08, 0);
      setCharRot('LeftLeg', 1.36, 0, 0);
      setCharRot('RightLeg', 1.36, 0, 0);
      setCharRot('Head', 0, Math.sin(t * 1.4) * 0.07, 0);
    } else if (mode === 'ride_bike') {
      // Exact 16° forward lean, arms lowered precisely onto black handlebar grips (zero hovering!), and circular pedaling IK!
      const crankAngle = pedalPhaseRef ? pedalPhaseRef.current : t * 6.5;
      setCharRot('Spine', 0.28, 0, 0);
      setCharRot('Head', -0.24, 0, 0);
      setCharRot('LeftArm', -0.84, -0.08, -armDropZ * 0.88);
      setCharRot('RightArm', -0.84, 0.08, armDropZ * 0.88);
      setCharRot('LeftForeArm', -0.18, -0.05, 0);
      setCharRot('RightForeArm', -0.18, 0.05, 0);

      // Analytical 2-bone sagittal leg IK locked to revolving pedals (R = 0.15m, strictly above ground!)
      const solveLegIK = (theta: number): [number, number] => {
        const pedalY = 0.36 + 0.15 * Math.cos(theta);
        const pedalZ = 0.08 - 0.15 * Math.sin(theta);
        const hipY = 0.98;
        const hipZ = 0.26;
        const dy = hipY - pedalY;
        const dz = hipZ - pedalZ;
        const L1 = 0.38;
        const L2 = 0.37;
        const d = THREE.MathUtils.clamp(Math.hypot(dy, dz), 0.26, L1 + L2 - 0.04);
        const cosKnee = THREE.MathUtils.clamp((L1 * L1 + L2 * L2 - d * d) / (2 * L1 * L2), -1, 1);
        const kneeInterior = Math.acos(cosKnee);
        const kneeBend = Math.max(0.42, Math.PI - kneeInterior);
        const cosHipOff = THREE.MathUtils.clamp((L1 * L1 + d * d - L2 * L2) / (2 * L1 * d), -1, 1);
        const hipAngleFromDown = Math.atan2(dz, dy) + Math.acos(cosHipOff);
        return [-hipAngleFromDown, kneeBend];
      };

      const [thighL, kneeL] = solveLegIK(crankAngle);
      const [thighR, kneeR] = solveLegIK(crankAngle + Math.PI);
      setCharRot('LeftUpLeg', thighL, 0.08, 0.05);
      setCharRot('RightUpLeg', thighR, -0.08, -0.05);
      setCharRot('LeftLeg', kneeL, 0, 0);
      setCharRot('RightLeg', kneeR, 0, 0);
    } else if (mode === 'ride_moto') {
      // Natural upright street-bike riding posture: 15° gentle forward torso lean seated strictly on rear black saddle,
      // palms gripping wide handlebars cleanly, knees straddling frame with boots planted on side footpegs!
      setCharRot('Spine', 0.26, 0, 0); // 15° gentle forward lean
      setCharRot('Head', -0.22, 0, 0);
      setCharRot('LeftArm', -0.88, -0.14, -armDropZ * 0.82);
      setCharRot('RightArm', -0.88, 0.14, armDropZ * 0.82);
      setCharRot('LeftForeArm', -0.2, -0.08, 0);
      setCharRot('RightForeArm', -0.2, 0.08, 0);
      setCharRot('LeftUpLeg', -0.8, 0.24, 0.18);
      setCharRot('RightUpLeg', -0.8, -0.24, -0.18);
      setCharRot('LeftLeg', 1.18, 0, 0);
      setCharRot('RightLeg', 1.18, 0, 0);
    } else if (mode === 'wave') {
      setCharRot('LeftArm', 0.06, 0, -armDropZ);
      setCharRot('RightArm', -1.8, 0.2, -0.35 + Math.sin(t * 8.5) * 0.25);
      setCharRot('RightForeArm', -0.5, 0, 0);
      setCharRot('LeftUpLeg', 0, 0, 0);
      setCharRot('RightUpLeg', 0, 0, 0);
      setCharRot('LeftLeg', 0, 0, 0);
      setCharRot('RightLeg', 0, 0, 0);
      setCharRot('Head', 0, Math.sin(t * 3.5) * 0.12, 0);
    } else if (mode === 'eat') {
      setCharRot('LeftArm', 0.04, 0, -armDropZ);
      setCharRot('RightArm', -0.95 + Math.sin(t * 6.5) * 0.18, 0.35, armDropZ * 0.65);
      setCharRot('RightForeArm', -1.0, 0, 0);
      setCharRot('LeftUpLeg', 0, 0, 0);
      setCharRot('RightUpLeg', 0, 0, 0);
      setCharRot('LeftLeg', 0, 0, 0);
      setCharRot('RightLeg', 0, 0, 0);
      setCharRot('Head', Math.sin(t * 6.5) * 0.08, 0, 0);
    }
  };

  const helmetRef = useRef<THREE.Group>(null);
  const rootGroupRef = useRef<THREE.Group>(null);
  const lodFrameRef = useRef(0);
  const lodAccumDtRef = useRef(0);
  const charWorldPos = useMemo(() => new THREE.Vector3(), []);
  const headWorldPos = useMemo(() => new THREE.Vector3(), []);
  const headWorldQuat = useMemo(() => new THREE.Quaternion(), []);
  const rootWorldInv = useMemo(() => new THREE.Matrix4(), []);
  const rootWorldQuatInv = useMemo(() => new THREE.Quaternion(), []);

  useFrame(({ clock, camera }, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    const rootObj = rootGroupRef.current;
    // Distance LOD: skip skeletal skinning when culled (>120m) & halve bone update rate at 55–120m for 60 FPS on iPad/mobile
    if (rootObj) {
      let node: THREE.Object3D | null = rootObj;
      while (node) {
        if (!node.visible) return;
        node = node.parent;
      }
      rootObj.getWorldPosition(charWorldPos);
      const camDistSq = charWorldPos.distanceToSquared(camera.position);
      if (camDistSq > 125 * 125) return;
      if (camDistSq > 55 * 55) {
        lodAccumDtRef.current += dt;
        lodFrameRef.current = (lodFrameRef.current + 1) % 2;
        if (lodFrameRef.current !== 0) return;
      }
    }
    const stepDt = lodAccumDtRef.current > 0 ? lodAccumDtRef.current : dt;
    lodAccumDtRef.current = 0;

    const mixer = mixerRef.current;
    if (mixer && activeClipRef.current) {
      mixer.timeScale = activeClipRef.current === 'walk' ? Math.max(0.55, moveSpeed / 1.4) : 1.0;
      mixer.update(stepDt);
      if (activeClipRef.current === 'idle' && bones.Head && restLocals.Head && restWorlds.Head) {
        const lookYaw = Math.sin(clock.getElapsedTime() * 1.4) * 0.32;
        setCharRot('Head', 0, lookYaw, 0);
      }
    } else {
      applyProceduralPose(clock.getElapsedTime());
    }

    // Track exact live Head bone position so motorcycle full-face helmet stays 100% locked onto the rider's head!
    if (helmetColor && helmetRef.current && bones.Head && rootGroupRef.current) {
      cloned.updateMatrixWorld(true);
      bones.Head.getWorldPosition(headWorldPos);
      bones.Head.getWorldQuaternion(headWorldQuat);
      rootWorldInv.copy(rootGroupRef.current.matrixWorld).invert();
      headWorldPos.applyMatrix4(rootWorldInv);
      helmetRef.current.position.set(headWorldPos.x, headWorldPos.y + 0.085, headWorldPos.z - 0.01);
      rootGroupRef.current.getWorldQuaternion(rootWorldQuatInv).invert();
      helmetRef.current.quaternion.copy(rootWorldQuatInv).multiply(headWorldQuat);
      // Correct for Mixamo head facing +Z while visor faces -Z
      helmetRef.current.rotateY(Math.PI);
    }
  });

  const sitDropY =
    mode === 'sit' ? -0.58 : mode === 'ride_bike' ? -0.52 : mode === 'ride_moto' ? -0.52 : 0;

  return (
    <group ref={rootGroupRef} scale={scale} position={[0, sitDropY, 0]}>
      {/* Mixamo characters face +Z by default; rotate 180° around Y so they face -Z forward */}
      <group rotation={[0, Math.PI, 0]} position={[0, yOffset, 0]} scale={normScale}>
        <primitive object={cloned} />
      </group>

      {helmetColor && (
        <group ref={helmetRef} position={[0, 1.48, -0.18]}>
          {/* Glossy Full-Face Aerodynamic Motorcycle Helmet Shell */}
          <mesh castShadow>
            <sphereGeometry args={[0.168, 24, 24]} />
            <meshPhysicalMaterial
              color={helmetColor}
              metalness={0.55}
              roughness={0.14}
              clearcoat={1}
              clearcoatRoughness={0.06}
            />
          </mesh>
          {/* Chin Guard Bar */}
          <mesh position={[0, -0.075, -0.115]} castShadow>
            <boxGeometry args={[0.21, 0.095, 0.12]} />
            <meshPhysicalMaterial
              color={helmetColor}
              metalness={0.55}
              roughness={0.14}
              clearcoat={1}
            />
          </mesh>
          {/* Curved Reflective Tinted Visor */}
          <mesh position={[0, 0.005, -0.025]} rotation={[0, Math.PI, 0]}>
            <cylinderGeometry args={[0.166, 0.162, 0.105, 22, 1, true, -Math.PI * 0.34, Math.PI * 0.68]} />
            <meshPhysicalMaterial
              color="#09090b"
              metalness={0.85}
              roughness={0.06}
              clearcoat={1}
              clearcoatRoughness={0.04}
              side={THREE.DoubleSide}
            />
          </mesh>
        </group>
      )}

      {holdingItem === 'burger' && (
        <group position={[0.24, 1.08, -0.35]}>
          <mesh position={[0, -0.03, 0]}>
            <cylinderGeometry args={[0.1, 0.1, 0.04, 14]} />
            <meshStandardMaterial color="#d97706" />
          </mesh>
          <mesh position={[0, 0.01, 0]}>
            <cylinderGeometry args={[0.11, 0.11, 0.035, 14]} />
            <meshStandardMaterial color="#451a03" />
          </mesh>
          <mesh position={[0, 0.05, 0]}>
            <sphereGeometry args={[0.1, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.5]} />
            <meshStandardMaterial color="#d97706" />
          </mesh>
        </group>
      )}
      {holdingItem === 'juice' && (
        <mesh position={[0.24, 1.08, -0.35]}>
          <cylinderGeometry args={[0.055, 0.045, 0.18, 12]} />
          <meshStandardMaterial color="#f97316" />
        </mesh>
      )}
      {holdingItem === 'ticket' && (
        <mesh position={[0.26, 1.15, -0.35]}>
          <boxGeometry args={[0.16, 0.02, 0.1]} />
          <meshStandardMaterial color="#fef08a" emissive="#facc15" emissiveIntensity={0.6} />
        </mesh>
      )}
    </group>
  );
}

/**
 * 平滑高精 3D 人物统一封装组件
 */
export function CartoonCharacterMesh({
  mode = 'idle',
  variant = 'driver_man',
  shirtColor,
  hatColor,
  pantsColor,
  helmetColor,
  outfitTint,
  moveSpeed = 1.4,
  pedalPhaseRef,
  holdingItem = 'none',
  scale = 1
}: {
  mode?: CharacterPoseMode;
  variant?: CartoonCharacterVariant;
  shirtColor?: string;
  hatColor?: string;
  pantsColor?: string;
  helmetColor?: string;
  outfitTint?: string;
  moveSpeed?: number;
  pedalPhaseRef?: React.MutableRefObject<number>;
  holdingItem?: 'none' | 'burger' | 'juice' | 'ticket';
  scale?: number;
}) {
  void shirtColor;
  void hatColor;
  void pantsColor;
  // Strictly high-poly GLB humans only — zero capsule/sphere/cylinder primitive human fallbacks!
  return (
    <CharacterErrorBoundary fallback={null}>
      <Suspense fallback={null}>
        <SmoothHighPolyCharacter
          variant={variant}
          mode={mode}
          holdingItem={holdingItem}
          helmetColor={helmetColor}
          outfitTint={outfitTint}
          moveSpeed={moveSpeed}
          pedalPhaseRef={pedalPhaseRef}
          scale={scale}
        />
      </Suspense>
    </CharacterErrorBoundary>
  );
}

/**
 * 真实高精 GTA5 级别 GLB 车辆渲染器（Dodge Charger / Jeep SRT8 / Jeep Gladiator / Porsche 911 / LSPD Patrol）
 * 自动尺寸归一化、自动贴地、自定义清漆喷漆染色、支持转向灯、倒车灯与可摆动前挡风雨刮器！
 */
function RealHighPolyGLBVehicle({
  specKey,
  bodyColor,
  applyCustomPaint,
  config,
  steerAngleRef,
  wheelSpinRef,
  isReversing,
  isCockpitView,
  hideDriver,
  wipersActive,
  headlightMode = 'off',
  turnSignal,
  dashToy = 'none'
}: {
  specKey: VehicleId | 'police';
  bodyColor: string;
  applyCustomPaint: boolean;
  config: VehicleConfig;
  steerAngleRef: React.MutableRefObject<number>;
  wheelSpinRef: React.MutableRefObject<number>;
  isReversing: boolean;
  isCockpitView: boolean;
  hideDriver: boolean;
  wipersActive: boolean;
  headlightMode?: HeadlightMode;
  turnSignal: 'off' | 'left' | 'right' | 'hazard';
  dashToy?: DashToyId;
}) {
  const spec = VEHICLE_GLB_SPECS[specKey];
  const { scene } = useGLTF(spec.url, false);

  useEffect(() => {
    vehicleRuntime.playerVehicleMeshReady = true;
  }, [scene, spec.url]);

  const leftSignalMeshesRef = useRef<(THREE.Mesh | null)[]>([]);
  const rightSignalMeshesRef = useRef<(THREE.Mesh | null)[]>([]);
  const lastBlinkStateRef = useRef(false);
  const leftWiperRef = useRef<THREE.Group>(null);
  const rightWiperRef = useRef<THREE.Group>(null);
  const wiperSweepRef = useRef(0.08);
  const steeringWheelRef = useRef<THREE.Group>(null);
  const headlightHaloTex = useMemo(() => getHeadlightHaloTexture(), []);
  const groundCarpetTex = useMemo(() => getHeadlightGroundCarpetTexture(), []);

  const { vehicleRoot, realDims, wheelRig, wiperMount, nativeWipers } = useMemo(() => {
    const c = scene.clone(true);
    const paintColorObj = new THREE.Color(bodyColor);

    c.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (!mesh.isMesh) return;
      // Hide flat studio shadow floor planes embedded in some car GLBs (e.g. Porsche Plane_0)
      if (specKey === 'ev' && mesh.name.toLowerCase().startsWith('plane')) {
        mesh.visible = false;
        return;
      }
      mesh.castShadow = true;
      mesh.receiveShadow = true;

      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      const clonedMats = mats.map((m) => {
        if (!m) return m;
        const orig = m as THREE.MeshStandardMaterial;
        const mName = (orig.name || '').toLowerCase();

        // Upgrade primary exterior automotive paint to true MeshPhysicalMaterial with Clearcoat 1.0!
        const isPrimaryPaint =
          mName === 'paint' ||
          mName.includes('ext1') ||
          mName.includes('coloured') ||
          mName.includes('carskin') ||
          mName.includes('paint_material') ||
          mName.includes('body_paint') ||
          mName.includes('carpaint');

        if (isPrimaryPaint) {
          const phys = new THREE.MeshPhysicalMaterial({
            name: orig.name,
            color:
              applyCustomPaint && specKey !== 'police'
                ? paintColorObj.clone()
                : orig.color
                  ? orig.color.clone()
                  : new THREE.Color('#ffffff'),
            map: orig.map || null,
            normalMap: orig.normalMap || null,
            roughnessMap: orig.roughnessMap || null,
            metalnessMap: orig.metalnessMap || null,
            metalness: 0.72,
            roughness: 0.2,
            clearcoat: 1.0,
            clearcoatRoughness: 0.08,
            reflectivity: 1.0,
            envMapIntensity: 1.45
          });
          return phys;
        }

        // Upgrade windshield & side windows to dark tinted reflective automotive glass (shows seated driver & wheel!)
        if (
          (mName.includes('window') || mName.includes('windshield') || mName.includes('glass')) &&
          !mName.includes('light') &&
          !mName.includes('mirror') &&
          !mName.includes('surr') &&
          !mName.includes('mask')
        ) {
          return new THREE.MeshPhysicalMaterial({
            name: orig.name,
            color: new THREE.Color('#0f172a'),
            transparent: true,
            opacity: 0.42,
            depthWrite: false,
            roughness: 0.06,
            metalness: 0.28,
            clearcoat: 1.0,
            clearcoatRoughness: 0.05,
            reflectivity: 1.0,
            envMapIntensity: 1.85
          });
        }

        const mc = orig.clone();
        // Boost LED headlight/taillight emissive lenses so Bloom produces realistic optical glow
        if (mName.includes('light_emiss') || mName.includes('emiss')) {
          mc.emissiveIntensity = Math.max(mc.emissiveIntensity ?? 1.2, 1.8);
        }
        return mc;
      });
      mesh.material = Array.isArray(mesh.material) ? clonedMats : clonedMats[0];
    });

    c.updateMatrixWorld(true);
    const box = new THREE.Box3();
    c.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (mesh.isMesh && mesh.visible) {
        box.expandByObject(mesh);
      }
    });
    if (box.isEmpty()) box.setFromObject(c);
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    box.getSize(size);
    box.getCenter(center);

    const rawLen = Math.max(0.001, Math.max(size.z, size.x));
    const s = spec.targetLength / rawLen;

    // Ground wheels cleanly at y = 0 and center horizontally around (0, 0) for ANY rotationY!
    const root = new THREE.Group();
    const modelWrap = new THREE.Group();
    modelWrap.rotation.set(0, spec.rotationY, 0);
    modelWrap.scale.setScalar(s);
    modelWrap.add(c);
    root.add(modelWrap);
    root.updateMatrixWorld(true);

    const rotBox = new THREE.Box3();
    modelWrap.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (mesh.isMesh && mesh.visible) rotBox.expandByObject(mesh);
    });
    if (!rotBox.isEmpty()) {
      const rotCenter = new THREE.Vector3();
      rotBox.getCenter(rotCenter);
      modelWrap.position.set(-rotCenter.x, -rotBox.min.y, -rotCenter.z);
      root.updateMatrixWorld(true);
    }

    const rig = createUniversalWheelRig(root, { forwardAxis: '-z' });

    // Check if GLB already includes native wiper nodes so we NEVER duplicate wipers!
    const foundNativeWipers: THREE.Object3D[] = [];
    modelWrap.traverse((obj) => {
      if (obj.name && /wiper/i.test(obj.name)) {
        foundNativeWipers.push(obj);
      }
    });

    // Dynamic THREE.Raycaster outer-windshield surface snap:
    // Cast a ray from front hood straight backward onto the windshield mesh to obtain exact outer hitPoint + surface normal,
    // then offset +0.03m outward along normal so wipers ALWAYS sit cleanly OUTSIDE the glass and sweep strictly in the glass plane!
    const windshieldMeshes: THREE.Mesh[] = [];
    modelWrap.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (!mesh.isMesh || !mesh.visible) return;
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      const matNames = mats.map((m) => (m?.name || '').toLowerCase()).join(' ');
      const tag = `${mesh.name.toLowerCase()} ${matNames}`;
      if (
        /(windshield|glass_front|window_front|winscreen)/.test(tag) &&
        !/(rear|back|light|mirror|surr)/.test(tag)
      ) {
        windshieldMeshes.push(mesh);
      }
    });

    root.updateMatrixWorld(true);
    const defaultTilt = config.wiperTiltAngle;
    const defaultNormal = new THREE.Vector3(0, Math.cos(defaultTilt), -Math.sin(defaultTilt)).normalize();
    let mountPos = new THREE.Vector3(...config.wiperOffset).addScaledVector(defaultNormal, 0.03);
    let mountNormal = defaultNormal.clone();

    if (windshieldMeshes.length > 0) {
      const wsBox = new THREE.Box3();
      for (const wm of windshieldMeshes) wsBox.expandByObject(wm);
      // Sample near lower windshield sill (18% above bottom glass edge) from straight ahead (-Z -> +Z)
      const rayY = wsBox.min.y + (wsBox.max.y - wsBox.min.y) * 0.18;
      const raycaster = new THREE.Raycaster(
        new THREE.Vector3(0, rayY, wsBox.min.z - 2.0),
        new THREE.Vector3(0, 0, 1),
        0.01,
        5.0
      );
      const hits = raycaster.intersectObjects(windshieldMeshes, false);
      const hit = hits[0];
      if (hit && hit.face) {
        const nMat = new THREE.Matrix3().getNormalMatrix(hit.object.matrixWorld);
        const worldNormal = hit.face.normal.clone().applyMatrix3(nMat).normalize();
        // Ensure surface normal points outward (forward -Z and upward +Y)
        if (worldNormal.z > 0) worldNormal.negate();
        if (worldNormal.y < 0.2) {
          worldNormal.copy(defaultNormal);
        }
        mountNormal.copy(worldNormal);
        // Place wiper pivot +0.03m (3cm) strictly OUTSIDE the outer windshield surface!
        mountPos.copy(hit.point).addScaledVector(mountNormal, 0.03);
      }
    }

    // Build exact right-handed orthonormal basis on the outer windshield plane:
    // zAxis = outward glass normal (+Y, -Z), yAxis = UP along windshield slope (+Y, +Z), xAxis = yAxis × zAxis (-X across cowl)
    const zAxis = mountNormal.clone().normalize();
    const worldRight = new THREE.Vector3(1, 0, 0);
    const yAxis = new THREE.Vector3().crossVectors(worldRight, zAxis).normalize();
    const xAxis = new THREE.Vector3().crossVectors(yAxis, zAxis).normalize();
    const basisMat = new THREE.Matrix4().makeBasis(xAxis, yAxis, zAxis);
    const mountQuat = new THREE.Quaternion().setFromRotationMatrix(basisMat);

    return {
      vehicleRoot: root,
      realDims: {
        width: size.x * s,
        height: size.y * s,
        length: size.z * s
      },
      wheelRig: rig,
      nativeWipers: foundNativeWipers,
      wiperMount: {
        position: [mountPos.x, mountPos.y, mountPos.z] as [number, number, number],
        quaternion: mountQuat
      }
    };
  }, [
    scene,
    spec.targetLength,
    spec.rotationY,
    bodyColor,
    applyCustomPaint,
    specKey,
    config.wiperOffset,
    config.wiperTiltAngle
  ]);

  useFrame(({ clock }, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    const steer = steerAngleRef.current;

    // Unified UniversalWheelRig: Front-wheel ±32° steering + All-4-wheel velocity-synced geometric hub rolling!
    wheelRig.update(vehicleRuntime.signedSpeedMs, steer, dt);

    if (steeringWheelRef.current) {
      steeringWheelRef.current.rotation.z = -steer * 3.8;
    }

    // Animated 3D Windshield Wipers mounted on actual front glass: smooth 0° <-> 75° (0.04 <-> 1.35 rad) sweep!
    const targetWiper = wipersActive
      ? 0.04 + (Math.sin(clock.getElapsedTime() * 6.8) * 0.5 + 0.5) * 1.31
      : 0.04;
    wiperSweepRef.current = THREE.MathUtils.damp(wiperSweepRef.current, targetWiper, 14, dt);
    if (nativeWipers.length > 0) {
      nativeWipers.forEach((nw) => {
        nw.rotation.z = wiperSweepRef.current;
      });
    } else {
      if (leftWiperRef.current) leftWiperRef.current.rotation.z = wiperSweepRef.current;
      if (rightWiperRef.current) rightWiperRef.current.rotation.z = wiperSweepRef.current;
    }

    // Pure Manual Turn Signals ONLY (NEVER triggered or cancelled by steering wheel rotation!)
    const activeLeft = turnSignal === 'left' || turnSignal === 'hazard';
    const activeRight = turnSignal === 'right' || turnSignal === 'hazard';

    const blinkOn = Math.sin(clock.getElapsedTime() * 9.5) > 0;
    const stNow = useGameStore.getState();
    const allowBlinkerAudio =
      stNow.screen === 'playing' && !stNow.isLevelLoading && !stNow.alphabetChallengeActive;
    if ((activeLeft || activeRight) && allowBlinkerAudio && blinkOn !== lastBlinkStateRef.current) {
      lastBlinkStateRef.current = blinkOn;
      soundFX.playTurnSignalClick(blinkOn);
    }

    const leftLit = activeLeft && blinkOn;
    const rightLit = activeRight && blinkOn;
    leftSignalMeshesRef.current.forEach((m) => {
      if (m) m.visible = leftLit;
    });
    rightSignalMeshesRef.current.forEach((m) => {
      if (m) m.visible = rightLit;
    });
  });

  const bladeLen = config.wiperLength;
  const wiperSpanX = Math.min(realDims.width * 0.28, bladeLen * 0.92);

  return (
    <group>
      {/* Real High-Poly GTA Vehicle GLB Mesh with Dual-Axis Steering + Rolling Wheels */}
      {!isCockpitView && <primitive object={vehicleRoot} />}

      {/* First-Person Cockpit Dashboard + Rotating 3-Spoke Steering Wheel */}
      {isCockpitView && (
        <group position={[0, 0.82, -0.58]}>
          <mesh>
            <boxGeometry args={[1.65, 0.24, 0.45]} />
            <meshStandardMaterial color="#18181b" roughness={0.68} />
          </mesh>
          <mesh position={[-0.36, 0.09, 0.23]}>
            <planeGeometry args={[0.34, 0.11]} />
            <meshStandardMaterial color="#0284c7" emissive="#38bdf8" emissiveIntensity={1.1} />
          </mesh>
          <group position={[-0.38, 0.14, 0.3]} rotation={[-0.32, 0, 0]}>
            <group ref={steeringWheelRef}>
              <mesh>
                <torusGeometry args={[0.175, 0.025, 14, 28]} />
                <meshStandardMaterial color="#111827" roughness={0.42} />
              </mesh>
              <mesh position={[0, 0.175, 0]}>
                <boxGeometry args={[0.03, 0.052, 0.052]} />
                <meshStandardMaterial color="#dc2626" />
              </mesh>
              <mesh>
                <boxGeometry args={[0.3, 0.036, 0.022]} />
                <meshStandardMaterial color="#a1a1aa" metalness={0.85} />
              </mesh>
              <mesh position={[0, -0.075, 0]}>
                <boxGeometry args={[0.044, 0.15, 0.022]} />
                <meshStandardMaterial color="#a1a1aa" metalness={0.85} />
              </mesh>
            </group>
          </group>

          {/* 3D Purchased Supermarket Dashboard Toy Figurine (Visible right on cockpit center console!) */}
          {dashToy !== 'none' && (
            <group position={[0.24, 0.13, 0.02]}>
              {/* Non-slip circular pad */}
              <mesh position={[0, 0.005, 0]}>
                <cylinderGeometry args={[0.085, 0.085, 0.01, 16]} />
                <meshStandardMaterial color="#334155" roughness={0.8} />
              </mesh>
              {dashToy === 'lucky_cat' && (
                <group position={[0, 0.06, 0]}>
                  <mesh><sphereGeometry args={[0.055, 12, 12]} /><meshStandardMaterial color="#fffbeb" /></mesh>
                  <mesh position={[0, 0.06, 0]}><sphereGeometry args={[0.045, 12, 12]} /><meshStandardMaterial color="#fffbeb" /></mesh>
                  <mesh position={[0, 0.035, 0.045]}><boxGeometry args={[0.05, 0.02, 0.015]} /><meshStandardMaterial color="#dc2626" /></mesh>
                  <mesh position={[0.05, 0.065, 0.015]}><capsuleGeometry args={[0.014, 0.035, 6, 8]} /><meshStandardMaterial color="#fde047" /></mesh>
                </group>
              )}
              {dashToy === 'mini_dino' && (
                <group position={[0, 0.055, 0]}>
                  <mesh><boxGeometry args={[0.065, 0.08, 0.085]} /><meshStandardMaterial color="#22c55e" /></mesh>
                  <mesh position={[0, 0.065, -0.025]}><boxGeometry args={[0.055, 0.05, 0.07]} /><meshStandardMaterial color="#16a34a" /></mesh>
                  <mesh position={[0, 0.085, 0.01]}><boxGeometry args={[0.016, 0.024, 0.055]} /><meshStandardMaterial color="#facc15" /></mesh>
                </group>
              )}
              {dashToy === 'ducky' && (
                <group position={[0, 0.045, 0]}>
                  <mesh scale={[1, 0.8, 1.2]}><sphereGeometry args={[0.052, 12, 12]} /><meshStandardMaterial color="#facc15" /></mesh>
                  <mesh position={[0, 0.058, -0.02]}><sphereGeometry args={[0.038, 12, 12]} /><meshStandardMaterial color="#fde047" /></mesh>
                  <mesh position={[0, 0.052, -0.055]}><boxGeometry args={[0.028, 0.014, 0.026]} /><meshStandardMaterial color="#f97316" /></mesh>
                </group>
              )}
              {dashToy === 'police_car' && (
                <group position={[0, 0.035, 0]} rotation={[0, -0.4, 0]}>
                  <mesh><boxGeometry args={[0.085, 0.036, 0.145]} /><meshStandardMaterial color="#111827" roughness={0.3} /></mesh>
                  <mesh position={[0, 0.028, 0.005]}><boxGeometry args={[0.072, 0.028, 0.078]} /><meshStandardMaterial color="#f8fafc" roughness={0.25} /></mesh>
                  <mesh position={[-0.016, 0.048, 0.005]}><boxGeometry args={[0.026, 0.014, 0.016]} /><meshStandardMaterial color="#ef4444" emissive="#ef4444" emissiveIntensity={2.5} toneMapped={false} /></mesh>
                  <mesh position={[0.016, 0.048, 0.005]}><boxGeometry args={[0.026, 0.014, 0.016]} /><meshStandardMaterial color="#3b82f6" emissive="#3b82f6" emissiveIntensity={2.5} toneMapped={false} /></mesh>
                </group>
              )}
            </group>
          )}
        </group>
      )}

      {/* High-Poly Smooth Driver Seated Inside Cabin (Visible through real glass!) */}
      {!isCockpitView && !hideDriver && (
        <group position={[-0.36, Math.max(0.28, realDims.height - 0.92), 0.12]}>
          <CartoonCharacterMesh mode="sit" variant="driver_man" scale={0.78} />
        </group>
      )}

      {/* Real 3D Twin Windshield Wipers Mounted on Front Glass Outer Sill (Active on ALL 5 Vehicles, Sweeps 0° <-> 75°!) */}
      {nativeWipers.length === 0 && (
        <group position={wiperMount.position} quaternion={wiperMount.quaternion}>
          {/* Driver-Side 3D Wiper Pivot & Matte-Black Arm + Rubber Blade */}
          <group ref={rightWiperRef} position={[-wiperSpanX, 0, 0.01]}>
            <mesh rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[0.022, 0.026, 0.032, 12]} />
              <meshStandardMaterial color="#18181b" roughness={0.45} metalness={0.4} />
            </mesh>
            <mesh position={[bladeLen * 0.52, 0, 0.012]} castShadow>
              <boxGeometry args={[bladeLen * 1.08, 0.028, 0.022]} />
              <meshStandardMaterial color="#09090b" roughness={0.4} metalness={0.35} />
            </mesh>
            <mesh position={[bladeLen * 0.62, 0.006, 0.004]}>
              <boxGeometry args={[bladeLen * 0.88, 0.016, 0.014]} />
              <meshStandardMaterial color="#27272a" roughness={0.7} />
            </mesh>
          </group>
          {/* Passenger-Side 3D Wiper Pivot & Matte-Black Arm + Rubber Blade */}
          <group ref={leftWiperRef} position={[0.06, 0, 0.01]}>
            <mesh rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[0.022, 0.026, 0.032, 12]} />
              <meshStandardMaterial color="#18181b" roughness={0.45} metalness={0.4} />
            </mesh>
            <mesh position={[bladeLen * 0.5, 0, 0.012]} castShadow>
              <boxGeometry args={[bladeLen * 1.02, 0.028, 0.022]} />
              <meshStandardMaterial color="#09090b" roughness={0.4} metalness={0.35} />
            </mesh>
            <mesh position={[bladeLen * 0.58, 0.006, 0.004]}>
              <boxGeometry args={[bladeLen * 0.84, 0.016, 0.014]} />
              <meshStandardMaterial color="#27272a" roughness={0.7} />
            </mesh>
          </group>
        </group>
      )}

      {/* Visual Headlamp Lenses + Gaussian Bulb Halos + Soft Feather Ground Carpet (Always mounted with visible toggle — real SpotLights are permanently mounted in PlayerVehicle.tsx to prevent WebGL shader recompilation!) */}
      {(() => {
        const isOn = headlightMode !== 'off';
        const isHigh = headlightMode === 'high';
        const [fx, fy, fz] = spec.frontSignal;
        const hlX = Math.max(0.58, fx * 0.88);
        const hlZ = fz - 0.1;

        const lightColor = isHigh ? '#ffffff' : '#fff6e0';

        // Soft feathered ground light carpet (narrow at headlamps -> wide forward along -Z, 0% hard edges)
        const carpetLen = isHigh ? 38 : 16;
        const carpetW = isHigh ? 13.5 : 8.2;

        return (
          <group visible={isOn}>
            {/* 1. Left & Right High-Emissive Headlamp Lenses + Camera-Facing Gaussian Radial Halo Sprites */}
            {[-hlX, hlX].map((lx, idx) => (
              <group key={`hl-bulb-${idx}`} position={[lx, fy + 0.02, fz - 0.04]}>
                <mesh scale={[1.35, 0.72, 0.55]}>
                  <sphereGeometry args={[0.095, 14, 14]} />
                  <meshStandardMaterial
                    color="#ffffff"
                    emissive="#ffffff"
                    emissiveIntensity={isHigh ? 6.5 : 5.0}
                    toneMapped={false}
                  />
                </mesh>
                <sprite
                  position={[0, 0, -0.08]}
                  scale={isHigh ? [1.28, 1.28, 1] : [0.84, 0.84, 1]}
                >
                  <spriteMaterial
                    map={headlightHaloTex}
                    color={isHigh ? '#e0f2fe' : '#fff6e0'}
                    transparent
                    opacity={isHigh ? 0.92 : 0.72}
                    blending={THREE.AdditiveBlending}
                    depthWrite={false}
                    toneMapped={false}
                  />
                </sprite>
              </group>
            ))}

            {/* 2. Ultra-Soft Feather-Faded Asphalt Light Carpet (Narrow at Front Headlamps -> Wide Ahead, Zero Hard Polygon Borders!) */}
            <mesh
              position={[0, 0.05, hlZ - carpetLen * 0.5]}
              rotation={[-Math.PI / 2, 0, 0]}
              renderOrder={2}
            >
              <planeGeometry args={[carpetW, carpetLen]} />
              <meshBasicMaterial
                map={groundCarpetTex}
                color={lightColor}
                transparent
                opacity={isHigh ? 0.34 : 0.24}
                blending={THREE.AdditiveBlending}
                depthWrite={false}
                polygonOffset
                polygonOffsetFactor={-2}
                polygonOffsetUnits={-2}
              />
            </mesh>
          </group>
        );
      })()}

      {/* Per-Vehicle Calibrated Flush Flashing Amber Turn Signals (Embedded Inside Real Headlight/Taillight Lenses!) & White Reverse Glow */}
      {[-1, 1].map((side) => {
        const isLeft = side < 0;
        const [fx, fy, fz] = spec.frontSignal;
        const [rx, ry, rz] = spec.rearSignal;
        const [rvx, rvy, rvz] = spec.reverseLamp;
        return (
          <React.Fragment key={`sig-${side}`}>
            <mesh
              ref={(el) => {
                if (isLeft) leftSignalMeshesRef.current[0] = el;
                else rightSignalMeshesRef.current[0] = el;
              }}
              visible={false}
              position={[side * fx, fy, fz]}
              scale={[1.15, 0.68, 0.72]}
            >
              <sphereGeometry args={[0.078, 14, 14]} />
              <meshStandardMaterial
                color="#ffb703"
                emissive="#ff9f00"
                emissiveIntensity={2.6}
                toneMapped={false}
                transparent
                opacity={0.94}
                depthWrite={false}
              />
            </mesh>
            <mesh
              ref={(el) => {
                if (isLeft) leftSignalMeshesRef.current[1] = el;
                else rightSignalMeshesRef.current[1] = el;
              }}
              visible={false}
              position={[side * rx, ry, rz]}
              scale={[1.15, 0.68, 0.62]}
            >
              <sphereGeometry args={[0.078, 14, 14]} />
              <meshStandardMaterial
                color="#ffb703"
                emissive="#ff9f00"
                emissiveIntensity={2.6}
                toneMapped={false}
                transparent
                opacity={0.94}
                depthWrite={false}
              />
            </mesh>
            {isReversing && (
              <mesh position={[side * rvx, rvy, rvz]} scale={[1.1, 0.64, 0.58]}>
                <sphereGeometry args={[0.075, 12, 12]} />
                <meshStandardMaterial
                  color="#ffffff"
                  emissive="#ffffff"
                  emissiveIntensity={2.8}
                  toneMapped={false}
                  transparent
                  opacity={0.95}
                  depthWrite={false}
                />
              </mesh>
            )}
          </React.Fragment>
        );
      })}
    </group>
  );
}

/**
 * 玩家主车辆渲染入口（直接使用高精真实 GTA5 风格 GLB 车辆模型）
 */
export function CartoonVehicleMesh({
  config,
  bodyColor,
  stripeColor,
  roofDeco,
  dashToy,
  steerAngleRef,
  wheelSpinRef,
  isReversing,
  isCockpitView,
  hideDriver = false,
  wipersActive = false,
  headlightMode = 'off',
  turnSignal = 'off'
}: {
  config: VehicleConfig;
  bodyColor: string;
  stripeColor?: string;
  roofDeco: RoofDecoId;
  dashToy: DashToyId;
  steerAngleRef: React.MutableRefObject<number>;
  wheelSpinRef: React.MutableRefObject<number>;
  isReversing: boolean;
  isCockpitView: boolean;
  hideDriver?: boolean;
  wipersActive?: boolean;
  headlightMode?: HeadlightMode;
  turnSignal?: 'off' | 'left' | 'right' | 'hazard';
}) {
  void stripeColor;

  const specKey: VehicleId | 'police' =
    roofDeco === 'police_light' ? 'police' : config.id;

  return (
    <Suspense fallback={null}>
      <RealHighPolyGLBVehicle
        specKey={specKey}
        bodyColor={bodyColor}
        applyCustomPaint={specKey !== 'police'}
        config={config}
        steerAngleRef={steerAngleRef}
        wheelSpinRef={wheelSpinRef}
        isReversing={isReversing}
        isCockpitView={isCockpitView}
        hideDriver={hideDriver}
        wipersActive={wipersActive}
        headlightMode={headlightMode}
        turnSignal={turnSignal}
        dashToy={dashToy}
      />
    </Suspense>
  );
}

/**
 * 写实黄色重型救援吊车滑轮挂钩
 */
export function CartoonCraneMesh({ visible }: { visible: boolean }) {
  if (!visible) return null;
  return (
    <group position={[0, 2.4, 0]}>
      <mesh position={[0, 6.5, 0]}>
        <cylinderGeometry args={[0.05, 0.05, 13, 8]} />
        <meshStandardMaterial color="#52525b" metalness={0.85} roughness={0.3} />
      </mesh>
      <mesh position={[0, 0.55, 0]} castShadow>
        <boxGeometry args={[0.85, 0.55, 0.65]} />
        <meshStandardMaterial color="#eab308" metalness={0.35} roughness={0.35} />
      </mesh>
      <mesh position={[0, 0.55, 0]}>
        <boxGeometry args={[0.87, 0.14, 0.67]} />
        <meshStandardMaterial color="#18181b" />
      </mesh>
      <mesh position={[0, -0.05, 0]} rotation={[0, 0, Math.PI]}>
        <torusGeometry args={[0.22, 0.065, 10, 18, Math.PI * 1.35]} />
        <meshStandardMaterial color="#dc2626" metalness={0.6} roughness={0.3} />
      </mesh>
    </group>
  );
}
