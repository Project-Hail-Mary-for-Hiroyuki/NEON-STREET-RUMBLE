import * as THREE from 'three';
import {
  PLAYER_ATTACKS,
  WORLD,
  type AttackDef,
  type AttackId,
  type EnemyKind,
  type PickupKind,
} from './types';
import {
  animateFighterRig,
  createFighterRig,
  createPickupMesh,
  createPropMesh,
  type FighterRig,
  type RigPose,
} from './models';

export class PlayerEntity {
  public x = 0;
  public y = 0;
  public z = 0;
  public vx = 0;
  public vy = 0;
  public vz = 0;
  public facing = 1;

  public hp = 120;
  public maxHp = 120;
  public overdrive = 35;
  public maxOverdrive = 100;
  public overclockTimer = 0;

  public attack: AttackDef | null = null;
  public attackTimer = 0;
  public comboStep = 0;
  public comboWindow = 0;
  public queuedAttack = false;
  public hitIds = new Set<number>();

  public parryTimer = 0;
  public parryCooldown = 0;
  public parryCounterWindow = 0;
  public dodgeTimer = 0;
  public invulnTimer = 0;
  public hurtTimer = 0;
  public flashTimer = 0;
  public ghostTimer = 0;

  public readonly rig: FighterRig;

  constructor() {
    this.rig = createFighterRig('player');
  }

  public resetForStage(keepStats: boolean) {
    this.x = 0;
    this.y = 0;
    this.z = 0;
    this.vx = 0;
    this.vy = 0;
    this.vz = 0;
    this.facing = 1;
    if (!keepStats) {
      this.hp = this.maxHp;
      this.overdrive = 35;
      this.overclockTimer = 0;
    } else {
      this.hp = Math.min(this.maxHp, this.hp + 35);
    }
    this.attack = null;
    this.attackTimer = 0;
    this.comboStep = 0;
    this.comboWindow = 0;
    this.queuedAttack = false;
    this.parryTimer = 0;
    this.parryCooldown = 0;
    this.parryCounterWindow = 0;
    this.dodgeTimer = 0;
    this.invulnTimer = 0.6;
    this.hurtTimer = 0;
    this.flashTimer = 0;
    this.hitIds.clear();
  }

  public get isGrounded() {
    return this.y <= 0.001;
  }

  public get isParrying() {
    return this.parryTimer > 0;
  }

  public get isInvulnerable() {
    return (
      this.invulnTimer > 0 ||
      this.dodgeTimer > 0.04 ||
      Boolean(this.attack?.invuln)
    );
  }

  public startAttack(id: AttackId): boolean {
    const def = PLAYER_ATTACKS[id];
    this.attack = def;
    this.attackTimer = 0;
    this.hitIds.clear();
    this.queuedAttack = false;
    this.parryTimer = 0;
    this.dodgeTimer = 0;
    if (id === 'uppercut') {
      this.vy = 7.4;
      this.vx = this.facing * 2.4;
    } else if (id === 'dashstrike') {
      this.vx = this.facing * (def.dashSpeed ?? 15.5);
    } else if (id === 'parry_counter') {
      this.parryCounterWindow = 0;
      this.vx = this.facing * 6.5;
    } else if (id === 'overdrive') {
      this.overdrive = 0;
      this.vx = 0;
      this.vz = 0;
    }
    return true;
  }

  public startParryOrDodge(moveX: number, moveZ: number): 'parry' | 'dodge' | null {
    if (this.parryCooldown > 0 || this.hurtTimer > 0 || this.attack?.id === 'overdrive') {
      return null;
    }
    // Cancel normal attacks into parry/dodge for responsive Sekiro-like feel!
    this.attack = null;
    this.attackTimer = 0;
    this.parryCooldown = 0.44;
    this.parryTimer = 0.24; // generous 240ms perfect parry window
    this.dodgeTimer = 0.26;
    const hasDir = Math.hypot(moveX, moveZ) > 0.25;
    if (hasDir) {
      this.vx = moveX * 11.5;
      this.vz = moveZ * 7.2;
      if (Math.abs(moveX) > 0.2) this.facing = moveX > 0 ? 1 : -1;
      return 'dodge';
    }
    this.vx = 0;
    this.vz = 0;
    return 'parry';
  }

