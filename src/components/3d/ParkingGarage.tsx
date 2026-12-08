import React, { useMemo } from 'react';
import { RigidBody } from '@react-three/rapier';
import { getCityTextures, getRoadArrowTexture, type RoadArrowType } from '../../utils/proceduralTextures';
import { WedgeRamp } from './WedgeRamp';

/**
 * 写实连续实体混凝土防撞护栏（高度 1.1m，带完整 Rapier 物理碰撞体，防坠落）
 */
function ConcreteBarrier({
  position,
  length,
  rotationY = 0,
  rotationX = 0,
  height = 1.15
}: {
  position: [number, number, number];
  length: number;
  rotationY?: number;
  rotationX?: number;
  height?: number;
}) {
  return (
    <RigidBody type="fixed" colliders="cuboid">
      <group position={position} rotation={[rotationX, rotationY, 0]}>
        <mesh castShadow receiveShadow>
          <boxGeometry args={[0.45, height, length]} />
          <meshStandardMaterial color="#64748b" roughness={0.78} metalness={0.12} />
        </mesh>
        {/* Top Safety Yellow/Reflective Coping Strip */}
        <mesh position={[0, height * 0.5 + 0.04, 0]}>
          <boxGeometry args={[0.48, 0.08, length]} />
          <meshStandardMaterial color="#eab308" roughness={0.5} />
        </mesh>
      </group>
    </RigidBody>
  );
}

/**
 * 贴地白色导向箭头
 */
function GarageArrow({
  position,
  type = 'straight',
  rotationY = 0,
  tiltX = 0,
  scale = 1
}: {
  position: [number, number, number];
  type?: RoadArrowType;
  rotationY?: number;
  tiltX?: number;
  scale?: number;
}) {
  const tex = useMemo(() => getRoadArrowTexture(type), [type]);
  return (
    <mesh
      position={[position[0], position[1] + 0.032, position[2]]}
      rotation={[-Math.PI / 2 + tiltX, 0, rotationY]}
      scale={scale}
    >
      <planeGeometry args={[2.1, 4.2]} />
      <meshStandardMaterial map={tex} transparent roughness={0.78} depthWrite={false} />
    </mesh>
  );
}

/**
 * 第 7 关写实立体停车大楼（ParkingGarage）：
 * - 一层净空高度 5.2m（> 4.2m 标准净高，视野宽敞绝不碰顶），二层平台顶面精确位于 y = 6.0m
 * - 右侧 10 米超宽缓坡（水平长度 27m，坡度仅 12.53°），两端精确齐平嵌入式插入一层与二层楼板内部，零台阶卡死
 * - 一层四周、斜坡双侧与二层平台全封闭 1.15m 实体混凝土防撞护栏，绝不坠落
 * - 修正地面导航箭头：彻底清除二层正下方死胡同误导箭头，全程从引道右转直指右侧上坡口并延伸至二层倒车入库位
 */
