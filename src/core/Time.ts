export class Time {
  private _deltaTime = 0;
  private _elapsedTime = 0;
  private _frameCount = 0;
  private _fps = 0;
  private _fpsTimer = 0;
  private _physicsAccumulator = 0;
  private readonly _fixedTimeStep = 1 / 60;
  private _timeScale = 1;
  private lastTime = 0;

  update(timestamp: number): void {
    if (this.lastTime === 0) {
      this.lastTime = timestamp;
      this._deltaTime = 1 / 60;
      return;
    }
    const rawDelta = (timestamp - this.lastTime) / 1000;
    this.lastTime = timestamp;
    this._deltaTime = Math.min(rawDelta, 0.05) * this._timeScale;
    this._elapsedTime += this._deltaTime;
    this._frameCount++;
    this._physicsAccumulator += rawDelta * this._timeScale;
    this._fpsTimer += rawDelta;
    if (this._fpsTimer >= 1) {
      this._fps = this._frameCount;
      this._frameCount = 0;
      this._fpsTimer = 0;
    }
  }

  shouldStepPhysics(): boolean {
    if (this._physicsAccumulator >= this._fixedTimeStep) {
      this._physicsAccumulator -= this._fixedTimeStep;
      return true;
    }
    return false;
  }

  get deltaTime(): number { return this._deltaTime; }
  get elapsedTime(): number { return this._elapsedTime; }
  get fps(): number { return this._fps; }
  get fixedTimeStep(): number { return this._fixedTimeStep; }
  get timeScale(): number { return this._timeScale; }
  set timeScale(v: number) { this._timeScale = Math.max(0, v); }
}
