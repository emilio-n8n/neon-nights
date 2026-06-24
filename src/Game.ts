import * as THREE from 'three';
import { EventBus, Events } from './core/EventBus';
import { Time } from './core/Time';
import { InputManager } from './core/InputManager';

// Game systems
import { Renderer } from './rendering/Renderer';
import { Lighting } from './rendering/Lighting';
import { CameraController } from './rendering/CameraController';
import { CityGenerator } from './world/CityGenerator';
import { PhysicsWorld } from './physics/PhysicsWorld';
import { PlayerController } from './controllers/PlayerController';
import { VehicleController } from './controllers/VehicleController';
import { PedestrianAI } from './ai/PedestrianAI';
import { TrafficAI } from './ai/TrafficAI';
import { PoliceAI } from './ai/PoliceAI';
import { WantedSystem } from './systems/WantedSystem';
import { WeaponSystem } from './systems/WeaponSystem';
import { CombatSystem } from './systems/CombatSystem';
import { MissionSystem } from './systems/MissionSystem';
import { AudioEngine } from './systems/AudioEngine';
import { ParticleSystem } from './rendering/ParticleSystem';

// UI
import { HUD } from './ui/HUD';
import { MiniMap } from './ui/MiniMap';
import { ControlHints } from './ui/ControlHints';
import { TitleScreen } from './ui/TitleScreen';
import { GameOverScreen } from './ui/GameOverScreen';

// State
import { GameStateType, GameStateData, createDefaultGameState } from './core/GameState';

export class Game {
  readonly eventBus: EventBus;
  readonly time: Time;
  readonly input: InputManager;
  readonly renderer: Renderer;
  readonly lighting: Lighting;
  readonly camera: CameraController;
  readonly city: CityGenerator;
  readonly physics: PhysicsWorld;
  readonly player: PlayerController;
  readonly vehicles: VehicleController;
  readonly pedestrians: PedestrianAI;
  readonly traffic: TrafficAI;
  readonly police: PoliceAI;
  readonly wanted: WantedSystem;
  readonly weapons: WeaponSystem;
  readonly combat: CombatSystem;
  readonly missions: MissionSystem;
  readonly audio: AudioEngine;
  readonly particles: ParticleSystem;
  readonly hud: HUD;
  readonly miniMap: MiniMap;
  readonly controlHints: ControlHints;
  readonly titleScreen: TitleScreen;
  readonly gameOverScreen: GameOverScreen;

  private weaponPickups: { mesh: THREE.Object3D; type: string; collected: boolean }[] = [];

  state: GameStateType = GameStateType.TITLE;
  gameData: GameStateData = createDefaultGameState();
  private gameOverTimer = 0;
  readonly score: number = 0;

  constructor(canvas: HTMLCanvasElement) {
    this.eventBus = new EventBus();
    this.time = new Time();
    this.input = new InputManager(true); // AZERTY mode
    this.renderer = new Renderer(canvas);
    this.lighting = new Lighting(this.renderer.scene);
    this.camera = new CameraController(this.renderer.camera, this.eventBus);
    this.city = new CityGenerator(this.renderer.scene);
    this.physics = new PhysicsWorld();
    this.player = new PlayerController(this.input, this.eventBus, this.physics, this.renderer.scene);
    this.vehicles = new VehicleController(this.input, this.eventBus, this.physics, this.renderer.scene);
    this.pedestrians = new PedestrianAI(this.input, this.eventBus, this.physics, this.renderer.scene, this.city);
    this.traffic = new TrafficAI(this.eventBus, this.physics, this.renderer.scene, this.city);
    this.police = new PoliceAI(this.eventBus, this.physics, this.renderer.scene, this.city);
    this.wanted = new WantedSystem(this.eventBus);
    this.weapons = new WeaponSystem(this.input, this.eventBus, this.physics, this.renderer.scene, this.camera);
    this.combat = new CombatSystem(this.eventBus, this.physics);
    this.missions = new MissionSystem(this.eventBus, this.renderer.scene, this.city, this.player, this.vehicles);
    this.audio = new AudioEngine(this.eventBus);
    this.particles = new ParticleSystem(this.renderer.scene, this.eventBus);
    this.hud = new HUD(this.eventBus);
    this.miniMap = new MiniMap(this.eventBus, this.city);
    this.controlHints = new ControlHints(this.input, this.eventBus);
    this.titleScreen = new TitleScreen();
    this.gameOverScreen = new GameOverScreen(this.eventBus);

    this.setupEvents();
    this.input.requestPointerLock(canvas);
  }

  private setupEvents(): void {
    this.eventBus.on(Events.PLAYER_KILLED, () => {
      this.gameData.score = this.gameData.money;
      this.setState(GameStateType.GAME_OVER);
    });

    this.eventBus.on(Events.GAME_STATE_CHANGED, (state: GameStateType) => {
      this.state = state;
    });

    this.eventBus.on(Events.PLAYER_EXIT_VEHICLE, (data: any) => {
      if (data.position) {
        this.player.setInVehicle(false, data.position);
      }
    });

    this.eventBus.on(Events.PLAYER_STEAL_VEHICLE, () => {
      this.player.setInVehicle(true);
    });

    this.eventBus.on(Events.HEALTH_CHANGED, (data: any) => {
      this.gameData.health = data.health;
    });
  }

