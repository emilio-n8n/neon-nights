import * as THREE from 'three';

interface ExhaustParticle {
  sprite: THREE.Sprite;
  velocity: THREE.Vector3;
  life: number;
  maxLife: number;
  startScale: number;
  endScale: number;
}

interface TireMark {
  mesh: THREE.Mesh;
  life: number;
  maxLife: number;
}

interface StreakParticle {
  sprite: THREE.Sprite;
  life: number;
  maxLife: number;
  side: number; // -1 left, 1 right
}

export class VehicleEffects {
  private scene: THREE.Scene;

  // Exhaust pool
  private exhaustParticles: ExhaustParticle[] = [];
  private maxExhaustParticles = 60;
  private exhaustTexture: THREE.CanvasTexture;

  // Tire mark pool
  private tireMarks: TireMark[] = [];
  private maxTireMarks = 80;
  private tireMarkGeometry: THREE.PlaneGeometry;

  // Speed streak pool
  private streakParticles: StreakParticle[] = [];
  private maxStreaks = 40;
  private streakTexture: THREE.CanvasTexture;

  // Texture cache
  private textureCache = new Map<string, THREE.CanvasTexture>();

  constructor(scene: THREE.Scene) {
    this.scene = scene;

    // --- Exhaust smoke texture ---
    this.exhaustTexture = this.makeSmokeTexture('#888888');

    // --- Tire mark geometry (reusable plane) ---
    this.tireMarkGeometry = new THREE.PlaneGeometry(0.4, 1.2);

    // --- Speed streak texture (thin horizontal line with fade) ---
    this.streakTexture = this.makeStreakTexture();
  }

  private makeSmokeTexture(color: string): THREE.CanvasTexture {
    const key = 'exhaust_' + color;
    const cached = this.textureCache.get(key);
    if (cached) return cached;

    const canvas = document.createElement('canvas');
    canvas.width = 64;
    canvas.height = 64;
    const ctx = canvas.getContext('2d')!;

    const cx = 32, cy = 32;
    const gradient = ctx.createRadialGradient(cx, cy, 0, cx, cy, 32);
    gradient.addColorStop(0, color);
    gradient.addColorStop(0.4, color);
    gradient.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 64, 64);

