import * as THREE from 'three';
import * as CANNON from 'cannon-es';
import { InputManager } from '../core/InputManager';
import { EventBus, Events } from '../core/EventBus';
import { PhysicsWorld } from '../physics/PhysicsWorld';
import { Player } from '../entities/Player';

export class PlayerController {
  readonly player: Player;
  private input: InputManager;
  private eventBus: EventBus;
  private physics: PhysicsWorld;
  private scene: THREE.Scene;
  private body: CANNON.Body;
  private isInVehicle = false;
  private cameraDir = new THREE.Vector3(0, 0, 1);
  private moveDir = new THREE.Vector3();

  constructor(input: InputManager, eventBus: EventBus, physics: PhysicsWorld, scene: THREE.Scene) {
    this.input = input;
    this.eventBus = eventBus;
    this.physics = physics;
    this.scene = scene;
    this.player = new Player();

    // Physics body for the player
    this.body = new CANNON.Body({
      mass: 75,
      shape: new CANNON.Cylinder(0.3, 0.3, 1.5, 8),
      material: physics.getMaterial('player') || undefined,
      fixedRotation: true,
      linearDamping: 0.9,
    });
    this.body.updateMassProperties();
  }

  spawn(position: THREE.Vector3): void {
    this.player.spawn(position);
    this.scene.add(this.player.mesh);
    this.body.position.set(position.x, 1, position.z);
    this.physics.addBody(this.body);
    this.isInVehicle = false;
  }

  update(dt: number): void {
    if (this.isInVehicle || !this.player.isAlive) return;

    // Get camera direction
    this.cameraDir.set(0, 0, -1).applyQuaternion(
      new THREE.Quaternion().setFromUnitVectors(
        new THREE.Vector3(0, 0, 1),
        new THREE.Vector3(0, 0, 0)
      )
    );

    // Movement
    const forward = this.input.getAction('forward');
    const backward = this.input.getAction('backward');
    const left = this.input.getAction('left');
    const right = this.input.getAction('right');
    const running = this.input.getAction('run');

    this.player.isRunning = running;

    this.moveDir.set(0, 0, 0);

    // Calculate movement relative to camera
    const camForward = new THREE.Vector3();
    const camRight = new THREE.Vector3();
    // Use the input manager's mouse to determine look direction
    const yaw = this.input.mouseX * this.input.sensitivity;
    const dir = new THREE.Vector3(
      -Math.sin(yaw),
      0,
      -Math.cos(yaw)
    ).normalize();
    const rightDir = new THREE.Vector3().crossVectors(dir, new THREE.Vector3(0, 1, 0)).normalize();

    if (forward) this.moveDir.add(dir);
    if (backward) this.moveDir.sub(dir);
    if (left) this.moveDir.sub(rightDir);
    if (right) this.moveDir.add(rightDir);

    if (this.moveDir.length() > 0.1) {
      this.moveDir.normalize();
      const speed = running ? 8 : 4;
      this.body.velocity.x = this.moveDir.x * speed;
      this.body.velocity.z = this.moveDir.z * speed;
      this.player.direction.copy(this.moveDir);
      this.player.velocity.copy(this.body.velocity as any);
    } else {
      this.body.velocity.x *= 0.85;
      this.body.velocity.z *= 0.85;
      this.player.velocity.set(0, 0, 0);
    }

    // Sync mesh with physics
    this.player.mesh.position.copy(this.body.position as any);
    this.player.mesh.position.y = 0;

    // Rotate to face movement direction
    if (this.moveDir.length() > 0.1) {
      const targetAngle = Math.atan2(this.moveDir.x, this.moveDir.z);
      this.player.mesh.rotation.y += (targetAngle - this.player.mesh.rotation.y) * 0.1;
    }

    // Update animation
    this.player.updateAnimation(dt, this.moveDir.length() > 0.5);
  }

  get position(): THREE.Vector3 {
    return this.player.position;
  }

  isDriving(): boolean {
    return this.isInVehicle;
  }

  setInVehicle(value: boolean, vehiclePosition?: THREE.Vector3): void {
    this.isInVehicle = value;
    if (value) {
      this.player.mesh.visible = false;
      if (this.body) {
        this.physics.removeBody(this.body);
      }
    } else {
      this.player.mesh.visible = true;
      if (vehiclePosition) {
        this.body.position.copy(vehiclePosition as any);
        this.body.position.y = 1;
      }
      if (this.body) {
        this.physics.addBody(this.body);
      }
    }
  }

  clear(): void {
    this.player.dispose();
    if (this.body) {
      this.physics.removeBody(this.body);
    }
  }

  despawn(): void {
    this.clear();
  }
}
