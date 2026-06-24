import { EventBus, Events } from '../core/EventBus';
import { GameStateData } from '../core/GameState';

export class HUD {
  private container: HTMLDivElement;
  private healthBarOuter: HTMLDivElement;
  private healthFillEl: HTMLDivElement;
  private healthLabel: HTMLDivElement;
  private moneyEl: HTMLDivElement;
  private starsEl: HTMLDivElement;
  private weaponEl: HTMLDivElement;
  private speedEl: HTMLDivElement;
  private missionEl: HTMLDivElement;
  private damageVignette: HTMLDivElement;

  private money = 0;
  private health = 100;
  private maxHealth = 100;
  private wantedLevel = 0;
  private currentWeapon: string | null = null;
  private missionText = '';
  private missionActive = false;
  private speed = 0;
  private wasDriving = false;

  // Flash animation state
  private starFlashPhase = 0;
  private starFlashTimer = 0;
  private readonly STAR_FLASH_INTERVAL = 0.5; // seconds

  constructor(eventBus: EventBus) {
    // Attach global HUD styles once
    this.injectStyles();

    // Container
    this.container = document.createElement('div');
    this.container.id = 'hud';
    this.container.style.cssText = `
      position: fixed; top: 0; left: 0; width: 100%; height: 100%;
      pointer-events: none; z-index: 10; user-select: none;
    `;
    document.body.appendChild(this.container);

    // ── Money: top-right ──
    this.moneyEl = this.createEl({
      position: 'absolute', top: '20px', right: '20px',
      fontSize: '22px', fontWeight: 'bold', color: '#ffcc00',
      fontFamily: "'Courier New', monospace",
      textShadow: '2px 2px 3px rgba(0,0,0,0.85)',
    });
    this.moneyEl.textContent = '$0';

    // ── Health bar: bottom-left, centered in a bar ──
    const healthOuter = this.createEl({
      position: 'absolute', bottom: '36px', left: '20px',
      width: '220px', height: '22px',
      background: 'rgba(0,0,0,0.65)', border: '2px solid rgba(255,255,255,0.25)',
      borderRadius: '6px', overflow: 'hidden',
    });
    this.healthFillEl = document.createElement('div');
    this.healthFillEl.className = 'hud-health-fill';
    this.healthFillEl.style.cssText = `
      width: 100%; height: 100%;
      background: linear-gradient(90deg, #44cc44, #66ee66);
      border-radius: 4px;
      transition: width 0.25s ease, background 0.4s ease;
    `;
    healthOuter.appendChild(this.healthFillEl);
    this.healthLabel = document.createElement('div');
    this.healthLabel.className = 'hud-health-label';
    this.healthLabel.style.cssText = `
      position: absolute; top: 0; left: 0; width: 100%; height: 100%;
      display: flex; align-items: center; justify-content: center;
      font-size: 12px; font-weight: bold; color: #fff;
      font-family: 'Courier New', monospace;
      text-shadow: 1px 1px 2px rgba(0,0,0,0.9);
    `;
    this.healthLabel.textContent = '100';
    healthOuter.appendChild(this.healthLabel);
    this.healthBarOuter = healthOuter;

    // ── Wanted stars: top-center ──
    this.starsEl = this.createEl({
      position: 'absolute', top: '20px', left: '50%', transform: 'translateX(-50%)',
      fontSize: '30px', letterSpacing: '6px',
      fontFamily: "'Courier New', monospace",
      textShadow: '2px 2px 5px rgba(0,0,0,0.9)',
      transition: 'color 0.2s ease',
    });

    // ── Weapon: bottom-right ──
    this.weaponEl = this.createEl({
      position: 'absolute', bottom: '36px', right: '20px',
      fontSize: '16px', color: '#ddd',
      fontFamily: "'Courier New', monospace",
      textShadow: '1px 1px 3px rgba(0,0,0,0.85)',
    });

    // ── Mission text: top-left (below minimap area) ──
    this.missionEl = this.createEl({
      position: 'absolute', top: '70px', left: '20px',
      fontSize: '15px', color: '#ffcc00',
      fontFamily: "'Courier New', monospace",
      textShadow: '1px 1px 3px rgba(0,0,0,0.85)',
      maxWidth: '420px', lineHeight: '1.4',
      transition: 'opacity 0.3s ease',
    });

    // ── Speed: bottom-center (only visible when driving) ──
    this.speedEl = this.createEl({
      position: 'absolute', bottom: '80px', left: '50%', transform: 'translateX(-50%)',
      fontSize: '14px', color: '#aaddff',
      fontFamily: "'Courier New', monospace",
      opacity: '0', visibility: 'hidden',
      transition: 'opacity 0.35s ease, visibility 0.35s ease',
      textShadow: '1px 1px 3px rgba(0,0,0,0.8)',
    });

    // ── Damage vignette flash: full-screen edge overlay ──
    this.damageVignette = this.createEl({
      position: 'absolute', top: '0', left: '0', width: '100%', height: '100%',
      pointerEvents: 'none',
      opacity: '0',
      transition: 'opacity 0.15s ease',
    });
    this.damageVignette.style.boxShadow = 'inset 0 0 80px 20px rgba(200, 0, 0, 0.6)';

    // ── Event listeners ──
    eventBus.on(Events.MONEY_CHANGED, (amount: number) => {
      this.money = amount;
      this.moneyEl.textContent = `$${amount.toLocaleString()}`;
    });
    eventBus.on(Events.HEALTH_CHANGED, (data: { health: number; maxHealth?: number }) => {
      const prevHealth = this.health;
      this.health = data.health;
      if (data.maxHealth !== undefined) this.maxHealth = data.maxHealth;
      this.updateHealthBar();
      // Flash vignette when taking damage
      if (data.health < prevHealth) {
        this.flashDamageVignette();
      }
    });
    eventBus.on(Events.WANTED_CHANGED, (level: number) => {
      this.wantedLevel = level;
      this.starFlashTimer = 0; // reset flash cycle
    });
    eventBus.on(Events.WEAPON_PICKED_UP, (data: { weapon: string }) => {
      this.currentWeapon = data.weapon;
    });
    eventBus.on(Events.MISSION_STARTED, (data: { description?: string; name?: string }) => {
      this.missionActive = true;
      this.missionText = data.description || data.name || '';
      this.missionEl.style.opacity = '1';
    });
    eventBus.on(Events.MISSION_COMPLETE, () => {
      this.missionActive = false;
      this.missionText = 'Mission Complete!';
      this.missionEl.style.opacity = '1';
      setTimeout(() => {
        this.missionText = '';
        this.missionEl.style.opacity = '0';
      }, 3000);
    });
    eventBus.on(Events.MISSION_FAILED, () => {
      this.missionActive = false;
      this.missionText = 'Mission Failed!';
      this.missionEl.style.opacity = '1';
      setTimeout(() => {
        this.missionText = '';
        this.missionEl.style.opacity = '0';
      }, 3000);
    });
    eventBus.on(Events.PLAYER_DAMAGED, () => {
      this.flashDamageVignette();
    });

    // Initial render
    this.updateHealthBar();
  }

