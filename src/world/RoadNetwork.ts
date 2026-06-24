import * as THREE from 'three';

export const BLOCK_SIZE = 80;
export const ROAD_WIDTH = 16;
export const CELL_SIZE = BLOCK_SIZE + ROAD_WIDTH; // 96
export const SIDEWALK_WIDTH = 4;

export interface RoadSegment {
  start: THREE.Vector3;
  end: THREE.Vector3;
  width: number;
  direction: 'ns' | 'ew';
  index: number;
}

export interface Intersection {
  position: THREE.Vector3;
  gridX: number;
  gridZ: number;
  ns: 'green' | 'yellow' | 'red';
  ew: 'green' | 'yellow' | 'red';
  timer: number;
  index: number;
}

export interface Block {
  cx: number;
  cz: number;
  width: number;
  depth: number;
  buildingFootprints: { x: number; z: number; w: number; d: number; h: number }[];
  isEmpty: boolean;
}

export class RoadNetwork {
  roadSegments: RoadSegment[] = [];
  intersections: Intersection[] = [];
  blocks: Block[] = [];
  sidewalks: { start: THREE.Vector3; end: THREE.Vector3 }[] = [];

  private _intersectionPositions: Map<string, number> = new Map();

  generate(gridX: number, gridZ: number): void {
    const totalWidth = gridX * CELL_SIZE + ROAD_WIDTH;
    const offset = totalWidth / 2;

    // Create intersections at grid points
    let idx = 0;
    for (let gx = 0; gx <= gridX; gx++) {
      for (let gz = 0; gz <= gridZ; gz++) {
        // Randomly skip some inner intersections for organic feel (20% chance)
        if (gx > 0 && gx < gridX && gz > 0 && gz < gridZ && Math.random() < 0.15) {
          continue;
        }
        const x = gx * CELL_SIZE - offset;
        const z = gz * CELL_SIZE - offset;
        const intersection: Intersection = {
          position: new THREE.Vector3(x, 0, z),
          gridX: gx,
          gridZ: gz,
          ns: 'green',
          ew: 'red',
          timer: (gx + gz) % 2 === 0 ? 3 : 0, // stagger by 3s
          index: idx++,
        };
        // Stagger traffic light starting states
        if ((gx + gz) % 2 === 0) {
          intersection.ns = 'green';
          intersection.ew = 'red';
          intersection.timer = 8 + Math.random() * 4;
        } else {
          intersection.ns = 'red';
          intersection.ew = 'green';
          intersection.timer = 8 + Math.random() * 4;
        }
        this.intersections.push(intersection);
        this._intersectionPositions.set(`${gx},${gz}`, intersection.index);
      }
    }

    // Create road segments between intersections
    let segIdx = 0;
    // Horizontal (EW) roads
    for (let gz = 0; gz <= gridZ; gz++) {
      const z = gz * CELL_SIZE - offset;
      for (let gx = 0; gx < gridX; gx++) {
        const x1 = gx * CELL_SIZE - offset;
        const x2 = (gx + 1) * CELL_SIZE - offset;
        const key1 = `${gx},${gz}`;
        const key2 = `${gx + 1},${gz}`;
        if (this._intersectionPositions.has(key1) && this._intersectionPositions.has(key2)) {
          this.roadSegments.push({
            start: new THREE.Vector3(x1, 0, z),
            end: new THREE.Vector3(x2, 0, z),
            width: ROAD_WIDTH,
            direction: 'ew',
            index: segIdx++,
          });
        }
      }
    }
    // Vertical (NS) roads
    for (let gx = 0; gx <= gridX; gx++) {
      const x = gx * CELL_SIZE - offset;
      for (let gz = 0; gz < gridZ; gz++) {
        const z1 = gz * CELL_SIZE - offset;
        const z2 = (gz + 1) * CELL_SIZE - offset;
        const key1 = `${gx},${gz}`;
        const key2 = `${gx},${gz + 1}`;
        if (this._intersectionPositions.has(key1) && this._intersectionPositions.has(key2)) {
          this.roadSegments.push({
            start: new THREE.Vector3(x, 0, z1),
            end: new THREE.Vector3(x, 0, z2),
            width: ROAD_WIDTH,
            direction: 'ns',
            index: segIdx++,
          });
        }
      }
    }

    // Create sidewalk segments along all roads
    for (const seg of this.roadSegments) {
      const halfRoad = ROAD_WIDTH / 2;
      const sOffset = halfRoad + SIDEWALK_WIDTH / 2;
      if (seg.direction === 'ew') {
        // Sidewalks along north and south sides of road
        this.sidewalks.push({
          start: new THREE.Vector3(seg.start.x, 0, seg.start.z - sOffset),
          end: new THREE.Vector3(seg.end.x, 0, seg.end.z - sOffset),
        });
        this.sidewalks.push({
          start: new THREE.Vector3(seg.start.x, 0, seg.start.z + sOffset),
          end: new THREE.Vector3(seg.end.x, 0, seg.end.z + sOffset),
        });
      } else {
        this.sidewalks.push({
          start: new THREE.Vector3(seg.start.x - sOffset, 0, seg.start.z),
          end: new THREE.Vector3(seg.end.x - sOffset, 0, seg.end.z),
        });
        this.sidewalks.push({
          start: new THREE.Vector3(seg.start.x + sOffset, 0, seg.start.z),
          end: new THREE.Vector3(seg.end.x + sOffset, 0, seg.end.z),
        });
      }
    }

    // Create blocks (the spaces between roads)
    const blockCountX = gridX;
    const blockCountZ = gridZ;
    // Which blocks form the park (center-ish area)
    const parkStartX = Math.floor(blockCountX / 2) - 1;
    const parkStartZ = Math.floor(blockCountZ / 2) - 1;

    for (let bx = 0; bx < blockCountX; bx++) {
      for (let bz = 0; bz < blockCountZ; bz++) {
        const cx = bx * CELL_SIZE + BLOCK_SIZE / 2 - offset;
        const cz = bz * CELL_SIZE + BLOCK_SIZE / 2 - offset;

        // Check if this block is adjacent to a missing intersection
        const hasCornerNW = this._intersectionPositions.has(`${bx},${bz}`);
        const hasCornerNE = this._intersectionPositions.has(`${bx + 1},${bz}`);
        const hasCornerSW = this._intersectionPositions.has(`${bx},${bz + 1}`);
        const hasCornerSE = this._intersectionPositions.has(`${bx + 1},${bz + 1}`);
        const hasAllCorners = hasCornerNW && hasCornerNE && hasCornerSW && hasCornerSE;

        if (!hasAllCorners) continue; // Skip blocks with missing corners

        // Park zone
        const isPark = (bx >= parkStartX && bx < parkStartX + 2 && bz >= parkStartZ && bz < parkStartZ + 2);

        if (isPark) {
          this.blocks.push({
            cx, cz,
            width: BLOCK_SIZE,
            depth: BLOCK_SIZE,
            buildingFootprints: [],
            isEmpty: true,
          });
          continue;
        }

        // Generate building footprints for this block
        const footprints: { x: number; z: number; w: number; d: number; h: number }[] = [];
        const numBuildings = Math.floor(Math.random() * 5) + 1; // 1-5 buildings per block

        let attempts = 0;
        while (footprints.length < numBuildings && attempts < 20) {
          attempts++;
          const bw = BLOCK_SIZE * (0.2 + Math.random() * 0.3);
          const bd = BLOCK_SIZE * (0.2 + Math.random() * 0.3);
          const bxPos = Math.random() * (BLOCK_SIZE - bw - 6) + 3 - BLOCK_SIZE / 2;
          const bzPos = Math.random() * (BLOCK_SIZE - bd - 6) + 3 - BLOCK_SIZE / 2;

          // Check overlap with existing footprints
          let overlap = false;
          for (const f of footprints) {
            if (Math.abs(bxPos - f.x) < (bw + f.w) / 2 + 1 &&
                Math.abs(bzPos - f.z) < (bd + f.d) / 2 + 1) {
              overlap = true;
              break;
            }
          }
          if (!overlap) {
            footprints.push({
              x: bxPos,
              z: bzPos,
              w: bw,
              d: bd,
              h: 15 + Math.random() * 105,
            });
          }
        }

        this.blocks.push({
          cx, cz,
          width: BLOCK_SIZE,
          depth: BLOCK_SIZE,
          buildingFootprints: footprints,
          isEmpty: false,
        });
      }
    }

    this.sortRoadSegments();
  }

