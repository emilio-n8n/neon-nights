import * as THREE from 'three';
import * as CANNON from 'cannon-es';

export interface VehicleConfig {
  color: THREE.Color;
  maxSpeed: number;
  acceleration: number;
  braking: number;
  health: number;
  isPolice?: boolean;
}

const COLORS = [
  0xcc3333, 0x3366cc, 0x33cc33, 0xcccc33, 0xff8800,
  0x8833cc, 0x33cccc, 0xcc8833, 0x666666, 0xeeeeee,
  0x2266aa, 0xaa2266,
];

export class Vehicle {
  readonly mesh: THREE.Group;
  readonly body: CANNON.Body;
  private config: VehicleConfig;
  private wheelMeshes: THREE.Object3D[] = [];
  private damageLevel = 0;
  private _health: number;
  private headlights: THREE.Mesh[] = [];
  private smokeTimer = 0;

  // cannon-es vehicle
  readonly raycastVehicle: CANNON.RaycastVehicle;
  readonly wheelInfos: CANNON.WheelInfo[] = [];
  private physicsWorld: CANNON.World;

  chassisWidth = 2.0;
  chassisHeight = 1.0;
  chassisLength = 4.5;

  // Driver input (set externally each frame)
  engineForce = 0;
  brakeForce = 0;
  steeringValue = 0;
  currentSpeed = 0;

  constructor(position: THREE.Vector3, physicsWorld: CANNON.World, isPolice: boolean = false) {
    this._health = 100;
    this.physicsWorld = physicsWorld;
    this.config = {
      color: new THREE.Color(isPolice ? 0x0044aa : COLORS[Math.floor(Math.random() * COLORS.length)]),
      maxSpeed: isPolice ? 140 : 80 + Math.random() * 40,
      acceleration: isPolice ? 600 : 400 + Math.random() * 200,
      braking: isPolice ? 500 : 350 + Math.random() * 150,
      health: 100,
      isPolice,
    };
    this._health = this.config.health;

    // Create visual mesh
    this.mesh = this.buildMesh(isPolice);
    this.mesh.position.copy(position);

    // Create physics body
    this.body = new CANNON.Body({
      mass: 800,
      shape: new CANNON.Box(
        new CANNON.Vec3(this.chassisWidth / 2, this.chassisHeight / 2, this.chassisLength / 2)
      ),
      material: new CANNON.Material('car'),
      position: new CANNON.Vec3(position.x, position.y + 0.5, position.z),
    });
    this.body.sleepSpeedLimit = 0.1;

    // Setup RaycastVehicle
    this.raycastVehicle = new CANNON.RaycastVehicle({
      chassisBody: this.body,
      indexRightAxis: 0,
      indexUpAxis: 1,
      indexForwardAxis: 2,
    });

    const wheelOptions = {
      radius: 0.35,
      directionLocal: new CANNON.Vec3(0, -1, 0),
      suspensionStiffness: 40,
      suspensionRestLength: 0.4,
      frictionSlip: 1.4,
      dampingRelaxation: 2.3,
      dampingCompression: 4.5,
      maxSuspensionForce: 6000,
      rollInfluence: 0.1,
      axleLocal: new CANNON.Vec3(-1, 0, 0),
      chassisConnectionPointLocal: new CANNON.Vec3(0, 0, 0),
      maxSuspensionTravel: 0.3,
      customSlidingRotationalSpeed: -30,
      useCustomSlidingRotationalSpeed: true,
    };

    const wheelPositions = [
      { x: -1.0, z: -1.2 },
      { x: 1.0, z: -1.2 },
      { x: -1.0, z: 1.2 },
      { x: 1.0, z: 1.2 },
    ];

    for (const wp of wheelPositions) {
      const opts = { ...wheelOptions };
      opts.chassisConnectionPointLocal = new CANNON.Vec3(wp.x, -0.2, wp.z);
      this.raycastVehicle.addWheel(opts);
    }

    this.raycastVehicle.addToWorld(this.physicsWorld);

    for (let i = 0; i < 4; i++) {
      this.wheelInfos.push(this.raycastVehicle.wheelInfos[i]);
    }
  }

