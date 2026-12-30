import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BUILDINGS,
  FUEL_STATION_ZONE,
  PLAYER_SPAWN,
  ROAD_SEGMENTS,
  TRAFFIC_LOOPS,
  TRIANGLE_ISLAND,
  checkWorldCollision,
  getRoadInfoAt,
  isNearFuelStation,
} from './mapData';
import {
  createInitialVehicleState,
  formatGearLabel,
  getForwardVector,
  stepVehiclePhysics,
} from './physics';
import { VEHICLE_ORDER, VEHICLE_SPECS } from './vehicles';
import { ControlInput } from './types';

const idleInput: ControlInput = {
  throttle: 0,
  brake: 0,
  steer: 0,
  handbrake: false,
  shiftUp: false,
  shiftDown: false,
  honk: false,
  refuel: false,
};

test('map spawns player on open Taiz Street with clear forward sightline', () => {
  const info = getRoadInfoAt(PLAYER_SPAWN.x, PLAYER_SPAWN.z);
  assert.equal(info.onRoad, true, 'spawn should be on paved road');
  assert.equal(info.inTriangleIsland, false, 'spawn must not be inside median island');

  const hit = checkWorldCollision(PLAYER_SPAWN.x, PLAYER_SPAWN.z, 1.5);
  assert.equal(hit.hit, false, 'spawn must not collide with any building or island');
});

import { distanceToSegment } from './mapData';

test('all road endpoints connect into another paved road segment (zero dead ends)', () => {
  const deadEnds: string[] = [];
  for (const seg of ROAD_SEGMENTS) {
    for (const [label, pt] of [
      ['from', seg.from],
      ['to', seg.to],
    ] as const) {
      const connects = ROAD_SEGMENTS.some(
        (other) =>
          other.id !== seg.id &&
          distanceToSegment(pt, other.from, other.to) <= other.width * 0.5 + 2.5,
      );
      if (!connects) {
        deadEnds.push(`${seg.id}:${label}(${pt.x},${pt.z})`);
      }
    }
  }
  assert.equal(deadEnds.length, 0, `found dead-end road endpoints: ${JSON.stringify(deadEnds)}`);
});

test('triangle island and traffic loops are properly defined', () => {
  assert.equal(TRIANGLE_ISLAND.length, 3);
  assert.ok(TRAFFIC_LOOPS.length >= 4);
  assert.ok(BUILDINGS.length >= 16);
  const fuel = BUILDINGS.find((b) => b.kind === 'fuel_station');
  assert.ok(fuel, 'fuel station landmark must exist');
  assert.equal(isNearFuelStation(FUEL_STATION_ZONE.x, FUEL_STATION_ZONE.z), true);
});

test('all 7 Yemeni vehicles have valid physics specifications including Camry', () => {
  assert.equal(VEHICLE_ORDER.length, 7);
  assert.ok(VEHICLE_SPECS.camry, 'Toyota Camry must be present');
  for (const id of VEHICLE_ORDER) {
    const spec = VEHICLE_SPECS[id];
    assert.ok(spec.maxSpeedKmh >= 100);
    assert.ok(spec.acceleration > 5);
    assert.ok(spec.wheelBase > 2);
    assert.ok(spec.fuelCapacity >= 50);
  }
});

test('forward vector matches Three.js rotation convention (heading 0 faces North -Z)', () => {
  const f0 = getForwardVector(0);
  assert.ok(Math.abs(f0.x) < 1e-6);
  assert.ok(Math.abs(f0.z + 1) < 1e-6);

  // Negative heading turns right toward +X (East)
  const fRight = getForwardVector(-Math.PI / 2);
  assert.ok(Math.abs(fRight.x - 1) < 1e-6);
  assert.ok(Math.abs(fRight.z) < 1e-6);
});

