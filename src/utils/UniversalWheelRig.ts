import * as THREE from 'three';

export type WheelQuadrant = 'Wheel_FL' | 'Wheel_FR' | 'Wheel_RL' | 'Wheel_RR';

export interface RiggedWheelEntry {
  id: string;
  isFront: boolean;
  /** Level 1: ONLY rotation.y is ever modified (strict vertical-axis left/right steering ±32°) */
  steerGroup?: THREE.Object3D;
  /** Level 2: child of steerGroup; ONLY rotation.x (or configured spinAxis) is ever modified (pure axle rolling!) */
  spinGroup: THREE.Object3D;
  radius: number;
  spinAxis: 'x' | 'y' | 'z';
  spinSign: number;
  /** Detected & corrected pre-steer export yaw in radians (for diagnostics) */
  correctedPreYawRad?: number;
}

export interface UniversalWheelRig {
  wheels: RiggedWheelEntry[];
  frontLeftSteerPivot: THREE.Object3D | null;
  frontRightSteerPivot: THREE.Object3D | null;
  detectedCount: number;
  averageRadius: number;
  update: (signedSpeedMps: number, steerAngleRad: number, dt: number) => void;
}

const RULE_A_INCLUDE = /(wheel|tire|tyre|rim|rotor|brakedisc|轮)/i;
const RULE_A_EXCLUDE =
  /(steering|brakelight|taillight|headlight|caliper|mirror|bumper|glass|window|interior|dashboard|light)/i;
const RULE_B_EXCLUDE =
  /(body|chassis|hood|door|roof|glass|window|bumper|light|seat|interior|mirror|exhaust|grille|plate|spoiler|badge|steer|caliper|windshield|boot|trunk|fender)/i;

const MAX_STEER_DEFAULT = THREE.MathUtils.degToRad(32); // ±32°

interface QuadrantItem {
  mesh: THREE.Mesh;
  /** True if geometry vertices are already baked in vehicleRoot coordinates (from triangle splitting) */
  inRootSpace: boolean;
}

/**
 * Splits a merged wheel mesh (such as all-4-wheels-in-one police.glb or axle-paired ev.glb)
 * into clean per-quadrant BufferGeometries (FL / FR / RL / RR) in vehicleRoot coordinates.
 */
