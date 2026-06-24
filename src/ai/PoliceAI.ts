import * as THREE from 'three';
import { EventBus, Events } from '../core/EventBus';
import { Vehicle } from '../entities/Vehicle';
import { CityGenerator } from '../world/CityGenerator';
import { Pathfinding } from './Pathfinding';
import { PhysicsWorld } from '../physics/PhysicsWorld';
import { randomRange } from '../utils/MathUtils';

enum PoliceState {
  PATROL = 'patrol',
  INVESTIGATE = 'investigate',
  PURSUIT = 'pursuit',
  ROADBLOCK = 'roadblock',
}

interface VelocitySample {
  position: THREE.Vector3;
  time: number;
}

interface RoadblockUnit {
  vehicle: Vehicle;
  roadPosition: THREE.Vector3;
  active: boolean;
  timer: number;
}

interface PoliceUnit {
  vehicle: Vehicle;
  state: PoliceState;
  targetPosition: THREE.Vector3;
  path: THREE.Vector3[];
  pathProgress: number;
  lastKnownPlayerPos: THREE.Vector3;
  lineOfSightTimer: number;
  patrolCenter: THREE.Vector3;
  sirenTimer: number;
  velocitySamples: VelocitySample[];
  predictedVelocity: THREE.Vector3;
}

export class PoliceAI {
  private eventBus: EventBus;
  private scene: THREE.Scene;
  private city: CityGenerator;
  private pathfinding: Pathfinding;
  private physics: PhysicsWorld;
  private policeUnits: PoliceUnit[] = [];
  private roadblocks: RoadblockUnit[] = [];
  private wantedLevel = 0;
  private playerPos: THREE.Vector3 = new THREE.Vector3();
  private hasPlayerPos = false;
  private starDecayTimer = 0;

  private readonly LINE_OF_SIGHT_DURATION = 10;
  private readonly LINE_OF_SIGHT_RANGE = 100;
  private readonly STAR_DECAY_INTERVAL = 12;
  private readonly VELOCITY_SAMPLE_WINDOW = 0.5;
  private readonly ROADBLOCK_TRIGGER_STARS = 3;
  private readonly ROADBLOCK_MIN_SPACING = 60;

  constructor(eventBus: EventBus, physics: PhysicsWorld, scene: THREE.Scene, city: CityGenerator) {
    this.eventBus = eventBus;
    this.scene = scene;
    this.city = city;
    this.physics = physics;
    this.pathfinding = new Pathfinding(city.roadNetwork);

    this.eventBus.on(Events.PLAYER_STEAL_VEHICLE, () => this.reportCrime(1, null));
    this.eventBus.on(Events.PLAYER_FIRE_WEAPON, (data: any) => this.reportCrime(3, data?.position));
    this.eventBus.on(Events.PLAYER_HIT_NPC, (data: any) => this.reportCrime(2, data?.position));
  }

  updatePlayerPosition(pos: THREE.Vector3): void {
    this.playerPos.copy(pos);
    this.hasPlayerPos = true;
  }

  setWantedLevel(level: number): void {
    this.wantedLevel = Math.max(0, Math.min(5, level));
    if (this.wantedLevel <= 0) {
      this.clearRoadblocks();
    }
  }

  reportCrime(stars: number, position: THREE.Vector3 | null): void {
    const newLevel = Math.min(5, this.wantedLevel + stars);
    this.setWantedLevel(newLevel);
    this.starDecayTimer = this.wantedLevel * this.STAR_DECAY_INTERVAL;

    const crimePos = position || this.playerPos;

    // Spawn max wantedLevel*2+2 police units
    const needed = Math.min(this.wantedLevel * 2 + 2, 12);
    while (this.policeUnits.length < needed) {
      this.spawnPoliceUnit(crimePos);
    }

    // Alert all units to investigate
    for (const unit of this.policeUnits) {
      unit.targetPosition.copy(crimePos);
      unit.lastKnownPlayerPos.copy(crimePos);
      unit.state = PoliceState.INVESTIGATE;
      unit.path = this.pathfinding.findPath(unit.vehicle.mesh.position, crimePos);
      unit.pathProgress = 0;

      if (Math.random() < 0.3) {
        unit.sirenTimer = 0.5;
        this.eventBus.emit('SIREN_START', { position: unit.vehicle.mesh.position });
      }
    }

    // Deploy roadblocks at 3+ stars
    if (this.wantedLevel >= this.ROADBLOCK_TRIGGER_STARS) {
      this.deployRoadblocks();
    }
  }

