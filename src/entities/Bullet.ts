import * as THREE from 'three';

export class Bullet {
  readonly mesh: THREE.Mesh;
  velocity: THREE.Vector3;
  lifetime: number;
  maxLifetime: number;
  damage: number;
  ownerId: string;
  active: boolean = true;

  constructor(
    origin: THREE.Vector3,
    direction: THREE.Vector3,
    speed: number,
    damage: number,
    range: number,
    ownerId: string
  ) {
    const geo = new THREE.SphereGeometry(0.05, 4, 4);
    const mat = new THREE.MeshBasicMaterial({ color: 0xffff00 });
    this.mesh = new THREE.Mesh(geo, mat);
    this.mesh.position.copy(origin);

    this.velocity = direction.clone().multiplyScalar(speed);
    this.damage = damage;
    this.ownerId = ownerId;
    this.maxLifetime = range / speed;
    this.lifetime = 0;
  }

  update(dt: number): void {
    if (!this.active) return;
    this.lifetime += dt;
    this.mesh.position.x += this.velocity.x * dt;
    this.mesh.position.y += this.velocity.y * dt;
    this.mesh.position.z += this.velocity.z * dt;

    // Apply gravity
    this.velocity.y -= 5 * dt;

    if (this.lifetime >= this.maxLifetime) {
      this.active = false;
    }
  }

  dispose(): void {
    if (this.mesh.parent) this.mesh.parent.remove(this.mesh);
    this.mesh.geometry.dispose();
    if (Array.isArray(this.mesh.material)) {
      this.mesh.material.forEach(m => m.dispose());
    } else {
      this.mesh.material.dispose();
    }
  }
}
