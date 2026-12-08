import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { CuboidCollider, RigidBody } from '@react-three/rapier';
import * as THREE from 'three';
import type { TunnelConfig } from '../../config/levelsConfig';
import { useGameStore } from '../../store/useGameStore';
import { carAudio } from '../../utils/CarAudio';
import { vehicleRuntime } from '../../utils/vehicleRuntime';
import { voiceGuide } from '../../utils/voiceGuide';

/**
 * Draw crisp Chinese Highway Blue-and-White Tunnel Portal Gantry Signboard
 */
function createTunnelPortalSignTexture(name: string, lengthM: number, speedLimit: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 768;
  c.height = 176;
  const ctx = c.getContext('2d')!;

  // Authentic Highway Blue Background
  ctx.fillStyle = '#075985';
  ctx.fillRect(0, 0, 768, 176);

  // Double Crisp White Reflective Border
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 8;
  ctx.strokeRect(8, 8, 752, 160);

  // Left: Red-Rim Speed Limit Circle
  ctx.beginPath();
  ctx.arc(92, 88, 54, 0, Math.PI * 2);
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  ctx.lineWidth = 11;
  ctx.strokeStyle = '#dc2626';
  ctx.stroke();
  ctx.fillStyle = '#0f172a';
  ctx.font = '900 44px "Arial Black", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(`${speedLimit}`, 92, 91);

  // Center-Right: Bold Tunnel Name & Length
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 46px "Microsoft YaHei", "PingFang SC", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`${name}  ${lengthM}m`, 176, 66);

  // Bottom Instruction
  ctx.fillStyle = '#fde047';
  ctx.font = '800 28px "Microsoft YaHei", "PingFang SC", sans-serif';
  ctx.fillText('💡 隧道通行 · 请开启近光灯减速慢行', 176, 126);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Yellow-black reflective chevron tunnel portal crash-attenuator texture
 */
let cachedPortalHazardTex: THREE.CanvasTexture | null = null;
function getPortalHazardTex(): THREE.CanvasTexture {
  if (cachedPortalHazardTex) return cachedPortalHazardTex;
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#facc15';
  ctx.fillRect(0, 0, 128, 256);
  ctx.fillStyle = '#111827';
  for (let y = -64; y < 320; y += 52) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(128, y + 32);
    ctx.lineTo(128, y + 58);
    ctx.lineTo(0, y + 26);
    ctx.closePath();
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  cachedPortalHazardTex = tex;
  return tex;
}

/**
 * Single Arched 3D Highway/Mountain/Urban Tunnel Structure
 */