  // ── Inject one-shot <style> tag for keyframes ──
  private injectStyles(): void {
    if (document.getElementById('hud-styles')) return;
    const style = document.createElement('style');
    style.id = 'hud-styles';
    style.textContent = `
      @keyframes hud-star-flash {
        0%, 100% { opacity: 1; transform: translateX(-50%) scale(1); }
        50%      { opacity: 0.6; transform: translateX(-50%) scale(1.08); }
      }
      @keyframes hud-vignette-flash {
        0%   { opacity: 1; }
        100% { opacity: 0; }
      }
    `;
    document.head.appendChild(style);
  }

  private createEl(style: Record<string, string>): HTMLDivElement {
    const el = document.createElement('div');
    el.style.cssText = Object.entries(style)
      .map(([k, v]) => `${k.replace(/[A-Z]/g, m => '-' + m.toLowerCase())}: ${v}`)
      .join('; ');
    this.container.appendChild(el);
    return el;
  }

  // ── Health bar: gradient + color logic ──
  private updateHealthBar(): void {
    const pct = Math.max(0, (this.health / this.maxHealth) * 100);
    this.healthFillEl.style.width = `${pct}%`;
    this.healthLabel.textContent = `${Math.ceil(this.health)}`;

    // Color gradient: green > 60%, yellow 30-60%, red < 30%
    if (pct > 60) {
      this.healthFillEl.style.background =
        'linear-gradient(90deg, #3cb371, #66ee66)';
    } else if (pct > 30) {
      this.healthFillEl.style.background =
        'linear-gradient(90deg, #d4a017, #f0d050)';
    } else {
      this.healthFillEl.style.background =
        'linear-gradient(90deg, #cc3333, #ff5555)';
    }
  }

