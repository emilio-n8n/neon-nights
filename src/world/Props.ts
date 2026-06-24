import * as THREE from 'three';
import { RoadNetwork, ROAD_WIDTH } from './RoadNetwork';

export class Props {
  private scene: THREE.Scene;
  meshes: THREE.Object3D[] = [];
  private streetLights: THREE.Object3D[] = [];

  constructor(scene: THREE.Scene) {
    this.scene = scene;
  }

  generate(rn: RoadNetwork): void {
    this.createStreetLights(rn);
    this.createTrafficLights(rn);
    this.createBenches(rn);
    this.createTrashCans(rn);
    this.createTrees(rn);
  }

  private createStreetLights(rn: RoadNetwork): void {
    for (const seg of rn.roadSegments) {
      const length = seg.start.distanceTo(seg.end);
      if (length < 50) continue;
      const count = Math.floor(length / 25);
      for (let i = 1; i < count; i++) {
        const t = i / count;
        const x = seg.start.x + (seg.end.x - seg.start.x) * t;
        const z = seg.start.z + (seg.end.z - seg.start.z) * t;
        const offset = ROAD_WIDTH / 2 + 1;
        if (seg.direction === 'ew') {
          this.placeLight(x, z - offset, 0);
          this.placeLight(x, z + offset, Math.PI);
        } else {
          this.placeLight(x - offset, z, -Math.PI / 2);
          this.placeLight(x + offset, z, Math.PI / 2);
        }
      }
    }
  }

