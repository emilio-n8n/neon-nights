import * as THREE from 'three';
import { RoadNetwork } from './RoadNetwork';
import { Buildings } from './Buildings';
import { Props } from './Props';
import { Park } from './Park';
import { Waterfront } from './Waterfront';

export class CityGenerator {
  readonly roadNetwork: RoadNetwork;
  private buildings: Buildings;
  private props: Props;
  private park: Park;
  private waterfront: Waterfront;
  private scene: THREE.Scene;
  private _generated = false;

  constructor(scene: THREE.Scene) {
    this.scene = scene;
    this.roadNetwork = new RoadNetwork();
    this.buildings = new Buildings(scene);
    this.props = new Props(scene);
    this.park = new Park(scene);
    this.waterfront = new Waterfront(scene);
  }

  generate(gridX: number, gridZ: number): void {
    this.clear();

    this.roadNetwork.generate(gridX, gridZ);
    this.buildings.generate(this.roadNetwork.blocks);
    this.props.generate(this.roadNetwork);
    this.park.generate(this.roadNetwork);
    this.waterfront.generate();

    this.createRoadMeshes();
    this.createSidewalkMeshes();

    this._generated = true;
  }

  private createRoadMeshes(): void {
    const roadMat = new THREE.MeshStandardMaterial({
      color: 0x333333,
      roughness: 0.9,
    });
    for (const seg of this.roadNetwork.roadSegments) {
      const dx = seg.end.x - seg.start.x;
      const dz = seg.end.z - seg.start.z;
      const len = Math.sqrt(dx * dx + dz * dz);
      const angle = Math.atan2(dx, dz);
      const road = new THREE.Mesh(new THREE.PlaneGeometry(len, seg.width), roadMat);
      road.rotation.x = -Math.PI / 2;
      road.rotation.z = angle;
      road.position.set(
        (seg.start.x + seg.end.x) / 2,
        -0.1,
        (seg.start.z + seg.end.z) / 2
      );
      road.receiveShadow = true;
      this.scene.add(road);
    }

    // Road markings (center line)
    const lineMat = new THREE.MeshBasicMaterial({
      color: 0xcccc44,
      transparent: true,
      opacity: 0.6,
    });
    for (const seg of this.roadNetwork.roadSegments) {
      const dx = seg.end.x - seg.start.x;
      const dz = seg.end.z - seg.start.z;
      const len = Math.sqrt(dx * dx + dz * dz);
      const angle = Math.atan2(dx, dz);

      // Dashed center line
      const dashCount = Math.floor(len / 4);
      for (let i = 0; i < dashCount; i++) {
        if (i % 2 === 0) continue; // skip every other to make dashes
        const t = (i + 0.5) / dashCount;
        const cx = seg.start.x + dx * t;
        const cz = seg.start.z + dz * t;
        const dash = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.15), lineMat);
        dash.rotation.x = -Math.PI / 2;
        dash.rotation.z = angle;
        dash.position.set(cx, 0.01, cz);
        this.scene.add(dash);
      }
    }
  }

  private createSidewalkMeshes(): void {
    const sidewalkMat = new THREE.MeshStandardMaterial({
      color: 0x888888,
      roughness: 0.8,
    });
    for (const sw of this.roadNetwork.sidewalks) {
      const dx = sw.end.x - sw.start.x;
      const dz = sw.end.z - sw.start.z;
      const len = Math.sqrt(dx * dx + dz * dz);
      if (len < 1) continue;
      const angle = Math.atan2(dx, dz);
      const side = new THREE.Mesh(
        new THREE.PlaneGeometry(len, 3),
        sidewalkMat
      );
      side.rotation.x = -Math.PI / 2;
      side.rotation.z = angle;
      side.position.set(
        (sw.start.x + sw.end.x) / 2,
        -0.05,
        (sw.start.z + sw.end.z) / 2
      );
      side.receiveShadow = true;
      this.scene.add(side);
    }
  }

  getSpawnPoint(): THREE.Vector3 {
    return this.roadNetwork.getSpawnPoint();
  }

  getRoadSegments() {
    return this.roadNetwork.roadSegments;
  }

  getIntersections() {
    return this.roadNetwork.intersections;
  }

  getBlocks() {
    return this.roadNetwork.blocks;
  }

  getRoadNetwork() {
    return this.roadNetwork;
  }

  update(dt: number): void {
    if (!this._generated) return;
    this.roadNetwork.updateTrafficLights(dt);
    this.waterfront.update(dt);
  }

  clear(): void {
    this.buildings.clear();
    this.props.clear();
    this.park.clear();
    this.waterfront.clear();
    this.roadNetwork.roadSegments = [];
    this.roadNetwork.intersections = [];
    this.roadNetwork.blocks = [];
    this.roadNetwork.sidewalks = [];
    this._generated = false;
  }
}