  private setState(state: GameStateType): void {
    this.state = state;
    this.eventBus.emit(Events.GAME_STATE_CHANGED, state);
  }

  start(): void {
    this.city.generate(12, 12);
    this.player.spawn(this.city.getSpawnPoint());
    this.traffic.spawnTraffic();
    this.pedestrians.spawnPedestrians(60);
    this.missions.placeMissions();
    this.createWeaponPickups();

    // Start title screen
    this.titleScreen.show(() => {
      this.setState(GameStateType.PLAYING);
      this.titleScreen.hide();
      this.input.requestPointerLock(this.renderer.canvas);
    });
  }

  update(timestamp: number): void {
    this.time.update(timestamp);
    const dt = this.time.deltaTime;

    if (this.state === GameStateType.TITLE) {
      this.titleScreen.update(dt);
      this.renderer.render();
      return;
    }

    if (this.state === GameStateType.GAME_OVER) {
      this.gameOverTimer += dt;
      this.gameOverScreen.show(this.gameData.score, () => {
        this.restart();
      });
      this.renderer.render();
      return;
    }

    // -- PLAYING state --

    // Step physics
    if (this.time.shouldStepPhysics()) {
      this.physics.step(this.time.fixedTimeStep);
    }

    // Update systems in order
    this.player.update(dt);

    // Sync player position to vehicle controller for entry detection
    this.vehicles.playerPos.copy(this.player.position);

    this.vehicles.update(dt);

    // Feed data to sub-systems
    this.police.updatePlayerPosition(this.player.position);
    this.combat.setNPCs(this.pedestrians.pedestrians);
    this.combat.setVehicles(this.vehicles.vehicles.concat(this.police.getPoliceVehicles()));
    this.combat.setBullets(this.weapons.getBullets());

    this.camera.update(dt, this.player, this.vehicles);
    this.pedestrians.update(dt);
    this.traffic.update(dt);
    this.police.update(dt);
    this.wanted.update(dt);
    this.weapons.update(dt);
    this.combat.update(dt);

    // Check weapon pickups
    this.checkWeaponPickups();

    this.missions.update(dt);
    this.audio.update(dt, this.camera.position);
    this.particles.update(dt);

    // Sync game data for HUD
    this.gameData.health = this.player.player.health;
    this.gameData.wantedLevel = this.wanted.wantedLevel;
    this.gameData.currentWeapon = this.player.player.currentWeapon;
    this.gameData.isDriving = this.vehicles.isOccupied;
    this.gameData.money = this.missions.getMoney();

    // UI
    this.hud.update(this.gameData);
    this.miniMap.update(this.player, this.vehicles, this.wanted, this.missions);
    if (this.wanted.wantedLevel > 0) {
      this.miniMap.setPolicePositions(this.police.getPolicePositions());
    }
    this.controlHints.update(this.player, this.vehicles);

    // Render
    this.lighting.update(dt);
    this.renderer.render();

    // Cleanup input after frame
    this.input.update();
  }

  private createWeaponPickups(): void {
    const positions = [new THREE.Vector3(-150, 0, -100), new THREE.Vector3(200, 0, 150)];
    const types = ['pistol', 'shotgun'];
    for (let i = 0; i < positions.length; i++) {
      const group = new THREE.Group();
      const glowMat = new THREE.MeshStandardMaterial({
        color: types[i % 2] === 'pistol' ? 0xffaa00 : 0xff4400,
        emissive: types[i % 2] === 'pistol' ? 0xffaa00 : 0xff4400,
        emissiveIntensity: 0.5,
        transparent: true, opacity: 0.8,
      });
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.6, 0.1, 8), glowMat);
      base.position.y = 0.05;
      group.add(base);
      const weaponMat = new THREE.MeshStandardMaterial({ color: 0x333333, metalness: 0.8 });
      const box = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.1, 0.4), weaponMat);
      box.position.set(0, 0.3, 0);
      box.rotation.x = -0.3;
      group.add(box);
      group.position.copy(positions[i]);
      this.renderer.scene.add(group);
      this.weaponPickups.push({ mesh: group, type: types[i % 2], collected: false });
    }
  }

  private checkWeaponPickups(): void {
    const playerPos = this.player.position;
    for (const pickup of this.weaponPickups) {
      if (pickup.collected) continue;
      if (playerPos.distanceTo(pickup.mesh.position) < 2) {
        pickup.collected = true;
        this.weapons.pickupWeapon(pickup.type);
        this.player.player.equipWeapon(pickup.type);
        this.renderer.scene.remove(pickup.mesh);
      }
    }
  }

  restart(): void {
    // Clean up old scene objects
    this.city.clear();
    this.player.despawn();
    this.vehicles.clear();
    this.pedestrians.clear();
    this.traffic.clear();
    this.police.clear();
    this.missions.clear();
    this.particles.clear();

    // Reset state
    this.gameData = createDefaultGameState();
    this.gameOverTimer = 0;
    this.wanted.reset();
    this.combat.reset();
    this.weapons.reset();
    this.hud.reset();

    // Regenerate
    this.city.generate(12, 12);
    this.player.spawn(this.city.getSpawnPoint());
    this.traffic.spawnTraffic();
    this.pedestrians.spawnPedestrians(60);
    this.missions.placeMissions();

    this.setState(GameStateType.PLAYING);
    this.gameOverScreen.hide();
    this.input.requestPointerLock(this.renderer.canvas);
  }
}
