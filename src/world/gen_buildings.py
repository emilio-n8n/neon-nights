import os

OUTPUT = '/teamspace/studios/this_studio/game/src/world/Buildings.ts'

content = '''import * as THREE from 'three';
import { Block } from './RoadNetwork';

const BUILDING_COLORS = ['#666677', '#778899', '#556677', '#887766', '#334455', '#99aabb', '#5c5c6e', '#7a8b8b', '#8a9ba8', '#6b7b8d'];

// Neon sign colors - bright emissive colors for signs on building faces
const NEON_COLORS = [0xff00ff, 0x00ffff, 0xffff00, 0xff0000, 0x00ff00, 0xff8800, 0x00ff88, 0xff4488, 0x88ff00, 0x0088ff];

// Window grid colors (lit windows at night)
const WINDOW_LIT_COLORS = [0xffddaa, 0xffcc88, 0x88ccff, 0xaaddff, 0xffeecc];

// Architecture style variants for variety
enum ArchStyle {
  STANDARD,
  STEPPED,
  TOWER,
  WEDGE,
  ARCADE,
}

export class Buildings {
  private scene: THREE.Scene;
  meshes: THREE.Object3D[] = [];
  private materials: Map<string, THREE.MeshStandardMaterial> = new Map();

  constructor(scene: THREE.Scene) {
    this.scene = scene;
  }

  generate(blocks: Block[]): void {
    for (const block of blocks) {
      if (block.isEmpty) continue;
      for (const fp of block.buildingFootprints) {
        this.createBuilding(block.cx + fp.x, block.cz + fp.z, fp.w, fp.d, fp.h);
      }
    }
  }

  private pickStyle(h: number): ArchStyle {
    const roll = Math.random();
    if (h > 60) {
      if (roll < 0.3) return ArchStyle.TOWER;
      if (roll < 0.55) return ArchStyle.STEPPED;
      if (roll < 0.75) return ArchStyle.WEDGE;
      return ArchStyle.STANDARD;
    }
    if (h > 35) {
      if (roll < 0.25) return ArchStyle.STEPPED;
      if (roll < 0.45) return ArchStyle.ARCADE;
      if (roll < 0.6) return ArchStyle.WEDGE;
      return ArchStyle.STANDARD;
    }
    if (roll < 0.2) return ArchStyle.ARCADE;
    return ArchStyle.STANDARD;
  }

  private createBuilding(cx: number, cz: number, w: number, d: number, h: number): THREE.Object3D {
    const color = BUILDING_COLORS[Math.floor(Math.random() * BUILDING_COLORS.length)];
    const style = this.pickStyle(h);

'''

with open(OUTPUT, 'a') as f:
    f.write(content)
print("Part 1 done (" + str(len(content)) + " bytes)")
