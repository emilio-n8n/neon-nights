import * as THREE from 'three';
import { BaseMission, MissionStatus } from './BaseMission';

export class DeliveryMission extends BaseMission {
  type = 'delivery';
  private destination: THREE.Vector3;
  private vehiclePickedUp = false;
  private maxDamage = 30;
  private startHealth = 100;

  constructor(position: THREE.Vector3) {
    super(
      'Vehicle Delivery',
      'Steal the marked vehicle and deliver it safely!',
      1000,
      position
    );

    // Destination on the other side of the city
    const angle = Math.random() * Math.PI * 2;
    this.destination = new THREE.Vector3(
      Math.cos(angle) * 350,
      0,
      Math.sin(angle) * 350
    );
  }

  start(): void {
    this.status = MissionStatus.ACTIVE;
    this.vehiclePickedUp = true;
    this.description = `Deliver the vehicle to the destination! Min health: ${this.maxDamage}%`;
  }

  update(dt: number): boolean {
    if (this.status !== MissionStatus.ACTIVE) return false;
    return false; // Completed externally when vehicle reaches destination
  }

  getDestination(): THREE.Vector3 {
    return this.destination;
  }

  complete(vehicleHealth: number): boolean {
    if (vehicleHealth < this.maxDamage) {
      this.status = MissionStatus.FAILED;
      this.description = 'Vehicle too damaged! Mission failed.';
      return false;
    }
    this.status = MissionStatus.COMPLETED;
    return true;
  }

  fail(): void {
    this.status = MissionStatus.FAILED;
    this.description = 'Delivery failed!';
  }

  pickedUp(): boolean {
    return this.vehiclePickedUp;
  }
}
