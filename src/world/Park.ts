import * as THREE from 'three';
import { RoadNetwork, BLOCK_SIZE, CELL_SIZE } from './RoadNetwork';

export class Park {
  private scene: THREE.Scene;
  meshes: THREE.Object3D[] = [];

  constructor(scene: THREE.Scene) {
    this.scene = scene;
  }

  generate(rn: RoadNetwork): void {
    const parkBlocks = rn.blocks.filter(b => b.isEmpty);
    if (parkBlocks.length === 0) return;

    const center = new THREE.Vector3();
    for (const b of parkBlocks) {
      center.x += b.cx;
      center.z += b.cz;
    }
    center.x /= parkBlocks.length;
    center.z /= parkBlocks.length;

    const size = BLOCK_SIZE * 2 + 8;

    // Grass
    const grassMat = new THREE.MeshStandardMaterial({
      color: 0x4a8c3f,
      roughness: 0.9,
    });
    const grass = new THREE.Mesh(new THREE.PlaneGeometry(size - 4, size - 4), grassMat);
    grass.rotation.x = -Math.PI / 2;
    grass.position.set(center.x, -0.1, center.z);
    grass.receiveShadow = true;
    this.scene.add(grass);
    this.meshes.push(grass);

    // Paths
    const pathMat = new THREE.MeshStandardMaterial({ color: 0x8B7355, roughness: 1 });
    for (let i = -1; i <= 1; i += 2) {
      for (let j = -1; j <= 1; j += 2) {
        const p = new THREE.Mesh(new THREE.PlaneGeometry(2, size * 0.3), pathMat);
        p.rotation.x = -Math.PI / 2;
        p.position.set(center.x + i * size * 0.25, 0.05, center.z + j * size * 0.25);
        this.scene.add(p);
        this.meshes.push(p);
      }
    }

    // Fountain
    this.createFountain(center.x, center.z);

    // Trees
    for (let i = 0; i < 20; i++) {
      const angle = Math.random() * Math.PI * 2;
      const dist = 5 + Math.random() * (size * 0.35);
      const tx = center.x + Math.cos(angle) * dist;
      const tz = center.z + Math.sin(angle) * dist;
      this.createTree(tx, tz, 0.8 + Math.random() * 0.5);
    }

    // Benches along paths
    for (let i = 0; i < 4; i++) {
      const sign = i < 2 ? -1 : 1;
      const tx = center.x + sign * size * 0.2;
      const tz = center.z + (i % 2 === 0 ? -1 : 1) * size * 0.15;
      this.createBench(tx, tz, Math.PI / 2 * (i % 2 === 0 ? 1 : 0));
    }

    // Park lights (short lamp posts)
    for (let i = 0; i < 6; i++) {
      const angle = Math.random() * Math.PI * 2;
      const dist = 10 + Math.random() * (size * 0.3);
      const lx = center.x + Math.cos(angle) * dist;
      const lz = center.z + Math.sin(angle) * dist;
      this.createParkLight(lx, lz);
    }
  }

  private createTree(x: number, z: number, scale: number): void {
    const g = new THREE.Group();
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5d3a1a });
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.12 * scale, 0.18 * scale, 1.5 * scale, 6), trunkMat);
    trunk.position.y = 0.75 * scale;
    g.add(trunk);
    const leafMat = new THREE.MeshStandardMaterial({
      color: 0x3a8c3a + Math.floor(Math.random() * 0x003300),
    });
    const leaves = new THREE.Mesh(new THREE.SphereGeometry(0.8 * scale, 6, 6), leafMat);
    leaves.position.set(0, 2 * scale, 0);
    leaves.scale.y = 0.8;
    g.add(leaves);
    g.position.set(x, 0.5, z);
    this.scene.add(g);
    this.meshes.push(g);
  }

  private createFountain(x: number, z: number): void {
    const poolMat = new THREE.MeshStandardMaterial({ color: 0x88bbdd });
    const pool = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.8, 0.3, 16), poolMat);
    pool.position.set(x, 0.15, z);
    this.scene.add(pool);
    this.meshes.push(pool);

    const waterMat = new THREE.MeshStandardMaterial({
      color: 0x66aadd,
      transparent: true,
      opacity: 0.7,
    });
    const water = new THREE.Mesh(new THREE.CircleGeometry(1.4, 16), waterMat);
    water.rotation.x = -Math.PI / 2;
    water.position.set(x, 0.35, z);
    this.scene.add(water);
    this.meshes.push(water);

    const stoneMat = new THREE.MeshStandardMaterial({ color: 0xaaaabb });
    const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.15, 0.8, 8), stoneMat);
    pillar.position.set(x, 0.7, z);
    this.scene.add(pillar);
    this.meshes.push(pillar);

    const bowl = new THREE.Mesh(new THREE.SphereGeometry(0.25, 8, 6), stoneMat);
    bowl.position.set(x, 1.1, z);
    bowl.scale.y = 0.3;
    this.scene.add(bowl);
    this.meshes.push(bowl);
  }

  private createBench(x: number, z: number, rot: number): void {
    const group = new THREE.Group();
    const mat = new THREE.MeshStandardMaterial({ color: 0x8B4513 });
    const metalMat = new THREE.MeshStandardMaterial({ color: 0x333333, metalness: 0.5 });
    const seat = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.08, 0.4), mat);
    seat.position.y = 0.35;
    group.add(seat);
    const back = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.25, 0.04), mat);
    back.position.set(0, 0.55, -0.2);
    group.add(back);
    for (let s = -1; s <= 1; s += 2) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.3, 0.04), metalMat);
      leg.position.set(s * 0.5, 0.15, 0);
      group.add(leg);
    }
    group.position.set(x, 0.5, z);
    group.rotation.y = rot;
    this.scene.add(group);
    this.meshes.push(group);
  }

  private createParkLight(x: number, z: number): void {
    const poleMat = new THREE.MeshStandardMaterial({ color: 0x555555, metalness: 0.3 });
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 3, 6), poleMat);
    pole.position.y = 1.5;
    this.scene.add(pole);
    this.meshes.push(pole);

    const lightMat = new THREE.MeshStandardMaterial({
      color: 0xffffcc,
      emissive: 0xffffcc,
      emissiveIntensity: 0.1,
    });
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.1, 6, 6), lightMat);
    bulb.position.set(x, 3.1, z);
    this.scene.add(bulb);
    this.meshes.push(bulb);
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
  }
}
