import * as THREE from 'three';

export enum MissionStatus {
  INACTIVE = 'inactive',
  ACTIVE = 'active',
  COMPLETED = 'completed',
  FAILED = 'failed',
}

export abstract class BaseMission {
  name: string;
  description: string;
  reward: number;
  position: THREE.Vector3;
  status: MissionStatus = MissionStatus.INACTIVE;
  markerMesh: THREE.Object3D | null = null;
  abstract type: string;

  constructor(name: string, description: string, reward: number, position: THREE.Vector3) {
    this.name = name;
    this.description = description;
    this.reward = reward;
    this.position = position;
  }

  abstract start(): void;
  abstract update(dt: number): boolean; // returns true if completed
  abstract fail(): void;

  createMarker(scene: THREE.Scene): void {
    const group = new THREE.Group();

    // Glowing marker
    const markerMat = new THREE.MeshStandardMaterial({
      color: 0xffff00,
      emissive: 0xffff00,
      emissiveIntensity: 1,
      transparent: true,
      opacity: 0.8,
    });
    const cylinder = new THREE.Mesh(
      new THREE.CylinderGeometry(1, 1, 0.3, 12),
      markerMat
    );
    cylinder.position.y = 0.15;
    group.add(cylinder);

    // Quest icon (arrow pointing up)
    const arrowMat = new THREE.MeshBasicMaterial({ color: 0xffff00 });
    const arrow = new THREE.Mesh(
      new THREE.ConeGeometry(0.5, 1, 4),
      arrowMat
    );
    arrow.position.y = 1;
    arrow.rotation.y = Math.PI / 4;
    group.add(arrow);

    group.position.copy(this.position);
    group.position.y = 0;

    // Floating animation data
    group.userData.floatOffset = Math.random() * Math.PI * 2;
    group.userData.markerMat = markerMat;

    scene.add(group);
    this.markerMesh = group;
  }

  updateMarker(dt: number): void {
    if (!this.markerMesh) return;
    // Float up and down
    const floatOffset = this.markerMesh.userData.floatOffset || 0;
    this.markerMesh.position.y = Math.sin(performance.now() / 1000 * 2 + floatOffset) * 0.3;
    // Rotate
    this.markerMesh.rotation.y += dt * 1.5;

    // Pulse
    const mat = this.markerMesh.userData.markerMat as THREE.MeshStandardMaterial;
    if (mat) {
      mat.emissiveIntensity = 0.5 + Math.sin(performance.now() / 1000 * 3) * 0.5;
    }
  }

  removeMarker(scene: THREE.Scene): void {
    if (this.markerMesh) {
      scene.remove(this.markerMesh);
      this.markerMesh.traverse((child) => {
        if (child instanceof THREE.Mesh) {
          child.geometry.dispose();
          if (Array.isArray(child.material)) {
            child.material.forEach(m => m.dispose());
          } else {
            child.material.dispose();
          }
        }
      });
      this.markerMesh = null;
    }
  }

  getPosition(): THREE.Vector3 {
    return this.position;
  }
}