function splitMergedMeshToQuadrants(
  origMesh: THREE.Mesh,
  vehicleRoot: THREE.Object3D,
  carCenter: THREE.Vector3,
  carWidth: number,
  forwardSignZ: number
): Partial<Record<WheelQuadrant, THREE.Mesh>> {
  const geom = origMesh.geometry as THREE.BufferGeometry | undefined;
  if (!geom) return {};
  const posAttr = geom.getAttribute('position');
  if (!posAttr || posAttr.count < 3) return {};

  const normAttr = geom.getAttribute('normal');
  const uvAttr = geom.getAttribute('uv');
  const indexAttr = geom.getIndex();

  const rootInv = new THREE.Matrix4().copy(vehicleRoot.matrixWorld).invert();
  const toRoot = new THREE.Matrix4().multiplyMatrices(rootInv, origMesh.matrixWorld);
  const flipWinding = toRoot.determinant() < 0;
  const normalMat = new THREE.Matrix3().getNormalMatrix(toRoot);

  const buckets: Record<WheelQuadrant, { pos: number[]; norm: number[]; uv: number[] }> = {
    Wheel_FL: { pos: [], norm: [], uv: [] },
    Wheel_FR: { pos: [], norm: [], uv: [] },
    Wheel_RL: { pos: [], norm: [], uv: [] },
    Wheel_RR: { pos: [], norm: [], uv: [] }
  };

  const v0 = new THREE.Vector3();
  const v1 = new THREE.Vector3();
  const v2 = new THREE.Vector3();
  const n0 = new THREE.Vector3();
  const n1 = new THREE.Vector3();
  const n2 = new THREE.Vector3();

  const triCount = indexAttr ? Math.floor(indexAttr.count / 3) : Math.floor(posAttr.count / 3);
  const minSideOffsetX = carWidth * 0.16;

  for (let t = 0; t < triCount; t++) {
    const i0 = indexAttr ? indexAttr.getX(t * 3) : t * 3;
    const i1 = indexAttr ? indexAttr.getX(t * 3 + 1) : t * 3 + 1;
    const i2 = indexAttr ? indexAttr.getX(t * 3 + 2) : t * 3 + 2;

    v0.fromBufferAttribute(posAttr, i0).applyMatrix4(toRoot);
    v1.fromBufferAttribute(posAttr, i1).applyMatrix4(toRoot);
    v2.fromBufferAttribute(posAttr, i2).applyMatrix4(toRoot);

    const cx = (v0.x + v1.x + v2.x) / 3;
    const cz = (v0.z + v1.z + v2.z) / 3;

    if (Math.abs(cx - carCenter.x) < minSideOffsetX) continue;

    const isLeft = cx < carCenter.x;
    const isFront = (cz - carCenter.z) * forwardSignZ > 0;
    const qk: WheelQuadrant = isFront
      ? isLeft
        ? 'Wheel_FL'
        : 'Wheel_FR'
      : isLeft
        ? 'Wheel_RL'
        : 'Wheel_RR';

    const b = buckets[qk];
    if (flipWinding) {
      b.pos.push(v0.x, v0.y, v0.z, v2.x, v2.y, v2.z, v1.x, v1.y, v1.z);
    } else {
      b.pos.push(v0.x, v0.y, v0.z, v1.x, v1.y, v1.z, v2.x, v2.y, v2.z);
    }

    if (normAttr) {
      n0.fromBufferAttribute(normAttr, i0).applyMatrix3(normalMat).normalize();
      n1.fromBufferAttribute(normAttr, i1).applyMatrix3(normalMat).normalize();
      n2.fromBufferAttribute(normAttr, i2).applyMatrix3(normalMat).normalize();
      if (flipWinding) {
        b.norm.push(n0.x, n0.y, n0.z, n2.x, n2.y, n2.z, n1.x, n1.y, n1.z);
      } else {
        b.norm.push(n0.x, n0.y, n0.z, n1.x, n1.y, n1.z, n2.x, n2.y, n2.z);
      }
    }

    if (uvAttr) {
      const u0 = uvAttr.getX(i0);
      const w0 = uvAttr.getY(i0);
      const u1 = uvAttr.getX(i1);
      const w1 = uvAttr.getY(i1);
      const u2 = uvAttr.getX(i2);
      const w2 = uvAttr.getY(i2);
      if (flipWinding) {
        b.uv.push(u0, w0, u2, w2, u1, w1);
      } else {
        b.uv.push(u0, w0, u1, w1, u2, w2);
      }
    }
  }

  const out: Partial<Record<WheelQuadrant, THREE.Mesh>> = {};
  (Object.keys(buckets) as WheelQuadrant[]).forEach((qk) => {
    const b = buckets[qk];
    if (b.pos.length < 9) return;
    const subGeom = new THREE.BufferGeometry();
    subGeom.setAttribute('position', new THREE.Float32BufferAttribute(b.pos, 3));
    if (b.norm.length === b.pos.length) {
      subGeom.setAttribute('normal', new THREE.Float32BufferAttribute(b.norm, 3));
    } else {
      subGeom.computeVertexNormals();
    }
    if (b.uv.length === (b.pos.length / 3) * 2) {
      subGeom.setAttribute('uv', new THREE.Float32BufferAttribute(b.uv, 2));
    }
    const subMesh = new THREE.Mesh(subGeom, origMesh.material);
    subMesh.name = `${origMesh.name}_${qk}`;
    subMesh.castShadow = origMesh.castShadow;
    subMesh.receiveShadow = origMesh.receiveShadow;
    out[qk] = subMesh;
  });

  if (Object.keys(out).length > 0) {
    origMesh.visible = false;
  }
  return out;
}

