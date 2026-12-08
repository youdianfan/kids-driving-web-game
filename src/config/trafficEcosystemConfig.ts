import type { LevelConfig } from './levelsConfig';
import type { CartoonCharacterVariant } from '../components/3d/ProceduralModels';
import type { BicyclePath } from '../components/3d/BicycleNPC';
import type { MotorcyclePath } from '../components/3d/MotorbikeNPC';

export type AIVehicleKind =
  | 'sedan'
  | 'taxi'
  | 'suv'
  | 'city_bus'
  | 'double_decker'
  | 'school_bus'
  | 'cargo_van';

export interface EcosystemVehicleSpec {
  id: string;
  kind: AIVehicleKind;
  routeNumber?: '182路' | '615路' | '校车' | '观光1线';
  color: string;
  speed: number; // m/s
  waypoints: [number, number, number][];
  initialProgress: number; // 0..1 along total loop
  respectsTrafficLight?: boolean;
  stopLineZ?: number;
  stopLineX?: number;
}

export interface EcosystemPedestrianSpec {
  id: string;
  role: 'sidewalk' | 'crosswalk';
  start: [number, number, number];
  end: [number, number, number];
  speed: number;
  phase: number;
  variant: CartoonCharacterVariant;
  outfitTint: string;
  respectsRedLight?: boolean;
  /** For crosswalk pedestrians: wait at curb until vehicles have red light (or timed school crossing) */
  crosswalkAxis?: 'x' | 'z';
}

export interface LevelTrafficEcosystem {
  vehicles: EcosystemVehicleSpec[];
  motorbikes: MotorcyclePath[];
  bicycles: BicyclePath[];
  pedestrians: EcosystemPedestrianSpec[];
}

const CAR_PAINTS = [
  '#e2e8f0',
  '#1e3a8a',
  '#b91c1c',
  '#0f766e',
  '#334155',
  '#d97706',
  '#4f46e5',
  '#15803d',
  '#7c3aed',
  '#f8fafc'
];

const OUTFIT_PALETTE = [
  '#e2e8f0',
  '#93c5fd',
  '#fca5a5',
  '#86efac',
  '#fde68a',
  '#c4b5fd',
  '#fdba74',
  '#67e8f9',
  '#f9a8d4',
  '#cbd5e1'
];

const VARIANTS: CartoonCharacterVariant[] = [
  'casual_woman',
  'casual_man2',
  'driver_man',
  'worker_man'
];

function seeded(seed: number, idx: number): number {
  const x = Math.sin(seed * 127.1 + idx * 311.7) * 43758.5453123;
  return x - Math.floor(x);
}

function makeRoundaboutLoop(radius: number, y: number, segments = 20): [number, number, number][] {
  const pts: [number, number, number][] = [];
  for (let i = 0; i < segments; i++) {
    // Counterclockwise around origin
    const a = (i / segments) * Math.PI * 2;
    pts.push([Math.cos(a) * radius, y, -Math.sin(a) * radius]);
  }
  return pts;
}

/**
 * 全 100 关场景自适应 3D 城市交通与人群生态生成器：
 * - 城区大道 / 十字路口 / 大环岛：8~12 社会汽车与公交、3~4 摩托、4~6 自行车、12~18 行人（含斑马线等灯过街）
 * - 高速公路：高速轿车/SUV/大巴/集装箱货车（主路无行人无自行车）+ 服务区广场旅客行人
 * - 盘山公路 / 立体停车楼 / 地下车库 / 摩天大桥：按道路结构精准配比观光车、寻位车与取车行人
 */
