import type { RapierRigidBody } from '@react-three/rapier';
import { vehicleRuntime } from './vehicleRuntime';

/**
 * 22m 强制安全生成/重生校验：
 * - 严禁在玩家当前实时位置 22m 范围内生成或重生任何 AI 车辆/摩托/自行车
 * - 严禁在已有其他 AI 车辆前方/周围 15m 范围内重叠生成
 */
export function isSafeSpawnPoint(
  x: number,
  y: number,
  z: number,
  selfId: string,
  minPlayerDist = 22,
  minOtherVehicleDist = 15
): boolean {
  const p = vehicleRuntime.position;
  const distToPlayer = Math.hypot(x - p.x, y - p.y, z - p.z);
  if (distToPlayer < minPlayerDist) {
    return false;
  }

  let blockedByOther = false;
  vehicleRuntime.aiVehiclePositions.forEach((other, otherId) => {
    if (otherId === selfId || blockedByOther) return;
    if (Math.abs(other.y - y) > 2.5) return;
    const d = Math.hypot(other.x - x, other.z - z);
    if (d < minOtherVehicleDist) {
      blockedByOther = true;
    }
  });

  return !blockedByOther;
}

/**
 * 切换 Rapier 刚体所有碰撞体的幽灵/实体状态（sensor = true 时完全不产生物理阻挡或挤压）
 */
export function setRigidBodySensor(rb: RapierRigidBody | null, isSensor: boolean) {
  if (!rb) return;
  const count = rb.numColliders();
  for (let i = 0; i < count; i++) {
    const col = rb.collider(i);
    if (col) {
      col.setSensor(isSensor);
    }
  }
}

/**
 * 14 米宽扇形前方雷达检测（覆盖本车宽度 + 左右各 0.8m 安全余量 + 随距离微张开的扇形视野），
 * 无论玩家直行、斜停路中还是倒车入库，AI 车辆都能提前平稳刹停在安全距离之外。
 */
export function isPlayerInWideFrontRadar(
  aiX: number,
  aiY: number,
  aiZ: number,
  dirX: number,
  dirZ: number,
  aiHalfWidth: number,
  aiHalfLength: number,
  radarRange = 14.0
): boolean {
  const p = vehicleRuntime.position;
  if (Math.abs(p.y - aiY) > 2.4) return false;

  const toPX = p.x - aiX;
  const toPZ = p.z - aiZ;
  const fwd = toPX * dirX + toPZ * dirZ;
  if (fwd < 0.2 || fwd > aiHalfLength + radarRange) return false;

  const lat = Math.abs(toPX * -dirZ + toPZ * dirX);
  // Half-width of AI + 0.8m side safety margin + player vehicle half-width (~1.05m) + gentle forward fan spread
  const fanHalfWidth = aiHalfWidth + 0.8 + 1.05 + Math.min(1.2, fwd * 0.08);
  return lat < fanHalfWidth;
}