/**
 * Computes any pre-steered yaw angle baked into a wheel's vertices (common in Sketchfab models like pickup.glb & ev.glb!)
 * via 2D XZ covariance PCA so we can straighten the wheel strictly parallel to the Z-axis BEFORE attaching to spinGroup.
 * This completely eliminates the V-camber / wheel-splay wobble bug!
 */
function measureBakedWheelPreYaw(
  items: QuadrantItem[],
  rootInv: THREE.Matrix4,
  hubCenter: THREE.Vector3
): number {
  let cxx = 0;
  let czz = 0;
  let cxz = 0;
  let count = 0;
  const v = new THREE.Vector3();
  const toRoot = new THREE.Matrix4();

  for (const item of items) {
    const pos = item.mesh.geometry.getAttribute('position');
    if (!pos) continue;
    if (!item.inRootSpace) {
      toRoot.multiplyMatrices(rootInv, item.mesh.matrixWorld);
    }
    const stride = Math.max(1, Math.floor(pos.count / 1200));
    for (let i = 0; i < pos.count; i += stride) {
      v.fromBufferAttribute(pos, i);
      if (!item.inRootSpace) v.applyMatrix4(toRoot);
      const dx = v.x - hubCenter.x;
      const dz = v.z - hubCenter.z;
      cxx += dx * dx;
      czz += dz * dz;
      cxz += dx * dz;
      count++;
    }
  }

  if (count < 10) return 0;
  // Principal eigenvector angle from +Z toward +X in XZ plane
  const preYaw = 0.5 * Math.atan2(2 * cxz, czz - cxx);
  // Ignore tiny noise < 3°; straighten any noticeable pre-steered wheel (up to ±50°)
  if (Math.abs(preYaw) < 0.05 || Math.abs(preYaw) > 0.9) return 0;
  return preYaw;
}

/**
 * 全车型通用车轮自动绑定与绝对正交双级旋转控制器（UniversalWheelRig）：
 * 1. 规则 A（名称/材质模糊匹配）+ 规则 B（空间底部轮廓兜底）+ 合并车轮自动三角形象限拆分
 * 2. 自动检测并拉直 GLB 导出自带的“预转向歪斜角”（彻底解决皮卡、跑车前轮外八字劈叉歪斜 Bug！）
 * 3. 绝对正交三级父子层级：
 *    - Level 1 steerGroup: 初始 rotation=(0,0,0)，每帧仅修改 rotation.y（纯左右转向 ±32°）
 *    - Level 2 spinGroup:  挂载于 steerGroup 内，初始 rotation=(0,0,0)，每帧仅修改 rotation.x（纯前后滚动）
 *    - Level 3 alignGroup: 挂载于 spinGroup 内，承载居中并拉直后的真实车轮网格
 */
