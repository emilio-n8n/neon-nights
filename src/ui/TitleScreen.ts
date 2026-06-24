export class TitleScreen {
  private container: HTMLDivElement;
  private onStartCallback: (() => void) | null = null;
  private particles: { x: number; y: number; speed: number; size: number; alpha: number }[] = [];

  constructor() {
    this.container = document.createElement('div');
    this.container.id = 'title-screen';
    this.container.style.cssText = `
      position: fixed; top: 0; left: 0; width: 100%; height: 100%;
      z-index: 100; background: linear-gradient(180deg, #0a0a1a 0%, #1a1a3a 50%, #0a0a1a 100%);
      display: flex; flex-direction: column; align-items: center;
      justify-content: center; font-family: 'Courier New', monospace;
      color: white; user-select: none; overflow: hidden;
    `;

    // Generate background particles (stars/city lights)
    for (let i = 0; i < 100; i++) {
      this.particles.push({
        x: Math.random(),
        y: Math.random(),
        speed: 0.1 + Math.random() * 0.3,
        size: 1 + Math.random() * 3,
        alpha: 0.2 + Math.random() * 0.8,
      });
    }

    // Title
    const title = document.createElement('h1');
    title.textContent = 'NEON NIGHTS';
    title.style.cssText = `
      font-size: 72px; font-weight: bold; letter-spacing: 12px;
      background: linear-gradient(90deg, #ff00ff, #00ffff, #ff00ff);
      background-size: 200% auto;
      -webkit-background-clip: text; -webkit-text-fill-color: transparent;
      background-clip: text;
      text-shadow: none;
      margin-bottom: 10px; animation: gradientShift 3s ease infinite;
    `;
    this.container.appendChild(title);

    // Add keyframes for gradient animation
    const style = document.createElement('style');
    style.textContent = `
      @keyframes gradientShift {
        0% { background-position: 0% center; }
        50% { background-position: 100% center; }
        100% { background-position: 0% center; }
      }
      @keyframes pulse {
        0%, 100% { opacity: 0.6; }
        50% { opacity: 1; }
      }
    `;
    document.head.appendChild(style);

    // Subtitle
    const subtitle = document.createElement('p');
    subtitle.textContent = 'An Open World Action Game';
    subtitle.style.cssText = `
      font-size: 16px; letter-spacing: 4px; opacity: 0.7; margin-bottom: 60px;
    `;
    this.container.appendChild(subtitle);

    // Instructions
    const instructions = document.createElement('div');
    instructions.style.cssText = `
      font-size: 14px; opacity: 0.6; text-align: center; line-height: 2;
      margin-bottom: 40px;
    `;
    instructions.innerHTML = `
      ZQSD: Move | Shift: Run | E: Interact<br>
      Mouse: Look | LMB: Shoot | RMB: Aim
    `;
    this.container.appendChild(instructions);

    // Play button
    const button = document.createElement('button');
    button.textContent = 'PLAY';
    button.style.cssText = `
      font-size: 24px; font-weight: bold; padding: 15px 60px;
      background: transparent; border: 2px solid #00ffff;
      color: #00ffff; cursor: pointer; letter-spacing: 4px;
      transition: all 0.3s; font-family: 'Courier New', monospace;
    `;
    button.addEventListener('mouseenter', () => {
      button.style.background = 'rgba(0,255,255,0.15)';
      button.style.boxShadow = '0 0 20px rgba(0,255,255,0.3)';
    });
    button.addEventListener('mouseleave', () => {
      button.style.background = 'transparent';
      button.style.boxShadow = 'none';
    });
    button.addEventListener('click', () => {
      if (this.onStartCallback) this.onStartCallback();
    });
    this.container.appendChild(button);

    // Controls hint
    const version = document.createElement('p');
    version.textContent = 'v1.0 | Keyboard + Mouse';
    version.style.cssText = `
      position: absolute; bottom: 20px; font-size: 11px; opacity: 0.3;
    `;
    this.container.appendChild(version);

    document.body.appendChild(this.container);
  }

  show(onStart: () => void): void {
    this.onStartCallback = onStart;
    this.container.style.display = 'flex';
  }

  hide(): void {
    this.container.style.display = 'none';
  }

  update(dt: number): void {
    // Animate background cursor
    const cursor = document.createElement('div');
  }

  destroy(): void {
    if (this.container.parentNode) {
      document.body.removeChild(this.container);
    }
  }
}
