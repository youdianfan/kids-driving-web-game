import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { Sky } from '@react-three/drei';
import * as THREE from 'three';
import { useGameStore, type WeatherType } from '../../store/useGameStore';
import { vehicleRuntime } from '../../utils/vehicleRuntime';
import { soundFX, voiceGuide } from '../../utils/voiceGuide';

export interface WeatherPresetSpec {
  id: WeatherType;
  label: string;
  shortLabel: string;
  bgColor: string;
  fogColor: string;
  fogDensity: number;
  ambientIntensity: number;
  hemiIntensity: number;
  sunIntensity: number;
  sunColor: string;
  sunPos: [number, number, number];
  skyTurbidity: number;
  skyRayleigh: number;
  gripFactor: number;
}

export const WEATHER_PRESETS: Record<WeatherType, WeatherPresetSpec> = {
  sunny: {
    id: 'sunny',
    label: '晴朗蓝天',
    shortLabel: '☀️ 晴天',
    bgColor: '#cfe0ef',
    fogColor: '#dbe6f0',
    fogDensity: 0.00125,
    ambientIntensity: 0.28,
    hemiIntensity: 0.65,
    sunIntensity: 2.2,
    sunColor: '#fff8ec',
    sunPos: [100, 48, 85],
    skyTurbidity: 3.0,
    skyRayleigh: 0.9,
    gripFactor: 1.0
  },
  sunset: {
    id: 'sunset',
    label: '多云黄昏',
    shortLabel: '⛅ 黄昏',
    bgColor: '#e2a36b',
    fogColor: '#f0be92',
    fogDensity: 0.00195,
    ambientIntensity: 0.26,
    hemiIntensity: 0.52,
    sunIntensity: 2.1,
    sunColor: '#fdba74',
    sunPos: [110, 12, -85],
    skyTurbidity: 8.5,
    skyRayleigh: 2.35,
    gripFactor: 1.0
  },
  light_rain: {
    id: 'light_rain',
    label: '淅沥小雨',
    shortLabel: '🌧️ 小雨',
    bgColor: '#7a8ea3',
    fogColor: '#8fa3b8',
    fogDensity: 0.0031,
    ambientIntensity: 0.34,
    hemiIntensity: 0.48,
    sunIntensity: 0.85,
    sunColor: '#cbd5e1',
    sunPos: [60, 38, 50],
    skyTurbidity: 10.0,
    skyRayleigh: 0.4,
    gripFactor: 0.88
  },
  heavy_rain: {
    id: 'heavy_rain',
    label: '倾盆暴雨',
    shortLabel: '⛈️ 暴雨',
    bgColor: '#475569',
    fogColor: '#526275',
    fogDensity: 0.0046,
    ambientIntensity: 0.28,
    hemiIntensity: 0.36,
    sunIntensity: 0.55,
    sunColor: '#94a3b8',
    sunPos: [40, 30, 40],
    skyTurbidity: 14.0,
    skyRayleigh: 0.2,
    gripFactor: 0.78
  },
  snowy: {
    id: 'snowy',
    label: '浪漫飘雪',
    shortLabel: '❄️ 飘雪',
    bgColor: '#d4e2ef',
    fogColor: '#e2ecf5',
    fogDensity: 0.0034,
    ambientIntensity: 0.42,
    hemiIntensity: 0.68,
    sunIntensity: 1.15,
    sunColor: '#f1f5f9',
    sunPos: [70, 42, 60],
    skyTurbidity: 6.0,
    skyRayleigh: 0.55,
    gripFactor: 0.76
  },
  foggy: {
    id: 'foggy',
    label: '清晨薄雾',
    shortLabel: '🌫️ 薄雾',
    bgColor: '#d6e1ea',
    fogColor: '#dce6ef',
    fogDensity: 0.0085,
    ambientIntensity: 0.38,
    hemiIntensity: 0.55,
    sunIntensity: 0.92,
    sunColor: '#e2e8f0',
    sunPos: [80, 26, 65],
    skyTurbidity: 9.0,
    skyRayleigh: 0.45,
    gripFactor: 0.96
  }
};

const tmpDummy = new THREE.Object3D();
const tmpBgCol = new THREE.Color();
const tmpFogCol = new THREE.Color();
const darkTunnelCol = new THREE.Color('#090d16');