export function createUniversalWheelRig(
  vehicleRoot: THREE.Object3D,
  options?: {
    forwardAxis?: '-z' | '+z';
    maxSteerRad?: number;
  }
): UniversalWheelRig {
  const forwardAxis = options?.forwardAxis ?? '-z';
  const forwardSignZ = forwardAxis === '-z' ? -1 : 1;
  const maxSteerRad = options?.maxSteerRad ?? MAX_STEER_DEFAULT;
  const rollSign = forwardAxis === '-z' ? -1 : 1;

  vehicleRoot.updateMatrixWorld(true);
  const rootInv = new THREE.Matrix4().copy(vehicleRoot.matrixWorld).invert();

  const carBox = new THREE.Box3();
  const tmpBox = new THREE.Box3();
  const visibleMeshes: THREE.Mesh[] = [];

  vehicleRoot.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh || !mesh.visible || !mesh.geometry) return;
    visibleMeshes.push(mesh);
    mesh.geometry.computeBoundingBox();
    if (mesh.geometry.boundingBox) {
      tmpBox.copy(mesh.geometry.boundingBox);
      const localMat = new THREE.Matrix4().multiplyMatrices(rootInv, mesh.matrixWorld);
      tmpBox.applyMatrix4(localMat);
      carBox.union(tmpBox);
    }
  });

  if (carBox.isEmpty()) {
    carBox.setFromObject(vehicleRoot);
  }

  const carSize = new THREE.Vector3();
  const carCenter = new THREE.Vector3();
  carBox.getSize(carSize);
  carBox.getCenter(carCenter);

  const carW = Math.max(0.5, carSize.x);
  const carH = Math.max(0.5, carSize.y);
  const carL = Math.max(1.0, carSize.z);

  const matchedMeshes = new Map<
    THREE.Mesh,
    { box: THREE.Box3; size: THREE.Vector3; center: THREE.Vector3 }
  >();

  for (const mesh of visibleMeshes) {
    const geom = mesh.geometry;
    if (!geom.boundingBox) geom.computeBoundingBox();
    if (!geom.boundingBox) continue;

    const mBox = geom.boundingBox.clone();
    const toRoot = new THREE.Matrix4().multiplyMatrices(rootInv, mesh.matrixWorld);
    mBox.applyMatrix4(toRoot);
    const mSize = new THREE.Vector3();
    const mCenter = new THREE.Vector3();
    mBox.getSize(mSize);
    mBox.getCenter(mCenter);

    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    const matNames = mats.map((m) => (m?.name || '').toLowerCase()).join(' ');
    const parentName = (mesh.parent?.name || '').toLowerCase();
    const fullTag = `${mesh.name.toLowerCase()} ${parentName} ${matNames}`;

    const isRuleA =
      RULE_A_INCLUDE.test(fullTag) &&
      !RULE_A_EXCLUDE.test(fullTag) &&
      mCenter.y < carBox.min.y + carH * 0.55;

    if (isRuleA) {
      matchedMeshes.set(mesh, { box: mBox, size: mSize, center: mCenter });
      continue;
    }

    if (RULE_B_EXCLUDE.test(fullTag)) continue;

    const inLowerWheelZone = mCenter.y < carBox.min.y + carH * 0.42;
    const isWheelHeight = mSize.y > carH * 0.16 && mSize.y < carH * 0.72;
    const isWheelDepth = mSize.z > carL * 0.06 && mSize.z < carL * 0.34;
    const aspectYZ = mSize.y / Math.max(0.01, mSize.z);
    const circularYZ = aspectYZ >= 0.6 && aspectYZ <= 1.65;

    if (inLowerWheelZone && isWheelHeight && isWheelDepth && circularYZ) {
      const distX = Math.abs(mCenter.x - carCenter.x);
      const distZ = Math.abs(mCenter.z - carCenter.z);
      const isCornerWheel = distX > carW * 0.25 && distZ > carL * 0.14 && mSize.x < carW * 0.4;
      const isAxlePairWheel = mSize.x > carW * 0.58 && distZ > carL * 0.14;
      if (isCornerWheel || isAxlePairWheel) {
        matchedMeshes.set(mesh, { box: mBox, size: mSize, center: mCenter });
      }
    }
  }

  const quads: Record<WheelQuadrant, QuadrantItem[]> = {
    Wheel_FL: [],
    Wheel_FR: [],
    Wheel_RL: [],
    Wheel_RR: []
  };

  matchedMeshes.forEach(({ size: mSize, center: mCenter }, mesh) => {
    const spansLR = mSize.x > carW * 0.48;
    const spansFR = mSize.z > carL * 0.38;

    if (spansLR || spansFR) {
      const splitMap = splitMergedMeshToQuadrants(mesh, vehicleRoot, carCenter, carW, forwardSignZ);
      (Object.keys(splitMap) as WheelQuadrant[]).forEach((qk) => {
        const sub = splitMap[qk];
        if (sub) quads[qk].push({ mesh: sub, inRootSpace: true });
      });
    } else if (
      Math.abs(mCenter.x - carCenter.x) > carW * 0.1 &&
      Math.abs(mCenter.z - carCenter.z) > carL * 0.1
    ) {
      const isLeft = mCenter.x < carCenter.x;
      const isFront = (mCenter.z - carCenter.z) * forwardSignZ > 0;
      const qk: WheelQuadrant = isFront
        ? isLeft
          ? 'Wheel_FL'
          : 'Wheel_FR'
        : isLeft
          ? 'Wheel_RL'
          : 'Wheel_RR';
      quads[qk].push({ mesh, inRootSpace: false });
    }
  });

  const wheels: RiggedWheelEntry[] = [];
  let frontLeftSteerPivot: THREE.Object3D | null = null;
  let frontRightSteerPivot: THREE.Object3D | null = null;
  let radiusSum = 0;

  (Object.keys(quads) as WheelQuadrant[]).forEach((qk) => {
    const items = quads[qk];
    if (items.length === 0) return;

    const hubBox = new THREE.Box3();
    for (const item of items) {
      const g = item.mesh.geometry;
      g.computeBoundingBox();
      if (!g.boundingBox) continue;
      const b = g.boundingBox.clone();
      if (!item.inRootSpace) {
        const toRoot = new THREE.Matrix4().multiplyMatrices(rootInv, item.mesh.matrixWorld);
        b.applyMatrix4(toRoot);
      }
      hubBox.union(b);
    }
    if (hubBox.isEmpty()) return;

    const hubCenter = new THREE.Vector3();
    const hubSize = new THREE.Vector3();
    hubBox.getCenter(hubCenter);
    hubBox.getSize(hubSize);

    // Detect & automatically straighten any pre-steered yaw baked into the GLB (eliminates V-splay!)
    const preYaw = measureBakedWheelPreYaw(items, rootInv, hubCenter);
    const wheelRadius = THREE.MathUtils.clamp(hubSize.y * 0.5, 0.24, 0.65);
    const isFront = qk === 'Wheel_FL' || qk === 'Wheel_FR';

    // Level 1: steerGroup — rotation strictly (0, 0, 0), ONLY rotation.y modified in useFrame!
    const steerGroup = new THREE.Group();
    steerGroup.name = `${qk}_SteerGroup`;
    steerGroup.position.copy(hubCenter);
    steerGroup.rotation.set(0, 0, 0);

    // Level 2: spinGroup — child of steerGroup, rotation strictly (0, 0, 0), ONLY rotation.x modified in useFrame!
    const spinGroup = new THREE.Group();
    spinGroup.name = `${qk}_SpinGroup`;
    spinGroup.position.set(0, 0, 0);
    spinGroup.rotation.set(0, 0, 0);
    steerGroup.add(spinGroup);

    // Level 3: alignGroup — static pre-steer straightening layer inside spinGroup so wheel face is 100% orthogonal to +X!
    const alignGroup = new THREE.Group();
    alignGroup.name = `${qk}_AlignGroup`;
    alignGroup.position.set(0, 0, 0);
    alignGroup.rotation.set(0, 0, 0);
    spinGroup.add(alignGroup);

    vehicleRoot.add(steerGroup);
    vehicleRoot.updateMatrixWorld(true);

    for (const item of items) {
      if (item.inRootSpace) {
        item.mesh.geometry.translate(-hubCenter.x, -hubCenter.y, -hubCenter.z);
        item.mesh.geometry.computeBoundingBox();
        item.mesh.geometry.computeBoundingSphere();
        alignGroup.add(item.mesh);
      } else {
        alignGroup.attach(item.mesh);
      }
    }

    // Apply static straightening AFTER attaching so wheel meshes sit 100% parallel to Z-axis & vertical!
    if (Math.abs(preYaw) > 0.01) {
      alignGroup.rotation.set(0, -preYaw, 0);
    }

    if (qk === 'Wheel_FL') frontLeftSteerPivot = steerGroup;
    if (qk === 'Wheel_FR') frontRightSteerPivot = steerGroup;

    radiusSum += wheelRadius;
    wheels.push({
      id: qk,
      isFront,
      steerGroup: isFront ? steerGroup : undefined,
      spinGroup,
      radius: wheelRadius,
      spinAxis: 'x',
      spinSign: rollSign,
      correctedPreYawRad: preYaw
    });
  });

  const averageRadius = wheels.length > 0 ? radiusSum / wheels.length : 0.36;

  return {
    wheels,
    frontLeftSteerPivot,
    frontRightSteerPivot,
    detectedCount: wheels.length,
    averageRadius,
    update(signedSpeedMps: number, steerAngleRad: number, dt: number) {
      const clampedSteer = THREE.MathUtils.clamp(steerAngleRad, -maxSteerRad, maxSteerRad);
      for (const w of wheels) {
        // Strict orthogonal separation: steerGroup ONLY rotates Y; spinGroup ONLY rotates X!
        if (w.isFront && w.steerGroup) {
          w.steerGroup.rotation.x = 0;
          w.steerGroup.rotation.z = 0;
          w.steerGroup.rotation.y = THREE.MathUtils.damp(
            w.steerGroup.rotation.y,
            clampedSteer,
            13,
            dt
          );
        }
        const deltaSpin = ((signedSpeedMps * dt) / Math.max(0.2, w.radius)) * w.spinSign;
        if (Math.abs(deltaSpin) > 1e-6) {
          w.spinGroup.rotation.y = 0;
          w.spinGroup.rotation.z = 0;
          w.spinGroup.rotation[w.spinAxis] += deltaSpin;
        }
      }
    }
  };
}