function SingleTunnelMesh({ tunnel }: { tunnel: TunnelConfig }) {
  const weather = useGameStore((s) => s.weather);
  const isSnowy = weather === 'snowy';
  const length = Math.max(40, Math.abs(tunnel.zStart - tunnel.zEnd));
  const centerZ = (tunnel.zStart + tunnel.zEnd) * 0.5;
  const halfW = tunnel.width * 0.5;
  const wallH = 3.4;
  const archR = Math.min(halfW * 0.65, 5.2);
  const crownY = wallH + archR;
  const isLong = length >= 140;

  const signTex = useMemo(
    () => createTunnelPortalSignTexture(tunnel.name, Math.round(length), tunnel.speedLimit),
    [tunnel.name, length, tunnel.speedLimit]
  );
  const hazardTex = useMemo(() => getPortalHazardTex(), []);

  useEffect(() => {
    return () => {
      signTex.dispose();
    };
  }, [signTex]);

  // Overhead LED light strips spaced every 15m
  const ledOffsetsZ = useMemo(() => {
    const arr: number[] = [];
    for (let z = -length * 0.5 + 10; z <= length * 0.5 - 10; z += 15) {
      arr.push(z);
    }
    return arr;
  }, [length]);

  // Side reflective yellow delineators spaced every 14m
  const delineatorOffsetsZ = useMemo(() => {
    const arr: number[] = [];
    for (let z = -length * 0.5 + 8; z <= length * 0.5 - 8; z += 14) {
      arr.push(z);
    }
    return arr;
  }, [length]);

  // Jet ventilation fans every 55m inside long tunnels
  const fanOffsetsZ = useMemo(() => {
    if (!isLong) return [];
    const arr: number[] = [];
    for (let z = -length * 0.5 + 36; z <= length * 0.5 - 36; z += 55) {
      arr.push(z);
    }
    return arr;
  }, [isLong, length]);

  const fanBladesRef = useRef<(THREE.Mesh | null)[]>([]);
  useFrame((_, rawDelta) => {
    if (fanOffsetsZ.length === 0) return;
    const dt = Math.min(rawDelta, 0.05);
    fanBladesRef.current.forEach((m) => {
      if (m) m.rotation.z += dt * 11;
    });
  });

  return (
    <group position={[tunnel.centerX, tunnel.baseY, centerZ]}>
      {/* Flush Dark-Grey Tunnel Interior Asphalt Roadway (Strictly Covers Any Underlying Grass!) */}
      <mesh position={[0, 0.028, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[tunnel.width + 0.4, length + 2.0]} />
        <meshStandardMaterial color="#262c36" roughness={0.82} metalness={0.08} />
      </mesh>
      {/* Crisp White Tunnel Interior Lane Centerline & Edge Lines */}
      <mesh position={[-halfW + 0.45, 0.034, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[0.18, length]} />
        <meshStandardMaterial color="#e2e8f0" roughness={0.7} />
      </mesh>
      <mesh position={[halfW - 0.45, 0.034, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[0.18, length]} />
        <meshStandardMaterial color="#e2e8f0" roughness={0.7} />
      </mesh>

      {/* Left & Right Solid Concrete Tunnel Side Walls (Full Physics Anti-Penetration!) */}
      <RigidBody type="fixed" colliders={false}>
        <CuboidCollider args={[0.8, 3.6, length * 0.5]} position={[-halfW - 0.8, 3.6, 0]} />
        <CuboidCollider args={[0.8, 3.6, length * 0.5]} position={[halfW + 0.8, 3.6, 0]} />
      </RigidBody>

      {/* Interior Matte Concrete Side Walls + Reflective White Lower Ceramic Tile Band */}
      {[-halfW - 0.4, halfW + 0.4].map((wx, idx) => (
        <group key={`twall-${idx}`} position={[wx, 0, 0]}>
          <mesh position={[0, wallH * 0.5 + 0.4, 0]} receiveShadow>
            <boxGeometry args={[0.8, wallH + 0.8, length]} />
            <meshStandardMaterial color="#3b4554" roughness={0.86} />
          </mesh>
          {/* Bright Ceramic Lower Reflective Side Strip */}
          <mesh position={[wx < 0 ? 0.42 : -0.42, 1.1, 0]}>
            <boxGeometry args={[0.06, 1.65, length - 0.4]} />
            <meshStandardMaterial color="#d1dbe8" roughness={0.42} />
          </mesh>
        </group>
      ))}

      {/* True Upward-Curving Arched Concrete Vault Ceiling (thetaStart = PI/2 -> cos(theta) <= 0 -> +Y Dome! ZERO Road Blockage!) */}
      <mesh
        position={[0, wallH, 0]}
        rotation={[Math.PI / 2, 0, 0]}
        scale={[halfW / archR + 0.06, 1, 1]}
      >
        <cylinderGeometry args={[archR, archR, length, 24, 1, true, Math.PI / 2, Math.PI]} />
        <meshStandardMaterial color="#2b3340" roughness={0.92} side={THREE.DoubleSide} />
      </mesh>

      {/* Hollowed 3-Piece Exterior Mountain Framing (Left Flank, Right Flank, Top Ridge ONLY — Strictly Clear of Tunnel Bore!) */}
      <mesh position={[-halfW - 14.8, (crownY + 4.0) * 0.5, 0]} castShadow receiveShadow>
        <boxGeometry args={[27.2, crownY + 4.0, length - 2.6]} />
        <meshStandardMaterial color={isSnowy ? '#d7e4f0' : '#4a6b48'} roughness={0.95} />
      </mesh>
      <mesh position={[halfW + 14.8, (crownY + 4.0) * 0.5, 0]} castShadow receiveShadow>
        <boxGeometry args={[27.2, crownY + 4.0, length - 2.6]} />
        <meshStandardMaterial color={isSnowy ? '#d7e4f0' : '#4a6b48'} roughness={0.95} />
      </mesh>
      {/* Top Mountain Ridge Strictly ABOVE crownY (Bottom = crownY + 0.2 -> 100% Impossible to Enter Tunnel Portal!) */}
      <mesh position={[0, crownY + 3.2, 0]} castShadow receiveShadow>
        <boxGeometry args={[tunnel.width + 56, 6.0, length - 2.6]} />
        <meshStandardMaterial color={isSnowy ? '#e2ecf5' : '#52734e'} roughness={0.96} />
      </mesh>

      {/* Entry (+Z) & Exit (-Z) Concrete Portal Frames + Hazard Crash Attenuators + Blue-White Sign + Green Lane Signals */}
      {[length * 0.5, -length * 0.5].map((pz, idx) => {
        const isEntry = idx === 0;
        const signFaceZ = isEntry ? 0.78 : -0.78;
        return (
          <group key={`portal-${idx}`} position={[0, 0, pz]}>
            {/* Portal Headwall Lintel Beam Strictly Above Clear Passage Height (Bottom at crownY - 0.45) */}
            <mesh position={[0, crownY + 1.35, 0]} castShadow receiveShadow>
              <boxGeometry args={[tunnel.width + 6.8, 3.5, 1.4]} />
              <meshStandardMaterial color="#64748b" roughness={0.82} />
            </mesh>
            {/* Portal Left & Right Flank Retaining Pillars (Outside Roadway Width) */}
            {[-halfW - 1.65, halfW + 1.65].map((px, pi) => (
              <group key={`ppier-${pi}`} position={[px, 0, 0]}>
                <mesh position={[0, (crownY + 2.8) * 0.5, 0]} castShadow receiveShadow>
                  <boxGeometry args={[2.5, crownY + 2.8, 1.6]} />
                  <meshStandardMaterial color="#64748b" roughness={0.82} />
                </mesh>
                {/* Yellow-Black Reflective Portal Crash Cushion */}
                <mesh position={[px < 0 ? 1.3 : -1.3, 1.45, isEntry ? 0.85 : -0.85]}>
                  <boxGeometry args={[0.65, 2.9, 0.55]} />
                  <meshStandardMaterial map={hazardTex} roughness={0.45} />
                </mesh>
              </group>
            ))}

            {/* Overhead Blue-and-White Highway Tunnel Name & Speed Limit Signboard */}
            <mesh position={[0, crownY + 1.45, signFaceZ]} rotation={[0, isEntry ? 0 : Math.PI, 0]}>
              <planeGeometry args={[11.4, 2.55]} />
              <meshStandardMaterial
                map={signTex}
                emissiveMap={signTex}
                emissive="#ffffff"
                emissiveIntensity={0.5}
              />
            </mesh>

            {/* Twin Green Portal Open-Lane LED Signal Indicators */}
            {[-3.4, 3.4].map((lx, li) => (
              <mesh key={`psig-${li}`} position={[lx, crownY - 0.15, signFaceZ]}>
                <circleGeometry args={[0.28, 16]} />
                <meshStandardMaterial
                  color="#22c55e"
                  emissive="#22c55e"
                  emissiveIntensity={3.2}
                  toneMapped={false}
                  side={THREE.DoubleSide}
                />
              </mesh>
            ))}
          </group>
        );
      })}

      {/* Interior Overhead LED Linear Light Strips Every 15m (Mounted Cleanly Along True Upper Arch Crown!) */}
      {ledOffsetsZ.map((lz, i) => (
        <group key={`tled-${i}`} position={[0, crownY - 0.35, lz]}>
          <mesh>
            <boxGeometry args={[tunnel.width * 0.44, 0.14, 2.8]} />
            <meshStandardMaterial
              color="#ffffff"
              emissive="#e0f2fe"
              emissiveIntensity={2.8}
              toneMapped={false}
            />
          </mesh>
          {i % 2 === 0 && (
            <pointLight position={[0, -1.2, 0]} intensity={16} distance={28} color="#e0f2fe" />
          )}
        </group>
      ))}

      {/* Left & Right Yellow Reflective Outline Delineator Studs */}
      {delineatorOffsetsZ.map((dz, i) => (
        <React.Fragment key={`tdel-${i}`}>
          <mesh position={[-halfW + 0.08, 0.82, dz]}>
            <boxGeometry args={[0.12, 0.24, 0.55]} />
            <meshStandardMaterial
              color="#facc15"
              emissive="#facc15"
              emissiveIntensity={2.4}
              toneMapped={false}
            />
          </mesh>
          <mesh position={[halfW - 0.08, 0.82, dz]}>
            <boxGeometry args={[0.12, 0.24, 0.55]} />
            <meshStandardMaterial
              color="#facc15"
              emissive="#facc15"
              emissiveIntensity={2.4}
              toneMapped={false}
            />
          </mesh>
        </React.Fragment>
      ))}

      {/* Long Tunnel Features: Spinning Ceiling Jet Ventilation Fans & Glowing Green Emergency Bay Signs */}
      {fanOffsetsZ.map((fz, i) => (
        <group key={`tfan-${i}`} position={[0, crownY - 1.15, fz]}>
          {[-2.4, 2.4].map((fx, fi) => (
            <group key={`jet-${fi}`} position={[fx, 0, 0]}>
              <mesh rotation={[Math.PI / 2, 0, 0]}>
                <cylinderGeometry args={[0.62, 0.62, 2.4, 14, 1, true]} />
                <meshStandardMaterial color="#94a3b8" metalness={0.78} roughness={0.32} side={THREE.DoubleSide} />
              </mesh>
              <mesh
                ref={(el) => {
                  fanBladesRef.current[i * 2 + fi] = el;
                }}
              >
                <boxGeometry args={[1.05, 0.14, 0.06]} />
                <meshStandardMaterial color="#1e293b" metalness={0.6} />
              </mesh>
            </group>
          ))}
          {/* Green Glowing Emergency Bay Indicator on Right Wall */}
          <mesh position={[halfW - 0.06, -wallH * 0.55, 0]} rotation={[0, -Math.PI / 2, 0]}>
            <planeGeometry args={[2.2, 0.85]} />
            <meshStandardMaterial
              color="#22c55e"
              emissive="#22c55e"
              emissiveIntensity={1.6}
              toneMapped={false}
            />
          </mesh>
        </group>
      ))}
    </group>
  );
}

/**
 * 多样化 3D 隧道与连续隧道群总控（TunnelSystem）：
 * - 支持短隧道 (60~90m)、超长灯光隧道 (220~320m) 及连续隧道群
 * - 实时检测进出隧道：平滑暗化环境光（凸显真车头灯照明）、激活隧道低频空间声学混响、未开灯时温柔语音提醒开灯！
 */
export function TunnelSystem({ tunnels }: { tunnels: TunnelConfig[] }) {
  const warnedTunnelIdsRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    warnedTunnelIdsRef.current.clear();
    vehicleRuntime.inTunnel = false;
    vehicleRuntime.tunnelDarkness = 0;
    carAudio.setInTunnel(false);
    return () => {
      vehicleRuntime.inTunnel = false;
      vehicleRuntime.tunnelDarkness = 0;
      carAudio.setInTunnel(false);
    };
  }, [tunnels]);

  useFrame((_, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    const state = useGameStore.getState();
    if (state.screen !== 'playing' || tunnels.length === 0) {
      vehicleRuntime.inTunnel = false;
      vehicleRuntime.tunnelDarkness = THREE.MathUtils.damp(vehicleRuntime.tunnelDarkness, 0, 6, dt);
      carAudio.setInTunnel(false);
      return;
    }

    const pos =
      state.playerControlMode === 'walking' ? vehicleRuntime.playerCharPos : vehicleRuntime.position;

    let activeTunnel: TunnelConfig | null = null;
    for (const t of tunnels) {
      const zMin = Math.min(t.zStart, t.zEnd);
      const zMax = Math.max(t.zStart, t.zEnd);
      if (
        pos.z >= zMin &&
        pos.z <= zMax &&
        Math.abs(pos.x - t.centerX) <= t.width * 0.56 &&
        pos.y >= t.baseY - 1.0 &&
        pos.y <= t.baseY + t.height + 1.0
      ) {
        activeTunnel = t;
        break;
      }
    }

    const inside = activeTunnel !== null;
    vehicleRuntime.inTunnel = inside;
    vehicleRuntime.tunnelDarkness = THREE.MathUtils.damp(
      vehicleRuntime.tunnelDarkness,
      inside ? 1.0 : 0.0,
      inside ? 5.5 : 4.5,
      dt
    );
    carAudio.setInTunnel(inside);

    // Gentle voice reminder when entering a tunnel with headlights OFF!
    if (
      activeTunnel &&
      state.headlightMode === 'off' &&
      !state.isLevelLoading &&
      !state.alphabetChallengeActive &&
      !warnedTunnelIdsRef.current.has(activeTunnel.id)
    ) {
      warnedTunnelIdsRef.current.add(activeTunnel.id);
      voiceGuide.speak('进入隧道啦，记得打开车灯哦！', true);
      state.showToast(`🚇 进入${activeTunnel.name}！请点击右上角【车灯】打开近光灯`);
    }
  });

  if (tunnels.length === 0) return null;

  return (
    <group>
      {tunnels.map((tunnel) => (
        <SingleTunnelMesh key={tunnel.id} tunnel={tunnel} />
      ))}
    </group>
  );
}