    const texture = new THREE.CanvasTexture(canvas);
    this.textureCache.set(key, texture);
    return texture;
  }

  private makeStreakTexture(): THREE.CanvasTexture {
    const key = 'streak';
    const cached = this.textureCache.get(key);
    if (cached) return cached;

    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 16;
    const ctx = canvas.getContext('2d')!;

    const gradient = ctx.createLinearGradient(0, 8, 128, 8);
    gradient.addColorStop(0, 'rgba(255,255,255,0)');
    gradient.addColorStop(0.2, 'rgba(255,255,255,0.6)');
    gradient.addColorStop(0.8, 'rgba(255,255,255,0.6)');
    gradient.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 128, 16);

    const texture = new THREE.CanvasTexture(canvas);
    this.textureCache.set(key, texture);
    return texture;
  }

  /**
   * Spawn 1-3 exhaust smoke particles behind the vehicle.
   * Amount and size scale with RPM.
   */
  private spawnExhaust(
    vehiclePos: THREE.Vector3,
    vehicleQuat: THREE.Quaternion,
    rpm: number
  ): void {
    // Exhaust spawn rate: 1 particle every 60-100ms, clamped by RPM
    const count = Math.max(1, Math.min(3, Math.floor(rpm / 0.4)));
    const baseSize = 0.3 + rpm * 0.4;

    // Exhaust pipe position: behind and slightly below vehicle center
    const localOffset = new THREE.Vector3(0, -0.3, -2.0);
    localOffset.applyQuaternion(vehicleQuat);

    for (let i = 0; i < count; i++) {
      if (this.exhaustParticles.length >= this.maxExhaustParticles) break;

      const sprite = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: this.exhaustTexture,
          transparent: true,
          opacity: 0.45,
          blending: THREE.NormalBlending,
          depthWrite: false,
        })
      );

      sprite.position.copy(vehiclePos).add(localOffset);
      sprite.position.x += (Math.random() - 0.5) * 0.2;
      sprite.position.z += (Math.random() - 0.5) * 0.2;
      sprite.position.y += (Math.random() - 0.5) * 0.1;

      const startScale = baseSize * (0.8 + Math.random() * 0.4);
      sprite.scale.set(startScale, startScale, 1);
      this.scene.add(sprite);

      // Velocity: drift backward and upward, turbulent
      const backward = new THREE.Vector3(0, 0, 1);
      backward.applyQuaternion(vehicleQuat);

      this.exhaustParticles.push({
        sprite,
        velocity: new THREE.Vector3(
          -backward.x * (0.5 + Math.random() * 1.0) + (Math.random() - 0.5) * 0.3,
          0.8 + Math.random() * 0.8 + rpm * 0.5,
          -backward.z * (0.5 + Math.random() * 1.0) + (Math.random() - 0.5) * 0.3
        ),
        life: 0,
        maxLife: 1.2 + Math.random() * 0.8,
        startScale,
        endScale: startScale * 3.0,
      });
    }
  }

  /**
   * Spawn a tire mark on the ground when braking hard.
   */
  private spawnTireMark(
    vehiclePos: THREE.Vector3,
    vehicleQuat: THREE.Quaternion
  ): void {
    if (this.tireMarks.length >= this.maxTireMarks) return;

    // Position on the ground below the vehicle
    const localLeft = new THREE.Vector3(-0.7, 0, 0);
    localLeft.applyQuaternion(vehicleQuat);

    const localRight = new THREE.Vector3(0.7, 0, 0);
    localRight.applyQuaternion(vehicleQuat);

    // Create two tire marks (left and right wheel)
    for (const offset of [localLeft, localRight]) {
      const pos = vehiclePos.clone().add(offset);
      pos.y = 0.01; // Just above ground to avoid z-fighting

      const mat = new THREE.MeshBasicMaterial({
        color: 0x111111,
        transparent: true,
        opacity: 0.7,
        depthWrite: false,
      });

      const mesh = new THREE.Mesh(this.tireMarkGeometry, mat);
      mesh.position.copy(pos);
      // Rotate to face up (plane is XY, we want XZ on ground)
      mesh.rotation.x = -Math.PI / 2;
      // Align with vehicle heading: extract yaw from quaternion
      const euler = new THREE.Euler().setFromQuaternion(vehicleQuat);
      mesh.rotation.z = euler.y;

      this.scene.add(mesh);

      this.tireMarks.push({
        mesh,
        life: 0,
        maxLife: 3.0,
      });
    }
  }

  /**
   * Spawn speed streaks at the edges of the screen (in world space, off to the sides).
   */
  private spawnStreaks(
    vehiclePos: THREE.Vector3,
    speed: number
  ): void {
    // Streak density scales with speed beyond 50
    const intensity = Math.min(1, (speed - 50) / 100);
    const count = Math.floor(Math.random() * 3 * intensity);

    for (let i = 0; i < count; i++) {
      if (this.streakParticles.length >= this.maxStreaks) break;

      const side = Math.random() > 0.5 ? -1 : 1;

      const sprite = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: this.streakTexture,
          transparent: true,
          opacity: 0.0,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );

      // Position off to the side and ahead of the vehicle
      const localPos = new THREE.Vector3(
        side * (15 + Math.random() * 20),
        1 + Math.random() * 8,
        10 + Math.random() * 30
      );
      localPos.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(
        new THREE.Vector3(0, 0, 1),
        new THREE.Vector3(0, 0, -1)
      ));

      sprite.position.copy(vehiclePos).add(localPos);

      // Streaks are long and thin, oriented horizontally
      sprite.scale.set(4 + Math.random() * 6, 0.08 + Math.random() * 0.12, 1);
      sprite.material.rotation = side > 0 ? 0.1 : -0.1;

      this.scene.add(sprite);

      this.streakParticles.push({
        sprite,
        life: 0,
        maxLife: 0.4 + Math.random() * 0.3,
        side,
      });
    }
  }

  update(
    dt: number,
    vehiclePos: THREE.Vector3,
    vehicleQuat: THREE.Quaternion,
    speed: number,
    rpm: number,
    braking: boolean
  ): void {
    // --- Exhaust smoke (every frame, rate-limited by spawn) ---
    if (rpm > 0.05) {
      this.spawnExhaust(vehiclePos, vehicleQuat, rpm);
    }

    // --- Tire marks ---
    if (braking && speed > 0.5) {
      this.spawnTireMark(vehiclePos, vehicleQuat);
    }

    // --- Speed streaks ---
    if (speed > 50) {
      this.spawnStreaks(vehiclePos, speed);
    }

    // --- Update exhaust particles ---
    for (let i = this.exhaustParticles.length - 1; i >= 0; i--) {
      const p = this.exhaustParticles[i];
      p.life += dt;

      if (p.life >= p.maxLife) {
        this.scene.remove(p.sprite);
        p.sprite.material.dispose();
        this.exhaustParticles.splice(i, 1);
        continue;
      }

      const t = p.life / p.maxLife;

      p.sprite.position.x += p.velocity.x * dt;
      p.sprite.position.y += p.velocity.y * dt;
      p.sprite.position.z += p.velocity.z * dt;

      const scale = p.startScale + (p.endScale - p.startScale) * t;
      p.sprite.scale.set(scale, scale, 1);

      // Fade out
      p.sprite.material.opacity = 0.45 * (1 - t);

      // Decelerate and add slight drift
      p.velocity.x *= 0.97;
      p.velocity.z *= 0.97;
    }

    // --- Update tire marks ---
    for (let i = this.tireMarks.length - 1; i >= 0; i--) {
      const m = this.tireMarks[i];
      m.life += dt;

      if (m.life >= m.maxLife) {
        this.scene.remove(m.mesh);
        m.mesh.geometry.dispose(); // shared geometry, dispose only on final removal
        (m.mesh.material as THREE.Material).dispose();
        this.tireMarks.splice(i, 1);
        continue;
      }

      const t = m.life / m.maxLife;
      (m.mesh.material as THREE.Material).opacity = 0.7 * (1 - t);
    }

    // --- Update speed streaks ---
    for (let i = this.streakParticles.length - 1; i >= 0; i--) {
      const s = this.streakParticles[i];
      s.life += dt;

      if (s.life >= s.maxLife) {
        this.scene.remove(s.sprite);
        s.sprite.material.dispose();
        this.streakParticles.splice(i, 1);
        continue;
      }

      // Fade in quickly then fade out
      const t = s.life / s.maxLife;
      if (t < 0.15) {
        s.sprite.material.opacity = t / 0.15 * 0.4;
      } else {
        s.sprite.material.opacity = 0.4 * (1 - (t - 0.15) / 0.85);
      }
    }
  }

  clear(): void {
    for (const p of this.exhaustParticles) {
      this.scene.remove(p.sprite);
      p.sprite.material.dispose();
    }
    this.exhaustParticles = [];

    for (const m of this.tireMarks) {
      this.scene.remove(m.mesh);
      (m.mesh.material as THREE.Material).dispose();
    }
    this.tireMarkGeometry.dispose();
    this.tireMarks = [];

    for (const s of this.streakParticles) {
      this.scene.remove(s.sprite);
      s.sprite.material.dispose();
    }
    this.streakParticles = [];

    this.textureCache.forEach(t => t.dispose());
    this.textureCache.clear();
  }
}
