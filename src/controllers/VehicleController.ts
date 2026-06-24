import * as THREE from 'three';
import { InputManager } from '../core/InputManager';
import { EventBus, Events } from '../core/EventBus';
import { PhysicsWorld } from '../physics/PhysicsWorld';
import { Vehicle } from '../entities/Vehicle';
import { PlayerController } from './PlayerController';

const VEHICLE_COUNT = 20;

export class VehicleController {
  private input: InputManager;
  private eventBus: EventBus;
  private physics: PhysicsWorld;
  private scene: THREE.Scene;
  vehicles: Vehicle[] = [];
  private currentVehicle: Vehicle | null = null;
  isOccupied = false;
  private hornTimer = 0;
  playerPos: THREE.Vector3 = new THREE.Vector3();

  constructor(input: InputManager, eventBus: EventBus, physics: PhysicsWorld, scene: THREE.Scene) {
    this.input = input;
    this.eventBus = eventBus;
    this.physics = physics;
    this.scene = scene;
  }

  spawnVehicle(position: THREE.Vector3, isPolice: boolean = false): Vehicle {
    const vehicle = new Vehicle(position, this.physics.world, isPolice);
    this.vehicles.push(vehicle);
    this.scene.add(vehicle.mesh);
    return vehicle;
  }

  spawnTrafficVehicles(roadSegments: any[]): void {
    let count = 0;
    for (const seg of roadSegments) {
      if (count >= VEHICLE_COUNT) break;
      const t = Math.random();
      const x = seg.start.x + (seg.end.x - seg.start.x) * t;
      const z = seg.start.z + (seg.end.z - seg.start.z) * t;
      const pos = new THREE.Vector3(x, 0.5, z);
      // Don't spawn too close to center (player spawn)
      if (Math.abs(x) < 20 && Math.abs(z) < 20) continue;
      const v = this.spawnVehicle(pos);
      count++;
    }
  }

  update(dt: number): void {
    this.hornTimer -= dt;

    // Check for vehicle entry/exit
    if (this.input.actionJustPressed('interact')) {
      if (this.isOccupied) {
        this.exitVehicle();
      } else {
        this.tryEnterVehicle();
      }
    }

    if (this.isOccupied && this.currentVehicle) {
      this.updateDriving(dt);
    }

    // Update all vehicle graphics
    for (const v of this.vehicles) {
      v.updateGraphics();
    }
  }

  private tryEnterVehicle(): void {
    let closest: Vehicle | null = null;
    let closestDist = 3.5;

    for (const v of this.vehicles) {
      const dist = v.mesh.position.distanceTo(this.playerPos);
      if (dist < closestDist) {
        closest = v;
        closestDist = dist;
      }
    }

    if (closest) {
      this.enterVehicle(closest);
    }
  }

  enterVehicle(vehicle: Vehicle): void {
    this.currentVehicle = vehicle;
    this.isOccupied = true;
    this.eventBus.emit(Events.PLAYER_STEAL_VEHICLE, { vehicle });
  }

  exitVehicle(): void {
    if (!this.currentVehicle) return;
    this.isOccupied = false;

    const exitPos = this.currentVehicle.mesh.position.clone();
    exitPos.x += 3;
    this.eventBus.emit(Events.PLAYER_EXIT_VEHICLE, {
      vehicle: this.currentVehicle,
      position: exitPos,
    });
    this.currentVehicle = null;
  }

  private updateDriving(dt: number): void {
    if (!this.currentVehicle) return;
    const v = this.currentVehicle;
    const cfg = v.configData;

    const forward = this.input.getAction('forward');
    const backward = this.input.getAction('backward');
    const left = this.input.getAction('left');
    const right = this.input.getAction('right');
    const braking = this.input.getAction('run');

    if (forward) {
      v.engineForce = cfg.acceleration;
      v.brakeForce = 0;
    } else if (backward) {
      v.engineForce = -cfg.acceleration * 0.5;
      v.brakeForce = 0;
    } else {
      v.engineForce = 0;
      v.brakeForce = cfg.braking * 0.1;
    }

    v.steeringValue = 0;
    if (left) v.steeringValue = 0.4;
    if (right) v.steeringValue = -0.4;

    if (braking && v.currentSpeed > 2) {
      v.brakeForce = cfg.braking * 1.5;
      if (left) v.steeringValue = 0.6;
      if (right) v.steeringValue = -0.6;
    }

    if (this.input.getAction('horn') && this.hornTimer <= 0) {
      this.hornTimer = 0.5;
      this.eventBus.emit('HORN', { vehicle: v });
    }

    v.applyDriverInput(dt);
  }

  getCurrentVehicle(): Vehicle | null {
    return this.currentVehicle;
  }

  clear(): void {
    for (const v of this.vehicles) {
      v.dispose();
    }
    this.vehicles = [];
    this.currentVehicle = null;
    this.isOccupied = false;
  }
}