  private sortRoadSegments(): void {
    this.roadSegments.sort((a, b) => a.index - b.index);
  }

  getSpawnPoint(): THREE.Vector3 {
    return new THREE.Vector3(0, 0, 0);
  }

  getRandomRoadPoint(): THREE.Vector3 {
    if (this.roadSegments.length === 0) return new THREE.Vector3(0, 0, 0);
    const seg = this.roadSegments[Math.floor(Math.random() * this.roadSegments.length)];
    const t = Math.random();
    const x = seg.start.x + (seg.end.x - seg.start.x) * t;
    const z = seg.start.z + (seg.end.z - seg.start.z) * t;
    return new THREE.Vector3(x, 0, z);
  }

  getClosestRoadPosition(pos: THREE.Vector3): THREE.Vector3 {
    let closest = new THREE.Vector3(0, 0, 0);
    let minDist = Infinity;
    for (const seg of this.roadSegments) {
      const nearest = this.projectOnSegment(pos, seg);
      const dist = pos.distanceTo(nearest);
      if (dist < minDist) {
        minDist = dist;
        closest = nearest;
      }
    }
    return closest;
  }

  private projectOnSegment(pos: THREE.Vector3, seg: RoadSegment): THREE.Vector3 {
    const segVec = new THREE.Vector3().copy(seg.end).sub(seg.start);
    const len = segVec.length();
    if (len === 0) return seg.start.clone();
    const dir = segVec.clone().normalize();
    const toPos = new THREE.Vector3().copy(pos).sub(seg.start);
    const t = Math.max(0, Math.min(len, toPos.dot(dir)));
    return new THREE.Vector3().copy(seg.start).add(dir.multiplyScalar(t));
  }

