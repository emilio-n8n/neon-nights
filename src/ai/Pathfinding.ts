import * as THREE from 'three';
import { RoadNetwork, Intersection } from '../world/RoadNetwork';

interface PathNode {
  index: number;
  position: THREE.Vector3;
  gScore: number;
  fScore: number;
  parent: PathNode | null;
}

export class Pathfinding {
  private roadNetwork: RoadNetwork;

  constructor(roadNetwork: RoadNetwork) {
    this.roadNetwork = roadNetwork;
  }

  findPath(from: THREE.Vector3, to: THREE.Vector3): THREE.Vector3[] {
    const graph = this.roadNetwork.getRoadGraph();
    const intersections = this.roadNetwork.intersections;

    if (intersections.length === 0) return [to.clone()];

    // Find closest intersections to from/to
    const startIdx = this.findClosest(from);
    const endIdx = this.findClosest(to);

    if (startIdx === -1 || endIdx === -1) return [to.clone()];
    if (startIdx === endIdx) return [to.clone()];

    // A* search
    const openSet: PathNode[] = [];
    const closedSet = new Set<number>();

    const startNode: PathNode = {
      index: startIdx,
      position: intersections[startIdx].position.clone(),
      gScore: 0,
      fScore: from.distanceTo(intersections[startIdx].position),
      parent: null,
    };

    openSet.push(startNode);

    while (openSet.length > 0) {
      // Find lowest fScore
      let minIdx = 0;
      for (let i = 1; i < openSet.length; i++) {
        if (openSet[i].fScore < openSet[minIdx].fScore) {
          minIdx = i;
        }
      }

      const current = openSet[minIdx];

      if (current.index === endIdx) {
        return this.reconstructPath(current, intersections);
      }

      openSet.splice(minIdx, 1);
      closedSet.add(current.index);

      // Check neighbors
      const neighbors = graph.get(current.index);
      if (!neighbors) continue;

      for (const neighborIdx of neighbors) {
        if (closedSet.has(neighborIdx)) continue;

        const neighbor = intersections[neighborIdx];
        if (!neighbor) continue;

        const tentativeG = current.gScore + current.position.distanceTo(neighbor.position);

        // Check if in open set
        const existingIdx = openSet.findIndex(n => n.index === neighborIdx);
        if (existingIdx !== -1) {
          if (tentativeG >= openSet[existingIdx].gScore) continue;
          openSet[existingIdx].gScore = tentativeG;
          openSet[existingIdx].fScore = tentativeG + neighbor.position.distanceTo(intersections[endIdx].position);
          openSet[existingIdx].parent = current;
        } else {
          openSet.push({
            index: neighborIdx,
            position: neighbor.position.clone(),
            gScore: tentativeG,
            fScore: tentativeG + neighbor.position.distanceTo(intersections[endIdx].position),
            parent: current,
          });
        }
      }
    }

    // No path found, go directly
    return [to.clone()];
  }

  private findClosest(pos: THREE.Vector3): number {
    let minDist = Infinity;
    let closest = -1;
    for (const inter of this.roadNetwork.intersections) {
      const dist = pos.distanceTo(inter.position);
      if (dist < minDist) {
        minDist = dist;
        closest = inter.index;
      }
    }
    return closest;
  }

  private reconstructPath(node: PathNode, intersections: Intersection[]): THREE.Vector3[] {
    const path: THREE.Vector3[] = [];
    let current: PathNode | null = node;
    while (current) {
      path.unshift(current.position.clone());
      current = current.parent;
    }
    return path;
  }
}
