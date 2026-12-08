import React, { useMemo } from 'react';
import { RigidBody } from '@react-three/rapier';
import { getCityTextures, getRoadArrowTexture, type RoadArrowType } from '../../utils/proceduralTextures';
import { WedgeRamp } from './WedgeRamp';

function MountainArrow({
  position,
  type = 'straight',
  rotationY = 0
}: {
  position: [number, number, number];
  type?: RoadArrowType;
  rotationY?: number;
}) {
  const tex = useMemo(() => getRoadArrowTexture(type), [type]);
  return (
    <mesh position={[position[0], position[1] + 0.03, position[2]]} rotation={[-Math.PI / 2, 0, rotationY]}>
      <planeGeometry args={[2.1, 4.2]} />
      <meshStandardMaterial map={tex} transparent roughness={0.8} depthWrite={false} />
    </mesh>
  );
}

function SolidGuardWall({
  position,
  length,
  rotationY = 0,
  height = 1.15
}: {
  position: [number, number, number];
  length: number;
  rotationY?: number;
  height?: number;
}) {
  return (
    <RigidBody type="fixed" colliders="cuboid">
      <group position={position} rotation={[0, rotationY, 0]}>
        <mesh castShadow receiveShadow>
          <boxGeometry args={[0.46, height, length]} />
          <meshStandardMaterial color="#94a3b8" roughness={0.82} metalness={0.12} />
        </mesh>
        {/* High-visibility yellow safety top coping */}
        <mesh position={[0, height * 0.5 + 0.05, 0]}>
          <boxGeometry args={[0.48, 0.1, length]} />
          <meshStandardMaterial color="#facc15" roughness={0.65} />
        </mesh>
      </group>
    </RigidBody>
  );
}

/**
 * 100% 刀锋边缘无缝盘山楔形斜坡（采用 WedgeRamp 直角三角形楔形体，坡底厚度为 0，绝无凸起台阶或蓝灰方块！）
 */
function SeamlessStraightMountainRamp({
  centerX,
  zBottom,
  yBottom,
  zTop,
  yTop,
  width = 14
}: {
  centerX: number;
  zBottom: number;
  yBottom: number;
  zTop: number;
  yTop: number;
  width?: number;
}) {
  return (
    <WedgeRamp
      centerX={centerX}
      zBottom={zBottom}
      yBottom={yBottom}
      zTop={zTop}
      yTop={yTop}
      width={width}
      surface="asphalt"
      withGuardRails
      railHeight={1.15}
      groundFoundation
    />
  );
}

/**
 * 连续无缝盘山观景公路（全 100 关山路关卡统一组件）：
 * - 第一段直坡（y=0 -> y=2, 9.5°）-> 宽阔水平转弯观景与加油平台（41m × 18m）
 * -> 第二段折返直坡（y=2 -> y=4, 9.5°）-> 宽阔中层水平转弯平台（30m × 14m）
 * -> 第三段直坡（y=4 -> y=6, 9.5°）-> 山顶宽阔观景停车场（32m × 26m）
 * 全程零台阶、零斜墙阻挡、全线闭合外侧混凝土护栏，重型皮卡也能丝滑一口气开上山顶！
 */
