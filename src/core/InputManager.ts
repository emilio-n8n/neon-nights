export interface KeyBindings {
  forward: string;
  backward: string;
  left: string;
  right: string;
  run: string;
  interact: string;
  shoot: string;
  aim: string;
  reload: string;
  weapon1: string;
  weapon2: string;
  pause: string;
  horn: string;
}

export const DEFAULT_KEYS: KeyBindings = {
  forward: 'KeyW',
  backward: 'KeyS',
  left: 'KeyA',
  right: 'KeyD',
  run: 'ShiftLeft',
  interact: 'KeyE',
  shoot: 'Mouse0',
  aim: 'Mouse2',
  reload: 'KeyR',
  weapon1: 'Digit1',
  weapon2: 'Digit2',
  pause: 'Escape',
  horn: 'KeyH',
};

export const FRENCH_KEYS: KeyBindings = {
  forward: 'KeyZ',
  backward: 'KeyS',
  left: 'KeyQ',
  right: 'KeyD',
  run: 'ShiftLeft',
  interact: 'KeyE',
  shoot: 'Mouse0',
  aim: 'Mouse2',
  reload: 'KeyR',
  weapon1: 'Digit1',
  weapon2: 'Digit2',
  pause: 'Escape',
  horn: 'KeyH',
};

export class InputManager {
  private keys: Set<string> = new Set();
  private keysJustPressed: Set<string> = new Set();
  private prevKeys: Set<string> = new Set();
  private _mouseX = 0;
  private _mouseY = 0;
  private _mouseDeltaX = 0;
  private _mouseDeltaY = 0;
  private _mouseSensitivity = 0.003;
  private bindings: KeyBindings;
  private pointerLocked = false;
  private canvas: HTMLCanvasElement | null = null;

  constructor(azerty: boolean = false) {
    this.bindings = azerty ? FRENCH_KEYS : DEFAULT_KEYS;
    this.setupListeners();
  }

  private setupListeners(): void {
    window.addEventListener('keydown', (e) => {
      this.keys.add(e.code);
      this.keysJustPressed.add(e.code);
    });
    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.code);
    });
    window.addEventListener('mousemove', (e) => {
      if (this.pointerLocked) {
        this._mouseDeltaX += e.movementX;
        this._mouseDeltaY += e.movementY;
        this._mouseX += e.movementX;
        this._mouseY += e.movementY;
      }
    });
    window.addEventListener('mousedown', (e) => {
      this.keys.add(`Mouse${e.button}`);
      this.keysJustPressed.add(`Mouse${e.button}`);
    });
    window.addEventListener('mouseup', (e) => {
      this.keys.delete(`Mouse${e.button}`);
    });
    window.addEventListener('pointerlockchange', () => {
      this.pointerLocked = document.pointerLockElement === this.canvas;
    });
  }

  requestPointerLock(canvas: HTMLCanvasElement): void {
    this.canvas = canvas;
    canvas.requestPointerLock();
  }

  update(): void {
    this.keysJustPressed.clear();
    this._mouseDeltaX = 0;
    this._mouseDeltaY = 0;
  }

  isDown(code: string): boolean {
    return this.keys.has(code);
  }

  justPressed(code: string): boolean {
    return this.keysJustPressed.has(code);
  }

  getAction(action: keyof KeyBindings): boolean {
    return this.isDown(this.bindings[action]);
  }

  actionJustPressed(action: keyof KeyBindings): boolean {
    return this.justPressed(this.bindings[action]);
  }

  get mouseX(): number { return this._mouseX; }
  get mouseY(): number { return this._mouseY; }
  get mouseDeltaX(): number { return this._mouseDeltaX; }
  get mouseDeltaY(): number { return this._mouseDeltaY; }
  get sensitivity(): number { return this._mouseSensitivity; }
  set sensitivity(v: number) { this._mouseSensitivity = v; }
  get isPointerLocked(): boolean { return this.pointerLocked; }
  get bindingsMap(): KeyBindings { return this.bindings; }
}
