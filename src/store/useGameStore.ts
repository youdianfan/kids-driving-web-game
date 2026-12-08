import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { drawNextAlphabetPair, type AlphabetLetter } from '../config/alphabetConfig';
import { getLevelById, TOTAL_LEVELS } from '../config/levelsConfig';
import type { DashToyId, RoofDecoId, VehicleId } from '../config/vehiclesConfig';
import { stopAllAudioAndReset } from '../utils/AudioManager';
import { preloadLevelAssets } from '../utils/preloadAssets';
import { vehicleRuntime } from '../utils/vehicleRuntime';

export type GearMode = 'P' | 'D' | 'R';
export type HeadlightMode = 'off' | 'low' | 'high';
export type SpeedLimitMode = 'slow' | 'normal' | 'fast';
export type PlayerControlMode = 'driving' | 'walking';

export interface SpeedLimitSpec {
  id: SpeedLimitMode;
  label: string;
  shortLabel: string;
  mobileLabel: string;
  maxKmh: number;
  reverseMaxKmh: number;
  accelMult: number;
  dialMax: number;
  topCol: string;
  botCol: string;
  borderCol: string;
  glowCol: string;
  accentText: string;
}

export const SPEED_LIMIT_CONFIGS: Record<SpeedLimitMode, SpeedLimitSpec> = {
  slow: {
    id: 'slow',
    label: '宝宝慢速',
    shortLabel: '慢速 30',
    mobileLabel: '慢30',
    maxKmh: 30,
    reverseMaxKmh: 15,
    accelMult: 0.62,
    dialMax: 40,
    topCol: '#059669',
    botCol: '#064e3b',
    borderCol: '#6ee7b7',
    glowCol: 'rgba(16, 185, 129, 0.5)',
    accentText: '#a7f3d0'
  },
  normal: {
    id: 'normal',
    label: '标准巡航',
    shortLabel: '标准 55',
    mobileLabel: '标55',
    maxKmh: 55,
    reverseMaxKmh: 22,
    accelMult: 0.82,
    dialMax: 60,
    topCol: '#0284c7',
    botCol: '#0c4a6e',
    borderCol: '#7dd3fc',
    glowCol: 'rgba(56, 189, 248, 0.45)',
    accentText: '#e0f2fe'
  },
  fast: {
    id: 'fast',
    label: '极速模式',
    shortLabel: '极速 100',
    mobileLabel: '极100',
    maxKmh: 100,
    reverseMaxKmh: 30,
    accelMult: 1.12,
    dialMax: 120,
    topCol: '#ea580c',
    botCol: '#9a3412',
    borderCol: '#fdba74',
    glowCol: 'rgba(249, 115, 22, 0.55)',
    accentText: '#ffedd5'
  }
};
export type CameraMode = 'follow' | 'static' | 'topdown' | 'cockpit';
export type CameraZoomPreset = 'close' | 'normal' | 'overview';
export type ParkingStatus = 'red' | 'yellow' | 'green';
export type ServiceAreaPhase = 'idle' | 'walking_in' | 'inside' | 'eating' | 'walking_out';
export type ServiceAreaZone = 'food_court' | 'supermarket' | 'playground';
export type ElevatorPhase = 'idle' | 'waiting_entry' | 'selecting_floor' | 'moving' | 'arrived';
export type WeatherType = 'sunny' | 'sunset' | 'light_rain' | 'heavy_rain' | 'snowy' | 'foggy';

export const WEATHER_CYCLE_ORDER: WeatherType[] = [
  'sunny',
  'sunset',
  'light_rain',
  'heavy_rain',
  'snowy',
  'foggy'
];

function pickRandomWeatherForLevel(levelTheme: string): WeatherType {
  if (levelTheme === 'underground') return 'sunny';
  const pool: WeatherType[] = ['sunny', 'sunny', 'sunset', 'light_rain', 'heavy_rain', 'snowy', 'foggy'];
  return pool[Math.floor(Math.random() * pool.length)];
}

