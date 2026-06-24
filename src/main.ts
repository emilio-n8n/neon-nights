import { Game } from './Game';

function init(): void {
  const app = document.getElementById('app');
  if (!app) {
    document.body.innerHTML = '<div id="app"></div>';
  }
  const container = document.getElementById('app')!;

  const canvas = document.createElement('canvas');
  canvas.id = 'game-canvas';
  canvas.style.width = '100%';
  canvas.style.height = '100%';
  container.appendChild(canvas);

  const game = new Game(canvas);
  game.start();

  function animate(timestamp: number): void {
    game.update(timestamp);
    requestAnimationFrame(animate);
  }
  requestAnimationFrame(animate);
}

init();
