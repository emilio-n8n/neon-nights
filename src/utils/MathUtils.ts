import * as THREE from 'three';

export function smoothDamp(
  current: THREE.Vector3,
  target: THREE.Vector3,
  currentVelocity: THREE.Vector3,
  smoothTime: number,
  deltaTime: number
): THREE.Vector3 {
  const omega = 2.0 / smoothTime;
  const x = omega * deltaTime;
  const exp = 1.0 / (1.0 + x + 0.48 * x * x + 0.235 * x * x * x);
  const change = current.clone().sub(target);
  const temp = currentVelocity.clone().add(change.clone().multiplyScalar(omega));
  const newPos = target.clone().add(change.clone().multiplyScalar(exp));
  const newVel = currentVelocity.clone().add(temp.clone().multiplyScalar(-omega)).multiplyScalar(exp);
  currentVelocity.copy(newVel);
  return newPos;
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * Math.max(0, Math.min(1, t));
}

export function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

export function randomRange(min: number, max: number): number {
  return min + Math.random() * (max - min);
}

export function randomInt(min: number, max: number): number {
  return Math.floor(randomRange(min, max + 1));
}

export function degToRad(deg: number): number {
  return deg * (Math.PI / 180);
}

export function radToDeg(rad: number): number {
  return rad * (180 / Math.PI);
}
