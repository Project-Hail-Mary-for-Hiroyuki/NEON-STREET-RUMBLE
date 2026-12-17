import * as THREE from 'three';

interface Spark {
  mesh: THREE.Mesh;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
}

interface ShockRing {
  mesh: THREE.Mesh;
  life: number;
  maxLife: number;
  maxScale: number;
}

interface Ghost {
  mesh: THREE.Group;
  life: number;
  maxLife: number;
}

export interface FloatingCallout {
  id: number;
  text: string;
  color: string;
  worldPos: THREE.Vector3;
  life: number;
  maxLife: number;
  big?: boolean;
}

export class VfxManager {
  public readonly group = new THREE.Group();
  private sparks: Spark[] = [];
  private rings: ShockRing[] = [];
  private ghosts: Ghost[] = [];
  public callouts: FloatingCallout[] = [];
  private nextCalloutId = 1;
  private flashLight: THREE.PointLight;
  private sparkGeom = new THREE.BoxGeometry(0.1, 0.1, 0.1);

  constructor() {
    this.flashLight = new THREE.PointLight(0x00f0ff, 0, 14, 1.5);
    this.group.add(this.flashLight);
  }

  public spawnSparks(
    x: number,
    y: number,
    z: number,
    color: number,
    count = 14,
    speed = 8
  ) {
    for (let i = 0; i < count; i++) {
      const m = new THREE.Mesh(
        this.sparkGeom,
        new THREE.MeshBasicMaterial({
          color,
          transparent: true,
          opacity: 1,
          blending: THREE.AdditiveBlending,
        })
      );
      m.position.set(x, y, z);
      const angle = Math.random() * Math.PI * 2;
      const elev = (Math.random() - 0.2) * Math.PI;
      const spd = speed * (0.4 + Math.random() * 0.9);
      this.group.add(m);
      this.sparks.push({
        mesh: m,
        vx: Math.cos(angle) * Math.cos(elev) * spd,
        vy: Math.sin(elev) * spd + 2.5,
        vz: Math.sin(angle) * Math.cos(elev) * spd,
        life: 0.28 + Math.random() * 0.25,
        maxLife: 0.53,
      });
    }
    // Flash dynamic neon light on impact
    this.flashLight.color.setHex(color);
    this.flashLight.position.set(x, Math.max(0.8, y), z + 0.5);
    this.flashLight.intensity = 18;
  }

  public spawnRing(
    x: number,
    y: number,
    z: number,
    color: number,
    maxScale = 2.6,
    horizontal = false
  ) {
    const mesh = new THREE.Mesh(
      new THREE.RingGeometry(0.35, 0.52, 24),
      new THREE.MeshBasicMaterial({
        color,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.95,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    mesh.position.set(x, y, z);
    if (horizontal) mesh.rotation.x = -Math.PI * 0.5;
    this.group.add(mesh);
    this.rings.push({ mesh, life: 0.3, maxLife: 0.3, maxScale });
  }

  public spawnGhost(x: number, y: number, z: number, facing: number, color: number, scale = 1) {
    const g = new THREE.Group();
    const mat = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.42,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.45 * scale, 0.75 * scale, 0.28 * scale), mat);
    torso.position.y = 1.2 * scale;
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.3 * scale, 0.3 * scale, 0.3 * scale), mat);
    head.position.y = 1.78 * scale;
    const legs = new THREE.Mesh(new THREE.BoxGeometry(0.36 * scale, 0.8 * scale, 0.26 * scale), mat);
    legs.position.y = 0.45 * scale;
    g.add(torso, head, legs);
    g.position.set(x, y, z);
    g.rotation.y = facing >= 0 ? 0 : Math.PI;
    this.group.add(g);
    this.ghosts.push({ mesh: g, life: 0.2, maxLife: 0.2 });
  }

  public spawnCallout(
    text: string,
    x: number,
    y: number,
    z: number,
    color = '#00f0ff',
    big = false
  ) {
    this.callouts.push({
      id: this.nextCalloutId++,
      text,
      color,
      worldPos: new THREE.Vector3(x + (Math.random() - 0.5) * 0.4, y, z),
      life: big ? 0.95 : 0.72,
      maxLife: big ? 0.95 : 0.72,
      big,
    });
    if (this.callouts.length > 24) this.callouts.shift();
  }

  public update(dt: number) {
    if (this.flashLight.intensity > 0) {
      this.flashLight.intensity = Math.max(0, this.flashLight.intensity - dt * 95);
    }

    for (let i = this.sparks.length - 1; i >= 0; i--) {
      const s = this.sparks[i];
      s.life -= dt;
      if (s.life <= 0) {
        this.group.remove(s.mesh);
        (s.mesh.material as THREE.Material).dispose();
        this.sparks.splice(i, 1);
        continue;
      }
      s.vy -= 18 * dt;
      s.mesh.position.x += s.vx * dt;
      s.mesh.position.y = Math.max(0.05, s.mesh.position.y + s.vy * dt);
      s.mesh.position.z += s.vz * dt;
      s.mesh.rotation.x += dt * 10;
      s.mesh.rotation.y += dt * 8;
      const ratio = s.life / s.maxLife;
      s.mesh.scale.setScalar(ratio);
      (s.mesh.material as THREE.MeshBasicMaterial).opacity = ratio;
    }

    for (let i = this.rings.length - 1; i >= 0; i--) {
      const r = this.rings[i];
      r.life -= dt;
      if (r.life <= 0) {
        this.group.remove(r.mesh);
        r.mesh.geometry.dispose();
        (r.mesh.material as THREE.Material).dispose();
        this.rings.splice(i, 1);
        continue;
      }
      const p = 1 - r.life / r.maxLife;
      r.mesh.scale.setScalar(0.5 + p * r.maxScale);
      (r.mesh.material as THREE.MeshBasicMaterial).opacity = (1 - p) * 0.95;
    }

    for (let i = this.ghosts.length - 1; i >= 0; i--) {
      const g = this.ghosts[i];
      g.life -= dt;
      if (g.life <= 0) {
        this.group.remove(g.mesh);
        this.ghosts.splice(i, 1);
        continue;
      }
      const alpha = (g.life / g.maxLife) * 0.42;
      g.mesh.traverse((child) => {
        if (child instanceof THREE.Mesh) {
          (child.material as THREE.MeshBasicMaterial).opacity = alpha;
        }
      });
    }

    for (let i = this.callouts.length - 1; i >= 0; i--) {
      const c = this.callouts[i];
      c.life -= dt;
      c.worldPos.y += dt * 1.4;
      if (c.life <= 0) this.callouts.splice(i, 1);
    }
  }

  public clear() {
    for (const s of this.sparks) this.group.remove(s.mesh);
    for (const r of this.rings) this.group.remove(r.mesh);
    for (const g of this.ghosts) this.group.remove(g.mesh);
    this.sparks = [];
    this.rings = [];
    this.ghosts = [];
    this.callouts = [];
    this.flashLight.intensity = 0;
  }
}
