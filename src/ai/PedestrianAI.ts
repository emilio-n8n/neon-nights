import * as THREE from 'three';
import { InputManager } from '../core/InputManager';
import { EventBus, Events } from '../core/EventBus';
import { PhysicsWorld } from '../physics/PhysicsWorld';
import { NPC, NPCState } from '../entities/NPC';
import { CityGenerator } from '../world/CityGenerator';
import { randomRange } from '../utils/MathUtils';

const FLEE_SPEED = 6;
const WALK_SPEED = 2.5;
const GUNSHOT_HEAR_DISTANCE = 100;
const TALK_DISTANCE = 3;
const SIDEWALK_SNAP_DISTANCE = 6;

export class PedestrianAI {
  private input: InputManager;
  private eventBus: EventBus;
  private physics: PhysicsWorld;
  private scene: THREE.Scene;
  private city: CityGenerator;
  pedestrians: NPC[] = [];

  // Sidewalk waypoint cache — built lazily from the city's sidewalk data
  private sidewalkWaypoints: THREE.Vector3[] = [];

  constructor(input: InputManager, eventBus: EventBus, physics: PhysicsWorld, scene: THREE.Scene, city: CityGenerator) {
    this.input = input;
    this.eventBus = eventBus;
    this.physics = physics;
    this.scene = scene;
    this.city = city;

    this.buildSidewalkWaypoints();

    // React to gunshots — any NPC within 100m flees
    this.eventBus.on(Events.PLAYER_FIRE_WEAPON, (data: any) => {
      this.reactToDanger(data.position);
    });
    this.eventBus.on(Events.NPC_HIT, (data: any) => {
      if (data.position) this.reactToDanger(data.position);
    });
  }

  // --------------------------------------------------------------------------
  // Sidewalk waypoints
  // --------------------------------------------------------------------------
  private buildSidewalkWaypoints(): void {
    this.sidewalkWaypoints = [];
    for (const sw of this.city.roadNetwork.sidewalks) {
      // Subdivide each sidewalk into segments so NPCs have granular targets
      const subdivs = Math.max(2, Math.floor(sw.start.distanceTo(sw.end) / 8));
      for (let i = 0; i <= subdivs; i++) {
        const t = i / subdivs;
        const pt = new THREE.Vector3().lerpVectors(sw.start, sw.end, t);
        this.sidewalkWaypoints.push(pt);
      }
    }
  }

  private getClosestSidewalkPoint(pos: THREE.Vector3): THREE.Vector3 | null {
    let best: THREE.Vector3 | null = null;
    let bestDist = Infinity;
    for (const sw of this.city.roadNetwork.sidewalks) {
      const segDir = new THREE.Vector3().copy(sw.end).sub(sw.start);
      const len = segDir.length();
      if (len < 0.01) continue;
      const dir = segDir.clone().normalize();
      const toPos = new THREE.Vector3().copy(pos).sub(sw.start);
      const t = Math.max(0, Math.min(len, toPos.dot(dir)));
      const proj = new THREE.Vector3().copy(sw.start).add(dir.multiplyScalar(t));
      const dist = pos.distanceTo(proj);
      if (dist < bestDist) {
        bestDist = dist;
        best = proj;
      }
    }
    return best;
  }

  private pickSidewalkTarget(from: THREE.Vector3): THREE.Vector3 {
    if (this.sidewalkWaypoints.length === 0) {
      // Fallback: random wander
      const angle = Math.random() * Math.PI * 2;
      const dist = 10 + Math.random() * 30;
      return new THREE.Vector3(
        from.x + Math.cos(angle) * dist,
        0,
        from.z + Math.sin(angle) * dist
      );
    }
    // Pick a waypoint that is reasonably far — encourages walking along the path
    let best: THREE.Vector3 | null = null;
    let bestScore = -Infinity;
    const minDist = 8;
    for (const wp of this.sidewalkWaypoints) {
      const d = from.distanceTo(wp);
      if (d < minDist) continue;
      const score = d + Math.random() * 20; // some randomness
      if (score > bestScore) {
        bestScore = score;
        best = wp;
      }
    }
    return best || new THREE.Vector3(from.x + 10, 0, from.z);
  }

  // --------------------------------------------------------------------------
  // Intersection-aware turning
  // --------------------------------------------------------------------------
  private shouldTurnAtIntersection(pos: THREE.Vector3, currentTarget: THREE.Vector3): boolean {
    for (const inter of this.city.roadNetwork.intersections) {
      if (pos.distanceTo(inter.position) < 8) {
        // 30% chance to turn (change direction) at an intersection
        return Math.random() < 0.30;
      }
    }
    return false;
  }

