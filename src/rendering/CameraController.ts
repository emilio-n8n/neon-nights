import * as THREE from 'three';
import { EventBus } from '../core/EventBus';
import { smoothDamp } from '../utils/MathUtils';

export class CameraController {
  readonly camera: THREE.PerspectiveCamera;
  private eventBus: EventBus;
  private target: THREE.Object3D | null = null;
  private targetPosition = new THREE.Vector3();
  private lookAtTarget = new THREE.Vector3();
  private currentVelocity = new THREE.Vector3();
  private lookVelocity = new THREE.Vector3();
  private _smoothTime = 0.15;
  private _distance = 8;
  private _height = 4;
  private _isAiming = false;
  private shakeOffset = new THREE.Vector3();
  private shakeIntensity = 0;
  private shakeDecay = 0;

  // For camera collision
  private raycaster = new THREE.Raycaster();

  constructor(camera: THREE.PerspectiveCamera, eventBus: EventBus) {
    this.camera = camera;
    this.eventBus = eventBus;
  }

  get position(): THREE.Vector3 {
    return this.camera.position;
  }

  setAiming(aiming: boolean): void {
    this._isAiming = aiming;
  }

  shake(intensity: number, duration: number = 0.5): void {
    this.shakeIntensity = intensity;
    this.shakeDecay = duration;
  }

  update(dt: number, player: any, vehicleController: any): void {
    // Determine target to follow
    let followPos: THREE.Vector3;
    let followVel: THREE.Vector3 | null = null;
    let speed = 0;
    let isDriving = false;

    if (vehicleController && vehicleController.isOccupied) {
      const veh = vehicleController.getCurrentVehicle();
      if (veh && veh.mesh) {
        followPos = veh.mesh.position.clone();
        followPos.y += 1.0;
        if (veh.body) {
          const v = veh.body.velocity;
          speed = Math.sqrt(v.x * v.x + v.z * v.z);
          followVel = new THREE.Vector3(v.x, 0, v.z);
        }
        isDriving = true;
      } else {
        followPos = player.position.clone();
        followPos.y += 1.2;
        speed = 0;
      }
    } else if (player && player.position) {
      followPos = player.position.clone();
      followPos.y += 1.2;
      if (player.velocity) {
        const v = player.velocity;
        speed = Math.sqrt(v.x * v.x + v.z * v.z);
        followVel = new THREE.Vector3(v.x, 0, v.z);
      }
    } else {
      this.camera.position.set(0, 50, 100);
      this.camera.lookAt(0, 0, 0);
      return;
    }

    // Calculate ideal camera position based on state
    if (this._isAiming) {
      this._distance = 4;
      this._height = 2;
      this._smoothTime = 0.08;
    } else if (isDriving) {
      this._distance = 6 + Math.min(speed / 15, 8);
      this._height = 3 + Math.max(0, Math.min(speed / 40, 2));
      this._smoothTime = 0.2;
    } else {
      this._distance = 5 + Math.min(speed / 8, 3);
      this._height = 3;
      this._smoothTime = 0.12;
    }

    // Direction: use velocity or fallback to last known direction
    let lookDir = new THREE.Vector3(0, 0, 1);
    if (followVel && followVel.length() > 0.5) {
      lookDir.copy(followVel).normalize();
    }

    // Calculate ideal camera offset
    const idealOffset = new THREE.Vector3(
      -lookDir.x * this._distance,
      this._height,
      -lookDir.z * this._distance
    );

    // Add slight look-ahead based on speed
    const lookAhead = new THREE.Vector3(
      lookDir.x * Math.min(speed * 0.05, 3),
      0,
      lookDir.z * Math.min(speed * 0.05, 3)
    );

    const idealPos = followPos.clone().add(idealOffset);
    const lookTarget = followPos.clone().add(lookAhead);
    lookTarget.y += this._isAiming ? 0.5 : 0;

    // Camera collision - push camera forward if something is behind
    this.raycaster.set(followPos, idealOffset.clone().normalize());
    this.raycaster.far = this._distance;
    const intersects = this.raycaster.intersectObjects(
      this.getSceneMeshes(),
      true
    );
    if (intersects.length > 0 && intersects[0].distance < this._distance - 1) {
      const hitDist = Math.max(1, intersects[0].distance - 1);
      const adjustedOffset = idealOffset.clone().normalize().multiplyScalar(hitDist);
      idealPos.copy(followPos).add(adjustedOffset);
    }

    // Smooth damp
    const newPos = smoothDamp(
      this.camera.position,
      idealPos,
      this.currentVelocity,
      this._smoothTime,
      dt
    );
    this.camera.position.copy(newPos);

    // Smooth look-at
    const newLook = smoothDamp(
      this.lookAtTarget,
      lookTarget,
      this.lookVelocity,
      this._smoothTime * 0.8,
      dt
    );
    this.lookAtTarget.copy(newLook);
    this.camera.lookAt(this.lookAtTarget);

    // Shake
    if (this.shakeIntensity > 0.01) {
      this.shakeOffset.set(
        (Math.random() - 0.5) * this.shakeIntensity * 2,
        (Math.random() - 0.5) * this.shakeIntensity * 2,
        (Math.random() - 0.5) * this.shakeIntensity * 2
      );
      this.camera.position.add(this.shakeOffset);
      this.shakeIntensity *= Math.max(0, 1 - dt / this.shakeDecay);
    } else {
      this.shakeIntensity = 0;
      this.shakeOffset.set(0, 0, 0);
    }

    // Store look direction for weapon aiming
    this.targetPosition.copy(followPos);
  }

  private sceneObjectsCache: THREE.Object3D[] | null = null;
  private sceneCacheTime = 0;

  private getSceneMeshes(): THREE.Object3D[] {
    // Cache scene objects for a short time
    const now = performance.now();
    if (this.sceneObjectsCache && now - this.sceneCacheTime < 500) {
      return this.sceneObjectsCache;
    }
    const meshes: THREE.Object3D[] = [];
    if (this.camera.parent) {
      this.camera.parent.traverse((child) => {
        if (child instanceof THREE.Mesh) {
          meshes.push(child);
        }
      });
    }
    this.sceneObjectsCache = meshes;
    this.sceneCacheTime = now;
    return meshes;
  }

  getDirection(): THREE.Vector3 {
    const dir = new THREE.Vector3();
    this.camera.getWorldDirection(dir);
    return dir;
  }

  getLookTarget(): THREE.Vector3 {
    return this.lookAtTarget.clone();
  }
}
