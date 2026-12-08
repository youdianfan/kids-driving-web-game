import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { CuboidCollider, RigidBody } from '@react-three/rapier';
import * as THREE from 'three';
import type { ServiceAreaConfig } from '../../config/levelsConfig';
import { VEHICLES_CONFIG } from '../../config/vehiclesConfig';
import { useGameStore, type ServiceAreaZone } from '../../store/useGameStore';
import { getCityTextures } from '../../utils/proceduralTextures';
import { vehicleRuntime } from '../../utils/vehicleRuntime';
import { soundFX, voiceGuide } from '../../utils/voiceGuide';
import { CartoonCharacterMesh } from './ProceduralModels';

function createSignCanvasTexture(
  title: string,
  sub: string,
  bg: string,
  border: string,
  textCol = '#ffffff'
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 144;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 512, 144);
  ctx.strokeStyle = border;
  ctx.lineWidth = 10;
  ctx.strokeRect(6, 6, 500, 132);
  ctx.fillStyle = textCol;
  ctx.font = '900 54px "Microsoft YaHei", "PingFang SC", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(title, 256, 56);
  ctx.fillStyle = border;
  ctx.font = '800 24px "Microsoft YaHei", "PingFang SC", sans-serif';
  ctx.fillText(sub, 256, 110);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * 写实大型综合高速服务区（ServiceAreaComplex）：
 * - 占地 80m × 55m，含大/小车分区标线、无障碍通道与景观绿化
 * - 四大功能区：
 *   1. 🍔 美食餐厅区（落地玻璃幕墙、红黄发光招牌、户外遮阳伞餐桌椅与发光点餐柜台）
 *   2. 🛒 精品购物超市（透明橱窗、彩色货架与汽车模型玩具展台）
 *   3. 🎡 儿童游乐休息区（自动旋转木马、彩虹滑梯、迷你小火车与休闲长椅，靠近自动旋转并播放欢快童谣）
 *   4. ⛽ 综合能源补给站（92#/95# 汽油岛 + 新能源超级快充桩）
 */
