import * as THREE from 'three';
import { InputManager } from '../core/InputManager';
import { EventBus, Events } from '../core/EventBus';
import { PhysicsWorld } from '../physics/PhysicsWorld';
import { CameraController } from '../rendering/CameraController';
import { Bullet } from '../entities/Bullet';
import { WEAPONS, WeaponDef } from '../weapons/WeaponDefs';

interface WeaponState {
  def: WeaponDef;
  ammo: number;
  cooldownTimer: number;
  reloadTimer: number;
  isReloading: boolean;
}

export class WeaponSystem {
  private input: InputManager;
  private eventBus: EventBus;
  private physics: PhysicsWorld;
  private scene: THREE.Scene;
  private camera: CameraController;
  private weapons: Map<string, WeaponState> = new Map();
  private currentWeapon: string | null = null;
  private bullets: Bullet[] = [];
  private hasPlayerWeapon = false;
  private recoilTimer = 0;

  constructor(
    input: InputManager,
    eventBus: EventBus,
    physics: PhysicsWorld,
    scene: THREE.Scene,
    camera: CameraController
  ) {
    this.input = input;
    this.eventBus = eventBus;
    this.physics = physics;
    this.scene = scene;
    this.camera = camera;
  }

  pickupWeapon(type: string): void {
    const def = WEAPONS[type];
    if (!def) return;

    if (!this.weapons.has(type)) {
      this.weapons.set(type, {
        def,
        ammo: def.magazineSize,
        cooldownTimer: 0,
        reloadTimer: 0,
        isReloading: false,
      });
    } else {
      const state = this.weapons.get(type)!;
      state.ammo = Math.min(state.ammo + def.magazineSize / 2, def.magazineSize * 3);
    }

    this.currentWeapon = type;
    this.hasPlayerWeapon = true;
    this.eventBus.emit(Events.WEAPON_PICKED_UP, { weapon: type });
  }

  getCurrentWeapon(): string | null {
    return this.currentWeapon;
  }

  hasWeapon(): boolean {
    return this.hasPlayerWeapon;
  }

  update(dt: number): void {
    this.recoilTimer -= dt;

    // Weapon switching
    if (this.input.actionJustPressed('weapon1') && this.weapons.has('pistol')) {
      this.currentWeapon = 'pistol';
    }
    if (this.input.actionJustPressed('weapon2') && this.weapons.has('shotgun')) {
      this.currentWeapon = 'shotgun';
    }

    if (!this.currentWeapon) return;

    const state = this.weapons.get(this.currentWeapon);
    if (!state) return;

    // Cooldown
    if (state.cooldownTimer > 0) {
      state.cooldownTimer -= dt;
    }

    // Reload
    if (state.isReloading) {
      state.reloadTimer -= dt;
      if (state.reloadTimer <= 0) {
        state.ammo = state.def.magazineSize;
        state.isReloading = false;
      }
      return;
    }

    // Reload on R
    if (this.input.actionJustPressed('reload') && state.ammo < state.def.magazineSize) {
      state.isReloading = true;
      state.reloadTimer = state.def.reloadTime;
      return;
    }

    // Aiming
    const aiming = this.input.getAction('aim');
    this.camera.setAiming(aiming);

    // Shooting
    if (this.input.getAction('shoot') && state.cooldownTimer <= 0) {
      if (state.ammo <= 0) {
        // Auto reload
        state.isReloading = true;
        state.reloadTimer = state.def.reloadTime;
        return;
      }

      this.fire(state);
    }
  }

  private fire(state: WeaponState): void {
    state.cooldownTimer = state.def.fireRate;
    state.ammo--;

    // Get camera direction for aiming
    const direction = new THREE.Vector3();
    const camera = this.camera.camera;

    // If aiming, use more accurate direction from camera center
    if (this.input.getAction('aim')) {
      camera.getWorldDirection(direction);
    } else {
      camera.getWorldDirection(direction);
      // Add hip-fire spread
      direction.x += (Math.random() - 0.5) * 0.1;
      direction.z += (Math.random() - 0.5) * 0.1;
    }

    const origin = camera.position.clone();
    origin.add(direction.clone().multiplyScalar(2));

    // Emit event
    this.eventBus.emit(Events.WEAPON_FIRED, {
      weapon: this.currentWeapon,
      position: origin,
      direction: direction.clone(),
    });

    // Create bullets based on weapon type
    const def = state.def;
    const pellets = def.type === 'shotgun' ? 6 : 1;

    for (let i = 0; i < pellets; i++) {
      const spreadDir = direction.clone();
      spreadDir.x += (Math.random() - 0.5) * def.spread;
      spreadDir.y += (Math.random() - 0.5) * def.spread * 0.5;
      spreadDir.z += (Math.random() - 0.5) * def.spread;
      spreadDir.normalize();

      const bullet = new Bullet(
        origin,
        spreadDir,
        def.bulletSpeed,
        def.damage,
        def.range,
        'player'
      );
      this.scene.add(bullet.mesh);
      this.bullets.push(bullet);
    }

    // Camera recoil
    if (this.recoilTimer <= 0) {
      this.camera.shake(def.recoil * 2, 0.1);
      this.recoilTimer = 0.05;
    }
  }

  updateBullets(dt: number): void {
    for (let i = this.bullets.length - 1; i >= 0; i--) {
      const bullet = this.bullets[i];
      bullet.update(dt);

      if (!bullet.active) {
        bullet.dispose();
        this.bullets.splice(i, 1);
      }
    }
  }

  getBullets(): Bullet[] {
    return this.bullets;
  }

  removeBullet(bullet: Bullet): void {
    const idx = this.bullets.indexOf(bullet);
    if (idx !== -1) {
      bullet.dispose();
      this.bullets.splice(idx, 1);
    }
  }

  reset(): void {
    for (const b of this.bullets) b.dispose();
    this.bullets = [];
    this.weapons.clear();
    this.currentWeapon = null;
    this.hasPlayerWeapon = false;
  }
}
