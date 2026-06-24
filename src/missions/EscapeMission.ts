import * as THREE from 'three';
import { BaseMission, MissionStatus } from './BaseMission';

export class EscapeMission extends BaseMission {
  type = 'escape';
  private requiredStars: number;
  private escapePoint: THREE.Vector3;
  private reachedEscape = false;
  private starCheckDone = false;

  constructor(position: THREE.Vector3) {
    super(
      'Escape the Heat',
      'Get a 3-star wanted level and reach the extraction point!',
      1500,
      position
    );
    this.requiredStars = 3;

    // Escape point on the outskirts
    const angle = Math.random() * Math.PI * 2;
    this.escapePoint = new THREE.Vector3(
      Math.cos(angle) * 450,
      0,
      Math.sin(angle) * 450
    );
  }

  start(): void {
    this.status = MissionStatus.ACTIVE;
    this.reachedEscape = false;
    this.starCheckDone = false;
    this.description = `Get ${this.requiredStars} stars and reach the extraction point!`;
  }

  update(dt: number): boolean {
    if (this.status !== MissionStatus.ACTIVE) return false;
    return false; // Completed externally
  }

  checkStars(wantedLevel: number): void {
    if (wantedLevel >= this.requiredStars) {
      this.starCheckDone = true;
      this.description = `Stars achieved! Reach the extraction point!`;
    }
  }

  reachedExtractionPoint(): void {
    if (this.starCheckDone) {
      this.status = MissionStatus.COMPLETED;
      this.reachedEscape = true;
    }
  }

  hasRequiredStars(): boolean {
    return this.starCheckDone;
  }

  getEscapePoint(): THREE.Vector3 {
    return this.escapePoint;
  }

  fail(): void {
    this.status = MissionStatus.FAILED;
    this.description = 'Escape failed!';
  }
}
