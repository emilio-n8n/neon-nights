import * as THREE from 'three';

export class Player {
  readonly mesh: THREE.Group;
  health: number = 100;
  maxHealth: number = 100;
  isAlive: boolean = true;
  currentWeapon: string | null = null;
  isAiming: boolean = false;
  isRunning: boolean = false;
  direction: THREE.Vector3 = new THREE.Vector3(0, 0, 1);
  velocity: THREE.Vector3 = new THREE.Vector3();

  private bodyMesh: THREE.Mesh;
  private headMesh: THREE.Mesh;
  private legMeshes: THREE.Mesh[];
  private armMeshes: THREE.Mesh[];
  private weaponHolder: THREE.Group;

  constructor() {
    this.mesh = new THREE.Group();
    this.legMeshes = [];
    this.armMeshes = [];

    const skinMat = new THREE.MeshStandardMaterial({
      color: 0xe8b88a,
      roughness: 0.6,
    });
    const pantsMat = new THREE.MeshStandardMaterial({
      color: 0x334466,
      roughness: 0.7,
    });
    const shirtMat = new THREE.MeshStandardMaterial({
      color: 0x4488aa,
      roughness: 0.6,
    });
    const shoeMat = new THREE.MeshStandardMaterial({
      color: 0x222222,
      roughness: 0.8,
    });

    // Body (torso)
    this.bodyMesh = new THREE.Mesh(
      new THREE.BoxGeometry(0.7, 0.6, 0.4),
      shirtMat
    );
    this.bodyMesh.position.y = 0.9;
    this.bodyMesh.castShadow = true;
    this.mesh.add(this.bodyMesh);

    // Head
    this.headMesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.25, 8, 8),
      skinMat
    );
    this.headMesh.position.y = 1.4;
    this.headMesh.castShadow = true;
    this.mesh.add(this.headMesh);

    // Legs
    for (let side = -1; side <= 1; side += 2) {
      const leg = new THREE.Mesh(
        new THREE.BoxGeometry(0.2, 0.5, 0.2),
        pantsMat
      );
      leg.position.set(side * 0.2, 0.35, 0);
      leg.castShadow = true;
      this.mesh.add(leg);
      this.legMeshes.push(leg);

      const shoe = new THREE.Mesh(
        new THREE.BoxGeometry(0.2, 0.1, 0.3),
        shoeMat
      );
      shoe.position.set(side * 0.2, 0.05, 0.05);
      this.mesh.add(shoe);
    }

    // Arms
    const armMat = skinMat;
    for (let side = -1; side <= 1; side += 2) {
      const arm = new THREE.Mesh(
        new THREE.BoxGeometry(0.15, 0.5, 0.15),
        armMat
      );
      arm.position.set(side * 0.5, 0.7, 0);
      arm.castShadow = true;
      this.mesh.add(arm);
      this.armMeshes.push(arm);
    }

    // Weapon holder
    this.weaponHolder = new THREE.Group();
    this.weaponHolder.position.set(0.4, 0.5, -0.3);
    this.mesh.add(this.weaponHolder);

    // Hide weapon holder initially
    this.weaponHolder.visible = false;
  }

  get position(): THREE.Vector3 {
    return this.mesh.position;
  }

  spawn(position: THREE.Vector3): void {
    this.mesh.position.copy(position);
    this.mesh.position.y = 0.5;
    this.health = this.maxHealth;
    this.isAlive = true;
    this.currentWeapon = null;
    this.isAiming = false;
    this.mesh.visible = true;
  }

  takeDamage(amount: number): boolean {
    if (!this.isAlive) return false;
    this.health = Math.max(0, this.health - amount);
    if (this.health <= 0) {
      this.die();
      return true;
    }
    return false;
  }

  die(): void {
    this.isAlive = false;
    this.health = 0;
    this.mesh.rotation.x = Math.PI / 2;
    this.mesh.position.y = 0.1;
  }

  equipWeapon(weaponName: string): void {
    this.currentWeapon = weaponName;
    this.weaponHolder.visible = true;

    // Clear old weapon mesh
    while (this.weaponHolder.children.length > 0) {
      const child = this.weaponHolder.children[0];
      this.weaponHolder.remove(child);
      if (child instanceof THREE.Mesh) {
        child.geometry.dispose();
        if (Array.isArray(child.material)) {
          child.material.forEach(m => m.dispose());
        } else {
          child.material.dispose();
        }
      }
    }

    // Create weapon mesh based on type
    const weaponMat = new THREE.MeshStandardMaterial({
      color: weaponName === 'pistol' ? 0x444444 : 0x333333,
      metalness: 0.7,
      roughness: 0.3,
    });
    let weaponMesh: THREE.Mesh;
    if (weaponName === 'pistol') {
      weaponMesh = new THREE.Mesh(
        new THREE.BoxGeometry(0.08, 0.06, 0.2),
        weaponMat
      );
      weaponMesh.position.set(0, 0, -0.1);
    } else {
      // Shotgun is bigger
      weaponMesh = new THREE.Mesh(
        new THREE.BoxGeometry(0.1, 0.08, 0.35),
        weaponMat
      );
      weaponMesh.position.set(0, 0, -0.18);
    }
    this.weaponHolder.add(weaponMesh);
  }

  dropWeapon(): void {
    this.currentWeapon = null;
    this.weaponHolder.visible = false;
    this.isAiming = false;
  }

  setVisible(v: boolean): void {
    this.mesh.visible = v;
  }

  updateAnimation(dt: number, moving: boolean): void {
    if (!this.isAlive) return;
    if (moving) {
      const speed = this.isRunning ? 8 : 4;
      const legSwing = Math.sin(performance.now() / 1000 * speed) * 0.3;
      for (const leg of this.legMeshes) {
        leg.rotation.x = legSwing * (leg.position.x > 0 ? 1 : -1);
      }
      for (const arm of this.armMeshes) {
        arm.rotation.x = -legSwing * (arm.position.x > 0 ? 1 : -1);
      }
    } else {
      for (const leg of this.legMeshes) leg.rotation.x = 0;
      for (const arm of this.armMeshes) arm.rotation.x = 0;
    }
  }

  dispose(): void {
    if (this.mesh.parent) this.mesh.parent.remove(this.mesh);
    this.mesh.traverse((child) => {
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
}
