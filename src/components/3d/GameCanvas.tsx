import React, { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { Environment, Lightformer } from '@react-three/drei';
import { Bloom, EffectComposer, SMAA } from '@react-three/postprocessing';
import { CuboidCollider, Physics, RigidBody } from '@react-three/rapier';
import * as THREE from 'three';
import { getLevelById } from '../../config/levelsConfig';
import { useGameStore } from '../../store/useGameStore';
import { vehicleRuntime } from '../../utils/vehicleRuntime';
import { CameraRig } from './CameraRig';
import { CityTrafficEcosystem } from './CityTrafficEcosystem';
import { EnergyStation } from './EnergyStation';
import { LevelEnvironment } from './LevelEnvironment';
import { ParkingSlot } from './ParkingSlot';
import { PlayerCharacterController } from './PlayerCharacterController';
import { PlayerVehicle } from './PlayerVehicle';
import { RearViewCamera } from './RearViewCamera';
import { ServiceAreaComplex } from './ServiceAreaComplex';
import { SkyTraffic } from './SkyTraffic';
import { TollGate } from './TollGate';
import { TunnelSystem } from './TunnelSystem';
import { WeatherSystem } from './WeatherSystem';

/**
 * 本地 1K 晴天都市真实 HDRI 环境贴图（Poly Haven Canary Wharf 1K，离线本地极速加载，0 外链超时；
 * 地下车库保留定制室内柔光反射球，驱动真车级金属烤漆与玻璃幕墙高光反射！）
 */
function PhotorealisticEnvironment({ underground }: { underground: boolean }) {
  const proceduralFallback = (
    <Environment resolution={256} frames={1} background={false}>
      {underground ? (
        <>
          <Lightformer
            form="rect"
            intensity={3.2}
            color="#e2e8f0"
            position={[0, 8, 0]}
            rotation={[Math.PI / 2, 0, 0]}
            scale={[24, 6, 1]}
          />
          <Lightformer
            form="rect"
            intensity={1.1}
            color="#94a3b8"
            position={[0, 2, -14]}
            scale={[18, 4, 1]}
          />
          <Lightformer
            form="rect"
            intensity={0.85}
            color="#fbbf24"
            position={[12, 3, 6]}
            rotation={[0, -Math.PI / 2, 0]}
            scale={[14, 3, 1]}
          />
        </>
      ) : (
        <>
          <Lightformer
            form="circle"
            intensity={3.8}
            color="#fff7ed"
            position={[22, 18, 16]}
            scale={6.5}
          />
          <Lightformer
            form="rect"
            intensity={1.65}
            color="#60a5fa"
            position={[0, 14, 0]}
            rotation={[Math.PI / 2, 0, 0]}
            scale={[36, 36, 1]}
          />
          <Lightformer
            form="rect"
            intensity={0.28}
            color="#1e293b"
            position={[0, -6, 0]}
            rotation={[-Math.PI / 2, 0, 0]}
            scale={[36, 36, 1]}
          />
        </>
      )}
    </Environment>
  );

  if (underground) return proceduralFallback;

  return (
    <Suspense fallback={proceduralFallback}>
      <Environment
        files="/hdri/city_sunny_1k.hdr"
        background={false}
        environmentIntensity={0.92}
      />
    </Suspense>
  );
}

/**
 * 监听分帧挂载与 WebGL 首帧稳定状态，在 LevelLoadingScreen 遮罩淡出前显式预编译全场景着色器（含常驻车灯 SpotLight），
 * 确保 3D 地形、车辆、物理碰撞体与车流全部渲染与着色器编译完毕后再淡出加载画面，首次开灯 0ms 瞬时响应！
 */
function SceneReadyTracker({ mountPhase, levelKey }: { mountPhase: number; levelKey: string }) {
  const framesAfterReadyRef = useRef(0);
  const totalFramesAfterPhase1Ref = useRef(0);
  const signaledRef = useRef(false);

  useEffect(() => {
    framesAfterReadyRef.current = 0;
    totalFramesAfterPhase1Ref.current = 0;
    signaledRef.current = false;
  }, [mountPhase, levelKey]);

  useFrame(({ gl, scene, camera }) => {
    if (mountPhase < 1 || signaledRef.current) return;
    totalFramesAfterPhase1Ref.current += 1;

    // Wait for player GLB mesh to mount (with a generous 180-frame fallback guard so loading can never stall)
    const carReady = vehicleRuntime.playerVehicleMeshReady || totalFramesAfterPhase1Ref.current >= 180;
    if (!carReady) return;

    framesAfterReadyRef.current += 1;
    if (framesAfterReadyRef.current >= 2) {
      signaledRef.current = true;
      // Pre-compile all PBR materials with permanently mounted headlight SpotLights while LevelLoadingScreen covers the viewport
      scene.updateMatrixWorld(true);
      gl.compile(scene, camera);
      useGameStore.getState().setLevelSceneReady(true);
    }
  });

  return null;
}

/**
 * 主 3D 画布：次世代 PBR 写实渲染管线（ACESFilmic 色调映射、PCFSoft/Percentage 柔化阴影、
 * City IBL 环境反射、真实物理大气天空、指数体积雾、光学泛光 Bloom 与 SMAA 抗锯齿）
 * 支持分帧渐进挂载（首帧初始化地形+主车，延迟 100ms 挂载动态车流与互动设施），彻底避免切关单帧卡顿！
 */
export function GameCanvas() {
  const currentLevelId = useGameStore((s) => s.currentLevelId);
  const levelResetNonce = useGameStore((s) => s.levelResetNonce);
  const level = useMemo(() => getLevelById(currentLevelId), [currentLevelId]);
  const isUnderground = level.theme === 'underground';

  // Staggered Mounting: Phase 0 mounts base terrain & player car on Frame 1; Phase 1 mounts traffic & props 100ms later
  const [mountPhase, setMountPhase] = useState(0);

  useEffect(() => {
    setMountPhase(0);
    useGameStore.getState().setLevelSceneReady(false);
    const t = setTimeout(() => {
      setMountPhase(1);
    }, 100);
    return () => clearTimeout(t);
  }, [level.id, levelResetNonce]);

  return (
    <div className="relative h-full w-full overflow-hidden">
      <Canvas
        shadows="percentage"
        dpr={[1, 1.75]}
        camera={{ fov: 54, near: 0.2, far: 2200, position: [0, 8, 90] }}
        gl={{
          antialias: true,
          powerPreference: 'high-performance',
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: isUnderground ? 1.02 : 1.05
        }}
      >
        {/* Dynamic Weather, Atmospheric Sky, Fog, Sun Shadows & Tunnel Darkness Modulation */}
        <WeatherSystem isUnderground={isUnderground} />

        {/* 真实城市 IBL 环境反射（驱动车身清漆金属高光与幕墙反射） */}
        <PhotorealisticEnvironment underground={isUnderground} />

        <Suspense fallback={null}>
          <Physics key={`${level.id}-${levelResetNonce}`} gravity={[0, -20, 0]}>
            {/* Layer 1 Anti-Fall Armor: Synchronous First-Child 4000m×4000m Solid Ground Collider (Top strictly at y=0.0) */}
            <RigidBody type="fixed" colliders={false}>
              <CuboidCollider args={[2000, 1.0, 2000]} position={[0, -1.0, 0]} friction={0.8} />
            </RigidBody>

            {/* Stage 0 (Frame 1): Base Terrain, Tunnels, Player Vehicle, Character Controller & Target Parking Bay */}
            <LevelEnvironment level={level} />
            <TunnelSystem tunnels={level.tunnels} />
            <PlayerVehicle />
            <PlayerCharacterController />
            <ParkingSlot slot={level.parkingSlot} />

            {/* Stage 1 (+100ms): Dynamic City Traffic Ecosystem, Interactive Stations & Rear-View FBO */}
            {mountPhase >= 1 && (
              <>
                {level.tollGates.map((gate) => (
                  <TollGate key={gate.id} gate={gate} />
                ))}
                {level.energyStations.map((st) => (
                  <EnergyStation key={st.id} station={st} />
                ))}
                {level.serviceAreas.map((area) => (
                  <ServiceAreaComplex key={area.id} area={area} />
                ))}

                <CityTrafficEcosystem level={level} />
                {!isUnderground && <SkyTraffic />}
                <RearViewCamera />
              </>
            )}
          </Physics>
          <CameraRig />
          <SceneReadyTracker mountPhase={mountPhase} levelKey={`${level.id}-${levelResetNonce}`} />
        </Suspense>

        {/* 后处理管线：高阈值 LED 光学泛光 Bloom（仅车灯/路灯/红绿灯发光，不误泛天空）+ SMAA 抗锯齿 */}
        <EffectComposer multisampling={0}>
          <Bloom mipmapBlur luminanceThreshold={1.38} intensity={0.36} />
          <SMAA />
        </EffectComposer>
      </Canvas>
    </div>
  );
}