  public syncRig(time: number) {
    this.rig.root.position.set(this.x, 0, this.z);
    let pose: RigPose = 'idle';
    let progress = 0;

    if (this.hp <= 0) {
      pose = 'down';
    } else if (this.hurtTimer > 0) {
      pose = 'hurt';
    } else if (this.attack) {
      pose = this.attack.id;
      progress = Math.min(1, this.attackTimer / this.attack.duration);
      const slashMat = this.rig.slashArc.material as THREE.MeshBasicMaterial;
      slashMat.color.setHex(this.overclockTimer > 0 ? 0xfacc15 : this.attack.color);
    } else if (this.parryTimer > 0) {
      pose = 'parry';
    } else if (!this.isGrounded) {
      pose = 'jump';
    } else if (Math.hypot(this.vx, this.vz) > 0.6) {
      pose = 'run';
    }

    animateFighterRig(this.rig, pose, progress, time, this.facing, this.y);

    // Hit / overclock emissive glow feedback
    for (const m of this.rig.flashMaterials) {
      if (this.flashTimer > 0) {
        m.emissive.setHex(0xffffff);
        m.emissiveIntensity = 1.6;
      } else if (this.parryTimer > 0) {
        m.emissive.setHex(0xfacc15);
        m.emissiveIntensity = 0.9;
      } else if (this.overclockTimer > 0) {
        m.emissive.setHex(0x00f0ff);
        m.emissiveIntensity = 0.45 + Math.sin(time * 16) * 0.2;
      } else {
        m.emissive.setHex(0x000000);
        m.emissiveIntensity = 0;
      }
    }
  }
}

let nextEnemyId = 1;

export class EnemyEntity {
  public readonly id = nextEnemyId++;
  public readonly kind: EnemyKind;
  public readonly name: string;
  public readonly isBoss: boolean;
  public readonly scoreValue: number;

  public x: number;
  public y = 0;
  public z: number;
  public vx = 0;
  public vy = 0;
  public vz = 0;
  public facing = -1;

  public hp: number;
  public maxHp: number;
  public stagger = 0;
  public maxStagger: number;
  public staggeredTimer = 0;

  public state: 'chase' | 'windup' | 'attack' | 'recover' | 'hurt' | 'stagger' | 'dead' = 'chase';
  public stateTimer = 0;
  public attackCooldown = 0.9;
  public attackHitDone = false;
  public attackKind: 'melee' | 'ranged' | 'slam' | 'dash' = 'melee';
  public phase2 = false;
  public flashTimer = 0;
  public deadTimer = 0;
  public hasShield: boolean;

  public readonly speed: number;
  public readonly damage: number;
  public readonly attackRangeX: number;
  public readonly rig: FighterRig;

  constructor(kind: EnemyKind, x: number, z: number, hpMult: number, dmgMult: number) {
    this.kind = kind;
    this.x = x;
    this.z = z;
    this.isBoss = kind.startsWith('boss_');
    this.hasShield = kind === 'shield';

    const stats: Record<
      EnemyKind,
      { name: string; hp: number; stagger: number; spd: number; dmg: number; range: number; score: number }
    > = {
      ninja: { name: 'CYBER NINJA', hp: 56, stagger: 45, spd: 4.5, dmg: 12, range: 1.75, score: 220 },
      robot: { name: 'CHROME ROBOT', hp: 110, stagger: 80, spd: 2.3, dmg: 20, range: 2.0, score: 400 },
      gunner: { name: 'NEON GUNNER', hp: 50, stagger: 40, spd: 3.4, dmg: 14, range: 6.5, score: 260 },
      shield: { name: 'RIOT SHIELD', hp: 88, stagger: 65, spd: 2.7, dmg: 15, range: 1.85, score: 340 },
      boss_shogun_ninja: {
        name: 'KAGE-MARU',
        hp: 340,
        stagger: 120,
        spd: 5.2,
        dmg: 22,
        range: 2.3,
        score: 2500,
      },
      boss_titan: {
        name: 'TITAN-X',
        hp: 460,
        stagger: 160,
        spd: 2.6,
        dmg: 28,
        range: 2.8,
        score: 3500,
      },
      boss_overlord: {
        name: 'SHOGUN ZERO',
        hp: 580,
        stagger: 170,
        spd: 4.9,
        dmg: 26,
        range: 2.7,
        score: 6000,
      },
    };

    const s = stats[kind];
    this.name = s.name;
    this.maxHp = Math.round(s.hp * hpMult);
    this.hp = this.maxHp;
    this.maxStagger = s.stagger;
    this.speed = s.spd;
    this.damage = Math.round(s.dmg * dmgMult);
    this.attackRangeX = s.range;
    this.scoreValue = s.score;
    this.attackCooldown = 0.6 + Math.random() * 0.7;

    this.rig = createFighterRig(kind);
    this.rig.root.position.set(x, 0, z);
  }

