import * as THREE from 'three';
import { EventBus, Events } from '../core/EventBus';

type OscillatorType = 'sine' | 'square' | 'sawtooth' | 'triangle';

interface ActiveSound {
  source: AudioBufferSourceNode | OscillatorNode;
  gain: GainNode;
  filter?: BiquadFilterNode;
  update?: (dt: number, distance: number) => void;
  stopTimer?: ReturnType<typeof setTimeout>;
}

interface EngineSound {
  oscillators: [OscillatorNode, OscillatorNode];
  filters: [BiquadFilterNode, BiquadFilterNode];
  gain: GainNode;
  lfo: OscillatorNode;
}

/**
 * Fully procedural audio engine for a GTA-like game.
 * Every sound is synthesized at runtime -- no audio files needed.
 *
 * Sounds provided:
 *  - Engine: dual oscillator with variable filter (400-2000 Hz) + LFO wobble
 *  - Tire screech: band-passed noise at 2000 Hz
 *  - Siren: alternating 800/1000 Hz, alternating square/saw waveform
 *  - Gunshot: noise burst, 0.1s, filtered through lowpass
 *  - Collision: sine wave at 80 Hz, intensity-scaled
 *  - Horn: square wave at 400 Hz
 *  - Mission jingle: ascending C-E-G-C arpeggio
 */

export class AudioEngine {
  private ctx: AudioContext | null = null;
  private eventBus: EventBus;
  private masterGain: GainNode | null = null;
  private activeSounds: ActiveSound[] = [];
  private cameraPos: THREE.Vector3 = new THREE.Vector3();
  private initialized = false;

  /** Persistent engine sound (idle/cruise) -- null when not playing */
  private engineSound: EngineSound | null = null;

  /** Whether the player is currently in a vehicle */
  private inVehicle = false;

  /** Throttle / RPM level 0-1 */
  private throttle = 0.5;

  constructor(eventBus: EventBus) {
    this.eventBus = eventBus;

    // ---- Weapon events ----
    this.eventBus.on(Events.PLAYER_FIRE_WEAPON, (data: any) => {
      this.playGunshot(data?.position, data?.weapon === 'shotgun' ? 'shotgun' : 'pistol');
    });
    this.eventBus.on(Events.WEAPON_FIRED, (data: any) => {
      this.playGunshot(data?.position, data?.weapon === 'shotgun' ? 'shotgun' : 'pistol');
    });

    // ---- Vehicle events ----
    this.eventBus.on(Events.PLAYER_STEAL_VEHICLE, (data: any) => {
      this.inVehicle = true;
      this.throttle = 0.3;
      this.startEngine();
    });
    this.eventBus.on(Events.PLAYER_EXIT_VEHICLE, () => {
      this.inVehicle = false;
      this.stopEngine();
    });
    this.eventBus.on(Events.VEHICLE_COLLISION, (data: any) => {
      this.playCollision(data?.position, data?.intensity || 1);
    });

    // ---- Custom string events (emitted externally) ----
    this.eventBus.on('SIREN', (data: any) => {
      this.playSiren(data?.position);
    });
    this.eventBus.on('HORN', (data: any) => {
      this.playHorn(data?.position);
    });
    this.eventBus.on('TIRE_SCREECH', (data: any) => {
      this.playTireScreech(data?.position, data?.intensity || 1);
    });

    // ---- Mission events ----
    this.eventBus.on(Events.MISSION_STARTED, () => {
      this.playMissionJingle();
    });
    this.eventBus.on(Events.MISSION_COMPLETE, () => {
      this.playMissionJingle();
    });

    // ---- NPC damage events ----
    this.eventBus.on(Events.NPC_HIT, (data: any) => {
      this.playGunshot(data?.position, 'pistol');
    });

    // ---- Throttle control from external input ----
    this.eventBus.on('THROTTLE_CHANGED', (value: number) => {
      this.throttle = Math.max(0, Math.min(1, value));
    });
  }

