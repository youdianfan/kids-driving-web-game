import { useGLTF } from '@react-three/drei';
import type { VehicleId } from '../config/vehiclesConfig';
import { ABC_CONNECTOR_URLS } from '../config/voiceManifest';
import { getCityTextures } from './proceduralTextures';
import { voiceGuide } from './voiceGuide';

const ESSENTIAL_CORE_GLBS = [
  '/models/vehicles/sedan.glb',
  '/models/characters/modern_man.glb',
  '/models/characters/xbot.glb'
];

const VEHICLE_URLS: Record<VehicleId | 'police', string> = {
  sedan: '/models/vehicles/sedan.glb',
  suv: '/models/vehicles/suv.glb',
  pickup: '/models/vehicles/pickup.glb',
  ev: '/models/vehicles/ev.glb',
  police: '/models/vehicles/police.glb'
};

let preloadStarted = false;

/**
 * 轻量化智能空闲预加载器（防海外/弱网带宽拥堵）：
 * - 仅在主界面空闲时一次性缓存 PBR 纹理，并按需顺序预加载最轻量的 3 个核心资产（轿车 + 主角 + 骨骼动画，共约 7.8MB）
 * - 严禁开机并发拉取 24MB 超跑 / 22MB 皮卡 / 13MB 警车等大文件阻塞当前关卡的下载通道！
 * - 显式传入 useDraco=false，彻底避免国内网络访问被墙的 gstatic.com Draco 解码器！
 */
export function startGlobalAssetPreload() {
  if (preloadStarted || typeof window === 'undefined') return;
  preloadStarted = true;

  const scheduleIdle = (fn: () => void, delayMs = 120) => {
    const win = window as unknown as {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => void;
    };
    if (typeof win.requestIdleCallback === 'function') {
      win.requestIdleCallback(fn, { timeout: 1200 });
    } else {
      setTimeout(fn, delayMs);
    }
  };

  // Batch 1: Warm up singleton PBR procedural Canvas textures & tiny ABC connector MP3s (~35KB total)
  scheduleIdle(() => {
    try {
      getCityTextures();
      voiceGuide.preloadClips(Object.values(ABC_CONNECTOR_URLS));
    } catch {
      // safe no-op
    }
  }, 120);

  // Batch 2: Preload ONLY lightweight essential assets (never saturate bandwidth with 60MB unused GLBs!)
  ESSENTIAL_CORE_GLBS.forEach((url, idx) => {
    setTimeout(() => {
      try {
        useGLTF.preload(url, false);
      } catch {
        // ignore preload failures silently
      }
    }, 240 + idx * 320);
  });
}

/**
 * 进关瞬间优先高优先级拉取本关专属车辆与核心人物，确保 100% 独占带宽极速呈现！
 */
export function preloadLevelAssets(vehicleId: VehicleId, isPolice: boolean) {
  if (typeof window === 'undefined') return;
  const key: VehicleId | 'police' = isPolice ? 'police' : vehicleId;
  const vehUrl = VEHICLE_URLS[key];
  try {
    useGLTF.preload(vehUrl, false);
    useGLTF.preload('/models/characters/modern_man.glb', false);
    useGLTF.preload('/models/characters/xbot.glb', false);
  } catch {
    // ignore
  }
}
