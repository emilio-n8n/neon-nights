import * as THREE from 'three';

export class Lighting {
  readonly sunLight: THREE.DirectionalLight;
  private ambientLight: THREE.AmbientLight;
  private hemiLight: THREE.HemisphereLight;
  private scene: THREE.Scene;

  timeOfDay = 10; // 0-24 hours, start at 10am
  daySpeed = 0.5; // real seconds per game hour => full day in 48 real seconds

  constructor(scene: THREE.Scene) {
    this.scene = scene;

    // Ambient light
    this.ambientLight = new THREE.AmbientLight(0x404060, 0.4);
    scene.add(this.ambientLight);

    // Hemisphere light
    this.hemiLight = new THREE.HemisphereLight(0x87ceeb, 0x3a3a3a, 0.6);
    scene.add(this.hemiLight);

    // Sun
    this.sunLight = new THREE.DirectionalLight(0xffeedd, 1.5);
    this.sunLight.position.set(100, 80, 50);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.width = 2048;
    this.sunLight.shadow.mapSize.height = 2048;
    this.sunLight.shadow.camera.near = 1;
    this.sunLight.shadow.camera.far = 250;
    this.sunLight.shadow.camera.left = -120;
    this.sunLight.shadow.camera.right = 120;
    this.sunLight.shadow.camera.top = 120;
    this.sunLight.shadow.camera.bottom = -120;
    this.sunLight.shadow.bias = -0.001;
    scene.add(this.sunLight);
    scene.add(this.sunLight.target);

    // Initial update
    this.updateSunPosition();
  }

  update(dt: number): void {
    this.timeOfDay += dt * this.daySpeed;
    if (this.timeOfDay >= 24) this.timeOfDay -= 24;
    this.updateSunPosition();
  }

  private updateSunPosition(): void {
    const t = this.timeOfDay;

    // Sun position in a circular arc
    const angle = ((t - 6) / 24) * Math.PI * 2; // 6am = 0, 6pm = PI
    const height = Math.sin(angle);
    const horiz = Math.cos(angle);

    // Sun intensity based on height
    const sunIntensity = Math.max(0, Math.min(1, height * 1.5 + 0.3));
    this.sunLight.intensity = sunIntensity * 1.5;
    this.sunLight.position.set(
      horiz * 120,
      Math.max(5, height * 100),
      Math.sin(angle * 0.7) * 80
    );
    this.sunLight.target.position.set(0, 0, 0);

    // Sun color varies
    if (sunIntensity > 0.5) {
      this.sunLight.color.setHex(0xffeedd);
    } else if (sunIntensity > 0.2) {
      this.sunLight.color.setHex(0xff8844); // Sunrise/sunset
    } else {
      this.sunLight.color.setHex(0xff6644); // Low sun
    }

    // Sun shadows only during day
    this.sunLight.castShadow = sunIntensity > 0.3;

    // Ambient light varies
    const ambientIntensity = 0.2 + sunIntensity * 0.4;
    this.ambientLight.intensity = ambientIntensity;

    // Sky color
    if (sunIntensity > 0.3) {
      // Day sky
      const blend = Math.min(1, (sunIntensity - 0.3) / 0.5);
      const r = 0x66 + Math.floor(blend * 0x22);
      const g = 0x99 + Math.floor(blend * 0x33);
      const b = 0xcc;
      this.scene.background = new THREE.Color((r << 16) | (g << 8) | b);
      this.scene.fog = new THREE.FogExp2(0x8899aa, 0.0008);
    } else {
      // Night sky
      const nightBlend = Math.min(1, (0.3 - sunIntensity) / 0.3);
      const r = Math.floor(0x11 + (1 - nightBlend) * 0x55);
      const g = Math.floor(0x11 + (1 - nightBlend) * 0x88);
      const b = Math.floor(0x33 + (1 - nightBlend) * 0x99);
      this.scene.background = new THREE.Color((r << 16) | (g << 8) | b);
      // Stars effect: just a darker fog
      this.scene.fog = new THREE.FogExp2(
        new THREE.Color((r << 16) | (g << 8) | b).getHex(),
        0.001
      );
    }

    // Hemisphere light
    this.hemiLight.intensity = 0.3 + sunIntensity * 0.5;

    // Store night mode flag on scene
    this.scene.userData.isNight = sunIntensity < 0.3;
  }

  isNight(): boolean {
    return (this.scene.userData as any).isNight === true;
  }
}
