import * as THREE from 'three';

/**
 * 60fps 共享实时车辆状态（避免高频 React re-render，同时让摄像机、倒车影像、AI 交通、停车检测实时读取）
 */
export const vehicleRuntime = {
  position: new THREE.Vector3(0, 0.55, 28),
  quaternion: new THREE.Quaternion(),
  yaw: 0,
  speedKmh: 0,
  signedSpeedMs: 0,
  steerAngle: 0, // radians (-0.55..+0.55)
  forward: new THREE.Vector3(0, 0, -1),
  right: new THREE.Vector3(1, 0, 0),
  lastSafePosition: new THREE.Vector3(0, 0.55, 28),
  lastSafeYaw: 0,
  bumpShake: 0,
  userOrbiting: false,
  lastOrbitEndTime: 0,
  cameraOrbitAzimuth: 0,
  cameraOrbitPolar: 0.36,
  rearViewCanvas: null as HTMLCanvasElement | null,
  resetOrbitFlag: false,
  aiBusPositions: new Map<string, { x: number; z: number }>(),
  aiVehiclePositions: new Map<
    string,
    { x: number; y: number; z: number; yaw: number; len: number }
  >(),
  pedestrianPositions: new Map<string, { x: number; y: number; z: number }>(),
  crosswalkPedestrians: new Map<string, { x: number; y: number; z: number }>(),
  // Walking exploration mode live runtime state (60 FPS zero-re-render)
  playerCharPos: new THREE.Vector3(0, 0.2, 28),
  playerCharYaw: 0,
  walkInput: { x: 0, y: 0, sprint: false, jumpNonce: 0 },
  distToPlayerCar: 0,
  canEnterCar: true,
  /** True once the current level's 3D player vehicle GLB has finished downloading & mounting */
  playerVehicleMeshReady: false,
  /** 60fps real-time Car Elevator Tower cabin telemetry (zero React re-renders) */
  elevator: {
    active: false,
    phase: 'idle' as 'idle' | 'waiting_entry' | 'selecting_floor' | 'moving' | 'arrived',
    cabinX: 0,
    cabinZ: 12,
    cabinY: 0,
    cabinVelY: 0,
    currentFloor: 1,
    targetFloor: 3,
    totalFloors: 3,
    floorHeight: 4.2
  },
  /** 60fps live tunnel & weather physics telemetry */
  inTunnel: false,
  tunnelDarkness: 0,
  weatherGripFactor: 1.0
};

export function registerRearViewCanvas(canvas: HTMLCanvasElement | null) {
  vehicleRuntime.rearViewCanvas = canvas;
}