/**
 * 3D High-Speed Falling Rain Streaks Following Player Seamlessly Across 1400m Roads
 */
function RainParticles({ heavy }: { heavy: boolean }) {
  const count = heavy ? 1350 : 620;
  const meshRef = useRef<THREE.InstancedMesh>(null);

  const drops = useMemo(() => {
    const arr = new Float32Array(count * 4); // ox, y, oz, speed
    for (let i = 0; i < count; i++) {
      arr[i * 4] = (Math.random() - 0.5) * 52;
      arr[i * 4 + 1] = Math.random() * 26;
      arr[i * 4 + 2] = (Math.random() - 0.5) * 52;
      arr[i * 4 + 3] = (heavy ? 26 : 19) + Math.random() * 10;
    }
    return arr;
  }, [count, heavy]);

  useFrame((_, rawDelta) => {
    const mesh = meshRef.current;
    if (!mesh) return;
    const dt = Math.min(rawDelta, 0.05);
    const hideInTunnel = vehicleRuntime.tunnelDarkness > 0.65;
    mesh.visible = !hideInTunnel;
    if (hideInTunnel) return;

    const cx = vehicleRuntime.position.x;
    const cy = vehicleRuntime.position.y;
    const cz = vehicleRuntime.position.z;
    const windX = heavy ? -3.4 : -1.4;

    for (let i = 0; i < count; i++) {
      let ox = drops[i * 4] + windX * dt;
      let y = drops[i * 4 + 1] - drops[i * 4 + 3] * dt;
      const oz = drops[i * 4 + 2];
      if (y < -1) {
        y = 22 + Math.random() * 5;
        ox = (Math.random() - 0.5) * 52;
      }
      if (ox < -26) ox += 52;
      drops[i * 4] = ox;
      drops[i * 4 + 1] = y;

      tmpDummy.position.set(cx + ox, cy + y, cz + oz);
      tmpDummy.rotation.set(0, 0, heavy ? 0.14 : 0.06);
      tmpDummy.scale.set(1, heavy ? 1.4 : 1.0, 1);
      tmpDummy.updateMatrix();
      mesh.setMatrixAt(i, tmpDummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  });

  return (
    <instancedMesh ref={meshRef} args={[undefined, undefined, count]} frustumCulled={false}>
      <boxGeometry args={[0.024, 0.85, 0.024]} />
      <meshBasicMaterial color="#cbd5e1" transparent opacity={heavy ? 0.56 : 0.42} depthWrite={false} />
    </instancedMesh>
  );
}

/**
 * 3D Gentle Drifting Snowflakes Following Player Across Full Map
 */
function SnowParticles() {
  const count = 820;
  const meshRef = useRef<THREE.InstancedMesh>(null);

  const flakes = useMemo(() => {
    const arr = new Float32Array(count * 4); // ox, y, oz, phase
    for (let i = 0; i < count; i++) {
      arr[i * 4] = (Math.random() - 0.5) * 56;
      arr[i * 4 + 1] = Math.random() * 26;
      arr[i * 4 + 2] = (Math.random() - 0.5) * 56;
      arr[i * 4 + 3] = Math.random() * Math.PI * 2;
    }
    return arr;
  }, []);

  useFrame(({ clock }, rawDelta) => {
    const mesh = meshRef.current;
    if (!mesh) return;
    const dt = Math.min(rawDelta, 0.05);
    const hideInTunnel = vehicleRuntime.tunnelDarkness > 0.65;
    mesh.visible = !hideInTunnel;
    if (hideInTunnel) return;

    const t = clock.getElapsedTime();
    const cx = vehicleRuntime.position.x;
    const cy = vehicleRuntime.position.y;
    const cz = vehicleRuntime.position.z;

    for (let i = 0; i < count; i++) {
      const ph = flakes[i * 4 + 3];
      let ox = flakes[i * 4] + Math.sin(t * 1.1 + ph) * 1.2 * dt;
      let y = flakes[i * 4 + 1] - (2.3 + (i % 5) * 0.35) * dt;
      let oz = flakes[i * 4 + 2] + Math.cos(t * 0.9 + ph) * 0.9 * dt;
      if (y < -1) {
        y = 24 + Math.random() * 4;
        ox = (Math.random() - 0.5) * 56;
        oz = (Math.random() - 0.5) * 56;
      }
      flakes[i * 4] = ox;
      flakes[i * 4 + 1] = y;
      flakes[i * 4 + 2] = oz;

      const s = 0.075 + (i % 4) * 0.025;
      tmpDummy.position.set(cx + ox, cy + y, cz + oz);
      tmpDummy.rotation.set(t + ph, t * 0.7, 0);
      tmpDummy.scale.set(s, s, s);
      tmpDummy.updateMatrix();
      mesh.setMatrixAt(i, tmpDummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  });

  return (
    <instancedMesh ref={meshRef} args={[undefined, undefined, count]} frustumCulled={false}>
      <octahedronGeometry args={[1, 0]} />
      <meshBasicMaterial color="#ffffff" transparent opacity={0.86} depthWrite={false} />
    </instancedMesh>
  );
}

/**
 * 全 100 关动态随机天气与隧道光影联动核心（WeatherSystem）：
 * - 晴天 / 多云黄昏 / 小雨 / 暴雨 / 飘雪 / 清晨薄雾 6 种写实 3D 天气
 * - 自动联动雨滴/雪花粒子、柔和雨声环境音、雨刮/车灯语音提醒、路面湿滑抓地力与进出隧道自然暗化过渡！
 */
export function WeatherSystem({ isUnderground }: { isUnderground: boolean }) {
  const { scene } = useThree();
  const weather = useGameStore((s) => s.weather);
  const currentLevelId = useGameStore((s) => s.currentLevelId);
  const levelResetNonce = useGameStore((s) => s.levelResetNonce);
  const isLevelLoading = useGameStore((s) => s.isLevelLoading);
  const alphabetChallengeActive = useGameStore((s) => s.alphabetChallengeActive);
  const screen = useGameStore((s) => s.screen);

  const preset = WEATHER_PRESETS[weather];
  const ambientRef = useRef<THREE.AmbientLight>(null);
  const hemiRef = useRef<THREE.HemisphereLight>(null);
  const sunRef = useRef<THREE.DirectionalLight>(null);
  const warnedKeyRef = useRef('');

  // Sync grip factor & ambient rain audio
  useEffect(() => {
    vehicleRuntime.weatherGripFactor = isUnderground ? 1.0 : preset.gripFactor;
    if (screen === 'playing' && !isUnderground && (weather === 'light_rain' || weather === 'heavy_rain')) {
      soundFX.startRainAmbient(weather === 'heavy_rain');
    } else {
      soundFX.stopRainAmbient();
    }
    return () => {
      soundFX.stopRainAmbient();
    };
  }, [weather, screen, isUnderground, preset.gripFactor]);

  // Friendly voice reminder for rain / fog / sunset once level loading & ABC finish!
  useEffect(() => {
    if (screen !== 'playing' || isUnderground || isLevelLoading || alphabetChallengeActive) return;
    const key = `${currentLevelId}-${levelResetNonce}-${weather}`;
    if (warnedKeyRef.current === key) return;
    warnedKeyRef.current = key;

    if (weather === 'sunset') {
      const st = useGameStore.getState();
      if (st.headlightMode === 'off') st.setHeadlightMode('low');
      return;
    }

    if (weather === 'light_rain' || weather === 'heavy_rain') {
      const t = setTimeout(() => {
        const st = useGameStore.getState();
        if (st.screen === 'playing' && !st.isLevelLoading && !st.alphabetChallengeActive) {
          voiceGuide.speak('下雨啦，快打开雨刮器和近光灯吧！', false);
          st.showToast('🌧️ 下雨路滑！点击顶部【雨刮】与【车灯】安全驾驶哦');
        }
      }, 2400);
      return () => clearTimeout(t);
    }

    if (weather === 'foggy') {
      const t = setTimeout(() => {
        const st = useGameStore.getState();
        if (st.screen === 'playing' && !st.isLevelLoading && !st.alphabetChallengeActive) {
          voiceGuide.speak('起雾啦，快打开车灯照亮前方吧！', false);
          st.showToast('🌫️ 清晨薄雾！点击顶部【车灯】照亮前方道路');
        }
      }, 2400);
      return () => clearTimeout(t);
    }
  }, [weather, currentLevelId, levelResetNonce, isLevelLoading, alphabetChallengeActive, screen, isUnderground]);

  // Dynamically blend sunlight, ambient light & fog with live tunnelDarkness (0..1) every frame!
  useFrame(() => {
    const td = isUnderground ? 0 : vehicleRuntime.tunnelDarkness;
    const baseAmb = isUnderground ? 0.28 : preset.ambientIntensity;
    const baseHemi = isUnderground ? 0.42 : preset.hemiIntensity;
    const baseSun = isUnderground ? 0.48 : preset.sunIntensity;

    // Inside tunnel: smoothly dim sunlight so vehicle's real SpotLight headlights dramatically illuminate tunnel walls!
    if (ambientRef.current) {
      ambientRef.current.intensity = THREE.MathUtils.lerp(baseAmb, 0.12, td);
    }
    if (hemiRef.current) {
      hemiRef.current.intensity = THREE.MathUtils.lerp(baseHemi, 0.14, td);
    }
    if (sunRef.current) {
      sunRef.current.intensity = THREE.MathUtils.lerp(baseSun, 0.08, td);
      // Keep shadow camera centered loosely around player for crisp shadows across 1400m roads!
      const px = vehicleRuntime.position.x;
      const pz = vehicleRuntime.position.z;
      sunRef.current.position.set(
        px + preset.sunPos[0] * 0.6,
        Math.max(24, preset.sunPos[1] * 1.1),
        pz + preset.sunPos[2] * 0.6
      );
      sunRef.current.target.position.set(px, vehicleRuntime.position.y, pz);
      sunRef.current.target.updateMatrixWorld();
    }

    // Update scene background & fog smoothly
    tmpBgCol.set(isUnderground ? '#0f172a' : preset.bgColor).lerp(darkTunnelCol, td * 0.85);
    if (scene.background instanceof THREE.Color) {
      scene.background.copy(tmpBgCol);
    }
    if (scene.fog instanceof THREE.FogExp2) {
      tmpFogCol.set(isUnderground ? '#0f172a' : preset.fogColor).lerp(darkTunnelCol, td * 0.75);
      scene.fog.color.copy(tmpFogCol);
      const baseDensity = isUnderground ? 0.0085 : preset.fogDensity;
      scene.fog.density = THREE.MathUtils.lerp(baseDensity, 0.0042, td);
    }
  });

  const isRain = !isUnderground && (weather === 'light_rain' || weather === 'heavy_rain');
  const isSnow = !isUnderground && weather === 'snowy';

  return (
    <>
      <color attach="background" args={[isUnderground ? '#0f172a' : preset.bgColor]} />
      <fogExp2
        attach="fog"
        args={[isUnderground ? '#0f172a' : preset.fogColor, isUnderground ? 0.0085 : preset.fogDensity]}
      />

      {!isUnderground && (
        <Sky
          distance={4500}
          sunPosition={preset.sunPos}
          turbidity={preset.skyTurbidity}
          rayleigh={preset.skyRayleigh}
          mieCoefficient={weather === 'foggy' ? 0.018 : 0.0045}
          mieDirectionalG={0.8}
        />
      )}

      <ambientLight ref={ambientRef} intensity={isUnderground ? 0.28 : preset.ambientIntensity} color="#e2e8f0" />
      <hemisphereLight
        ref={hemiRef}
        args={[
          isUnderground ? '#cbd5e1' : isRain ? '#94a3b8' : '#dbeafe',
          isUnderground ? '#1e293b' : isSnow ? '#cbd5e1' : '#475569',
          isUnderground ? 0.42 : preset.hemiIntensity
        ]}
      />
      <directionalLight
        ref={sunRef}
        position={[preset.sunPos[0] * 0.6, Math.max(24, preset.sunPos[1] * 1.1), preset.sunPos[2] * 0.6]}
        intensity={isUnderground ? 0.48 : preset.sunIntensity}
        color={isUnderground ? '#e2e8f0' : preset.sunColor}
        castShadow
        shadow-mapSize-width={2048}
        shadow-mapSize-height={2048}
        shadow-bias={-0.00035}
        shadow-normalBias={0.03}
        shadow-radius={3.2}
        shadow-camera-left={-95}
        shadow-camera-right={95}
        shadow-camera-top={95}
        shadow-camera-bottom={-95}
        shadow-camera-near={5}
        shadow-camera-far={280}
      />

      {isRain && <RainParticles heavy={weather === 'heavy_rain'} />}
      {isSnow && <SnowParticles />}
    </>
  );
}