  private ensureContext(): AudioContext {
    if (!this.ctx) {
      this.ctx = new AudioContext();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.5;
      this.masterGain.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
    return this.ctx;
  }

  /** Apply 3D spatialization (distance-based attenuation + stereo pan) */
  private applySpatial(
    gain: GainNode,
    pos: THREE.Vector3 | undefined,
    maxDist: number = 50,
    refDist: number = 5,
  ): void {
    if (!pos) return;
    const ctx = this.ensureContext();
    const dx = pos.x - this.cameraPos.x;
    const dy = pos.y - this.cameraPos.y;
    const dz = pos.z - this.cameraPos.z;
    const dist = Math.sqrt(dx * dx + dy * dy + dz * dz);

    // Distance attenuation: 0 at maxDist, 1 at refDist or closer
    let vol = 1;
    if (dist > maxDist) {
      vol = 0;
    } else if (dist > refDist) {
      vol = 1 - (dist - refDist) / (maxDist - refDist);
    }
    gain.gain.value *= vol;

    // Simple stereo pan based on horizontal position
    try {
      const panner = ctx.createStereoPanner();
      const clampedX = Math.max(-1, Math.min(1, dx / maxDist));
      panner.pan.value = -clampedX; // negate so left ear = left speaker
      gain.disconnect();
      gain.connect(panner);
      panner.connect(this.masterGain!);
    } catch {
      // StereoPanner not supported; reconnect directly
      gain.disconnect();
      gain.connect(this.masterGain!);
    }
  }

  update(dt: number, cameraPos: THREE.Vector3): void {
    this.cameraPos.copy(cameraPos);

    // Drive engine sound parameters per-frame
    if (this.engineSound && this.inVehicle) {
      const s = this.engineSound;
      // Base frequency sweeps with throttle
      const baseFreq = 60 + this.throttle * 120; // 60-180 Hz
      s.oscillators[0].frequency.value = baseFreq;
      s.oscillators[1].frequency.value = baseFreq * 0.5;

      // Filter cutoff sweeps 400-2000 Hz with throttle + LFO
      const lfoVal = s.lfo.frequency.value > 3 ? 1 : 0; // crude LFO readout
      const filterCutoff = 400 + this.throttle * 1600 + lfoVal * 200;
      s.filters[0].frequency.value = Math.min(2000, Math.max(400, filterCutoff));
      s.filters[1].frequency.value = Math.min(2000, Math.max(400, filterCutoff));

      // LFO rate changes with throttle
      s.lfo.frequency.value = 2 + this.throttle * 6; // 2-8 Hz wobble
    }

    // Clean up finished sounds
    for (let i = this.activeSounds.length - 1; i >= 0; i--) {
      const sound = this.activeSounds[i];
      if (sound.update) {
        const dist = 0;
        sound.update(dt, dist);
      }
    }
  }

  // ---------------------------------------------------------------------------
  // ENGINE SOUND  (dual oscillator + LFO + variable bandpass filter)
  // ---------------------------------------------------------------------------

  startEngine(): void {
    if (this.engineSound) return; // already running
    try {
      const ctx = this.ensureContext();

      const gain = ctx.createGain();
      gain.gain.value = 0.08; // engine is background rumble

      // Oscillator 1: main cylinder rumble (sawtooth)
      const osc1 = ctx.createOscillator();
      osc1.type = 'sawtooth';
      osc1.frequency.value = 80;

      // Oscillator 2: secondary harmonic (sine, half frequency)
      const osc2 = ctx.createOscillator();
      osc2.type = 'sine';
      osc2.frequency.value = 40;

      // Filter 1: bandpass on main oscillator
      const filter1 = ctx.createBiquadFilter();
      filter1.type = 'bandpass';
      filter1.frequency.value = 800;
      filter1.Q.value = 2;

      // Filter 2: bandpass on secondary oscillator
      const filter2 = ctx.createBiquadFilter();
      filter2.type = 'bandpass';
      filter2.frequency.value = 400;
      filter2.Q.value = 2;

      // LFO: wobbles the filters for engine "load" feel
      const lfo = ctx.createOscillator();
      lfo.type = 'sine';
      lfo.frequency.value = 4;

      const lfoGain = ctx.createGain();
      lfoGain.gain.value = 200;
      lfo.connect(lfoGain);
      lfoGain.connect(filter1.frequency);
      lfoGain.connect(filter2.frequency);

      // Route: osc -> filter -> gain -> master
      osc1.connect(filter1);
      filter1.connect(gain);
      osc2.connect(filter2);
      filter2.connect(gain);
      gain.connect(this.masterGain!);

      osc1.start();
      osc2.start();
      lfo.start();

      this.engineSound = {
        oscillators: [osc1, osc2],
        filters: [filter1, filter2],
        gain,
        lfo,
      };
    } catch (e) {
      // Audio non-critical
    }
  }

  stopEngine(): void {
    if (!this.engineSound) return;
    try {
      const s = this.engineSound;
      // Fade out then stop
      s.gain.gain.linearRampToValueAtTime(0.001, this.ctx!.currentTime + 0.3);
      s.oscillators[0].stop(this.ctx!.currentTime + 0.3);
      s.oscillators[1].stop(this.ctx!.currentTime + 0.3);
      s.lfo.stop(this.ctx!.currentTime + 0.3);
      this.engineSound = null;
    } catch (e) {
      this.engineSound = null;
    }
  }

  // ---------------------------------------------------------------------------
  // TIRE SCREECH  (bandpass noise at 2000 Hz)
  // ---------------------------------------------------------------------------

  playTireScreech(position?: THREE.Vector3, intensity: number = 1): void {
    try {
      const ctx = this.ensureContext();
      const duration = 0.3 + intensity * 0.4; // 0.3-0.7s

      // Generate noise buffer
      const bufferSize = Math.floor(ctx.sampleRate * duration);
      const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        data[i] = (Math.random() * 2 - 1);
      }

      const source = ctx.createBufferSource();
      source.buffer = buffer;

      // Bandpass filter centered at 2000 Hz
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 2000;
      filter.Q.value = 5;

      const gain = ctx.createGain();
      const vol = Math.min(0.5, intensity * 0.15);
      gain.gain.setValueAtTime(vol, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);

      source.connect(filter);
      filter.connect(gain);
      this.applySpatial(gain, position, 40);
      source.start();
    } catch (e) {
      // Audio non-critical
    }
  }

