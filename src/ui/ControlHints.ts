import { InputManager } from '../core/InputManager';
import { EventBus, Events } from '../core/EventBus';
import { PlayerController } from '../controllers/PlayerController';
import { VehicleController } from '../controllers/VehicleController';

export class ControlHints {
  private container: HTMLDivElement;
  private input: InputManager;
  private hintText = '';
  private subHintText = '';
  private visible = true;

  private readonly HINT_STYLES: Record<string, { text: string; subtext?: string }> = {
    onFoot: {
      text: 'W/S: Move  |  A/D: Strafe  |  Shift: Run  |  E: Interact',
      subtext: 'Mouse: Look  |  LMB: Shoot  |  RMB: Aim',
    },
    nearVehicle: {
      text: 'E: Steal Vehicle',
    },
    driving: {
      text: 'W: Gas  |  S: Brake  |  A/D: Steer  |  Shift: Handbrake  |  E: Exit',
      subtext: 'H: Horn',
    },
    armed: {
      text: 'LMB: Shoot  |  RMB: Aim  |  R: Reload  |  1/2: Switch Weapon',
    },
    nearMission: {
      text: 'Enter the marker to start mission',
    },
  };

  constructor(input: InputManager, eventBus: EventBus) {
    this.input = input;
    this.container = document.createElement('div');
    this.container.id = 'control-hints';
    this.container.style.cssText = `
      position: fixed; bottom: 20px; left: 50%; transform: translateX(-50%);
      z-index: 12; text-align: center; pointer-events: none;
      font-family: 'Courier New', monospace; color: white;
      text-shadow: 1px 1px 3px rgba(0,0,0,0.8);
      transition: opacity 0.3s;
    `;
    document.body.appendChild(this.container);
  }

  update(player: PlayerController, vehicles: VehicleController): void {
    // Determine context
    if (vehicles.isOccupied) {
      this.showHint('driving');
    } else if (player.player.currentWeapon) {
      this.showHint('armed');
    } else {
      this.showHint('onFoot');
    }
  }

  private showHint(type: string): void {
    const hint = this.HINT_STYLES[type];
    if (!hint) return;

    let html = `<div style="font-size: 13px; background: rgba(0,0,0,0.5); padding: 6px 14px; border-radius: 4px;">${hint.text}</div>`;
    if (hint.subtext) {
      html += `<div style="font-size: 11px; opacity: 0.7; margin-top: 4px;">${hint.subtext}</div>`;
    }
    this.container.innerHTML = html;
  }

  setVisible(v: boolean): void {
    this.visible = v;
    this.container.style.opacity = v ? '1' : '0';
  }

  destroy(): void {
    document.body.removeChild(this.container);
  }
}
