import type { RoofDecoId, VehicleId } from './vehiclesConfig';

export type LevelTheme =
  | 'town'
  | 'intersection'
  | 'roundabout'
  | 'underground'
  | 'highway'
  | 'mountain'
  | 'multistory'
  | 'skyscraper'
  | 'elevator_tower';

export interface ElevatorTowerConfig {
  /** 总层数 (3 ~ 10) */
  totalFloors: number;
  /** 任务目标停车楼层 (3 ~ totalFloors) */
  targetFloor: number;
  /** 单层层高（默认 4.2m） */
  floorHeight: number;
}

export type ParkingType = 'diagonal' | 'parallel' | 'reverse';

export interface SpeedBumpConfig {
  id: string;
  position: [number, number, number];
  rotationY: number;
  width: number;
}

export interface TollGateConfig {
  id: string;
  mode: 'etc' | 'manual';
  position: [number, number, number];
  rotationY: number;
  fee: number;
  label: string;
}

export interface EnergyStationConfig {
  id: string;
  energyType: 'fuel' | 'electric';
  position: [number, number, number];
  rotationY: number;
  label: string;
}

export interface ServiceAreaConfig {
  id: string;
  position: [number, number, number];
  rotationY: number;
  label: string;
  compact?: boolean;
}

export interface TunnelConfig {
  id: string;
  name: string;
  kind: 'short' | 'long' | 'cluster_segment';
  centerX: number;
  zStart: number;
  zEnd: number;
  baseY: number;
  width: number;
  height: number;
  speedLimit: number;
}

export interface TrafficLightConfig {
  id: string;
  position: [number, number, number];
  rotationY: number;
  stopLineZ: number;
}

export interface AITrafficRoute {
  id: string;
  vehicleType: 'school_bus' | 'city_bus';
  routeNumber?: '182路' | '615路' | '校车';
  color: string;
  speed: number;
  waypoints: [number, number, number][];
  respectsTrafficLight?: boolean;
  stopWaypointIndex?: number;
}

export interface ParkingSlotConfig {
  position: [number, number, number];
  targetYaw: number;
  bayYaw: number;
  width: number;
  length: number;
  type: ParkingType;
  label: string;
}

export interface VoiceTriggerZone {
  id: string;
  position: [number, number, number];
  radius: number;
  text: string;
}

export interface CharityBalloonSpot {
  id: string;
  position: [number, number, number];
}

export interface LevelConfig {
  id: number;
  chapter: number;
  chapterName: string;
  title: string;
  subtitle: string;
  theme: LevelTheme;
  vehicleId: VehicleId;
  vehicleColor: string;
  defaultPaintId?: string;
  defaultRoofDeco?: RoofDecoId;
  spawnPosition: [number, number, number];
  spawnYaw: number;
  checkpoints: { position: [number, number, number]; yaw: number }[];
  parkingSlot: ParkingSlotConfig;
  parkingInstruction: string;
  introVoice: string;
  rewardCoins: number;
  initialFuel: number;
  initialEnergy: number;
  skyColor: string;
  fogColor: string;
  ambientIntensity: number;
  speedBumps: SpeedBumpConfig[];
  tollGates: TollGateConfig[];
  energyStations: EnergyStationConfig[];
  serviceAreas: ServiceAreaConfig[];
  trafficLights: TrafficLightConfig[];
  aiRoutes: AITrafficRoute[];
  voiceTriggers: VoiceTriggerZone[];
  charityBalloons: CharityBalloonSpot[];
  tunnels: TunnelConfig[];
  staticCameraPosition: [number, number, number];
  staticCameraLookAt: [number, number, number];
  minYBeforeRescue: number;
  /** 可选：多层智能汽车垂直电梯停车塔配置 */
  elevatorTower?: ElevatorTowerConfig;
}

export const TOTAL_LEVELS = 100;

export const CHAPTER_NAMES = [
  '第 1 章 · 洛圣都启程',
  '第 2 章 · 都市通勤挑战',
  '第 3 章 · 环岛与商业区',
  '第 4 章 · 地下车库特训',
  '第 5 章 · 城际高速疾驰',
  '第 6 章 · 山路弯道大师',
  '第 7 章 · 立体车库攀升',
  '第 8 章 · 摩天屋顶精英',
  '第 9 章 · 极速全能巡航',
  '第 10 章 · 终极车神殿堂'
];

const GTA_CAR_COLORS = [
  '#dc2626',
  '#2563eb',
  '#f8fafc',
  '#eab308',
  '#111827',
  '#ea580c',
  '#7c3aed',
  '#059669',
  '#0284c7',
  '#64748b'
];