  public syncRig(time: number) {
    this.rig.root.position.set(this.x, 0, this.z);
    let pose: RigPose = 'idle';
    let progress = 0;

    if (this.state === 'dead') {
      pose = 'down';
    } else if (this.state === 'stagger') {
      pose = 'stagger';
    } else if (this.state === 'hurt') {
      pose = 'hurt';
    } else if (this.state === 'windup') {
      pose = 'enemy_windup';
    } else if (this.state === 'attack') {
      pose = this.attackKind === 'ranged' ? 'shoot' : 'enemy_attack';
      progress = Math.min(1, 1 - this.stateTimer / 0.35);
    } else if (Math.hypot(this.vx, this.vz) > 0.4) {
      pose = 'run';
    }

    animateFighterRig(this.rig, pose, progress, time, this.facing, this.y);

    // Bright red telegraph octahedron during attack windup so player can time PERFECT PARRY!
    const teleMat = this.rig.telegraph.material as THREE.MeshBasicMaterial;
    if (this.state === 'windup') {
      const pulse = 0.75 + Math.sin(time * 38) * 0.25;
      teleMat.opacity = pulse;
      teleMat.color.setHex(this.attackKind === 'slam' ? 0xfacc15 : 0xff2244);
      this.rig.telegraph.scale.setScalar(0.9 + pulse * 0.65);
      this.rig.telegraph.rotation.y = time * 8;
    } else {
      teleMat.opacity = 0;
    }

    if (this.rig.shield) {
      this.rig.shield.visible = this.hasShield && this.state !== 'stagger' && this.state !== 'dead';
    }

    for (const m of this.rig.flashMaterials) {
      if (this.flashTimer > 0) {
        m.emissive.setHex(0xffffff);
        m.emissiveIntensity = 1.8;
      } else if (this.state === 'stagger') {
        m.emissive.setHex(0xfacc15);
        m.emissiveIntensity = 0.65 + Math.sin(time * 18) * 0.25;
      } else if (this.phase2) {
        m.emissive.setHex(0xff2a9d);
        m.emissiveIntensity = 0.45;
      } else {
        m.emissive.setHex(0x000000);
        m.emissiveIntensity = 0;
      }
    }
  }
}

export class ProjectileEntity {
  public x: number;
  public y: number;
  public z: number;
  public vx: number;
  public vz: number;
  public damage: number;
  public life = 2.6;
  public fromPlayer: boolean;
  public readonly color: number;
  public readonly mesh: THREE.Mesh;

  constructor(
    x: number,
    y: number,
    z: number,
    vx: number,
    vz: number,
    damage: number,
    color: number,
    fromPlayer = false,
    kind: 'shuriken' | 'laser' | 'orb' = 'laser'
  ) {
    this.x = x;
    this.y = y;
    this.z = z;
    this.vx = vx;
    this.vz = vz;
    this.damage = damage;
    this.color = color;
    this.fromPlayer = fromPlayer;

    const geom =
      kind === 'shuriken'
        ? new THREE.OctahedronGeometry(0.22, 0)
        : kind === 'orb'
          ? new THREE.SphereGeometry(0.28, 10, 10)
          : new THREE.BoxGeometry(0.85, 0.1, 0.1);
    this.mesh = new THREE.Mesh(
      geom,
      new THREE.MeshBasicMaterial({ color })
    );
    this.mesh.position.set(x, y, z);
  }

  public update(dt: number) {
    this.life -= dt;
    this.x += this.vx * dt;
    this.z += this.vz * dt;
    this.mesh.position.set(this.x, this.y, this.z);
    this.mesh.rotation.z += dt * 14;
  }
}

export class PropEntity {
  public x: number;
  public z: number;
  public hp = 24;
  public broken = false;
  public readonly kind: 'barrel' | 'crate';
  public readonly drop: PickupKind;
  public readonly mesh: THREE.Group;

  constructor(x: number, z: number, kind: 'barrel' | 'crate', drop: PickupKind) {
    this.x = x;
    this.z = z;
    this.kind = kind;
    this.drop = drop;
    this.mesh = createPropMesh(kind);
    this.mesh.position.set(x, 0, z);
  }
}

export class PickupEntity {
  public x: number;
  public z: number;
  public life = 18;
  public readonly kind: PickupKind;
  public readonly mesh: THREE.Group;

  constructor(x: number, z: number, kind: PickupKind) {
    this.x = x;
    this.z = z;
    this.kind = kind;
    this.mesh = createPickupMesh(kind);
    this.mesh.position.set(x, 0, z);
  }

  public update(dt: number, time: number) {
    this.life -= dt;
    this.mesh.children[0].rotation.y = time * 2.8;
    this.mesh.children[0].position.y = 0.52 + Math.sin(time * 5) * 0.12;
  }
}

export function clampBeltZ(z: number) {
  return Math.max(WORLD.Z_MIN, Math.min(WORLD.Z_MAX, z));
}
