import * as THREE from 'three';
import { EventBus, Events } from '../core/EventBus';
import { PlayerController } from '../controllers/PlayerController';
import { VehicleController } from '../controllers/VehicleController';
import { CityGenerator } from '../world/CityGenerator';
import { BaseMission, MissionStatus } from '../missions/BaseMission';
import { TimeTrialMission } from '../missions/TimeTrialMission';
import { DeliveryMission } from '../missions/DeliveryMission';
import { EscapeMission } from '../missions/EscapeMission';

export class MissionSystem {
  private eventBus: EventBus;
  private scene: THREE.Scene;
  private city: CityGenerator;
  private player: PlayerController;
  private vehicles: VehicleController;
  private missions: BaseMission[] = [];
  private activeMission: BaseMission | null = null;
  private missionMarkers: THREE.Object3D[] = [];
  private money = 0;
  private deliveryCheckInterval = 0;

  constructor(
    eventBus: EventBus,
    scene: THREE.Scene,
    city: CityGenerator,
    player: PlayerController,
    vehicles: VehicleController
  ) {
    this.eventBus = eventBus;
    this.scene = scene;
    this.city = city;
    this.player = player;
    this.vehicles = vehicles;

    this.eventBus.on(Events.MISSION_COMPLETE, (data: any) => {
      this.money += data.reward || 0;
      this.eventBus.emit(Events.MONEY_CHANGED, this.money);
    });
  }

  placeMissions(): void {
    // Place 3 mission markers at different locations
    const positions = [
      new THREE.Vector3(-200, 0, -150),
      new THREE.Vector3(150, 0, 200),
      new THREE.Vector3(-100, 0, 250),
    ];

    const missionTypes = [
      new TimeTrialMission(positions[0]),
      new DeliveryMission(positions[1]),
      new EscapeMission(positions[2]),
    ];

    for (const mission of missionTypes) {
      mission.createMarker(this.scene);
      this.missions.push(mission);
    }
  }

  update(dt: number): void {
    // Update all mission markers
    for (const mission of this.missions) {
      if (mission.status === MissionStatus.INACTIVE) {
        mission.updateMarker(dt);
      }
    }

    // Check if player is near any inactive mission
    if (!this.activeMission) {
      const playerPos = this.player.position;
      for (const mission of this.missions) {
        if (mission.status !== MissionStatus.INACTIVE) continue;
        const dist = playerPos.distanceTo(mission.position);
        if (dist < 10) {
          this.startMission(mission);
          break;
        }
      }
    }

    // Update active mission
    if (this.activeMission) {
      this.activeMission.update(dt);

      // Check mission-specific completion
      if (this.activeMission.type === 'time_trial') {
        this.updateTimeTrial();
      } else if (this.activeMission.type === 'delivery') {
        this.updateDelivery();
      } else if (this.activeMission.type === 'escape') {
        this.updateEscape();
      }

      // Check failed/timeout
      if (this.activeMission.status === MissionStatus.FAILED) {
        this.failMission();
      } else if (this.activeMission.status === MissionStatus.COMPLETED) {
        this.completeMission();
      }
    }
  }

  private startMission(mission: BaseMission): void {
    this.activeMission = mission;
    mission.start();
    this.eventBus.emit(Events.MISSION_STARTED, {
      name: mission.name,
      description: mission.description,
    });
  }

  private updateTimeTrial(): void {
    const trial = this.activeMission as TimeTrialMission;
    const playerPos = this.player.position;
    const checkpoint = trial.getCurrentCheckpoint();
    if (playerPos.distanceTo(checkpoint) < 15) {
      const completed = trial.advanceCheckpoint();
      if (completed) {
        this.activeMission!.status = MissionStatus.COMPLETED;
      }
    }
  }

  private updateDelivery(): void {
    const delivery = this.activeMission as DeliveryMission;
    if (this.vehicles.isOccupied) {
      const veh = this.vehicles.getCurrentVehicle();
      const dest = delivery.getDestination();
      if (veh && veh.mesh.position.distanceTo(dest) < 20) {
        delivery.complete(veh.health);
      }
    }
  }

  private updateEscape(): void {
    const escape = this.activeMission as EscapeMission;
    // Check if player has enough stars
    // (This is checked via event from WantedSystem)
    const playerPos = this.player.position;
    const escapePoint = escape.getEscapePoint();
    if (playerPos.distanceTo(escapePoint) < 20) {
      escape.reachedExtractionPoint();
    }
  }

  private completeMission(): void {
    if (!this.activeMission) return;
    const reward = this.activeMission.reward;
    this.money += reward;
    this.eventBus.emit(Events.MISSION_COMPLETE, {
      mission: this.activeMission,
      reward,
    });
    this.activeMission.removeMarker(this.scene);
    this.activeMission = null;
  }

  private failMission(): void {
    if (!this.activeMission) return;
    this.eventBus.emit(Events.MISSION_FAILED, {
      mission: this.activeMission,
    });
    this.activeMission.removeMarker(this.scene);
    this.activeMission = null;
  }

  getMoney(): number {
    return this.money;
  }

  getActiveMission(): BaseMission | null {
    return this.activeMission;
  }

  getMissions(): BaseMission[] {
    return this.missions;
  }

  getMissionPositions(): THREE.Vector3[] {
    return this.missions
      .filter(m => m.status === MissionStatus.INACTIVE)
      .map(m => m.position);
  }

  clear(): void {
    for (const mission of this.missions) {
      mission.removeMarker(this.scene);
    }
    this.missions = [];
    this.activeMission = null;
    this.money = 0;
  }
}
