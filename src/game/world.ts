import * as THREE from 'three';
import type { StageDef } from './types';
import {
  createBuildingWindowTexture,
  createHelipadTexture,
  createNeonSignTexture,
  createWetRoadTextures,
} from './textures';

interface HoverVehicle {
  mesh: THREE.Group;
  speed: number;
  minX: number;
  maxX: number;
}

export class StageWorld {
  public readonly group = new THREE.Group();
  private rainPoints: THREE.Points | null = null;
  private vehicles: HoverVehicle[] = [];
  private neonLights: THREE.PointLight[] = [];
  private lightningLight: THREE.DirectionalLight | null = null;
  private lightningTimer = 4;
  private currentTheme: StageDef['theme'] = 'alley';

  public build(stage: StageDef, scene: THREE.Scene, onThunder?: () => void) {
    this.clear();
    this.currentTheme = stage.theme;
    this.onThunder = onThunder;

    scene.background = new THREE.Color(stage.fogColor);
    scene.fog = new THREE.FogExp2(stage.fogColor, stage.theme === 'heliport' ? 0.02 : 0.026);

    // Base lighting
    const hemi = new THREE.HemisphereLight(stage.accentColor, 0x0b0818, 0.75);
    this.group.add(hemi);

    const dir = new THREE.DirectionalLight(0xe0f2fe, 0.9);
    dir.position.set(12, 22, 16);
    dir.castShadow = true;
    dir.shadow.mapSize.set(1024, 1024);
    this.group.add(dir);

    // Wet reflective road / platform
    const { map, roughnessMap } = createWetRoadTextures(stage.theme);
    const roadLen = stage.length + 34;
    const road = new THREE.Mesh(
      new THREE.PlaneGeometry(roadLen, 7.6),
      new THREE.MeshStandardMaterial({
        map,
        roughnessMap,
        roughness: 0.32,
        metalness: 0.45,
      })
    );
    road.rotation.x = -Math.PI * 0.5;
    road.position.set(stage.length * 0.5, 0, 0);
    road.receiveShadow = true;
    this.group.add(road);

    // Sidewalk curb along back edge
    const curb = new THREE.Mesh(
      new THREE.BoxGeometry(roadLen, 0.28, 1.4),
      new THREE.MeshStandardMaterial({ color: 0x181c2b, roughness: 0.6, metalness: 0.3 })
    );
    curb.position.set(stage.length * 0.5, 0.14, -4.1);
    this.group.add(curb);

    // Glowing neon curb trim
    const curbStrip = new THREE.Mesh(
      new THREE.BoxGeometry(roadLen, 0.06, 0.08),
      new THREE.MeshBasicMaterial({ color: stage.accentColor })
    );
    curbStrip.position.set(stage.length * 0.5, 0.28, -3.42);
    this.group.add(curbStrip);

    // Theme-specific architecture
    if (stage.theme === 'alley') {
      this.buildAlley(stage);
    } else if (stage.theme === 'metro') {
      this.buildMetro(stage);
    } else {
      this.buildHeliport(stage);
    }

    // Distant skyline silhouettes
    this.buildSkyline(stage);

    // Atmospheric rain streaks
    this.buildRain(stage);
  }

  private onThunder?: () => void;