export function buildTrafficEcosystemForLevel(level: LevelConfig): LevelTrafficEcosystem {
  const vehicles: EcosystemVehicleSpec[] = [];
  const motorbikes: MotorcyclePath[] = [];
  const bicycles: BicyclePath[] = [];
  const pedestrians: EcosystemPedestrianSpec[] = [];
  const s = level.id;

  const pickColor = (i: number) => CAR_PAINTS[Math.floor(seeded(s, i) * CAR_PAINTS.length)];
  const pickOutfit = (i: number) => OUTFIT_PALETTE[Math.floor(seeded(s, i + 40) * OUTFIT_PALETTE.length)];
  const pickVariant = (i: number) => VARIANTS[(s + i) % VARIANTS.length];

  // Preserve & upgrade level's iconic bus routes first
  level.aiRoutes.forEach((r, idx) => {
    const isDoubleDecker = idx === 1 && (level.theme === 'town' || level.theme === 'roundabout' || level.theme === 'intersection');
    vehicles.push({
      id: `eco-route-${level.id}-${idx}`,
      kind: r.vehicleType === 'school_bus' ? 'school_bus' : isDoubleDecker ? 'double_decker' : 'city_bus',
      routeNumber: isDoubleDecker ? '观光1线' : r.routeNumber,
      color: isDoubleDecker ? '#dc2626' : r.color,
      speed: r.speed,
      waypoints: r.waypoints.map(([wx, wy, wz]) => [wx, wy > 3 ? wy - 0.63 : 0.02, wz]),
      initialProgress: (idx * 0.27) % 1,
      respectsTrafficLight: r.respectsTrafficLight,
      stopLineZ: 10.5
    });
  });

  if (level.theme === 'town') {
    // --- 10 Motor Vehicles on Town Boulevard & Outer Ring ---
    const townCars: Array<{
      kind: AIVehicleKind;
      x: number;
      z0: number;
      z1: number;
      spd: number;
      prog: number;
      col?: string;
    }> = [
      // Southbound oncoming lane (x = -3.1)
      { kind: 'taxi', x: -3.1, z0: -108, z1: 108, spd: 11.5, prog: 0.08, col: '#facc15' },
      { kind: 'sedan', x: -3.1, z0: -108, z1: 108, spd: 11.0, prog: 0.26 },
      { kind: 'suv', x: -3.1, z0: -108, z1: 108, spd: 10.6, prog: 0.45 },
      { kind: 'cargo_van', x: -3.1, z0: -108, z1: 108, spd: 9.8, prog: 0.66, col: '#f8fafc' },
      { kind: 'sedan', x: -3.1, z0: -108, z1: 108, spd: 11.2, prog: 0.84 },
      // Northbound player lane (well spaced ahead/behind spawn so player has clear drive)
      { kind: 'taxi', x: 3.1, z0: 108, z1: -108, spd: 10.8, prog: 0.28, col: '#facc15' },
      { kind: 'suv', x: 3.1, z0: 108, z1: -108, spd: 10.5, prog: 0.56 },
      { kind: 'sedan', x: 3.1, z0: 108, z1: -108, spd: 11.2, prog: 0.82 }
    ];
    townCars.forEach((c, i) => {
      vehicles.push({
        id: `t-car-${s}-${i}`,
        kind: c.kind,
        color: c.col ?? pickColor(i + 5),
        speed: c.spd,
        waypoints: [
          [c.x, 0.02, c.z0],
          [c.x, 0.02, c.z1]
        ],
        initialProgress: (c.prog + seeded(s, i) * 0.06) % 1
      });
    });

    // --- 4 Motorbikes along mixed right/left edge lanes ---
    motorbikes.push(
      { id: `t-m1-${s}`, x: -4.85, y: 0.02, zStart: -106, zEnd: 106, speed: 14.5, bodyColor: '#dc2626', helmetColor: '#f8fafc', riderVariant: 'driver_man', outfitTint: '#1e293b', phase: 0.14 },
      { id: `t-m2-${s}`, x: -4.85, y: 0.02, zStart: -106, zEnd: 106, speed: 13.8, bodyColor: '#16a34a', helmetColor: '#111827', riderVariant: 'casual_man2', outfitTint: '#334155', phase: 0.58 },
      { id: `t-m3-${s}`, x: 4.95, y: 0.02, zStart: 106, zEnd: -106, speed: 13.2, bodyColor: '#2563eb', helmetColor: '#f59e0b', riderVariant: 'driver_man', outfitTint: '#0f172a', phase: 0.34 },
      { id: `t-m4-${s}`, x: -1.75, y: 0.02, zStart: -106, zEnd: 106, speed: 15.0, bodyColor: '#f97316', helmetColor: '#e2e8f0', riderVariant: 'worker_man', outfitTint: '#475569', phase: 0.82 }
    );

    // --- 5 Bicycles strictly on Green Bike Lanes (x = -6.85 & +6.85) ---
    const bikeColors = ['#0ea5e9', '#ef4444', '#eab308', '#10b981', '#a855f7'];
    bicycles.push(
      { id: `t-b1-${s}`, x: -6.85, y: 0.02, zStart: -104, zEnd: 104, speed: 4.8, frameColor: bikeColors[0], variant: 'casual_woman', outfitTint: '#bae6fd', phase: 0.12 },
      { id: `t-b2-${s}`, x: -6.85, y: 0.02, zStart: -104, zEnd: 104, speed: 4.4, frameColor: bikeColors[1], variant: 'driver_man', outfitTint: '#fecaca', phase: 0.48 },
      { id: `t-b3-${s}`, x: -6.85, y: 0.02, zStart: -104, zEnd: 104, speed: 4.6, frameColor: bikeColors[3], variant: 'casual_man2', outfitTint: '#a7f3d0', phase: 0.82 },
      { id: `t-b4-${s}`, x: 6.85, y: 0.02, zStart: 104, zEnd: -50, speed: 4.5, frameColor: bikeColors[2], variant: 'worker_man', outfitTint: '#fef08a', phase: 0.22 },
      { id: `t-b5-${s}`, x: 6.85, y: 0.02, zStart: 104, zEnd: -50, speed: 4.2, frameColor: bikeColors[4], variant: 'casual_woman', outfitTint: '#ddd6fe', phase: 0.68 }
    );

    // --- 15 Pedestrians (Sidewalks + School Crosswalk at z = 36) ---
    const pedCoords: Array<[number, number, number, number, number]> = [
      [-10.8, 0.18, -96, 96, 0.06],
      [-9.5, 0.18, 94, -94, 0.18],
      [-11.2, 0.18, -88, 88, 0.34],
      [-9.8, 0.18, 86, -86, 0.52],
      [-10.6, 0.18, -92, 92, 0.71],
      [-9.4, 0.18, 90, -90, 0.88],
      [10.8, 0.18, 96, -48, 0.12],
      [9.6, 0.18, -46, 94, 0.29],
      [11.3, 0.18, 88, -40, 0.47],
      [10.2, 0.18, 12, 62, 0.62],
      [11.4, 0.18, 60, 14, 0.78],
      [10.6, 0.18, -45, 22, 0.91],
      [16.0, 0.18, -84, -62, 0.35]
    ];
    pedCoords.forEach(([x, y, z0, z1, ph], i) => {
      pedestrians.push({
        id: `t-p-${s}-${i}`,
        role: 'sidewalk',
        start: [x, y, z0],
        end: [x, y, z1],
        speed: 1.25 + seeded(s, i + 70) * 0.38,
        phase: (ph + seeded(s, i) * 0.08) % 1,
        variant: pickVariant(i),
        outfitTint: pickOutfit(i)
      });
    });
    // 2 School-Zone Zebra Crosswalk Pedestrians (z = 36, crossing cleanly between x = -8.4 and +8.4)
    pedestrians.push(
      {
        id: `t-cw1-${s}`,
        role: 'crosswalk',
        start: [-8.2, 0.04, 35.4],
        end: [8.2, 0.04, 35.4],
        speed: 1.38,
        phase: 0.05,
        variant: 'casual_woman',
        outfitTint: '#fde68a',
        crosswalkAxis: 'x'
      },
      {
        id: `t-cw2-${s}`,
        role: 'crosswalk',
        start: [8.2, 0.04, 36.6],
        end: [-8.2, 0.04, 36.6],
        speed: 1.32,
        phase: 0.55,
        variant: 'casual_man2',
        outfitTint: '#93c5fd',
        crosswalkAxis: 'x'
      }
    );
  } else if (level.theme === 'intersection') {
    // --- 10 Motor Vehicles: North-South + East-West Crossroads Obeying Traffic Lights ---
    const interCars: Array<{
      kind: AIVehicleKind;
      w0: [number, number, number];
      w1: [number, number, number];
      spd: number;
      prog: number;
      tl: boolean;
      col?: string;
    }> = [
      // North-South oncoming (x = -3.2)
      { kind: 'taxi', w0: [-3.2, 0.02, -104], w1: [-3.2, 0.02, 104], spd: 10.5, prog: 0.14, tl: true, col: '#facc15' },
      { kind: 'suv', w0: [-3.2, 0.02, -104], w1: [-3.2, 0.02, 104], spd: 10.0, prog: 0.42, tl: true },
      { kind: 'sedan', w0: [-3.2, 0.02, -104], w1: [-3.2, 0.02, 104], spd: 10.8, prog: 0.72, tl: true },
      // North-South player direction (x = +3.2)
      { kind: 'sedan', w0: [3.2, 0.02, 104], w1: [3.2, 0.02, -104], spd: 10.2, prog: 0.34, tl: true },
      { kind: 'cargo_van', w0: [3.2, 0.02, 104], w1: [3.2, 0.02, -104], spd: 9.5, prog: 0.78, tl: true, col: '#f1f5f9' },
      // East-West cross avenue (z = -3.4 & +3.4) — moves when NS is RED!
      { kind: 'taxi', w0: [-92, 0.02, 3.4], w1: [92, 0.02, 3.4], spd: 10.6, prog: 0.18, tl: true, col: '#facc15' },
      { kind: 'suv', w0: [-92, 0.02, 3.4], w1: [92, 0.02, 3.4], spd: 10.2, prog: 0.65, tl: true },
      { kind: 'sedan', w0: [92, 0.02, -3.4], w1: [-92, 0.02, -3.4], spd: 10.5, prog: 0.25, tl: true },
      { kind: 'city_bus', w0: [92, 0.02, -3.4], w1: [-92, 0.02, -3.4], spd: 8.8, prog: 0.72, tl: true, col: '#0284c7' }
    ];
    interCars.forEach((c, i) => {
      vehicles.push({
        id: `i-car-${s}-${i}`,
        kind: c.kind,
        routeNumber: c.kind === 'city_bus' ? '182路' : undefined,
        color: c.col ?? pickColor(i + 11),
        speed: c.spd,
        waypoints: [c.w0, c.w1],
        initialProgress: c.prog,
        respectsTrafficLight: c.tl,
        stopLineZ: 10.4,
        stopLineX: 10.4
      });
    });

    motorbikes.push(
      { id: `i-m1-${s}`, x: -5.2, y: 0.02, zStart: -102, zEnd: 102, speed: 13.5, bodyColor: '#dc2626', helmetColor: '#f8fafc', riderVariant: 'driver_man', outfitTint: '#1e293b', phase: 0.22 },
      { id: `i-m2-${s}`, x: -5.2, y: 0.02, zStart: -102, zEnd: 102, speed: 14.2, bodyColor: '#0284c7', helmetColor: '#111827', riderVariant: 'casual_man2', outfitTint: '#334155', phase: 0.68 },
      { id: `i-m3-${s}`, x: 5.2, y: 0.02, zStart: 102, zEnd: -102, speed: 13.0, bodyColor: '#eab308', helmetColor: '#111827', riderVariant: 'worker_man', outfitTint: '#1e293b', phase: 0.45 }
    );

    bicycles.push(
      { id: `i-b1-${s}`, x: -7.5, y: 0.02, zStart: -104, zEnd: 104, speed: 4.6, frameColor: '#10b981', variant: 'casual_woman', outfitTint: '#a7f3d0', phase: 0.15 },
      { id: `i-b2-${s}`, x: -7.5, y: 0.02, zStart: -104, zEnd: 104, speed: 4.2, frameColor: '#f43f5e', variant: 'driver_man', outfitTint: '#fecdd3', phase: 0.42 },
      { id: `i-b3-${s}`, x: -7.5, y: 0.02, zStart: -104, zEnd: 104, speed: 4.5, frameColor: '#38bdf8', variant: 'casual_man2', outfitTint: '#bae6fd', phase: 0.72 },
      { id: `i-b4-${s}`, x: -7.5, y: 0.02, zStart: -104, zEnd: 104, speed: 4.3, frameColor: '#f59e0b', variant: 'worker_man', outfitTint: '#fde68a', phase: 0.92 }
    );

    // Sidewalk pedestrians + 4 Real Red-Light Waiting Crosswalk Pedestrians (z = +8.2 and z = -8.2)!
    const interSidewalk: Array<[number, number, number, number]> = [
      [-10.2, -92, -14, 0.15],
      [-11.0, -14, -92, 0.65],
      [-10.2, 14, 92, 0.25],
      [-11.2, 92, 14, 0.75],
      [10.2, -92, -14, 0.3],
      [11.0, -14, -92, 0.8],
      [10.2, 14, 92, 0.4],
      [11.2, 92, 14, 0.85],
      [-10.4, 34, 82, 0.55],
      [10.8, 36, 78, 0.2]
    ];
    interSidewalk.forEach(([x, z0, z1, ph], i) => {
      pedestrians.push({
        id: `i-ps-${s}-${i}`,
        role: 'sidewalk',
        start: [x, 0.04, z0],
        end: [x, 0.04, z1],
        speed: 1.3 + seeded(s, i + 20) * 0.35,
        phase: ph,
        variant: pickVariant(i),
        outfitTint: pickOutfit(i)
      });
    });
    // 4 Crosswalk pedestrians waiting at curb on green vehicle light & walking across on red vehicle light!
    pedestrians.push(
      { id: `i-cw1-${s}`, role: 'crosswalk', start: [-8.6, 0.04, 8.2], end: [8.6, 0.04, 8.2], speed: 1.45, phase: 0.04, variant: 'casual_woman', outfitTint: '#fca5a5', respectsRedLight: true, crosswalkAxis: 'x' },
      { id: `i-cw2-${s}`, role: 'crosswalk', start: [8.6, 0.04, 7.4], end: [-8.6, 0.04, 7.4], speed: 1.4, phase: 0.08, variant: 'driver_man', outfitTint: '#93c5fd', respectsRedLight: true, crosswalkAxis: 'x' },
      { id: `i-cw3-${s}`, role: 'crosswalk', start: [-8.6, 0.04, -8.2], end: [8.6, 0.04, -8.2], speed: 1.42, phase: 0.05, variant: 'casual_man2', outfitTint: '#86efac', respectsRedLight: true, crosswalkAxis: 'x' },
      { id: `i-cw4-${s}`, role: 'crosswalk', start: [8.6, 0.04, -7.4], end: [-8.6, 0.04, -7.4], speed: 1.38, phase: 0.06, variant: 'worker_man', outfitTint: '#fde68a', respectsRedLight: true, crosswalkAxis: 'x' }
    );
  } else if (level.theme === 'roundabout') {
    // --- Circulating Roundabout Ring Traffic (R = 11.4 & 14.2) + Approach Boulevards ---
    const innerRing = makeRoundaboutLoop(11.0, 0.02, 20);
    const outerRing = makeRoundaboutLoop(14.2, 0.02, 22);
    const ringCars: Array<{ kind: AIVehicleKind; loop: [number, number, number][]; spd: number; prog: number; col?: string }> = [
      { kind: 'taxi', loop: innerRing, spd: 8.6, prog: 0.0, col: '#facc15' },
      { kind: 'sedan', loop: innerRing, spd: 8.6, prog: 0.34 },
      { kind: 'suv', loop: innerRing, spd: 8.6, prog: 0.68 },
      { kind: 'double_decker', loop: outerRing, spd: 7.4, prog: 0.12, col: '#dc2626' },
      { kind: 'sedan', loop: outerRing, spd: 8.8, prog: 0.48 },
      { kind: 'cargo_van', loop: outerRing, spd: 8.2, prog: 0.8, col: '#f8fafc' }
    ];
    ringCars.forEach((c, i) => {
      vehicles.push({
        id: `rb-ring-${s}-${i}`,
        kind: c.kind,
        routeNumber: c.kind === 'double_decker' ? '观光1线' : undefined,
        color: c.col ?? pickColor(i + 3),
        speed: c.spd,
        waypoints: c.loop,
        initialProgress: c.prog
      });
    });
    // South & North approach lane traffic
    vehicles.push(
      { id: `rb-app1-${s}`, kind: 'taxi', color: '#facc15', speed: 10.5, waypoints: [[-3.1, 0.02, 18], [-3.1, 0.02, 108]], initialProgress: 0.25 },
      { id: `rb-app2-${s}`, kind: 'suv', color: pickColor(9), speed: 10.2, waypoints: [[-3.1, 0.02, 18], [-3.1, 0.02, 108]], initialProgress: 0.72 },
      { id: `rb-app3-${s}`, kind: 'sedan', color: pickColor(12), speed: 10.0, waypoints: [[-3.1, 0.02, -84], [-3.1, 0.02, -18]], initialProgress: 0.45 }
    );

    motorbikes.push(
      { id: `rb-m1-${s}`, x: -4.9, y: 0.02, zStart: 20, zEnd: 106, speed: 13.5, bodyColor: '#dc2626', helmetColor: '#f8fafc', riderVariant: 'driver_man', outfitTint: '#1e293b', phase: 0.2 },
      { id: `rb-m2-${s}`, x: -4.9, y: 0.02, zStart: 20, zEnd: 106, speed: 14.0, bodyColor: '#10b981', helmetColor: '#111827', riderVariant: 'casual_man2', outfitTint: '#334155', phase: 0.7 },
      { id: `rb-m3-${s}`, x: -4.9, y: 0.02, zStart: -82, zEnd: -20, speed: 12.8, bodyColor: '#3b82f6', helmetColor: '#f8fafc', riderVariant: 'worker_man', outfitTint: '#0f172a', phase: 0.45 }
    );

    bicycles.push(
      { id: `rb-b1-${s}`, x: -6.9, y: 0.02, zStart: 18, zEnd: 104, speed: 4.5, frameColor: '#0ea5e9', variant: 'casual_woman', outfitTint: '#bae6fd', phase: 0.14 },
      { id: `rb-b2-${s}`, x: -6.9, y: 0.02, zStart: 18, zEnd: 104, speed: 4.2, frameColor: '#ef4444', variant: 'driver_man', outfitTint: '#fecaca', phase: 0.48 },
      { id: `rb-b3-${s}`, x: -6.9, y: 0.02, zStart: 18, zEnd: 104, speed: 4.4, frameColor: '#eab308', variant: 'casual_man2', outfitTint: '#fef08a', phase: 0.82 },
      { id: `rb-b4-${s}`, x: -6.9, y: 0.02, zStart: -82, zEnd: -20, speed: 4.3, frameColor: '#10b981', variant: 'worker_man', outfitTint: '#a7f3d0', phase: 0.35 }
    );

    const rbPeds: Array<[number, number, number, number]> = [
      [-10.4, 24, 98, 0.1], [-11.2, 98, 24, 0.55], [-9.8, 36, 76, 0.82],
      [10.2, 24, 98, 0.2], [11.0, 98, 24, 0.68], [10.4, -76, -24, 0.3],
      [-10.4, -76, -24, 0.42], [-11.2, -24, -76, 0.86], [22.0, -72, -52, 0.25],
      [22.8, -52, -72, 0.7], [-14.0, 42, 74, 0.5], [14.0, 40, 80, 0.35],
      [16.0, -76, -48, 0.6]
    ];
    rbPeds.forEach(([x, z0, z1, ph], i) => {
      pedestrians.push({
        id: `rb-p-${s}-${i}`,
        role: 'sidewalk',
        start: [x, 0.04, z0],
        end: [x, 0.04, z1],
        speed: 1.25 + seeded(s, i + 10) * 0.35,
        phase: ph,
        variant: pickVariant(i),
        outfitTint: pickOutfit(i)
      });
    });
  } else if (level.theme === 'highway') {
    // --- Extended 1200m High-Speed Expressway: Cars, SUVs, Intercity Buses & Cargo Trucks (ZERO bikes/peds on highway!) ---
    const hwCars: Array<{ kind: AIVehicleKind; x: number; z0: number; z1: number; spd: number; prog: number; col?: string }> = [
      // Southbound high-speed oncoming lanes (x = -5.2 & -1.9) spanning full 1200m
      { kind: 'sedan', x: -1.9, z0: -570, z1: 570, spd: 26.0, prog: 0.05 },
      { kind: 'suv', x: -1.9, z0: -570, z1: 570, spd: 24.5, prog: 0.25 },
      { kind: 'sedan', x: -1.9, z0: -570, z1: 570, spd: 25.5, prog: 0.48 },
      { kind: 'taxi', x: -1.9, z0: -570, z1: 570, spd: 23.5, prog: 0.72, col: '#facc15' },
      { kind: 'suv', x: -1.9, z0: -570, z1: 570, spd: 24.0, prog: 0.9 },
      { kind: 'cargo_van', x: -5.2, z0: -570, z1: 570, spd: 18.5, prog: 0.14, col: '#e2e8f0' },
      { kind: 'city_bus', x: -5.2, z0: -570, z1: 570, spd: 19.2, prog: 0.46, col: '#059669' },
      { kind: 'cargo_van', x: -5.2, z0: -570, z1: 570, spd: 18.0, prog: 0.78, col: '#38bdf8' },
      // Northbound fast left lane (x = 1.9, passing smoothly without blocking player spawn)
      { kind: 'suv', x: 1.9, z0: 570, z1: -570, spd: 22.0, prog: 0.22 },
      { kind: 'sedan', x: 1.9, z0: 570, z1: -570, spd: 23.0, prog: 0.56 },
      { kind: 'cargo_van', x: 5.5, z0: 570, z1: -570, spd: 17.5, prog: 0.38, col: '#f8fafc' }
    ];
    hwCars.forEach((c, i) => {
      vehicles.push({
        id: `hw-car-${s}-${i}`,
        kind: c.kind,
        routeNumber: c.kind === 'city_bus' ? '615路' : undefined,
        color: c.col ?? pickColor(i + 20),
        speed: c.spd,
        waypoints: [
          [c.x, 0.02, c.z0],
          [c.x, 0.02, c.z1]
        ],
        initialProgress: c.prog
      });
    });

    // ONLY Service Area Promenade Pedestrians (walking happily inside the new 80m×55m ServiceAreaComplex at [49, 0, -352]!)
    const saPeds: Array<[number, number, number, number]> = [
      [53.5, -372, -334, 0.1],
      [54.5, -334, -372, 0.38],
      [38.0, -366, -342, 0.62],
      [42.0, -344, -364, 0.85],
      [52.0, -362, -344, 0.24],
      [56.0, -346, -368, 0.74]
    ];
    saPeds.forEach(([x, z0, z1, ph], i) => {
      pedestrians.push({
        id: `hw-sap-${s}-${i}`,
        role: 'sidewalk',
        start: [x, 0.18, z0],
        end: [x, 0.18, z1],
        speed: 1.18 + seeded(s, i) * 0.28,
        phase: ph,
        variant: pickVariant(i),
        outfitTint: pickOutfit(i)
      });
    });
  } else if (level.theme === 'mountain') {
    // --- Extended Mountain Foothill Scenic Traffic + Tunnel Commuters ---
    vehicles.push(
      { id: `mt-c1-${s}`, kind: 'suv', color: pickColor(1), speed: 11.5, waypoints: [[-4.2, 0.02, 38], [-4.2, 0.02, 530]], initialProgress: 0.15 },
      { id: `mt-c2-${s}`, kind: 'sedan', color: pickColor(2), speed: 12.0, waypoints: [[-4.2, 0.02, 38], [-4.2, 0.02, 530]], initialProgress: 0.58 },
      { id: `mt-c3-${s}`, kind: 'taxi', color: '#facc15', speed: 11.2, waypoints: [[4.5, 0.02, 530], [4.5, 0.02, 38]], initialProgress: 0.44 }
    );
    motorbikes.push(
      { id: `mt-m1-${s}`, x: -6.4, y: 0.02, zStart: 38, zEnd: 112, speed: 12.8, bodyColor: '#dc2626', helmetColor: '#f8fafc', riderVariant: 'driver_man', outfitTint: '#1e293b', phase: 0.25 },
      { id: `mt-m2-${s}`, x: -6.4, y: 0.02, zStart: 38, zEnd: 112, speed: 13.4, bodyColor: '#0284c7', helmetColor: '#111827', riderVariant: 'casual_man2', outfitTint: '#334155', phase: 0.78 }
    );
    bicycles.push(
      { id: `mt-b1-${s}`, x: -8.8, y: 0.02, zStart: 38, zEnd: 112, speed: 4.3, frameColor: '#10b981', variant: 'casual_woman', outfitTint: '#a7f3d0', phase: 0.2 },
      { id: `mt-b2-${s}`, x: -8.8, y: 0.02, zStart: 38, zEnd: 112, speed: 4.1, frameColor: '#f59e0b', variant: 'driver_man', outfitTint: '#fde68a', phase: 0.68 }
    );
    // School gate + Summit Overlook sightseers (y = 6.02)
    const mtPeds: Array<[number, number, number, number, number]> = [
      [11.4, 0.04, 52, 92, 0.15],
      [12.2, 0.04, 90, 54, 0.62],
      [-11.2, 0.04, 48, 96, 0.38],
      [-9.5, 6.04, -52, -34, 0.2],
      [13.4, 6.04, -50, -34, 0.65],
      [-2.0, 6.04, -53.2, -53.2, 0.5]
    ];
    mtPeds.forEach(([x, y, z0, z1, ph], i) => {
      pedestrians.push({
        id: `mt-p-${s}-${i}`,
        role: 'sidewalk',
        start: [x, y, z0],
        end: [i === 5 ? 8.0 : x, y, z1],
        speed: 1.15 + seeded(s, i) * 0.3,
        phase: ph,
        variant: pickVariant(i),
        outfitTint: pickOutfit(i)
      });
    });
  } else if (level.theme === 'multistory') {
    // --- Multistory Parking Garage: Keep z = 28..44 garage entrance apron & right-side ramp 100% CLEAR of AI traffic! ---
    const msCars: Array<{ kind: AIVehicleKind; w0: [number, number, number]; w1: [number, number, number]; spd: number; prog: number; col?: string }> = [
      { kind: 'taxi', w0: [-3.8, 0.02, 46], w1: [-3.8, 0.02, 122], spd: 10.5, prog: 0.22, col: '#facc15' },
      { kind: 'sedan', w0: [-3.8, 0.02, 46], w1: [-3.8, 0.02, 122], spd: 10.2, prog: 0.62 },
      { kind: 'suv', w0: [-3.8, 0.02, 46], w1: [-3.8, 0.02, 122], spd: 9.8, prog: 0.92 },
      { kind: 'sedan', w0: [3.8, 0.02, 122], w1: [3.8, 0.02, 48], spd: 9.5, prog: 0.45 },
      // Cross-boulevard far south (z = 118) visible in overview!
      { kind: 'double_decker', w0: [-110, 0.02, 116], w1: [110, 0.02, 116], spd: 9.2, prog: 0.25, col: '#dc2626' },
      { kind: 'cargo_van', w0: [110, 0.02, 120], w1: [-110, 0.02, 120], spd: 10.4, prog: 0.65, col: '#f8fafc' },
      // Slow-cruising parking-search car strictly along far west aisle (well clear of player entry & ramp!)
      { kind: 'suv', w0: [-17.2, 0.02, 18], w1: [-17.2, 0.02, -14], spd: 3.2, prog: 0.4, col: '#334155' }
    ];
    msCars.forEach((c, i) => {
      vehicles.push({
        id: `ms-c-${s}-${i}`,
        kind: c.kind,
        routeNumber: c.kind === 'double_decker' ? '观光1线' : undefined,
        color: c.col ?? pickColor(i + 4),
        speed: c.spd,
        waypoints: [c.w0, c.w1],
        initialProgress: c.prog
      });
    });

    motorbikes.push(
      { id: `ms-m1-${s}`, x: -6.4, y: 0.02, zStart: 46, zEnd: 120, speed: 13.0, bodyColor: '#dc2626', helmetColor: '#f8fafc', riderVariant: 'driver_man', outfitTint: '#1e293b', phase: 0.25 },
      { id: `ms-m2-${s}`, x: -6.4, y: 0.02, zStart: 46, zEnd: 120, speed: 13.8, bodyColor: '#16a34a', helmetColor: '#111827', riderVariant: 'casual_man2', outfitTint: '#334155', phase: 0.72 },
      { id: `ms-m3-${s}`, x: 6.6, y: 0.02, zStart: 120, zEnd: 48, speed: 12.2, bodyColor: '#2563eb', helmetColor: '#f59e0b', riderVariant: 'worker_man', outfitTint: '#0f172a', phase: 0.55 }
    );

    bicycles.push(
      { id: `ms-b1-${s}`, x: -7.8, y: 0.02, zStart: 46, zEnd: 120, speed: 4.5, frameColor: '#0ea5e9', variant: 'casual_woman', outfitTint: '#bae6fd', phase: 0.18 },
      { id: `ms-b2-${s}`, x: -7.8, y: 0.02, zStart: 46, zEnd: 120, speed: 4.2, frameColor: '#ef4444', variant: 'driver_man', outfitTint: '#fecaca', phase: 0.62 },
      { id: `ms-b3-${s}`, x: 7.8, y: 0.02, zStart: 120, zEnd: 48, speed: 4.4, frameColor: '#eab308', variant: 'casual_man2', outfitTint: '#fef08a', phase: 0.4 }
    );

    // Sidewalk pedestrians + Garage Floor 1 & Floor 2 walking drivers!
    const msPeds: Array<[number, number, number, number, number]> = [
      [-11.2, 0.16, 36, 112, 0.1],
      [-12.2, 0.16, 112, 36, 0.52],
      [-10.8, 0.16, 44, 102, 0.82],
      [11.2, 0.16, 38, 110, 0.22],
      [12.2, 0.16, 110, 38, 0.64],
      [10.8, 0.16, 52, 86, 0.42],
      // Floor 1 garage drivers walking to cars
      [-19.5, 0.04, 18, -14, 0.25],
      [6.5, 0.04, -18, 12, 0.65],
      // Floor 2 deck drivers near parked cars (safely off driving lane!)
      [-19.5, 4.04, -18, 8, 0.35],
      [-12.0, 4.04, -22.5, -22.5, 0.5]
    ];
    msPeds.forEach(([x, y, z0, z1, ph], i) => {
      pedestrians.push({
        id: `ms-p-${s}-${i}`,
        role: 'sidewalk',
        start: [x, y, z0],
        end: [i === 9 ? 4.0 : x, y, z1],
        speed: 1.18 + seeded(s, i) * 0.3,
        phase: ph,
        variant: pickVariant(i),
        outfitTint: pickOutfit(i)
      });
    });
  } else if (level.theme === 'underground') {
    // --- Underground Garage: Upper City Cross Street (y = 4) + Slow B2 Search Cars + Walking Drivers ---
    vehicles.push(
      { id: `ug-up1-${s}`, kind: 'taxi', color: '#facc15', speed: 11.0, waypoints: [[-110, 4.02, 114], [110, 4.02, 114]], initialProgress: 0.18 },
      { id: `ug-up2-${s}`, kind: 'suv', color: pickColor(2), speed: 10.5, waypoints: [[110, 4.02, 119], [-110, 4.02, 119]], initialProgress: 0.52 },
      { id: `ug-up3-${s}`, kind: 'city_bus', routeNumber: '182路', color: '#0284c7', speed: 9.2, waypoints: [[-110, 4.02, 114], [110, 4.02, 114]], initialProgress: 0.72 },
      // Slow-cruising search car inside B2 garage left aisle (x = -6.8, y = 0.02)
      { id: `ug-b2-1-${s}`, kind: 'sedan', color: pickColor(7), speed: 3.6, waypoints: [[-6.2, 0.02, -8], [-6.2, 0.02, -72]], initialProgress: 0.35 },
      { id: `ug-b2-2-${s}`, kind: 'suv', color: pickColor(8), speed: 3.4, waypoints: [[-11.2, 0.02, -72], [-11.2, 0.02, -14]], initialProgress: 0.72 }
    );
    // Upper campus walkers (y = 4) + Underground B2 walking drivers (y = 0)
    const ugPeds: Array<[number, number, number, number, number]> = [
      [11.2, 4.04, 42, 92, 0.2],
      [12.4, 4.04, 90, 44, 0.7],
      [-10.6, 4.04, 38, 96, 0.45],
      [-15.5, 0.04, -10, -72, 0.18],
      [-15.5, 0.04, -72, -10, 0.62],
      [15.5, 0.04, -12, -74, 0.34],
      [15.5, 0.04, -74, -12, 0.78]
    ];
    ugPeds.forEach(([x, y, z0, z1, ph], i) => {
      pedestrians.push({
        id: `ug-p-${s}-${i}`,
        role: 'sidewalk',
        start: [x, y, z0],
        end: [x, y, z1],
        speed: 1.18 + seeded(s, i) * 0.28,
        phase: ph,
        variant: pickVariant(i),
        outfitTint: pickOutfit(i)
      });
    });
  } else if (level.theme === 'skyscraper') {
    // --- Skyscraper High-Altitude Bridge (y = 12) + Visible Ground-Level City Traffic Below (y = 0) ---
    vehicles.push(
      { id: `sky-br1-${s}`, kind: 'sedan', color: '#f8fafc', speed: 11.5, waypoints: [[-4.2, 12.02, 16], [-4.2, 12.02, 122]], initialProgress: 0.2 },
      { id: `sky-br2-${s}`, kind: 'suv', color: '#1e293b', speed: 11.0, waypoints: [[-4.2, 12.02, 16], [-4.2, 12.02, 122]], initialProgress: 0.68 },
      // Ground-level city boulevard cars visible 12m below the glass bridge!
      { id: `sky-gr1-${s}`, kind: 'taxi', color: '#facc15', speed: 12.0, waypoints: [[-120, 0.02, 62], [120, 0.02, 62]], initialProgress: 0.15 },
      { id: `sky-gr2-${s}`, kind: 'double_decker', routeNumber: '观光1线', color: '#dc2626', speed: 9.5, waypoints: [[120, 0.02, 74], [-120, 0.02, 74]], initialProgress: 0.55 },
      { id: `sky-gr3-${s}`, kind: 'cargo_van', color: '#e2e8f0', speed: 11.0, waypoints: [[-120, 0.02, 62], [120, 0.02, 62]], initialProgress: 0.72 }
    );
    // Sky-deck helipad crew & VIP sightseers (safely along west/north perimeter at y = 12)
    const skyPeds: Array<[number, number, number, number, number]> = [
      [-16.8, 12.04, -36, 4, 0.2],
      [-15.8, 12.04, 4, -36, 0.72],
      [16.8, 12.04, -36, 2, 0.4],
      [-14.0, 12.04, -37.8, -37.8, 0.5]
    ];
    skyPeds.forEach(([x, y, z0, z1, ph], i) => {
      pedestrians.push({
        id: `sky-p-${s}-${i}`,
        role: 'sidewalk',
        start: [x, y, z0],
        end: [i === 3 ? 12.0 : x, y, z1],
        speed: 1.15 + seeded(s, i) * 0.22,
        phase: ph,
        variant: pickVariant(i),
        outfitTint: pickOutfit(i)
      });
    });
  } else if (level.theme === 'elevator_tower') {
    // --- Multi-Floor Car Elevator Tower: Bustling Ground-Level City Traffic Visible from High-Altitude Glass Elevator! ---
    // Kept strictly on outer boulevards (z = 82..90 & x = ±28) so 1F elevator entry (x = 0, z = 12..64) is 100% clear!
    vehicles.push(
      { id: `et-c1-${s}`, kind: 'double_decker', routeNumber: '观光1线', color: '#dc2626', speed: 9.2, waypoints: [[-115, 0.02, 84], [115, 0.02, 84]], initialProgress: 0.14 },
      { id: `et-c2-${s}`, kind: 'city_bus', routeNumber: '182路', color: '#0284c7', speed: 8.8, waypoints: [[115, 0.02, 91], [-115, 0.02, 91]], initialProgress: 0.48 },
      { id: `et-c3-${s}`, kind: 'taxi', color: '#facc15', speed: 12.2, waypoints: [[-115, 0.02, 84], [115, 0.02, 84]], initialProgress: 0.62 },
      { id: `et-c4-${s}`, kind: 'suv', color: pickColor(3), speed: 11.4, waypoints: [[115, 0.02, 91], [-115, 0.02, 91]], initialProgress: 0.22 },
      { id: `et-c5-${s}`, kind: 'sedan', color: pickColor(5), speed: 10.8, waypoints: [[-30, 0.02, -45], [-30, 0.02, 78]], initialProgress: 0.35 },
      { id: `et-c6-${s}`, kind: 'cargo_van', color: '#f8fafc', speed: 10.2, waypoints: [[30, 0.02, 78], [30, 0.02, -45]], initialProgress: 0.7 }
    );
    motorbikes.push(
      { id: `et-m1-${s}`, x: -24.5, y: 0.02, zStart: -28, zEnd: 74, speed: 13.0, bodyColor: '#ef4444', helmetColor: '#f8fafc', riderVariant: 'driver_man', outfitTint: '#1e293b', phase: 0.22 },
      { id: `et-m2-${s}`, x: 24.5, y: 0.02, zStart: 74, zEnd: -28, speed: 12.5, bodyColor: '#2563eb', helmetColor: '#facc15', riderVariant: 'casual_man2', outfitTint: '#334155', phase: 0.66 }
    );
    bicycles.push(
      { id: `et-b1-${s}`, x: -12.6, y: 0.02, zStart: 22, zEnd: 74, speed: 4.4, frameColor: '#0ea5e9', variant: 'casual_woman', outfitTint: '#bae6fd', phase: 0.2 },
      { id: `et-b2-${s}`, x: 12.6, y: 0.02, zStart: 74, zEnd: 22, speed: 4.3, frameColor: '#10b981', variant: 'driver_man', outfitTint: '#bbf7d0', phase: 0.58 }
    );
    const etPeds: Array<[number, number, number, number, number]> = [
      [-14.2, 0.16, 20, 72, 0.15],
      [-15.2, 0.16, 72, 20, 0.65],
      [14.2, 0.16, 20, 72, 0.32],
      [15.2, 0.16, 72, 20, 0.78]
    ];
    etPeds.forEach(([x, y, z0, z1, ph], i) => {
      pedestrians.push({
        id: `et-p-${s}-${i}`,
        role: 'sidewalk',
        start: [x, y, z0],
        end: [x, y, z1],
        speed: 1.15 + seeded(s, i) * 0.25,
        phase: ph,
        variant: pickVariant(i),
        outfitTint: pickOutfit(i)
      });
    });
  }

  // Global No-Go Zone Safety Filter across ALL 100 levels:
  // Ensure NO AI vehicle waypoint passes directly through the player's target ParkingSlot or TollGate queue!
  const [px, py, pz] = level.parkingSlot.position;
  const safeVehicles = vehicles.filter((v) => {
    for (const wp of v.waypoints) {
      if (Math.abs(wp[1] - py) < 2.5 && Math.hypot(wp[0] - px, wp[2] - pz) < 6.2) {
        return false;
      }
      for (const gate of level.tollGates) {
        const [gx, gy, gz] = gate.position;
        if (Math.abs(wp[1] - gy) < 2.5 && Math.hypot(wp[0] - gx, wp[2] - gz) < 5.5) {
          return false;
        }
      }
    }
    return true;
  });

  return { vehicles: safeVehicles, motorbikes, bicycles, pedestrians };
}
