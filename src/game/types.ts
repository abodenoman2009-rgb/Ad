export type GameState = 'title' | 'playing' | 'paused';

export type VehicleId =
  | 'hilux'
  | 'landcruiser'
  | 'camry'
  | 'saloon'
  | 'corolla'
  | 'taxi'
  | 'dabbab';

export type WeatherMode = 'clear' | 'fog' | 'rain';

export type TimePreset = 'morning' | 'noon' | 'sunset' | 'night';

export type CameraMode = 'chase' | 'cockpit' | 'hood' | 'overview';

export type TransmissionMode = 'auto' | 'manual';

export interface VehicleSpec {
  id: VehicleId;
  nameAr: string;
  subtitleAr: string;
  category: 'pickup' | 'suv' | 'sedan' | 'taxi' | 'minibus';
  bodyColor: string;
  accentColor: string;
  length: number;
  width: number;
  height: number;
  wheelBase: number;
  wheelRadius: number;
  maxSpeedKmh: number;
  acceleration: number; // m/s^2 base force
  brakeForce: number;
  handling: number; // steering sensitivity rad/s
  mass: number;
  fuelCapacity: number; // liters
  fuelConsumptionRate: number; // L per km equivalent scaled for sim
  enginePitchBase: number;
  hasRoofRack?: boolean;
  hasTaxiSign?: boolean;
  hasFlatbed?: boolean;
  isMinibus?: boolean;
  plateCode: string;
}

export interface HudSnapshot {
  speedKmh: number;
  rpm: number;
  gear: number; // -1 = R, 0 = N, 1..5 = forward gears
  gearLabel: string;
  transmission: TransmissionMode;
  fuelPct: number;
  tempC: number;
  healthPct: number;
  headlightsOn: boolean;
  leftSignal: boolean;
  rightSignal: boolean;
  handbrakeOn: boolean;
  nearFuelStation: boolean;
  isRefueling: boolean;
  collisionFlash: number; // 0..1
  streetNameAr: string;
  headingDeg: number;
  distanceKm: number;
  playerX: number;
  playerZ: number;
  cameraMode: CameraMode;
  timeOfDayHours: number; // 0..24
  weather: WeatherMode;
  muted: boolean;
  trafficPositions: Array<{ x: number; z: number; heading: number; kind: string }>;
  isTouchDevice: boolean;
}

export interface VehiclePhysicsState {
  x: number;
  z: number;
  heading: number; // 0 = facing -Z (North), positive = clockwise/right (Wait: let's standardize math cleanly!)
  vx: number;
  vz: number;
  speed: number; // signed forward speed m/s
  steerAngle: number; // visual front wheel angle rad
  angularVelocity: number;
  gear: number; // -1 R, 0 N, 1..5
  rpm: number; // 800..6800
  fuel: number; // 0..capacity
  tempC: number; // 70..118
  health: number; // 0..100
  bodyPitch: number; // visual pitch rad
  bodyRoll: number; // visual roll rad
  wheelSpin: number; // accumulated rad
  distanceMeters: number;
  lastImpactSpeed: number;
  collisionCooldown: number;
  isRefueling: boolean;
  shiftTimer: number;
}

export interface ControlInput {
  throttle: number; // 0..1
  brake: number; // 0..1
  steer: number; // -1 (left) .. 1 (right)
  handbrake: boolean;
  shiftUp: boolean;
  shiftDown: boolean;
  honk: boolean;
  refuel: boolean;
}

export interface Vec2 {
  x: number;
  z: number;
}

export interface RoadSegment {
  id: string;
  nameAr: string;
  from: Vec2;
  to: Vec2;
  width: number;
  hasMedian?: boolean;
  hasCrosswalks?: boolean;
}

export type BuildingKind =
  | 'telecom'
  | 'fuel_station'
  | 'mosque'
  | 'restaurant'
  | 'parts_shop'
  | 'grocery'
  | 'pharmacy'
  | 'cafe'
  | 'furniture'
  | 'dealer'
  | 'residential'
  | 'tire_shop';

export interface BuildingDef {
  id: string;
  kind: BuildingKind;
  nameAr: string;
  signSubAr?: string;
  x: number;
  z: number;
  width: number;
  depth: number;
  floors: number;
  floorHeight: number;
  rotation: number;
  wallColor: string;
  stoneBaseColor: string;
  signColor?: string;
  signTextColor?: string;
  hasSolar?: boolean;
  hasTanks?: boolean;
  hasMinaret?: boolean;
  verificationStatus?: 'verified_landmark' | 'needs_photo';
}