export type ActiveInteraction =
  | null
  | { type: 'toll_manual'; gateId: string; fee: number; label: string }
  | { type: 'energy_station'; stationId: string; energyType: 'fuel' | 'electric'; label: string }
  | { type: 'service_area'; areaId: string; label: string; zone?: ServiceAreaZone };

const ALL_100_LEVELS = Array.from({ length: TOTAL_LEVELS }, (_, i) => i + 1);

interface GameState {
  // Persisted progression & audio preferences
  coins: number;
  unlockedLevels: number[];
  completedLevels: number[];
  selectedVehicle: VehicleId | null;
  selectedPaint: string;
  selectedRoofDeco: RoofDecoId;
  ownedDashToys: DashToyId[];
  selectedDashToy: DashToyId;
  kidsAssistMode: boolean;
  isLearningModeEnabled: boolean;
  speedLimitMode: SpeedLimitMode;
  voiceEnabled: boolean;
  sfxEnabled: boolean;

  // Ephemeral session state
  screen: 'menu' | 'playing';
  isLevelLoading: boolean;
  levelSceneReady: boolean;
  alphabetChallengeActive: boolean;
  currentAlphabetPair: [AlphabetLetter, AlphabetLetter];
  playerControlMode: PlayerControlMode;
  currentLevelId: number;
  gear: GearMode;
  speedKmh: number;
  steering: number;
  throttle: number;
  brake: number;
  cruiseControl: boolean;
  wipersActive: boolean;
  headlightMode: HeadlightMode;
  turboBoostUntil: number;
  turnSignal: 'off' | 'left' | 'right' | 'hazard';
  cameraMode: CameraMode;
  cameraZoomClose: boolean;
  cameraZoomPreset: CameraZoomPreset;
  cameraZoomPresetNonce: number;
  rearViewOpen: boolean;
  rearViewExpanded: boolean;
  rearViewManualOverride: boolean;
  radarDistances: [number, number, number];
  fuel: number;
  energy: number;
  parkingStatus: ParkingStatus;
  parkingHoldProgress: number;
  parkingHint: string;
  levelCompleted: boolean;
  lastRewardCoins: number;
  craneRescueActive: boolean;
  craneRescueNonce: number;
  levelResetNonce: number;
  activeInteraction: ActiveInteraction;
  tollGatesOpened: Record<string, boolean>;
  serviceAreaPhase: ServiceAreaPhase;
  serviceAreaFoodItem: string | null;
  trafficLightState: 'green' | 'yellow' | 'red';
  trafficLightCountdown: number;
  lastVoiceText: string;
  toastMessage: string | null;
  collectedBalloons: Record<string, boolean>;
  // Multi-floor Car Elevator Tower live state
  elevatorPhase: ElevatorPhase;
  elevatorCurrentFloor: number;
  elevatorTargetFloor: number;
  elevatorTotalFloors: number;
  elevatorSelectedFloor: number | null;
  elevatorWrongFloor: number | null;
  elevatorWrongAt: number;
  // Dynamic weather state (randomized per level, switchable anytime via HUD)
  weather: WeatherType;