  getRoadGraph(): Map<number, number[]> {
    const graph = new Map<number, number[]>();
    for (const seg of this.roadSegments) {
      const startIdx = this.findClosestIntersection(seg.start);
      const endIdx = this.findClosestIntersection(seg.end);
      if (startIdx !== -1 && endIdx !== -1) {
        if (!graph.has(startIdx)) graph.set(startIdx, []);
        if (!graph.has(endIdx)) graph.set(endIdx, []);
        graph.get(startIdx)!.push(endIdx);
        graph.get(endIdx)!.push(startIdx);
      }
    }
    return graph;
  }

  private findClosestIntersection(pos: THREE.Vector3): number {
    let minDist = 30;
    let closest = -1;
    for (const inter of this.intersections) {
      const dist = pos.distanceTo(inter.position);
      if (dist < minDist) {
        minDist = dist;
        closest = inter.index;
      }
    }
    return closest;
  }

  getIntersectionAt(gx: number, gz: number): Intersection | undefined {
    const idx = this._intersectionPositions.get(`${gx},${gz}`);
    if (idx === undefined) return undefined;
    return this.intersections[idx];
  }

  updateTrafficLights(dt: number): void {
    for (const inter of this.intersections) {
      inter.timer -= dt;
      if (inter.timer <= 0) {
        if (inter.ns === 'green') {
          inter.ns = 'yellow';
          inter.timer = 3;
        } else if (inter.ns === 'yellow') {
          inter.ns = 'red';
          inter.ew = 'green';
          inter.timer = 8 + Math.random() * 4;
        } else if (inter.ew === 'green') {
          inter.ew = 'yellow';
          inter.timer = 3;
        } else if (inter.ew === 'yellow') {
          inter.ew = 'red';
          inter.ns = 'green';
          inter.timer = 8 + Math.random() * 4;
        }
      }
    }
  }
}
