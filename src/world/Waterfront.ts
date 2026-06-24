import * as THREE from 'three';

export class Waterfront {
  private scene: THREE.Scene;
  meshes: THREE.Object3D[] = [];
  private waterMesh: THREE.Mesh | null = null;
  private waterVertices: Float32Array | null = null;
  private waterPosition: Float32Array | null = null;
  private waterGeo: THREE.PlaneGeometry | null = null;

  constructor(scene: THREE.Scene) {
    this.scene = scene;
  }

  generate(): void {
    // Water plane on the south edge
    const waterGeo = new THREE.PlaneGeometry(500, 200, 60, 30);
    waterGeo.rotateX(-Math.PI / 2);
    const waterMat = new THREE.MeshStandardMaterial({
      color: 0x2266aa,
      transparent: true,
      opacity: 0.85,
      roughness: 0.2,
      metalness: 0.8,
      side: THREE.DoubleSide,
    });
    this.waterMesh = new THREE.Mesh(waterGeo, waterMat);
    this.waterMesh.position.set(0, -0.5, 500);
    this.waterMesh.receiveShadow = true;
    this.scene.add(this.waterMesh);
    this.meshes.push(this.waterMesh);

    // Store vertices for wave animation
    this.waterVertices = waterGeo.attributes.position.array as Float32Array;
    this.waterPosition = new Float32Array(this.waterVertices);
    this.waterGeo = waterGeo;

    // Seawall (along the boundary between land and water)
    const wallMat = new THREE.MeshStandardMaterial({
      color: 0x667788,
      roughness: 0.8,
    });
    const wall = new THREE.Mesh(new THREE.BoxGeometry(500, 2, 1), wallMat);
    wall.position.set(0, 1, 390);
    this.scene.add(wall);
    this.meshes.push(wall);

    // Beach strip (sand color)
    const sandMat = new THREE.MeshStandardMaterial({
      color: 0xc2b280,
      roughness: 1.0,
    });
    for (let x = -240; x <= 240; x += 40) {
      const sand = new THREE.Mesh(new THREE.BoxGeometry(4, 0.2, 8), sandMat);
      sand.position.set(x + Math.random() * 8 - 4, 0, 375 + Math.random() * 8 - 4);
      this.scene.add(sand);
      this.meshes.push(sand);
    }
  }

  update(dt: number): void {
    if (!this.waterGeo || !this.waterVertices || !this.waterPosition) return;
    const pos = this.waterGeo.attributes.position;
    const array = pos.array as Float32Array;
    const time = performance.now() / 1000;

    for (let i = 0; i < array.length; i += 3) {
      const x = this.waterPosition[i];
      const z = this.waterPosition[i + 2];
      const wave1 = Math.sin(x * 0.05 + time * 0.5) * 0.15;
      const wave2 = Math.sin(z * 0.08 + time * 0.7 + 1) * 0.1;
      const wave3 = Math.sin((x + z) * 0.03 + time * 0.3) * 0.08;
      array[i + 1] = wave1 + wave2 + wave3;
    }
    pos.needsUpdate = true;
    this.waterGeo.computeVertexNormals();
  }

  clear(): void {
    for (const mesh of this.meshes) {
      if (mesh.parent) this.scene.remove(mesh);
      if (mesh instanceof THREE.Mesh) {
        mesh.geometry.dispose();
        if (Array.isArray(mesh.material)) {
          mesh.material.forEach(m => m.dispose());
        } else {
          mesh.material.dispose();
        }
      }
    }
    this.meshes = [];
    this.waterMesh = null;
    this.waterVertices = null;
    this.waterPosition = null;
    this.waterGeo = null;
  }
}