  private spawnPoliceUnit(nearPosition: THREE.Vector3): void {
    const offset = new THREE.Vector3(
      randomRange(-200, 200),
      0.5,
      randomRange(-200, 200)
    );
    const spawnPos = nearPosition.clone().add(offset);
    spawnPos.x = Math.max(-500, Math.min(500, spawnPos.x));
    spawnPos.z = Math.max(-500, Math.min(500, spawnPos.z));

    const vehicle = new Vehicle(spawnPos, this.physics.world, true);
    this.scene.add(vehicle.mesh);

    const patrolCenter = nearPosition.clone();

    this.policeUnits.push({
      vehicle,
      state: PoliceState.PATROL,
      targetPosition: patrolCenter.clone(),
      path: [],
      pathProgress: 0,
      lastKnownPlayerPos: patrolCenter.clone(),
      lineOfSightTimer: 0,
      patrolCenter,
      sirenTimer: 0,
      velocitySamples: [],
      predictedVelocity: new THREE.Vector3(),
    });
  }

  update(dt: number): void {
    if (this.wantedLevel <= 0 && this.policeUnits.length === 0) return;

    // Star decay: lose one star every 12 seconds per star
    if (this.wantedLevel > 0 && this.hasPlayerPos) {
      this.starDecayTimer -= dt;
      if (this.starDecayTimer <= 0) {
        this.wantedLevel = Math.max(0, this.wantedLevel - 1);
        if (this.wantedLevel > 0) {
          this.starDecayTimer = this.wantedLevel * this.STAR_DECAY_INTERVAL;
        }
        if (this.wantedLevel < this.ROADBLOCK_TRIGGER_STARS) {
          this.clearRoadblocks();
        }
        if (this.wantedLevel <= 0) {
          this.clearRoadblocks();
        }
      }
    }

    // Remove excess units when wanted level drops
    const maxUnits = this.wantedLevel > 0 ? Math.min(this.wantedLevel * 2 + 2, 12) : 0;
    while (this.policeUnits.length > maxUnits) {
      const unit = this.policeUnits.pop()!;
      unit.vehicle.dispose();
    }

    // Clean up destroyed units
    for (let i = this.policeUnits.length - 1; i >= 0; i--) {
      if (this.policeUnits[i].vehicle.isDestroyed()) {
        const unit = this.policeUnits.splice(i, 1)[0];
        unit.vehicle.dispose();
      }
    }

    for (const unit of this.policeUnits) {
      if (unit.vehicle.isDestroyed()) continue;
      this.updatePoliceUnit(unit, dt);
    }

    this.updateRoadblocks(dt);
  }

  private updatePoliceUnit(unit: PoliceUnit, dt: number): void {
    unit.sirenTimer -= dt;
    unit.vehicle.updateGraphics();

    switch (unit.state) {
      case PoliceState.PATROL:
        this.updatePatrol(unit, dt);
        break;
      case PoliceState.INVESTIGATE:
        this.updateInvestigate(unit, dt);
        break;
      case PoliceState.PURSUIT:
        this.updatePursuit(unit, dt);
        break;
      case PoliceState.ROADBLOCK:
        this.updateRoadblockState(unit, dt);
        break;
    }
  }

  private updatePatrol(unit: PoliceUnit, dt: number): void {
    if (unit.path.length === 0 || unit.pathProgress >= unit.path.length) {
      const target = this.city.roadNetwork.getRandomRoadPoint();
      unit.path = this.pathfinding.findPath(unit.vehicle.mesh.position, target);
      unit.pathProgress = 0;
    }
    this.followPath(unit, 25, dt);
  }

  private updateInvestigate(unit: PoliceUnit, dt: number): void {
    const dist = unit.vehicle.mesh.position.distanceTo(unit.targetPosition);

    if (dist < 20) {
      if (this.hasPlayerPos) {
        const playerDist = unit.vehicle.mesh.position.distanceTo(this.playerPos);
        if (playerDist < this.LINE_OF_SIGHT_RANGE) {
          unit.state = PoliceState.PURSUIT;
          unit.lineOfSightTimer = this.LINE_OF_SIGHT_DURATION;
          unit.lastKnownPlayerPos.copy(this.playerPos);
          return;
        }
      }
      unit.state = PoliceState.PATROL;
      return;
    }

    if (unit.path.length === 0 || unit.pathProgress >= unit.path.length) {
      unit.path = this.pathfinding.findPath(unit.vehicle.mesh.position, unit.targetPosition);
      unit.pathProgress = 0;
    }
    this.followPath(unit, 40, dt);
  }

