import * as THREE from 'three';
import { EventBus, Events } from '../core/EventBus';
import { PhysicsWorld } from '../physics/PhysicsWorld';
import { NPC } from '../entities/NPC';
import { Bullet } from '../entities/Bullet';
import { Vehicle } from '../entities/Vehicle';

export class CombatSystem {
  private eventBus: EventBus;
  private physics: PhysicsWorld;
  private npcs: NPC[] = [];
  private vehicles: Vehicle[] = [];
  private playerHealth = 100;
  private playerAlive = true;
  private bullets: Bullet[] = [];

  constructor(eventBus: EventBus, physics: PhysicsWorld) {
    this.eventBus = eventBus;
    this.physics = physics;
  }

  setNPCs(npcs: NPC[]): void {
    this.npcs = npcs;
  }

  setVehicles(vehicles: Vehicle[]): void {
    this.vehicles = vehicles;
  }

  setBullets(bullets: Bullet[]): void {
    this.bullets = bullets;
  }

  setPlayerHealth(health: number): void {
    this.playerHealth = health;
  }

  update(dt: number): void {
    if (!this.playerAlive) return;

    // Check bullet hits
    for (const bullet of this.bullets) {
      if (!bullet.active) continue;

      // Check NPC hits
      for (const npc of this.npcs) {
        if (!npc.isAlive) continue;
        const dist = bullet.mesh.position.distanceTo(npc.mesh.position);
        if (dist < 0.8) {
          bullet.active = false;
          const killed = npc.takeDamage(bullet.damage);
          this.eventBus.emit(Events.NPC_HIT, {
            npc,
            position: npc.mesh.position.clone(),
            damage: bullet.damage,
            killed,
          });
          if (killed) {
            this.eventBus.emit(Events.NPC_KILLED, { npc });
          }
          break;
        }
      }

      // Check vehicle hits
      if (bullet.active) {
        for (const vehicle of this.vehicles) {
          const dist = bullet.mesh.position.distanceTo(vehicle.mesh.position);
          if (dist < 2.5) {
            bullet.active = false;
            vehicle.applyDamage(bullet.damage * 2);
            this.eventBus.emit(Events.VEHICLE_DAMAGED, { vehicle });
            break;
          }
        }
      }
    }
  }

  damagePlayer(amount: number): boolean {
    if (!this.playerAlive) return false;
    this.playerHealth -= amount;
    this.eventBus.emit(Events.PLAYER_DAMAGED, { amount, health: this.playerHealth });

    if (this.playerHealth <= 0) {
      this.playerAlive = false;
      this.eventBus.emit(Events.PLAYER_KILLED);
      return true;
    }
    return false;
  }

  isPlayerAlive(): boolean {
    return this.playerAlive;
  }

  reset(): void {
    this.playerHealth = 100;
    this.playerAlive = true;
  }
}
