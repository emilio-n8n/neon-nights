import * as THREE from 'three';
import { BaseMission, MissionStatus } from './BaseMission';

export class TimeTrialMission extends BaseMission {
  type = 'time_trial';
  private timeLimit: number;
  private timer: number = 0;
  private checkpoints: THREE.Vector3[] = [];
  private currentCheckpoint = 0;
  private started = false;

  constructor(position: THREE.Vector3) {
    super(
      'Time Trial',
      'Race through all checkpoints before time runs out!',
      500,
      position
    );
    this.timeLimit = 30;

    // Create checkpoints in a circle around the city
    for (let i = 0; i < 5; i++) {
      const angle = (i / 5) * Math.PI * 2;
      const dist = 200 + Math.random() * 100;
      this.checkpoints.push(
        new THREE.Vector3(
          Math.cos(angle) * dist,
          1,
          Math.sin(angle) * dist
        )
      );
    }
  }

  start(): void {
    this.status = MissionStatus.ACTIVE;
    this.timer = this.timeLimit;
    this.currentCheckpoint = 0;
    this.started = true;
    this.description = `Race to checkpoint ${this.currentCheckpoint + 1}/${this.checkpoints.length}! (${this.timer.toFixed(0)}s)`;
  }

  update(dt: number): boolean {
    if (!this.started || this.status !== MissionStatus.ACTIVE) return false;

    this.timer -= dt;

    if (this.timer <= 0) {
      this.fail();
      return false;
    }

    this.description = `Time: ${this.timer.toFixed(0)}s - Checkpoint ${this.currentCheckpoint + 1}/${this.checkpoints.length}`;

    return false; // Completed externally when all checkpoints reached
  }

  advanceCheckpoint(): boolean {
    this.currentCheckpoint++;
    if (this.currentCheckpoint >= this.checkpoints.length) {
      this.status = MissionStatus.COMPLETED;
      return true;
    }
    return false;
  }

  getCurrentCheckpoint(): THREE.Vector3 {
    if (this.currentCheckpoint < this.checkpoints.length) {
      return this.checkpoints[this.currentCheckpoint];
    }
    return this.position;
  }

  getCheckpointIndex(): number {
    return this.currentCheckpoint;
  }

  getTotalCheckpoints(): number {
    return this.checkpoints.length;
  }

  getTimer(): number {
    return this.timer;
  }

  fail(): void {
    this.status = MissionStatus.FAILED;
    this.description = 'Time ran out! Mission failed.';
  }
}