  private updatePursuit(unit: PoliceUnit, dt: number): void {
    if (!this.hasPlayerPos) {
      unit.state = PoliceState.INVESTIGATE;
      unit.targetPosition.copy(unit.lastKnownPlayerPos);
      return;
    }

    this.samplePlayerVelocity(unit, dt);

    const playerDist = unit.vehicle.mesh.position.distanceTo(this.playerPos);
    const canSee = playerDist < this.LINE_OF_SIGHT_RANGE;

    if (canSee) {
      unit.lineOfSightTimer = this.LINE_OF_SIGHT_DURATION;
      unit.lastKnownPlayerPos.copy(this.playerPos);

      const interceptPos = this.calculateInterceptPosition(unit, dt);
      this.pursueTarget(unit, interceptPos, dt);

      if (unit.sirenTimer <= 0 && Math.random() < 0.05) {
        unit.sirenTimer = 2;
        this.eventBus.emit('SIREN', { position: unit.vehicle.mesh.position });
      }
    } else {
      unit.lineOfSightTimer -= dt;
      if (unit.lineOfSightTimer <= 0) {
        unit.state = PoliceState.INVESTIGATE;
        unit.targetPosition.copy(unit.lastKnownPlayerPos);
        unit.path = this.pathfinding.findPath(unit.vehicle.mesh.position, unit.lastKnownPlayerPos);
        unit.pathProgress = 0;
      } else {
        const interceptPos = this.calculateInterceptPosition(unit, dt);
        this.pursueTarget(unit, interceptPos, dt);
      }
    }
  }

  private samplePlayerVelocity(unit: PoliceUnit, dt: number): void {
    const now = performance.now() / 1000;
    unit.velocitySamples.push({
      position: this.playerPos.clone(),
      time: now,
    });

    const cutoff = now - this.VELOCITY_SAMPLE_WINDOW;
    unit.velocitySamples = unit.velocitySamples.filter(s => s.time >= cutoff);

    if (unit.velocitySamples.length >= 2) {
      const first = unit.velocitySamples[0];
      const last = unit.velocitySamples[unit.velocitySamples.length - 1];
      const deltaTime = Math.max(last.time - first.time, 0.001);
      unit.predictedVelocity.copy(last.position).sub(first.position).divideScalar(deltaTime);
      unit.predictedVelocity.y = 0;
    }
  }

  private calculateInterceptPosition(unit: PoliceUnit, dt: number): THREE.Vector3 {
    const policePos = unit.vehicle.mesh.position;
    const playerSpeed = unit.predictedVelocity.length();

    if (playerSpeed < 1) {
      return this.playerPos.clone();
    }

    const policeMaxSpeed = unit.vehicle.configData.maxSpeed / 3.6;
    const distToPlayer = policePos.distanceTo(this.playerPos);
    const timeToReach = policeMaxSpeed > 0 ? distToPlayer / Math.max(policeMaxSpeed, 1) : 0;

    const predictedPos = this.playerPos.clone().add(
      unit.predictedVelocity.clone().multiplyScalar(Math.min(timeToReach, 3))
    );

    return predictedPos;
  }

  private updateRoadblockState(unit: PoliceUnit, dt: number): void {
    const target = unit.targetPosition;
    const dist = unit.vehicle.mesh.position.distanceTo(target);

    if (dist > 10) {
      if (unit.path.length === 0 || unit.pathProgress >= unit.path.length) {
        unit.path = this.pathfinding.findPath(unit.vehicle.mesh.position, target);
        unit.pathProgress = 0;
      }
      this.followPath(unit, 30, dt);
    } else {
      unit.path = [];
      unit.pathProgress = 0;
      unit.vehicle.engineForce = 0;
      unit.vehicle.brakeForce = 500;
    }

    if (this.hasPlayerPos) {
      const playerDist = unit.vehicle.mesh.position.distanceTo(this.playerPos);
      if (playerDist < this.LINE_OF_SIGHT_RANGE) {
        unit.lastKnownPlayerPos.copy(this.playerPos);
        if (playerDist < 60) {
          unit.state = PoliceState.PURSUIT;
          unit.lineOfSightTimer = this.LINE_OF_SIGHT_DURATION;
        }
      }
    }
  }

