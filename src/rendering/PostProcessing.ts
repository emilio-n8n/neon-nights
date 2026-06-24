import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';

/**
 * Custom vignette shader material that darkens the corners of the screen.
 * Uses a smoothstep based on the distance from the center of the viewport.
 */
const VignetteShader = {
  name: 'VignetteShader',
  uniforms: {
    tDiffuse: { value: null },
    offset: { value: 0.5 },
    darkness: { value: 0.8 },
    opacity: { value: 1.0 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform float offset;
    uniform float darkness;
    uniform float opacity;
    uniform sampler2D tDiffuse;
    varying vec2 vUv;

    void main() {
      vec4 texel = texture2D(tDiffuse, vUv);
      vec2 uv = (vUv - vec2(0.5)) * vec2(offset);
      float vignette = 1.0 - dot(uv, uv);
      vignette = smoothstep(0.0, 0.75, vignette);
      vec3 color = mix(texel.rgb, texel.rgb * darkness, (1.0 - vignette) * opacity);
      gl_FragColor = vec4(color, texel.a);
    }
  `,
};

export class PostProcessing {
  readonly composer: EffectComposer;
  private renderPass: RenderPass;
  private bloomPass: UnrealBloomPass;
  private vignettePass: ShaderPass;
  private damagePass: ShaderPass;
  private outputPass: OutputPass;

  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private renderer: THREE.WebGLRenderer;

  /**
   * A second render target at lower resolution used exclusively for the damage overlay,
   * letting us keep the full-res pipeline untouched.
   */
  private damageTarget: THREE.WebGLRenderTarget;
  private damageComposer: EffectComposer;

  constructor(
    scene: THREE.Scene,
    camera: THREE.PerspectiveCamera,
    renderer: THREE.WebGLRenderer
  ) {
    this.scene = scene;
    this.camera = camera;
    this.renderer = renderer;

    // --- Main effect composer ---
    this.composer = new EffectComposer(renderer);

    this.renderPass = new RenderPass(scene, camera);
    this.composer.addPass(this.renderPass);

    this.bloomPass = new UnrealBloomPass(
      new THREE.Vector2(window.innerWidth, window.innerHeight),
      0.6,
      0.4,
      0.1,
    );
    this.composer.addPass(this.bloomPass);

    // Vignette
    this.vignettePass = new ShaderPass(VignetteShader);
    this.composer.addPass(this.vignettePass);

    // Output pass (tone-mapping / color-space conversion)
    this.outputPass = new OutputPass();
    this.composer.addPass(this.outputPass);

    // --- Damage pass (full-screen red flash) rendered at half resolution ---
    const w = Math.floor(window.innerWidth / 2);
    const h = Math.floor(window.innerHeight / 2);
    this.damageTarget = new THREE.WebGLRenderTarget(w, h, {
      type: THREE.HalfFloatType,
    });

    this.damageComposer = new EffectComposer(renderer, this.damageTarget);
    this.damageComposer.addPass(new RenderPass(scene, camera));

    this.damagePass = new ShaderPass(
      new THREE.ShaderMaterial({
        name: 'DamageOverlay',
        uniforms: {
          tDiffuse: { value: null },
          intensity: { value: 0.0 },
          time: { value: 0.0 },
        },
        vertexShader: /* glsl */ `
          varying vec2 vUv;
          void main() {
            vUv = uv;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: /* glsl */ `
          uniform float intensity;
          uniform float time;
          uniform sampler2D tDiffuse;
          varying vec2 vUv;

          void main() {
            vec4 texel = texture2D(tDiffuse, vUv);
            // Pulsing red overlay that fades toward the edges
            float pulse = 0.75 + 0.25 * sin(time * 12.0);
            float vignette = 1.0 - length(vUv - 0.5);
            float alpha = intensity * pulse * (0.6 + 0.4 * vignette);
            vec3 damaged = mix(texel.rgb, vec3(1.0, 0.15, 0.05), alpha);
            gl_FragColor = vec4(damaged, 1.0);
          }
        `,
      }),
    );
    this.damageComposer.addPass(this.damagePass);
    // Blend the low-res damage buffer over the main output via a second OutputPass
    this.damageComposer.addPass(new OutputPass());
  }

  // ---------------------------------------------------------------------------
  // Public API
  // ---------------------------------------------------------------------------

  /** Set bloom intensity (0 = off). */
  setBloom(intensity: number): void {
    this.bloomPass.strength = intensity;
  }

  /**
   * Set damage-screen intensity (0 = none, 1 = full red flash).
   * Values outside [0, 1] are clamped.
   */
  setDamage(intensity: number): void {
    const mat = this.damagePass.material as THREE.ShaderMaterial;
    mat.uniforms.intensity.value = Math.max(0, Math.min(1, intensity));
  }

  /** Render the full post-processing pipeline for one frame. */
  render(): void {
    // Advance damage animation time
    const mat = this.damagePass.material as THREE.ShaderMaterial;
    if (mat.uniforms.intensity.value > 0.001) {
      mat.uniforms.time.value += 0.016; // approximate 60 fps step
      this.damageComposer.render();
    }

    this.composer.render();
  }

  /** Resize all internal render targets. */
  resize(w: number, h: number): void {
    this.composer.setSize(w, h);

    const halfW = Math.floor(w / 2);
    const halfH = Math.floor(h / 2);
    this.damageTarget.setSize(halfW, halfH);
  }

  /** Dispose of all GPU resources held by the pipeline. */
  dispose(): void {
    // Dispose main composer passes
    this.composer.renderTarget1.dispose();
    this.composer.renderTarget2.dispose();

    // Dispose damage pipeline
    this.damageTarget.dispose();

    // Dispose pass materials
    [this.vignettePass, this.damagePass].forEach((pass) => {
      if (pass.material) {
        pass.material.dispose();
      }
    });
  }
}