  // ---------------------------------------------------------------------------
  // SIREN  (alternating 800/1000 Hz, square/saw, repeating)
  // ---------------------------------------------------------------------------

  playSiren(position?: THREE.Vector3): void {
    try {
      const ctx = this.ensureContext();

      // Phase 1: 0-0.5s square @ 800 Hz
      const osc1 = ctx.createOscillator();
      osc1.type = 'square';
      osc1.frequency.setValueAtTime(800, ctx.currentTime);
      osc1.frequency.linearRampToValueAtTime(1000, ctx.currentTime + 0.5);

      const gain1 = ctx.createGain();
      gain1.gain.setValueAtTime(0.2, ctx.currentTime);
      gain1.gain.linearRampToValueAtTime(0, ctx.currentTime + 0.5);

      // Phase 2: 0.5-1.0s saw @ 1000 Hz
      const osc2 = ctx.createOscillator();
      osc2.type = 'sawtooth';
      osc2.frequency.setValueAtTime(1000, ctx.currentTime + 0.5);
      osc2.frequency.linearRampToValueAtTime(800, ctx.currentTime + 1.0);

      const gain2 = ctx.createGain();
      gain2.gain.setValueAtTime(0, ctx.currentTime);
      gain2.gain.linearRampToValueAtTime(0.2, ctx.currentTime + 0.5);
      gain2.gain.linearRampToValueAtTime(0, ctx.currentTime + 1.0);

      // Phase 3: 1.0-1.5s square @ 800 Hz again
      const osc3 = ctx.createOscillator();
      osc3.type = 'square';
      osc3.frequency.setValueAtTime(800, ctx.currentTime + 1.0);
      osc3.frequency.linearRampToValueAtTime(1000, ctx.currentTime + 1.5);

      const gain3 = ctx.createGain();
      gain3.gain.setValueAtTime(0, ctx.currentTime);
      gain3.gain.linearRampToValueAtTime(0.2, ctx.currentTime + 1.0);
      gain3.gain.linearRampToValueAtTime(0, ctx.currentTime + 1.5);

      // Connect all
      osc1.connect(gain1);
      this.applySpatial(gain1, position, 60);
      osc1.start();
      osc1.stop(ctx.currentTime + 0.5);

      osc2.connect(gain2);
      this.applySpatial(gain2, position, 60);
      osc2.start(ctx.currentTime + 0.5);
      osc2.stop(ctx.currentTime + 1.0);

      osc3.connect(gain3);
      this.applySpatial(gain3, position, 60);
      osc3.start(ctx.currentTime + 1.0);
      osc3.stop(ctx.currentTime + 1.5);
    } catch (e) {
      // Audio non-critical
    }
  }

