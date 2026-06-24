import * as THREE from 'three';
import { EventBus } from '../core/EventBus';
import { PhysicsWorld } from '../physics/PhysicsWorld';
import { Vehicle } from '../entities/Vehicle';
import { CityGenerator } from '../world/CityGenerator';
import { Pathfinding } from './Pathfinding';

export class TrafficAI {
  private eventBus: EventBus;
  private physics: PhysicsWorld;
  private scene: THREE.Scene;
  private city: CityGenerator;
  private pathfinding: Pathfinding;
  trafficVehicles: Vehicle[] = [];
  private targetSpeeds: Map<Vehicle, number> = new Map();
  private currentPaths: Map<Vehicle, THREE.Vector3[]> = new Map();
  private pathProgress: Map<Vehicle, number> = new Map();

  constructor(eventBus: EventBus, physics: PhysicsWorld, scene: THREE.Scene, city: CityGenerator) {
    this.eventBus = eventBus;
    this.physics = physics;
    this.scene = scene;
    this.city = city;
    this.pathfinding = new Pathfinding(city.roadNetwork);
  }

  spawnTraffic(): void {
    const segments = this.city.roadNetwork.roadSegments;
    if (segments.length === 0) return;

    let count = 0;
    for (let i = 0; i < segments.length && count < 15; i++) {
      if (Math.random() < 0.3) {
        const seg = segments[i];
        const t = 0.2 + Math.random() * 0.6;
        const x = seg.start.x + (seg.end.x - seg.start.x) * t;
        const z = seg.start.z + (seg.end.z - seg.start.z) * t;
        if (Math.abs(x) < 15 && Math.abs(z) < 15) continue; // Avoid spawn near player

        const pos = new THREE.Vector3(x, 0.5, z);
        const vehicle = new Vehicle(pos, this.physics.world);
        this.trafficVehicles.push(vehicle);
        this.scene.add(vehicle.mesh);
        this.targetSpeeds.set(vehicle, 20 + Math.random() * 40);

        // Set initial path
        const roadSeg = this.city.roadNetwork.getClosestRoadPosition(pos);
        const wanderTarget = this.city.roadNetwork.getRandomRoadPoint();
        const path = this.pathfinding.findPath(pos, wanderTarget);
        this.currentPaths.set(vehicle, path);
        this.pathProgress.set(vehicle, 0);

        count++;
      }
    }
  }

  update(dt: number): void {
    for (const v of this.trafficVehicles) {
      if (v.isDestroyed()) continue;
      v.updateGraphics();

      const targetSpeed = this.targetSpeeds.get(v) || 30;
      const path = this.currentPaths.get(v);
      let progress = this.pathProgress.get(v) || 0;

      if (path && progress < path.length) {
        const target = path[progress];
        const dist = v.mesh.position.distanceTo(target);
        if (dist < 8) {
          progress++;
          this.pathProgress.set(v, progress);
        }

        // Steer toward target
        const dir = new THREE.Vector3().copy(target).sub(v.mesh.position);
        dir.y = 0;
        dir.normalize();

        const forward = new THREE.Vector3(0, 0, 1);
        // Use vehicle's forward direction
        const quat = v.mesh.quaternion;
        const localForward = forward.clone().applyQuaternion(quat);

        const angle = Math.atan2(
          dir.x * localForward.z - dir.z * localForward.x,
          dir.x * localForward.x + dir.z * localForward.z
        );

        v.steeringValue = Math.max(-0.4, Math.min(0.4, angle * 1.5));

        // Speed control
        if (v.currentSpeed < targetSpeed) {
          v.engineForce = v.configData.acceleration * 0.3;
        } else {
          v.engineForce = 0;
        }
        v.brakeForce = v.currentSpeed > targetSpeed + 5 ? 200 : 0;

        // Stop at red lights if near intersection
        if (this.shouldStopAtLight(v)) {
          v.engineForce = 0;
          v.brakeForce = 400;
        }
      } else {
        // Find new path
        const wanderTarget = this.city.roadNetwork.getRandomRoadPoint();
        const newPath = this.pathfinding.findPath(v.mesh.position, wanderTarget);
        this.currentPaths.set(v, newPath);
        this.pathProgress.set(v, 0);
      }
    }
  }

  private shouldStopAtLight(vehicle: Vehicle): boolean {
    const pos = vehicle.mesh.position;
    for (const inter of this.city.roadNetwork.intersections) {
      const dist = pos.distanceTo(inter.position);
      if (dist < 15) {
        // Check if light is red for this direction
        const diff = new THREE.Vector3().copy(inter.position).sub(pos);
        const isNS = Math.abs(diff.x) > Math.abs(diff.z);
        if ((isNS && inter.ns === 'red') || (!isNS && inter.ew === 'red')) {
          return true;
        }
      }
    }
    return false;
  }

  getVehicles(): Vehicle[] {
    return this.trafficVehicles;
  }

  clear(): void {
    for (const v of this.trafficVehicles) {
      v.dispose();
    }
    this.trafficVehicles = [];
    this.targetSpeeds.clear();
    this.currentPaths.clear();
    this.pathProgress.clear();
  }
}