const BASE_8_LEVELS: Omit<LevelConfig, 'chapter' | 'chapterName'>[] = [
  // ==================== 第 1 关：超长 520m 洛圣都林荫大道 + 短隧道 + 阳光实验小学 ====================
  {
    id: 1,
    title: '第 1 关 · 洛圣都林荫大道',
    subtitle: '520米长途林荫大道、景观短隧道、阳光实验小学与斜方停车',
    theme: 'town',
    vehicleId: 'sedan',
    vehicleColor: '#dc2626',
    spawnPosition: [2.8, 0.85, 226],
    spawnYaw: 0,
    checkpoints: [
      { position: [2.8, 0.85, 226], yaw: 0 },
      { position: [2.8, 0.85, 148], yaw: 0 },
      { position: [2.8, 0.85, 42], yaw: 0 },
      { position: [2.8, 0.85, -80], yaw: 0 },
      { position: [2.8, 0.85, -172], yaw: 0 }
    ],
    parkingSlot: {
      position: [6.8, 0.05, -214],
      bayYaw: -Math.PI / 4,
      targetYaw: -Math.PI / 4,
      width: 3.1,
      length: 5.5,
      type: 'diagonal',
      label: '林荫大道终点斜方车位'
    },
    parkingInstruction: '穿越景观短隧道与阳光实验小学，驶入终点 45° 斜方车位！',
    introVoice: '欢迎来到洛圣都林荫大道！道路前方会经过阳光实验小学、182路和615路公交车，注意减速慢行并停进终点车位！',
    rewardCoins: 40,
    initialFuel: 95,
    initialEnergy: 95,
    skyColor: '#87c5f5',
    fogColor: '#cfe7fa',
    ambientIntensity: 0.9,
    speedBumps: [
      { id: 'l1-bump-1', position: [0, 0.06, 178], rotationY: 0, width: 12 },
      { id: 'l1-bump-2', position: [0, 0.06, 36], rotationY: 0, width: 12 },
      { id: 'l1-bump-3', position: [0, 0.06, -120], rotationY: 0, width: 12 }
    ],
    tollGates: [],
    energyStations: [],
    serviceAreas: [],
    trafficLights: [],
    tunnels: [
      {
        id: 'l1-tun-1',
        name: '绿荫山丘隧道',
        kind: 'short',
        centerX: 0,
        zStart: 140,
        zEnd: 60,
        baseY: 0,
        width: 14.5,
        height: 7.4,
        speedLimit: 50
      }
    ],
    aiRoutes: [
      {
        id: 'l1-bus-182',
        vehicleType: 'city_bus',
        routeNumber: '182路',
        color: '#0284c7',
        speed: 8.5,
        waypoints: [
          [-3.4, 0.65, -238],
          [-3.4, 0.65, 238]
        ]
      },
      {
        id: 'l1-bus-615',
        vehicleType: 'city_bus',
        routeNumber: '615路',
        color: '#059669',
        speed: 9.0,
        waypoints: [
          [-3.4, 0.65, 30],
          [-3.4, 0.65, 238],
          [-3.4, 0.65, -238]
        ]
      },
      {
        id: 'l1-school-bus',
        vehicleType: 'school_bus',
        routeNumber: '校车',
        color: '#eab308',
        speed: 7.2,
        waypoints: [
          [2.8, 0.65, 160],
          [2.8, 0.65, -230]
        ]
      }
    ],
    voiceTriggers: [
      { id: 'l1-v1', position: [2.8, 0.5, 42], radius: 8, text: '前方经过阳光实验小学，注意校园区域减速礼让行人！' },
      { id: 'l1-v2', position: [2.8, 0.5, -196], radius: 9, text: '到达终点啦！向右打方向驶入 45 度斜方车位！' }
    ],
    charityBalloons: [
      { id: 'l1-b1', position: [2.8, 1.3, 185] },
      { id: 'l1-b2', position: [2.8, 1.3, -65] }
    ],
    staticCameraPosition: [18, 16, -200],
    staticCameraLookAt: [4, 0, -214],
    minYBeforeRescue: -5
  },

  // ==================== 第 2 关：超长 500m 市中心金融十字街 + 短隧道 + 红绿灯 ====================
  {
    id: 2,
    title: '第 2 关 · 市中心金融十字街',
    subtitle: '500米城市干道、快速短隧道、红绿灯读秒路口与侧方停车',
    theme: 'intersection',
    vehicleId: 'sedan',
    vehicleColor: '#2563eb',
    spawnPosition: [2.8, 0.85, 218],
    spawnYaw: 0,
    checkpoints: [
      { position: [2.8, 0.85, 218], yaw: 0 },
      { position: [2.8, 0.85, 68], yaw: 0 },
      { position: [2.8, 0.85, -75], yaw: 0 },
      { position: [2.8, 0.85, -170], yaw: 0 }
    ],
    parkingSlot: {
      position: [6.4, 0.05, -206],
      bayYaw: 0,
      targetYaw: 0,
      width: 2.95,
      length: 5.9,
      type: 'parallel',
      label: '市中心侧方车位'
    },
    parkingInstruction: '穿越短隧道与市中心读秒红绿灯路口，平行停入终点路边空位！',
    introVoice: '进入长途市中心金融大道！途经市第一中学和红绿灯路口，礼让 182 路与 615 路公交车，最后完成侧方停车！',
    rewardCoins: 50,
    initialFuel: 92,
    initialEnergy: 92,
    skyColor: '#87c5f5',
    fogColor: '#cfe7fa',
    ambientIntensity: 0.85,
    speedBumps: [
      { id: 'l2-bump-1', position: [2.8, 0.06, 56], rotationY: 0, width: 6.2 },
      { id: 'l2-bump-2', position: [2.8, 0.06, -110], rotationY: 0, width: 6.2 }
    ],
    tollGates: [],
    energyStations: [],
    serviceAreas: [],
    trafficLights: [{ id: 'l2-tl-1', position: [7.5, 0, 7.5], rotationY: 0, stopLineZ: 9.5 }],
    tunnels: [
      {
        id: 'l2-tun-1',
        name: '中城快速隧道',
        kind: 'short',
        centerX: 0,
        zStart: 155,
        zEnd: 80,
        baseY: 0,
        width: 15.0,
        height: 7.4,
        speedLimit: 50
      }
    ],
    aiRoutes: [
      {
        id: 'l2-bus-182',
        vehicleType: 'city_bus',
        routeNumber: '182路',
        color: '#0284c7',
        speed: 8.5,
        waypoints: [
          [-160, 0.65, 2.8],
          [160, 0.65, 2.8]
        ],
        respectsTrafficLight: false
      },
      {
        id: 'l2-bus-615',
        vehicleType: 'city_bus',
        routeNumber: '615路',
        color: '#059669',
        speed: 8.2,
        waypoints: [
          [-2.8, 0.65, -230],
          [-2.8, 0.65, 230]
        ],
        respectsTrafficLight: true,
        stopWaypointIndex: 0
      }
    ],
    voiceTriggers: [
      { id: 'l2-v1', position: [2.8, 0.5, 58], radius: 8, text: '右侧是市第一中学，校园路段请减速慢行！' },
      { id: 'l2-v2', position: [2.8, 0.5, 16], radius: 7, text: '红灯停绿灯行，注意观察红绿灯再通过路口！' }
    ],
    charityBalloons: [{ id: 'l2-b1', position: [2.8, 1.3, 175] }],
    staticCameraPosition: [18, 16, -194],
    staticCameraLookAt: [4, 0, -206],
    minYBeforeRescue: -5
  },

  // ==================== 第 3 关：超长 480m 商业广场大环岛 + 景观短隧道 ====================
  {
    id: 3,
    title: '第 3 关 · 商业广场大环岛',
    subtitle: '480米长途干道、景观短隧道、大环岛绕行与取卡停车',
    theme: 'roundabout',
    vehicleId: 'suv',
    vehicleColor: '#f8fafc',
    spawnPosition: [2.6, 0.85, 214],
    spawnYaw: 0,
    checkpoints: [
      { position: [2.6, 0.85, 214], yaw: 0 },
      { position: [2.6, 0.85, 60], yaw: 0 },
      { position: [14, 0.85, 0], yaw: 0 },
      { position: [2.6, 0.85, -110], yaw: 0 }
    ],
    parkingSlot: {
      position: [13.5, 0.05, -182],
      bayYaw: -Math.PI / 4,
      targetYaw: -Math.PI / 4,
      width: 3.3,
      length: 5.9,
      type: 'diagonal',
      label: '环岛商圈车位'
    },
    parkingInstruction: '穿越短隧道与星光学校，逆时针绕过环岛并取卡抬杆停入商圈！',
    introVoice: '驾驶豪华 SUV 沿长途大道出发，经过星光外国语学校与大环岛，在停车场入口取卡抬杆吧！',
    rewardCoins: 60,
    initialFuel: 90,
    initialEnergy: 90,
    skyColor: '#87c5f5',
    fogColor: '#cfe7fa',
    ambientIntensity: 0.9,
    speedBumps: [
      { id: 'l3-bump-1', position: [2.6, 0.06, 56], rotationY: 0, width: 6 },
      { id: 'l3-bump-2', position: [2.6, 0.06, -90], rotationY: 0, width: 6 }
    ],
    tollGates: [
      { id: 'l3-ticket-gate', mode: 'manual', position: [2.6, 0, -150], rotationY: 0, fee: 5, label: '商圈停车场自助取卡' }
    ],
    energyStations: [],
    serviceAreas: [],
    trafficLights: [],
    tunnels: [
      {
        id: 'l3-tun-1',
        name: '星光景观隧道',
        kind: 'short',
        centerX: 0,
        zStart: 155,
        zEnd: 85,
        baseY: 0,
        width: 14.5,
        height: 7.4,
        speedLimit: 50
      }
    ],
    aiRoutes: [
      {
        id: 'l3-ring-182',
        vehicleType: 'city_bus',
        routeNumber: '182路',
        color: '#0284c7',
        speed: 6.4,
        waypoints: [
          [12, 0.65, 0],
          [8.5, 0.65, -8.5],
          [0, 0.65, -12],
          [-8.5, 0.65, -8.5],
          [-12, 0.65, 0],
          [-8.5, 0.65, 8.5],
          [0, 0.65, 12],
          [8.5, 0.65, 8.5]
        ]
      },
      {
        id: 'l3-approach-615',
        vehicleType: 'city_bus',
        routeNumber: '615路',
        color: '#059669',
        speed: 8.5,
        waypoints: [
          [-3.2, 0.65, 22],
          [-3.2, 0.65, 224]
        ]
      }
    ],
    voiceTriggers: [
      { id: 'l3-v1', position: [2.6, 0.5, 58], radius: 8, text: '左侧是星光外国语学校，请注意控制车速！' },
      { id: 'l3-v2', position: [2.6, 0.5, 19], radius: 7, text: '前方进入商业大环岛，向右并入逆时针绕行！' }
    ],
    charityBalloons: [{ id: 'l3-b1', position: [12, 1.3, 0] }],
    staticCameraPosition: [22, 22, -168],
    staticCameraLookAt: [8, 0, -182],
    minYBeforeRescue: -5
  },

  // ==================== 第 4 关：460m 加长引道 + 短隧道 + 大型地下商业中心车库 ====================
  {
    id: 4,
    title: '第 4 关 · 地下商业中心车库',
    subtitle: '460米长引道、短隧道、下坡进超大地下车库、超充站与倒车入库',
    theme: 'underground',
    vehicleId: 'ev',
    vehicleColor: '#eab308',
    spawnPosition: [0, 4.85, 290],
    spawnYaw: 0,
    checkpoints: [
      { position: [0, 4.85, 290], yaw: 0 },
      { position: [0, 4.85, 120], yaw: 0 },
      { position: [0, 4.85, 36], yaw: 0 },
      { position: [0, 0.85, 4], yaw: 0 },
      { position: [0, 0.85, -56], yaw: 0 }
    ],
    parkingSlot: {
      position: [8.5, 0.05, -96],
      bayYaw: Math.PI / 2,
      targetYaw: Math.PI / 2,
      width: 3.1,
      length: 5.6,
      type: 'reverse',
      label: '地库深处倒车入库车位'
    },
    parkingInstruction: '沿超长城区引道穿过短隧道下坡入库，可先充电再完成倒车入库！',
    introVoice: '驾驶纯电轿跑沿长引道下坡进入超大地下商业车库，途经超充站后在深处完成倒车入库！',
    rewardCoins: 70,
    initialFuel: 52,
    initialEnergy: 90,
    skyColor: '#111827',
    fogColor: '#111827',
    ambientIntensity: 0.72,
    speedBumps: [
      { id: 'l4-bump-1', position: [0, 4.06, 62], rotationY: 0, width: 10 },
      { id: 'l4-bump-2', position: [0, 0.06, 4], rotationY: 0, width: 9 },
      { id: 'l4-bump-3', position: [0, 0.06, -54], rotationY: 0, width: 9 }
    ],
    tollGates: [],
    energyStations: [
      { id: 'l4-ev-charger', energyType: 'electric', position: [-8.5, 0, -48], rotationY: Math.PI / 2, label: '新能源超级快充站' }
    ],
    serviceAreas: [],
    trafficLights: [],
    tunnels: [
      {
        id: 'l4-tun-1',
        name: '商业中心引道隧道',
        kind: 'short',
        centerX: 0,
        zStart: 215,
        zEnd: 135,
        baseY: 4,
        width: 15.0,
        height: 7.2,
        speedLimit: 50
      }
    ],
    aiRoutes: [
      {
        id: 'l4-bus-182',
        vehicleType: 'city_bus',
        routeNumber: '182路',
        color: '#0284c7',
        speed: 8.5,
        waypoints: [
          [-3.8, 4.65, 34],
          [-3.8, 4.65, 300]
        ]
      }
    ],
    voiceTriggers: [
      { id: 'l4-v1', position: [0, 2.5, 22], radius: 7, text: '正在下坡进入地下车库，注意限高杆与缓坡！' }
    ],
    charityBalloons: [{ id: 'l4-b1', position: [0, 1.3, -24] }],
    staticCameraPosition: [-4, 14, -84],
    staticCameraLookAt: [6, 0, -96],
    minYBeforeRescue: -6
  },

  // ==================== 第 5 关：1200m 城际高速 + 连续三隧道群 + 80×55m 大型综合服务区 ====================
  {
    id: 5,
    title: '第 5 关 · 城际高速隧道群与服务区',
    subtitle: '1200米城际高速、三连隧道群、大型美食游乐服务区与侧方停车',
    theme: 'highway',
    vehicleId: 'suv',
    vehicleColor: '#111827',
    spawnPosition: [3.0, 0.85, 550],
    spawnYaw: 0,
    checkpoints: [
      { position: [3.0, 0.85, 550], yaw: 0 },
      { position: [3.0, 0.85, 310], yaw: 0 },
      { position: [3.0, 0.85, -85], yaw: 0 },
      { position: [14, 0.85, -352], yaw: 0 }
    ],
    parkingSlot: {
      position: [22, 0.05, -418],
      bayYaw: 0,
      targetYaw: 0,
      width: 3.15,
      length: 6.0,
      type: 'parallel',
      label: '大型综合服务区侧方车位'
    },
    parkingInstruction: '畅享 1200 米高速三连隧道群，进入大型服务区游玩用餐后完成侧方停车！',
    introVoice: '驶入 300 米超长城际高速公路！可以加速体验 120 公里极速，通过 ETC 通道后驶入前方服务区！',
    rewardCoins: 80,
    initialFuel: 88,
    initialEnergy: 48,
    skyColor: '#87c5f5',
    fogColor: '#cfe7fa',
    ambientIntensity: 0.92,
    speedBumps: [],
    tollGates: [
      { id: 'l5-etc-gate', mode: 'etc', position: [3.0, 0, 275], rotationY: 0, fee: 5, label: '高速 ETC 自动通道' }
    ],
    energyStations: [],
    serviceAreas: [
      { id: 'l5-service', position: [49, 0, -352], rotationY: 0, label: '阳光高速综合服务区' }
    ],
    trafficLights: [],
    tunnels: [
      {
        id: 'l5-tun-1',
        name: '云雾一号隧道',
        kind: 'cluster_segment',
        centerX: 0,
        zStart: 450,
        zEnd: 360,
        baseY: 0,
        width: 17.6,
        height: 8.0,
        speedLimit: 80
      },
      {
        id: 'l5-tun-2',
        name: '穿山二号长隧道',
        kind: 'long',
        centerX: 0,
        zStart: 220,
        zEnd: -40,
        baseY: 0,
        width: 17.6,
        height: 8.0,
        speedLimit: 80
      },
      {
        id: 'l5-tun-3',
        name: '海湾三号隧道',
        kind: 'cluster_segment',
        centerX: 0,
        zStart: -130,
        zEnd: -250,
        baseY: 0,
        width: 17.6,
        height: 8.0,
        speedLimit: 60
      }
    ],
    aiRoutes: [
      {
        id: 'l5-bus-615',
        vehicleType: 'city_bus',
        routeNumber: '615路',
        color: '#059669',
        speed: 15.0,
        waypoints: [
          [-3.6, 0.65, -560],
          [-3.6, 0.65, 560]
        ]
      },
      {
        id: 'l5-bus-182',
        vehicleType: 'city_bus',
        routeNumber: '182路',
        color: '#0284c7',
        speed: 13.5,
        waypoints: [
          [-3.6, 0.65, 60],
          [-3.6, 0.65, 560],
          [-3.6, 0.65, -560]
        ]
      }
    ],
    voiceTriggers: [
      { id: 'l5-v1', position: [3.0, 0.5, 296], radius: 10, text: '前方 ETC 自动通道，靠近自动扣费抬杆！' }
    ],
    charityBalloons: [
      { id: 'l5-b1', position: [3.0, 1.3, 495] },
      { id: 'l5-b2', position: [3.0, 1.3, -88] }
    ],
    staticCameraPosition: [36, 22, -396],
    staticCameraLookAt: [22, 0, -418],
    minYBeforeRescue: -5
  },

  // ==================== 第 6 关：700m 盘山隧道群观景公路 + 山谷小学 + 连续 S 弯 ====================
  {
    id: 6,
    title: '第 6 关 · 盘山隧道群观景公路',
    subtitle: '700米盘山长路、双连穿山隧道群、山谷小学与山顶观景台',
    theme: 'mountain',
    vehicleId: 'pickup',
    vehicleColor: '#ea580c',
    spawnPosition: [0, 0.85, 520],
    spawnYaw: 0,
    checkpoints: [
      { position: [0, 0.85, 520], yaw: 0 },
      { position: [0, 0.85, 330], yaw: 0 },
      { position: [0, 0.85, 52], yaw: 0 },
      { position: [12, 2.35, 16], yaw: 0.4 },
      { position: [-10, 4.45, -10], yaw: -0.4 },
      { position: [0, 6.65, -34], yaw: 0 }
    ],
    parkingSlot: {
      position: [6.8, 6.05, -46],
      bayYaw: -Math.PI / 4,
      targetYaw: -Math.PI / 4,
      width: 3.4,
      length: 6.4,
      type: 'diagonal',
      label: '山顶观景台车位'
    },
    parkingInstruction: '穿越盘山双隧道群，征服连续 S 弯并停进山顶观景台斜方车位！',
    introVoice: '驾驶重型皮卡从山谷大道出发，经过山谷希望小学后一路攀爬盘山 S 弯，直达山顶观景台！',
    rewardCoins: 90,
    initialFuel: 56,
    initialEnergy: 88,
    skyColor: '#87c5f5',
    fogColor: '#cfe7fa',
    ambientIntensity: 0.95,
    speedBumps: [
      { id: 'l6-bump-0', position: [0, 0.06, 56], rotationY: 0, width: 12 },
      { id: 'l6-bump-1', position: [0, 6.06, -34], rotationY: 0, width: 10 }
    ],
    tollGates: [],
    energyStations: [
      { id: 'l6-gas-station', energyType: 'fuel', position: [15.5, 2.0, 12], rotationY: 0, label: '半山腰云端加油站' }
    ],
    serviceAreas: [],
    trafficLights: [],
    tunnels: [
      {
        id: 'l6-tun-1',
        name: '翠岭一号短隧道',
        kind: 'cluster_segment',
        centerX: 0,
        zStart: 445,
        zEnd: 365,
        baseY: 0,
        width: 16.0,
        height: 7.6,
        speedLimit: 60
      },
      {
        id: 'l6-tun-2',
        name: '青松二号长隧道',
        kind: 'long',
        centerX: 0,
        zStart: 295,
        zEnd: 75,
        baseY: 0,
        width: 16.0,
        height: 7.6,
        speedLimit: 60
      }
    ],
    aiRoutes: [
      {
        id: 'l6-bus-615',
        vehicleType: 'city_bus',
        routeNumber: '615路',
        color: '#059669',
        speed: 9.0,
        waypoints: [
          [-3.8, 0.65, 42],
          [-3.8, 0.65, 520]
        ]
      }
    ],
    voiceTriggers: [
      { id: 'l6-v0', position: [0, 0.5, 58], radius: 8, text: '右侧是山谷希望小学，经过校园路段请慢行！' },
      { id: 'l6-v1', position: [10, 2.2, 16], radius: 8, text: '右侧是半山加油站，油量不足可以停靠加油！' }
    ],
    charityBalloons: [{ id: 'l6-b1', position: [0, 1.3, 330] }],
    staticCameraPosition: [18, 20, -34],
    staticCameraLookAt: [4, 6, -46],
    minYBeforeRescue: -5
  },

  // ==================== 第 7 关：460m 加长引道 + 城市短隧道 + 立体停车大楼 ====================
  {
    id: 7,
    title: '第 7 关 · 立体停车大楼',
    subtitle: '460米城区长大道、下穿短隧道、实验学校与立体爬坡入库',
    theme: 'multistory',
    vehicleId: 'sedan',
    vehicleColor: '#7c3aed',
    spawnPosition: [0, 0.85, 396],
    spawnYaw: 0,
    checkpoints: [
      { position: [0, 0.85, 396], yaw: 0 },
      { position: [0, 0.85, 160], yaw: 0 },
      { position: [0, 0.85, 28], yaw: 0 },
      { position: [15, 3.3, 6.5], yaw: 0 },
      { position: [2, 6.6, -16], yaw: Math.PI / 2 }
    ],
    parkingSlot: {
      position: [-10, 6.05, -16],
      bayYaw: -Math.PI / 2,
      targetYaw: -Math.PI / 2,
      width: 3.1,
      length: 5.6,
      type: 'reverse',
      label: '立体二层倒车车位'
    },
    parkingInstruction: '穿过城市短隧道驶入立体停车大楼，爬坡上二层完成倒车入库！',
    introVoice: '沿城区大道经过城市实验学校驶入立体停车大楼，爬上二层平台完成倒车入库！',
    rewardCoins: 100,
    initialFuel: 92,
    initialEnergy: 90,
    skyColor: '#87c5f5',
    fogColor: '#cfe7fa',
    ambientIntensity: 0.88,
    speedBumps: [
      { id: 'l7-bump-0', position: [0, 0.06, 94], rotationY: 0, width: 12 },
      { id: 'l7-bump-1', position: [0, 0.06, 38], rotationY: 0, width: 12 }
    ],
    tollGates: [],
    energyStations: [],
    serviceAreas: [],
    trafficLights: [],
    tunnels: [
      {
        id: 'l7-tun-1',
        name: '实验大道隧道',
        kind: 'short',
        centerX: 0,
        zStart: 285,
        zEnd: 200,
        baseY: 0,
        width: 16.5,
        height: 7.4,
        speedLimit: 50
      }
    ],
    aiRoutes: [
      {
        id: 'l7-bus-182',
        vehicleType: 'city_bus',
        routeNumber: '182路',
        color: '#0284c7',
        speed: 8.5,
        waypoints: [
          [-3.8, 0.65, 36],
          [-3.8, 0.65, 410]
        ]
      }
    ],
    voiceTriggers: [
      { id: 'l7-v1', position: [2, 6.5, -16], radius: 8, text: '到达二层停车平台，切换俯视视角轻松倒车入库！' }
    ],
    charityBalloons: [{ id: 'l7-b1', position: [0, 1.3, 150] }],
    staticCameraPosition: [6, 22, -4],
    staticCameraLookAt: [-8, 6, -16],
    minYBeforeRescue: -5
  },

  // ==================== 第 8 关：超长 700m 摩天空中大桥 + 云巅长隧道 + 顶层停机坪 ====================
  {
    id: 8,
    title: '第 8 关 · 摩天大楼顶层停机坪',
    subtitle: '700米高空玻璃大桥、云巅长隧道、天空取卡与屋顶入库',
    theme: 'skyscraper',
    vehicleId: 'pickup',
    vehicleColor: '#111827',
    defaultPaintId: 'police_livery',
    defaultRoofDeco: 'police_light',
    spawnPosition: [0, 12.85, 620],
    spawnYaw: 0,
    checkpoints: [
      { position: [0, 12.85, 620], yaw: 0 },
      { position: [0, 12.85, 200], yaw: 0 },
      { position: [0, 12.85, 48], yaw: 0 },
      { position: [0, 12.85, -18], yaw: 0 }
    ],
    parkingSlot: {
      position: [9.5, 12.05, -34],
      bayYaw: Math.PI / 2,
      targetYaw: Math.PI / 2,
      width: 3.4,
      length: 6.4,
      type: 'reverse',
      label: '摩天屋顶停机坪车位'
    },
    parkingInstruction: '飞驰 700 米空中玻璃大桥与云巅长隧道，在屋顶停机坪完成倒车入库！',
    introVoice: '驾驶警车皮卡驶上超长摩天空中大桥！加速俯瞰都市天际线，取卡过闸并在屋顶停机坪倒车入库！',
    rewardCoins: 150,
    initialFuel: 62,
    initialEnergy: 58,
    skyColor: '#f59e0b',
    fogColor: '#fde68a',
    ambientIntensity: 0.95,
    speedBumps: [
      { id: 'l8-bump-0', position: [0, 12.06, 120], rotationY: 0, width: 12 },
      { id: 'l8-bump-1', position: [0, 12.06, 48], rotationY: 0, width: 10 }
    ],
    tollGates: [
      { id: 'l8-sky-gate', mode: 'manual', position: [0, 12, 22], rotationY: 0, fee: 5, label: '天空通道取卡闸口' }
    ],
    energyStations: [
      { id: 'l8-sky-fuel', energyType: 'fuel', position: [-10.5, 12, -2], rotationY: Math.PI / 2, label: '云端能量加油站' }
    ],
    serviceAreas: [
      { id: 'l8-sky-service', position: [11, 12, -10], rotationY: 0, label: '空中观景美食厅', compact: true }
    ],
    trafficLights: [],
    tunnels: [
      {
        id: 'l8-tun-1',
        name: '云巅玻璃长隧道',
        kind: 'long',
        centerX: 0,
        zStart: 470,
        zEnd: 240,
        baseY: 12,
        width: 16.0,
        height: 7.6,
        speedLimit: 80
      }
    ],
    aiRoutes: [
      {
        id: 'l8-bus-615',
        vehicleType: 'city_bus',
        routeNumber: '615路',
        color: '#059669',
        speed: 13.0,
        waypoints: [
          [-4.2, 12.65, 34],
          [-4.2, 12.65, 620]
        ]
      }
    ],
    voiceTriggers: [
      { id: 'l8-v1', position: [0, 12.5, -24], radius: 8, text: '到达摩天大楼停机坪，稳稳完成倒车入库！' }
    ],
    charityBalloons: [{ id: 'l8-b1', position: [0, 13.4, 180] }],
    staticCameraPosition: [-6, 28, -22],
    staticCameraLookAt: [8, 12, -34],
    minYBeforeRescue: 5
  }
];