/**
 * 通用手动节点车轮驱动构造器（公交/双层巴士/货车/自行车），共享严格正交双级驱动接口
 */
export function createManualWheelRig(
  entries: Array<{
    id: string;
    isFront: boolean;
    steerPivot?: THREE.Object3D;
    spinPivot: THREE.Object3D;
    radius: number;
    spinAxis: 'x' | 'y' | 'z';
    spinSign: number;
  }>,
  maxSteerRad = MAX_STEER_DEFAULT
): UniversalWheelRig {
  const rigged: RiggedWheelEntry[] = entries.map((e) => ({
    id: e.id,
    isFront: e.isFront,
    steerGroup: e.steerPivot,
    spinGroup: e.spinPivot,
    radius: e.radius,
    spinAxis: e.spinAxis,
    spinSign: e.spinSign
  }));
  const fronts = rigged.filter((e) => e.isFront && e.steerGroup);
  const avgR =
    rigged.length > 0 ? rigged.reduce((sum, e) => sum + e.radius, 0) / rigged.length : 0.4;

  return {
    wheels: rigged,
    frontLeftSteerPivot: fronts[0]?.steerGroup ?? null,
    frontRightSteerPivot: fronts[1]?.steerGroup ?? null,
    detectedCount: rigged.length,
    averageRadius: avgR,
    update(signedSpeedMps: number, steerAngleRad: number, dt: number) {
      const clampedSteer = THREE.MathUtils.clamp(steerAngleRad, -maxSteerRad, maxSteerRad);
      for (const w of rigged) {
        if (w.isFront && w.steerGroup) {
          w.steerGroup.rotation.x = 0;
          w.steerGroup.rotation.z = 0;
          w.steerGroup.rotation.y = THREE.MathUtils.damp(
            w.steerGroup.rotation.y,
            clampedSteer,
            12,
            dt
          );
        }
        const deltaSpin = ((signedSpeedMps * dt) / Math.max(0.18, w.radius)) * w.spinSign;
        if (Math.abs(deltaSpin) > 1e-6) {
          w.spinGroup.rotation[w.spinAxis] += deltaSpin;
        }
      }
    }
  };
}
