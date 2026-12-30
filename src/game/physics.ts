import {
  checkWorldCollision,
  getRoadInfoAt,
  isNearFuelStation,
  PLAYER_SPAWN,
} from './mapData';
import {
  ControlInput,
  TransmissionMode,
  VehiclePhysicsState,
  VehicleSpec,
  WeatherMode,
} from './types';

export const GEAR_RATIOS = [0, 3.6, 2.35, 1.65, 1.24, 0.96];
export const GEAR_MAX_SPEED_FRACTION = [0, 0.24, 0.44, 0.66, 0.84, 1.0];

export function createInitialVehicleState(spec: VehicleSpec): VehiclePhysicsState {
  return {
    x: PLAYER_SPAWN.x,
    z: PLAYER_SPAWN.z,
    heading: PLAYER_SPAWN.heading,
    vx: 0,
    vz: 0,
    speed: 0,
    steerAngle: 0,
    angularVelocity: 0,
    gear: 1,
    rpm: 850,
    fuel: spec.fuelCapacity * 0.88,
    tempC: 84,
    health: 100,
    bodyPitch: 0,
    bodyRoll: 0,
    wheelSpin: 0,
    distanceMeters: 0,
    lastImpactSpeed: 0,
    collisionCooldown: 0,
    isRefueling: false,
    shiftTimer: 0,
  };
}

export function formatGearLabel(gear: number, transmission: TransmissionMode): string {
  if (gear === -1) return 'R';
  if (gear === 0) return 'N';
  if (transmission === 'auto') return `D${gear}`;
  return String(gear);
}

/** Forward unit vector matching Three.js rotation.y convention where heading=0 faces -Z (North) */
export function getForwardVector(heading: number): { x: number; z: number } {
  return {
    x: -Math.sin(heading),
    z: -Math.cos(heading),
  };
}

export function getRightVector(heading: number): { x: number; z: number } {
  return {
    x: Math.cos(heading),
    z: -Math.sin(heading),
  };
}

export interface PhysicsStepResult {
  impactMagnitude: number; // 0 if no impact
  impactX: number;
  impactZ: number;
  shifted: boolean;
  onRoad: boolean;
  streetNameAr: string;
  nearFuelStation: boolean;
}

