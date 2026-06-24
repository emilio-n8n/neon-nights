import * as THREE from 'three';

export enum NPCState {
  IDLE = 'idle',
  WALKING = 'walking',
  TALKING = 'talking',
  PHONE = 'phone',
  FLEEING = 'fleeing',
  DEAD = 'dead',
}

export class NPC {
  readonly mesh: THREE.Group;
  health: number = 50;
  isAlive: boolean = true;
  state: NPCState = NPCState.IDLE;
  velocity: THREE.Vector3 = new THREE.Vector3();
  wanderTarget: THREE.Vector3 = new THREE.Vector3();
  stateTimer: number = 0;
  isPanicking: boolean = false;
  talkTarget: NPC | null = null;
  onPhone: boolean = false;

  private bodyMat: THREE.MeshStandardMaterial;
  private headMat: THREE.MeshStandardMaterial;
  private legMat: THREE.MeshStandardMaterial;

  constructor(position: THREE.Vector3) {
    this.mesh = new THREE.Group();

    const skinColors = [0xe8b88a, 0xd4a574, 0xc4956a, 0xf0d5b0];
    const shirtColors = [0xcc3333, 0x3366cc, 0x33aa33, 0xcccc33, 0xff8800, 0x8833cc, 0x33cccc, 0x666666];
    const pantsColors = [0x334466, 0x555555, 0x222222, 0x444488, 0x663333];

    this.bodyMat = new THREE.MeshStandardMaterial({
      color: shirtColors[Math.floor(Math.random() * shirtColors.length)],
      roughness: 0.6,
    });
    this.headMat = new THREE.MeshStandardMaterial({
      color: skinColors[Math.floor(Math.random() * skinColors.length)],
      roughness: 0.6,
    });
    this.legMat = new THREE.MeshStandardMaterial({
      color: pantsColors[Math.floor(Math.random() * pantsColors.length)],
      roughness: 0.7,
    });

    // Body
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.5, 0.3), this.bodyMat);
    body.position.y = 0.7;
    body.castShadow = true;
    this.mesh.add(body);

    // Head
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.2, 6, 6), this.headMat);
    head.position.y = 1.1;
    head.castShadow = true;
    this.mesh.add(head);

    // Legs
    const legMat = this.legMat;
    for (let side = -1; side <= 1; side += 2) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.4, 0.15), legMat);
      leg.position.set(side * 0.15, 0.3, 0);
      this.mesh.add(leg);
    }

    // Arms
    const armMat = this.headMat;
    for (let side = -1; side <= 1; side += 2) {
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.4, 0.1), armMat);
      arm.position.set(side * 0.35, 0.6, 0);
      this.mesh.add(arm);
    }

    this.mesh.position.copy(position);
    this.mesh.position.y = 0;
  }

  get position(): THREE.Vector3 {
    return this.mesh.position;
  }

  takeDamage(amount: number): boolean {
    if (!this.isAlive) return false;
    this.health -= amount;
    if (this.health <= 0) {
      this.die();
      return true;
    }
    this.startFleeing();
    return false;
  }

  die(): void {
    this.isAlive = false;
    this.state = NPCState.DEAD;
    this.mesh.rotation.x = Math.PI / 2;
    this.mesh.position.y = 0.1;
  }

  startFleeing(): void {
    this.state = NPCState.FLEEING;
    this.isPanicking = true;
    // Flee in random direction
    const angle = Math.random() * Math.PI * 2;
    this.velocity.set(Math.cos(angle) * 6, 0, Math.sin(angle) * 6);
  }

  isDead(): boolean {
    return !this.isAlive;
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