  // ---------------------------------------------------------------------------
  // GUNSHOT  (noise burst, 0.1s, lowpass filter)
  // ---------------------------------------------------------------------------

  playGunshot(position?: THREE.Vector3, type: string = 'pistol'): void {
    try {
      const ctx = this.ensureContext();
      const duration = type === 'shotgun' ? 0.15 : 0.1;

      // Generate noise burst with exponential decay
      const bufferSize = Math.floor(ctx.sampleRate * duration);
      const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.1));
      }

      const source = ctx.createBufferSource();
      source.buffer = buffer;

      // Lowpass filter: higher for pistol, lower for shotgun (boom)
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = type === 'shotgun' ? 2000 : 4000;

      const gain = ctx.createGain();
      const vol = type === 'shotgun' ? 0.8 : 0.4;
      gain.gain.setValueAtTime(vol, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);

      source.connect(filter);
      filter.connect(gain);
      this.applySpatial(gain, position, 80);
      source.start();
      source.stop(ctx.currentTime + duration);
    } catch (e) {
      // Audio non-critical
    }
  }

  playCollision(position?: THREE.Vector3, intensity: number = 1): void {
    try {
      const ctx = this.ensureContext();
      const duration = 0.4;

      // Sine wave at 80 Hz for the "thud"
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(80, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(40, ctx.currentTime + duration);

      const gain = ctx.createGain();
      const vol = Math.min(0.6, intensity * 0.3);
      gain.gain.setValueAtTime(vol, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);

      osc.connect(gain);
      this.applySpatial(gain, position, 60);
      osc.start();
      osc.stop(ctx.currentTime + duration);
    } catch (e) {
      // Audio non-critical
    }
  }

  playHorn(position?: THREE.Vector3): void {
    try {
      const ctx = this.ensureContext();

      // Square wave at 400 Hz
      const osc = ctx.createOscillator();
      osc.type = 'square';
      osc.frequency.setValueAtTime(400, ctx.currentTime);
      // Slight pitch rise for realism
      osc.frequency.linearRampToValueAtTime(420, ctx.currentTime + 0.05);

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.3, ctx.currentTime);
      gain.gain.setValueAtTime(0.25, ctx.currentTime + 0.05);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.5);

      osc.connect(gain);
      this.applySpatial(gain, position, 50);
      osc.start();
      osc.stop(ctx.currentTime + 0.5);
    } catch (e) {
      // Audio non-critical
    }
  }

  // ---------------------------------------------------------------------------
  // MISSION JINGLE  (ascending C-E-G-C arpeggio)
  // ---------------------------------------------------------------------------

  playMissionJingle(): void {
    try {
      const ctx = this.ensureContext();

      // C4, E4, G4, C5 in Hz
      const notes = [261.63, 329.63, 392.00, 523.25];
      const noteDuration = 0.15;
      const vol = 0.12;

      notes.forEach((freq, i) => {
        const osc = ctx.createOscillator();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, ctx.currentTime + i * noteDuration);

        const gain = ctx.createGain();
        gain.gain.setValueAtTime(0, ctx.currentTime + i * noteDuration);
        gain.gain.linearRampToValueAtTime(vol, ctx.currentTime + i * noteDuration + 0.02);
        gain.gain.setValueAtTime(vol, ctx.currentTime + i * noteDuration + noteDuration - 0.05);
        gain.gain.linearRampToValueAtTime(0, ctx.currentTime + (i + 1) * noteDuration);

        osc.connect(gain);
        gain.connect(this.masterGain!);
        osc.start(ctx.currentTime + i * noteDuration);
        osc.stop(ctx.currentTime + (i + 1) * noteDuration + 0.1);
      });
    } catch (e) {
      // Audio non-critical
    }
  }

  getContext(): AudioContext | null {
    return this.ctx;
  }

  setMasterVolume(v: number): void {
    if (this.masterGain) {
      this.masterGain.gain.value = Math.max(0, Math.min(1, v));
    }
  }
}