  private buildMesh(isPolice: boolean): THREE.Group {
    const group = new THREE.Group();
    const bodyMat = new THREE.MeshStandardMaterial({
      color: this.config.color,
      roughness: 0.4,
      metalness: 0.6,
    });
    const windowMat = new THREE.MeshStandardMaterial({
      color: 0x88ccff,
      transparent: true,
      opacity: 0.4,
      roughness: 0.1,
      metalness: 0.9,
    });
    const wheelMat = new THREE.MeshStandardMaterial({
      color: 0x222222,
      roughness: 0.9,
    });

    // Main body
    const body = new THREE.Mesh(
      new THREE.BoxGeometry(this.chassisWidth, this.chassisHeight, this.chassisLength),
      bodyMat
    );
    body.position.y = 0.5;
    body.castShadow = true;
    group.add(body);

    // Cabin
    const cabin = new THREE.Mesh(
      new THREE.BoxGeometry(this.chassisWidth - 0.4, 0.4, this.chassisLength * 0.5),
      windowMat
    );
    cabin.position.set(0, 1.1, -0.3);
    cabin.castShadow = true;
    group.add(cabin);

    // Bumpers
    const bumperMat = new THREE.MeshStandardMaterial({ color: 0x333333, roughness: 0.8 });
    const frontBumper = new THREE.Mesh(new THREE.BoxGeometry(this.chassisWidth + 0.1, 0.15, 0.15), bumperMat);
    frontBumper.position.set(0, 0.15, -this.chassisLength / 2 - 0.1);
    group.add(frontBumper);
    const rearBumper = frontBumper.clone();
    rearBumper.position.set(0, 0.15, this.chassisLength / 2 + 0.1);
    group.add(rearBumper);

    // Headlights
    const lightMat = new THREE.MeshStandardMaterial({ color: 0xffffcc, emissive: 0xffffcc, emissiveIntensity: 1 });
    for (let side = -1; side <= 1; side += 2) {
      const hl = new THREE.Mesh(new THREE.SphereGeometry(0.1, 6, 6), lightMat);
      hl.position.set(side * 0.5, 0.3, -this.chassisLength / 2 - 0.05);
      group.add(hl);
      this.headlights.push(hl);
    }
    // Taillights
    const tailMat = new THREE.MeshStandardMaterial({ color: 0xff2222, emissive: 0xff2222, emissiveIntensity: 0.3 });
    for (let side = -1; side <= 1; side += 2) {
      const tl = new THREE.Mesh(new THREE.SphereGeometry(0.08, 6, 6), tailMat);
      tl.position.set(side * 0.5, 0.3, this.chassisLength / 2 + 0.05);
      group.add(tl);
    }

    // Police lights
    if (isPolice) {
      const redMat = new THREE.MeshStandardMaterial({ color: 0xff0000, emissive: 0xff0000, emissiveIntensity: 0.5 });
      const blueMat = new THREE.MeshStandardMaterial({ color: 0x0044ff, emissive: 0x0044ff, emissiveIntensity: 0.5 });
      for (let side = -1; side <= 1; side += 2) {
        const rl = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.08, 0.15), redMat);
        rl.position.set(side * 0.6, 1.4, -0.3);
        group.add(rl);
        const bl = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.08, 0.15), blueMat);
        bl.position.set(side * 0.6, 1.4, 0.3);
        group.add(bl);
      }
    }

    // Visual wheels (decorative)
    for (let side = -1; side <= 1; side += 2) {
      for (let front = -1; front <= 1; front += 2) {
        const wheelGroup = new THREE.Group();
        const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.2, 12), wheelMat);
        wheel.rotation.x = Math.PI / 2;
        wheelGroup.add(wheel);
        const rimMat = new THREE.MeshStandardMaterial({ color: 0x888888, metalness: 0.8, roughness: 0.3 });
        const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.21, 8), rimMat);
        rim.rotation.x = Math.PI / 2;
        wheelGroup.add(rim);
        wheelGroup.position.set(side * (this.chassisWidth / 2 + 0.1), 0.3, front * 1.2);
        this.wheelMeshes.push(wheelGroup);
        group.add(wheelGroup);
      }
    }

    return group;
  }

  get health(): number { return this._health; }

  applyDriverInput(dt: number): void {
    // Apply forces through RaycastVehicle API
    // Rear wheels (2,3) get engine force, front wheels (0,1) get steering
    const engine = this.engineForce;
    const brake = this.brakeForce;
    const steer = this.steeringValue;

    this.raycastVehicle.applyEngineForce(engine, 2);
    this.raycastVehicle.applyEngineForce(engine, 3);
    this.raycastVehicle.applyEngineForce(0, 0);
    this.raycastVehicle.applyEngineForce(0, 1);

    this.raycastVehicle.setBrake(brake, 0);
    this.raycastVehicle.setBrake(brake, 1);
    this.raycastVehicle.setBrake(brake, 2);
    this.raycastVehicle.setBrake(brake, 3);

    this.raycastVehicle.setSteeringValue(steer, 0);
    this.raycastVehicle.setSteeringValue(steer, 1);
  }

  applyDamage(impulse: number): void {
    const damage = Math.min(impulse / 100, 30);
    this._health = Math.max(0, this._health - damage);
    this.damageLevel = Math.min(1, (100 - this._health) / 100);

    if (this.damageLevel > 0.3) {
      const bodyMesh = this.mesh.children[0] as THREE.Mesh;
      if (bodyMesh && bodyMesh.material instanceof THREE.MeshStandardMaterial) {
        bodyMesh.material.color.lerp(new THREE.Color(0x444444), this.damageLevel * 0.3);
      }
    }

    if (this._health <= 0) {
      this.engineForce = 0;
    }
  }

  updateGraphics(): void {
    this.mesh.position.copy(this.body.position as unknown as THREE.Vector3);
    this.mesh.quaternion.copy(this.body.quaternion as unknown as THREE.Quaternion);

    // Update wheel meshes from raycast wheel info
    for (let i = 0; i < this.wheelInfos.length && i < this.wheelMeshes.length; i++) {
      const info = this.wheelInfos[i];
      const wheelMesh = this.wheelMeshes[i];
      if (info && wheelMesh) {
        const pos = info.chassisConnectionPointWorld;
        const dist = info.raycastResult?.distance ?? info.suspensionRestLength;
        wheelMesh.position.set(pos.x, pos.y - dist + info.radius, pos.z);
      }
    }

    const vel = this.body.velocity;
    this.currentSpeed = Math.sqrt(vel.x * vel.x + vel.z * vel.z);
  }

  isDestroyed(): boolean {
    return this._health <= 0;
  }

  get configData(): VehicleConfig {
    return this.config;
  }

  dispose(): void {
    this.raycastVehicle.removeFromWorld(this.physicsWorld);
    this.physicsWorld.removeBody(this.body);
    if (this.mesh.parent) {
      this.mesh.parent.remove(this.mesh);
    }
  }
}