  private buildAlley(stage: StageDef) {
    const signLabels = [
      { text: '電脳街', color: '#00f0ff', vert: true },
      { text: '龍門極', color: '#ff2a9d', vert: true },
      { text: 'ラーメン', color: '#facc15', vert: true },
      { text: 'NEON BAR', color: '#a855f7', vert: false },
      { text: '武道館', color: '#38f9d7', vert: true },
      { text: '夜光2099', color: '#ff3b30', vert: true },
      { text: 'CYBER', color: '#00f0ff', vert: false },
      { text: '影忍者', color: '#ff2a9d', vert: true },
    ];
    const winTex = createBuildingWindowTexture('#00f0ff');

    for (let x = -8; x <= stage.length + 14; x += 5.5) {
      const h = 8 + Math.random() * 11;
      const w = 4.6 + Math.random() * 1.2;
      const d = 4.5;
      const bldg = new THREE.Mesh(
        new THREE.BoxGeometry(w, h, d),
        new THREE.MeshStandardMaterial({
          map: winTex,
          color: 0x161a2e,
          emissive: 0x1b2442,
          emissiveMap: winTex,
          emissiveIntensity: 0.75,
          roughness: 0.5,
          metalness: 0.4,
        })
      );
      bldg.position.set(x, h * 0.5, -7.1);
      this.group.add(bldg);

      // Neon sign attached to facade
      const def = signLabels[Math.abs(Math.floor(x)) % signLabels.length];
      const tex = createNeonSignTexture(def.text, def.color, def.vert);
      const signMesh = new THREE.Mesh(
        new THREE.PlaneGeometry(def.vert ? 1.15 : 2.9, def.vert ? 2.75 : 1.05),
        new THREE.MeshBasicMaterial({ map: tex })
      );
      signMesh.position.set(
        x + (Math.random() - 0.5) * 1.4,
        def.vert ? 3.2 + Math.random() * 2.2 : 4.2 + Math.random() * 1.5,
        -4.65
      );
      this.group.add(signMesh);

      // Periodic neon street lights that reflect on the wet puddles!
      if (Math.floor(x) % 11 === 0) {
        const lightColor = x % 22 === 0 ? stage.accentColor : stage.secondaryColor;
        const pl = new THREE.PointLight(lightColor, 14, 15, 1.5);
        pl.position.set(x, 3.6, -2.8);
        this.group.add(pl);
        this.neonLights.push(pl);

        // Street lamp post
        const pole = new THREE.Mesh(
          new THREE.CylinderGeometry(0.08, 0.1, 4.4, 8),
          new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.8, roughness: 0.3 })
        );
        pole.position.set(x, 2.2, -3.55);
        this.group.add(pole);

        const bulb = new THREE.Mesh(
          new THREE.BoxGeometry(0.65, 0.12, 0.22),
          new THREE.MeshBasicMaterial({ color: lightColor })
        );
        bulb.position.set(x, 4.4, -3.2);
        this.group.add(bulb);
      }
    }

    // Flying background hover cars
    for (let i = 0; i < 4; i++) {
      const car = this.createHoverCar(i % 2 === 0 ? 0x00f0ff : 0xff2a9d);
      car.position.set(i * 14 - 8, 5.5 + (i % 3) * 1.8, -11 - (i % 2) * 4);
      this.group.add(car);
      this.vehicles.push({
        mesh: car,
        speed: (i % 2 === 0 ? 1 : -1) * (12 + i * 2.5),
        minX: -18,
        maxX: stage.length + 22,
      });
    }
  }

  private buildMetro(stage: StageDef) {
    // Tunnel ceiling & ribbed cyber arches
    const roof = new THREE.Mesh(
      new THREE.PlaneGeometry(stage.length + 34, 14),
      new THREE.MeshStandardMaterial({ color: 0x0a1220, roughness: 0.7, metalness: 0.5 })
    );
    roof.rotation.x = Math.PI * 0.5;
    roof.position.set(stage.length * 0.5, 6.8, -1);
    this.group.add(roof);

    for (let x = -8; x <= stage.length + 14; x += 6) {
      // Steel support pillar
      const pillar = new THREE.Mesh(
        new THREE.BoxGeometry(0.7, 6.8, 0.9),
        new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.7, roughness: 0.35 })
      );
      pillar.position.set(x, 3.4, -4.4);
      this.group.add(pillar);

      // Overhead glowing light bar
      const barColor = x % 12 === 0 ? stage.accentColor : stage.secondaryColor;
      const bar = new THREE.Mesh(
        new THREE.BoxGeometry(3.8, 0.14, 0.22),
        new THREE.MeshBasicMaterial({ color: barColor })
      );
      bar.position.set(x, 6.45, -1.5);
      this.group.add(bar);

      if (x % 12 === 0) {
        const pl = new THREE.PointLight(barColor, 14, 16, 1.5);
        pl.position.set(x, 5.2, -1.6);
        this.group.add(pl);
        this.neonLights.push(pl);
      }
    }

    // Back metro tunnel wall
    const wall = new THREE.Mesh(
      new THREE.PlaneGeometry(stage.length + 36, 7.2),
      new THREE.MeshStandardMaterial({ color: 0x0b1526, roughness: 0.5, metalness: 0.4 })
    );
    wall.position.set(stage.length * 0.5, 3.5, -7.8);
    this.group.add(wall);

    // Speeding cyber metro train in the background track
    const train = new THREE.Group();
    for (let c = 0; c < 4; c++) {
      const car = new THREE.Mesh(
        new THREE.BoxGeometry(5.6, 2.5, 2.2),
        new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.85, roughness: 0.2 })
      );
      car.position.x = c * 6.0;
      train.add(car);
      const stripe = new THREE.Mesh(
        new THREE.BoxGeometry(5.65, 0.18, 2.24),
        new THREE.MeshBasicMaterial({ color: 0x38f9d7 })
      );
      stripe.position.set(c * 6.0, 0.2, 0);
      train.add(stripe);
    }
    train.position.set(-25, 1.5, -6.1);
    this.group.add(train);
    this.vehicles.push({
      mesh: train,
      speed: 28,
      minX: -40,
      maxX: stage.length + 45,
    });
  }

  private buildHeliport(stage: StageDef) {
    // Safety railings with neon warning lights
    for (let x = -6; x <= stage.length + 12; x += 4) {
      const post = new THREE.Mesh(
        new THREE.BoxGeometry(0.14, 1.1, 0.14),
        new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.8, roughness: 0.3 })
      );
      post.position.set(x, 0.55, -3.7);
      this.group.add(post);

      const beaconColor = x % 8 === 0 ? 0xfacc15 : 0xff2a9d;
      const beacon = new THREE.Mesh(
        new THREE.SphereGeometry(0.12, 8, 8),
        new THREE.MeshBasicMaterial({ color: beaconColor })
      );
      beacon.position.set(x, 1.18, -3.7);
      this.group.add(beacon);

      if (x % 12 === 0) {
        const pl = new THREE.PointLight(beaconColor, 15, 17, 1.4);
        pl.position.set(x, 2.4, -2.5);
        this.group.add(pl);
        this.neonLights.push(pl);
      }
    }

    // Giant glowing H helipad decal at boss arena
    const padTex = createHelipadTexture();
    const pad = new THREE.Mesh(
      new THREE.PlaneGeometry(5.6, 5.6),
      new THREE.MeshBasicMaterial({
        map: padTex,
        transparent: true,
        opacity: 0.88,
        depthWrite: false,
      })
    );
    pad.rotation.x = -Math.PI * 0.5;
    pad.position.set(32, 0.03, 0);
    this.group.add(pad);

    // Storm lightning directional flash
    this.lightningLight = new THREE.DirectionalLight(0xc4b5fd, 0);
    this.lightningLight.position.set(-10, 30, -15);
    this.group.add(this.lightningLight);

    // Distant patrolling gunship / hover traffic
    for (let i = 0; i < 3; i++) {
      const car = this.createHoverCar(i === 0 ? 0xfacc15 : 0xff2a9d);
      car.position.set(i * 18, 2.5 + i * 2.2, -14 - i * 4);
      this.group.add(car);
      this.vehicles.push({
        mesh: car,
        speed: (i % 2 === 0 ? 1 : -1) * 14,
        minX: -20,
        maxX: stage.length + 25,
      });
    }
  }

  private buildSkyline(stage: StageDef) {
    const winTex = createBuildingWindowTexture(
      stage.theme === 'heliport' ? '#ff2a9d' : '#00f0ff'
    );
    const baseY = stage.theme === 'heliport' ? -14 : 0;
    for (let x = -22; x <= stage.length + 32; x += 7) {
      const h = 18 + Math.random() * 24;
      const w = 5.2 + Math.random() * 2.8;
      const tower = new THREE.Mesh(
        new THREE.BoxGeometry(w, h, 5),
        new THREE.MeshStandardMaterial({
          map: winTex,
          color: 0x0d1022,
          emissive: stage.accentColor,
          emissiveMap: winTex,
          emissiveIntensity: 0.42,
          roughness: 0.8,
        })
      );
      tower.position.set(x, baseY + h * 0.5, -20 - Math.random() * 14);
      this.group.add(tower);
    }
  }

  private buildRain(stage: StageDef) {
    const count = stage.theme === 'metro' ? 180 : 620;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      positions[i * 3] = Math.random() * (stage.length + 30) - 10;
      positions[i * 3 + 1] = Math.random() * 14;
      positions[i * 3 + 2] = Math.random() * 14 - 7;
    }
    const geom = new THREE.BufferGeometry();
    geom.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const mat = new THREE.PointsMaterial({
      color: stage.theme === 'metro' ? 0x38f9d7 : 0xbae6fd,
      size: stage.theme === 'metro' ? 0.08 : 0.11,
      transparent: true,
      opacity: stage.theme === 'metro' ? 0.35 : 0.6,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.rainPoints = new THREE.Points(geom, mat);
    this.group.add(this.rainPoints);
  }

  private createHoverCar(color: number): THREE.Group {
    const g = new THREE.Group();
    const hull = new THREE.Mesh(
      new THREE.BoxGeometry(2.1, 0.45, 0.9),
      new THREE.MeshStandardMaterial({ color: 0x111827, metalness: 0.8, roughness: 0.2 })
    );
    g.add(hull);
    const glow = new THREE.Mesh(
      new THREE.BoxGeometry(2.2, 0.14, 0.94),
      new THREE.MeshBasicMaterial({ color })
    );
    glow.position.y = -0.05;
    g.add(glow);
    return g;
  }

  public update(dt: number, time: number) {
    // Animate rain falling diagonally
    if (this.rainPoints) {
      const attr = this.rainPoints.geometry.getAttribute('position') as THREE.BufferAttribute;
      const arr = attr.array as Float32Array;
      const fallSpeed = this.currentTheme === 'metro' ? 1.8 : 19.0;
      const driftX = this.currentTheme === 'metro' ? 0.4 : -2.6;
      for (let i = 0; i < attr.count; i++) {
        arr[i * 3] += driftX * dt;
        arr[i * 3 + 1] -= fallSpeed * dt;
        if (arr[i * 3 + 1] < 0) {
          arr[i * 3 + 1] = 14;
          arr[i * 3] += 2.6;
        }
      }
      attr.needsUpdate = true;
    }

    // Animate hover traffic & metro train
    for (const v of this.vehicles) {
      v.mesh.position.x += v.speed * dt;
      if (v.speed > 0 && v.mesh.position.x > v.maxX) v.mesh.position.x = v.minX;
      if (v.speed < 0 && v.mesh.position.x < v.minX) v.mesh.position.x = v.maxX;
    }

    // Subtle neon flicker
    for (let i = 0; i < this.neonLights.length; i++) {
      this.neonLights[i].intensity = 13 + Math.sin(time * 5 + i * 2.1) * 1.8;
    }

    // Heliport storm lightning
    if (this.lightningLight) {
      if (this.lightningLight.intensity > 0) {
        this.lightningLight.intensity = Math.max(0, this.lightningLight.intensity - dt * 24);
      }
      this.lightningTimer -= dt;
      if (this.lightningTimer <= 0) {
        this.lightningTimer = 4.5 + Math.random() * 6;
        this.lightningLight.intensity = 9.0;
        this.onThunder?.();
      }
    }
  }

  public clear() {
    while (this.group.children.length > 0) {
      this.group.remove(this.group.children[0]);
    }
    this.rainPoints = null;
    this.vehicles = [];
    this.neonLights = [];
    this.lightningLight = null;
  }
}
