import { EventBus, Events } from '../core/EventBus';

export class WantedSystem {
  private eventBus: EventBus;
  private _wantedLevel = 0;
  private lineOfSightBroken = false;
  private graceTimer = 0;
  private decayTimer = 0;
  private readonly GRACE_PERIOD = 8;
  private readonly PER_STAR_DECAY_TIME = 12;

  constructor(eventBus: EventBus) {
    this.eventBus = eventBus;

    this.eventBus.on(Events.PLAYER_STEAL_VEHICLE, () => this.addStars(1));
    this.eventBus.on(Events.PLAYER_FIRE_WEAPON, () => this.addStars(2));
    this.eventBus.on(Events.PLAYER_HIT_NPC, () => this.addStars(1));
  }

  get wantedLevel(): number {
    return this._wantedLevel;
  }

  addStars(amount: number): void {
    const oldLevel = this._wantedLevel;
    this._wantedLevel = Math.min(5, this._wantedLevel + amount);
    if (this._wantedLevel !== oldLevel) {
      this.eventBus.emit(Events.WANTED_CHANGED, this._wantedLevel);
    }
    this.resetDecay();
  }

  setLineOfSightBroken(broken: boolean): void {
    if (broken && !this.lineOfSightBroken) {
      this.graceTimer = this.GRACE_PERIOD;
    }
    this.lineOfSightBroken = broken;
  }

  private resetDecay(): void {
    this.graceTimer = this.GRACE_PERIOD;
    this.decayTimer = 0;
    this.lineOfSightBroken = false;
  }

  update(dt: number): void {
    if (this._wantedLevel <= 0) return;

    if (this.lineOfSightBroken) {
      if (this.graceTimer > 0) {
        this.graceTimer -= dt;
      } else {
        this.decayTimer += dt;
        const neededTime = this._wantedLevel * this.PER_STAR_DECAY_TIME;
        if (this.decayTimer >= neededTime) {
          this._wantedLevel = Math.max(0, this._wantedLevel - 1);
          this.decayTimer = 0;
          this.eventBus.emit(Events.WANTED_CHANGED, this._wantedLevel);
        }
      }
    }
  }

  reset(): void {
    this._wantedLevel = 0;
    this.lineOfSightBroken = false;
    this.graceTimer = 0;
    this.decayTimer = 0;
    this.eventBus.emit(Events.WANTED_CHANGED, 0);
  }
}
