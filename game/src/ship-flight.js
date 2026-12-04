// Ship flight: thrust, drift, inertia, damping on the system plane.
import * as THREE from 'three';
import { clamp } from './rng.js';

export function newFlightState() {
  return {
    pos: new THREE.Vector3(0, 0, 60),
    vel: new THREE.Vector3(),
    heading: Math.PI,
    thrustLevel: 0,
  };
}

export function updateFlight(flight, thrust, dt, engineIntegrity) {
  const power = 46 * (0.4 + 0.6 * (engineIntegrity / 100));
  if (thrust.active) {
    flight.vel.x += thrust.x * power * dt;
    flight.vel.z += thrust.z * power * dt;
    flight.heading = Math.atan2(thrust.x, thrust.z);
    flight.thrustLevel = Math.min(1, flight.thrustLevel + dt * 3);
  } else {
    flight.thrustLevel = Math.max(0, flight.thrustLevel - dt * 2);
  }
  const damping = Math.pow(0.32, dt);
  flight.vel.multiplyScalar(damping);
  const speed = flight.vel.length();
  const maxSpeed = 42;
  if (speed > maxSpeed) flight.vel.multiplyScalar(maxSpeed / speed);
  flight.pos.addScaledVector(flight.vel, dt);
  const bound = 620;
  flight.pos.x = clamp(flight.pos.x, -bound, bound);
  flight.pos.z = clamp(flight.pos.z, -bound, bound);
  flight.pos.y = 0;
  return flight;
}

export function aimHeading(fromPos, targetPos) {
  return Math.atan2(targetPos.x - fromPos.x, targetPos.z - fromPos.z);
}

export function shipBackDirection(heading) {
  return new THREE.Vector3(-Math.sin(heading), 0, -Math.cos(heading));
}