const THEME_TITLE_PREFIX: Record<LevelTheme, string[]> = {
  town: [
    '洛圣都林荫大道',
    '阳光实验小学街',
    '棕榈风情商业街',
    '滨海阳光林荫路',
    '梧桐社区慢行道',
    '文化公园景观路',
    '玫瑰广场休闲街',
    '音乐厅梧桐大道',
    '图书馆林荫长街',
    '城市花海景观道',
    '创意园艺术大道',
    '河畔慢行林荫路',
    '金秋银杏步行街'
  ],
  intersection: [
    '市一中金融十字街',
    '黄金大道核心枢纽',
    '中城地铁换乘干道',
    '中央广场灯控路口',
    '商务中心双轨大道',
    '科技馆十字交通口',
    '大剧院繁华交叉口',
    '国贸大厦中心路口',
    '市民中心红绿灯街',
    '银座商圈十字干线',
    '奥体大道主交叉口',
    '国际会展核心路口',
    '市政广场礼让路口'
  ],
  roundabout: [
    '星光学校大环岛',
    '胜利广场音乐转盘',
    '海湾中心喷泉环岛',
    '商业城巨型大转盘',
    '凯旋门景观环岛',
    '大学城中心大转盘',
    '时代广场花坛环岛',
    '港口大道灯塔转盘',
    '博览园雕塑大环岛',
    '天鹅湖畔观景转盘',
    '体育公园中心环岛',
    '新天地标志大转盘',
    '明珠广场双道环岛'
  ],
  underground: [
    '中央广场地下车库',
    '金融中心负二层库',
    '科技城超充地下库',
    '地铁商业换乘地库',
    '万象城地下停车场',
    '国际机场地下车库',
    '高端写字楼负一层',
    '会展中心超大地库',
    '体育中心地下车库',
    '高铁枢纽地下车库',
    '星级酒店专属地库',
    '城市综合体智控库',
    '总部基地地下车库'
  ],
  highway: [
    '跨海大桥高速干线',
    '城际海滨极速高速',
    '机场迎宾快速高架',
    '东环跨湾高速干道',
    '阳光海岸跨海大桥',
    '城南高架收费通道',
    '滨江长桥极速专线',
    '空港物流快速高速',
    '湾畔服务区高速路',
    '都市环线高架干线',
    '星海跨湾大桥通道',
    '新城际极速主干道',
    '黄金海岸跨海高速'
  ],
  mountain: [
    '希望小学盘山公路',
    '云端观景台盘山道',
    '翠岭连续发卡 S 弯',
    '山顶日落观景公路',
    '青松峡谷盘山险道',
    '竹海听风山腰公路',
    '红枫岭观景盘山路',
    '卧龙坡盘山观光道',
    '晨雾山谷曲折公路',
    '飞瀑观景台山道',
    '苍翠峰顶盘山长路',
    '星月山庄盘山专线',
    '天际线山脊观景路'
  ],
  multistory: [
    '实验校立体停车楼',
    '云顶双层立体车楼',
    '商业综合体停车楼',
    '智能双层立体车库',
    '购物中心空中车楼',
    '科技园区立体车库',
    '医院东区立体车楼',
    '高铁南站立体车库',
    '国际广场双层车楼',
    '金融街空中停车楼',
    '体育馆立体停车楼',
    '传媒大厦立体车库',
    '市民广场双层车楼'
  ],
  skyscraper: [
    '梅兹银行顶层停机坪',
    '帝国大厦云端停机坪',
    '天际线摩天空中大桥',
    '金融塔百米空中平台',
    '环球中心高空停机坪',
    '双子塔玻璃空中连廊',
    '星河大厦顶层观景坪',
    '钻石塔云巅空中车位',
    '都市之巅百米天桥',
    '未来大厦顶层停机坪',
    '摩天湾空中玻璃大桥',
    '云海国际顶层平台',
    '冠军之巅云端停机坪'
  ],
  elevator_tower: [
    '阳光智能电梯车库',
    '商业城垂直停车塔',
    '星光玻璃电梯车库',
    '中心广场升降停车塔',
    '金融港空中电梯车库',
    '翡翠湾智能停车塔',
    '科技城垂直升降车库',
    '云端垂直电梯车库',
    '银河全景电梯停车塔',
    '摩天智能升降停车塔',
    '滨海观景电梯车库',
    '时代塔云端停车库',
    '天际线智能电梯塔',
    '冠军之巅摩天电梯塔'
  ]
};

