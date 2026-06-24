import * as THREE from 'three';
import { Block } from './RoadNetwork';

const BUILDING_COLORS = ['#666677', '#778899', '#556677', '#887766', '#334455', '#99aabb', '#5c5c6e', '#7a8b8b', '#8a9ba8', '#6b7b8d'];

// Neon sign colors - bright emissive colors for signs on building faces
const NEON_COLORS = [0xff00ff, 0x00ffff, 0xffff00, 0xff0000, 0x00ff00, 0xff8800, 0x00ff88, 0xff4488, 0x88ff00, 0x0088ff];

// Window grid colors (lit windows at night)
const WINDOW_LIT_COLORS = [0xffddaa, 0xffcc88, 0x88ccff, 0xaaddff, 0xffeecc];

// Architecture style variants for variety
enum ArchStyle {
  STANDARD,
  STEPPED,
  TOWER,
  WEDGE,
  ARCADE,
}

export class Buildings {
  private scene: THREE.Scene;
  meshes: THREE.Object3D[] = [];
  private materials: Map<string, THREE.MeshStandardMaterial> = new Map();

  constructor(scene: THREE.Scene) {
    this.scene = scene;
  }

  generate(blocks: Block[]): void {
    for (const block of blocks) {
      if (block.isEmpty) continue;
      for (const fp of block.buildingFootprints) {
        this.createBuilding(block.cx + fp.x, block.cz + fp.z, fp.w, fp.d, fp.h);
      }
    }
  }

  private pickStyle(h: number): ArchStyle {
    const roll = Math.random();
    if (h > 60) {
      if (roll < 0.3) return ArchStyle.TOWER;
      if (roll < 0.55) return ArchStyle.STEPPED;
      if (roll < 0.75) return ArchStyle.WEDGE;
      return ArchStyle.STANDARD;
    }
    if (h > 35) {
      if (roll < 0.25) return ArchStyle.STEPPED;
      if (roll < 0.45) return ArchStyle.ARCADE;
      if (roll < 0.6) return ArchStyle.WEDGE;
      return ArchStyle.STANDARD;
    }
    if (roll < 0.2) return ArchStyle.ARCADE;
    return ArchStyle.STANDARD;
  }

  private createBuilding(cx: number, cz: number, w: number, d: number, h: number): THREE.Object3D {
    const color = BUILDING_COLORS[Math.floor(Math.random() * BUILDING_COLORS.length)];
    const style = this.pickStyle(h);
    // ---- STEPPED style: tiered setback tower ----
    if (style === ArchStyle.STEPPED) {
      return this.createSteppedBuilding(cx, cz, w, d, h, color);
    }
    // ---- TOWER style: tall central spire with lower base ----
    if (style === ArchStyle.TOWER) {
      return this.createTowerBuilding(cx, cz, w, d, h, color);
    }
    // ---- WEDGE style: triangular/angled top ----
    if (style === ArchStyle.WEDGE) {
      return this.createWedgeBuilding(cx, cz, w, d, h, color);
    }
    // ---- ARCADE style: open ground-floor arcade ----
    if (style === ArchStyle.ARCADE) {
      return this.createArcadeBuilding(cx, cz, w, d, h, color);
    }
    // ---- STANDARD style: rectangular block ----
    return this.createStandardBuilding(cx, cz, w, d, h, color);
  }

