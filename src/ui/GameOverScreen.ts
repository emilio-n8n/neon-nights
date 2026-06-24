import { EventBus, Events } from '../core/EventBus';

export class GameOverScreen {
  private container: HTMLDivElement;
  private scoreEl: HTMLDivElement;
  private onRestartCallback: (() => void) | null = null;
  private shown = false;

  constructor(eventBus: EventBus) {
    this.container = document.createElement('div');
    this.container.id = 'gameover-screen';
    this.container.style.cssText = `
      position: fixed; top: 0; left: 0; width: 100%; height: 100%;
      z-index: 100; background: rgba(0,0,0,0.85);
      display: none; flex-direction: column; align-items: center;
      justify-content: center; font-family: 'Courier New', monospace;
      color: white; user-select: none;
    `;

    // Title
    const title = document.createElement('h1');
    title.textContent = 'WASTED';
    title.style.cssText = `
      font-size: 80px; font-weight: bold; letter-spacing: 8px;
      color: #ff3333; margin-bottom: 20px;
      text-shadow: 0 0 40px rgba(255,0,0,0.5);
    `;
    this.container.appendChild(title);

    // Score
    this.scoreEl = document.createElement('div');
    this.scoreEl.style.cssText = `
      font-size: 28px; margin-bottom: 50px; letter-spacing: 2px;
    `;
    this.container.appendChild(this.scoreEl);

    // Restart button
    const button = document.createElement('button');
    button.textContent = 'PLAY AGAIN';
    button.style.cssText = `
      font-size: 20px; font-weight: bold; padding: 12px 50px;
      background: transparent; border: 2px solid #ff3333;
      color: #ff3333; cursor: pointer; letter-spacing: 4px;
      transition: all 0.3s; font-family: 'Courier New', monospace;
    `;
    button.addEventListener('mouseenter', () => {
      button.style.background = 'rgba(255,50,50,0.2)';
    });
    button.addEventListener('mouseleave', () => {
      button.style.background = 'transparent';
    });
    button.addEventListener('click', () => {
      if (this.onRestartCallback) this.onRestartCallback();
    });
    this.container.appendChild(button);

    // Tip
    const tip = document.createElement('p');
    tip.textContent = 'Tip: Stay aware of your surroundings and use vehicles to escape!';
    tip.style.cssText = `
      position: absolute; bottom: 40px; font-size: 12px; opacity: 0.5;
    `;
    this.container.appendChild(tip);

    document.body.appendChild(this.container);
  }

  show(score: number, onRestart: () => void): void {
    if (this.shown) return;
    this.shown = true;
    this.onRestartCallback = onRestart;
    this.scoreEl.textContent = `Final Score: $${score}`;
    this.container.style.display = 'flex';
  }

  hide(): void {
    this.shown = false;
    this.container.style.display = 'none';
  }

  destroy(): void {
    if (this.container.parentNode) {
      document.body.removeChild(this.container);
    }
  }
}