const THEME_SUBTITLE_TEMPLATES: Record<LevelTheme, string[]> = {
  town: [
    '途经校园减速带与绿道骑手，稳健切入林荫街边车位',
    '避让 182 路与 615 路公交车流，顺畅完成街头精准停靠',
    '穿越热闹商业林荫大道，注意人行道行人与非机动车礼让',
    '长距阳光林荫路段巡航，平稳减速精准停入发光车位框'
  ],
  intersection: [
    '严守中心路口红绿灯，礼让斑马线行人后平稳完成停靠',
    '穿越繁忙金融十字交叉口，精准把控车距完成城区入库',
    '红灯停绿灯行安全通过灯控枢纽，顺畅驶入街角目标位',
    '面对 182 路/615 路公交与摩托交汇，沉稳操控完成停车'
  ],
  roundabout: [
    '逆时针顺畅绕行中心大环岛，找准出口切入商场停车场',
    '贴合环岛地面导向箭头礼让公交，出环后精准完成入库',
    '环绕景观喷泉转盘平稳转向，把控车速驶向发光停车位',
    '长途引道接驳巨型都市转盘，丝滑出岛完成高难度停靠'
  ],
  underground: [
    '沿城市引道顺缓坡驶入地下车库，避开立柱精准倒车入库',
    '下坡进入灯光通明的负二层车库，结合倒车影像稳稳停靠',
    '穿越自动抬杆入口与承重柱阵，优雅完成地下车位泊车',
    '平稳驶下地下车库通道，挂 R 挡精准对齐荧光停车标线'
  ],
  highway: [
    '通过高速 ETC / 人工收费站，驰骋 120 km/h 停入服务区',
    '跨海高速长距离畅行，进站补给后精准停入高速服务区车位',
    '平稳通过高速龙门架与收费栏杆，安全变道驶入服务区泊位',
    '体验高速极速巡航与减速进站，在餐厅外侧完成精准停车'
  ],
  mountain: [
    '征服连续盘山 S 弯与山腰缓坡，登顶观景台完成平稳泊车',
    '稳控油门与方向盘穿越盘山弯道，在山顶平台精准入库',
    '经过山谷校园后开启盘山攀爬，沿护栏稳稳驶向山顶车位',
    '挑战多段曲折盘山公路与坡道起伏，登顶完成终极停靠'
  ],
  multistory: [
    '右转对准 10 米宽幅缓坡丝滑登顶二层，完成高空倒车入库',
    '驶入立体停车楼一层后沿指示上坡，在二层平台精准泊车',
    '经过实验学校进入双层车楼，平稳爬坡上二层完成标准入库',
    '沿立体车库缓坡顺畅攀升至二层甲板，贴合标线稳稳停好'
  ],
  skyscraper: [
    '驰骋百米玻璃护栏摩天空中大桥，在顶层停机坪精准入库',
    '穿越云端高空连廊避让 615 路专线，稳稳停入停机坪车位',
    '高空俯瞰全城天际线，在摩天大楼顶层完成冠军级倒车泊车',
    '在落日余晖中跨越摩天空中大桥，精准泊入云端停机坪绿框'
  ],
  elevator_tower: [
    '驶入 1F 智能汽车电梯直达高空楼层，开出轿厢精准泊车',
    '乘透明玻璃垂直汽车电梯饱览城市全景，抵达目标层稳稳入库',
    '按下正确楼层按钮平稳爬升，在高空安全护栏停车平台完成入库',
    '挑战摩天多层垂直电梯停车塔，安全驶出轿厢停进发光绿框'
  ]
};