  private deployRoadblocks(): void {
    if (!this.hasPlayerPos) return;

    this.clearRoadblocks();

    const roadSegments = this.city.roadNetwork.roadSegments;
    if (roadSegments.length === 0) return;

    const playerRoadPos = this.city.roadNetwork.getClosestRoadPosition(this.playerPos);
    const numBlocks = Math.min(this.wantedLevel - 1, 4);
    let placed = 0;

    const scored = roadSegments.map(seg => {
      const mid = new THREE.Vector3(
        (seg.start.x + seg.end.x) / 2,
        0,
        (seg.start.z + seg.end.z) / 2
      );
      const dist = mid.distanceTo(playerRoadPos);
      return { seg, mid, dist };
    });
    scored.sort((a, b) => a.dist - b.dist);

    for (const entry of scored) {
      if (placed >= numBlocks) break;
      if (entry.dist < this.ROADBLOCK_MIN_SPACING) continue;

      const roadblockPos = entry.mid;
      const vehicle = new Vehicle(roadblockPos, this.physics.world, true);
      this.scene.add(vehicle.mesh);
      vehicle.mesh.lookAt(
        new THREE.Vector3(
          roadblockPos.x + (entry.seg.end.z - entry.seg.start.z),
          0,
          roadblockPos.z - (entry.seg.end.x - entry.seg.start.x)
        )
      );

      const unit: PoliceUnit = {
        vehicle,
        state: PoliceState.ROADBLOCK,
        targetPosition: roadblockPos.clone(),
        path: [],
        pathProgress: 0,
        lastKnownPlayerPos: roadblockPos.clone(),
        lineOfSightTimer: 0,
        patrolCenter: roadblockPos.clone(),
        sirenTimer: 2,
        velocitySamples: [],
        predictedVelocity: new THREE.Vector3(),
      };
      this.policeUnits.push(unit);

      this.roadblocks.push({
        vehicle,
        roadPosition: roadblockPos.clone(),
        active: true,
        timer: 30,
      });

      placed++;
    }
  }

  private clearRoadblocks(): void {
    for (const rb of this.roadblocks) {
      const idx = this.policeUnits.findIndex(u => u.vehicle === rb.vehicle);
      if (idx >= 0) {
        const unit = this.policeUnits.splice(idx, 1)[0];
        unit.vehicle.dispose();
      } else {
        rb.vehicle.dispose();
      }
    }
    this.roadblocks = [];
  }

  private updateRoadblocks(dt: number): void {
    for (let i = this.roadblocks.length - 1; i >= 0; i--) {
      this.roadblocks[i].timer -= dt;
      if (this.roadblocks[i].timer <= 0) {
        const rb = this.roadblocks[i];
        const idx = this.policeUnits.findIndex(u => u.vehicle === rb.vehicle);
        if (idx >= 0) {
          const unit = this.policeUnits.splice(idx, 1)[0];
          unit.vehicle.dispose();
        } else {
          rb.vehicle.dispose();
        }
        this.roadblocks.splice(i, 1);
      }
    }
  }

  private pursueTarget(unit: PoliceUnit, target: THREE.Vector3, dt: number): void {
    const dir = new THREE.Vector3().copy(target).sub(unit.vehicle.mesh.position);
    dir.y = 0;
    const dist = dir.length();
    if (dist < 3) return;
    dir.normalize();

    const forward = new THREE.Vector3(0, 0, 1).applyQuaternion(unit.vehicle.mesh.quaternion);
    const angle = Math.atan2(
      dir.x * forward.z - dir.z * forward.x,
      dir.x * forward.x + dir.z * forward.z
    );

    unit.vehicle.steeringValue = Math.max(-0.5, Math.min(0.5, angle * 2));
    unit.vehicle.engineForce = unit.vehicle.configData.acceleration * 0.9;

    if (Math.abs(angle) > 0.5 && dist < 20) {
      unit.vehicle.brakeForce = 300;
    } else {
      unit.vehicle.brakeForce = 0;
    }
  }

  private followPath(unit: PoliceUnit, speed: number, dt: number): void {
    if (unit.path.length === 0 || unit.pathProgress >= unit.path.length) return;

    const target = unit.path[unit.pathProgress];
    const dist = unit.vehicle.mesh.position.distanceTo(target);
    if (dist < 6) {
      unit.pathProgress++;
      return;
    }

    const dir = new THREE.Vector3().copy(target).sub(unit.vehicle.mesh.position);
    dir.y = 0;
    dir.normalize();

    const forward = new THREE.Vector3(0, 0, 1).applyQuaternion(unit.vehicle.mesh.quaternion);
    const angle = Math.atan2(
      dir.x * forward.z - dir.z * forward.x,
      dir.x * forward.x + dir.z * forward.z
    );

    unit.vehicle.steeringValue = Math.max(-0.3, Math.min(0.3, angle));
    unit.vehicle.engineForce = unit.vehicle.configData.acceleration * (speed / unit.vehicle.configData.maxSpeed);
  }

  getPolicePositions(): THREE.Vector3[] {
    return this.policeUnits
      .filter(u => !u.vehicle.isDestroyed())
      .map(u => u.vehicle.mesh.position.clone());
  }

  getPoliceVehicles(): Vehicle[] {
    return this.policeUnits.map(u => u.vehicle);
  }

  clear(): void {
    for (const unit of this.policeUnits) {
      unit.vehicle.dispose();
    }
    for (const rb of this.roadblocks) {
      rb.vehicle.dispose();
    }
    this.policeUnits = [];
    this.roadblocks = [];
    this.wantedLevel = 0;
    this.hasPlayerPos = false;
    this.starDecayTimer = 0;
  }
}