  private pickTurnTarget(pos: THREE.Vector3): THREE.Vector3 {
    // Pick a perpendicular direction relative to current trajectory
    const targets: THREE.Vector3[] = [];
    const offset = 20;
    for (let i = 0; i < 4; i++) {
      const angle = (Math.PI / 2) * i + Math.random() * 0.5;
      const candidate = new THREE.Vector3(
        pos.x + Math.cos(angle) * offset,
        0,
        pos.z + Math.sin(angle) * offset
      );
      // Prefer sidewalk-aligned targets
      const sw = this.getClosestSidewalkPoint(candidate);
      if (sw) {
        targets.push(sw);
      } else {
        targets.push(candidate);
      }
    }
    return targets[Math.floor(Math.random() * targets.length)];
  }

  // --------------------------------------------------------------------------
  // Spawning
  // --------------------------------------------------------------------------
  spawnPedestrians(count: number): void {
    for (let i = 0; i < count; i++) {
      const pos = this.city.roadNetwork.getSpawnPoint();
      const angle = Math.random() * Math.PI * 2;
      const dist = 30 + Math.random() * 400;
      const spawnPos = new THREE.Vector3(
        pos.x + Math.cos(angle) * dist,
        0,
        pos.z + Math.sin(angle) * dist
      );

      // Snap to nearest sidewalk if one exists
      const sw = this.getClosestSidewalkPoint(spawnPos);
      const finalPos = sw && spawnPos.distanceTo(sw) < SIDEWALK_SNAP_DISTANCE
        ? sw.clone()
        : spawnPos;

      const npc = new NPC(finalPos);
      npc.state = NPCState.WALKING;
      npc.wanderTarget = this.pickSidewalkTarget(finalPos);
      npc.stateTimer = randomRange(3, 8);
      this.pedestrians.push(npc);
      this.scene.add(npc.mesh);
    }
  }

  // --------------------------------------------------------------------------
  // Update
  // --------------------------------------------------------------------------
  update(dt: number): void {
    const dtClamped = Math.min(dt, 0.05); // cap dt to avoid physics blowups

    // First pass: state machine transitions
    for (const npc of this.pedestrians) {
      if (!npc.isAlive) continue;
      npc.stateTimer -= dtClamped;

      switch (npc.state) {
        case NPCState.IDLE:
          this.updateIdle(npc);
          break;
        case NPCState.WALKING:
          this.updateWalking(npc, dtClamped);
          break;
        case NPCState.TALKING:
          this.updateTalking(npc, dtClamped);
          break;
        case NPCState.PHONE:
          this.updatePhone(npc);
          break;
        case NPCState.FLEEING:
          this.updateFleeing(npc, dtClamped);
          break;
      }
    }

    // Second pass: pair up nearby idle pedestrians into TALKING state
    this.tryPairTalkers();
  }

  // --------------------------------------------------------------------------
  // State update helpers
  // --------------------------------------------------------------------------
  private updateIdle(npc: NPC): void {
    // 10% chance to pull out phone instead of walking
    if (npc.stateTimer <= 0) {
      if (Math.random() < 0.10) {
        npc.state = NPCState.PHONE;
        npc.onPhone = true;
        npc.stateTimer = randomRange(4, 10);
      } else {
        npc.state = NPCState.WALKING;
        npc.wanderTarget = this.pickSidewalkTarget(npc.position);
        npc.stateTimer = randomRange(3, 8);
      }
    }
  }

  private updateWalking(npc: NPC, dt: number): void {
    if (npc.stateTimer <= 0) {
      npc.state = NPCState.IDLE;
      npc.stateTimer = randomRange(3, 8);
      return;
    }

    // Check if near intersection — chance to turn
    if (this.shouldTurnAtIntersection(npc.position, npc.wanderTarget)) {
      npc.wanderTarget = this.pickTurnTarget(npc.position);
    }

    this.moveToward(npc, npc.wanderTarget, WALK_SPEED, dt);
  }