interface ElevatorLevelSpec {
  totalFloors: number;
  targetFloor: number;
  parkingType: ParkingType;
  towerName: string;
}

/** 精选替换全 100 关中 14 个重复度较高的普通道路停车关卡，升级为 3~10 层【高空垂直电梯停车塔】主题玩法 */
const ELEVATOR_TOWER_LEVELS: Record<number, ElevatorLevelSpec> = {
  12: { totalFloors: 3, targetFloor: 3, parkingType: 'reverse', towerName: '阳光 3 层智能电梯车库' },
  16: { totalFloors: 4, targetFloor: 3, parkingType: 'diagonal', towerName: '商业城 4 层垂直停车塔' },
  19: { totalFloors: 4, targetFloor: 4, parkingType: 'parallel', towerName: '星光 4 层玻璃电梯车库' },
  26: { totalFloors: 5, targetFloor: 5, parkingType: 'reverse', towerName: '中心广场 5 层升降停车塔' },
  34: { totalFloors: 6, targetFloor: 5, parkingType: 'diagonal', towerName: '金融港 6 层空中电梯车库' },
  42: { totalFloors: 7, targetFloor: 6, parkingType: 'parallel', towerName: '翡翠湾 7 层智能停车塔' },
  47: { totalFloors: 7, targetFloor: 7, parkingType: 'reverse', towerName: '科技城 7 层垂直升降车库' },
  51: { totalFloors: 8, targetFloor: 8, parkingType: 'diagonal', towerName: '云端 8 层垂直电梯车库' },
  59: { totalFloors: 9, targetFloor: 8, parkingType: 'parallel', towerName: '银河 9 层全景电梯停车塔' },
  68: { totalFloors: 10, targetFloor: 9, parkingType: 'reverse', towerName: '摩天 10 层智能升降停车塔' },
  76: { totalFloors: 6, targetFloor: 6, parkingType: 'diagonal', towerName: '滨海 6 层观景电梯车库' },
  84: { totalFloors: 8, targetFloor: 7, parkingType: 'parallel', towerName: '时代塔 8 层云端停车库' },
  91: { totalFloors: 9, targetFloor: 9, parkingType: 'reverse', towerName: '天际线 9 层智能电梯塔' },
  97: { totalFloors: 10, targetFloor: 10, parkingType: 'reverse', towerName: '冠军之巅 10 层摩天电梯塔' }
};