  // ── Damage vignette flash ──
  private flashDamageVignette(): void {
    this.damageVignette.style.opacity = '1';
    // After a tiny delay, fade out via CSS transition
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        this.damageVignette.style.opacity = '0';
      });
    });
  }

  update(data: GameStateData): void {
    // Money (event-driven already, but sync from data too)
    this.moneyEl.textContent = `$${data.money.toLocaleString()}`;

    // Health
    this.health = data.health;
    this.maxHealth = data.maxHealth;
    this.updateHealthBar();

    // Wanted stars
    this.wantedLevel = data.wantedLevel;
    this.renderStars(data.wantedLevel);

    // Weapon
    this.currentWeapon = data.currentWeapon;
    this.weaponEl.textContent = data.currentWeapon
      ? `[ ${data.currentWeapon.charAt(0).toUpperCase() + data.currentWeapon.slice(1)} ]`
      : '';

    // Speed bottom-center, only visible when driving
    if (data.isDriving) {
      const kmh = Math.floor(this.speed * 3.6);
      this.speedEl.textContent = `${kmh} km/h`;
      if (!this.wasDriving) {
        this.speedEl.style.opacity = '1';
        this.speedEl.style.visibility = 'visible';
      }
    } else {
      if (this.wasDriving) {
        this.speedEl.style.opacity = '0';
        this.speedEl.style.visibility = 'hidden';
      }
    }
    this.wasDriving = data.isDriving;

    // Mission text (overrides from events; data.missionObjective may update)
    const displayed = this.missionText || data.missionObjective || '';
    if (displayed) {
      this.missionEl.textContent = displayed;
      this.missionEl.style.opacity = '1';
    } else {
      this.missionEl.style.opacity = '0';
    }
  }

  setSpeed(speed: number): void {
    this.speed = speed;
  }

  // ── Animate star flash at a fixed rate ──
  animate(dt: number): void {
    if (this.wantedLevel > 0) {
      this.starFlashTimer += dt;
      if (this.starFlashTimer >= this.STAR_FLASH_INTERVAL) {
        this.starFlashTimer -= this.STAR_FLASH_INTERVAL;
        this.starFlashPhase = 1 - this.starFlashPhase; // toggle
      }
      // Apply flash animation using CSS keyframes
      this.starsEl.style.animation = 'hud-star-flash 0.6s ease-in-out infinite';
    } else {
      this.starsEl.style.animation = 'none';
      this.starsEl.style.transform = 'translateX(-50%)';
    }
  }

  private renderStars(level: number): void {
    let str = '';
    for (let i = 0; i < 5; i++) {
      str += i < level ? '★' : '☆';
    }
    this.starsEl.textContent = str;
    this.starsEl.style.color = level > 0 ? '#ff4444' : 'rgba(255,255,255,0.35)';
  }

  reset(): void {
    this.money = 0;
    this.health = 100;
    this.maxHealth = 100;
    this.wantedLevel = 0;
    this.currentWeapon = null;
    this.missionActive = false;
    this.missionText = '';
    this.speed = 0;
    this.wasDriving = false;
    this.starFlashPhase = 0;
    this.starFlashTimer = 0;

    this.moneyEl.textContent = '$0';
    this.updateHealthBar();
    this.renderStars(0);
    this.weaponEl.textContent = '';
    this.speedEl.style.opacity = '0';
    this.speedEl.style.visibility = 'hidden';
    this.missionEl.style.opacity = '0';
    this.damageVignette.style.opacity = '0';
    this.starsEl.style.animation = 'none';
  }

  destroy(): void {
    document.body.removeChild(this.container);
  }
}