export function MountainRoad({
  renderSchool,
  renderTree,
  renderPalm,
  renderLamp
}: {
  renderSchool: () => React.ReactNode;
  renderTree: (pos: [number, number, number], scale?: number) => React.ReactNode;
  renderPalm: (pos: [number, number, number], scale?: number) => React.ReactNode;
  renderLamp: (pos: [number, number, number]) => React.ReactNode;
}) {
  const textures = useMemo(() => getCityTextures(), []);

  return (
    <group>
      {/* ==================== Stage 0: Extended 526m Foothill Valley Avenue + Tunnel Cluster (y = 0.0, z = 34..560) ==================== */}
      <mesh position={[0, 0.015, 297]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[22, 526]} />
        <meshStandardMaterial
          map={textures.asphalt}
          bumpMap={textures.asphaltBump}
          bumpScale={0.03}
          roughness={0.86}
        />
      </mesh>
      {/* Extended Valley Double-Yellow Centerline & Lane Arrows */}
      {[-0.22, 0.22].map((ox) => (
        <mesh key={`mt-cl-${ox}`} position={[ox, 0.024, 297]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[0.14, 520]} />
          <meshStandardMaterial color="#eab308" roughness={0.75} />
        </mesh>
      ))}
      <SolidGuardWall position={[-11.2, 0.58, 297]} length={524} />
      <SolidGuardWall position={[11.2, 0.58, 315]} length={486} />
      {renderSchool()}
      {[490, 345, 240, 140, 62, 37].map((az) => (
        <MountainArrow key={`mt-arr-${az}`} position={[2.8, 0.02, az]} type="straight" />
      ))}
      {[500, 340, 68, 48].map((tz) => (
        <React.Fragment key={`mt-tr-${tz}`}>
          {renderTree([-15, 0, tz], 1.25)}
          {renderLamp([-10.5, 0, tz - 12])}
        </React.Fragment>
      ))}

      {/* ==================== Ramp 1: Straight North Climb (x = 0, z = 34 -> 22, y = 0 -> 2) ==================== */}
      <SeamlessStraightMountainRamp
        centerX={0}
        zBottom={34}
        yBottom={0}
        zTop={22}
        yTop={2}
        width={14}
      />

      {/* ==================== Terrace 1: Wide Mid-Mountain Gas & Turn Platform (y = 2.0, x∈[-17, 24], z∈[4, 22]) ==================== */}
      <RigidBody type="fixed" colliders="cuboid" friction={0.7} restitution={0}>
        <mesh position={[3.5, 1.5, 13]} receiveShadow>
          <boxGeometry args={[41, 1, 18]} />
          <meshStandardMaterial map={textures.asphalt} roughness={0.86} />
        </mesh>
      </RigidBody>
      <mesh position={[3.5, 0.5, 13]} receiveShadow castShadow>
        <boxGeometry args={[41.6, 1.1, 18.6]} />
        <meshStandardMaterial color="#64748b" roughness={0.94} />
      </mesh>
      {/* Terrace 1 Closed Outer Guardrails (Leaving Ramp 1 entry x∈[-7,7]@z=22 & Ramp 2 exit x∈[-17,-3]@z=4 WIDE OPEN!) */}
      <SolidGuardWall position={[23.8, 2.58, 13]} length={18} />
      <SolidGuardWall position={[-16.8, 2.58, 13]} length={18} />
      <SolidGuardWall position={[15.5, 2.58, 21.8]} length={17} rotationY={Math.PI / 2} />
      <SolidGuardWall position={[-12.0, 2.58, 21.8]} length={10} rotationY={Math.PI / 2} />
      <SolidGuardWall position={[10.5, 2.58, 4.2]} length={27} rotationY={Math.PI / 2} />
      {/* Clear Painted Guidance Arrows Across Terrace 1 */}
      <MountainArrow position={[0, 2.02, 16]} type="left" />
      <MountainArrow position={[-10, 2.02, 10]} type="straight" />

      {/* ==================== Ramp 2: Straight North Climb (x = -10, z = 4 -> -8, y = 2 -> 4) ==================== */}
      <SeamlessStraightMountainRamp
        centerX={-10}
        zBottom={4}
        yBottom={2}
        zTop={-8}
        yTop={4}
        width={14}
      />

      {/* ==================== Terrace 2: Wide Upper Overlook Turn Platform (y = 4.0, x∈[-18, 12], z∈[-22, -8]) ==================== */}
      <RigidBody type="fixed" colliders="cuboid" friction={0.7} restitution={0}>
        <mesh position={[-3, 3.5, -15]} receiveShadow>
          <boxGeometry args={[30, 1, 14]} />
          <meshStandardMaterial map={textures.asphalt} roughness={0.86} />
        </mesh>
      </RigidBody>
      <mesh position={[-3, 1.5, -15]} receiveShadow castShadow>
        <boxGeometry args={[30.6, 3.1, 14.6]} />
        <meshStandardMaterial color="#64748b" roughness={0.94} />
      </mesh>
      {/* Terrace 2 Closed Outer Guardrails (Leaving Ramp 2 entry x∈[-17,-3]@z=-8 & Ramp 3 exit x∈[-5,9]@z=-22 WIDE OPEN!) */}
      <SolidGuardWall position={[-17.8, 4.58, -15]} length={14} />
      <SolidGuardWall position={[11.8, 4.58, -15]} length={14} />
      <SolidGuardWall position={[4.5, 4.58, -8.2]} length={15} rotationY={Math.PI / 2} />
      <SolidGuardWall position={[-11.5, 4.58, -21.8]} length={13} rotationY={Math.PI / 2} />
      <SolidGuardWall position={[10.5, 4.58, -21.8]} length={3} rotationY={Math.PI / 2} />
      {/* Clear Painted Guidance Arrows Across Terrace 2 */}
      <MountainArrow position={[-10, 4.02, -14]} type="right" />
      <MountainArrow position={[2, 4.02, -18]} type="straight" />

      {/* ==================== Ramp 3: Straight North Climb to Summit (x = +2, z = -22 -> -34, y = 4 -> 6) ==================== */}
      <SeamlessStraightMountainRamp
        centerX={2}
        zBottom={-22}
        yBottom={4}
        zTop={-34}
        yTop={6}
        width={14}
      />

      {/* ==================== Summit Scenic Parking Terrace (y = 6.0, x∈[-14, 18], z∈[-60, -34]) ==================== */}
      <RigidBody type="fixed" colliders="cuboid" friction={0.7} restitution={0}>
        <mesh position={[2, 5.5, -47]} receiveShadow>
          <boxGeometry args={[32, 1, 26]} />
          <meshStandardMaterial map={textures.asphalt} roughness={0.84} />
        </mesh>
      </RigidBody>
      <mesh position={[2, 2.5, -47]} receiveShadow castShadow>
        <boxGeometry args={[32.8, 5.1, 26.8]} />
        <meshStandardMaterial color="#64748b" roughness={0.94} />
      </mesh>
      {/* Summit Closed Perimeter Guardrails (Leaving Ramp 3 entry x∈[-5,9]@z=-34 WIDE OPEN!) */}
      <SolidGuardWall position={[2, 6.58, -59.8]} length={32} rotationY={Math.PI / 2} />
      <SolidGuardWall position={[17.8, 6.58, -47]} length={26} />
      <SolidGuardWall position={[-13.8, 6.58, -47]} length={26} />
      <SolidGuardWall position={[-9.5, 6.58, -34.2]} length={9} rotationY={Math.PI / 2} />
      <SolidGuardWall position={[13.5, 6.58, -34.2]} length={9} rotationY={Math.PI / 2} />
      <MountainArrow position={[2, 6.02, -38]} type="straight_right" />

      {/* Surrounding Lush Grounded Mountain Peaks & Summit Foliage */}
      {[
        [-40, 0, 22, 22, 26],
        [44, 0, -10, 25, 32],
        [-38, 0, -44, 24, 30],
        [32, 0, -76, 28, 36]
      ].map(([x, y, z, r, h], i) => (
        <mesh key={i} position={[x, y + h * 0.36, z]} receiveShadow>
          <dodecahedronGeometry args={[r, 1]} />
          <meshStandardMaterial color={i % 2 === 0 ? '#4d6b3b' : '#576448'} roughness={0.95} />
        </mesh>
      ))}
      {renderTree([-10, 6, -54], 1.15)}
      {renderPalm([15, 6, -37], 1.0)}
      {renderTree([21, 2, 18], 1.25)}
      {renderLamp([-12, 6, -40])}
    </group>
  );
}