  // Actions
  startLevel: (levelId: number) => void;
  restartLevel: () => void;
  goToMenu: () => void;
  resetVehicleState: (defaultHeadlight?: HeadlightMode) => void;
  setLevelSceneReady: (ready: boolean) => void;
  finishLevelLoading: () => void;
  exitVehicle: () => void;
  enterVehicle: () => void;
  setGear: (gear: GearMode) => void;
  setDrivingInputs: (partial: { steering?: number; throttle?: number; brake?: number }) => void;
  setSpeedKmh: (speed: number) => void;
  toggleCruiseControl: () => void;
  setCruiseControl: (val: boolean) => void;
  toggleWipers: () => void;
  cycleHeadlightMode: () => void;
  setHeadlightMode: (mode: HeadlightMode) => void;
  activateTurboBoost: (seconds: number) => void;
  setTurnSignal: (signal: 'off' | 'left' | 'right' | 'hazard') => void;
  cycleCameraMode: () => void;
  setCameraMode: (mode: CameraMode) => void;
  toggleCameraZoom: () => void;
  resetCameraView: () => void;
  toggleRearView: () => void;
  toggleRearViewExpanded: () => void;
  setRadarDistances: (d: [number, number, number]) => void;
  drainFuel: (amount: number) => void;
  refillFuel: (amount: number) => void;
  drainEnergy: (amount: number) => void;
  refillEnergy: (amount: number) => void;
  addCoins: (amount: number) => void;
  spendCoins: (amount: number) => boolean;
  setParkingProgress: (status: ParkingStatus, progress: number, hint: string) => void;
  completeCurrentLevel: () => void;
  triggerCraneRescue: () => void;
  setCraneRescueActive: (active: boolean) => void;
  setActiveInteraction: (interaction: ActiveInteraction) => void;
  openTollGate: (gateId: string) => void;
  setServiceAreaPhase: (phase: ServiceAreaPhase, foodItem?: string | null) => void;
  setTrafficLightState: (state: 'green' | 'yellow' | 'red', countdown?: number) => void;
  setLastVoiceText: (text: string) => void;
  showToast: (msg: string) => void;
  collectBalloon: (id: string, bonus?: number) => void;
  buyOrSelectDashToy: (id: DashToyId, price: number) => boolean;
  setKidsAssistMode: (val: boolean) => void;
  setLearningModeEnabled: (val: boolean) => void;
  toggleLearningMode: () => void;
  cycleSpeedLimitMode: () => void;
  setSpeedLimitMode: (mode: SpeedLimitMode) => void;
  completeAlphabetChallenge: (bonusCoins?: number) => void;
  setVoiceEnabled: (val: boolean) => void;
  setSfxEnabled: (val: boolean) => void;
  setElevatorState: (partial: {
    phase?: ElevatorPhase;
    currentFloor?: number;
    targetFloor?: number;
    totalFloors?: number;
    selectedFloor?: number | null;
  }) => void;
  selectElevatorFloor: (floor: number) => void;
  markElevatorWrongFloor: (floor: number) => void;
  setWeather: (weather: WeatherType) => void;
  cycleWeather: () => void;
}

let toastTimer: ReturnType<typeof setTimeout> | null = null;