/** Pure fixed-dt vehicle simulation step */
export function stepVehiclePhysics(
  state: VehiclePhysicsState,
  spec: VehicleSpec,
  input: ControlInput,
  transmission: TransmissionMode,
  weather: WeatherMode,
  rawDt: number,
  trafficObstacles: Array<{ x: number; z: number; radius: number }> = [],
): PhysicsStepResult {
  const dt = Math.min(Math.max(rawDt, 0), 0.05);
  let shifted = false;
  let impactMagnitude = 0;
  let impactX = state.x;
  let impactZ = state.z;

  if (state.collisionCooldown > 0) state.collisionCooldown = Math.max(0, state.collisionCooldown - dt);
  if (state.shiftTimer > 0) state.shiftTimer = Math.max(0, state.shiftTimer - dt);

  const roadInfo = getRoadInfoAt(state.x, state.z);
  const nearFuel = isNearFuelStation(state.x, state.z);

  // Refueling at محطة المواصلات للمحروقات
  if (nearFuel && (input.refuel || Math.abs(state.speed) < 0.8) && state.fuel < spec.fuelCapacity) {
    state.isRefueling = Math.abs(state.speed) < 1.2;
    if (state.isRefueling) {
      state.fuel = Math.min(spec.fuelCapacity, state.fuel + spec.fuelCapacity * 0.28 * dt);
      state.health = Math.min(100, state.health + 12 * dt); // Quick service station tune-up
    }
  } else {
    state.isRefueling = false;
  }

  const maxSpeedMs = spec.maxSpeedKmh / 3.6;
  // Subtle speed penalty only when severely damaged
  const damageFactor = 0.58 + 0.42 * (state.health / 100);
  const effectiveMaxSpeed = maxSpeedMs * damageFactor;

  // Handle Manual Shifting
  if (transmission === 'manual') {
    if (input.shiftUp && state.gear < 5) {
      state.gear = state.gear === -1 ? 0 : state.gear + 1;
      state.shiftTimer = 0.14;
      shifted = true;
    } else if (input.shiftDown && state.gear > -1) {
      state.gear = state.gear - 1;
      state.shiftTimer = 0.14;
      shifted = true;
    }
  }

  // Forward and lateral decomposition
  const fwd = getForwardVector(state.heading);
  const right = getRightVector(state.heading);
  let vFwd = state.vx * fwd.x + state.vz * fwd.z;
  let vLat = state.vx * right.x + state.vz * right.z;

  // Automatic transmission shifting & smart reverse
  if (transmission === 'auto') {
    const speedRatio = Math.max(0, vFwd / effectiveMaxSpeed);
    if (input.brake > 0.2 && vFwd < 0.6 && input.throttle < 0.1) {
      if (state.gear !== -1) {
        state.gear = -1;
        shifted = true;
      }
    } else if (input.throttle > 0.1 && state.gear <= 0 && vFwd > -0.6) {
      state.gear = 1;
      shifted = true;
    } else if (state.gear >= 1 && state.shiftTimer <= 0) {
      let desiredGear = state.gear;
      const upThresholds = [0, 0.22, 0.41, 0.62, 0.80, 9.9];
      const downThresholds = [0, -1, 0.14, 0.31, 0.50, 0.69];
      if (state.gear < 5 && speedRatio > upThresholds[state.gear]) {
        desiredGear = state.gear + 1;
      } else if (state.gear > 1 && speedRatio < downThresholds[state.gear]) {
        desiredGear = state.gear - 1;
      }
      if (desiredGear !== state.gear) {
        state.gear = desiredGear;
        state.shiftTimer = 0.08;
        shifted = true;
      }
    }
  }

  // Driving force (zero if out of fuel)
  const hasFuel = state.fuel > 0.05;
  let accel = 0;

  if (state.shiftTimer <= 0 && hasFuel) {
    if (state.gear === -1) {
      // Reverse gear: either throttle OR brake in auto reverse moves backward
      const revInput = transmission === 'auto' ? Math.max(input.brake, input.throttle * 0.6) : input.throttle;
      if (revInput > 0) {
        const revMax = effectiveMaxSpeed * 0.32;
        if (vFwd > -revMax) {
          accel = -spec.acceleration * 0.72 * revInput;
        }
      }
      if (transmission === 'auto' && input.throttle > 0.1 && vFwd < -0.5) {
        accel = spec.brakeForce * input.throttle;
      }
    } else if (state.gear >= 1) {
      const gearIdx = state.gear;
      const gearCap = effectiveMaxSpeed * GEAR_MAX_SPEED_FRACTION[gearIdx];
      const gearTorque = transmission === 'manual' ? 1.15 - gearIdx * 0.07 : 1.0 - gearIdx * 0.06;
      if (input.throttle > 0 && vFwd < gearCap) {
        accel = spec.acceleration * gearTorque * input.throttle;
      } else if (vFwd > gearCap + 1.0) {
        accel -= (vFwd - gearCap) * 1.4; // engine braking at gear limiter
      }
    }
  }

  // Braking force
  if (input.brake > 0 && !(transmission === 'auto' && state.gear === -1 && input.throttle < 0.1)) {
    if (vFwd > 0.3) {
      accel -= spec.brakeForce * input.brake;
    } else if (vFwd < -0.3) {
      accel += spec.brakeForce * 0.7 * input.brake;
    } else {
      vFwd = 0;
    }
  }

  // Handbrake
  if (input.handbrake) {
    if (Math.abs(vFwd) > 0.35) {
      accel -= Math.sign(vFwd) * spec.brakeForce * 0.92;
    } else {
      vFwd *= 0.8;
    }
  }

  // Off-road / wet road rolling resistance & grip
  const wetGrip = weather === 'rain' ? 0.74 : weather === 'fog' ? 0.92 : 1.0;
  const surfaceGrip = roadInfo.onRoad ? wetGrip : wetGrip * 0.68;
  const rollingDrag = roadInfo.onRoad ? 0.32 : 1.15;
  const aeroDrag = 0.0045 * vFwd * Math.abs(vFwd);

  vFwd += (accel - vFwd * rollingDrag - aeroDrag) * dt;
  if (Math.abs(vFwd) < 0.06 && input.throttle < 0.05 && input.brake < 0.05) {
    vFwd = 0;
  }

  // Steering & speed-sensitive turn rate
  const maxSteerAngle = 0.48;
  const targetSteer = input.steer * maxSteerAngle;
  const steerLerp = 1 - Math.exp(-9.5 * dt);
  state.steerAngle += (targetSteer - state.steerAngle) * steerLerp;

  const absSpeed = Math.abs(vFwd);
  const speedTurnFactor = Math.min(1, absSpeed / 4.2) * (1 - Math.min(0.46, absSpeed / 58));
  const reverseSign = vFwd >= -0.1 ? 1 : -1;
  const handbrakeTurnBoost = input.handbrake && absSpeed > 3.5 ? 1.48 : 1.0;
  const targetAngVel =
    -state.steerAngle * spec.handling * speedTurnFactor * reverseSign * handbrakeTurnBoost;

  state.angularVelocity += (targetAngVel - state.angularVelocity) * (1 - Math.exp(-10 * dt));
  state.heading += state.angularVelocity * dt;

  // Lateral grip (lower when handbraking or raining => realistic Yemeni street drift)
  const latGrip = (input.handbrake ? 2.4 : 8.5) * surfaceGrip;
  vLat *= Math.exp(-latGrip * dt);

  // Recombine velocity into world coordinates
  const newFwd = getForwardVector(state.heading);
  const newRight = getRightVector(state.heading);
  state.vx = newFwd.x * vFwd + newRight.x * vLat;
  state.vz = newFwd.z * vFwd + newRight.z * vLat;
  state.speed = vFwd;

  // Integrate position
  const nextX = state.x + state.vx * dt;
  const nextZ = state.z + state.vz * dt;
  const moveDist = Math.hypot(nextX - state.x, nextZ - state.z);
  state.x = nextX;
  state.z = nextZ;
  state.distanceMeters += moveDist;

  // Spin wheels proportional to forward speed
  state.wheelSpin += (vFwd / Math.max(0.25, spec.wheelRadius)) * dt;

  // World & building collisions
  const radius = spec.width * 0.62;
  const worldHit = checkWorldCollision(state.x, state.z, radius);
  if (worldHit.hit) {
    state.x += worldHit.nx * worldHit.penetration;
    state.z += worldHit.nz * worldHit.penetration;
    const vn = state.vx * worldHit.nx + state.vz * worldHit.nz;
    if (vn < 0) {
      const impactSpeed = -vn;
      const restitution = 0.28;
      state.vx -= (1 + restitution) * vn * worldHit.nx;
      state.vz -= (1 + restitution) * vn * worldHit.nz;
      state.vx *= 0.72;
      state.vz *= 0.72;
      state.speed = state.vx * newFwd.x + state.vz * newFwd.z;
      if (impactSpeed > 2.2 && state.collisionCooldown <= 0) {
        impactMagnitude = Math.min(1, impactSpeed / 18);
        impactX = state.x - worldHit.nx * radius;
        impactZ = state.z - worldHit.nz * radius;
        state.health = Math.max(0, state.health - impactSpeed * 1.45);
        state.lastImpactSpeed = impactSpeed;
        state.collisionCooldown = 0.28;
      }
    }
  }

  // Soft collision against AI traffic vehicles
  for (const obs of trafficObstacles) {
    const dx = state.x - obs.x;
    const dz = state.z - obs.z;
    const dist = Math.hypot(dx, dz);
    const minDist = radius + obs.radius;
    if (dist < minDist && dist > 1e-4) {
      const nx = dx / dist;
      const nz = dz / dist;
      const overlap = minDist - dist;
      state.x += nx * overlap;
      state.z += nz * overlap;
      const vn = state.vx * nx + state.vz * nz;
      if (vn < 0) {
        const impactSpeed = -vn;
        state.vx -= 1.35 * vn * nx;
        state.vz -= 1.35 * vn * nz;
        state.vx *= 0.75;
        state.vz *= 0.75;
        state.speed = state.vx * newFwd.x + state.vz * newFwd.z;
        if (impactSpeed > 2.0 && state.collisionCooldown <= 0) {
          impactMagnitude = Math.max(impactMagnitude, Math.min(1, impactSpeed / 15));
          impactX = state.x - nx * radius;
          impactZ = state.z - nz * radius;
          state.health = Math.max(0, state.health - impactSpeed * 1.2);
          state.collisionCooldown = 0.3;
        }
      }
    }
  }

  // Suspension pitch (squat under accel, dive under brake) & body roll (cornering)
  const targetPitch = Math.max(-0.07, Math.min(0.07, -accel * 0.0038));
  const targetRoll = Math.max(-0.08, Math.min(0.08, -state.angularVelocity * absSpeed * 0.0032));
  const suspLerp = 1 - Math.exp(-8.0 * dt);
  state.bodyPitch += (targetPitch - state.bodyPitch) * suspLerp;
  state.bodyRoll += (targetRoll - state.bodyRoll) * suspLerp;

  // RPM simulation
  const gearFactor = state.gear === 0 ? 0 : Math.abs(state.gear);
  let targetRpm = 840;
  if (state.gear === 0) {
    targetRpm = 840 + input.throttle * 4400;
  } else if (state.gear === -1) {
    targetRpm = 900 + Math.min(1, Math.abs(vFwd) / (effectiveMaxSpeed * 0.32)) * 4200;
  } else {
    const cap = effectiveMaxSpeed * GEAR_MAX_SPEED_FRACTION[gearFactor];
    const ratio = Math.min(1.06, Math.max(0, Math.abs(vFwd) / Math.max(2, cap)));
    targetRpm = 920 + ratio * 5250 + input.throttle * 450;
  }
  state.rpm += (targetRpm - state.rpm) * (1 - Math.exp(-10 * dt));

  // Fuel consumption & engine temperature
  if (hasFuel && !state.isRefueling) {
    const load = 0.08 + input.throttle * 0.92;
    const fuelUsed = (spec.fuelConsumptionRate * load * (0.25 + absSpeed * 0.09)) * dt;
    state.fuel = Math.max(0, state.fuel - fuelUsed);
  }

  const targetTemp = 82 + (state.rpm / 6500) * 18 + (100 - state.health) * 0.16;
  state.tempC += (targetTemp - state.tempC) * (1 - Math.exp(-0.35 * dt));

  return {
    impactMagnitude,
    impactX,
    impactZ,
    shifted,
    onRoad: roadInfo.onRoad,
    streetNameAr: roadInfo.streetNameAr,
    nearFuelStation: nearFuel,
  };
}