export function ParkingGarage({
  renderParkedCar,
  renderStreetLamp
}: {
  renderParkedCar: (pos: [number, number, number], rotY: number, color: string) => React.ReactNode;
  renderStreetLamp: (pos: [number, number, number], rotY?: number) => React.ReactNode;
}) {
  const textures = useMemo(() => getCityTextures(), []);

  // Exact knife-edge WedgeRamp geometry: Floor 1 (z = +20, y = 0.0) -> Floor 2 (z = -7, y = 6.0)
  const floorHeight = 6.0;
  const zBot = 20.0;
  const zTop = -7.0;
  const run = zBot - zTop; // 27.0 m
  const theta = Math.atan2(floorHeight, run); // 12.53°
  const rampX = 15.0; // Wide 10m ramp spanning x = [10, 20]
  const rampWidth = 10.0;

  // Helper to get exact ramp top surface Y at any Z in [zTop, zBot]
  const rampSurfaceY = (z: number) => ((zBot - z) / run) * floorHeight;

  return (
    <group>
      {/* ==================== 1. Ground-Floor Concrete Plaza (z = -30 .. +32, x = -20 .. +22) ==================== */}
      <mesh position={[1, 0.018, 1]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[42, 62]} />
        <meshStandardMaterial map={textures.concreteDeck} roughness={0.82} />
      </mesh>

      {/* Floor 1 Closed 1.15m Perimeter Concrete Guardrails (Leaving 18m Wide Entrance Open at x = [-9, +9], z = +32) */}
      <ConcreteBarrier position={[-20.0, 0.58, 1]} length={62} />
      <ConcreteBarrier position={[22.0, 0.58, 1]} length={62} />
      <ConcreteBarrier position={[1, 0.58, -30.0]} length={42.5} rotationY={Math.PI / 2} />
      <ConcreteBarrier position={[-14.5, 0.58, 32.0]} length={11.5} rotationY={Math.PI / 2} />
      <ConcreteBarrier position={[15.5, 0.58, 32.0]} length={13.5} rotationY={Math.PI / 2} />

      {/* Ground-Floor Guidance Arrows: Turn RIGHT toward the Wide Ramp Entrance (ZERO Dead-End Arrows Under Floor 2!) */}
      <GarageArrow position={[0, 0.02, 26]} type="right" />
      <GarageArrow position={[7.5, 0.02, 25]} type="straight" rotationY={-Math.PI / 2} />
      <GarageArrow position={[15, 0.02, 23]} type="straight" />

      {/* ==================== 2. Seamless 10m-Wide Knife-Edge WedgeRamp (x = 15, z = +20 y=0 -> z = -7 y=6) ==================== */}
      <WedgeRamp
        centerX={rampX}
        zBottom={zBot}
        yBottom={0}
        zTop={zTop}
        yTop={floorHeight}
        width={rampWidth}
        surface="concrete"
        withGuardRails
        railHeight={1.15}
        groundFoundation={false}
      />

      {/* Flush Painted Ascending Arrows on the 12.5° Ramp Surface */}
      {[15, 7, -1].map((rz) => (
        <GarageArrow
          key={`ramp-arr-${rz}`}
          position={[rampX, rampSurfaceY(rz) + 0.02, rz]}
          type="straight"
          tiltX={theta}
          scale={0.95}
        />
      ))}

      {/* ==================== 3. Second-Floor Elevated Deck (Top = y 6.0m, Clear Headroom = 5.2m!) ==================== */}
      {/* Spans z = [-30, -7] cleanly meeting the ramp top at z = -7 with ZERO overhang collision! */}
      <RigidBody type="fixed" colliders="cuboid">
        <mesh position={[1, floorHeight - 0.4, -18.5]} castShadow receiveShadow>
          <boxGeometry args={[42, 0.8, 23]} />
          <meshStandardMaterial map={textures.concreteDeck} roughness={0.78} />
        </mesh>
      </RigidBody>

      {/* Structural Reinforced Concrete Columns Supporting Floor 2 (Clear of Driving & Ramp Paths) */}
      {[-18, -4, 8.5].map((cx) =>
        [-28, -9].map((cz) => (
          <RigidBody key={`col-${cx}-${cz}`} type="fixed" colliders="cuboid">
            <group position={[cx, 0, cz]}>
              <mesh position={[0, 2.6, 0]} castShadow receiveShadow>
                <boxGeometry args={[1.2, 5.2, 1.2]} />
                <meshStandardMaterial color="#94a3b8" roughness={0.8} />
              </mesh>
              <mesh position={[0, 1.0, 0]}>
                <boxGeometry args={[1.25, 0.75, 1.25]} />
                <meshStandardMaterial map={textures.hazardStripe} roughness={0.45} />
              </mesh>
            </group>
          </RigidBody>
        ))
      )}

      {/* Closed 1.15m Perimeter Concrete Guardrails Around ALL Edges of Floor 2 (Only 10m Ramp Mouth Open at x = [10, 20]) */}
      <ConcreteBarrier position={[1, floorHeight + 0.58, -29.8]} length={42.4} rotationY={Math.PI / 2} />
      <ConcreteBarrier position={[-19.8, floorHeight + 0.58, -18.5]} length={23.2} />
      <ConcreteBarrier position={[21.8, floorHeight + 0.58, -18.5]} length={23.2} />
      {/* Front Guardrail on Floor 2 from x = -20 to x = +9.8 (protects entire open drop-off!) */}
      <ConcreteBarrier position={[-5.1, floorHeight + 0.58, -7.2]} length={29.8} rotationY={Math.PI / 2} />

      {/* Floor 2 Guidance Arrows: Turn LEFT off Ramp -> Straight Across Deck to Reverse Parking Bay at [-10, 6.05, -16] */}
      <GarageArrow position={[15, floorHeight + 0.01, -14]} type="left" />
      <GarageArrow position={[6.5, floorHeight + 0.01, -16]} type="straight" rotationY={Math.PI / 2} />
      <GarageArrow position={[-1.5, floorHeight + 0.01, -16]} type="straight" rotationY={Math.PI / 2} />

      {/* Floor 2 Neighboring Parked Cars & Modern LED Deck Streetlamps */}
      {renderParkedCar([-10, floorHeight + 0.02, -22.2], -Math.PI / 2, '#1e293b')}
      {renderParkedCar([-10, floorHeight + 0.02, -9.8], -Math.PI / 2, '#94a3b8')}
      {renderStreetLamp([-18, floorHeight, -14], 0)}
      {renderStreetLamp([19.5, floorHeight, -25], Math.PI)}
    </group>
  );
}
