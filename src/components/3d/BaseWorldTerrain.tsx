import React, { useMemo } from 'react';
import { RigidBody } from '@react-three/rapier';
import * as THREE from 'three';
import { useGameStore } from '../../store/useGameStore';
import { getCityTextures } from '../../utils/proceduralTextures';

/**
 * 全 100 关通用底层世界大地（BaseWorldTerrain）：
 * 1. 4000m × 4000m 超大连续写实大地网格与实体物理碰撞体（y = 0 齐平），完美承载 1400m 超长高速公路与所有 100 关！
 * 2. 联动动态天气系统：雨天湿滑反光路面、雪天银装素裹草地与山峰。
 * 3. 360° 远景连绵起伏山脉与严格贴地（y = 0）的外围城市建筑群，高空鸟瞰或长途驰骋绝无断层。
 */
export function BaseWorldTerrain({ groundY = 0 }: { groundY?: number }) {
  const weather = useGameStore((s) => s.weather);
  const isSnowy = weather === 'snowy';
  const isRainy = weather === 'light_rain' || weather === 'heavy_rain';
  const textures = useMemo(() => getCityTextures(), []);

  // Configure large world-scale grass tiling cleanly without mutating shared base repeat
  const wideGrass = useMemo(() => {
    const g = textures.grass.clone();
    g.repeat.set(160, 160);
    g.needsUpdate = true;
    return g;
  }, [textures.grass]);

  const wideGrassBump = useMemo(() => {
    const gb = textures.grassBump.clone();
    gb.repeat.set(160, 160);
    gb.needsUpdate = true;
    return gb;
  }, [textures.grassBump]);

  // 360° Distant Mountain Range Encircling the Horizon (r ≈ 920..1080m, well clear of 1400m highways!)
  const distantMountains = useMemo(() => {
    const peaks: { x: number; z: number; r: number; h: number; color: string }[] = [];
    const count = 32;
    for (let i = 0; i < count; i++) {
      const ang = (i / count) * Math.PI * 2;
      const dist = 940 + (i % 3) * 65;
      const r = 110 + (i % 4) * 32;
      const h = 88 + (i % 5) * 28;
      peaks.push({
        x: Math.cos(ang) * dist,
        z: Math.sin(ang) * dist,
        r,
        h,
        color: i % 2 === 0 ? '#4d6b53' : '#5b7562'
      });
    }
    return peaks;
  }, []);

  // Outer Connected Urban City Blocks (Grounded strictly at y = groundY)
  const outerCityBlocks = useMemo(
    () => [
      { x: -240, z: -260, w: 36, h: 52, d: 30, style: 'glass' },
      { x: -165, z: -310, w: 30, h: 72, d: 28, style: 'dark' },
      { x: 165, z: -310, w: 32, h: 66, d: 28, style: 'glass' },
      { x: 240, z: -230, w: 32, h: 62, d: 28, style: 'dark' },
      { x: 255, z: -80, w: 30, h: 48, d: 30, style: 'apt' },
      { x: 260, z: 65, w: 32, h: 64, d: 28, style: 'glass' },
      { x: 245, z: 215, w: 30, h: 52, d: 28, style: 'comm' },
      { x: 175, z: 310, w: 34, h: 58, d: 28, style: 'dark' },
      { x: -175, z: 310, w: 32, h: 56, d: 28, style: 'glass' },
      { x: -245, z: 215, w: 30, h: 50, d: 28, style: 'comm' },
      { x: -255, z: 75, w: 32, h: 60, d: 28, style: 'dark' },
      { x: -255, z: -85, w: 30, h: 68, d: 28, style: 'glass' }
    ],
    []
  );

  const roadRoughness = isRainy ? 0.24 : 0.86;
  const roadMetalness = isRainy ? 0.28 : 0.04;

  return (
    <group position={[0, groundY, 0]}>
      {/* 1. Massive 4000m × 4000m Continuous Ground Plane + Solid Fixed Rapier Collider (Top = y 0.0) */}
      <RigidBody type="fixed" colliders="cuboid">
        <mesh position={[0, -0.5, 0]} receiveShadow>
          <boxGeometry args={[4000, 1, 4000]} />
          <meshStandardMaterial
            map={wideGrass}
            bumpMap={wideGrassBump}
            bumpScale={0.05}
            color={isSnowy ? '#e2edf7' : isRainy ? '#6b7d6e' : '#ffffff'}
            roughness={isSnowy ? 0.88 : isRainy ? 0.65 : 0.95}
          />
        </mesh>
      </RigidBody>

      {/* 2. Connected Outer Urban Asphalt Road Grid (Never Abruptly Cuts Off!) */}
      {[-340, 340].map((rz) => (
        <group key={`ew-road-${rz}`} position={[0, 0.008, rz]}>
          <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
            <planeGeometry args={[920, 18]} />
            <meshStandardMaterial map={textures.asphalt} roughness={roadRoughness} metalness={roadMetalness} />
          </mesh>
        </group>
      ))}
      {[-280, 280].map((rx) => (
        <group key={`ns-road-${rx}`} position={[rx, 0.009, 0]}>
          <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
            <planeGeometry args={[18, 1280]} />
            <meshStandardMaterial map={textures.asphalt} roughness={roadRoughness} metalness={roadMetalness} />
          </mesh>
        </group>
      ))}
      {/* Continuous North-South Arterial Spine Extension Beyond All Playable Roads */}
      <mesh position={[0, 0.005, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[15.5, 1680]} />
        <meshStandardMaterial map={textures.asphalt} roughness={roadRoughness} metalness={roadMetalness} />
      </mesh>

      {/* 3. Outer Urban Skyline Blocks — ALL Strictly Grounded at y = 0 */}
      {outerCityBlocks.map((b, idx) => {
        const isGlass = b.style === 'glass' || b.style === 'dark';
        const tex =
          b.style === 'glass'
            ? textures.glassTower
            : b.style === 'dark'
              ? textures.darkTowerFacade
              : b.style === 'apt'
                ? textures.apartmentFacade
                : textures.commercialFacade;
        return (
          <group key={`ob-${idx}`} position={[b.x, 0, b.z]}>
            <mesh position={[0, b.h * 0.5, 0]} receiveShadow>
              <boxGeometry args={[b.w, b.h, b.d]} />
              <meshPhysicalMaterial
                map={tex}
                roughness={isGlass ? 0.14 : 0.72}
                metalness={isGlass ? 0.85 : 0.12}
                clearcoat={isGlass ? 0.9 : 0}
              />
            </mesh>
            {isSnowy && (
              <mesh position={[0, b.h + 0.35, 0]}>
                <boxGeometry args={[b.w + 0.4, 0.7, b.d + 0.4]} />
                <meshStandardMaterial color="#f1f5f9" roughness={0.85} />
              </mesh>
            )}
          </group>
        );
      })}

      {/* 4. 360° Distant Rolling Mountain Range Framing the Horizon */}
      {distantMountains.map((m, idx) => (
        <mesh key={`dm-${idx}`} position={[m.x, m.h * 0.42, m.z]}>
          <coneGeometry args={[m.r, m.h, 7]} />
          <meshStandardMaterial color={isSnowy ? '#cbd9e8' : m.color} roughness={0.96} />
        </mesh>
      ))}
    </group>
  );
}