  /* ================ Standard rectangular building ================ */
  private createStandardBuilding(cx: number, cz: number, w: number, d: number, h: number, color: string): THREE.Object3D {
    const bodyMat = new THREE.MeshStandardMaterial({
      color: color,
      roughness: 0.7,
      metalness: 0.1,
    });
    const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), bodyMat);
    body.position.set(cx, h / 2, cz);
    body.castShadow = true;
    body.receiveShadow = true;
    this.scene.add(body);
    this.meshes.push(body);

    // Roof
    this.addRoof(cx, cz, w, d, h);

    // Windows on all faces
    this.addWindowGrid(cx, cz, w, d, h);

    // Secondary rooftop detail
    if (h > 30 && Math.random() > 0.5) {
      this.addRooftopDetail(cx, cz, w, d, h);
    }

    // Neon sign (30% chance)
    if (Math.random() > 0.7) {
      this.addNeonSign(cx, cz, w, d, h, false);
    }

    // Building number sign
    if (Math.random() > 0.8) {
      this.addBuildingNumber(cx, cz, w, d, h);
    }

    return body;
  }

  /* ================ Stepped (setback) building ================ */
  private createSteppedBuilding(cx: number, cz: number, w: number, d: number, h: number, color: string): THREE.Object3D {
    const steps = 3 + Math.floor(Math.random() * 3);
    const stepH = h / steps;
    const group = new THREE.Group();
    group.position.set(cx, 0, cz);
    this.scene.add(group);
    this.meshes.push(group);

    const baseColor = BUILDING_COLORS[Math.floor(Math.random() * BUILDING_COLORS.length)];
    for (let i = 0; i < steps; i++) {
      const sw = w * (1 - i * 0.12);
      const sd = d * (1 - i * 0.12);
      const sh = stepH * (i === steps - 1 ? stepH * 0.8 : stepH);
      const sy = i * stepH + sh / 2;

      const mat = new THREE.MeshStandardMaterial({
        color: i % 2 === 0 ? color : baseColor,
        roughness: 0.6 + i * 0.05,
        metalness: 0.15,
      });
      const box = new THREE.Mesh(new THREE.BoxGeometry(sw, sh, sd), mat);
      box.position.set(0, sy, 0);
      box.castShadow = true;
      box.receiveShadow = true;
      group.add(box);
      this.meshes.push(box);

      // Windows per setback tier
      this.addWindowGridToFace(cx, 0, cz, sw, sd, sy - sh / 2, sh, i);

      // Neon sign on middle tier
      if (i === Math.floor(steps / 2) && Math.random() > 0.5) {
        const neonColor = NEON_COLORS[Math.floor(Math.random() * NEON_COLORS.length)];
        const neonMat = new THREE.MeshStandardMaterial({
          color: neonColor,
          emissive: neonColor,
          emissiveIntensity: 1.5,
        });
        const sign = new THREE.Mesh(new THREE.PlaneGeometry(sw * 0.4, sh * 0.3), neonMat);
        sign.position.set(0, sy, -sd / 2 - 0.1);
        group.add(sign);
        this.meshes.push(sign);

        const sign2 = sign.clone();
        sign2.position.set(0, sy, sd / 2 + 0.1);
        sign2.rotation.y = Math.PI;
        group.add(sign2);
        this.meshes.push(sign2);
      }
    }

    // Top roof
    const topMat = new THREE.MeshStandardMaterial({ color: 0x444455, roughness: 0.9 });
    const roof = new THREE.Mesh(
      new THREE.BoxGeometry(w * (1 - (steps - 1) * 0.12) + 0.3, 0.3, d * (1 - (steps - 1) * 0.12) + 0.3),
      topMat
    );
    roof.position.set(0, h, 0);
    group.add(roof);
    this.meshes.push(roof);

    // Antenna on top
    if (h > 50 && Math.random() > 0.4) {
      const antMat = new THREE.MeshStandardMaterial({ color: 0xaaaaaa, metalness: 0.8, roughness: 0.3 });
      const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.15, 3), antMat);
      ant.position.set(0, h + 1.5, 0);
      group.add(ant);
      this.meshes.push(ant);

      const lightMat = new THREE.MeshStandardMaterial({
        color: 0xff0000,
        emissive: 0xff0000,
        emissiveIntensity: 0.8,
      });
      const light = new THREE.Mesh(new THREE.SphereGeometry(0.2), lightMat);
      light.position.set(0, h + 3, 0);
      group.add(light);
      this.meshes.push(light);
    }

    return group;
  }

  /* ================ Tower building (low base + tall tower) ================ */
  private createTowerBuilding(cx: number, cz: number, w: number, d: number, h: number, color: string): THREE.Object3D {
    const baseH = Math.max(8, h * 0.25);
    const towerH = h - baseH;
    const towerW = w * 0.45;
    const towerD = d * 0.45;

    const baseMat = new THREE.MeshStandardMaterial({ color: color, roughness: 0.8, metalness: 0.05 });
    const base = new THREE.Mesh(new THREE.BoxGeometry(w, baseH, d), baseMat);
    base.position.set(cx, baseH / 2, cz);
    base.castShadow = true;
    base.receiveShadow = true;
    this.scene.add(base);
    this.meshes.push(base);

    this.addWindowGridToFace(cx, 0, cz, w, d, 0, baseH, 0);

    // Tower spire
    const towerMat = new THREE.MeshStandardMaterial({
      color: '#aabbcc',
      roughness: 0.4,
      metalness: 0.4,
    });
    const tower = new THREE.Mesh(new THREE.BoxGeometry(towerW, towerH, towerD), towerMat);
    tower.position.set(cx, baseH + towerH / 2, cz);
    tower.castShadow = true;
    this.scene.add(tower);
    this.meshes.push(tower);

    this.addWindowGridToFace(cx, 0, cz, towerW, towerD, baseH, towerH, 1);

    // Crown / spire top
    const crownMat = new THREE.MeshStandardMaterial({
      color: 0xcccccc,
      metalness: 0.7,
      roughness: 0.2,
    });
    const crown = new THREE.Mesh(new THREE.ConeGeometry(towerW * 0.6, 2, 4), crownMat);
    crown.position.set(cx, h, cz);
    this.scene.add(crown);
    this.meshes.push(crown);

    // Neon sign on face of tower
    if (Math.random() > 0.3) {
      const neonColor = NEON_COLORS[Math.floor(Math.random() * NEON_COLORS.length)];
      const neonMat = new THREE.MeshStandardMaterial({
        color: neonColor,
        emissive: neonColor,
        emissiveIntensity: 2.0,
      });
      const sign = new THREE.Mesh(new THREE.PlaneGeometry(towerW * 0.6, towerH * 0.15), neonMat);
      sign.position.set(cx, baseH + towerH * 0.7, cz + towerD / 2 + 0.1);
      this.scene.add(sign);
      this.meshes.push(sign);

      const sign2 = sign.clone();
      sign2.position.set(cx, baseH + towerH * 0.7, cz - towerD / 2 - 0.1);
      sign2.rotation.y = Math.PI;
      this.scene.add(sign2);
      this.meshes.push(sign2);
    }

    return base;
  }

  /* ================ Wedge building ================ */
  private createWedgeBuilding(cx: number, cz: number, w: number, d: number, h: number, color: string): THREE.Object3D {
    const group = new THREE.Group();
    group.position.set(cx, 0, cz);
    this.scene.add(group);
    this.meshes.push(group);

    const baseMat = new THREE.MeshStandardMaterial({ color: color, roughness: 0.8, metalness: 0.1 });
    const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), baseMat);
    body.position.set(0, h / 2, 0);
    body.castShadow = true;
    body.receiveShadow = true;
    group.add(body);
    this.meshes.push(body);

    this.addWindowGridToFace(cx, 0, cz, w, d, 0, h, 0);

    // Angled top slice - create a wedge shape using a thin box rotated
    const wedgeMat = new THREE.MeshStandardMaterial({
      color: BUILDING_COLORS[Math.floor(Math.random() * BUILDING_COLORS.length)],
      roughness: 0.9,
      metalness: 0.05,
    });

    // Slanted roof
    const slantH = Math.min(6, h * 0.12);
    // Use a box and rotate for the angled roof effect
    const slantGeo = new THREE.BoxGeometry(w + 0.2, slantH, d + 0.2);
    const slant = new THREE.Mesh(slantGeo, wedgeMat);
    slant.position.set(0, h + slantH / 2, 0);
    slant.rotation.x = 0.15;
    slant.castShadow = true;
    group.add(slant);
    this.meshes.push(slant);

    // Neon sign on front face
    if (Math.random() > 0.4) {
      this.addNeonSign(cx, cz, w, d, h, true, group);
    }

    // Glowing strip along the top edge
    const stripColor = NEON_COLORS[Math.floor(Math.random() * NEON_COLORS.length)];
    const stripMat = new THREE.MeshStandardMaterial({
      color: stripColor,
      emissive: stripColor,
      emissiveIntensity: 1.2,
    });
    const strip = new THREE.Mesh(new THREE.BoxGeometry(w * 0.9, 0.15, 0.15), stripMat);
    strip.position.set(0, h + slantH, -d / 2 - 0.1);
    group.add(strip);
    this.meshes.push(strip);

    const strip2 = strip.clone();
    strip2.position.set(0, h + slantH, d / 2 + 0.1);
    group.add(strip2);
    this.meshes.push(strip2);

    return group;
  }

  /* ================ Arcade building ================ */
  private createArcadeBuilding(cx: number, cz: number, w: number, d: number, h: number, color: string): THREE.Object3D {
    const arcadeH = 4;
    const upperH = h - arcadeH;

    // Upper floors
    const upperMat = new THREE.MeshStandardMaterial({ color: color, roughness: 0.7, metalness: 0.1 });
    const upper = new THREE.Mesh(new THREE.BoxGeometry(w, upperH, d), upperMat);
    upper.position.set(cx, arcadeH + upperH / 2, cz);
    upper.castShadow = true;
    upper.receiveShadow = true;
    this.scene.add(upper);
    this.meshes.push(upper);

    this.addWindowGridToFace(cx, 0, cz, w, d, arcadeH, upperH, 0);

    // Columns at ground level
    const colMat = new THREE.MeshStandardMaterial({ color: 0x888899, roughness: 0.5, metalness: 0.3 });
    const numCols = Math.max(2, Math.floor(w / 4));
    const colSpacing = w / (numCols + 1);
    for (let i = 0; i < numCols; i++) {
      const xOff = -w / 2 + (i + 1) * colSpacing;
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.4, arcadeH), colMat);
      col.position.set(cx + xOff, arcadeH / 2, cz - d / 2 + 0.3);
      col.castShadow = true;
      this.scene.add(col);
      this.meshes.push(col);

      const colBack = col.clone();
      colBack.position.set(cx + xOff, arcadeH / 2, cz + d / 2 - 0.3);
      this.scene.add(colBack);
      this.meshes.push(colBack);

      // Columns on sides too
      if (i < Math.floor(d / 3)) {
        const zOff = -d / 2 + (i + 1) * (d / (Math.floor(d / 3) + 1));
        const colSide = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.4, arcadeH), colMat);
        colSide.position.set(cx - w / 2 + 0.3, arcadeH / 2, cz + zOff);
        this.scene.add(colSide);
        this.meshes.push(colSide);

        const colSide2 = colSide.clone();
        colSide2.position.set(cx + w / 2 - 0.3, arcadeH / 2, cz + zOff);
        this.scene.add(colSide2);
        this.meshes.push(colSide2);
      }
    }

    // Neon signs in arcade
    if (Math.random() > 0.3) {
      const neonColor = NEON_COLORS[Math.floor(Math.random() * NEON_COLORS.length)];
      const neonMat = new THREE.MeshStandardMaterial({
        color: neonColor,
        emissive: neonColor,
        emissiveIntensity: 1.8,
      });
      const sign = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.3, arcadeH * 0.5), neonMat);
      sign.position.set(cx, arcadeH / 2, cz - d / 2 - 0.1);
      this.scene.add(sign);
      this.meshes.push(sign);

      const sign2 = sign.clone();
      sign2.position.set(cx, arcadeH / 2, cz + d / 2 + 0.1);
      sign2.rotation.y = Math.PI;
      this.scene.add(sign2);
      this.meshes.push(sign2);
    }

    // Storefront awning
    if (Math.random() > 0.5) {
      const awningMat = new THREE.MeshStandardMaterial({
        color: 0xcc4444,
        roughness: 0.9,
      });
      const awning = new THREE.Mesh(new THREE.BoxGeometry(w * 0.9, 0.3, 1.2), awningMat);
      awning.position.set(cx, arcadeH, cz - d / 2 - 0.5);
      this.scene.add(awning);
      this.meshes.push(awning);
    }

    return upper;
  }

  /* ================ Roof helper ================ */
  private addRoof(cx: number, cz: number, w: number, d: number, h: number): void {
    if (Math.random() > 0.3) {
      const roofMat = new THREE.MeshStandardMaterial({ color: 0x444455, roughness: 0.9 });
      const roof = new THREE.Mesh(new THREE.BoxGeometry(w + 0.4, 0.3, d + 0.4), roofMat);
      roof.position.set(cx, h, cz);
      this.scene.add(roof);
      this.meshes.push(roof);
    } else {
      const roofMat = new THREE.MeshStandardMaterial({ color: 0x554444, roughness: 0.95 });
      const peakH = Math.min(4, w * 0.3);
      const roof = new THREE.Mesh(new THREE.ConeGeometry(Math.max(w, d) * 0.6, peakH, 4), roofMat);
      roof.position.set(cx, h + peakH / 2, cz);
      roof.rotation.y = Math.PI / 4;
      this.scene.add(roof);
      this.meshes.push(roof);
    }
  }

  /* ================ Window grid on all faces ================ */
  private addWindowGrid(cx: number, cz: number, w: number, d: number, h: number): void {
    const floors = Math.max(1, Math.floor((h - 2) / 3.2));
    const colsFront = Math.max(1, Math.floor(w / 2.8));
    if (colsFront > 0 && floors > 0) {
      for (let col = 0; col < colsFront; col++) {
        for (let row = 0; row < floors; row++) {
          const xOff = -w / 2 + (col + 0.5) * (w / (colsFront + 1));
          const yOff = 2.5 + row * 3.2 + Math.random() * 0.5;
          const litChance = 0.5 + (row / floors) * 0.3;
          if (Math.random() > litChance) continue;
          const litColor = WINDOW_LIT_COLORS[Math.floor(Math.random() * WINDOW_LIT_COLORS.length)];
          this.addWindowPane(cx + xOff, yOff, cz - d / 2 - 0.05, 0, litColor);
          this.addWindowPane(cx + xOff, yOff, cz + d / 2 + 0.05, Math.PI, litColor);
        }
      }
    }
    const colsSide = Math.max(1, Math.floor(d / 2.8));
    if (colsSide > 0 && floors > 0) {
      for (let col = 0; col < colsSide; col++) {
        for (let row = 0; row < floors; row++) {
          const zOff = -d / 2 + (col + 0.5) * (d / (colsSide + 1));
          const yOff = 2.5 + row * 3.2 + Math.random() * 0.5;
          const litChance = 0.5 + (row / floors) * 0.3;
          if (Math.random() > litChance) continue;
          const litColor = WINDOW_LIT_COLORS[Math.floor(Math.random() * WINDOW_LIT_COLORS.length)];
          this.addWindowPane(cx - w / 2 - 0.05, yOff, cz + zOff, -Math.PI / 2, litColor);
          this.addWindowPane(cx + w / 2 + 0.05, yOff, cz + zOff, Math.PI / 2, litColor);
        }
      }
    }
  }

  /* ================ Single window pane ================ */
  private addWindowPane(x: number, y: number, z: number, rotY: number, color: number): void {
    const intensity = 0.3 + Math.random() * 0.5;
    const mat = new THREE.MeshStandardMaterial({
      color: color,
      emissive: color,
      emissiveIntensity: intensity,
    });
    const ww = 0.5 + Math.random() * 0.3;
    const wh = 0.8 + Math.random() * 0.3;
    const win = new THREE.Mesh(new THREE.PlaneGeometry(ww, wh), mat);
    win.position.set(x, y, z);
    win.rotation.y = rotY;
    this.scene.add(win);
    this.meshes.push(win);
    if (ww > 0.6 && Math.random() > 0.5) {
      const frameMat = new THREE.MeshStandardMaterial({
        color: 0x222233,
        emissive: color,
        emissiveIntensity: intensity * 0.15,
      });
      const div = new THREE.Mesh(new THREE.PlaneGeometry(ww, 0.06), frameMat);
      div.position.set(x, y - wh * 0.2, z);
      div.rotation.y = rotY;
      this.scene.add(div);
      this.meshes.push(div);
    }
  }

  /* ================ Grid for section (stepped/tower) ================ */
  private addWindowGridToFace(
    cx: number, _cy: number, cz: number,
    w: number, d: number, baseY: number, sectionH: number, seed: number
  ): void {
    const floors = Math.max(1, Math.floor(sectionH / 3.2));
    const colsFront = Math.max(1, Math.floor(w / 2.8));
    for (let col = 0; col < colsFront; col++) {
      for (let row = 0; row < floors; row++) {
        const xOff = -w / 2 + (col + 0.5) * (w / (colsFront + 1));
        const yOff = baseY + 1.5 + row * 3.2 + Math.random() * 0.3;
        const litChance = 0.5 + (row / floors) * 0.3;
        if (Math.random() > litChance) continue;
        const litColor = WINDOW_LIT_COLORS[(seed + col + row) % WINDOW_LIT_COLORS.length];
        this.addWindowPane(cx + xOff, yOff, cz - d / 2 - 0.05, 0, litColor);
        this.addWindowPane(cx + xOff, yOff, cz + d / 2 + 0.05, Math.PI, litColor);
      }
    }
    const colsSide = Math.max(1, Math.floor(d / 2.8));
    for (let col = 0; col < colsSide; col++) {
      for (let row = 0; row < floors; row++) {
        const zOff = -d / 2 + (col + 0.5) * (d / (colsSide + 1));
        const yOff = baseY + 1.5 + row * 3.2 + Math.random() * 0.3;
        const litChance = 0.5 + (row / floors) * 0.3;
        if (Math.random() > litChance) continue;
        const litColor = WINDOW_LIT_COLORS[(seed + col + row + 2) % WINDOW_LIT_COLORS.length];
        this.addWindowPane(cx - w / 2 - 0.05, yOff, cz + zOff, -Math.PI / 2, litColor);
        this.addWindowPane(cx + w / 2 + 0.05, yOff, cz + zOff, Math.PI / 2, litColor);
      }
    }
  }

  /* ================ Neon sign on building face ================ */
  private addNeonSign(cx: number, cz: number, w: number, d: number, h: number, useGroup?: boolean, group?: THREE.Group): void {
    const neonColor = NEON_COLORS[Math.floor(Math.random() * NEON_COLORS.length)];
    const neonMat = new THREE.MeshStandardMaterial({
      color: neonColor,
      emissive: neonColor,
      emissiveIntensity: 1.5 + Math.random() * 1.5,
    });
    const signH = Math.min(3, h * 0.08);
    const signW = Math.min(w * 0.5, 6);
    let sign: THREE.Mesh;
    if (Math.random() > 0.3) {
      sign = new THREE.Mesh(new THREE.PlaneGeometry(signW, signH), neonMat);
    } else {
      sign = new THREE.Mesh(new THREE.CircleGeometry(signH * 0.5), neonMat);
    }
    const signY = 4 + Math.random() * (h - 8);
    const face = Math.floor(Math.random() * 4);
    if (useGroup && group) {
      if (face === 0) { sign.position.set(0, signY, -d / 2 - 0.1); }
      else if (face === 1) { sign.position.set(0, signY, d / 2 + 0.1); sign.rotation.y = Math.PI; }
      else if (face === 2) { sign.position.set(-w / 2 - 0.1, signY, 0); sign.rotation.y = -Math.PI / 2; }
      else { sign.position.set(w / 2 + 0.1, signY, 0); sign.rotation.y = Math.PI / 2; }
      group.add(sign);
    } else {
      if (face === 0) { sign.position.set(cx, signY, cz - d / 2 - 0.1); }
      else if (face === 1) { sign.position.set(cx, signY, cz + d / 2 + 0.1); sign.rotation.y = Math.PI; }
      else if (face === 2) { sign.position.set(cx - w / 2 - 0.1, signY, cz); sign.rotation.y = -Math.PI / 2; }
      else { sign.position.set(cx + w / 2 + 0.1, signY, cz); sign.rotation.y = Math.PI / 2; }
      this.scene.add(sign);
    }
    this.meshes.push(sign);
    // Glow aura
    const glowMat = new THREE.MeshStandardMaterial({
      color: neonColor,
      emissive: neonColor,
      emissiveIntensity: 0.5,
      transparent: true,
      opacity: 0.2,
    });
    const glow = new THREE.Mesh(new THREE.PlaneGeometry(signW * 1.4, signH * 1.4), glowMat);
    if (useGroup && group) {
      glow.position.copy(sign.position);
      glow.position.z = sign.position.z + (sign.position.z > 0 ? -0.05 : 0.05);
      glow.rotation.copy(sign.rotation);
      group.add(glow);
    } else {
      glow.position.copy(sign.position);
      glow.position.z += (sign.position.z > cz ? -0.05 : 0.05);
      glow.rotation.copy(sign.rotation);
      this.scene.add(glow);
    }
    this.meshes.push(glow);
  }

  /* ================ Building number / address sign ================ */
  private addBuildingNumber(cx: number, cz: number, w: number, d: number, h: number): void {
    const numMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0x444466,
      emissiveIntensity: 0.2,
    });
    const numSign = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.4), numMat);
    numSign.position.set(cx + w * 0.35, 2.5, cz - d / 2 - 0.06);
    this.scene.add(numSign);
    this.meshes.push(numSign);
  }

  /* ================ Rooftop detail ================ */
  private addRooftopDetail(cx: number, cz: number, w: number, d: number, h: number): void {
    if (Math.random() > 0.5) {
      const acMat = new THREE.MeshStandardMaterial({ color: 0x888888, metalness: 0.5, roughness: 0.4 });
      const ac = new THREE.Mesh(new THREE.BoxGeometry(w * 0.12, 0.6, d * 0.1), acMat);
      ac.position.set(cx + w * 0.3, h + 0.3, cz + d * 0.3);
      this.scene.add(ac);
      this.meshes.push(ac);
      const ventMat = new THREE.MeshStandardMaterial({ color: 0x666666 });
      const vent = new THREE.Mesh(new THREE.BoxGeometry(w * 0.08, 0.1, d * 0.08), ventMat);
      vent.position.set(cx + w * 0.3, h + 0.5, cz + d * 0.3);
      this.scene.add(vent);
      this.meshes.push(vent);
    }
    if (Math.random() > 0.6) {
      const antMat = new THREE.MeshStandardMaterial({ color: 0xaaaaaa, metalness: 0.7 });
      const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.1, 1.5 + Math.random() * 2), antMat);
      ant.position.set(cx - w * 0.25, h + 0.75 + Math.random() * 1, cz - d * 0.25);
      this.scene.add(ant);
      this.meshes.push(ant);
    }
    if (Math.random() > 0.85) {
      const panelMat = new THREE.MeshStandardMaterial({
        color: 0x224466,
        metalness: 0.3,
        roughness: 0.2,
        emissive: 0x112233,
        emissiveIntensity: 0.1,
      });
      const panel = new THREE.Mesh(new THREE.BoxGeometry(w * 0.25, 0.08, d * 0.15), panelMat);
      panel.position.set(cx - w * 0.2, h + 0.15, cz + d * 0.25);
      panel.rotation.y = 0.1;
      this.scene.add(panel);
      this.meshes.push(panel);
    }
  }

  /* ================ Clear all buildings ================ */
  clear(): void {
    for (const mesh of this.meshes) {
      if (mesh.parent) {
        mesh.parent.remove(mesh);
      } else {
        this.scene.remove(mesh);
      }
      if (mesh instanceof THREE.Mesh) {
        mesh.geometry.dispose();
        if (Array.isArray(mesh.material)) {
          mesh.material.forEach(m => m.dispose());
        } else {
          mesh.material.dispose();
        }
      }
    }
    this.meshes = [];
  }
}