  private placeLight(x: number, z: number, rotY: number): void {
    const group = new THREE.Group();
    const poleMat = new THREE.MeshStandardMaterial({ color: 0x444444, metalness: 0.6, roughness: 0.4 });
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 5, 8), poleMat);
    pole.position.y = 2.5;
    group.add(pole);

    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.05, 0.05), poleMat);
    arm.position.set(0.4, 4.8, 0);
    group.add(arm);

    const lightMat = new THREE.MeshStandardMaterial({
      color: 0xffffaa,
      emissive: 0xffffaa,
      emissiveIntensity: 0.5,
    });
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 8), lightMat);
    bulb.position.set(0.8, 4.75, 0);
    group.add(bulb);

    group.position.set(x, 0, z);
    group.rotation.y = rotY;
    group.userData.isStreetLight = true;
    group.userData.bulb = bulb;
    this.scene.add(group);
    this.meshes.push(group);
    this.streetLights.push(group);
  }

  private createTrafficLights(rn: RoadNetwork): void {
    for (const inter of rn.intersections) {
      const offsets = [
        { x: -ROAD_WIDTH / 2 - 0.5, z: -ROAD_WIDTH / 2 - 0.5, rot: 0 },
        { x: ROAD_WIDTH / 2 + 0.5, z: -ROAD_WIDTH / 2 - 0.5, rot: Math.PI / 2 },
        { x: ROAD_WIDTH / 2 + 0.5, z: ROAD_WIDTH / 2 + 0.5, rot: Math.PI },
        { x: -ROAD_WIDTH / 2 - 0.5, z: ROAD_WIDTH / 2 + 0.5, rot: -Math.PI / 2 },
      ];
      for (const off of offsets) {
        const group = new THREE.Group();
        const poleMat = new THREE.MeshStandardMaterial({ color: 0x555555 });
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 3, 6), poleMat);
        pole.position.y = 1.5;
        group.add(pole);

        const boxMat = new THREE.MeshStandardMaterial({ color: 0x222222 });
        const box = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.8, 0.3), boxMat);
        box.position.y = 3.2;
        group.add(box);

        // Three lights (red, yellow, green)
        const colors = [0xff3333, 0xffcc00, 0x33ff33];
        for (let i = 0; i < 3; i++) {
          const lightMat = new THREE.MeshStandardMaterial({
            color: colors[i],
            emissive: colors[i],
            emissiveIntensity: 0.1,
          });
          const light = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 8), lightMat);
          light.position.set(0, 3.5 - i * 0.25, 0.16);
          light.userData.lightIndex = i;
          light.userData.baseIntensity = 0.1;
          group.add(light);
        }

        group.position.set(inter.position.x + off.x, 0, inter.position.z + off.z);
        group.rotation.y = off.rot;
        group.userData.isTrafficLight = true;
        group.userData.intersectionIndex = inter.index;
        this.scene.add(group);
        this.meshes.push(group);
      }
    }
  }

  private createBenches(rn: RoadNetwork): void {
    let count = 0;
    for (const sw of rn.sidewalks) {
      if (count > 30) break;
      const length = sw.start.distanceTo(sw.end);
      if (length > 30 && Math.random() < 0.3) {
        const t = 0.3 + Math.random() * 0.4;
        const x = sw.start.x + (sw.end.x - sw.start.x) * t;
        const z = sw.start.z + (sw.end.z - sw.start.z) * t;
        this.placeBench(x, z, Math.atan2(sw.end.x - sw.start.x, sw.end.z - sw.start.z));
        count++;
      }
    }
  }

  private placeBench(x: number, z: number, rot: number): void {
    const group = new THREE.Group();
    const mat = new THREE.MeshStandardMaterial({ color: 0x8B4513 });
    const seat = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.08, 0.4), mat);
    seat.position.y = 0.3;
    group.add(seat);

    const metalMat = new THREE.MeshStandardMaterial({ color: 0x333333, metalness: 0.5 });
    for (let side = -1; side <= 1; side += 2) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.3, 0.04), metalMat);
      leg.position.set(side * 0.5, 0.15, 0);
      group.add(leg);
    }

    const back = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.3, 0.04), mat);
    back.position.set(0, 0.5, -0.2);
    group.add(back);

    group.position.set(x, 0.5, z);
    group.rotation.y = rot;
    this.scene.add(group);
    this.meshes.push(group);
  }

  private createTrashCans(rn: RoadNetwork): void {
    let count = 0;
    for (const seg of rn.roadSegments) {
      if (count > 40) break;
      if (Math.random() < 0.15) {
        const t = Math.random();
        const x = seg.start.x + (seg.end.x - seg.start.x) * t;
        const z = seg.start.z + (seg.end.z - seg.start.z) * t;
        const offset = ROAD_WIDTH / 2 + 1.5;
        const g = new THREE.Group();
        const mat = new THREE.MeshStandardMaterial({ color: 0x556655 });
        const can = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.25, 0.5, 8), mat);
        can.position.y = 0.25;
        g.add(can);
        const rim = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.03, 4, 8), mat);
        rim.position.y = 0.5;
        rim.rotation.x = Math.PI / 2;
        g.add(rim);
        if (seg.direction === 'ew') {
          g.position.set(x, 0.5, z + offset);
        } else {
          g.position.set(x + offset, 0.5, z);
        }
        this.scene.add(g);
        this.meshes.push(g);
        count++;
      }
    }
  }

  private createTrees(rn: RoadNetwork): void {
    // Trees in park area
    for (let x = -80; x <= 80; x += 12) {
      for (let z = -80; z <= 80; z += 12) {
        if (Math.random() < 0.4) {
          const g = new THREE.Group();
          const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5d3a1a });
          const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.2, 2, 6), trunkMat);
          trunk.position.y = 1;
          g.add(trunk);
          const leafMat = new THREE.MeshStandardMaterial({ color: 0x2d7a2d });
          const leaves = new THREE.Mesh(new THREE.SphereGeometry(0.8, 6, 6), leafMat);
          leaves.position.set(Math.random() * 0.5 - 0.25, 2.5, Math.random() * 0.5 - 0.25);
          leaves.scale.y = 0.8;
          g.add(leaves);
          g.position.set(x + Math.random() * 4 - 2, 0.5, z + Math.random() * 4 - 2);
          this.scene.add(g);
          this.meshes.push(g);
        }
      }
    }

    // Some trees along sidewalks
    let treeCount = 0;
    for (const sw of rn.sidewalks) {
      if (treeCount > 25) break;
      if (Math.random() < 0.1) {
        const t = Math.random();
        const x = sw.start.x + (sw.end.x - sw.start.x) * t;
        const z = sw.start.z + (sw.end.z - sw.start.z) * t;
        // Offset from sidewalk
        const dx = sw.end.x - sw.start.x;
        const dz = sw.end.z - sw.start.z;
        const len = Math.sqrt(dx * dx + dz * dz) || 1;
        const px = -dz / len * 2;
        const pz = dx / len * 2;

        const g = new THREE.Group();
        const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5d3a1a });
        const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.18, 1.5, 6), trunkMat);
        trunk.position.y = 0.75;
        g.add(trunk);
        const leafMat = new THREE.MeshStandardMaterial({ color: 0x2d7a2d });
        const leaves = new THREE.Mesh(new THREE.SphereGeometry(0.7, 6, 6), leafMat);
        leaves.position.y = 2;
        leaves.scale.y = 0.8;
        g.add(leaves);
        g.position.set(x + px, 0.5, z + pz);
        this.scene.add(g);
        this.meshes.push(g);
        treeCount++;
      }
    }
  }

  setNightMode(on: boolean): void {
    const intensity = on ? 1.0 : 0.0;
    for (const light of this.streetLights) {
      const bulb = light.userData.bulb as THREE.Mesh;
      if (bulb && bulb.material instanceof THREE.MeshStandardMaterial) {
        bulb.material.emissiveIntensity = intensity;
      }
    }
  }

  clear(): void {
    for (const mesh of this.meshes) {
      if (mesh.parent) this.scene.remove(mesh);
      mesh.traverse((child) => {
        if (child instanceof THREE.Mesh) {
          child.geometry.dispose();
          if (Array.isArray(child.material)) {
            child.material.forEach(m => m.dispose());
          } else {
            child.material.dispose();
          }
        }
      });
    }
    this.meshes = [];
    this.streetLights = [];
  }
}