export const useGameStore = create<GameState>()(
  persist(
    (set, get) => ({
      coins: 100,
      unlockedLevels: ALL_100_LEVELS,
      completedLevels: [],
      selectedVehicle: null,
      selectedPaint: 'level_default',
      selectedRoofDeco: 'none',
      ownedDashToys: ['none'],
      selectedDashToy: 'none',
      kidsAssistMode: true,
      isLearningModeEnabled: true,
      speedLimitMode: 'normal',
      voiceEnabled: true,
      sfxEnabled: true,

      screen: 'menu',
      isLevelLoading: false,
      levelSceneReady: false,
      alphabetChallengeActive: false,
      currentAlphabetPair: ['A', 'B'],
      playerControlMode: 'driving',
      currentLevelId: 1,
      gear: 'D',
      speedKmh: 0,
      steering: 0,
      throttle: 0,
      brake: 0,
      cruiseControl: false,
      wipersActive: false,
      headlightMode: 'off',
      turboBoostUntil: 0,
      turnSignal: 'off',
      cameraMode: 'follow',
      cameraZoomClose: false,
      cameraZoomPreset: 'normal',
      cameraZoomPresetNonce: 0,
      rearViewOpen: false,
      rearViewExpanded: false,
      rearViewManualOverride: false,
      radarDistances: [99, 99, 99],
      fuel: 95,
      energy: 95,
      parkingStatus: 'red',
      parkingHoldProgress: 0,
      parkingHint: '沿着道路前往发光停车位',
      levelCompleted: false,
      lastRewardCoins: 0,
      craneRescueActive: false,
      craneRescueNonce: 0,
      levelResetNonce: 0,
      activeInteraction: null,
      tollGatesOpened: {},
      serviceAreaPhase: 'idle',
      serviceAreaFoodItem: null,
      trafficLightState: 'green',
      trafficLightCountdown: 15,
      lastVoiceText: '',
      toastMessage: null,
      collectedBalloons: {},
      elevatorPhase: 'idle',
      elevatorCurrentFloor: 1,
      elevatorTargetFloor: 3,
      elevatorTotalFloors: 3,
      elevatorSelectedFloor: null,
      elevatorWrongFloor: null,
      elevatorWrongAt: 0,
      weather: 'sunny',

      startLevel: (levelId) => {
        // 切关/进关第一行：立刻全局静音清理上一关全部语音、引擎振荡器与转向灯/雨刮音效！
        stopAllAudioAndReset();
        const level = getLevelById(levelId);
        const curState = get();
        const activeVeh = curState.selectedVehicle ?? level.vehicleId;
        const isPolice =
          curState.selectedRoofDeco === 'police_light' || level.defaultRoofDeco === 'police_light';
        const defaultHeadlight: HeadlightMode =
          level.theme === 'underground' || level.theme === 'skyscraper' ? 'low' : 'off';
        const nextWeather = pickRandomWeatherForLevel(level.theme);
        const startHeadlight: HeadlightMode = nextWeather === 'sunset' ? 'low' : defaultHeadlight;
        vehicleRuntime.playerVehicleMeshReady = false;
        vehicleRuntime.inTunnel = false;
        vehicleRuntime.tunnelDarkness = 0;
        const elev = level.elevatorTower;
        vehicleRuntime.elevator.active = Boolean(elev);
        vehicleRuntime.elevator.phase = elev ? 'waiting_entry' : 'idle';
        vehicleRuntime.elevator.cabinX = 0;
        vehicleRuntime.elevator.cabinZ = 12;
        vehicleRuntime.elevator.cabinY = 0;
        vehicleRuntime.elevator.cabinVelY = 0;
        vehicleRuntime.elevator.currentFloor = 1;
        vehicleRuntime.elevator.targetFloor = elev?.targetFloor ?? 3;
        vehicleRuntime.elevator.totalFloors = elev?.totalFloors ?? 3;
        vehicleRuntime.elevator.floorHeight = elev?.floorHeight ?? 4.2;
        preloadLevelAssets(activeVeh, isPolice);
        const [nextAbcA, nextAbcB] = drawNextAlphabetPair();
        set((state) => ({
          screen: 'playing',
          isLevelLoading: true,
          levelSceneReady: false,
          alphabetChallengeActive: state.isLearningModeEnabled,
          currentAlphabetPair: [nextAbcA.letter, nextAbcB.letter],
          playerControlMode: 'driving',
          currentLevelId: level.id,
          gear: 'P',
          speedKmh: 0,
          steering: 0,
          throttle: 0,
          brake: 0,
          cruiseControl: false,
          wipersActive: false,
          turnSignal: 'off',
          headlightMode: startHeadlight,
          weather: nextWeather,
          turboBoostUntil: 0,
          cameraMode: 'follow',
          cameraZoomClose: false,
          cameraZoomPreset: 'normal',
          cameraZoomPresetNonce: state.cameraZoomPresetNonce + 1,
          rearViewOpen: false,
          rearViewExpanded: false,
          rearViewManualOverride: false,
          radarDistances: [99, 99, 99],
          fuel: level.initialFuel,
          energy: level.initialEnergy,
          parkingStatus: 'red',
          parkingHoldProgress: 0,
          parkingHint: level.parkingInstruction,
          levelCompleted: false,
          lastRewardCoins: 0,
          craneRescueActive: false,
          craneRescueNonce: 0,
          levelResetNonce: state.levelResetNonce + 1,
          activeInteraction: null,
          tollGatesOpened: {},
          serviceAreaPhase: 'idle',
          serviceAreaFoodItem: null,
          trafficLightState: 'green',
          trafficLightCountdown: 15,
          collectedBalloons: {},
          elevatorPhase: elev ? 'waiting_entry' : 'idle',
          elevatorCurrentFloor: 1,
          elevatorTargetFloor: elev?.targetFloor ?? 3,
          elevatorTotalFloors: elev?.totalFloors ?? 3,
          elevatorSelectedFloor: null,
          elevatorWrongFloor: null,
          elevatorWrongAt: 0
        }));
      },

      restartLevel: () => {
        stopAllAudioAndReset();
        const id = get().currentLevelId;
        get().startLevel(id);
      },

      goToMenu: () => {
        // 返回选关列表第一行：100% 静音清理全部语音、引擎与循环音效，彻底重置车辆灯光/转向/雨刮！
        stopAllAudioAndReset();
        set({
          screen: 'menu',
          isLevelLoading: false,
          levelSceneReady: false,
          alphabetChallengeActive: false,
          playerControlMode: 'driving',
          gear: 'P',
          speedKmh: 0,
          cruiseControl: false,
          wipersActive: false,
          turnSignal: 'off',
          headlightMode: 'off',
          rearViewOpen: false,
          rearViewExpanded: false,
          rearViewManualOverride: false,
          craneRescueActive: false,
          craneRescueNonce: 0,
          throttle: 0,
          brake: 0,
          steering: 0,
          activeInteraction: null,
          elevatorPhase: 'idle',
          elevatorCurrentFloor: 1,
          elevatorSelectedFloor: null,
          elevatorWrongFloor: null,
          elevatorWrongAt: 0
        });
        vehicleRuntime.elevator.active = false;
        vehicleRuntime.elevator.phase = 'idle';
        vehicleRuntime.elevator.cabinY = 0;
        vehicleRuntime.elevator.cabinVelY = 0;
      },

      resetVehicleState: (defaultHeadlight = 'off') => {
        stopAllAudioAndReset();
        set({
          gear: 'P',
          speedKmh: 0,
          steering: 0,
          throttle: 0,
          brake: 0,
          cruiseControl: false,
          wipersActive: false,
          turnSignal: 'off',
          headlightMode: defaultHeadlight,
          turboBoostUntil: 0,
          rearViewOpen: false,
          rearViewManualOverride: false
        });
      },

      setLevelSceneReady: (levelSceneReady) => set({ levelSceneReady }),

      finishLevelLoading: () => set({ isLevelLoading: false }),

      exitVehicle: () =>
        set({
          playerControlMode: 'walking',
          gear: 'P',
          cruiseControl: false,
          throttle: 0,
          brake: 1,
          steering: 0,
          headlightMode: 'off',
          rearViewOpen: false
        }),

      enterVehicle: () =>
        set({
          playerControlMode: 'driving',
          cameraMode: 'follow',
          brake: 0,
          throttle: 0
        }),

      setGear: (gear) =>
        set((state) => ({
          gear,
          cruiseControl: gear === 'D' ? state.cruiseControl : false,
          rearViewOpen: gear === 'R' ? true : state.rearViewManualOverride,
          rearViewExpanded: gear === 'R' ? true : false
        })),

      setDrivingInputs: (partial) =>
        set((state) => ({
          steering: partial.steering !== undefined ? partial.steering : state.steering,
          throttle: partial.throttle !== undefined ? partial.throttle : state.throttle,
          brake: partial.brake !== undefined ? partial.brake : state.brake
        })),

      setSpeedKmh: (speedKmh) => set({ speedKmh }),

      toggleCruiseControl: () =>
        set((state) => {
          const next = !state.cruiseControl;
          return {
            cruiseControl: next,
            gear: next ? 'D' : state.gear
          };
        }),

      setCruiseControl: (val) => set({ cruiseControl: val }),

      toggleWipers: () => set((state) => ({ wipersActive: !state.wipersActive })),

      cycleHeadlightMode: () =>
        set((state) => {
          const order: HeadlightMode[] = ['off', 'low', 'high'];
          const next = order[(order.indexOf(state.headlightMode) + 1) % order.length];
          return { headlightMode: next };
        }),

      setHeadlightMode: (headlightMode) => set({ headlightMode }),

      activateTurboBoost: (seconds) =>
        set({ turboBoostUntil: Date.now() + Math.max(1, seconds) * 1000 }),

      setTurnSignal: (turnSignal) => set({ turnSignal }),

      cycleCameraMode: () =>
        set((state) => {
          const order: CameraMode[] = ['follow', 'static', 'topdown', 'cockpit'];
          const idx = order.indexOf(state.cameraMode);
          return { cameraMode: order[(idx + 1) % order.length] };
        }),

      setCameraMode: (cameraMode) => set({ cameraMode }),

      toggleCameraZoom: () =>
        set((state) => {
          const order: CameraZoomPreset[] = ['close', 'normal', 'overview'];
          const next = order[(order.indexOf(state.cameraZoomPreset) + 1) % order.length];
          return {
            cameraZoomPreset: next,
            cameraZoomClose: next === 'close',
            cameraZoomPresetNonce: state.cameraZoomPresetNonce + 1
          };
        }),

      resetCameraView: () =>
        set((state) => ({
          cameraMode: 'follow',
          cameraZoomPreset: 'normal',
          cameraZoomClose: false,
          cameraZoomPresetNonce: state.cameraZoomPresetNonce + 1
        })),

      toggleRearView: () =>
        set((state) => {
          const next = !state.rearViewOpen;
          return {
            rearViewOpen: next,
            rearViewExpanded: next ? state.gear === 'R' : false,
            rearViewManualOverride: next
          };
        }),

      toggleRearViewExpanded: () =>
        set((state) => ({
          rearViewExpanded: !state.rearViewExpanded
        })),

      setRadarDistances: (radarDistances) => set({ radarDistances }),

      drainFuel: (amount) =>
        set((state) => ({ fuel: Math.max(0, state.fuel - amount) })),

      refillFuel: (amount) =>
        set((state) => ({ fuel: Math.min(100, state.fuel + amount) })),

      drainEnergy: (amount) =>
        set((state) => ({ energy: Math.max(5, state.energy - amount) })),

      refillEnergy: (amount) =>
        set((state) => ({ energy: Math.min(100, state.energy + amount) })),

      addCoins: (amount) =>
        set((state) => ({ coins: state.coins + amount })),

      spendCoins: (amount) => {
        if (get().coins < amount) return false;
        set((state) => ({ coins: state.coins - amount }));
        return true;
      },

      setParkingProgress: (parkingStatus, parkingHoldProgress, parkingHint) =>
        set({ parkingStatus, parkingHoldProgress, parkingHint }),

      completeCurrentLevel: () => {
        const state = get();
        if (state.levelCompleted) return;
        const level = getLevelById(state.currentLevelId);
        const reward = level.rewardCoins;
        const nextCompleted = state.completedLevels.includes(level.id)
          ? state.completedLevels
          : [...state.completedLevels, level.id];
        set({
          levelCompleted: true,
          lastRewardCoins: reward,
          coins: state.coins + reward,
          completedLevels: nextCompleted,
          cruiseControl: false,
          gear: 'P',
          throttle: 0,
          brake: 1
        });
      },

      triggerCraneRescue: () =>
        set((state) => ({
          craneRescueActive: true,
          craneRescueNonce: state.craneRescueNonce + 1,
          cruiseControl: false,
          throttle: 0,
          brake: 0
        })),

      setCraneRescueActive: (craneRescueActive) => set({ craneRescueActive }),

      setActiveInteraction: (activeInteraction) => set({ activeInteraction }),

      openTollGate: (gateId) =>
        set((state) => ({
          tollGatesOpened: { ...state.tollGatesOpened, [gateId]: true }
        })),

      setServiceAreaPhase: (serviceAreaPhase, foodItem) =>
        set((state) => ({
          serviceAreaPhase,
          serviceAreaFoodItem: foodItem !== undefined ? foodItem : state.serviceAreaFoodItem
        })),

      setTrafficLightState: (trafficLightState, countdown) =>
        set((state) => ({
          trafficLightState,
          trafficLightCountdown:
            countdown !== undefined ? countdown : state.trafficLightCountdown
        })),

      setLastVoiceText: (lastVoiceText) => set({ lastVoiceText }),

      showToast: (msg) => {
        if (toastTimer) clearTimeout(toastTimer);
        set({ toastMessage: msg });
        toastTimer = setTimeout(() => {
          set({ toastMessage: null });
        }, 2800);
      },

      collectBalloon: (id, bonus = 15) => {
        const state = get();
        if (state.collectedBalloons[id]) return;
        set({
          collectedBalloons: { ...state.collectedBalloons, [id]: true },
          coins: state.coins + bonus
        });
      },

      buyOrSelectDashToy: (id, price) => {
        const state = get();
        if (state.ownedDashToys.includes(id)) {
          set({ selectedDashToy: id });
          return true;
        }
        if (state.coins < price) return false;
        set({
          coins: state.coins - price,
          ownedDashToys: [...state.ownedDashToys, id],
          selectedDashToy: id
        });
        return true;
      },

      setKidsAssistMode: (kidsAssistMode) => set({ kidsAssistMode }),
      setLearningModeEnabled: (isLearningModeEnabled) =>
        set((state) => ({
          isLearningModeEnabled,
          alphabetChallengeActive: isLearningModeEnabled ? state.alphabetChallengeActive : false
        })),
      toggleLearningMode: () =>
        set((state) => {
          const next = !state.isLearningModeEnabled;
          return {
            isLearningModeEnabled: next,
            alphabetChallengeActive: next ? state.alphabetChallengeActive : false
          };
        }),
      cycleSpeedLimitMode: () =>
        set((state) => {
          const order: SpeedLimitMode[] = ['slow', 'normal', 'fast'];
          const next = order[(order.indexOf(state.speedLimitMode) + 1) % order.length];
          return { speedLimitMode: next };
        }),
      setSpeedLimitMode: (speedLimitMode) => set({ speedLimitMode }),
      completeAlphabetChallenge: (bonusCoins = 10) =>
        set((state) => ({
          alphabetChallengeActive: false,
          coins: state.coins + bonusCoins
        })),
      setVoiceEnabled: (voiceEnabled) => set({ voiceEnabled }),
      setSfxEnabled: (sfxEnabled) => set({ sfxEnabled }),
      setElevatorState: (partial) =>
        set((state) => ({
          elevatorPhase: partial.phase ?? state.elevatorPhase,
          elevatorCurrentFloor: partial.currentFloor ?? state.elevatorCurrentFloor,
          elevatorTargetFloor: partial.targetFloor ?? state.elevatorTargetFloor,
          elevatorTotalFloors: partial.totalFloors ?? state.elevatorTotalFloors,
          elevatorSelectedFloor:
            partial.selectedFloor !== undefined ? partial.selectedFloor : state.elevatorSelectedFloor
        })),
      selectElevatorFloor: (floor) =>
        set({
          elevatorSelectedFloor: floor,
          elevatorWrongFloor: null,
          elevatorWrongAt: 0
        }),
      markElevatorWrongFloor: (floor) =>
        set({
          elevatorWrongFloor: floor,
          elevatorWrongAt: performance.now()
        }),
      setWeather: (weather) => set({ weather }),
      cycleWeather: () =>
        set((state) => {
          const idx = WEATHER_CYCLE_ORDER.indexOf(state.weather);
          const next = WEATHER_CYCLE_ORDER[(idx + 1) % WEATHER_CYCLE_ORDER.length];
          return {
            weather: next,
            headlightMode: next === 'sunset' && state.headlightMode === 'off' ? 'low' : state.headlightMode
          };
        })
    }),
    {
      name: 'kids-driving-game-storage-v2',
      partialize: (state) => ({
        coins: state.coins,
        completedLevels: state.completedLevels,
        ownedDashToys: state.ownedDashToys,
        selectedDashToy: state.selectedDashToy,
        kidsAssistMode: state.kidsAssistMode,
        isLearningModeEnabled: state.isLearningModeEnabled,
        speedLimitMode: state.speedLimitMode,
        voiceEnabled: state.voiceEnabled,
        sfxEnabled: state.sfxEnabled
      })
    }
  )
);
