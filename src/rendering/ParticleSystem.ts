import * as THREE from 'three';
import { EventBus, Events } from '../core/EventBus';

interface Particle {
  mesh: THREE.Sprite | THREE.Mesh;
  velocity: THREE.Vector3;
  life: number;
  maxLife: number;
  startScale: number;
  endScale: number;
}

export class ParticleSystem {
  private scene: THREE.Scene;
  private eventBus: EventBus;
  private particles: Particle[] = [];
  private maxParticles = 500;

  // Canvas texture cache
  private textureCache = new Map<string, THREE.CanvasTexture>();

  constructor(scene: THREE.Scene, eventBus: EventBus) {
    this.scene = scene;
    this.eventBus = eventBus;

    this.eventBus.on(Events.VEHICLE_COLLISION, (data: any) => {
      if (data && data.position) {
        this.emitSparks(data.position);
      }
    });

    this.eventBus.on(Events.WEAPON_FIRED, (data: any) => {
      if (data && data.position) {
        this.emitMuzzleFlash(data.position);
      }
    });

    this.eventBus.on(Events.NPC_HIT, (data: any) => {
      if (data && data.position) {
        this.emitBlood(data.position);
      }
    });
  }

  private makeTexture(color: string, glow: boolean = false): THREE.CanvasTexture {
    const key = color + (glow ? '_glow' : '');
    const cached = this.textureCache.get(key);
    if (cached) return cached;

    const canvas = document.createElement('canvas');
    canvas.width = 64;
    canvas.height = 64;
    const ctx = canvas.getContext('2d')!;

    const cx = 32, cy = 32;
    const gradient = ctx.createRadialGradient(cx, cy, 0, cx, cy, 32);
    gradient.addColorStop(0, color);
    gradient.addColorStop(glow ? 0.3 : 0.6, color);
    gradient.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 64, 64);

    const texture = new THREE.CanvasTexture(canvas);
    this.textureCache.set(key, texture);
    return texture;
  }

  emit(type: string, position: THREE.Vector3, data?: any): void {
    switch (type) {
      case 'sparks':
        this.emitSparks(position);
        break;
      case 'muzzle_flash':
        this.emitMuzzleFlash(position);
        break;
      case 'smoke':
        this.emitSmoke(position, data?.size || 1);
        break;
      case 'blood':
        this.emitBlood(position);
        break;
    }
  }

  emitSparks(position: THREE.Vector3): void {
    const count = 8 + Math.floor(Math.random() * 8);
    const texture = this.makeTexture('#ffaa44', true);
    for (let i = 0; i < count; i++) {
      if (this.particles.length >= this.maxParticles) break;
      const mat = new THREE.SpriteMaterial({
        map: texture,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const sprite = new THREE.Sprite(mat);
      sprite.position.copy(position);
      sprite.position.x += Math.random() - 0.5;
      sprite.position.z += Math.random() - 0.5;
      sprite.position.y += Math.random() * 0.5;
      sprite.scale.set(0.2, 0.2, 1);
      this.scene.add(sprite);

      this.particles.push({
        mesh: sprite,
        velocity: new THREE.Vector3(
          (Math.random() - 0.5) * 8,
          Math.random() * 5,
          (Math.random() - 0.5) * 8
        ),
        life: 0,
        maxLife: 0.3 + Math.random() * 0.4,
        startScale: 0.2,
        endScale: 0.05,
      });
    }
  }

  private emitMuzzleFlash(position: THREE.Vector3): void {
    const texture = this.makeTexture('#ffffaa', true);
    const mat = new THREE.SpriteMaterial({
      map: texture,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const sprite = new THREE.Sprite(mat);
    sprite.position.copy(position);
    sprite.position.y += 1.2;
    sprite.scale.set(0.5, 0.5, 1);
    this.scene.add(sprite);

    this.particles.push({
      mesh: sprite,
      velocity: new THREE.Vector3(0, 0, 0),
      life: 0,
      maxLife: 0.08,
      startScale: 0.5,
      endScale: 0.1,
    });
  }

  emitSmoke(position: THREE.Vector3, size: number = 1): void {
    const texture = this.makeTexture('#666666');
    const mat = new THREE.SpriteMaterial({
      map: texture,
      transparent: true,
      opacity: 0.5,
      blending: THREE.NormalBlending,
      depthWrite: false,
    });
    const sprite = new THREE.Sprite(mat);
    sprite.position.copy(position);
    sprite.position.y += 0.5;
    sprite.scale.set(size, size, 1);
    this.scene.add(sprite);

    this.particles.push({
      mesh: sprite,
      velocity: new THREE.Vector3(0, 1.5, 0),
      life: 0,
      maxLife: 1.5 + Math.random(),
      startScale: size,
      endScale: size * 3,
    });
  }

  private emitBlood(position: THREE.Vector3): void {
    const count = 4 + Math.floor(Math.random() * 4);
    const texture = this.makeTexture('#cc0000');
    for (let i = 0; i < count; i++) {
      if (this.particles.length >= this.maxParticles) break;
      const mat = new THREE.SpriteMaterial({
        map: texture,
        transparent: true,
        opacity: 0.8,
        depthWrite: false,
      });
      const sprite = new THREE.Sprite(mat);
      sprite.position.copy(position);
      sprite.position.y += 0.5 + Math.random() * 0.5;
      sprite.scale.set(0.1, 0.1, 1);
      this.scene.add(sprite);

      this.particles.push({
        mesh: sprite,
        velocity: new THREE.Vector3(
          (Math.random() - 0.5) * 4,
          Math.random() * 3,
          (Math.random() - 0.5) * 4
        ),
        life: 0,
        maxLife: 0.5 + Math.random() * 0.5,
        startScale: 0.1,
        endScale: 0.3,
      });
    }
  }

  update(dt: number): void {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life += dt;

      if (p.life >= p.maxLife) {
        if (p.mesh.parent) this.scene.remove(p.mesh);
        if (p.mesh instanceof THREE.Sprite) {
          p.mesh.material.dispose();
        }
        this.particles.splice(i, 1);
        continue;
      }

      const t = p.life / p.maxLife;

      // Update position
      p.mesh.position.x += p.velocity.x * dt;
      p.mesh.position.y += p.velocity.y * dt;
      p.mesh.position.z += p.velocity.z * dt;

      // Scale over lifetime
      const scale = p.startScale + (p.endScale - p.startScale) * t;
      p.mesh.scale.set(scale, scale, 1);

      // Fade out
      if (p.mesh instanceof THREE.Sprite) {
        p.mesh.material.opacity = 1 - t;
      }

      // Decelerate
      p.velocity.multiplyScalar(0.95);
    }
  }

  clear(): void {
    for (const p of this.particles) {
      if (p.mesh.parent) this.scene.remove(p.mesh);
      if (p.mesh instanceof THREE.Sprite) {
        p.mesh.material.dispose();
      }
    }
    this.particles = [];
    this.textureCache.forEach(t => t.dispose());
    this.textureCache.clear();
  }
}