export function ServiceAreaComplex({ area }: { area: ServiceAreaConfig }) {
  const serviceAreaPhase = useGameStore((s) => s.serviceAreaPhase);
  const serviceAreaFoodItem = useGameStore((s) => s.serviceAreaFoodItem);
  const weather = useGameStore((s) => s.weather);
  const isSnowy = weather === 'snowy';
  const textures = useMemo(() => getCityTextures(), []);
  const isCompact = Boolean(area.compact);

  const carouselRef = useRef<THREE.Group>(null);
  const horsesRef = useRef<(THREE.Group | null)[]>([]);
  const driverGroupRef = useRef<THREE.Group>(null);
  const phaseTimerRef = useRef(0);
  const lastPhaseRef = useRef(serviceAreaPhase);
  const musicPlayingRef = useRef(false);

  const foodSignTex = useMemo(
    () => createSignCanvasTexture('🍔 美食广场', 'FOOD COURT · 汉堡 薯条 冰淇淋 果汁', '#b91c1c', '#fde047'),
    []
  );
  const shopSignTex = useMemo(
    () => createSignCanvasTexture('🛒 精品超市', 'SUPERMARKET · 招财猫 恐龙 小黄鸭 警车', '#0369a1', '#7dd3fc'),
    []
  );
  const playSignTex = useMemo(
    () => createSignCanvasTexture('🎡 儿童游乐园', 'KIDS PLAYGROUND · 旋转木马 彩虹滑梯', '#7e22ce', '#f9a8d4'),
    []
  );
  const fuelSignTex = useMemo(
    () => createSignCanvasTexture('⛽ 综合能源站', '92# / 95# 汽油 · 新能源超级快充', '#ea580c', '#fef08a'),
    []
  );

  useEffect(() => {
    return () => {
      foodSignTex.dispose();
      shopSignTex.dispose();
      playSignTex.dispose();
      fuelSignTex.dispose();
      soundFX.stopCarouselMusic();
    };
  }, [foodSignTex, shopSignTex, playSignTex, fuelSignTex]);

  // Local zone centers (relative to area.position)
  const zones = useMemo(
    () =>
      isCompact
        ? {
            food: [0, 0] as [number, number],
            shop: [0, 5.5] as [number, number],
            play: [-4.5, -5.0] as [number, number],
            fuel: [-999, -999] as [number, number]
          }
        : {
            food: [6, -11] as [number, number],
            shop: [6, 11] as [number, number],
            play: [-13, -13] as [number, number],
            fuel: [-14, 15] as [number, number]
          },
    [isCompact]
  );

  useFrame(({ clock }, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    const state = useGameStore.getState();
    if (state.screen !== 'playing') {
      if (musicPlayingRef.current) {
        musicPlayingRef.current = false;
        soundFX.stopCarouselMusic();
      }
      return;
    }

    const pos =
      state.playerControlMode === 'walking' ? vehicleRuntime.playerCharPos : vehicleRuntime.position;
    const lx = pos.x - area.position[0];
    const lz = pos.z - area.position[2];
    const dy = Math.abs(pos.y - area.position[1]);

    const distFood = Math.hypot(lx - zones.food[0], lz - zones.food[1]);
    const distShop = Math.hypot(lx - zones.shop[0], lz - zones.shop[1]);
    const distPlay = Math.hypot(lx - zones.play[0], lz - zones.play[1]);
    const distFuel = Math.hypot(lx - zones.fuel[0], lz - zones.fuel[1]);

    const nearPlay = dy < 3.0 && distPlay < (isCompact ? 6.5 : 13.5);

    // Animate 3D Carousel (rotates gently idle, speeds up joyfully with nursery melody when player approaches!)
    if (carouselRef.current) {
      const spinSpeed = nearPlay || state.serviceAreaPhase === 'eating' ? 1.35 : 0.32;
      carouselRef.current.rotation.y += dt * spinSpeed;
      const t = clock.getElapsedTime();
      horsesRef.current.forEach((h, idx) => {
        if (h) {
          h.position.y = 1.25 + Math.sin(t * (nearPlay ? 4.2 : 1.6) + idx * 1.05) * 0.24;
        }
      });
    }

    // Play cheerful music-box nursery chime when walking near the Kids Playground!
    if (nearPlay && !state.isLevelLoading && !state.alphabetChallengeActive) {
      if (!musicPlayingRef.current) {
        musicPlayingRef.current = true;
        soundFX.startCarouselMusic();
      }
    } else if (musicPlayingRef.current) {
      musicPlayingRef.current = false;
      soundFX.stopCarouselMusic();
    }

    // Detect closest active zone inside the Service Area Complex!
    const triggerR = isCompact ? 5.6 : 9.8;
    if (dy < 2.8) {
      if (!isCompact && distFuel < 7.8) {
        const isEV = state.selectedVehicle
          ? VEHICLES_CONFIG[state.selectedVehicle]?.energyType === 'electric'
          : false;
        if (
          state.activeInteraction?.type !== 'energy_station' ||
          state.activeInteraction.stationId !== `${area.id}-fuel`
        ) {
          state.setActiveInteraction({
            type: 'energy_station',
            stationId: `${area.id}-fuel`,
            energyType: isEV ? 'electric' : 'fuel',
            label: isEV ? '服务区超级快充站' : '服务区综合能源站 (92# / 95#)'
          });
          const isFull = state.fuel >= 99.5;
          voiceGuide.speak(
            isFull
              ? isEV
                ? '电量已经充满啦，不用再充电啦！'
                : '油箱已经加满啦，不用再加油啦！'
              : isEV
                ? '到充电站啦，可以充满电哦！'
                : '到加油站啦，可以加满油哦！',
            true
          );
        }
      } else {
        let bestZone: ServiceAreaZone | null = null;
        let bestDist = triggerR;
        if (distFood < bestDist) {
          bestDist = distFood;
          bestZone = 'food_court';
        }
        if (distShop < bestDist) {
          bestDist = distShop;
          bestZone = 'supermarket';
        }
        if (distPlay < bestDist) {
          bestDist = distPlay;
          bestZone = 'playground';
        }

        if (bestZone) {
          if (
            state.activeInteraction?.type !== 'service_area' ||
            state.activeInteraction.areaId !== area.id ||
            state.activeInteraction.zone !== bestZone
          ) {
            state.setActiveInteraction({
              type: 'service_area',
              areaId: area.id,
              label: area.label,
              zone: bestZone
            });
          }
        } else if (
          ((state.activeInteraction?.type === 'service_area' && state.activeInteraction.areaId === area.id) ||
            (state.activeInteraction?.type === 'energy_station' &&
              state.activeInteraction.stationId === `${area.id}-fuel`)) &&
          state.serviceAreaPhase === 'idle'
        ) {
          state.setActiveInteraction(null);
        }
      }
    }

    // Character dining / playground celebratory animation timer
    if (lastPhaseRef.current !== state.serviceAreaPhase) {
      lastPhaseRef.current = state.serviceAreaPhase;
      phaseTimerRef.current = 0;
    }
    if (state.serviceAreaPhase !== 'idle') {
      phaseTimerRef.current += dt;
      if (driverGroupRef.current) {
        if (state.serviceAreaPhase === 'walking_in') {
          const t = Math.min(1, phaseTimerRef.current / 1.1);
          driverGroupRef.current.position.set(THREE.MathUtils.lerp(4.5, 9.5, t), 0.12, -11);
          driverGroupRef.current.rotation.y = -Math.PI / 2;
          if (t >= 1) state.setServiceAreaPhase('eating');
        } else if (state.serviceAreaPhase === 'eating') {
          driverGroupRef.current.position.set(9.5, 0.12, -11);
          driverGroupRef.current.rotation.y = Math.PI / 2;
          if (phaseTimerRef.current >= 2.0) state.setServiceAreaPhase('walking_out');
        } else if (state.serviceAreaPhase === 'walking_out') {
          const t = Math.min(1, phaseTimerRef.current / 1.0);
          driverGroupRef.current.position.set(THREE.MathUtils.lerp(9.5, 4.5, t), 0.12, -11);
          driverGroupRef.current.rotation.y = Math.PI / 2;
          if (t >= 1) {
            state.setServiceAreaPhase('idle', null);
            state.showToast('😄 补给游玩完成，元气满满继续出发吧！');
          }
        }
      } else if (phaseTimerRef.current >= 2.4) {
        state.setServiceAreaPhase('idle', null);
      }
    }
  });

  const holdingItem =
    serviceAreaPhase === 'eating'
      ? serviceAreaFoodItem === 'juice'
        ? 'juice'
        : 'burger'
      : 'none';

  // Compact Rooftop Sky-Lounge Version (for Skyscraper Helipad levels where space is tighter)
  if (isCompact) {
    return (
      <group position={area.position} rotation={[0, area.rotationY, 0]}>
        <mesh position={[0, 0.03, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[2.2, 2.7, 32]} />
          <meshStandardMaterial color="#f59e0b" emissive="#f59e0b" emissiveIntensity={1.2} />
        </mesh>
        <RigidBody type="fixed" colliders="cuboid">
          <group position={[5.6, 0, 0]}>
            <mesh position={[0, 2.3, 0]} castShadow receiveShadow>
              <boxGeometry args={[4.8, 4.6, 11.5]} />
              <meshStandardMaterial color="#1e293b" roughness={0.5} />
            </mesh>
            <mesh position={[-2.44, 2.0, 0]} rotation={[0, -Math.PI / 2, 0]}>
              <planeGeometry args={[9.8, 3.0]} />
              <meshPhysicalMaterial color="#fef3c7" emissive="#fde68a" emissiveIntensity={0.65} roughness={0.1} clearcoat={1} />
            </mesh>
            <mesh position={[-2.48, 4.95, 0]} rotation={[0, -Math.PI / 2, 0]}>
              <planeGeometry args={[8.5, 2.1]} />
              <meshStandardMaterial map={foodSignTex} emissiveMap={foodSignTex} emissive="#ffffff" emissiveIntensity={0.75} />
            </mesh>
          </group>
        </RigidBody>
      </group>
    );
  }

  return (
    <group position={area.position} rotation={[0, area.rotationY, 0]}>
      {/* ==================== 0. 80m × 55m LARGE REALISTIC SERVICE PLAZA & PARTITIONED BAYS ==================== */}
      <mesh position={[0, 0.018, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[80, 55]} />
        <meshStandardMaterial
          map={textures.asphalt}
          roughnessMap={textures.asphaltRoughness}
          bumpMap={textures.asphaltBump}
          bumpScale={0.03}
          roughness={0.86}
        />
      </mesh>
      {/* East Pedestrian Promenade & Accessible Ramp Plaza */}
      <mesh position={[14, 0.09, 0]} receiveShadow>
        <boxGeometry args={[28, 0.18, 48]} />
        <meshStandardMaterial map={textures.sidewalk} roughness={0.84} />
      </mesh>
      {/* Blue Accessible Pathway Ramp */}
      <mesh position={[-0.6, 0.04, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[3.2, 16]} />
        <meshStandardMaterial color="#0284c7" roughness={0.75} />
      </mesh>

      {/* Partitioned Large-Vehicle (Truck/Bus) & Small-Car White Parking Bay Lines */}
      {[-14, -7, 0, 7, 14].map((pz, i) => (
        <mesh key={`sm-bay-${i}`} position={[-3.2, 0.028, pz]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[5.4, 0.18]} />
          <meshStandardMaterial color="#f8fafc" />
        </mesh>
      ))}
      {[-32, -26, -20].map((px, i) => (
        <mesh key={`lg-bay-${i}`} position={[px, 0.028, -20]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[0.2, 12.0]} />
          <meshStandardMaterial color="#fde047" />
        </mesh>
      ))}

      {/* Perimeter Landscaping Hedges & Decorative Plaza Lamp Posts */}
      {[-25, 25].map((lz) => (
        <mesh key={`hedge-${lz}`} position={[0, 0.55, lz]} castShadow receiveShadow>
          <boxGeometry args={[76, 1.1, 1.4]} />
          <meshStandardMaterial color={isSnowy ? '#d8e6f2' : '#15803d'} roughness={0.92} />
        </mesh>
      ))}

      {/* ==================== 1. 🍔 FOOD COURT PAVILION (North-East, local [16, 0, -11]) ==================== */}
      <group position={[16, 0, -11]}>
        <RigidBody type="fixed" colliders="cuboid">
          {/* Main Timber & Steel Glass Dining Hall */}
          <mesh position={[0, 3.0, 0]} castShadow receiveShadow>
            <boxGeometry args={[14, 6.0, 16]} />
            <meshStandardMaterial color="#fef3c7" roughness={0.62} />
          </mesh>
        </RigidBody>
        {/* Modern Cantilevered Red-Gold Architectural Roof */}
        <mesh position={[-1.6, 6.25, 0]} castShadow>
          <boxGeometry args={[17.8, 0.55, 17.6]} />
          <meshStandardMaterial color={isSnowy ? '#e2ecf5' : '#991b1b'} roughness={0.45} />
        </mesh>
        {/* Warm Floor-to-Ceiling Panoramic Glass Storefront */}
        <mesh position={[-7.06, 2.5, 0]} rotation={[0, -Math.PI / 2, 0]}>
          <planeGeometry args={[13.6, 4.2]} />
          <meshPhysicalMaterial
            color="#fef9c3"
            emissive="#fde68a"
            emissiveIntensity={0.65}
            roughness={0.08}
            clearcoat={1}
          />
        </mesh>
        {/* Glowing Order Counter Visible Through Glass */}
        <mesh position={[-6.4, 1.15, 0]}>
          <boxGeometry args={[0.9, 1.2, 8.2]} />
          <meshStandardMaterial color="#f59e0b" emissive="#ea580c" emissiveIntensity={0.7} />
        </mesh>
        {/* Bold Red-Yellow Rooftop Food Court Signboard */}
        <mesh position={[-10.55, 7.65, 0]} rotation={[0, -Math.PI / 2, 0]}>
          <planeGeometry args={[11.6, 2.8]} />
          <meshStandardMaterial map={foodSignTex} emissiveMap={foodSignTex} emissive="#ffffff" emissiveIntensity={0.85} />
        </mesh>

        {/* 4 Outdoor Dining Umbrellas + Round Patio Tables & Chairs */}
        {[
          [-9.5, -5.2, '#dc2626'],
          [-9.5, -1.6, '#f59e0b'],
          [-9.5, 2.0, '#10b981'],
          [-9.5, 5.6, '#2563eb']
        ].map(([ux, uz, col], i) => (
          <group key={`umb-${i}`} position={[ux as number, 0.18, uz as number]}>
            <mesh position={[0, 0.72, 0]} castShadow>
              <cylinderGeometry args={[0.82, 0.82, 0.08, 16]} />
              <meshStandardMaterial color="#f8fafc" roughness={0.35} />
            </mesh>
            <mesh position={[0, 0.36, 0]}>
              <cylinderGeometry args={[0.07, 0.1, 0.72, 8]} />
              <meshStandardMaterial color="#334155" metalness={0.7} />
            </mesh>
            {/* 2 Chairs per Table */}
            {[-1.05, 1.05].map((cx, ci) => (
              <mesh key={`ch-${ci}`} position={[cx, 0.42, 0]} castShadow>
                <boxGeometry args={[0.45, 0.45, 0.45]} />
                <meshStandardMaterial color="#f59e0b" roughness={0.55} />
              </mesh>
            ))}
            <mesh position={[0, 1.65, 0]}>
              <cylinderGeometry args={[0.05, 0.05, 2.1, 8]} />
              <meshStandardMaterial color="#475569" metalness={0.8} />
            </mesh>
            <mesh position={[0, 2.75, 0]} castShadow>
              <coneGeometry args={[1.65, 0.55, 12]} />
              <meshStandardMaterial color={col as string} roughness={0.68} />
            </mesh>
          </group>
        ))}

        {/* Glowing Ground Interaction Ring for Food Court */}
        <mesh position={[-10.0, 0.21, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[2.1, 2.65, 32]} />
          <meshStandardMaterial color="#fbbf24" emissive="#f59e0b" emissiveIntensity={1.6} toneMapped={false} />
        </mesh>
      </group>

      {/* ==================== 2. 🛒 BOUTIQUE SUPERMARKET & TOY SHOP (South-East, local [16, 0, +11]) ==================== */}
      <group position={[16, 0, 11]}>
        <RigidBody type="fixed" colliders="cuboid">
          <mesh position={[0, 2.8, 0]} castShadow receiveShadow>
            <boxGeometry args={[14, 5.6, 14]} />
            <meshStandardMaterial color="#e0f2fe" roughness={0.55} />
          </mesh>
        </RigidBody>
        {/* Sleek Blue Canopy Overhang */}
        <mesh position={[-1.4, 5.85, 0]} castShadow>
          <boxGeometry args={[17.2, 0.5, 15.6]} />
          <meshStandardMaterial color={isSnowy ? '#e2ecf5' : '#0284c7'} roughness={0.4} />
        </mesh>
        {/* Transparent Glass Showcase Window */}
        <mesh position={[-7.06, 2.35, 0]} rotation={[0, -Math.PI / 2, 0]}>
          <planeGeometry args={[11.6, 3.8]} />
          <meshPhysicalMaterial
            color="#bae6fd"
            transparent
            opacity={0.48}
            roughness={0.06}
            clearcoat={1}
          />
        </mesh>
        {/* Colorful Toy & Auto Accessory Display Stands Visible Inside Storefront */}
        {[-3.8, -1.2, 1.4, 4.0].map((sz, i) => (
          <group key={`shelf-${i}`} position={[-6.1, 0.9, sz]}>
            <mesh>
              <boxGeometry args={[0.9, 1.5, 1.8]} />
              <meshStandardMaterial color={['#f43f5e', '#f59e0b', '#10b981', '#3b82f6'][i]} roughness={0.5} />
            </mesh>
            <mesh position={[0, 1.05, 0]}>
              <sphereGeometry args={[0.38, 12, 12]} />
              <meshStandardMaterial
                color={['#fef08a', '#86efac', '#fde047', '#60a5fa'][i]}
                emissive={['#f59e0b', '#22c55e', '#eab308', '#38bdf8'][i]}
                emissiveIntensity={0.6}
              />
            </mesh>
          </group>
        ))}
        {/* Supermarket Rooftop Glowing Signboard */}
        <mesh position={[-10.05, 7.2, 0]} rotation={[0, -Math.PI / 2, 0]}>
          <planeGeometry args={[11.2, 2.6]} />
          <meshStandardMaterial map={shopSignTex} emissiveMap={shopSignTex} emissive="#ffffff" emissiveIntensity={0.85} />
        </mesh>
        {/* Glowing Cyan Interaction Ring for Supermarket */}
        <mesh position={[-10.0, 0.21, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[2.1, 2.65, 32]} />
          <meshStandardMaterial color="#38bdf8" emissive="#0ea5e9" emissiveIntensity={1.6} toneMapped={false} />
        </mesh>
      </group>

      {/* ==================== 3. 🎡 KIDS PLAYGROUND & CAROUSEL PARK (North-West, local [-14, 0, -13]) ==================== */}
      <group position={[-14, 0, -13]}>
        {/* Lush Green Play Park Turf Island */}
        <mesh position={[0, 0.08, 0]} receiveShadow>
          <boxGeometry args={[22, 0.16, 18]} />
          <meshStandardMaterial color={isSnowy ? '#dce8f4' : '#22c55e'} roughness={0.92} />
        </mesh>
        {/* Playground Arch Signboard */}
        <mesh position={[0, 4.8, 8.6]}>
          <planeGeometry args={[7.8, 1.9]} />
          <meshStandardMaterial map={playSignTex} emissiveMap={playSignTex} emissive="#ffffff" emissiveIntensity={0.8} />
        </mesh>
        {[-4.0, 4.0].map((px, i) => (
          <mesh key={`ppil-${i}`} position={[px, 2.4, 8.6]} castShadow>
            <cylinderGeometry args={[0.18, 0.22, 4.8, 10]} />
            <meshStandardMaterial color="#a855f7" roughness={0.4} />
          </mesh>
        ))}

        {/* 🎠 Animated 3D Colorful Rotating Carousel (Merry-Go-Round) */}
        <group position={[-3.2, 0.16, -0.8]}>
          {/* Carousel Base Platform */}
          <RigidBody type="fixed" colliders="cuboid">
            <mesh position={[0, 0.25, 0]} castShadow receiveShadow>
              <cylinderGeometry args={[4.4, 4.7, 0.5, 24]} />
              <meshStandardMaterial color="#f59e0b" roughness={0.45} />
            </mesh>
          </RigidBody>
          <group ref={carouselRef}>
            {/* Center Golden Mirror Column */}
            <mesh position={[0, 2.2, 0]} castShadow>
              <cylinderGeometry args={[0.68, 0.82, 3.8, 16]} />
              <meshStandardMaterial color="#fde047" metalness={0.75} roughness={0.22} />
            </mesh>
            {/* Striped Circus Canopy Dome */}
            <mesh position={[0, 4.45, 0]} castShadow>
              <coneGeometry args={[4.85, 1.85, 16]} />
              <meshStandardMaterial color="#ec4899" roughness={0.42} />
            </mesh>
            <mesh position={[0, 3.52, 0]}>
              <cylinderGeometry args={[4.85, 4.85, 0.32, 24]} />
              <meshStandardMaterial color="#fef08a" emissive="#fbbf24" emissiveIntensity={1.1} />
            </mesh>
            {/* 6 Colorful Galloping Horses on Brass Poles */}
            {[0, 1, 2, 3, 4, 5].map((i) => {
              const ang = (i / 6) * Math.PI * 2;
              const hx = Math.cos(ang) * 3.1;
              const hz = Math.sin(ang) * 3.1;
              const horseCol = ['#ffffff', '#38bdf8', '#fb7185', '#fde047', '#4ade80', '#c084fc'][i];
              return (
                <group key={`horse-${i}`} position={[hx, 0, hz]} rotation={[0, -ang, 0]}>
                  <mesh position={[0, 2.0, 0]}>
                    <cylinderGeometry args={[0.05, 0.05, 3.5, 8]} />
                    <meshStandardMaterial color="#fbbf24" metalness={0.85} roughness={0.2} />
                  </mesh>
                  <group
                    ref={(el) => {
                      horsesRef.current[i] = el;
                    }}
                    position={[0, 1.25, 0]}
                  >
                    <mesh castShadow>
                      <boxGeometry args={[0.45, 0.52, 1.15]} />
                      <meshStandardMaterial color={horseCol} roughness={0.35} />
                    </mesh>
                    <mesh position={[0, 0.44, 0.45]} castShadow>
                      <boxGeometry args={[0.32, 0.48, 0.36]} />
                      <meshStandardMaterial color={horseCol} roughness={0.35} />
                    </mesh>
                  </group>
                </group>
              );
            })}
          </group>
        </group>

        {/* 🌈 Colorful Rainbow Kids Slide */}
        <group position={[6.2, 0.16, -2.5]}>
          <mesh position={[0, 1.5, -1.6]} castShadow>
            <boxGeometry args={[2.2, 3.0, 2.2]} />
            <meshStandardMaterial color="#3b82f6" roughness={0.45} />
          </mesh>
          <mesh position={[0, 3.4, -1.6]} castShadow>
            <coneGeometry args={[1.8, 1.2, 4]} />
            <meshStandardMaterial color="#f59e0b" roughness={0.45} />
          </mesh>
          {/* Rainbow Sloped Chute */}
          <mesh position={[0, 1.35, 1.4]} rotation={[0.52, 0, 0]} castShadow>
            <boxGeometry args={[1.45, 0.16, 4.4]} />
            <meshStandardMaterial color="#f43f5e" roughness={0.28} metalness={0.1} />
          </mesh>
        </group>

        {/* 🚂 Decorative Mini Kids Train + Wooden Park Benches */}
        <group position={[5.8, 0.16, 4.2]}>
          <mesh position={[0, 0.72, 0]} castShadow>
            <boxGeometry args={[1.4, 1.2, 2.4]} />
            <meshStandardMaterial color="#ef4444" roughness={0.4} />
          </mesh>
          <mesh position={[0, 1.55, -0.55]} castShadow>
            <cylinderGeometry args={[0.24, 0.28, 0.65, 10]} />
            <meshStandardMaterial color="#facc15" />
          </mesh>
        </group>

        {/* Glowing Pink Playground Interaction Ring */}
        <mesh position={[1.0, 0.18, 6.2]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[2.0, 2.55, 32]} />
          <meshStandardMaterial color="#f472b6" emissive="#ec4899" emissiveIntensity={1.6} toneMapped={false} />
        </mesh>
      </group>

      {/* ==================== 4. ⛽ INTEGRATED FUEL & EV SUPERCHARGER HUB (South-West, local [-14, 0, +15]) ==================== */}
      <group position={[-14, 0, 15]}>
        {/* Red-Orange Fuel Canopy */}
        <mesh position={[0, 4.6, 0]} castShadow>
          <boxGeometry args={[15, 0.65, 10.5]} />
          <meshStandardMaterial color="#ea580c" roughness={0.42} />
        </mesh>
        <mesh position={[0, 5.55, 5.28]}>
          <planeGeometry args={[10.5, 2.1]} />
          <meshStandardMaterial map={fuelSignTex} emissiveMap={fuelSignTex} emissive="#ffffff" emissiveIntensity={0.8} />
        </mesh>
        {[-5.5, 5.5].map((px, i) => (
          <RigidBody key={`fpil-${i}`} type="fixed" colliders="cuboid">
            <mesh position={[px, 2.3, 0]} castShadow>
              <boxGeometry args={[0.75, 4.6, 0.75]} />
              <meshStandardMaterial color="#f8fafc" roughness={0.4} />
            </mesh>
          </RigidBody>
        ))}
        {/* Twin 92# / 95# Fuel Dispensers */}
        {[-2.2, 2.2].map((dx, i) => (
          <mesh key={`disp-${i}`} position={[dx, 0.95, 0]} castShadow>
            <boxGeometry args={[1.1, 1.9, 0.85]} />
            <meshStandardMaterial color={i === 0 ? '#10b981' : '#f97316'} roughness={0.35} />
          </mesh>
        ))}
        {/* Emerald Green EV Fast-Charger Pillars Next to Fuel Island */}
        {[-9.6, -11.6].map((ex, i) => (
          <group key={`evp-${i}`} position={[ex, 0, 0]}>
            <mesh position={[0, 1.15, 0]} castShadow>
              <boxGeometry args={[0.75, 2.3, 0.65]} />
              <meshStandardMaterial color="#059669" roughness={0.35} />
            </mesh>
            <mesh position={[0, 1.55, 0.35]}>
              <planeGeometry args={[0.45, 0.65]} />
              <meshStandardMaterial color="#4ade80" emissive="#22c55e" emissiveIntensity={2.0} toneMapped={false} />
            </mesh>
          </group>
        ))}
      </group>

      {/* Driver Dining / Play Animation Character */}
      {serviceAreaPhase !== 'idle' && (
        <group ref={driverGroupRef} position={[6, 0.12, -11]}>
          <CartoonCharacterMesh
            mode={serviceAreaPhase === 'eating' ? 'eat' : 'walk'}
            shirtColor="#2563eb"
            hatColor="#0f172a"
            holdingItem={holdingItem}
            scale={0.95}
          />
        </group>
      )}
    </group>
  );
}