export const ELEVATOR_FLOOR_HEIGHT = 4.2;

const VEHICLE_ORDER: VehicleId[] = ['sedan', 'suv', 'ev', 'pickup'];

function build100Levels(): LevelConfig[] {
  const result: LevelConfig[] = [];

  for (let id = 1; id <= TOTAL_LEVELS; id++) {
    const chapter = Math.ceil(id / 10);
    const chapterName = CHAPTER_NAMES[chapter - 1];

    if (id <= 8) {
      result.push({
        ...BASE_8_LEVELS[id - 1],
        chapter,
        chapterName
      });
      continue;
    }

    // ==================== 14 个精选升级关卡：3~10 层【高空垂直电梯停车塔】 ====================
    const elevSpec = ELEVATOR_TOWER_LEVELS[id];
    if (elevSpec) {
      const variant = Math.floor((id - 1) / 8);
      const vehicleId = VEHICLE_ORDER[(id + variant) % VEHICLE_ORDER.length];
      const isPoliceSpecial = id % 10 === 0 || id % 12 === 0;
      const vehicleColor = isPoliceSpecial
        ? '#111827'
        : GTA_CAR_COLORS[(id * 3 + variant) % GTA_CAR_COLORS.length];
      const targetY = (elevSpec.targetFloor - 1) * ELEVATOR_FLOOR_HEIGHT;
      const rewardCoins = Math.round(50 + ((id - 1) / (TOTAL_LEVELS - 1)) * 270);

      let elevParkingSlot: ParkingSlotConfig;
      if (elevSpec.parkingType === 'reverse') {
        elevParkingSlot = {
          position: [1.5, targetY + 0.05, -17.5],
          bayYaw: 0,
          targetYaw: 0,
          width: 3.15,
          length: 5.7,
          type: 'reverse',
          label: `${elevSpec.targetFloor}F 空中倒车入库位`
        };
      } else if (elevSpec.parkingType === 'diagonal') {
        elevParkingSlot = {
          position: [3.2, targetY + 0.05, -11.5],
          bayYaw: -Math.PI / 4,
          targetYaw: -Math.PI / 4,
          width: 3.15,
          length: 5.65,
          type: 'diagonal',
          label: `${elevSpec.targetFloor}F 空中斜方位车位`
        };
      } else {
        elevParkingSlot = {
          position: [-2.5, targetY + 0.05, -19.5],
          bayYaw: Math.PI / 2,
          targetYaw: Math.PI / 2,
          width: 3.05,
          length: 5.9,
          type: 'parallel',
          label: `${elevSpec.targetFloor}F 空中侧方车位`
        };
      }

      const modeTag =
        elevSpec.parkingType === 'reverse'
          ? '倒车入库'
          : elevSpec.parkingType === 'parallel'
            ? '侧方停车'
            : '斜方位停车';

      result.push({
        id,
        chapter,
        chapterName,
        title: `第 ${id} 关 · ${elevSpec.towerName}`,
        subtitle: `乘垂直电梯前往 ${elevSpec.targetFloor}F（共 ${elevSpec.totalFloors} 层）高空平台完成${modeTag}`,
        theme: 'elevator_tower',
        vehicleId,
        vehicleColor,
        defaultPaintId: isPoliceSpecial ? 'police_livery' : undefined,
        defaultRoofDeco: isPoliceSpecial ? 'police_light' : 'none',
        spawnPosition: [0, 0.85, 360],
        spawnYaw: 0,
        checkpoints: [
          { position: [0, 0.85, 360], yaw: 0 },
          { position: [0, 0.85, 130], yaw: 0 },
          { position: [0, targetY + 0.85, 3.0], yaw: 0 }
        ],
        parkingSlot: elevParkingSlot,
        parkingInstruction: `穿过云塔短隧道驶入 1F 汽车电梯，按键升至 ${elevSpec.targetFloor}F 空中停车场完成${modeTag}！`,
        introVoice: `出发吧！请开进前方汽车电梯！`,
        rewardCoins,
        initialFuel: 95,
        initialEnergy: 95,
        skyColor: '#7ec4f6',
        fogColor: '#cfe4f7',
        ambientIntensity: 0.92,
        speedBumps: [{ id: `l${id}-bump-0`, position: [0, 0.06, 62], rotationY: 0, width: 12 }],
        tollGates: [],
        energyStations: [],
        serviceAreas: [],
        trafficLights: [],
        tunnels: [
          {
            id: `l${id}-tun-0`,
            name: '云塔景观隧道',
            kind: 'short',
            centerX: 0,
            zStart: 260,
            zEnd: 180,
            baseY: 0,
            width: 16.0,
            height: 7.4,
            speedLimit: 50
          }
        ],
        aiRoutes: [],
        voiceTriggers: [],
        charityBalloons: [
          { id: `l${id}-balloon-0`, position: [0, 1.3, 120] },
          { id: `l${id}-balloon-1`, position: [0, targetY + 1.3, -2] }
        ],
        staticCameraPosition: [26, targetY + 18, 12],
        staticCameraLookAt: [0, targetY + 1, -10],
        minYBeforeRescue: -5,
        elevatorTower: {
          totalFloors: elevSpec.totalFloors,
          targetFloor: elevSpec.targetFloor,
          floorHeight: ELEVATOR_FLOOR_HEIGHT
        }
      });
      continue;
    }

    const templateIndex = (id - 1) % 8;
    const base = BASE_8_LEVELS[templateIndex];
    const variant = Math.floor((id - 1) / 8);

    const vehicleId = VEHICLE_ORDER[(id + variant) % VEHICLE_ORDER.length];
    const isPoliceSpecial = id % 10 === 0 || id % 12 === 0;
    const vehicleColor = isPoliceSpecial
      ? '#111827'
      : GTA_CAR_COLORS[(id * 3 + variant) % GTA_CAR_COLORS.length];

    const difficultyFactor = Math.min(1, (id - 1) / 99);
    const widthShrink = difficultyFactor * 0.22;
    const lenShrink = difficultyFactor * 0.18;

    let parkingSlot: ParkingSlotConfig = {
      ...base.parkingSlot,
      width: Math.max(2.85, Number((base.parkingSlot.width - widthShrink).toFixed(2))),
      length: Math.max(5.45, Number((base.parkingSlot.length - lenShrink).toFixed(2))),
      label: `第 ${id} 关专属车位 P${id}`
    };

    if (base.theme === 'town' && variant % 2 === 1) {
      parkingSlot = {
        ...parkingSlot,
        position: [7.6, 0.05, -214],
        bayYaw: Math.PI / 2,
        targetYaw: Math.PI / 2,
        type: 'reverse'
      };
    } else if (base.theme === 'underground' && variant % 2 === 1) {
      parkingSlot = {
        ...parkingSlot,
        position: [-8.5, 0.05, -96],
        bayYaw: -Math.PI / 2,
        targetYaw: -Math.PI / 2,
        type: 'reverse'
      };
    } else if (base.theme === 'skyscraper' && variant % 2 === 1) {
      parkingSlot = {
        ...parkingSlot,
        position: [-9.5, 12.05, -26],
        bayYaw: 0,
        targetYaw: 0,
        type: 'parallel'
      };
    } else if (base.theme === 'multistory' && variant % 2 === 1) {
      parkingSlot = {
        ...parkingSlot,
        position: [6.5, 6.05, -18],
        bayYaw: -Math.PI / 4,
        targetYaw: -Math.PI / 4,
        type: 'diagonal'
      };
    }

    const typeInstruction =
      parkingSlot.type === 'reverse'
        ? '倒车入库：挂 R 挡看倒车影像，把车尾稳稳倒进绿框！'
        : parkingSlot.type === 'parallel'
          ? '侧方停车：平行路缘石驶入车位，角度偏差 < 10°！'
          : '斜方位停车：顺着 45° 斜线精准驶入发光绿框停稳！';

    const namesForTheme = THEME_TITLE_PREFIX[base.theme];
    const placeName = namesForTheme[variant % namesForTheme.length];
    const subtitlesForTheme = THEME_SUBTITLE_TEMPLATES[base.theme];
    const richSubtitle = subtitlesForTheme[(variant + id) % subtitlesForTheme.length];

    const aiSpeedBoost = 1 + difficultyFactor * 0.65;
    const aiRoutes = base.aiRoutes.map((r, rIdx) => ({
      ...r,
      id: `l${id}-ai-${rIdx}`,
      speed: Number((r.speed * aiSpeedBoost).toFixed(1))
    }));

    const tollGates = base.tollGates.map((g, gi) => ({
      ...g,
      id: `l${id}-gate-${gi}`,
      mode: (variant % 2 === 0 ? g.mode : g.mode === 'etc' ? 'manual' : 'etc') as 'etc' | 'manual'
    }));

    const energyStations = base.energyStations.map((st, si) => ({
      ...st,
      id: `l${id}-energy-${si}`,
      energyType: vehicleId === 'ev' ? ('electric' as const) : ('fuel' as const)
    }));

    const serviceAreas = base.serviceAreas.map((sa, si) => ({
      ...sa,
      id: `l${id}-sa-${si}`
    }));

    const speedBumps = base.speedBumps.map((sb, bi) => ({
      ...sb,
      id: `l${id}-bump-${bi}`
    }));

    const trafficLights = base.trafficLights.map((tl, ti) => ({
      ...tl,
      id: `l${id}-tl-${ti}`
    }));

    const charityBalloons = base.charityBalloons.map((b, bi) => ({
      ...b,
      id: `l${id}-balloon-${bi}`
    }));

    const tunnels = base.tunnels.map((t, ti) => ({
      ...t,
      id: `l${id}-tun-${ti}`
    }));

    const modeTag =
      parkingSlot.type === 'reverse'
        ? '倒车入库'
        : parkingSlot.type === 'parallel'
          ? '侧方停车'
          : '斜方位停车';

    const rewardCoins = Math.round(40 + ((id - 1) / (TOTAL_LEVELS - 1)) * 260);

    result.push({
      ...base,
      id,
      chapter,
      chapterName,
      title: `第 ${id} 关 · ${placeName}`,
      subtitle: `${isPoliceSpecial ? 'LSPD 特勤巡逻 · ' : ''}${richSubtitle}`,
      vehicleId,
      vehicleColor,
      defaultPaintId: isPoliceSpecial ? 'police_livery' : undefined,
      defaultRoofDeco: isPoliceSpecial ? 'police_light' : 'none',
      parkingSlot,
      parkingInstruction: typeInstruction,
      introVoice: `欢迎挑战第 ${id} 关，${placeName}！本次任务是${modeTag}，祝你安全平稳入库！`,
      rewardCoins,
      initialFuel: energyStations.length > 0 ? 58 : 95,
      initialEnergy: serviceAreas.length > 0 ? 52 : 95,
      speedBumps,
      tollGates,
      energyStations,
      serviceAreas,
      trafficLights,
      aiRoutes,
      voiceTriggers: base.voiceTriggers.map((vt, vi) => ({
        ...vt,
        id: `l${id}-vt-${vi}`
      })),
      charityBalloons,
      tunnels
    });
  }

  return result;
}

export const LEVELS_CONFIG: LevelConfig[] = build100Levels();

export function getLevelById(id: number): LevelConfig {
  return LEVELS_CONFIG.find((l) => l.id === id) ?? LEVELS_CONFIG[0];
}
