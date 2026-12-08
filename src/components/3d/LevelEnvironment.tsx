import React, { Suspense, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { useGLTF } from '@react-three/drei';
import { CuboidCollider, CylinderCollider, RigidBody } from '@react-three/rapier';
import * as THREE from 'three';
import type { LevelConfig, SpeedBumpConfig } from '../../config/levelsConfig';
import { useGameStore } from '../../store/useGameStore';
import {
  getCityTextures,
  getRoadArrowTexture,
  getSchoolSignTexture,
  type RoadArrowType
} from '../../utils/proceduralTextures';
import { CarElevatorTower } from './CarElevatorTower';
import { ParkingGarage } from './ParkingGarage';
import { BaseWorldTerrain } from './BaseWorldTerrain';
import { MountainRoad } from './MountainRoad';
import { TrafficLight } from './TrafficLight';
import { WedgeRamp } from './WedgeRamp';

/**
 * 真实地面白色交通导向箭头（直行 ↑ / 右转 ↱ / 左转 ↰ / 直行+右转）
 */
function RoadLaneArrow({
  position,
  type = 'straight',
  rotationY = 0,
  scale = 1
}: {
  position: [number, number, number];
  type?: RoadArrowType;
  rotationY?: number;
  scale?: number;
}) {
  const tex = useMemo(() => getRoadArrowTexture(type), [type]);
  return (
    <mesh
      position={[position[0], position[1] + 0.028, position[2]]}
      rotation={[-Math.PI / 2, 0, rotationY]}
      scale={scale}
    >
      <planeGeometry args={[2.1, 4.2]} />
      <meshStandardMaterial map={tex} transparent roughness={0.8} depthWrite={false} />
    </mesh>
  );
}

/**
 * 市政道路雨水井盖与路缘雨水篦子细节
 */
function RoadDrainageDetails({ zPositions }: { zPositions: number[] }) {
  const textures = useMemo(() => getCityTextures(), []);
  return (
    <group>
      {zPositions.map((z, idx) => (
        <React.Fragment key={`drain-${idx}`}>
          {/* Circular Cast-Iron Manhole Cover */}
          <mesh position={[idx % 2 === 0 ? 1.4 : -1.5, 0.022, z]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
            <circleGeometry args={[0.42, 20]} />
            <meshStandardMaterial
              map={textures.manholeCover}
              transparent
              metalness={0.68}
              roughness={0.48}
              depthWrite={false}
            />
          </mesh>
          {/* Left & Right Curb Stormwater Drain Grates */}
          <mesh position={[-5.45, 0.022, z + 6]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
            <planeGeometry args={[0.46, 0.88]} />
            <meshStandardMaterial
              map={textures.drainGrate}
              metalness={0.72}
              roughness={0.44}
              depthWrite={false}
            />
          </mesh>
          <mesh position={[5.45, 0.022, z - 6]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
            <planeGeometry args={[0.46, 0.88]} />
            <meshStandardMaterial
              map={textures.drainGrate}
              metalness={0.72}
              roughness={0.44}
              depthWrite={false}
            />
          </mesh>
        </React.Fragment>
      ))}
    </group>
  );
}

/**
 * 写实 3D 校园综合体（教学楼、钟楼、学校大门招牌、红绿操场跑道与校园区人行横道）
 */
function SchoolCampus({
  position,
  rotationY = 0,
  schoolName = '阳光实验小学',
  subtitle = 'SCHOOL ZONE · 减速礼让'
}: {
  position: [number, number, number];
  rotationY?: number;
  schoolName?: string;
  subtitle?: string;
}) {
  const signTex = useMemo(() => getSchoolSignTexture(schoolName, subtitle), [schoolName, subtitle]);

  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      {/* Campus Ground Courtyard */}
      <mesh position={[0, 0.04, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[20, 30]} />
        <meshStandardMaterial color="#cbd5e1" roughness={0.85} />
      </mesh>
      {/* Outdoor Red Track & Green Sports Playground */}
      <mesh position={[1.5, 0.06, 7.5]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[12.5, 11]} />
        <meshStandardMaterial color="#b91c1c" roughness={0.88} />
      </mesh>
      <mesh position={[1.5, 0.075, 7.5]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[9.2, 7.8]} />
        <meshStandardMaterial color="#16a34a" roughness={0.9} />
      </mesh>

      {/* Main Red-Brick & Cream Academic Building + Rooftop Clock Tower */}
      <RigidBody type="fixed" colliders="cuboid">
        <group position={[2.2, 0, -5.5]}>
          <mesh position={[0, 4.5, 0]} castShadow receiveShadow>
            <boxGeometry args={[11, 9, 13]} />
            <meshStandardMaterial color="#b45309" roughness={0.72} />
          </mesh>
          {/* Cream Horizontal Cornice Bands */}
          <mesh position={[0, 3.0, 0]}>
            <boxGeometry args={[11.2, 0.45, 13.2]} />
            <meshStandardMaterial color="#fef3c7" roughness={0.6} />
          </mesh>
          <mesh position={[0, 6.2, 0]}>
            <boxGeometry args={[11.2, 0.45, 13.2]} />
            <meshStandardMaterial color="#fef3c7" roughness={0.6} />
          </mesh>
          <mesh position={[0, 9.2, 0]} castShadow>
            <boxGeometry args={[11.6, 0.65, 13.6]} />
            <meshStandardMaterial color="#7f1d1d" roughness={0.55} />
          </mesh>
          {/* Classroom Windows Facing the Road (-X face) */}
          {[-4.2, -1.4, 1.4, 4.2].map((wz) =>
            [2.0, 5.0, 7.6].map((wy) => (
              <mesh
                key={`${wz}-${wy}`}
                position={[-5.53, wy, wz]}
                rotation={[0, -Math.PI / 2, 0]}
              >
                <planeGeometry args={[1.9, 1.55]} />
                <meshPhysicalMaterial
                  color="#bae6fd"
                  emissive="#fef9c3"
                  emissiveIntensity={0.28}
                  roughness={0.1}
                  clearcoat={1}
                />
              </mesh>
            ))
          )}
          {/* Rooftop Clock Tower */}
          <mesh position={[-3.2, 11.4, 0]} castShadow>
            <boxGeometry args={[3.4, 4.2, 3.4]} />
            <meshStandardMaterial color="#fef3c7" roughness={0.55} />
          </mesh>
          <mesh position={[-3.2, 14.3, 0]} castShadow>
            <coneGeometry args={[2.7, 2.0, 4]} />
            <meshStandardMaterial color="#991b1b" roughness={0.5} />
          </mesh>
          {/* Clock Face Facing Street */}
          <mesh position={[-4.93, 11.8, 0]} rotation={[0, -Math.PI / 2, 0]}>
            <circleGeometry args={[0.92, 20]} />
            <meshStandardMaterial color="#ffffff" emissive="#fef9c3" emissiveIntensity={0.45} />
          </mesh>
        </group>
      </RigidBody>

      {/* School Gate Pillars & Overhead Glowing Signboard (Solid Colliders!) */}
      <group position={[-8.8, 0, 0]}>
        <RigidBody type="fixed" colliders="cuboid">
          <mesh position={[0, 2.2, -4.4]} castShadow>
            <boxGeometry args={[0.9, 4.4, 0.9]} />
            <meshStandardMaterial color="#991b1b" />
          </mesh>
        </RigidBody>
        <RigidBody type="fixed" colliders="cuboid">
          <mesh position={[0, 2.2, 4.4]} castShadow>
            <boxGeometry args={[0.9, 4.4, 0.9]} />
            <meshStandardMaterial color="#991b1b" />
          </mesh>
        </RigidBody>
        <mesh position={[0, 4.5, 0]} castShadow>
          <boxGeometry args={[0.8, 1.85, 9.6]} />
          <meshStandardMaterial color="#7f1d1d" />
        </mesh>
        <mesh position={[-0.43, 4.5, 0]} rotation={[0, -Math.PI / 2, 0]}>
          <planeGeometry args={[8.8, 1.65]} />
          <meshStandardMaterial
            map={signTex}
            emissiveMap={signTex}
            emissive="#ffffff"
            emissiveIntensity={0.32}
          />
        </mesh>
        {/* Flagpole */}
        <mesh position={[2.2, 4.8, 0]}>
          <cylinderGeometry args={[0.06, 0.09, 9.6, 8]} />
          <meshStandardMaterial color="#e2e8f0" metalness={0.85} />
        </mesh>
        <mesh position={[2.2, 8.9, -0.85]}>
          <boxGeometry args={[0.06, 1.1, 1.65]} />
          <meshStandardMaterial color="#dc2626" />
        </mesh>
      </group>
    </group>
  );
}

/**
 * 写实植物学热带棕榈树（分节微弯树皮主干 + 树冠椰果 + 11 片 Alpha 镂空自然下垂羽状棕榈叶）
 */
function PalmTree({ position, scale = 1 }: { position: [number, number, number]; scale?: number }) {
  const textures = useMemo(() => getCityTextures(), []);
  const rotY = ((position[0] * 13 + position[2] * 7) % 360) * (Math.PI / 180);

  const fronds = useMemo(
    () =>
      Array.from({ length: 11 }).map((_, i) => {
        const tier = i < 6 ? 0 : 1;
        const yaw = (i / (tier === 0 ? 6 : 5)) * Math.PI * 2 + tier * 0.55;
        const droop = tier === 0 ? 0.42 + (i % 2) * 0.12 : -0.18 + (i % 2) * 0.12;
        const len = tier === 0 ? 3.55 : 2.95;
        return { yaw, droop, len };
      }),
    []
  );

  return (
    <RigidBody type="fixed" position={position} colliders={false}>
      <CylinderCollider args={[2.8, 0.36]} position={[0, 2.8, 0]} />
      <group rotation={[0, rotY, 0]} scale={scale}>
        {/* Curved Segmented Ringed Palm Trunk */}
        {[
          { y: 0.75, x: 0.0, rBot: 0.29, rTop: 0.24, tilt: 0.04 },
          { y: 2.2, x: 0.08, rBot: 0.24, rTop: 0.2, tilt: 0.06 },
          { y: 3.65, x: 0.19, rBot: 0.2, rTop: 0.17, tilt: 0.05 },
          { y: 5.05, x: 0.28, rBot: 0.17, rTop: 0.14, tilt: 0.03 },
          { y: 6.4, x: 0.33, rBot: 0.14, rTop: 0.12, tilt: 0.01 }
        ].map((seg, i) => (
          <mesh
            key={`pt-${i}`}
            position={[seg.x, seg.y, 0]}
            rotation={[0, 0, -seg.tilt]}
            castShadow
            receiveShadow
          >
            <cylinderGeometry args={[seg.rTop, seg.rBot, 1.55, 12]} />
            <meshStandardMaterial
              map={textures.bark}
              bumpMap={textures.barkBump}
              bumpScale={0.05}
              color="#7c634c"
              roughness={0.92}
            />
          </mesh>
        ))}

        {/* Crown & Hanging Coconuts */}
        <group position={[0.35, 7.12, 0]}>
          {[0, 2.1, 4.2].map((a, idx) => (
            <mesh key={`cn-${idx}`} position={[Math.cos(a) * 0.16, -0.15, Math.sin(a) * 0.16]} castShadow>
              <sphereGeometry args={[0.13, 10, 10]} />
              <meshStandardMaterial color="#5c3a21" roughness={0.85} />
            </mesh>
          ))}

          {/* 11 Arching Feathered Alpha-Cutout Palm Fronds */}
          {fronds.map((f, i) => (
            <group key={`fr-${i}`} rotation={[0, f.yaw, 0]}>
              <group rotation={[0, 0, -f.droop]}>
                <mesh position={[f.len * 0.5, 0.15, 0]} rotation={[0.15, 0, 0]} castShadow>
                  <planeGeometry args={[f.len, 1.48]} />
                  <meshStandardMaterial
                    map={textures.palmFrond}
                    alphaTest={0.35}
                    side={THREE.DoubleSide}
                    roughness={0.72}
                    emissive="#1e4d18"
                    emissiveIntensity={0.14}
                  />
                </mesh>
                <mesh position={[f.len * 0.5, 0.15, 0]} rotation={[-0.65, 0, 0]}>
                  <planeGeometry args={[f.len, 1.32]} />
                  <meshStandardMaterial
                    map={textures.palmFrond}
                    alphaTest={0.35}
                    side={THREE.DoubleSide}
                    roughness={0.75}
                    emissive="#1e4d18"
                    emissiveIntensity={0.12}
                  />
                </mesh>
              </group>
            </group>
          ))}
        </group>
      </group>
    </RigidBody>
  );
}

/**
 * 写实植物学都市行道阔叶树（分叉树皮主干 + 多级木质枝干 + 24 组交叉 Alpha 镂空繁茂叶簇，彻底告别低模几何体树冠）
 */
function UrbanBroadleafTree({
  position,
  scale = 1
}: {
  position: [number, number, number];
  scale?: number;
}) {
  const textures = useMemo(() => getCityTextures(), []);
  const rotY = ((position[0] * 17 + position[2] * 11) % 360) * (Math.PI / 180);

  // Deterministic organic canopy leaf-cluster layout (crossed botanical cards with sun-dappled depth)
  const clusters = useMemo(() => {
    const list: { pos: [number, number, number]; rot: [number, number, number]; sz: number }[] = [
      { pos: [0, 5.45, 0], rot: [0.1, 0.2, 0], sz: 2.8 },
      { pos: [0, 5.35, 0], rot: [0.15, 1.75, 0.05], sz: 2.7 },
      { pos: [1.15, 4.65, 0.35], rot: [0.22, 0.6, -0.18], sz: 2.45 },
      { pos: [1.15, 4.65, 0.35], rot: [-0.15, 2.1, 0.2], sz: 2.35 },
      { pos: [-1.18, 4.75, 0.25], rot: [-0.18, 1.1, 0.22], sz: 2.5 },
      { pos: [-1.18, 4.75, 0.25], rot: [0.2, 2.65, -0.14], sz: 2.4 },
      { pos: [0.22, 4.85, 1.18], rot: [0.28, 0.15, 0.1], sz: 2.4 },
      { pos: [0.22, 4.85, 1.18], rot: [-0.2, 1.7, -0.1], sz: 2.3 },
      { pos: [-0.3, 4.72, -1.16], rot: [-0.25, 0.85, -0.12], sz: 2.45 },
      { pos: [-0.3, 4.72, -1.16], rot: [0.18, 2.4, 0.15], sz: 2.35 },
      { pos: [0.85, 3.85, -0.82], rot: [0.3, 1.4, -0.2], sz: 2.2 },
      { pos: [-0.88, 3.92, -0.76], rot: [-0.25, 0.4, 0.25], sz: 2.25 },
      { pos: [0.86, 3.95, 0.92], rot: [0.24, 2.2, 0.18], sz: 2.2 },
      { pos: [-0.85, 3.88, 0.88], rot: [-0.28, 1.9, -0.22], sz: 2.15 },
      { pos: [0.0, 4.2, 0.0], rot: [Math.PI * 0.42, 0.3, 0.1], sz: 3.1 },
      { pos: [0.0, 5.15, 0.0], rot: [Math.PI * 0.46, 1.4, -0.12], sz: 2.8 }
    ];
    return list;
  }, []);

  return (
    <RigidBody type="fixed" position={position} colliders={false}>
      <CylinderCollider args={[2.6, 0.42]} position={[0, 2.6, 0]} />
      <group rotation={[0, rotY, 0]} scale={scale}>
        {/* Flared Root Base + Main Furrowed Bark Trunk */}
        <mesh position={[0, 0.45, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[0.28, 0.42, 0.9, 12]} />
          <meshStandardMaterial
            map={textures.bark}
            bumpMap={textures.barkBump}
            bumpScale={0.06}
            roughness={0.94}
          />
        </mesh>
        <mesh position={[0.04, 2.15, 0]} rotation={[0.02, 0, -0.03]} castShadow receiveShadow>
          <cylinderGeometry args={[0.19, 0.28, 2.7, 12]} />
          <meshStandardMaterial
            map={textures.bark}
            bumpMap={textures.barkBump}
            bumpScale={0.06}
            roughness={0.93}
          />
        </mesh>

        {/* 5 Natural Spreading Structural Limbs */}
        {[
          { pos: [0.58, 3.72, 0.16], rot: [0.12, 0, -0.58], len: 1.85, r: 0.11 },
          { pos: [-0.56, 3.78, 0.12], rot: [0.08, 0, 0.56], len: 1.85, r: 0.11 },
          { pos: [0.1, 3.85, 0.58], rot: [0.56, 0, -0.08], len: 1.75, r: 0.1 },
          { pos: [-0.14, 3.8, -0.58], rot: [-0.58, 0, 0.12], len: 1.75, r: 0.1 },
          { pos: [0.02, 4.25, 0.0], rot: [0.05, 0, -0.04], len: 1.65, r: 0.12 }
        ].map((br, idx) => (
          <mesh
            key={`br-${idx}`}
            position={br.pos as [number, number, number]}
            rotation={br.rot as [number, number, number]}
            castShadow
          >
            <cylinderGeometry args={[br.r * 0.55, br.r, br.len, 8]} />
            <meshStandardMaterial
              map={textures.bark}
              bumpMap={textures.barkBump}
              bumpScale={0.05}
              roughness={0.93}
            />
          </mesh>
        ))}

        {/* Lush Alpha-Cutout Subsurface-Lit Botanical Foliage Canopy */}
        {clusters.map((cl, idx) => (
          <mesh
            key={`lf-${idx}`}
            position={cl.pos}
            rotation={cl.rot}
            castShadow
            receiveShadow
          >
            <planeGeometry args={[cl.sz, cl.sz]} />
            <meshStandardMaterial
              map={textures.leafCluster}
              alphaTest={0.38}
              side={THREE.DoubleSide}
              roughness={0.78}
              metalness={0.02}
              emissive="#1a4314"
              emissiveIntensity={0.14}
            />
          </mesh>
        ))}
      </group>
    </RigidBody>
  );
}

/**
 * 现代写实都市悬臂 LED 路灯（镀锌底座法兰、锥形金属灯杆、弧臂灯头与光学辉光 LED）
 */
function StreetLamp({
  position,
  rotationY = 0
}: {
  position: [number, number, number];
  rotationY?: number;
}) {
  return (
    <RigidBody type="fixed" position={position} rotation={[0, rotationY, 0]} colliders={false}>
      <CylinderCollider args={[3.4, 0.24]} position={[0, 3.4, 0]} />
      <group>
        {/* Bolted Cast-Iron Base Flange */}
        <mesh position={[0, 0.18, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[0.18, 0.24, 0.36, 12]} />
          <meshStandardMaterial color="#27272a" metalness={0.82} roughness={0.32} />
        </mesh>
        {/* Tapered Brushed Aluminum Pole */}
        <mesh position={[0, 3.45, 0]} castShadow>
          <cylinderGeometry args={[0.075, 0.14, 6.7, 12]} />
          <meshStandardMaterial color="#52525b" metalness={0.85} roughness={0.28} />
        </mesh>
        {/* Sleek Cantilever Arm */}
        <mesh position={[0.92, 6.72, 0]} rotation={[0, 0, -0.12]} castShadow>
          <cylinderGeometry args={[0.045, 0.06, 1.98, 8]} />
          <meshStandardMaterial color="#52525b" metalness={0.85} roughness={0.28} />
        </mesh>
        {/* Cobra-Head Luminaire Housing */}
        <mesh position={[1.88, 6.62, 0]} castShadow>
          <boxGeometry args={[0.62, 0.11, 0.28]} />
          <meshStandardMaterial color="#27272a" metalness={0.75} roughness={0.35} />
        </mesh>
        {/* High-Luminance LED Diffuser (triggers real optical Bloom!) */}
        <mesh position={[1.88, 6.55, 0]}>
          <boxGeometry args={[0.52, 0.05, 0.22]} />
          <meshStandardMaterial color="#fffbeb" emissive="#fde68a" emissiveIntensity={2.4} />
        </mesh>
      </group>
    </RigidBody>
  );
}

/**
 * 路边停放的社会背景轿车
 */
/**
 * 路边停放的高精真实 GTA5 社会轿车（使用真实 Dodge Charger / Jeep SRT8 GLB 模型，告别方块车！）
 */
function ParkedGLBCarInner({ color, useSuv }: { color: string; useSuv: boolean }) {
  const url = useSuv ? '/models/vehicles/suv.glb' : '/models/vehicles/sedan.glb';
  const { scene } = useGLTF(url, false);
  const { cloned, normScale, offset, rotY } = useMemo(() => {
    const c = scene.clone(true);
    const col = new THREE.Color(color);
    c.traverse((obj) => {
      const m = obj as THREE.Mesh;
      if (!m.isMesh) return;
      m.castShadow = true;
      m.receiveShadow = true;
      const mats = Array.isArray(m.material) ? m.material : [m.material];
      const mapped = mats.map((mat) => {
        if (!mat) return mat;
        const mc = mat.clone() as THREE.MeshStandardMaterial;
        const n = (mc.name || '').toLowerCase();
        if (n.includes('ext1') || n === 'paint') {
          mc.color.copy(col);
        }
        return mc;
      });
      m.material = Array.isArray(m.material) ? mapped : mapped[0];
    });
    c.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(c);
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    box.getSize(size);
    box.getCenter(center);
    const targetL = useSuv ? 4.65 : 4.45;
    const s = targetL / Math.max(0.001, Math.max(size.z, size.x));
    const ry = useSuv ? 0 : Math.PI;
    return {
      cloned: c,
      normScale: s,
      offset: new THREE.Vector3(
        -center.x * s * (ry === Math.PI ? -1 : 1),
        -box.min.y * s,
        -center.z * s * (ry === Math.PI ? -1 : 1)
      ),
      rotY: ry
    };
  }, [scene, color, useSuv]);

  return (
    <group position={[offset.x, offset.y, offset.z]} rotation={[0, rotY, 0]} scale={normScale}>
      <primitive object={cloned} />
    </group>
  );
}

function ParkedCityCar({
  position,
  rotationY = 0,
  color = '#64748b'
}: {
  position: [number, number, number];
  rotationY?: number;
  color?: string;
}) {
  const useSuv = Math.abs(Math.round(position[2])) % 2 === 1;
  return (
    <RigidBody type="fixed" position={position} rotation={[0, rotationY, 0]} colliders={false}>
      <CuboidCollider args={[1.02, 0.78, 2.25]} position={[0, 0.78, 0]} />
      <Suspense fallback={null}>
        <ParkedGLBCarInner color={color} useSuv={useSuv} />
      </Suspense>
    </RigidBody>
  );
}

/**
 * 次世代写实城市现代建筑（天空反射玻璃幕墙、石材凹凸立面、底层玻璃橱窗、遮阳雨棚、外挂空调外机与屋顶设备间）
 */
function RealisticCityBuilding({
  position,
  size = [10, 18, 10],
  style = 'commercial',
  accentSignColor
}: {
  position: [number, number, number];
  size?: [number, number, number];
  style?: 'glass' | 'commercial' | 'apartment' | 'dark_tower';
  accentSignColor?: string;
}) {
  const textures = useMemo(() => getCityTextures(), []);
  const [w, h, d] = size;

  const facadeTex =
    style === 'glass'
      ? textures.glassTower
      : style === 'apartment'
        ? textures.apartmentFacade
        : style === 'dark_tower'
          ? textures.darkTowerFacade
          : textures.commercialFacade;

  const isGlass = style === 'glass' || style === 'dark_tower';
  const streetSideX = position[0] < 0 ? w * 0.5 + 0.08 : -(w * 0.5 + 0.08);
  const faceDir = position[0] < 0 ? 1 : -1;

  return (
    <RigidBody type="fixed" colliders="cuboid">
      <group position={position}>
        {/* Main Architectural Tower Body */}
        <mesh position={[0, h * 0.5, 0]} castShadow receiveShadow>
          <boxGeometry args={[w, h, d]} />
          {isGlass ? (
            <meshPhysicalMaterial
              map={facadeTex}
              roughnessMap={textures.glassTowerRoughness}
              roughness={0.1}
              metalness={0.9}
              clearcoat={1.0}
              clearcoatRoughness={0.08}
              envMapIntensity={1.65}
            />
          ) : (
            <meshStandardMaterial
              map={facadeTex}
              bumpMap={textures.commercialBump}
              bumpScale={0.045}
              roughness={0.76}
              metalness={0.1}
            />
          )}
        </mesh>

        {/* Ground-Floor Recessed Modern Glass Retail Shopfront Bays + Mullions & Canopy */}
        <mesh position={[streetSideX, 1.85, 0]}>
          <boxGeometry args={[0.14, 3.3, d * 0.86]} />
          <meshStandardMaterial color="#18181b" metalness={0.75} roughness={0.3} />
        </mesh>
        {[-d * 0.28, 0, d * 0.28].map((sz, idx) => (
          <mesh key={`shop-${idx}`} position={[streetSideX + faceDir * 0.06, 1.82, sz]}>
            <boxGeometry args={[0.08, 2.75, d * 0.22]} />
            <meshPhysicalMaterial
              color={idx === 1 ? '#38bdf8' : '#fef3c7'}
              emissive={idx === 1 ? '#0284c7' : '#f59e0b'}
              emissiveIntensity={idx === 1 ? 0.18 : 0.34}
              roughness={0.08}
              metalness={0.45}
              clearcoat={1.0}
              envMapIntensity={1.5}
            />
          </mesh>
        ))}
        <mesh position={[streetSideX + faceDir * 0.45, 3.68, 0]} castShadow>
          <boxGeometry args={[1.05, 0.16, d * 0.88]} />
          <meshStandardMaterial color="#27272a" metalness={0.78} roughness={0.3} />
        </mesh>

        {/* Mounted Outdoor AC Condenser Units on Non-Glass Facades */}
        {!isGlass &&
          [-d * 0.28, d * 0.26].map((az, i) => (
            <group key={`ac-${i}`} position={[streetSideX + faceDir * 0.22, 6.4 + i * 3.8, az]}>
              <mesh castShadow>
                <boxGeometry args={[0.42, 0.62, 0.84]} />
                <meshStandardMaterial color="#d4d4d8" metalness={0.38} roughness={0.55} />
              </mesh>
              <mesh position={[faceDir * 0.22, 0, -0.14]} rotation={[0, (faceDir * Math.PI) / 2, 0]}>
                <circleGeometry args={[0.21, 14]} />
                <meshStandardMaterial color="#18181b" roughness={0.8} />
              </mesh>
            </group>
          ))}

        {/* Rooftop Parapet Coping & HVAC Mechanical Penthouse */}
        <mesh position={[0, h + 0.3, 0]} castShadow>
          <boxGeometry args={[w + 0.4, 0.62, d + 0.4]} />
          <meshStandardMaterial color="#3f3f46" metalness={0.45} roughness={0.55} />
        </mesh>
        <mesh position={[-w * 0.18, h + 1.15, -d * 0.14]} castShadow>
          <boxGeometry args={[w * 0.32, 1.35, d * 0.3]} />
          <meshStandardMaterial color="#71717a" metalness={0.45} roughness={0.55} />
        </mesh>

        {/* Glowing Commercial Neon Signboard (triggers Bloom!) */}
        {accentSignColor && (
          <mesh position={[streetSideX + faceDir * 0.18, 4.35, 0]}>
            <boxGeometry args={[0.2, 0.86, d * 0.62]} />
            <meshStandardMaterial
              color={accentSignColor}
              emissive={accentSignColor}
              emissiveIntensity={1.65}
            />
          </mesh>
        )}
      </group>
    </RigidBody>
  );
}

/**
 * 远景洛圣都城市天际线环（高反光玻璃幕墙摩天楼 + 红色航空障碍灯）
 */
function DowntownSkylineRing({ baseY = 0 }: { baseY?: number }) {
  const textures = useMemo(() => getCityTextures(), []);
  const towers = useMemo(
    () => [
      [-92, -135, 22, 62, 22, 'glass'],
      [-48, -148, 20, 78, 20, 'dark_tower'],
      [-8, -156, 24, 88, 22, 'glass'],
      [34, -150, 22, 70, 20, 'apartment'],
      [78, -138, 22, 82, 20, 'dark_tower'],
      [104, -68, 22, 56, 22, 'commercial'],
      [108, 4, 22, 68, 22, 'glass'],
      [104, 78, 22, 54, 22, 'apartment'],
      [-104, -66, 22, 64, 22, 'dark_tower'],
      [-108, 14, 22, 54, 22, 'commercial'],
      [-100, 88, 22, 58, 22, 'glass'],
      [-34, 152, 22, 66, 20, 'dark_tower'],
      [26, 154, 22, 58, 20, 'glass']
    ],
    []
  );

  return (
    <group position={[0, baseY, 0]}>
      {towers.map(([x, z, w, h, d, style], idx) => {
        const isGlass = style === 'glass' || style === 'dark_tower';
        const tex =
          style === 'glass'
            ? textures.glassTower
            : style === 'dark_tower'
              ? textures.darkTowerFacade
              : style === 'apartment'
                ? textures.apartmentFacade
                : textures.commercialFacade;
        return (
          <group key={idx} position={[x as number, (h as number) * 0.5, z as number]}>
            <mesh>
              <boxGeometry args={[w as number, h as number, d as number]} />
              <meshPhysicalMaterial
                map={tex}
                roughnessMap={isGlass ? textures.glassTowerRoughness : undefined}
                roughness={isGlass ? 0.12 : 0.65}
                metalness={isGlass ? 0.88 : 0.15}
                clearcoat={isGlass ? 0.95 : 0}
                envMapIntensity={1.5}
              />
            </mesh>
            {idx % 3 === 0 && (
              <group position={[0, (h as number) * 0.5 + 5, 0]}>
                <mesh>
                  <cylinderGeometry args={[0.2, 0.58, 11, 8]} />
                  <meshStandardMaterial color="#cbd5e1" metalness={0.85} roughness={0.2} />
                </mesh>
                <mesh position={[0, 5.7, 0]}>
                  <sphereGeometry args={[0.45, 10, 10]} />
                  <meshStandardMaterial color="#ef4444" emissive="#ef4444" emissiveIntensity={2.8} />
                </mesh>
              </group>
            )}
          </group>
        );
      })}
    </group>
  );
}

/**
 * 写实黑黄弧面橡胶减速带（真实半圆弧拱起截面 + 两端圆弧封头，替代平直方块）
 */
function SpeedBumpMesh({ bump }: { bump: SpeedBumpConfig }) {
  const stripes = Math.max(8, Math.floor(bump.width / 0.72));
  const stripeW = bump.width / stripes;
  const archRadius = 0.32;
  const archHeightScale = 0.4; // 0.32 * 0.4 ≈ 0.13m tall, 0.64m deep realistic curved rubber profile

  return (
    <group position={bump.position} rotation={[0, bump.rotationY, 0]}>
      {/* Main Segmented Arched Black-and-Yellow Rubber Segments */}
      {Array.from({ length: stripes }).map((_, i) => (
        <mesh
          key={i}
          position={[-bump.width * 0.5 + stripeW * (i + 0.5), 0.01, 0]}
          rotation={[0, 0, Math.PI / 2]}
          scale={[archHeightScale, 1, 1]}
          receiveShadow
          castShadow
        >
          {/* Half-cylinder rotated around Z so its curved arch faces +Y and runs along X */}
          <cylinderGeometry args={[archRadius, archRadius, stripeW - 0.015, 16, 1, false, 0, Math.PI]} />
          <meshStandardMaterial
            color={i % 2 === 0 ? '#eab308' : '#18181b'}
            roughness={0.68}
            metalness={0.08}
          />
        </mesh>
      ))}
      {/* Rounded Rubber End-Caps on Both Ends of Speed Bump */}
      {[-bump.width * 0.5, bump.width * 0.5].map((ex, idx) => (
        <mesh
          key={`cap-${idx}`}
          position={[ex, 0.01, 0]}
          scale={[0.8, archHeightScale, 1]}
          castShadow
          receiveShadow
        >
          <sphereGeometry args={[archRadius, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.5]} />
          <meshStandardMaterial color="#18181b" roughness={0.75} />
        </mesh>
      ))}
    </group>
  );
}

/**
 * 公益金币气球
 */
function CharityCoinBalloon({
  id,
  position
}: {
  id: string;
  position: [number, number, number];
}) {
  const coins = useGameStore((s) => s.coins);
  const collected = useGameStore((s) => !!s.collectedBalloons[id]);
  const ref = useRef<THREE.Group>(null);

  useFrame(({ clock }) => {
    if (ref.current) {
      ref.current.position.y =
        position[1] + Math.sin(clock.getElapsedTime() * 3.2 + position[2]) * 0.25;
      ref.current.rotation.y = clock.getElapsedTime() * 2.0;
    }
  });

  if (coins >= 20 || collected) return null;

  return (
    <group ref={ref} position={position}>
      <mesh castShadow>
        <sphereGeometry args={[0.58, 16, 16]} />
        <meshPhysicalMaterial
          color="#facc15"
          emissive="#f59e0b"
          emissiveIntensity={0.65}
          metalness={0.65}
          roughness={0.18}
          clearcoat={1}
        />
      </mesh>
      <mesh position={[0, -0.82, 0]}>
        <cylinderGeometry args={[0.02, 0.02, 0.58, 6]} />
        <meshStandardMaterial color="#e2e8f0" />
      </mesh>
    </group>
  );
}

/**
 * 写实隔离护栏
 */
function GuardRail({
  position,
  length,
  rotationY = 0,
  height = 0.95,
  color = '#9ca3af',
  glass = false
}: {
  position: [number, number, number];
  length: number;
  rotationY?: number;
  height?: number;
  color?: string;
  glass?: boolean;
}) {
  return (
    <RigidBody type="fixed" colliders="cuboid">
      <group position={position} rotation={[0, rotationY, 0]}>
        <mesh castShadow={!glass} receiveShadow>
          <boxGeometry args={[0.38, height, length]} />
          {glass ? (
            <meshPhysicalMaterial
              color="#7dd3fc"
              transparent
              opacity={0.34}
              roughness={0.08}
              metalness={0.25}
              clearcoat={1}
            />
          ) : (
            <meshStandardMaterial color={color} roughness={0.78} metalness={0.15} />
          )}
        </mesh>
        {glass && (
          <mesh position={[0, height * 0.5, 0]}>
            <boxGeometry args={[0.42, 0.08, length]} />
            <meshStandardMaterial color="#cbd5e1" metalness={0.85} roughness={0.2} />
          </mesh>
        )}
      </group>
    </RigidBody>
  );
}

/**
 * 地下车库上层连续 2000m×2000m 城市大地（在坡道井口处精准留空，四周完全无白虚空断层）
 */
function UndergroundUpperWorldGround() {
  const textures = useMemo(() => getCityTextures(), []);
  return (
    <group>
      {/* South Upper Terrain (z = +27 to +1027, flush with approach deck at y = 4.0) */}
      <RigidBody type="fixed" colliders="cuboid">
        <mesh position={[0, 3.5, 527]} receiveShadow>
          <boxGeometry args={[2000, 1, 1000]} />
          <meshStandardMaterial
            map={textures.grass}
            bumpMap={textures.grassBump}
            bumpScale={0.06}
            roughness={0.94}
          />
        </mesh>
      </RigidBody>
      {/* North Upper Terrain (z = -1132 to -132, top = 4.0) */}
      <RigidBody type="fixed" colliders="cuboid">
        <mesh position={[0, 3.5, -632]} receiveShadow>
          <boxGeometry args={[2000, 1, 1000]} />
          <meshStandardMaterial
            map={textures.grass}
            bumpMap={textures.grassBump}
            bumpScale={0.06}
            roughness={0.94}
          />
        </mesh>
      </RigidBody>
      {/* West Upper Terrain (x = -1018 to -18, z = -132 to +27, top = 4.0) */}
      <RigidBody type="fixed" colliders="cuboid">
        <mesh position={[-518, 3.5, -52.5]} receiveShadow>
          <boxGeometry args={[1000, 1, 160]} />
          <meshStandardMaterial
            map={textures.grass}
            bumpMap={textures.grassBump}
            bumpScale={0.06}
            roughness={0.94}
          />
        </mesh>
      </RigidBody>
      {/* East Upper Terrain (x = +18 to +1018, z = -132 to +27, top = 4.0) */}
      <RigidBody type="fixed" colliders="cuboid">
        <mesh position={[518, 3.5, -52.5]} receiveShadow>
          <boxGeometry args={[1000, 1, 160]} />
          <meshStandardMaterial
            map={textures.grass}
            bumpMap={textures.grassBump}
            bumpScale={0.06}
            roughness={0.94}
          />
        </mesh>
      </RigidBody>
      {/* Surrounding Cross-City Asphalt Roads at Upper City Level (y = 4.01) */}
      <mesh position={[0, 4.012, 116]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[420, 18]} />
        <meshStandardMaterial map={textures.asphalt} roughness={0.86} />
      </mesh>
      <mesh position={[-125, 4.012, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[18, 420]} />
        <meshStandardMaterial map={textures.asphalt} roughness={0.86} />
      </mesh>
      <mesh position={[125, 4.012, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[18, 420]} />
        <meshStandardMaterial map={textures.asphalt} roughness={0.86} />
      </mesh>
      {/* Upper Plaza Concrete Roof Over Underground Garage & Side Retaining Walls Framing Ramp Shaft */}
      <mesh position={[-12.2, 3.5, 18.5]} receiveShadow>
        <boxGeometry args={[11.6, 1, 17]} />
        <meshStandardMaterial map={textures.sidewalk} roughness={0.88} />
      </mesh>
      <mesh position={[12.2, 3.5, 18.5]} receiveShadow>
        <boxGeometry args={[11.6, 1, 17]} />
        <meshStandardMaterial map={textures.sidewalk} roughness={0.88} />
      </mesh>
      <DowntownSkylineRing baseY={4} />
    </group>
  );
}

/**
 * 隐形道路边界空气墙（防止车辆冲出人行道驶入无限绿草坪）
 * 仅提供物理碰撞体，不遮挡视觉，配合 PlayerVehicle 7 射线防穿模系统实现丝滑贴边拦截。
 */
function InvisibleRoadBarrier({
  position,
  size,
  rotationY = 0
}: {
  position: [number, number, number];
  size: [number, number, number];
  rotationY?: number;
}) {
  return (
    <RigidBody type="fixed" position={position} rotation={[0, rotationY, 0]} colliders={false}>
      <CuboidCollider
        args={[size[0] * 0.5, size[1] * 0.5, size[2] * 0.5]}
        friction={0.05}
        restitution={0.05}
      />
    </RigidBody>
  );
}

/**
 * GTA 风格超长 8 大都市与公路环境生成器（全 100 关统一 2000m×2000m 连续城市大地、全接地建筑、无卡死缓坡与封闭护栏）
 */
export function LevelEnvironment({ level }: { level: LevelConfig }) {
  const weather = useGameStore((s) => s.weather);
  const isRainy = weather === 'light_rain' || weather === 'heavy_rain';
  const roadRoughness = isRainy ? 0.24 : 0.86;
  const roadMetalness = isRainy ? 0.26 : 0.04;
  const textures = useMemo(() => getCityTextures(), []);

  return (
    <group>
      {/* Unified 4000m × 4000m Continuous Photorealistic City Ground & Distant Skyline/Mountains */}
      {level.theme !== 'underground' && <BaseWorldTerrain />}
      {/* ==================== 第 1 关：超长 520m 洛圣都林荫大道 + 短隧道 + 阳光实验小学 ==================== */}
      {level.theme === 'town' && (
        <group>
          {/* 520m Long Photorealistic PBR Asphalt Boulevard (Wet Glossy in Rain!) */}
          <mesh position={[0, 0.012, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
            <planeGeometry args={[12.5, 524]} />
            <meshStandardMaterial
              map={textures.asphalt}
              roughnessMap={textures.asphaltRoughness}
              bumpMap={textures.asphaltBump}
              bumpScale={0.038}
              roughness={roadRoughness}
              metalness={roadMetalness}
            />
          </mesh>
          {/* Manhole Covers & Curb Stormwater Drain Grates */}
          <RoadDrainageDetails zPositions={[-220, -150, -84, -20, 45, 165, 220]} />
          {/* Diagonal / Reverse Parking Bay Asphalt Apron at z = -214 */}
          <mesh position={[8.2, 0.015, -214]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
            <planeGeometry args={[12.5, 28]} />
            <meshStandardMaterial
              map={textures.asphalt}
              roughnessMap={textures.asphaltRoughness}
              bumpMap={textures.asphaltBump}
              bumpScale={0.035}
              roughness={roadRoughness}
              metalness={roadMetalness}
            />
          </mesh>
          {/* Raised Concrete Sidewalks Spanning Full 520m */}
          <mesh position={[-10.6, 0.09, 0]} receiveShadow>
            <boxGeometry args={[5.4, 0.18, 524]} />
            <meshStandardMaterial
              map={textures.sidewalk}
              bumpMap={textures.sidewalkBump}
              bumpScale={0.03}
              roughness={0.86}
            />
          </mesh>
          <mesh position={[10.6, 0.09, 32]} receiveShadow>
            <boxGeometry args={[5.4, 0.18, 456]} />
            <meshStandardMaterial
              map={textures.sidewalk}
              bumpMap={textures.sidewalkBump}
              bumpScale={0.03}
              roughness={0.86}
            />
          </mesh>
          <mesh position={[16.2, 0.09, -214]} receiveShadow>
            <boxGeometry args={[5.5, 0.18, 32]} />
            <meshStandardMaterial
              map={textures.sidewalk}
              bumpMap={textures.sidewalkBump}
              bumpScale={0.03}
              roughness={0.86}
            />
          </mesh>
          {/* Dedicated 520m Green Bike Lanes */}
          <mesh position={[-6.85, 0.018, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
            <planeGeometry args={[1.95, 520]} />
            <meshStandardMaterial color="#15803d" roughness={0.82} />
          </mesh>
          <mesh position={[6.85, 0.018, 32]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
            <planeGeometry args={[1.95, 452]} />
            <meshStandardMaterial color="#15803d" roughness={0.82} />
          </mesh>
          {/* Double-Yellow Centerline & White Lane Borders Spanning 520m */}
          {[-0.22, 0.22].map((ox) => (
            <mesh key={ox} position={[ox, 0.025, 0]} rotation={[-Math.PI / 2, 0, 0]}>
              <planeGeometry args={[0.14, 520]} />
              <meshStandardMaterial color="#eab308" roughness={0.75} />
            </mesh>
          ))}
          {[-5.9, 5.9].map((ox) => (
            <mesh key={ox} position={[ox, 0.024, 0]} rotation={[-Math.PI / 2, 0, 0]}>
              <planeGeometry args={[0.16, 520]} />
              <meshStandardMaterial color="#e2e8f0" roughness={0.8} />
            </mesh>
          ))}
          {/* School Zone Yellow Crosswalk at z = 36 */}
          {[-4.5, -3, -1.5, 0, 1.5, 3, 4.5].map((x, i) => (
            <mesh key={`scw-${i}`} position={[x, 0.026, 36]} rotation={[-Math.PI / 2, 0, 0]}>
              <planeGeometry args={[0.7, 2.8]} />
              <meshStandardMaterial color="#facc15" />
            </mesh>
          ))}
          {/* Ground Lane Arrows Along Full 520m Boulevard */}
          {[205, 165, 100, 46, -20, -90, -155].map((az) => (
            <RoadLaneArrow key={`ta-${az}`} position={[2.8, 0, az]} type="straight" />
          ))}
          <RoadLaneArrow position={[2.8, 0, -200]} type="straight_right" />
          {[-190, -110, -20, 175].map((az) => (
            <RoadLaneArrow key={`tao-${az}`} position={[-3.0, 0, az]} type="straight" rotationY={Math.PI} />
          ))}

          {/* 3D School Campus on East Side: 阳光实验小学 */}
          <SchoolCampus position={[23, 0, 26]} schoolName="阳光实验小学" />

          {/* Downtown Commercial & Apartment Buildings Lining 520m Avenue (Clear of Tunnel z∈[60,140]!) */}
          <RealisticCityBuilding position={[-22, 0, 210]} size={[11, 20, 14]} style="commercial" accentSignColor="#ef4444" />
          <RealisticCityBuilding position={[-22, 0, 170]} size={[11, 24, 14]} style="glass" />
          <RealisticCityBuilding position={[-22, 0, 20]} size={[11, 18, 13]} style="apartment" accentSignColor="#0ea5e9" />
          <RealisticCityBuilding position={[-22, 0, -45]} size={[12, 28, 14]} style="dark_tower" />
          <RealisticCityBuilding position={[-22, 0, -110]} size={[11, 20, 13]} style="commercial" accentSignColor="#f59e0b" />
          <RealisticCityBuilding position={[-22, 0, -175]} size={[12, 26, 14]} style="glass" />
          <RealisticCityBuilding position={[22, 0, 210]} size={[11, 18, 14]} style="apartment" />
          <RealisticCityBuilding position={[22, 0, 170]} size={[11, 22, 14]} style="commercial" accentSignColor="#0ea5e9" />
          <RealisticCityBuilding position={[22, 0, -55]} size={[11, 22, 14]} style="commercial" accentSignColor="#0ea5e9" />
          <RealisticCityBuilding position={[22, 0, -135]} size={[11, 19, 13]} style="apartment" />
          <RealisticCityBuilding position={[26, 0, -214]} size={[10, 26, 16]} style="glass" />

          {/* Palm & Leafy Street Trees Lining 520m Avenue (Clear of Tunnel Hillside z∈[52,148]!) */}
          {[-230, -185, -140, -95, -50, -5, 38, 165, 205, 240].map((z, i) => (
            <React.Fragment key={i}>
              {i % 2 === 0 ? (
                <PalmTree position={[-9.5, 0.16, z]} scale={1.0} />
              ) : (
                <UrbanBroadleafTree position={[-9.8, 0.16, z]} scale={1.0} />
              )}
              <StreetLamp position={[-8.0, 0.16, z + 10]} rotationY={0} />
              {z > -188 &&
                (i % 2 === 0 ? (
                  <UrbanBroadleafTree position={[9.8, 0.16, z + 4]} scale={1.0} />
                ) : (
                  <PalmTree position={[9.5, 0.16, z + 4]} scale={1.0} />
                ))}
              {z > -188 && <StreetLamp position={[8.0, 0.16, z - 8]} rotationY={Math.PI} />}
            </React.Fragment>
          ))}
          {/* Invisible Road-Edge & End-Cap Curb Barriers (Keeps Car Safely Inside Boulevard & Parking Apron, Never Off Onto Lawn!) */}
          <InvisibleRoadBarrier position={[-8.4, 1.5, 0]} size={[0.8, 3.0, 520]} />
          <InvisibleRoadBarrier position={[8.4, 1.5, 29]} size={[0.8, 3.0, 454]} />
          <InvisibleRoadBarrier position={[15.0, 1.5, -214]} size={[0.8, 3.0, 34]} />
          <InvisibleRoadBarrier position={[11.7, 1.5, -198]} size={[7.2, 3.0, 0.8]} />
          <InvisibleRoadBarrier position={[11.7, 1.5, -231]} size={[7.2, 3.0, 0.8]} />
          <InvisibleRoadBarrier position={[8.4, 1.5, -245]} size={[0.8, 3.0, 28]} />
          <InvisibleRoadBarrier position={[0, 1.5, 254]} size={[22, 3.0, 0.8]} />
          <InvisibleRoadBarrier position={[0, 1.5, -252]} size={[22, 3.0, 0.8]} />
          <DowntownSkylineRing />
        </group>
      )}

      {/* ==================== 第 2 关：超长 500m 市中心金融十字街 + 短隧道 + 市第一中学 ==================== */}
      {level.theme === 'intersection' && (
        <group>
          <mesh position={[0, 0.008, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
            <planeGeometry args={[520, 520]} />
            <meshStandardMaterial map={textures.sidewalk} roughness={0.88} />
          </mesh>
          <mesh position={[0, 0.014, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
            <planeGeometry args={[13.5, 510]} />
            <meshStandardMaterial
              map={textures.asphalt}
              bumpMap={textures.asphaltBump}
              bumpScale={0.03}
              roughness={roadRoughness}
              metalness={roadMetalness}
            />
          </mesh>
          <mesh position={[0, 0.016, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
            <planeGeometry args={[480, 13.5]} />
            <meshStandardMaterial
              map={textures.asphalt}
              bumpMap={textures.asphaltBump}
              bumpScale={0.03}
              roughness={roadRoughness}
              metalness={roadMetalness}
            />
          </mesh>
          <mesh position={[-7.5, 0.02, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
            <planeGeometry args={[1.85, 504]} />
            <meshStandardMaterial color="#15803d" roughness={0.82} />
          </mesh>
          <mesh position={[6.7, 0.018, -206]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
            <planeGeometry args={[6.4, 34]} />
            <meshStandardMaterial map={textures.asphalt} roughness={roadRoughness} metalness={roadMetalness} />
          </mesh>

          {/* Intersection Crosswalks & Stop Line */}
          {[-4.8, -3.2, -1.6, 0, 1.6, 3.2, 4.8].map((x, i) => (
            <React.Fragment key={i}>
              <mesh position={[x, 0.026, 8.2]} rotation={[-Math.PI / 2, 0, 0]}>
                <planeGeometry args={[0.72, 2.8]} />
                <meshStandardMaterial color="#f1f5f9" roughness={0.8} />
              </mesh>
              <mesh position={[x, 0.026, -8.2]} rotation={[-Math.PI / 2, 0, 0]}>
                <planeGeometry args={[0.72, 2.8]} />
                <meshStandardMaterial color="#f1f5f9" roughness={0.8} />
              </mesh>
            </React.Fragment>
          ))}
          <mesh position={[3.2, 0.03, 10.2]} rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[5.8, 0.45]} />
            <meshStandardMaterial color="#ffffff" />
          </mesh>
          {/* Intersection Lane Guidance Arrows Along Full 500m */}
          {[200, 120, 44, -40, -110, -165].map((az) => (
            <RoadLaneArrow key={`ia-${az}`} position={[2.8, 0, az]} type="straight" />
          ))}
          <RoadLaneArrow position={[2.8, 0, 15]} type="straight_right" />
          <RoadLaneArrow position={[2.8, 0, -192]} type="right" />

          {/* 3D School Campus: 市第一中学 */}
          <SchoolCampus position={[21, 0, 48]} schoolName="市第一中学" subtitle="HIGH SCHOOL · 校园减速" />

          <RealisticCityBuilding position={[-20, 0, 200]} size={[13, 24, 14]} style="commercial" />
          <RealisticCityBuilding position={[-20, 0, 24]} size={[13, 28, 13]} style="glass" accentSignColor="#38bdf8" />
          <RealisticCityBuilding position={[20, 0, 24]} size={[13, 22, 13]} style="commercial" accentSignColor="#f43f5e" />
          <RealisticCityBuilding position={[-20, 0, -24]} size={[13, 34, 13]} style="dark_tower" />
          <RealisticCityBuilding position={[20, 0, -30]} size={[13, 24, 16]} style="apartment" />
          <RealisticCityBuilding position={[-20, 0, -125]} size={[13, 26, 14]} style="glass" />
          <RealisticCityBuilding position={[22, 0, -145]} size={[12, 22, 16]} style="commercial" />
          <RealisticCityBuilding position={[22, 0, -206]} size={[12, 24, 18]} style="glass" />

          {[-210, -155, -100, -45, 22, 58, 185, 225].map((z, i) => (
            <React.Fragment key={i}>
              <StreetLamp position={[-8.8, 0, z]} />
              <UrbanBroadleafTree position={[-10.8, 0, z + 6]} />
            </React.Fragment>
          ))}
          <PalmTree position={[10.8, 0, 16]} />
          <PalmTree position={[10.8, 0, -110]} />
          {/* Invisible Road-Edge & Intersection Barriers (Prevents Driving Off Sidewalk/Cross-Street Onto Outer Grass) */}
          <InvisibleRoadBarrier position={[-8.8, 1.5, 128]} size={[0.8, 3.0, 240]} />
          <InvisibleRoadBarrier position={[-8.8, 1.5, -128]} size={[0.8, 3.0, 240]} />
          <InvisibleRoadBarrier position={[8.8, 1.5, 128]} size={[0.8, 3.0, 240]} />
          <InvisibleRoadBarrier position={[8.8, 1.5, -98]} size={[0.8, 3.0, 180]} />
          <InvisibleRoadBarrier position={[11.2, 1.5, -206]} size={[0.8, 3.0, 42]} />
          <InvisibleRoadBarrier position={[8.8, 1.5, -238]} size={[0.8, 3.0, 24]} />
          <InvisibleRoadBarrier position={[-17.5, 1.5, 8.2]} size={[18, 3.0, 0.8]} />
          <InvisibleRoadBarrier position={[-17.5, 1.5, -8.2]} size={[18, 3.0, 0.8]} />
          <InvisibleRoadBarrier position={[17.5, 1.5, 8.2]} size={[18, 3.0, 0.8]} />
          <InvisibleRoadBarrier position={[17.5, 1.5, -8.2]} size={[18, 3.0, 0.8]} />
          <InvisibleRoadBarrier position={[-26, 1.5, 0]} size={[0.8, 3.0, 18]} />
          <InvisibleRoadBarrier position={[26, 1.5, 0]} size={[0.8, 3.0, 18]} />
          <InvisibleRoadBarrier position={[0, 1.5, 246]} size={[22, 3.0, 0.8]} />
          <InvisibleRoadBarrier position={[0, 1.5, -244]} size={[22, 3.0, 0.8]} />
          <DowntownSkylineRing />
        </group>
      )}

      {/* ==================== 第 3 关：超长 480m 商业广场大环岛 + 景观短隧道 + 星光学校 ==================== */}
      {level.theme === 'roundabout' && (
        <group>
          <mesh position={[0, 0.008, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
            <planeGeometry args={[480, 480]} />
            <meshStandardMaterial map={textures.sidewalk} roughness={0.9} />
          </mesh>
          <mesh position={[0, 0.012, 10]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
            <planeGeometry args={[12.5, 485]} />
            <meshStandardMaterial map={textures.asphalt} bumpMap={textures.asphaltBump} bumpScale={0.03} roughness={roadRoughness} metalness={roadMetalness} />
          </mesh>
          <mesh position={[-6.9, 0.018, 130]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
            <planeGeometry args={[1.8, 220]} />
            <meshStandardMaterial color="#15803d" roughness={0.82} />
          </mesh>
          <mesh position={[0, 0.016, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
            <ringGeometry args={[7.2, 16.8, 64]} />
            <meshStandardMaterial map={textures.asphalt} roughness={roadRoughness} metalness={roadMetalness} />
          </mesh>
          <RigidBody type="fixed" colliders="hull">
            <mesh position={[0, 0.35, 0]} castShadow receiveShadow>
              <cylinderGeometry args={[7.1, 7.35, 0.7, 36]} />
              <meshStandardMaterial color="#94a3b8" roughness={0.8} />
            </mesh>
          </RigidBody>
          <mesh position={[0, 0.72, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <circleGeometry args={[6.5, 32]} />
            <meshStandardMaterial map={textures.grass} roughness={0.95} />
          </mesh>
          <mesh position={[0, 1.15, 0]} castShadow>
            <cylinderGeometry args={[2.5, 2.8, 0.9, 24]} />
            <meshStandardMaterial color="#cbd5e1" roughness={0.45} />
          </mesh>
          <mesh position={[0, 1.55, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <circleGeometry args={[2.25, 24]} />
            <meshPhysicalMaterial color="#0284c7" roughness={0.06} metalness={0.15} clearcoat={1} />
          </mesh>
          <PalmTree position={[-3.8, 0.7, 2.6]} scale={0.95} />
          <PalmTree position={[3.8, 0.7, -2.6]} scale={0.95} />
          {[0, 1, 2, 3].map((i) => {
            const ang = (i * Math.PI) / 2;
            return (
              <RoadLaneArrow
                key={`rb-arr-${i}`}
                position={[Math.cos(ang) * 12, 0.01, Math.sin(ang) * 12]}
                type="straight"
                rotationY={-ang}
                scale={0.85}
              />
            );
          })}
          {/* 3D School Campus on West Approach: 星光外国语学校 */}
          <SchoolCampus position={[-22, 0, 50]} rotationY={Math.PI} schoolName="星光外国语学校" subtitle="ACADEMY · 礼让行人" />
          {/* Roundabout Approach & Exit Lane Arrows */}
          {[190, 120, 44, -40, -105].map((az) => (
            <RoadLaneArrow key={`rba-${az}`} position={[2.6, 0, az]} type="straight" />
          ))}
          <RoadLaneArrow position={[2.6, 0, 20]} type="right" />
          <RoadLaneArrow position={[2.6, 0, -168]} type="right" />

          {/* Shopping Mall Parking Apron at z = -182 */}
          <mesh position={[9.5, 0.018, -182]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
            <planeGeometry args={[32, 34]} />
            <meshStandardMaterial map={textures.asphalt} roughness={roadRoughness} metalness={roadMetalness} />
          </mesh>

          <RealisticCityBuilding position={[15, 0, -206]} size={[24, 18, 10]} style="glass" accentSignColor="#0ea5e9" />
          <RealisticCityBuilding position={[-20, 0, -155]} size={[12, 24, 14]} style="commercial" />
          <RealisticCityBuilding position={[22, 0, 185]} size={[12, 20, 14]} style="apartment" />
          <RealisticCityBuilding position={[24, 0, 22]} size={[12, 22, 14]} style="glass" />
          {/* Invisible Roundabout, Approach & Shopping Mall Apron Perimeter Barriers */}
          <InvisibleRoadBarrier position={[-8.2, 1.5, 132]} size={[0.8, 3.0, 228]} />
          <InvisibleRoadBarrier position={[8.2, 1.5, 132]} size={[0.8, 3.0, 228]} />
          <InvisibleRoadBarrier position={[-8.2, 1.5, -112]} size={[0.8, 3.0, 188]} />
          <InvisibleRoadBarrier position={[8.2, 1.5, -90]} size={[0.8, 3.0, 144]} />
          <InvisibleRoadBarrier position={[-18.2, 1.5, 0]} size={[0.8, 3.0, 38]} />
          <InvisibleRoadBarrier position={[18.2, 1.5, 0]} size={[0.8, 3.0, 38]} />
          <InvisibleRoadBarrier position={[-13.5, 1.5, 13.5]} size={[12, 3.0, 0.8]} rotationY={Math.PI / 4} />
          <InvisibleRoadBarrier position={[13.5, 1.5, 13.5]} size={[12, 3.0, 0.8]} rotationY={-Math.PI / 4} />
          <InvisibleRoadBarrier position={[-13.5, 1.5, -13.5]} size={[12, 3.0, 0.8]} rotationY={-Math.PI / 4} />
          <InvisibleRoadBarrier position={[13.5, 1.5, -13.5]} size={[12, 3.0, 0.8]} rotationY={Math.PI / 4} />
          <InvisibleRoadBarrier position={[26.2, 1.5, -183]} size={[0.8, 3.0, 44]} />
          <InvisibleRoadBarrier position={[17.2, 1.5, -162]} size={[18, 3.0, 0.8]} />
          <InvisibleRoadBarrier position={[9, 1.5, -204]} size={[36, 3.0, 0.8]} />
          <InvisibleRoadBarrier position={[0, 1.5, 244]} size={[20, 3.0, 0.8]} />
          <DowntownSkylineRing />
        </group>
      )}

      {/* ==================== 第 4 关：460m 加长引道 + 短隧道 + 大型地下商业中心车库 ==================== */}
      {level.theme === 'underground' && (
        <group>
          <UndergroundUpperWorldGround />
          {/* Extended 305m Upper City Approach Deck (z = 27 to 332, flush at y = 4.0) */}
          <mesh position={[0, 4.015, 179.5]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
            <planeGeometry args={[15, 305]} />
            <meshStandardMaterial
              map={textures.asphalt}
              bumpMap={textures.asphaltBump}
              bumpScale={0.03}
              roughness={0.86}
            />
          </mesh>
          <GuardRail position={[-7.6, 4.6, 179.5]} length={302} height={1.2} color="#94a3b8" />
          <GuardRail position={[7.6, 4.6, 179.5]} length={302} height={1.2} color="#94a3b8" />
          <SchoolCampus position={[20, 4, 72]} schoolName="城市实验学校" subtitle="CAMPUS · 地下入口前方" />
          {[260, 175, 105, 50].map((az) => (
            <RoadLaneArrow key={`ug-ua-${az}`} position={[0, 4.02, az]} type="straight" />
          ))}
          <RoadLaneArrow position={[0, 0, -28]} type="straight" />
          <RoadLaneArrow position={[0, 0, -78]} type="right" />

          {/* Exact Knife-Edge WedgeRamp Descending into Underground Garage (z = 27 y=4.0 -> z = 9 y=0.0) */}
          <WedgeRamp
            centerX={0}
            zBottom={9}
            yBottom={0}
            zTop={27}
            yTop={4}
            width={12.4}
            surface="concrete"
            withGuardRails
            railHeight={1.25}
            groundFoundation={false}
          />
          <group position={[0, 4.0, 28]}>
            <RigidBody type="fixed" colliders="cuboid">
              <mesh position={[-5.7, 1.8, 0]}>
                <boxGeometry args={[0.45, 3.6, 0.45]} />
                <meshStandardMaterial color="#3f3f46" metalness={0.7} />
              </mesh>
            </RigidBody>
            <RigidBody type="fixed" colliders="cuboid">
              <mesh position={[5.7, 1.8, 0]}>
                <boxGeometry args={[0.45, 3.6, 0.45]} />
                <meshStandardMaterial color="#3f3f46" metalness={0.7} />
              </mesh>
            </RigidBody>
            <mesh position={[0, 3.4, 0]}>
              <boxGeometry args={[11.9, 0.5, 0.45]} />
              <meshStandardMaterial map={textures.hazardStripe} />
            </mesh>
          </group>
          {/* Large 144m Subterranean Concrete Parking Floor (z = +12 to -132) */}
          <RigidBody type="fixed" colliders="cuboid">
            <mesh position={[0, -0.5, -60]} receiveShadow>
              <boxGeometry args={[36, 1, 144]} />
              <meshStandardMaterial map={textures.concreteDeck} roughness={0.76} />
            </mesh>
          </RigidBody>
          <mesh position={[0, 6.6, -60]}>
            <boxGeometry args={[36, 0.5, 142]} />
            <meshStandardMaterial color="#1f2937" roughness={0.9} />
          </mesh>
          {[-116, -96, -76, -56, -36, -16, 4].map((z) => (
            <group key={z} position={[0, 6.22, z]}>
              <mesh position={[0, 0.14, 0]}>
                <boxGeometry args={[34, 0.25, 0.5]} />
                <meshStandardMaterial color="#334155" roughness={0.8} />
              </mesh>
              <mesh>
                <boxGeometry args={[16, 0.12, 0.36]} />
                <meshStandardMaterial color="#f8fafc" emissive="#e0f2fe" emissiveIntensity={2.2} />
              </mesh>
              <pointLight position={[0, -0.9, 0]} intensity={14} distance={26} color="#e0f2fe" />
            </group>
          ))}
          {[-14, 14].map((x) =>
            [-112, -88, -64, -40, -16, 6].map((z) => (
              <RigidBody key={`${x}-${z}`} type="fixed" colliders="cuboid">
                <group position={[x, 0, z]}>
                  <mesh position={[0, 3.2, 0]} castShadow>
                    <boxGeometry args={[1.35, 6.4, 1.35]} />
                    <meshStandardMaterial color="#64748b" roughness={0.85} />
                  </mesh>
                  <mesh position={[0, 1.05, 0]}>
                    <boxGeometry args={[1.4, 0.85, 1.4]} />
                    <meshStandardMaterial map={textures.hazardStripe} roughness={0.45} />
                  </mesh>
                </group>
              </RigidBody>
            ))
          )}
          <ParkedCityCar position={[-8.5, 0.02, -96]} rotationY={-Math.PI / 2} color="#2563eb" />

          {[-12, -36, -60, -84].map((z) => (
            <RoadLaneArrow key={`ug-arr-${z}`} position={[0, 0.01, z]} type="straight" />
          ))}
          <GuardRail position={[-17.5, 1.6, -60]} length={144} height={3.4} color="#334155" />
          <GuardRail position={[17.5, 1.6, -60]} length={144} height={3.4} color="#334155" />
          <GuardRail
            position={[0, 1.6, -131.5]}
            length={36}
            rotationY={Math.PI / 2}
            height={3.4}
            color="#334155"
          />
        </group>
      )}

      {/* ==================== 第 5 关：1200m 超长城际高速公路 + 3 连隧道群 + 80×55m 大型综合服务区 ==================== */}
      {level.theme === 'highway' && (
        <group>
          {/* Full 1200m 4-Lane Highway Asphalt Deck (z = -600 .. +600, rests solidly on 4000m ground!) */}
          <mesh position={[0, 0.014, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
            <planeGeometry args={[17.5, 1200]} />
            <meshStandardMaterial
              map={textures.asphalt}
              bumpMap={textures.asphaltBump}
              bumpScale={0.03}
              roughness={roadRoughness}
              metalness={roadMetalness}
            />
          </mesh>
          {/* Service Area Deceleration Ramp & North Parking Lot Apron (Connects Highway to 80×55m ServiceAreaComplex!) */}
          <mesh position={[20, 0.016, -372]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
            <planeGeometry args={[28, 148]} />
            <meshStandardMaterial map={textures.asphalt} roughness={roadRoughness} metalness={roadMetalness} />
          </mesh>
          {/* Center Dashed Highway Markings Spanning 1200m */}
          {Array.from({ length: 145 }, (_, i) => -580 + i * 8).map((z) => (
            <mesh key={z} position={[0, 0.026, z]} rotation={[-Math.PI / 2, 0, 0]}>
              <planeGeometry args={[0.24, 3.6]} />
              <meshStandardMaterial color="#f8fafc" />
            </mesh>
          ))}
          <mesh position={[-8.2, 0.026, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[0.22, 1196]} />
            <meshStandardMaterial color="#eab308" />
          </mesh>
          {/* Highway Overhead Green Information Gantries */}
          {[500, 310, -85, -285].map((gz) => (
            <group key={gz} position={[0, 0, gz]}>
              <RigidBody type="fixed" colliders="cuboid">
                <mesh position={[-9.0, 3.4, 0]} castShadow>
                  <cylinderGeometry args={[0.26, 0.3, 6.8, 10]} />
                  <meshStandardMaterial color="#94a3b8" metalness={0.75} roughness={0.35} />
                </mesh>
              </RigidBody>
              <RigidBody type="fixed" colliders="cuboid">
                <mesh position={[9.0, 3.4, 0]} castShadow>
                  <cylinderGeometry args={[0.26, 0.3, 6.8, 10]} />
                  <meshStandardMaterial color="#94a3b8" metalness={0.75} roughness={0.35} />
                </mesh>
              </RigidBody>
              <mesh position={[0, 6.1, 0]}>
                <boxGeometry args={[18.6, 0.45, 0.45]} />
                <meshStandardMaterial color="#cbd5e1" metalness={0.75} roughness={0.3} />
              </mesh>
              <mesh position={[0, 5.7, 0.28]}>
                <boxGeometry args={[11.2, 1.85, 0.16]} />
                <meshStandardMaterial color="#15803d" roughness={0.4} />
              </mesh>
            </group>
          ))}
          {/* Continuous Synchronized Highway Guardrails (Leaving Wide Entry/Exit Opening z∈[-440,-300] to Service Area!) */}
          <GuardRail position={[-9.0, 0.55, 0]} length={1196} height={1.05} color="#9ca3af" />
          <GuardRail position={[9.0, 0.55, 150]} length={900} height={1.05} color="#9ca3af" />
          <GuardRail position={[9.0, 0.55, -520]} length={160} height={1.05} color="#9ca3af" />
          {/* Street Lamps & Palms Along Open Scenic Viaduct Segments (Strictly Clear of Tunnels!) */}
          {[-510, -320, -90, 290, 500, 560].map((z) => (
            <React.Fragment key={z}>
              <StreetLamp position={[-9.0, 0, z]} />
              <PalmTree position={[-15.5, 0, z + 8]} scale={1.2} />
            </React.Fragment>
          ))}
          {/* Highway Straight & Service Area Exit Lane Arrows */}
          {[520, 320, 250, -85, -280].map((az) => (
            <RoadLaneArrow key={`ha-${az}`} position={[3.2, 0, az]} type="straight" />
          ))}
          <RoadLaneArrow position={[3.2, 0, -315]} type="straight_right" />
          <RoadLaneArrow position={[14, 0, -352]} type="straight_right" />
          <RoadLaneArrow position={[18, 0, -395]} type="straight" />
          {/* Highway North/South End Caps & Service Area Outer Lawn Fence */}
          <InvisibleRoadBarrier position={[0, 1.5, 594]} size={[22, 3.0, 0.8]} />
          <InvisibleRoadBarrier position={[0, 1.5, -594]} size={[22, 3.0, 0.8]} />
          <InvisibleRoadBarrier position={[62, 1.5, -370]} size={[0.8, 3.0, 146]} />
          <InvisibleRoadBarrier position={[35.5, 1.5, -298]} size={[54, 3.0, 0.8]} />
          <InvisibleRoadBarrier position={[35.5, 1.5, -442]} size={[54, 3.0, 0.8]} />
          <DowntownSkylineRing />
        </group>
      )}

      {/* ==================== 第 6 关：700m 盘山双隧道群观景公路 ==================== */}
      {level.theme === 'mountain' && (
        <MountainRoad
          renderSchool={() => (
            <SchoolCampus
              position={[22, 0, 56]}
              schoolName="山谷希望小学"
              subtitle="VALLEY SCHOOL · 减速礼让"
            />
          )}
          renderTree={(pos, sc) => <UrbanBroadleafTree position={pos} scale={sc ?? 1.1} />}
          renderPalm={(pos, sc) => <PalmTree position={pos} scale={sc ?? 1.0} />}
          renderLamp={(pos) => <StreetLamp position={pos} />}
        />
      )}

      {/* ==================== 第 7 关：460m 加长城市引道 + 短隧道 + 立体停车大楼 ==================== */}
      {level.theme === 'multistory' && (
        <group>
          {/* Wide Connected 400m Approach Avenue (z = 30 to 430) with Sidewalks & Markings */}
          <mesh position={[0, 0.014, 230]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
            <planeGeometry args={[18, 400]} />
            <meshStandardMaterial
              map={textures.asphalt}
              roughnessMap={textures.asphaltRoughness}
              bumpMap={textures.asphaltBump}
              bumpScale={0.036}
              roughness={roadRoughness}
              metalness={roadMetalness}
            />
          </mesh>
          {/* Sidewalks Flanking Approach Avenue */}
          <mesh position={[-11.5, 0.08, 230]} receiveShadow>
            <boxGeometry args={[5, 0.16, 398]} />
            <meshStandardMaterial map={textures.sidewalk} bumpMap={textures.sidewalkBump} bumpScale={0.03} roughness={0.86} />
          </mesh>
          <mesh position={[11.5, 0.08, 230]} receiveShadow>
            <boxGeometry args={[5, 0.16, 398]} />
            <meshStandardMaterial map={textures.sidewalk} bumpMap={textures.sidewalkBump} bumpScale={0.03} roughness={0.86} />
          </mesh>
          {/* Double-Yellow Centerline & Lane Edges on Approach Avenue */}
          {[-0.22, 0.22].map((ox) => (
            <mesh key={`l7-cl-${ox}`} position={[ox, 0.024, 230]} rotation={[-Math.PI / 2, 0, 0]}>
              <planeGeometry args={[0.14, 392]} />
              <meshStandardMaterial color="#eab308" roughness={0.75} />
            </mesh>
          ))}
          <RoadDrainageDetails zPositions={[54, 130, 320, 385]} />

          {/* Approach School Campus & Clear Straight Guidance Arrows Leading into Garage Plaza */}
          <SchoolCampus position={[24, 0, 92]} schoolName="实验中学附属校" subtitle="SCHOOL ZONE · 注意慢行" />
          {[370, 310, 165, 105, 52].map((az) => (
            <RoadLaneArrow key={`ms-a-${az}`} position={[3.2, 0, az]} type="straight" />
          ))}

          {/* Urban Buildings, Palms & Streetlamps Framing the Avenue (Clear of Tunnel z∈[200,285]!) */}
          <RealisticCityBuilding position={[-22, 0, 360]} size={[12, 22, 14]} style="commercial" accentSignColor="#0ea5e9" />
          <RealisticCityBuilding position={[-22, 0, 140]} size={[12, 26, 14]} style="glass" />
          <RealisticCityBuilding position={[26, 0, 350]} size={[12, 18, 14]} style="apartment" />
          {[54, 140, 330, 390].map((lz) => (
            <React.Fragment key={`ms-l-${lz}`}>
              <StreetLamp position={[-9.2, 0.16, lz]} />
              <StreetLamp position={[9.2, 0.16, lz]} rotationY={Math.PI} />
              <PalmTree position={[-11.5, 0.16, lz + 14]} />
            </React.Fragment>
          ))}

          {/* Invisible Approach Avenue Barriers Leading Into Multistory Garage */}
          <InvisibleRoadBarrier position={[-9.8, 1.5, 230]} size={[0.8, 3.0, 398]} />
          <InvisibleRoadBarrier position={[9.8, 1.5, 230]} size={[0.8, 3.0, 398]} />
          <InvisibleRoadBarrier position={[0, 1.5, 426]} size={[22, 3.0, 0.8]} />

          {/* Dedicated Multistory Parking Garage Component */}
          <ParkingGarage
            renderParkedCar={(pos, rotY, color) => (
              <ParkedCityCar position={pos} rotationY={rotY} color={color} />
            )}
            renderStreetLamp={(pos, rotY) => <StreetLamp position={pos} rotationY={rotY} />}
          />

          <DowntownSkylineRing />
        </group>
      )}

      {/* ==================== 第 8 关：超长 700m 摩天空中大桥 + 云巅长隧道 + 顶层停机坪 ==================== */}
      {level.theme === 'skyscraper' && (
        <group>
          {/* Extended 648m High-Altitude Sky-Bridge (z = 12 to 660) with Solid Synchronized Physics Deck! */}
          <RigidBody type="fixed" colliders="cuboid">
            <mesh position={[0, 11.5, 336]} receiveShadow>
              <boxGeometry args={[16.2, 1, 648]} />
              <meshStandardMaterial map={textures.asphalt} roughness={roadRoughness} metalness={roadMetalness} />
            </mesh>
          </RigidBody>
          <RigidBody type="fixed" colliders="cuboid">
            <mesh position={[0, 11.5, -14]} receiveShadow>
              <boxGeometry args={[38.5, 1, 52]} />
              <meshStandardMaterial map={textures.concreteDeck} roughness={0.78} />
            </mesh>
          </RigidBody>
          {/* Grounded Main Helipad Skyscraper Tower Resting Squarely at y = 0 */}
          <mesh position={[0, 5.5, -14]} castShadow receiveShadow>
            <boxGeometry args={[37, 11, 51]} />
            <meshPhysicalMaterial
              map={textures.darkTowerFacade}
              metalness={0.65}
              roughness={0.18}
              clearcoat={0.9}
            />
          </mesh>
          {/* Massive Grounded Sky-Bridge Architectural Support Piers Reaching Down to y = 0 Every 60m */}
          {[610, 530, 450, 370, 290, 210, 130, 50].map((pz) => (
            <group key={`sky-pier-${pz}`} position={[0, 0, pz]}>
              <mesh position={[-6.2, 5.5, 0]} castShadow receiveShadow>
                <boxGeometry args={[2.2, 11.0, 2.8]} />
                <meshStandardMaterial color="#475569" roughness={0.78} metalness={0.2} />
              </mesh>
              <mesh position={[6.2, 5.5, 0]} castShadow receiveShadow>
                <boxGeometry args={[2.2, 11.0, 2.8]} />
                <meshStandardMaterial color="#475569" roughness={0.78} metalness={0.2} />
              </mesh>
              <mesh position={[0, 10.4, 0]} castShadow receiveShadow>
                <boxGeometry args={[16.0, 1.2, 2.4]} />
                <meshStandardMaterial color="#64748b" roughness={0.75} metalness={0.25} />
              </mesh>
            </group>
          ))}
          <GuardRail position={[-8.2, 12.75, 336]} length={648} height={1.45} glass />
          <GuardRail position={[8.2, 12.75, 336]} length={648} height={1.45} glass />
          <GuardRail
            position={[0, 12.75, 659.8]}
            length={16.4}
            rotationY={Math.PI / 2}
            height={1.45}
            glass
          />
          <GuardRail
            position={[-13.6, 12.75, 11.8]}
            length={11.2}
            rotationY={Math.PI / 2}
            height={1.45}
            glass
          />
          <GuardRail
            position={[13.6, 12.75, 11.8]}
            length={11.2}
            rotationY={Math.PI / 2}
            height={1.45}
            glass
          />
          <GuardRail position={[-19.0, 12.75, -14]} length={52} height={1.45} glass />
          <GuardRail position={[19.0, 12.75, -14]} length={52} height={1.45} glass />
          <GuardRail
            position={[0, 12.75, -39.8]}
            length={38}
            rotationY={Math.PI / 2}
            height={1.45}
            glass
          />
          <group position={[-9.5, 12.03, -30]}>
            <mesh rotation={[-Math.PI / 2, 0, 0]}>
              <ringGeometry args={[4.0, 4.7, 40]} />
              <meshStandardMaterial color="#facc15" emissive="#eab308" emissiveIntensity={0.6} />
            </mesh>
            <mesh position={[-1.2, 0.01, 0]} rotation={[-Math.PI / 2, 0, 0]}>
              <planeGeometry args={[0.7, 4.2]} />
              <meshStandardMaterial color="#facc15" />
            </mesh>
            <mesh position={[1.2, 0.01, 0]} rotation={[-Math.PI / 2, 0, 0]}>
              <planeGeometry args={[0.7, 4.2]} />
              <meshStandardMaterial color="#facc15" />
            </mesh>
            <mesh position={[0, 0.01, 0]} rotation={[-Math.PI / 2, 0, 0]}>
              <planeGeometry args={[2.4, 0.7]} />
              <meshStandardMaterial color="#facc15" />
            </mesh>
          </group>
          {[580, 500, 200, 110, 48, 6].map((az) => (
            <RoadLaneArrow key={`skya-${az}`} position={[0, 12, az]} type="straight" />
          ))}
          <RoadLaneArrow position={[0, 12, -22]} type="right" />
          {[560, 500, 190, 110, 50].map((lz) => (
            <React.Fragment key={lz}>
              <StreetLamp position={[-7.5, 12, lz]} />
              <StreetLamp position={[7.5, 12, lz]} rotationY={Math.PI} />
            </React.Fragment>
          ))}
          <DowntownSkylineRing baseY={0} />
        </group>
      )}

      {/* ==================== 多层智能汽车垂直电梯停车塔（3~10 层全新高空玩法） ==================== */}
      {level.theme === 'elevator_tower' && level.elevatorTower && (
        <group>
          {/* Outer Cross-Boulevard Road Surface (z = 80..96) for Passing City Traffic Viewed from Above! */}
          <mesh position={[0, 0.012, 88]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
            <planeGeometry args={[240, 18]} />
            <meshStandardMaterial
              map={textures.asphalt}
              roughnessMap={textures.asphaltRoughness}
              roughness={0.86}
            />
          </mesh>
          {/* Flanking Side Boulevards (x = ±30) for Lively City Panorama from High Floors */}
          {[-30, 30].map((bx) => (
            <mesh key={`et-srd-${bx}`} position={[bx, 0.012, 16]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
              <planeGeometry args={[12, 140]} />
              <meshStandardMaterial
                map={textures.asphalt}
                roughnessMap={textures.asphaltRoughness}
                roughness={0.86}
              />
            </mesh>
          ))}
          {/* Surrounding Modern Glass Skyscrapers & Palms Framing the Panoramic City View */}
          <RealisticCityBuilding position={[-48, 0, 48]} size={[16, 36, 16]} style="glass" accentSignColor="#0ea5e9" />
          <RealisticCityBuilding position={[48, 0, 48]} size={[16, 42, 16]} style="commercial" accentSignColor="#f59e0b" />
          <RealisticCityBuilding position={[-48, 0, 8]} size={[18, 48, 18]} style="glass" />
          <RealisticCityBuilding position={[48, 0, 8]} size={[18, 38, 18]} style="apartment" />
          <RealisticCityBuilding position={[-48, 0, -34]} size={[16, 52, 16]} style="glass" />
          <RealisticCityBuilding position={[48, 0, -34]} size={[16, 46, 16]} style="commercial" accentSignColor="#10b981" />
          <RealisticCityBuilding position={[0, 0, -56]} size={[28, 56, 16]} style="glass" />
          {[28, 44, 60].map((lz) => (
            <React.Fragment key={`et-prp-${lz}`}>
              <StreetLamp position={[-11.8, 0.16, lz]} />
              <StreetLamp position={[11.8, 0.16, lz]} rotationY={Math.PI} />
              <PalmTree position={[-14.8, 0.16, lz + 5]} />
              <UrbanBroadleafTree position={[14.8, 0.16, lz + 5]} />
            </React.Fragment>
          ))}

          {/* Invisible Approach Avenue Barriers Leading Into Elevator Tower */}
          <InvisibleRoadBarrier position={[-11.2, 1.5, 205]} size={[0.8, 3.0, 362]} />
          <InvisibleRoadBarrier position={[11.2, 1.5, 205]} size={[0.8, 3.0, 362]} />
          <InvisibleRoadBarrier position={[0, 1.5, 384]} size={[24, 3.0, 0.8]} />

          {/* Dedicated 3~10 Floor Smart Car Vertical Elevator Parking Tower */}
          <CarElevatorTower config={level.elevatorTower} parkingSlot={level.parkingSlot} />

          <DowntownSkylineRing baseY={0} />
        </group>
      )}

      {/* ==================== 通用设施 ==================== */}
      {level.speedBumps.map((bump) => (
        <SpeedBumpMesh key={bump.id} bump={bump} />
      ))}
      {level.trafficLights.map((tl) => (
        <TrafficLight key={tl.id} light={tl} />
      ))}
      {level.charityBalloons.map((b) => (
        <CharityCoinBalloon key={b.id} id={b.id} position={b.position} />
      ))}
    </group>
  );
}
