import * as THREE from 'three';

export class Atmosphere {
  private group: THREE.Group;
  private stars: THREE.Points;
  private starPositions: Float32Array;
  private starOpacities: Float32Array;
  private moon: THREE.Mesh;
  private moonLight: THREE.DirectionalLight;
  private cityGlow: THREE.Sprite;

  constructor(scene: THREE.Scene) {
    this.group = new THREE.Group();
    this.group.name = 'Atmosphere';

    // --- Star field (2000 points on a sphere of radius 500) ---
    const starCount = 2000;
    const positions = new Float32Array(starCount * 3);
    const opacities = new Float32Array(starCount);

    const canvas = document.createElement('canvas');
    canvas.width = 32;
    canvas.height = 32;
    const ctx = canvas.getContext('2d')!;

    const gradient = ctx.createRadialGradient(16, 16, 0, 16, 16, 16);
    gradient.addColorStop(0, 'rgba(255, 255, 255, 1)');
    gradient.addColorStop(0.3, 'rgba(255, 255, 255, 0.8)');
    gradient.addColorStop(0.7, 'rgba(255, 255, 255, 0.3)');
    gradient.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 32, 32);

    const texture = new THREE.CanvasTexture(canvas);

    for (let i = 0; i < starCount; i++) {
      // Uniform distribution on sphere surface
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      const radius = 500;

      positions[i * 3]     = radius * Math.sin(phi) * Math.cos(theta);
      positions[i * 3 + 1] = radius * Math.cos(phi);
      positions[i * 3 + 2] = radius * Math.sin(phi) * Math.sin(theta);

      // Random base opacity between 0.4 and 1.0
      opacities[i] = 0.4 + Math.random() * 0.6;
    }

    this.starPositions = positions;
    this.starOpacities = opacities;

