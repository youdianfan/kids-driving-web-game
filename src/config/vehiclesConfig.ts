export type VehicleId = 'sedan' | 'suv' | 'pickup' | 'ev';
export type RoofDecoId = 'none' | 'crown' | 'police_light' | 'bunny_ears' | 'star_antenna';
export type DashToyId = 'none' | 'lucky_cat' | 'mini_dino' | 'ducky' | 'police_car';

export interface VehicleConfig {
  id: VehicleId;
  name: string;
  subtitle: string;
  energyType: 'fuel' | 'electric';
  price: number;
  defaultColor: string;
  accentColor: string;
  length: number;
  width: number;
  height: number;
  wheelbase: number;
  wheelRadius: number;
  groundClearance: number;
  maxSpeedKmh: number;
  reverseMaxSpeedKmh: number;
  acceleration: number;
  turnRate: number;
  bumpDamping: number;
  energyDrainRate: number;
  plateColor: string;
  plateText: string;
  modelPath: string;
  /** 雨刮器兜底基准坐标 [x, y, z]（位于引擎盖后缘与前挡风玻璃外侧之间） */
  wiperOffset: [number, number, number];
  /** 前挡风玻璃倾角（弧度，用于法线平面贴合） */
  wiperTiltAngle: number;
  /** 单根雨刮片长度（适配各车型 A 柱宽度，摆动不穿模） */
  wiperLength: number;
}

export const VEHICLES_CONFIG: Record<VehicleId, VehicleConfig> = {
  sedan: {
    id: 'sedan',
    name: '运动轿车',
    subtitle: '操控精准，极速 120 km/h',
    energyType: 'fuel',
    price: 0,
    defaultColor: '#dc2626',
    accentColor: '#fef08a',
    length: 4.1,
    width: 1.9,
    height: 1.45,
    wheelbase: 2.55,
    wheelRadius: 0.36,
    groundClearance: 0.22,
    maxSpeedKmh: 120,
    reverseMaxSpeedKmh: 58,
    acceleration: 10.5,
    turnRate: 2.45,
    bumpDamping: 0.6,
    energyDrainRate: 0.28,
    plateColor: '#2563eb',
    plateText: 'LS·8888',
    modelPath: '/models/vehicles/sedan.glb',
    wiperOffset: [0, 0.92, -1.0],
    wiperTiltAngle: 0.46,
    wiperLength: 0.48
  },
  suv: {
    id: 'suv',
    name: '都市豪华 SUV',
    subtitle: '高底盘强滤震，极速 120 km/h',
    energyType: 'fuel',
    price: 0,
    defaultColor: '#f8fafc',
    accentColor: '#38bdf8',
    length: 4.55,
    width: 2.08,
    height: 1.78,
    wheelbase: 2.8,
    wheelRadius: 0.44,
    groundClearance: 0.34,
    maxSpeedKmh: 120,
    reverseMaxSpeedKmh: 55,
    acceleration: 9.8,
    turnRate: 2.15,
    bumpDamping: 0.9,
    energyDrainRate: 0.32,
    plateColor: '#2563eb',
    plateText: 'LS·6666',
    modelPath: '/models/vehicles/suv.glb',
    wiperOffset: [0, 1.18, -1.08],
    wiperTiltAngle: 0.49,
    wiperLength: 0.54
  },
  pickup: {
    id: 'pickup',
    name: '重型皮卡',
    subtitle: '长轴距硬派越野，极速 120 km/h',
    energyType: 'fuel',
    price: 0,
    defaultColor: '#ea580c',
    accentColor: '#1e293b',
    length: 5.15,
    width: 2.12,
    height: 1.82,
    wheelbase: 3.25,
    wheelRadius: 0.46,
    groundClearance: 0.36,
    maxSpeedKmh: 120,
    reverseMaxSpeedKmh: 52,
    acceleration: 9.4,
    turnRate: 1.9,
    bumpDamping: 0.85,
    energyDrainRate: 0.36,
    plateColor: '#2563eb',
    plateText: 'LS·9999',
    modelPath: '/models/vehicles/pickup.glb',
    wiperOffset: [0, 1.2, -1.12],
    wiperTiltAngle: 0.56,
    wiperLength: 0.54
  },
  ev: {
    id: 'ev',
    name: '纯电超跑轿跑',
    subtitle: '澎湃电驱，极速 120 km/h',
    energyType: 'electric',
    price: 0,
    defaultColor: '#eab308',
    accentColor: '#22c55e',
    length: 4.25,
    width: 1.95,
    height: 1.52,
    wheelbase: 2.68,
    wheelRadius: 0.38,
    groundClearance: 0.24,
    maxSpeedKmh: 120,
    reverseMaxSpeedKmh: 60,
    acceleration: 11.2,
    turnRate: 2.4,
    bumpDamping: 0.68,
    energyDrainRate: 0.34,
    plateColor: '#16a34a',
    plateText: 'LS·EV01',
    modelPath: '/models/vehicles/ev.glb',
    wiperOffset: [0, 0.91, -0.77],
    wiperTiltAngle: 0.47,
    wiperLength: 0.48
  }
};

export interface PaintOption {
  id: string;
  name: string;
  color: string;
  stripeColor?: string;
  price: number;
}

export const PAINT_OPTIONS: PaintOption[] = [
  { id: 'level_default', name: '原厂金属漆', color: '#dc2626', price: 0 },
  { id: 'police_livery', name: 'LSPD 警车涂装', color: '#111827', stripeColor: '#f8fafc', price: 0 }
];

export interface DashToyOption {
  id: DashToyId;
  name: string;
  emoji: string;
  price: number;
}

export const DASH_TOYS: DashToyOption[] = [
  { id: 'none', name: '无摆件', emoji: '✨', price: 0 },
  { id: 'lucky_cat', name: '招财猫', emoji: '🐱', price: 15 },
  { id: 'mini_dino', name: '小恐龙', emoji: '🦖', price: 18 },
  { id: 'ducky', name: '小黄鸭', emoji: '🐥', price: 12 },
  { id: 'police_car', name: '警车模型', emoji: '🚓', price: 20 }
];
