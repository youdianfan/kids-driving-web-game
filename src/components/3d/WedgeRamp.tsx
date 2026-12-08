import React, { useMemo } from 'react';
import { RigidBody } from '@react-three/rapier';
import * as THREE from 'three';
import { getCityTextures } from '../../utils/proceduralTextures';

/**
 * 零台阶刀锋边缘直角三角形楔形斜坡（WedgeRamp）：
 * - 使用 THREE.Shape + ExtrudeGeometry 构建严格直角三角形楔形体：
 *   底端 (zBottom, yBottom) 厚度精确为 0.000m（物理上 100% 不可能凸起台阶或挡住车头！），
 *   顶端 (zTop, yTop) 与上层平台顶面精确齐平。
 * - Rapier colliders="hull" 在 6 顶点严格凸楔形体上生成毫秒级精确斜面碰撞体；
 * - 斜面表层贴合与主干道一致的写实沥青/混凝土纹理，绝无纯蓝/灰凸起方块；
 * - 当 yBottom > 0 时，下方实体底座严格封顶于 yBottom（绝不向上穿出斜面）。
 */
export function WedgeRamp({
  centerX,
  zBottom,
  yBottom,
  zTop,
  yTop,
  width,
  surface = 'asphalt',
  withGuardRails = true,
  railHeight = 1.15,
  groundFoundation = true
}: {
  centerX: number;
  zBottom: number;
  yBottom: number;
  zTop: number;
  yTop: number;
  width: number;
  surface?: 'asphalt' | 'concrete';
  withGuardRails?: boolean;
  railHeight?: number;
  groundFoundation?: boolean;
}) {
  const textures = useMemo(() => getCityTextures(), []);
  const run = Math.abs(zBottom - zTop);
  const rise = Math.max(0.05, yTop - yBottom);
  // dirZ = -1 means climbing north (-Z); dirZ = +1 means climbing south (+Z)
  const dirZ = zTop < zBottom ? -1 : 1;
  const slopeLen = Math.hypot(run, rise);
  const theta = Math.atan2(rise, run);

  const wedgeGeo = useMemo(() => {
    // 2D right triangle in XY: (0, 0) knife-edge tip -> (run, 0) -> (run, rise)
    const shape = new THREE.Shape();
    shape.moveTo(0, 0);
    shape.lineTo(run, 0);
    shape.lineTo(run, rise);
    shape.closePath();

    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: width,
      bevelEnabled: false,
      steps: 1
    });
    // Center extrusion along local Z -> [-width/2, +width/2], then rotate around Y so:
    // - If dirZ === -1 (climbing toward -Z): local +X maps to -Z, local +Z maps to +X -> rotateY(+PI/2)
    // - If dirZ === +1 (climbing toward +Z): local +X maps to +Z, local +Z maps to -X -> rotateY(-PI/2)
    geo.translate(0, 0, -width * 0.5);
    geo.rotateY(dirZ < 0 ? Math.PI * 0.5 : -Math.PI * 0.5);
    geo.computeVertexNormals();
    return geo;
  }, [run, rise, width, dirZ]);

  const midZ = (zBottom + zTop) * 0.5;
  const midY = (yBottom + yTop) * 0.5;
  // Pitch around X for top surface road plane:
  // A planeGeometry rotated [-PI/2, 0, 0] lies flat facing +Y.
  // Adding +theta tilts -Z UP (dirZ = -1); adding -theta tilts +Z UP (dirZ = +1).
  const surfaceTiltX = dirZ < 0 ? theta : -theta;
  const normalOffsetY = 0.016 * Math.cos(theta);
  const normalOffsetZ = -dirZ * 0.016 * Math.sin(theta);

  const railOffset = width * 0.5 + 0.24;

  return (
    <group>
      {/* 1. Exact Knife-Edge Convex Triangular Wedge RigidBody (Smooth Tire Grip friction=0.7, restitution=0!) */}
      <RigidBody type="fixed" colliders="hull" friction={0.7} restitution={0}>
        <mesh
          geometry={wedgeGeo}
          position={[centerX, yBottom, zBottom]}
          castShadow
          receiveShadow
        >
          <meshStandardMaterial color="#64748b" roughness={0.9} metalness={0.08} />
        </mesh>
      </RigidBody>

      {/* 2. Seamless Photorealistic PBR Asphalt / Concrete Driving Surface Clamped onto Exact Hypotenuse */}
      <mesh
        position={[centerX, midY + normalOffsetY, midZ + normalOffsetZ]}
        rotation={[-Math.PI / 2 + surfaceTiltX, 0, 0]}
        receiveShadow
      >
        <planeGeometry args={[width, slopeLen + 0.08]} />
        {surface === 'asphalt' ? (
          <meshStandardMaterial
            map={textures.asphalt}
            roughnessMap={textures.asphaltRoughness}
            bumpMap={textures.asphaltBump}
            bumpScale={0.032}
            roughness={0.86}
          />
        ) : (
          <meshStandardMaterial map={textures.concreteDeck} roughness={0.8} />
        )}
      </mesh>

      {/* 3. Grounded Rock/Concrete Sub-Foundation Strictly BELOW yBottom (y = 0 .. yBottom, NEVER Pokes Through Slope!) */}
      {groundFoundation && yBottom > 0.05 && (
        <mesh position={[centerX, yBottom * 0.5, midZ]} receiveShadow castShadow>
          <boxGeometry args={[width + 0.3, yBottom, run]} />
          <meshStandardMaterial color="#64748b" roughness={0.94} />
        </mesh>
      )}

      {/* 4. Left & Right Sloped Concrete Safety Guardrails with High-Vis Yellow Top Strip */}
      {withGuardRails &&
        [-railOffset, railOffset].map((ox, idx) => (
          <RigidBody key={`wrail-${idx}`} type="fixed" colliders="cuboid">
            <group
              position={[
                centerX + ox,
                midY + railHeight * 0.5 * Math.cos(theta),
                midZ - dirZ * railHeight * 0.5 * Math.sin(theta)
              ]}
              rotation={[surfaceTiltX, 0, 0]}
            >
              <mesh castShadow receiveShadow>
                <boxGeometry args={[0.45, railHeight, slopeLen]} />
                <meshStandardMaterial color="#64748b" roughness={0.8} metalness={0.1} />
              </mesh>
              <mesh position={[0, railHeight * 0.5 + 0.04, 0]}>
                <boxGeometry args={[0.48, 0.08, slopeLen]} />
                <meshStandardMaterial color="#eab308" roughness={0.55} />
              </mesh>
            </group>
          </RigidBody>
        ))}
    </group>
  );
}
