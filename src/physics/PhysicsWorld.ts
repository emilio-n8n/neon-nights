import * as CANNON from 'cannon-es';

export interface CollisionCallback {
  (bodyA: CANNON.Body, bodyB: CANNON.Body, contact: CANNON.ContactEquation): void;
}

export class PhysicsWorld {
  readonly world: CANNON.World;
  private collisionCallbacks: CollisionCallback[] = [];
  private materials: Map<string, CANNON.Material> = new Map();
  private contactMat: CANNON.ContactMaterial;

  constructor() {
    this.world = new CANNON.World();
    this.world.gravity.set(0, -20, 0);
    this.world.broadphase = new CANNON.SAPBroadphase(this.world);
    this.world.allowSleep = true;
    (this.world.solver as any).iterations = 10;

    // Materials
    const groundMat = new CANNON.Material('ground');
    const carMat = new CANNON.Material('car');
    const playerMat = new CANNON.Material('player');
    const npcMat = new CANNON.Material('npc');
    const bulletMat = new CANNON.Material('bullet');

    this.materials.set('ground', groundMat);
    this.materials.set('car', carMat);
    this.materials.set('player', playerMat);
    this.materials.set('npc', npcMat);
    this.materials.set('bullet', bulletMat);

    // Contact materials
    this.contactMat = new CANNON.ContactMaterial(groundMat, carMat, {
      friction: 0.8,
      restitution: 0.1,
    });
    this.world.addContactMaterial(this.contactMat);

    this.world.addContactMaterial(new CANNON.ContactMaterial(groundMat, playerMat, {
      friction: 0.6,
      restitution: 0.0,
    }));
    this.world.addContactMaterial(new CANNON.ContactMaterial(carMat, carMat, {
      friction: 0.3,
      restitution: 0.2,
    }));
    this.world.addContactMaterial(new CANNON.ContactMaterial(carMat, npcMat, {
      friction: 0.5,
      restitution: 0.3,
    }));
    this.world.addContactMaterial(new CANNON.ContactMaterial(bulletMat, carMat, {
      friction: 0.5,
      restitution: 0.1,
    }));
    this.world.addContactMaterial(new CANNON.ContactMaterial(bulletMat, npcMat, {
      friction: 0.5,
      restitution: 0.1,
    }));

    // Ground plane (invisible physics ground)
    const groundBody = new CANNON.Body({
      mass: 0,
      material: groundMat,
      shape: new CANNON.Plane(),
    });
    groundBody.quaternion.setFromAxisAngle(new CANNON.Vec3(1, 0, 0), -Math.PI / 2);
    this.world.addBody(groundBody);

    // Collision event listener
    this.world.addEventListener('postStep', () => {
      this.processCollisions();
    });
  }

  addBody(body: CANNON.Body): void {
    this.world.addBody(body);
  }

  removeBody(body: CANNON.Body): void {
    this.world.removeBody(body);
  }

  getMaterial(name: string): CANNON.Material | undefined {
    return this.materials.get(name);
  }

  onCollision(callback: CollisionCallback): void {
    this.collisionCallbacks.push(callback);
  }

  private processCollisions(): void {
    for (let i = 0; i < this.world.contacts.length; i++) {
      const contact = this.world.contacts[i];
      if (contact.bi && contact.bj) {
        for (const cb of this.collisionCallbacks) {
          cb(contact.bi, contact.bj, contact);
        }
      }
    }
  }

  step(dt: number): void {
    this.world.step(dt, dt, 3);
  }

  createTrimesh(vertices: Float32Array, indices: Uint32Array, mass: number = 0): CANNON.Body {
    const verts = Array.from(vertices);
    const idxs = Array.from(indices);
    const shape = new CANNON.Trimesh(verts, idxs);
    const body = new CANNON.Body({ mass });
    body.addShape(shape);
    return body;
  }

  raycast(from: CANNON.Vec3, to: CANNON.Vec3): CANNON.RaycastResult | null {
    const result = new CANNON.RaycastResult();
    this.world.raycastClosest(from, to, {}, result);
    if (result.hasHit) return result;
    return null;
  }

  clear(): void {
    while (this.world.bodies.length > 0) {
      this.world.removeBody(this.world.bodies[0]);
    }
    // Re-add ground
    const groundMat = this.materials.get('ground')!;
    const groundBody = new CANNON.Body({
      mass: 0,
      material: groundMat,
      shape: new CANNON.Plane(),
    });
    groundBody.quaternion.setFromAxisAngle(new CANNON.Vec3(1, 0, 0), -Math.PI / 2);
    this.world.addBody(groundBody);
    this.collisionCallbacks = [];
  }
}