    const starGeometry = new THREE.BufferGeometry();
    starGeometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));

    // Store per-star opacity in a custom attribute for potential shader use
    // We handle it via material opacity for simplicity
    const starMaterial = new THREE.PointsMaterial({
      color: 0xffffff,
      size: 1.8,
      map: texture,
      transparent: true,
      opacity: 1.0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      sizeAttenuation: true,
    });

    this.stars = new THREE.Points(starGeometry, starMaterial);
    this.stars.name = 'Stars';
    this.group.add(this.stars);

    // --- Moon ---
    const moonGeometry = new THREE.SphereGeometry(5, 32, 32);
    const moonMaterial = new THREE.MeshStandardMaterial({
      color: 0xf5f3e1,
      emissive: 0xffffcc,
      emissiveIntensity: 0.3,
      roughness: 0.6,
      metalness: 0.1,
    });
    this.moon = new THREE.Mesh(moonGeometry, moonMaterial);
    this.moon.name = 'Moon';
    // Position the moon in the upper-right quadrant of the sky sphere
    this.moon.position.set(200, 250, -400);
    this.group.add(this.moon);

    // Directional light that follows the moon (subtle moonlight)
    this.moonLight = new THREE.DirectionalLight(0x8888cc, 0.3);
    this.moonLight.name = 'MoonLight';
    this.moonLight.position.copy(this.moon.position);
    this.moonLight.target.position.set(0, 0, 0);
    this.group.add(this.moonLight);
    this.group.add(this.moonLight.target);

    // --- City glow on the horizon ---
    const glowCanvas = document.createElement('canvas');
    glowCanvas.width = 256;
    glowCanvas.height = 64;
    const glowCtx = glowCanvas.getContext('2d')!;

    const glowGradient = glowCtx.createLinearGradient(0, 64, 0, 0);
    glowGradient.addColorStop(0, 'rgba(255, 180, 80, 0.35)');
    glowGradient.addColorStop(0.3, 'rgba(255, 120, 40, 0.2)');
    glowGradient.addColorStop(0.6, 'rgba(255, 80, 20, 0.08)');
    glowGradient.addColorStop(1, 'rgba(255, 50, 10, 0)');
    glowCtx.fillStyle = glowGradient;
    glowCtx.fillRect(0, 0, 256, 64);

    const glowTexture = new THREE.CanvasTexture(glowCanvas);
    const glowMaterial = new THREE.SpriteMaterial({
      map: glowTexture,
      transparent: true,
      blending: THREE.AdditiveBlending,
      opacity: 0.8,
      depthWrite: false,
    });
    this.cityGlow = new THREE.Sprite(glowMaterial);
    this.cityGlow.name = 'CityGlow';
    this.cityGlow.scale.set(600, 60, 1);
    // Place at the horizon: far away, y slightly below origin (so bottom of texture fades to ground)
    this.cityGlow.position.set(0, -10, -450);
    this.group.add(this.cityGlow);

    scene.add(this.group);
  }

  /**
   * Update the atmosphere based on the current time of day.
   * @param timeOfDay - Hours as a float (0-24).
   * @param dt - Delta time in seconds (unused in this basic implementation but accepted for future animations).
   */
  update(timeOfDay: number, _dt: number): void {
    // --- Star visibility ---
    // Stars visible when time < 6 (night/dawn) or > 20 (dusk/night).
    // Fully visible at time 0 and 24, fully hidden between 8 and 18.
    // Fade in/out during twilight hours: 6-8 and 18-20.
    let starVisibility: number;
    if (timeOfDay < 6) {
      starVisibility = 1.0;
    } else if (timeOfDay >= 6 && timeOfDay <= 8) {
      // Fade out from 1 to 0 over 2 hours
      starVisibility = 1.0 - (timeOfDay - 6) / 2;
    } else if (timeOfDay > 8 && timeOfDay < 18) {
      starVisibility = 0.0;
    } else if (timeOfDay >= 18 && timeOfDay <= 20) {
      // Fade in from 0 to 1 over 2 hours
      starVisibility = (timeOfDay - 18) / 2;
    } else {
      // timeOfDay > 20
      starVisibility = 1.0;
    }

    (this.stars.material as THREE.PointsMaterial).opacity = starVisibility;

    // --- Moon visibility ---
    // Moon is visible during night hours (fade in/out similarly)
    let moonVisibility: number;
    if (timeOfDay < 5) {
      moonVisibility = 1.0;
    } else if (timeOfDay >= 5 && timeOfDay <= 7) {
      moonVisibility = 1.0 - (timeOfDay - 5) / 2;
    } else if (timeOfDay > 7 && timeOfDay < 19) {
      moonVisibility = 0.0;
    } else if (timeOfDay >= 19 && timeOfDay <= 21) {
      moonVisibility = (timeOfDay - 19) / 2;
    } else {
      moonVisibility = 1.0;
    }

    this.moon.visible = moonVisibility > 0.01;
    const moonMat = this.moon.material as THREE.MeshStandardMaterial;
    moonMat.emissiveIntensity = 0.3 * moonVisibility;
    this.moonLight.intensity = 0.3 * moonVisibility;

    // --- City glow visibility ---
    // Glow is most prominent during night/evening, dim during the day
    let glowVisibility: number;
    if (timeOfDay < 7) {
      glowVisibility = 0.8;
    } else if (timeOfDay >= 7 && timeOfDay <= 9) {
      glowVisibility = 0.8 - (timeOfDay - 7) / 2 * 0.8;
    } else if (timeOfDay > 9 && timeOfDay < 17) {
      glowVisibility = 0.0;
    } else if (timeOfDay >= 17 && timeOfDay <= 19) {
      glowVisibility = (timeOfDay - 17) / 2 * 0.8;
    } else {
      glowVisibility = 0.8;
    }

    this.cityGlow.material.opacity = glowVisibility;
  }

  getGroup(): THREE.Group {
    return this.group;
  }
}