test('acceleration, automatic upshift, and braking work accurately', () => {
  const spec = VEHICLE_SPECS.hilux;
  const state = createInitialVehicleState(spec);
  // Start on wide open south Taiz Street straightaway facing South (+Z) so we don't hit the triangle monument during the 6s run
  state.x = -4.6;
  state.z = 36;
  state.heading = Math.PI;
  const gas: ControlInput = { ...idleInput, throttle: 1 };

  for (let i = 0; i < 160; i++) {
    stepVehiclePhysics(state, spec, gas, 'auto', 'clear', 0.04);
  }

  assert.ok(state.speed > 18, `expected speed > 18 m/s, got ${state.speed}`);
  assert.ok(state.gear >= 3, `expected auto gearbox to upshift >= 3, got ${state.gear}`);
  assert.ok(state.z > 65, 'car should have moved South cleanly down Taiz Street');
  assert.equal(formatGearLabel(state.gear, 'auto').startsWith('D'), true);

  const speedBeforeBrake = state.speed;
  const brakeInput: ControlInput = { ...idleInput, brake: 1 };
  for (let i = 0; i < 40; i++) {
    stepVehiclePhysics(state, spec, brakeInput, 'auto', 'clear', 0.04);
  }
  assert.ok(state.speed < speedBeforeBrake * 0.4, 'braking should sharply slow vehicle');
});

test('manual transmission responds to shiftUp and shiftDown', () => {
  const spec = VEHICLE_SPECS.saloon;
  const state = createInitialVehicleState(spec);
  assert.equal(state.gear, 1);

  stepVehiclePhysics(state, spec, { ...idleInput, shiftUp: true }, 'manual', 'clear', 0.02);
  assert.equal(state.gear, 2);
  assert.equal(formatGearLabel(state.gear, 'manual'), '2');

  stepVehiclePhysics(state, spec, { ...idleInput, shiftDown: true }, 'manual', 'clear', 0.02);
  stepVehiclePhysics(state, spec, { ...idleInput, shiftDown: true }, 'manual', 'clear', 0.02);
  stepVehiclePhysics(state, spec, { ...idleInput, shiftDown: true }, 'manual', 'clear', 0.02);
  assert.equal(state.gear, -1);
  assert.equal(formatGearLabel(state.gear, 'manual'), 'R');
});

test('fuel station refills fuel and restores health when stopped under canopy', () => {
  const spec = VEHICLE_SPECS.taxi;
  const state = createInitialVehicleState(spec);
  state.x = FUEL_STATION_ZONE.x;
  state.z = FUEL_STATION_ZONE.z;
  state.fuel = spec.fuelCapacity * 0.25;
  state.health = 50;

  for (let i = 0; i < 60; i++) {
    stepVehiclePhysics(state, spec, { ...idleInput, refuel: true }, 'auto', 'clear', 0.04);
  }

  assert.equal(state.isRefueling, true);
  assert.ok(state.fuel > spec.fuelCapacity * 0.6, 'fuel should increase under station canopy');
  assert.ok(state.health > 65, 'service station should repair vehicle health');
});

test('world collision stops vehicle from passing through buildings and inflicts damage', () => {
  const spec = VEHICLE_SPECS.corolla;
  const state = createInitialVehicleState(spec);
  // Place just east of البركة لقطع غيار السيارات driving straight into it
  const shop = BUILDINGS.find((b) => b.id === 'parts-baraka')!;
  state.x = shop.x - shop.depth * 0.5 - 2.2;
  state.z = shop.z;
  state.heading = -Math.PI / 2; // facing East (+X) straight at the building
  state.vx = 14;
  state.speed = 14;

  let hitOccurred = false;
  for (let i = 0; i < 15; i++) {
    const res = stepVehiclePhysics(state, spec, idleInput, 'auto', 'clear', 0.03);
    if (res.impactMagnitude > 0) hitOccurred = true;
  }
  assert.equal(hitOccurred, true, 'hitting building should emit impact event');
  assert.ok(state.health < 100, 'high-speed collision should damage vehicle health');
});
