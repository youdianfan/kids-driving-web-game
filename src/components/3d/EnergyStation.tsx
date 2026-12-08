import React, { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { RigidBody } from '@react-three/rapier';
import * as THREE from 'three';
import type { EnergyStationConfig } from '../../config/levelsConfig';
import { useGameStore } from '../../store/useGameStore';
import { vehicleRuntime } from '../../utils/vehicleRuntime';
import { voiceGuide } from '../../utils/voiceGuide';

/**
 * 动态生成高清 92# / 95# 加油车道地面喷涂标线纹理（黄色停车框 + 醒目白色/黄色大字）
 */
function createFuelLaneGroundTexture(grade: '92#' | '95#' | 'EV'): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.clearRect(0, 0, 512, 512);

  // Subtle tinted lane bay background
  ctx.fillStyle =
    grade === 'EV'
      ? 'rgba(16, 185, 129, 0.22)'
      : grade === '95#'
        ? 'rgba(249, 115, 22, 0.22)'
        : 'rgba(234, 179, 8, 0.18)';
  ctx.fillRect(22, 22, 468, 468);

  // Crisp yellow painted parking box border
  ctx.strokeStyle = grade === 'EV' ? '#34d399' : '#facc15';
  ctx.lineWidth = 18;
  ctx.strokeRect(24, 24, 464, 464);

  // Inner corner ticks
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 6;
  ctx.strokeRect(48, 48, 416, 416);

  // Bold road-painted grade label
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = grade === '95#' ? '#fde047' : '#ffffff';
  ctx.font = '900 128px "Arial Black", "PingFang SC", sans-serif';
  ctx.fillText(grade === 'EV' ? '⚡EV' : grade, 256, 200);

  ctx.fillStyle = grade === 'EV' ? '#a7f3d0' : '#facc15';
  ctx.font = '900 66px "PingFang SC", "Microsoft YaHei", sans-serif';
  ctx.fillText(grade === 'EV' ? '超级快充' : '汽油车道', 256, 336);

  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.font = '700 32px "PingFang SC", "Microsoft YaHei", sans-serif';
  ctx.fillText(
    grade === '92#' ? '1号岛 · 经济实惠' : grade === '95#' ? '2号岛 · 高标号劲享' : '停稳即充',
    256,
    416
  );

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

function createCanopySignTexture(isElectric: boolean): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 96;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = isElectric ? '#065f46' : '#b91c1c';
  ctx.fillRect(0, 0, 512, 96);
  ctx.fillStyle = '#fef08a';
  ctx.font = '900 42px "PingFang SC", "Microsoft YaHei", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(isElectric ? '⚡ 新能源超充站 · FAST CHARGE' : '⛽ 92#  |  加油站  |  95#', 256, 48);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * 写实现代双岛加油站（92# / 95# 分标号地面喷涂标识 + 双加油岛 + 高清招牌）& 新能源超充站
 */
export function EnergyStation({ station }: { station: EnergyStationConfig }) {
  const pulseRef = useRef<THREE.Mesh>(null);
  const isElectric = station.energyType === 'electric';

  const lane92Tex = useMemo(() => createFuelLaneGroundTexture(isElectric ? 'EV' : '92#'), [isElectric]);
  const lane95Tex = useMemo(() => (isElectric ? null : createFuelLaneGroundTexture('95#')), [isElectric]);
  const canopyTex = useMemo(() => createCanopySignTexture(isElectric), [isElectric]);

  useFrame(({ clock }) => {
    if (pulseRef.current) {
      const s = 1 + Math.sin(clock.getElapsedTime() * 4) * 0.08;
      pulseRef.current.scale.set(s, s, s);
    }

    const state = useGameStore.getState();
    if (state.screen !== 'playing') return;

    const pos =
      state.playerControlMode === 'walking' ? vehicleRuntime.playerCharPos : vehicleRuntime.position;
    const dist = Math.hypot(pos.x - station.position[0], pos.z - station.position[2]);
    const dy = Math.abs(pos.y - station.position[1]);

    if (dist < 6.4 && dy < 2.2) {
      if (
        state.activeInteraction?.type !== 'energy_station' ||
        state.activeInteraction.stationId !== station.id
      ) {
        state.setActiveInteraction({
          type: 'energy_station',
          stationId: station.id,
          energyType: station.energyType,
          label: station.label
        });
        const isFull = state.fuel >= 99.5;
        voiceGuide.speak(
          isFull
            ? isElectric
              ? '电量已经充满啦，不用再充电啦！'
              : '油箱已经加满啦，不用再加油啦！'
            : isElectric
              ? '到充电站啦，可以充满电哦！'
              : '到加油站啦，可以加满油哦！',
          true
        );
      }
    } else if (
      state.activeInteraction?.type === 'energy_station' &&
      state.activeInteraction.stationId === station.id
    ) {
      state.setActiveInteraction(null);
    }
  });

  const brandColor = isElectric ? '#059669' : '#dc2626';
  const accentColor = isElectric ? '#34d399' : '#f59e0b';

  return (
    <group position={station.position} rotation={[0, station.rotationY, 0]}>
      {/* High-Res Painted Ground Markings: Left Lane 92# Gasoline & Right Lane 95# Gasoline (or EV Supercharge) */}
      {isElectric ? (
        <mesh position={[0, 0.04, 0.2]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <planeGeometry args={[5.2, 6.2]} />
          <meshStandardMaterial map={lane92Tex} transparent roughness={0.82} depthWrite={false} />
        </mesh>
      ) : (
        <>
          <mesh position={[-1.85, 0.04, 0.3]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
            <planeGeometry args={[3.3, 6.0]} />
            <meshStandardMaterial map={lane92Tex} transparent roughness={0.82} depthWrite={false} />
          </mesh>
          <mesh position={[1.85, 0.04, 0.3]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
            <planeGeometry args={[3.3, 6.0]} />
            <meshStandardMaterial map={lane95Tex!} transparent roughness={0.82} depthWrite={false} />
          </mesh>
        </>
      )}

      {/* Concrete Pump Island + Twin Dispensers (92# Left Island 1 & 95# Right Island 2) + Steel Canopy Columns */}
      <RigidBody type="fixed" colliders="cuboid">
        <group position={[0, 0, -3.9]}>
          <mesh position={[0, 0.16, 0]} castShadow receiveShadow>
            <boxGeometry args={[6.2, 0.32, 1.5]} />
            <meshStandardMaterial color="#94a3b8" roughness={0.85} />
          </mesh>
          {/* Left (92#) & Right (95#) Realistic Fuel Dispensers with Nozzle Hoses */}
          {[
            { dx: -1.65, trim: isElectric ? '#10b981' : '#16a34a' },
            { dx: 1.65, trim: isElectric ? '#10b981' : '#ea580c' }
          ].map(({ dx, trim }, i) => (
            <group key={i} position={[dx, 0.32, 0]}>
              <mesh position={[0, 1.08, 0]} castShadow>
                <boxGeometry args={[0.98, 2.16, 0.58]} />
                <meshStandardMaterial color="#f8fafc" metalness={0.35} roughness={0.28} />
              </mesh>
              <mesh position={[0, 1.05, 0]}>
                <boxGeometry args={[1.02, 0.38, 0.6]} />
                <meshStandardMaterial color={trim} />
              </mesh>
              {/* Digital Price & Grade LED Display */}
              <mesh position={[0, 1.52, 0.3]}>
                <planeGeometry args={[0.68, 0.36]} />
                <meshStandardMaterial color="#0f172a" emissive={trim} emissiveIntensity={1.25} />
              </mesh>
              {/* Flexible Rubber Fuel Hose & Nozzle */}
              <mesh position={[0.56, 1.05, 0.1]} rotation={[0, 0, 0.25]}>
                <cylinderGeometry args={[0.025, 0.025, 1.1, 8]} />
                <meshStandardMaterial color="#18181b" roughness={0.85} />
              </mesh>
            </group>
          ))}
          {/* Brushed Metal Canopy Support Columns */}
          <mesh position={[-2.8, 2.25, 0]} castShadow>
            <boxGeometry args={[0.38, 4.5, 0.38]} />
            <meshStandardMaterial color="#cbd5e1" metalness={0.68} roughness={0.28} />
          </mesh>
          <mesh position={[2.8, 2.25, 0]} castShadow>
            <boxGeometry args={[0.38, 4.5, 0.38]} />
            <meshStandardMaterial color="#cbd5e1" metalness={0.68} roughness={0.28} />
          </mesh>
        </group>
      </RigidBody>

      {/* Illuminated Modern Forecourt Canopy with Crisp 92# / 95# Fascia Signboard */}
      <mesh position={[0, 4.55, -1.5]} castShadow>
        <boxGeometry args={[7.8, 0.62, 6.8]} />
        <meshStandardMaterial color="#f8fafc" metalness={0.3} roughness={0.35} />
      </mesh>
      <mesh position={[0, 4.55, 1.92]}>
        <planeGeometry args={[7.7, 0.56]} />
        <meshStandardMaterial
          map={canopyTex}
          emissiveMap={canopyTex}
          emissive="#ffffff"
          emissiveIntensity={0.65}
        />
      </mesh>
      <mesh position={[0, 4.22, -1.5]}>
        <boxGeometry args={[5.6, 0.06, 4.4]} />
        <meshStandardMaterial color="#ffffff" emissive="#fef9c3" emissiveIntensity={1.45} />
      </mesh>

      <mesh ref={pulseRef} position={[0, 2.85, 0]}>
        <octahedronGeometry args={[0.36, 0]} />
        <meshStandardMaterial color={accentColor} emissive={accentColor} emissiveIntensity={1.25} />
      </mesh>
    </group>
  );
}