  private updateTalking(npc: NPC, dt: number): void {
    if (npc.stateTimer <= 0 || !npc.talkTarget || !npc.talkTarget.isAlive) {
      npc.talkTarget = null;
      npc.state = NPCState.IDLE;
      npc.stateTimer = randomRange(2, 4);
      return;
    }
    // Face each other while talking
    const dir = new THREE.Vector3().copy(npc.talkTarget.position).sub(npc.position);
    npc.mesh.rotation.y = Math.atan2(dir.x, dir.z);

    // If the talk partner has moved too far, end conversation
    if (npc.position.distanceTo(npc.talkTarget.position) > TALK_DISTANCE + 1) {
      npc.talkTarget = null;
      npc.state = NPCState.IDLE;
      npc.stateTimer = randomRange(2, 4);
    }
  }

  private updatePhone(npc: NPC): void {
    if (npc.stateTimer <= 0) {
      npc.onPhone = false;
      npc.state = NPCState.WALKING;
      npc.wanderTarget = this.pickSidewalkTarget(npc.position);
      npc.stateTimer = randomRange(3, 8);
    }
  }

  private updateFleeing(npc: NPC, dt: number): void {
    // NPCs flee at speed 6 (set by reactToDanger), continue until timer runs out
    npc.mesh.position.x += npc.velocity.x * dt;
    npc.mesh.position.z += npc.velocity.z * dt;
    npc.mesh.rotation.y = Math.atan2(npc.velocity.x, npc.velocity.z);

    if (npc.stateTimer <= 0) {
      npc.isPanicking = false;
      npc.onPhone = false;
      npc.talkTarget = null;
      npc.state = NPCState.WALKING;
      npc.wanderTarget = this.pickSidewalkTarget(npc.position);
      npc.stateTimer = randomRange(3, 8);
    }
  }

  // --------------------------------------------------------------------------
  // Movement
  // --------------------------------------------------------------------------
  private moveToward(npc: NPC, target: THREE.Vector3, speed: number, dt: number): void {
    const diff = new THREE.Vector3().copy(target).sub(npc.position);
    diff.y = 0;
    const dist = diff.length();
    if (dist < 1) {
      npc.state = NPCState.IDLE;
      npc.stateTimer = randomRange(3, 8);
      return;
    }
    const dir = diff.normalize();
    npc.velocity.copy(dir.multiplyScalar(speed));
    npc.mesh.position.x += npc.velocity.x * dt;
    npc.mesh.position.z += npc.velocity.z * dt;
    npc.mesh.rotation.y = Math.atan2(npc.velocity.x, npc.velocity.z);
  }

  // --------------------------------------------------------------------------
  // Danger response
  // --------------------------------------------------------------------------
  reactToDanger(position: THREE.Vector3): void {
    const dangerPos = position || new THREE.Vector3(0, 0, 0);
    for (const npc of this.pedestrians) {
      if (!npc.isAlive || npc.isPanicking) continue;
      const dist = npc.position.distanceTo(dangerPos);
      if (dist < GUNSHOT_HEAR_DISTANCE) {
        npc.startFleeing();
        npc.stateTimer = randomRange(4, 8);
        // Flee directly away from the danger source at sprint speed
        const fleeDir = new THREE.Vector3().copy(npc.position).sub(dangerPos).normalize();
        npc.velocity.set(fleeDir.x * FLEE_SPEED, 0, fleeDir.z * FLEE_SPEED);
      }
    }
  }

  // --------------------------------------------------------------------------
  // Pair idle NPCs into conversations
  // --------------------------------------------------------------------------
  private tryPairTalkers(): void {
    const idlePool = this.pedestrians.filter(
      npc => npc.isAlive && npc.state === NPCState.IDLE && npc.stateTimer > 0 && !npc.onPhone
    );

    for (let i = 0; i < idlePool.length; i++) {
      const a = idlePool[i];
      if (a.state !== NPCState.IDLE) continue; // already paired

      for (let j = i + 1; j < idlePool.length; j++) {
        const b = idlePool[j];
        if (b.state !== NPCState.IDLE) continue;

        const dist = a.position.distanceTo(b.position);
        if (dist <= TALK_DISTANCE && Math.random() < 0.4) {
          // Pair them up
          a.state = NPCState.TALKING;
          a.talkTarget = b;
          a.stateTimer = randomRange(3, 8);
          b.state = NPCState.TALKING;
          b.talkTarget = a;
          b.stateTimer = randomRange(3, 8);
          break; // each NPC only talks to one partner
        }
      }
    }
  }

  // --------------------------------------------------------------------------
  // Cleanup
  // --------------------------------------------------------------------------
  clear(): void {
    for (const npc of this.pedestrians) {
      npc.dispose();
    }
    this.pedestrians = [];
  }
}
