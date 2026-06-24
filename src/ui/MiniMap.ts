import * as THREE from 'three';
import { EventBus } from '../core/EventBus';
import { CityGenerator } from '../world/CityGenerator';
import { PlayerController } from '../controllers/PlayerController';
import { VehicleController } from '../controllers/VehicleController';
import { WantedSystem } from '../systems/WantedSystem';
import { MissionSystem } from '../systems/MissionSystem';
import { MissionStatus } from '../missions/BaseMission';

export class MiniMap {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private city: CityGenerator;
  private size = 200;
  private scale = 0.15; // world units per pixel

  constructor(eventBus: EventBus, city: CityGenerator) {
    this.city = city;

    // Create canvas
    this.canvas = document.createElement('canvas');
    this.canvas.id = 'minimap';
    this.canvas.width = this.size;
    this.canvas.height = this.size;
    this.canvas.style.cssText = `
      position: fixed; top: 20px; left: 20px; z-index: 11;
      border: 2px solid rgba(255,255,255,0.3);
      border-radius: 4px; background: rgba(0,0,0,0.5);
      pointer-events: none;
    `;
    document.body.appendChild(this.canvas);

    this.ctx = this.canvas.getContext('2d')!;
  }

  update(
    player: PlayerController,
    vehicles: VehicleController,
    wanted: WantedSystem,
    missions: MissionSystem
  ): void {
    const ctx = this.ctx;
    const half = this.size / 2;
    const sc = this.scale;

    ctx.clearRect(0, 0, this.size, this.size);

    // Dim background
    ctx.fillStyle = 'rgba(0,20,40,0.8)';
    ctx.fillRect(0, 0, this.size, this.size);

    // Player position in minimap space
    const playerPos = player.position;
    const px = half - playerPos.x * sc;
    const pz = half - playerPos.z * sc;

    // Draw roads
    ctx.strokeStyle = 'rgba(100,100,100,0.5)';
    ctx.lineWidth = 2;
    for (const seg of this.city.roadNetwork.roadSegments) {
      const sx = half - seg.start.x * sc;
      const sz = half - seg.start.z * sc;
      const ex = half - seg.end.x * sc;
      const ez = half - seg.end.z * sc;
      ctx.beginPath();
      ctx.moveTo(sx, sz);
      ctx.lineTo(ex, ez);
      ctx.stroke();
    }

    // Draw buildings (as small rectangles)
    ctx.fillStyle = 'rgba(150,150,160,0.4)';
    for (const block of this.city.roadNetwork.blocks) {
      if (block.isEmpty) {
        ctx.fillStyle = 'rgba(50,120,50,0.3)';
        const bx = half - block.cx * sc;
        const bz = half - block.cz * sc;
        ctx.fillRect(bx - block.width * sc / 2, bz - block.depth * sc / 2,
                     block.width * sc, block.depth * sc);
        ctx.fillStyle = 'rgba(150,150,160,0.4)';
        continue;
      }
    }

    // Draw mission markers
    const missionPositions = missions.getMissionPositions();
    ctx.fillStyle = '#ffcc00';
    for (const mp of missionPositions) {
      const mx = half - mp.x * sc;
      const mz = half - mp.z * sc;
      ctx.beginPath();
      ctx.arc(mx, mz, 4, 0, Math.PI * 2);
      ctx.fill();
    }

    // Draw police positions
    ctx.fillStyle = '#ff4444';
    const policePositions = wanted.wantedLevel > 0 ? this.getPolicePositions() : [];
    for (const pp of policePositions) {
      const px2 = half - pp.x * sc;
      const pz2 = half - pp.z * sc;
      ctx.beginPath();
      ctx.arc(px2, pz2, 3, 0, Math.PI * 2);
      ctx.fill();
    }

    // Draw player (triangle indicating direction)
    const angle = player.player && player.player.mesh ? player.player.mesh.rotation.y : 0;
    ctx.save();
    ctx.translate(px, pz);
    ctx.rotate(-angle);
    ctx.fillStyle = '#44aaff';
    ctx.beginPath();
    ctx.moveTo(6, 0);
    ctx.lineTo(-4, -4);
    ctx.lineTo(-4, 4);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // Border
    ctx.strokeStyle = 'rgba(255,255,255,0.3)';
    ctx.lineWidth = 1;
    ctx.strokeRect(0, 0, this.size, this.size);
  }

  private getPolicePositions(): THREE.Vector3[] {
    // This will be set externally by the police system
    return [];
  }

  setPolicePositions(positions: THREE.Vector3[]): void {
    // Store externally for drawing
    (this as any)._policePositions = positions;
  }

  destroy(): void {
    document.body.removeChild(this.canvas);
  }
}
