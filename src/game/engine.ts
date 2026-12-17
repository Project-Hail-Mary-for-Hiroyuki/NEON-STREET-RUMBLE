import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { SoundEngine } from './audio';
import {
  clampBeltZ,
  EnemyEntity,
  PickupEntity,
  PlayerEntity,
  ProjectileEntity,
  PropEntity,
} from './entities';
import { InputManager } from './input';
import {
  DIFFICULTY_MULT,
  getStyleRank,
  STAGES,
  WORLD,
  type AttackDef,
  type Difficulty,
  type GameState,
  type PickupKind,
  type StyleRankInfo,
} from './types';
import { VfxManager } from './vfx';
import { StageWorld } from './world';

const BEST_SCORE_KEY = 'nsr_reborn_best_score_v2';
const SETTINGS_KEY = 'nsr_reborn_settings_v2';

export interface HudSnapshot {
  state: GameState;
  stageIndex: number;
  stageName: string;
  stageSubtitle: string;
  hp: number;
  maxHp: number;
  overdrive: number;
  overclockTimer: number;
  parryReady: boolean;
  score: number;
  bestScore: number;
  newRecord: boolean;
  combo: number;
  styleRank: StyleRankInfo;
  parriesCount: number;
  killsCount: number;
  boss: { name: string; hp: number; maxHp: number; stagger: number; maxStagger: number; phase2: boolean } | null;
  banner: string;
  showGo: boolean;
  muted: boolean;
  difficulty: Difficulty;
  callouts: { id: number; text: string; color: string; x: number; y: number; alpha: number; big?: boolean }[];
}

export class GameEngine {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private composer: EffectComposer;
  private bloomPass: UnrealBloomPass;

  public readonly audio = new SoundEngine();
  public readonly input = new InputManager();
  private world = new StageWorld();
  private vfx = new VfxManager();

  private player = new PlayerEntity();
  private enemies: EnemyEntity[] = [];
  private projectiles: ProjectileEntity[] = [];
  private props: PropEntity[] = [];
  private pickups: PickupEntity[] = [];

  private state: GameState = 'title';
  private difficulty: Difficulty = 'arcade';
  private stageIndex = 0;
  private waveIndex = 0;
  private waveActive = false;
  private arenaMinX = -4;
  private arenaMaxX = 44;

  private score = 0;
  private bestScore = 0;
  private newRecord = false;
  private combo = 0;
  private comboTimer = 0;
  private stylePoints = 0;
  private parriesCount = 0;
  private killsCount = 0;

  private banner = '';
  private bannerTimer = 0;
  private stageClearTimer = 0;

  private time = 0;
  private hitstop = 0;
  private slowMoTimer = 0;
  private shakeMag = 0;
  private camX = 0;
  private camZoom = 0;
  private rafId = 0;
  private lastTs = 0;
  private onHudUpdate: (hud: HudSnapshot) => void;

  constructor(container: HTMLElement, onHudUpdate: (hud: HudSnapshot) => void) {
    this.container = container;
    this.onHudUpdate = onHudUpdate;

    this.bestScore = Number(localStorage.getItem(BEST_SCORE_KEY) || '0') || 0;
    this.loadSettings();

    this.scene = new THREE.Scene();
    const w = Math.max(320, container.clientWidth);
    const h = Math.max(240, container.clientHeight);

    this.camera = new THREE.PerspectiveCamera(46, w / h, 0.1, 140);
    this.camera.position.set(0, 4.9, 10.6);
    this.camera.lookAt(0, 1.35, 0);

    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(w, h);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;
    container.appendChild(this.renderer.domElement);

    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloomPass = new UnrealBloomPass(new THREE.Vector2(w, h), 0.72, 0.45, 0.52);
    this.composer.addPass(this.bloomPass);

    this.scene.add(this.world.group);
    this.scene.add(this.vfx.group);
    this.scene.add(this.player.rig.root);

    // Build initial title backdrop (Stage 1 rain-soaked neon alley!)
    this.loadStage(0, false);
    this.state = 'title';

    window.addEventListener('resize', this.onResize);
    document.addEventListener('visibilitychange', this.onVisibility);
    this.lastTs = performance.now();
    this.loop(this.lastTs);
  }

  private loadSettings() {
    try {
      const raw = JSON.parse(localStorage.getItem(SETTINGS_KEY) || '{}') as {
        difficulty?: Difficulty;
        bgm?: number;
        sfx?: number;
        muted?: boolean;
      };
      if (raw.difficulty && DIFFICULTY_MULT[raw.difficulty]) this.difficulty = raw.difficulty;
      if (typeof raw.bgm === 'number') this.audio.setBgmVolume(raw.bgm);
      if (typeof raw.sfx === 'number') this.audio.setSfxVolume(raw.sfx);
      if (typeof raw.muted === 'boolean') this.audio.setMuted(raw.muted);
    } catch {}
  }

  public saveSettings(patch: { difficulty?: Difficulty; bgm?: number; sfx?: number; muted?: boolean }) {
    if (patch.difficulty) this.difficulty = patch.difficulty;
    if (typeof patch.bgm === 'number') this.audio.setBgmVolume(patch.bgm);
    if (typeof patch.sfx === 'number') this.audio.setSfxVolume(patch.sfx);
    if (typeof patch.muted === 'boolean') this.audio.setMuted(patch.muted);
    try {
      const prev = JSON.parse(localStorage.getItem(SETTINGS_KEY) || '{}') as Record<string, unknown>;
      localStorage.setItem(SETTINGS_KEY, JSON.stringify({ ...prev, ...patch }));
    } catch {}
    this.emitHud();
  }

  public startNewGame(difficulty?: Difficulty) {
    if (difficulty) this.difficulty = difficulty;
    this.audio.unlock();
    this.score = 0;
    this.newRecord = false;
    this.combo = 0;
    this.comboTimer = 0;
    this.stylePoints = 0;
    this.parriesCount = 0;
    this.killsCount = 0;
    this.loadStage(0, false);
    this.state = 'playing';
    this.audio.setBossMode(false);
    this.audio.startBgm();
    this.emitHud();
  }

  public togglePause() {
    if (this.state === 'playing') {
      this.state = 'paused';
      this.audio.stopBgm();
      this.emitHud();
    } else if (this.state === 'paused') {
      this.state = 'playing';
      this.audio.startBgm();
      this.emitHud();
    }
  }

  public quitToTitle() {
    this.audio.stopBgm();
    this.loadStage(0, false);
    this.state = 'title';
    this.emitHud();
  }

  public toggleMute() {
    this.saveSettings({ muted: !this.audio.isMuted() });
  }

  private onVisibility = () => {
    if (document.hidden && this.state === 'playing') {
      this.togglePause();
    }
  };

  private onResize = () => {
    const w = Math.max(320, this.container.clientWidth);
    const h = Math.max(240, this.container.clientHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    this.composer.setSize(w, h);
    this.bloomPass.setSize(w, h);
  };

  private loadStage(index: number, keepStats: boolean) {
    this.stageIndex = index;
    const stage = STAGES[index];
    this.clearEntities();
    this.world.build(stage, this.scene, () => {
      if (this.state === 'playing') this.audio.play('thunder');
    });
    this.player.resetForStage(keepStats);
    this.waveIndex = 0;
    this.waveActive = false;
    this.arenaMinX = -4.5;
    this.arenaMaxX = stage.length;
    this.camX = 0;
    this.camZoom = 0;
    this.showBanner(`STAGE 0${stage.id} // ${stage.name}`, 2.6);

    // Place destructible cyber props along the street!
    const propSpots: { x: number; z: number; kind: 'barrel' | 'crate'; drop: PickupKind }[] = [
      { x: 6.5, z: -1.7, kind: 'barrel', drop: 'cell' },
      { x: 18.0, z: 1.7, kind: 'crate', drop: 'ramen' },
      { x: 29.5, z: -1.6, kind: 'barrel', drop: 'overclock' },
      { x: Math.min(stage.length - 4, 34), z: 1.7, kind: 'crate', drop: 'ramen' },
    ];
    for (const s of propSpots) {
      const prop = new PropEntity(s.x, s.z, s.kind, s.drop);
      this.scene.add(prop.mesh);
      this.props.push(prop);
    }
  }

  private clearEntities() {
    for (const e of this.enemies) this.scene.remove(e.rig.root);
    for (const p of this.projectiles) this.scene.remove(p.mesh);
    for (const pr of this.props) this.scene.remove(pr.mesh);
    for (const pk of this.pickups) this.scene.remove(pk.mesh);
    this.enemies = [];
    this.projectiles = [];
    this.props = [];
    this.pickups = [];
    this.vfx.clear();
  }

  private showBanner(text: string, duration = 2.2) {
    this.banner = text;
    this.bannerTimer = duration;
  }

  private commitHighScore() {
    if (this.score > this.bestScore) {
      this.bestScore = this.score;
      this.newRecord = true;
      try {
        localStorage.setItem(BEST_SCORE_KEY, String(this.bestScore));
      } catch {}
    }
  }

  private loop = (ts: number) => {
    this.rafId = requestAnimationFrame(this.loop);
    const rawDt = Math.min(0.05, Math.max(0.001, (ts - this.lastTs) / 1000));
    this.lastTs = ts;

    const inp = this.input.sample();
    if (inp.mute) this.toggleMute();
    if (inp.pause && (this.state === 'playing' || this.state === 'paused')) {
      this.togglePause();
    }
    if (inp.restart && (this.state === 'gameover' || this.state === 'victory' || this.state === 'paused')) {
      this.startNewGame();
    }

    if (this.state === 'title') {
      this.time += rawDt;
      this.world.update(rawDt, this.time);
      this.player.syncRig(this.time);
      this.camera.position.set(Math.sin(this.time * 0.35) * 2.2 + 2.5, 4.4, 9.8);
      this.camera.lookAt(2.5, 1.4, -1.5);
      this.composer.render();
      return;
    }

    if (this.state === 'paused' || this.state === 'gameover' || this.state === 'victory') {
      this.composer.render();
      return;
    }

    // Time dilation for hitstop & bullet-time parry!
    if (this.hitstop > 0) {
      this.hitstop -= rawDt;
      this.updateCamera(rawDt);
      this.composer.render();
      this.emitHud();
      return;
    }

    let dt = rawDt;
    if (this.slowMoTimer > 0) {
      this.slowMoTimer -= rawDt;
      dt = rawDt * 0.28;
    }
    this.time += dt;

    if (this.state === 'stage_clear') {
      this.stageClearTimer -= rawDt;
      this.world.update(dt, this.time);
      this.vfx.update(dt);
      this.player.syncRig(this.time);
      this.updateCamera(rawDt);
      this.composer.render();
      this.emitHud();
      if (this.stageClearTimer <= 0) {
        if (this.stageIndex + 1 < STAGES.length) {
          this.loadStage(this.stageIndex + 1, true);
          this.state = 'playing';
          this.audio.setBossMode(false);
        } else {
          this.commitHighScore();
          this.state = 'victory';
          this.audio.stopBgm();
          this.audio.play('stage_clear');
        }
        this.emitHud();
      }
      return;
    }

    // Active gameplay update
    this.updateTimers(dt);
    this.updatePlayer(dt, inp);
    this.updateWaves();
    this.updateEnemies(dt);
    this.updateProjectiles(dt);
    this.updatePickups(dt);
    this.world.update(dt, this.time);
    this.vfx.update(dt);
    this.updateCamera(rawDt);

    this.composer.render();
    this.emitHud();
  };

  private updateTimers(dt: number) {
    if (this.bannerTimer > 0) {
      this.bannerTimer -= dt;
      if (this.bannerTimer <= 0) this.banner = '';
    }
    if (this.comboTimer > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) {
        this.combo = 0;
      }
    }
    this.stylePoints = Math.max(0, this.stylePoints - dt * (this.combo > 0 ? 4.5 : 10));
    this.shakeMag = Math.max(0, this.shakeMag - dt * 1.9);
    this.camZoom = Math.max(0, this.camZoom - dt * 3.2);
  }

  private updatePlayer(dt: number, inp: ReturnType<InputManager['sample']>) {
    const p = this.player;
    p.parryTimer = Math.max(0, p.parryTimer - dt);
    p.parryCooldown = Math.max(0, p.parryCooldown - dt);
    p.parryCounterWindow = Math.max(0, p.parryCounterWindow - dt);
    p.dodgeTimer = Math.max(0, p.dodgeTimer - dt);
    p.invulnTimer = Math.max(0, p.invulnTimer - dt);
    p.hurtTimer = Math.max(0, p.hurtTimer - dt);
    p.flashTimer = Math.max(0, p.flashTimer - dt);
    p.comboWindow = Math.max(0, p.comboWindow - dt);
    p.overclockTimer = Math.max(0, p.overclockTimer - dt);
    if (p.comboWindow <= 0 && !p.attack) p.comboStep = 0;

    // Overdrive activation (O / E)
    if (inp.overdrive && p.overdrive >= p.maxOverdrive && p.hurtTimer <= 0) {
      p.startAttack('overdrive');
      this.audio.play('overdrive');
      this.camZoom = 2.6;
      this.shakeMag = 0.45;
      this.vfx.spawnRing(p.x, 0.25, p.z, 0xff2a9d, 5.8, true);
      this.vfx.spawnSparks(p.x, 1.2, p.z, 0x00f0ff, 34, 14);
      this.vfx.spawnCallout('NEON OVERDRIVE!!', p.x, 2.5, p.z, '#ff2a9d', true);
    }

    // Parry / Dodge (Space / Shift / U)
    if (inp.parry && p.hurtTimer <= 0) {
      const res = p.startParryOrDodge(inp.moveX, inp.moveZ);
      if (res) {
        this.audio.play('dodge');
        this.vfx.spawnGhost(p.x, p.y, p.z, p.facing, 0x00f0ff);
        this.vfx.spawnRing(p.x, 1.0, p.z, 0xfacc15, 1.3);
      }
    }

    // Special moves (Uppercut L / Dash I)
    if (inp.uppercut && p.isGrounded && !p.attack && p.hurtTimer <= 0) {
      p.startAttack('uppercut');
      this.audio.play('uppercut');
      this.vfx.spawnRing(p.x, 0.2, p.z, 0x38f9d7, 2.2, true);
    } else if (inp.dash && p.isGrounded && !p.attack && p.hurtTimer <= 0) {
      p.startAttack('dashstrike');
      this.audio.play('dash');
      this.vfx.spawnRing(p.x, 1.0, p.z, 0x60a5fa, 1.8);
    } else if (inp.attack && p.hurtTimer <= 0) {
      if (p.parryCounterWindow > 0) {
        p.startAttack('parry_counter');
        this.audio.play('uppercut');
        this.vfx.spawnRing(p.x, 1.1, p.z, 0xfacc15, 2.8);
      } else if (!p.isGrounded && !p.attack) {
        p.startAttack('jumpkick');
        this.audio.play('dash');
      } else if (!p.attack) {
        const seq: ('jab1' | 'jab2' | 'finisher')[] = ['jab1', 'jab2', 'finisher'];
        const id = seq[p.comboStep % 3];
        p.startAttack(id);
        p.comboStep = (p.comboStep + 1) % 3;
        p.comboWindow = 0.55;
        this.audio.play(id === 'finisher' ? 'dash' : 'jump');
      } else if (p.attackTimer > p.attack.duration * 0.42 && p.isGrounded) {
        p.queuedAttack = true;
      }
    }

    // Jump (K)
    if (inp.jump && p.isGrounded && p.hurtTimer <= 0 && p.attack?.id !== 'overdrive') {
      p.attack = null;
      p.vy = WORLD.JUMP_VEL;
      this.audio.play('jump');
      this.vfx.spawnRing(p.x, 0.08, p.z, 0x00f0ff, 1.2, true);
    }

    // Movement
    if (p.hurtTimer > 0) {
      p.vx *= Math.max(0, 1 - dt * 8);
      p.vz *= Math.max(0, 1 - dt * 8);
    } else if (p.dodgeTimer > 0) {
      p.vx *= Math.max(0, 1 - dt * 5);
      p.vz *= Math.max(0, 1 - dt * 5);
      p.ghostTimer -= dt;
      if (p.ghostTimer <= 0) {
        p.ghostTimer = 0.055;
        this.vfx.spawnGhost(p.x, p.y, p.z, p.facing, 0x00f0ff);
      }
    } else if (p.attack) {
      p.attackTimer += dt;
      if (p.attack.id === 'dashstrike' || p.attack.id === 'uppercut' || p.attack.id === 'parry_counter') {
        p.ghostTimer -= dt;
        if (p.ghostTimer <= 0) {
          p.ghostTimer = 0.05;
          this.vfx.spawnGhost(p.x, p.y, p.z, p.facing, p.attack.color);
        }
      }
      if (p.attack.id !== 'dashstrike') {
        p.vx *= Math.max(0, 1 - dt * 10);
      }
      p.vz = inp.moveZ * 2.2;

      // Active hit frames
      if (p.attackTimer >= p.attack.hitStart && p.attackTimer <= p.attack.hitEnd) {
        this.resolvePlayerAttackHits(p.attack);
      }

      if (p.attackTimer >= p.attack.duration) {
        const hadQueue = p.queuedAttack;
        p.attack = null;
        if (hadQueue && p.isGrounded) {
          const seq: ('jab1' | 'jab2' | 'finisher')[] = ['jab1', 'jab2', 'finisher'];
          const id = seq[p.comboStep % 3];
          p.startAttack(id);
          p.comboStep = (p.comboStep + 1) % 3;
          p.comboWindow = 0.55;
        }
      }
    } else {
      const speedX = p.overclockTimer > 0 ? 7.6 : 6.4;
      const speedZ = p.overclockTimer > 0 ? 5.2 : 4.4;
      p.vx = inp.moveX * speedX;
      p.vz = inp.moveZ * speedZ;
      if (Math.abs(inp.moveX) > 0.1) p.facing = inp.moveX > 0 ? 1 : -1;
    }

    // Physics integration
    p.x += p.vx * dt;
    p.z = clampBeltZ(p.z + p.vz * dt);
    if (!p.isGrounded || p.vy > 0) {
      p.vy -= WORLD.GRAVITY * dt;
      p.y += p.vy * dt;
      if (p.y <= 0) {
        p.y = 0;
        p.vy = 0;
        if (p.attack?.id === 'jumpkick') p.attack = null;
      }
    }

    // Clamp to current arena bounds
    p.x = Math.max(this.arenaMinX, Math.min(this.arenaMaxX, p.x));
    p.syncRig(this.time);
  }

  private resolvePlayerAttackHits(atk: AttackDef) {
    const p = this.player;
    const dmgMult = p.overclockTimer > 0 ? 1.5 : 1.0;

    // Hit destructible props
    for (const prop of this.props) {
      if (prop.broken) continue;
      const dx = (prop.x - p.x) * p.facing;
      const dz = Math.abs(prop.z - p.z);
      if ((atk.aoe ? Math.abs(dx) <= atk.rangeX : dx >= -0.4 && dx <= atk.rangeX) && dz <= atk.rangeZ) {
        prop.hp -= atk.damage;
        this.vfx.spawnSparks(prop.x, 0.7, prop.z, 0xfacc15, 10, 7);
        this.audio.play('hit_light');
        if (prop.hp <= 0) {
          prop.broken = true;
          this.scene.remove(prop.mesh);
          this.vfx.spawnSparks(prop.x, 0.8, prop.z, 0xff2a9d, 22, 11);
          this.vfx.spawnRing(prop.x, 0.4, prop.z, 0xff2a9d, 2.4, true);
          this.audio.play('explosion');
          const pickup = new PickupEntity(prop.x, prop.z, prop.drop);
          this.scene.add(pickup.mesh);
          this.pickups.push(pickup);
        }
      }
    }

    // Deflect enemy projectiles with attacks!
    for (const proj of this.projectiles) {
      if (proj.fromPlayer) continue;
      const dx = (proj.x - p.x) * p.facing;
      const dz = Math.abs(proj.z - p.z);
      if (dx >= -0.3 && dx <= atk.rangeX && dz <= atk.rangeZ + 0.35) {
        proj.fromPlayer = true;
        proj.vx = -proj.vx * 1.45;
        proj.damage *= 2;
        this.audio.play('parry');
        this.vfx.spawnSparks(proj.x, proj.y, proj.z, 0x00f0ff, 14, 9);
        this.vfx.spawnCallout('DEFLECT!', proj.x, proj.y + 0.6, proj.z, '#00f0ff');
      }
    }

    // Hit enemies
    for (const e of this.enemies) {
      if (e.state === 'dead' || p.hitIds.has(e.id)) continue;
      const dx = (e.x - p.x) * p.facing;
      const dz = Math.abs(e.z - p.z);
      const dy = Math.abs(e.y - p.y);
      const inX = atk.aoe ? Math.abs(dx) <= atk.rangeX : dx >= -0.45 && dx <= atk.rangeX;
      if (!inX || dz > atk.rangeZ || dy > 2.4) continue;

      p.hitIds.add(e.id);

      // Riot Shield frontal block check
      const frontalBlock =
        e.hasShield &&
        e.state !== 'stagger' &&
        e.facing === -p.facing &&
        !atk.guardBreak &&
        !atk.aoe;

      if (frontalBlock) {
        e.vx = p.facing * 2.2;
        e.stagger += atk.stagger * 0.45;
        this.audio.play('guard_block');
        this.vfx.spawnSparks(e.x - e.facing * 0.4, 1.1, e.z, 0xf59e0b, 10, 6);
        this.vfx.spawnCallout('BLOCKED! USE L/I', e.x, 2.2, e.z, '#f59e0b');
        continue;
      }

      const staggeredBonus = e.state === 'stagger' ? 1.5 : 1.0;
      const airBonus = e.y > 0.25 ? 1.2 : 1.0;
      const totalDmg = Math.round(atk.damage * dmgMult * staggeredBonus * airBonus);

      e.hp -= totalDmg;
      e.flashTimer = 0.11;
      e.stagger = Math.min(e.maxStagger, e.stagger + atk.stagger);

      const knockScale = e.isBoss && e.state !== 'stagger' ? 0.35 : 1.0;
      const dirX = atk.aoe ? (e.x >= p.x ? 1 : -1) : p.facing;
      e.vx = dirX * atk.knockX * knockScale;
      if (atk.launchY > 0 && (!e.isBoss || e.state === 'stagger')) {
        e.vy = Math.max(e.vy, atk.launchY * (e.isBoss ? 0.55 : 1.0));
      }

      // Guard break / Stagger trigger!
      if (e.stagger >= e.maxStagger && e.state !== 'stagger' && e.hp > 0) {
        e.state = 'stagger';
        e.staggeredTimer = e.isBoss ? 3.2 : 2.6;
        e.stagger = 0;
        this.audio.play('guard_break');
        this.vfx.spawnRing(e.x, 1.2, e.z, 0xfacc15, 3.2);
        this.vfx.spawnCallout('STAGGERED!', e.x, 2.5, e.z, '#facc15', true);
        this.stylePoints += 22;
      } else if (e.state !== 'stagger' && (!e.isBoss || atk.guardBreak)) {
        e.state = 'hurt';
        e.stateTimer = 0.28;
      }

      // Combo & Style & Overdrive gain
      this.combo++;
      this.comboTimer = 2.8;
      this.stylePoints = Math.min(180, this.stylePoints + (atk.guardBreak ? 14 : 8));
      const rank = getStyleRank(this.stylePoints);
      this.score += Math.round(totalDmg * 8 * rank.multiplier);
      if (atk.id !== 'overdrive') {
        p.overdrive = Math.min(p.maxOverdrive, p.overdrive + (atk.guardBreak ? 11 : 6));
      }

      // VFX & Juice
      this.hitstop = Math.max(this.hitstop, atk.hitstop);
      this.shakeMag = Math.max(this.shakeMag, atk.shake);
      this.audio.play(atk.damage >= 19 ? 'hit_heavy' : 'hit_light');
      this.vfx.spawnSparks(e.x, e.y + 1.15, e.z, atk.color, atk.damage >= 20 ? 18 : 10, 10);
      this.vfx.spawnRing(e.x, e.y + 1.15, e.z, atk.color, atk.damage >= 20 ? 2.2 : 1.3);
      this.vfx.spawnCallout(
        `${totalDmg}${staggeredBonus > 1 ? ' CRIT!' : ''}`,
        e.x,
        e.y + 2.0,
        e.z,
        staggeredBonus > 1 ? '#facc15' : '#00f0ff',
        staggeredBonus > 1 || totalDmg >= 30
      );

      // Boss Phase 2 awakening!
      if (e.kind === 'boss_overlord' && !e.phase2 && e.hp > 0 && e.hp <= e.maxHp * 0.5) {
        e.phase2 = true;
        e.state = 'recover';
        e.stateTimer = 0.7;
        this.audio.play('thunder');
        this.vfx.spawnRing(e.x, 0.3, e.z, 0xff2a9d, 5.5, true);
        this.vfx.spawnCallout('PHASE 2 // AWAKENED!', e.x, 3.0, e.z, '#ff2a9d', true);
        this.showBanner('SHOGUN ZERO // OVERLOAD PHASE 2', 2.4);
      }

      if (e.hp <= 0) {
        this.killEnemy(e);
      }
    }
  }

  private killEnemy(e: EnemyEntity) {
    e.hp = 0;
    e.state = 'dead';
    e.deadTimer = e.isBoss ? 1.6 : 0.9;
    this.killsCount++;
    const rank = getStyleRank(this.stylePoints);
    this.score += Math.round(e.scoreValue * rank.multiplier);
    this.stylePoints = Math.min(180, this.stylePoints + (e.isBoss ? 40 : 14));
    this.player.overdrive = Math.min(this.player.maxOverdrive, this.player.overdrive + (e.isBoss ? 40 : 12));

    if (e.kind === 'robot' || e.isBoss) {
      this.audio.play('explosion');
      this.shakeMag = Math.max(this.shakeMag, e.isBoss ? 0.65 : 0.35);
      this.vfx.spawnSparks(e.x, 1.2, e.z, 0xff3b30, e.isBoss ? 42 : 24, 14);
      this.vfx.spawnRing(e.x, 0.3, e.z, 0xff3b30, e.isBoss ? 5.2 : 3.2, true);
    } else {
      this.vfx.spawnSparks(e.x, 1.0, e.z, e.rig.accentColor, 16, 9);
    }

    if (e.isBoss) {
      this.slowMoTimer = 0.65;
      this.vfx.spawnCallout('K.O. // TARGET ELIMINATED', e.x, 2.8, e.z, '#facc15', true);
    } else if (Math.random() < 0.24) {
      const dropKind: PickupKind =
        this.player.hp < this.player.maxHp * 0.55 ? 'ramen' : Math.random() < 0.55 ? 'cell' : 'overclock';
      const pk = new PickupEntity(e.x, e.z, dropKind);
      this.scene.add(pk.mesh);
      this.pickups.push(pk);
    }
  }

  private updateWaves() {
    const stage = STAGES[this.stageIndex];
    const alive = this.enemies.some((e) => e.state !== 'dead');

    if (this.waveActive) {
      if (!alive) {
        this.waveActive = false;
        this.waveIndex++;
        if (this.waveIndex >= stage.waves.length) {
          // Stage Cleared!
          this.state = 'stage_clear';
          this.stageClearTimer = 2.6;
          this.audio.play('stage_clear');
          this.commitHighScore();
          this.showBanner(`STAGE 0${stage.id} CLEAR!`, 2.6);
        } else {
          this.arenaMaxX = stage.length;
          this.showBanner('AREA CLEAR // ADVANCE →', 1.8);
        }
      }
      return;
    }

    if (this.waveIndex < stage.waves.length) {
      const wave = stage.waves[this.waveIndex];
      if (this.player.x >= wave.lockX - 3.5) {
        this.waveActive = true;
        this.arenaMinX = wave.lockX - 8.2;
        this.arenaMaxX = wave.lockX + 8.2;
        const mult = DIFFICULTY_MULT[this.difficulty];
        for (const sp of wave.spawns) {
          const enemy = new EnemyEntity(sp.kind, wave.lockX + sp.offsetX, sp.z, mult.enemyHp, mult.enemyDmg);
          this.scene.add(enemy.rig.root);
          this.enemies.push(enemy);
        }
        if (wave.banner) this.showBanner(wave.banner, wave.boss ? 2.8 : 2.0);
        if (wave.boss) {
          this.audio.play('boss_warning');
          this.audio.setBossMode(true);
          this.shakeMag = 0.35;
        }
      }
    }
  }

  private updateEnemies(dt: number) {
    const p = this.player;
    const aggro = DIFFICULTY_MULT[this.difficulty].aggro;

    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      e.flashTimer = Math.max(0, e.flashTimer - dt);

      if (e.state === 'dead') {
        e.deadTimer -= dt;
        e.vx *= Math.max(0, 1 - dt * 6);
        e.x += e.vx * dt;
        if (e.y > 0 || e.vy > 0) {
          e.vy -= WORLD.GRAVITY * dt;
          e.y = Math.max(0, e.y + e.vy * dt);
        }
        e.syncRig(this.time);
        if (e.deadTimer <= 0) {
          this.scene.remove(e.rig.root);
          this.enemies.splice(i, 1);
        }
        continue;
      }

      // Gravity for launched enemies (juggle!)
      if (e.y > 0 || e.vy > 0) {
        e.vy -= WORLD.GRAVITY * dt;
        e.y += e.vy * dt;
        if (e.y <= 0) {
          e.y = 0;
          e.vy = 0;
        }
      }

      if (e.state === 'stagger') {
        e.staggeredTimer -= dt;
        e.vx *= Math.max(0, 1 - dt * 6);
        e.x += e.vx * dt;
        if (e.staggeredTimer <= 0) {
          e.state = 'chase';
        }
        e.syncRig(this.time);
        continue;
      }

      if (e.state === 'hurt') {
        e.stateTimer -= dt;
        e.vx *= Math.max(0, 1 - dt * 7);
        e.x += e.vx * dt;
        if (e.stateTimer <= 0 && e.y <= 0.01) {
          e.state = 'chase';
        }
        e.syncRig(this.time);
        continue;
      }

      const dx = p.x - e.x;
      const dz = p.z - e.z;
      const absDx = Math.abs(dx);
      const absDz = Math.abs(dz);
      if (e.state === 'chase') {
        e.facing = dx >= 0 ? 1 : -1;
      }

      if (e.state === 'windup') {
        e.vx = 0;
        e.vz = 0;
        e.stateTimer -= dt;
        if (e.stateTimer <= 0) {
          e.state = 'attack';
          e.attackHitDone = false;
          e.stateTimer = e.attackKind === 'dash' ? 0.34 : 0.32;
          if (e.attackKind === 'dash') {
            e.vx = e.facing * (e.phase2 ? 15.5 : 13.0);
            this.audio.play('dash');
          } else if (e.attackKind === 'ranged') {
            this.fireEnemyProjectile(e);
            e.attackHitDone = true;
          }
        }
      } else if (e.state === 'attack') {
        e.stateTimer -= dt;
        if (e.attackKind === 'dash') {
          this.vfx.spawnGhost(e.x, e.y, e.z, e.facing, e.rig.accentColor, e.rig.baseScale);
        }
        if (!e.attackHitDone && e.stateTimer <= 0.24) {
          const hitRangeX = e.attackKind === 'slam' ? 3.5 : e.attackRangeX + 0.3;
          const hitRangeZ = e.attackKind === 'slam' ? 2.4 : 1.0;
          if (absDx <= hitRangeX && absDz <= hitRangeZ && p.y < 1.5) {
            e.attackHitDone = true;
            this.applyEnemyHitToPlayer(e, e.damage);
          }
          if (e.attackKind === 'slam') {
            e.attackHitDone = true;
            this.audio.play('explosion');
            this.shakeMag = Math.max(this.shakeMag, 0.4);
            this.vfx.spawnRing(e.x, 0.2, e.z, 0xfacc15, 4.2, true);
          }
        }
        if (e.stateTimer <= 0) {
          e.state = 'recover';
          e.vx = 0;
          e.stateTimer = (e.phase2 ? 0.36 : 0.55) / aggro;
        }
      } else if (e.state === 'recover') {
        e.stateTimer -= dt;
        e.vx *= Math.max(0, 1 - dt * 8);
        if (e.stateTimer <= 0) {
          e.state = 'chase';
          e.attackCooldown = (0.55 + Math.random() * 0.65) / aggro;
        }
      } else {
        // Chase & positioning AI
        e.attackCooldown -= dt;
        const desiredDist = e.kind === 'gunner' ? 5.6 : Math.max(1.35, e.attackRangeX - 0.3);
        const moveSpd = e.speed * (e.phase2 ? 1.25 : 1.0);

        if (e.kind === 'gunner' && absDx < 3.4) {
          e.vx = -e.facing * moveSpd * 0.85;
        } else if (absDx > desiredDist) {
          e.vx = e.facing * moveSpd;
        } else {
          e.vx = 0;
        }
        e.vz = absDz > 0.25 ? Math.sign(dz) * moveSpd * 0.65 : 0;

        // Trigger telegraphed attack
        const inRange =
          e.kind === 'gunner'
            ? absDx <= 7.8 && absDz <= 0.85
            : e.isBoss && absDx <= 6.5 && absDz <= 1.2 && Math.random() < 0.35
              ? true
              : absDx <= e.attackRangeX && absDz <= 0.9;

        if (e.attackCooldown <= 0 && inRange) {
          e.state = 'windup';
          if (e.kind === 'gunner') {
            e.attackKind = 'ranged';
            e.stateTimer = 0.52;
          } else if (e.kind === 'boss_titan' && absDx < 3.4 && Math.random() < 0.45) {
            e.attackKind = 'slam';
            e.stateTimer = 0.66;
          } else if ((e.kind === 'boss_shogun_ninja' || e.kind === 'boss_overlord') && absDx > 3.2) {
            e.attackKind = Math.random() < 0.55 ? 'dash' : 'ranged';
            e.stateTimer = e.phase2 ? 0.42 : 0.52;
          } else if (e.kind === 'ninja' && absDx > 3.5 && Math.random() < 0.3) {
            e.attackKind = 'ranged';
            e.stateTimer = 0.46;
          } else {
            e.attackKind = 'melee';
            e.stateTimer = e.kind === 'robot' || e.kind === 'boss_titan' ? 0.62 : 0.46;
          }
        }
      }

      e.x = Math.max(this.arenaMinX - 1, Math.min(this.arenaMaxX + 1, e.x + e.vx * dt));
      e.z = clampBeltZ(e.z + e.vz * dt);
      e.syncRig(this.time);
    }
  }

  private fireEnemyProjectile(e: EnemyEntity) {
    if (e.kind === 'gunner') {
      this.audio.play('laser');
      const proj = new ProjectileEntity(e.x + e.facing * 0.6, 1.35, e.z, e.facing * 12.5, 0, e.damage, 0xff2a9d, false, 'laser');
      this.scene.add(proj.mesh);
      this.projectiles.push(proj);
    } else if (e.kind === 'boss_shogun_ninja' || e.kind === 'boss_overlord') {
      this.audio.play('shuriken');
      const angles = e.phase2 ? [-0.32, -0.16, 0, 0.16, 0.32] : [-0.22, 0, 0.22];
      for (const a of angles) {
        const proj = new ProjectileEntity(
          e.x + e.facing * 0.6,
          1.35,
          e.z,
          e.facing * Math.cos(a) * 11,
          Math.sin(a) * 8,
          Math.round(e.damage * 0.8),
          e.kind === 'boss_overlord' ? 0xfacc15 : 0xff2a9d,
          false,
          e.kind === 'boss_overlord' ? 'orb' : 'shuriken'
        );
        this.scene.add(proj.mesh);
        this.projectiles.push(proj);
      }
    } else {
      this.audio.play('shuriken');
      const proj = new ProjectileEntity(e.x + e.facing * 0.5, 1.3, e.z, e.facing * 10.5, 0, e.damage, 0xff3b30, false, 'shuriken');
      this.scene.add(proj.mesh);
      this.projectiles.push(proj);
    }
  }

  private applyEnemyHitToPlayer(attacker: EnemyEntity | null, dmg: number) {
    const p = this.player;

    // PERFECT PARRY! (Sekiro / Ashen Vow style crisp counter-play!)
    if (p.isParrying) {
      this.parriesCount++;
      p.parryTimer = 0;
      p.parryCooldown = 0.12;
      p.parryCounterWindow = 0.75;
      p.invulnTimer = 0.45;
      p.overdrive = Math.min(p.maxOverdrive, p.overdrive + 22);
      this.stylePoints = Math.min(180, this.stylePoints + 30);
      this.score += 350;
      this.slowMoTimer = 0.26;
      this.hitstop = 0.08;
      this.camZoom = 2.1;
      this.shakeMag = 0.36;
      this.audio.play('parry');
      this.vfx.spawnSparks(p.x + p.facing * 0.4, 1.25, p.z, 0xfacc15, 28, 13);
      this.vfx.spawnRing(p.x + p.facing * 0.4, 1.25, p.z, 0xfacc15, 3.4);
      this.vfx.spawnCallout('PERFECT PARRY!! [J] COUNTER', p.x, 2.55, p.z, '#facc15', true);

      if (attacker && attacker.state !== 'dead') {
        attacker.stagger = Math.min(attacker.maxStagger, attacker.stagger + 65);
        attacker.vx = -attacker.facing * 6.0;
        attacker.flashTimer = 0.18;
        if (attacker.stagger >= attacker.maxStagger) {
          attacker.state = 'stagger';
          attacker.staggeredTimer = 3.2;
          attacker.stagger = 0;
          this.audio.play('guard_break');
          this.vfx.spawnCallout('STAGGERED!', attacker.x, 2.5, attacker.z, '#facc15', true);
        } else {
          attacker.state = 'hurt';
          attacker.stateTimer = 0.48;
        }
      }
      return;
    }

    if (p.isInvulnerable) {
      this.vfx.spawnCallout('DODGE!', p.x, 2.2, p.z, '#38f9d7');
      this.stylePoints = Math.min(180, this.stylePoints + 10);
      return;
    }

    // Player takes damage
    p.hp = Math.max(0, p.hp - dmg);
    p.hurtTimer = 0.32;
    p.invulnTimer = 0.72;
    p.flashTimer = 0.14;
    p.attack = null;
    p.vx = attacker ? Math.sign(p.x - attacker.x || 1) * 5.2 : -p.facing * 4.5;
    this.combo = 0;
    this.stylePoints = Math.max(0, this.stylePoints - 28);
    this.shakeMag = Math.max(this.shakeMag, 0.32);
    this.audio.play('player_hit');
    this.vfx.spawnSparks(p.x, 1.15, p.z, 0xff2244, 14, 8);
    this.vfx.spawnCallout(`-${dmg}`, p.x, 2.2, p.z, '#ff2244');

    if (p.hp <= 0) {
      this.commitHighScore();
      this.state = 'gameover';
      this.audio.stopBgm();
      this.emitHud();
    }
  }

  private updateProjectiles(dt: number) {
    const p = this.player;
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const proj = this.projectiles[i];
      proj.update(dt);
      let remove = proj.life <= 0;

      if (!remove && !proj.fromPlayer) {
        if (
          Math.abs(proj.x - p.x) < 0.75 &&
          Math.abs(proj.z - p.z) < 0.75 &&
          Math.abs(proj.y - (p.y + 1.1)) < 1.15
        ) {
          if (p.isParrying) {
            // Deflect right back at enemy!
            proj.fromPlayer = true;
            proj.vx = -proj.vx * 1.5;
            proj.damage *= 2;
            this.applyEnemyHitToPlayer(null, 0);
          } else {
            this.applyEnemyHitToPlayer(null, proj.damage);
            remove = true;
          }
        }
      } else if (!remove && proj.fromPlayer) {
        for (const e of this.enemies) {
          if (e.state === 'dead') continue;
          if (Math.abs(proj.x - e.x) < 0.9 && Math.abs(proj.z - e.z) < 0.9) {
            e.hp -= proj.damage;
            e.flashTimer = 0.12;
            this.vfx.spawnSparks(e.x, 1.2, e.z, 0x00f0ff, 14, 9);
            this.vfx.spawnCallout(`${proj.damage} REFLECT!`, e.x, 2.2, e.z, '#38f9d7');
            if (e.hp <= 0) this.killEnemy(e);
            remove = true;
            break;
          }
        }
      }

      if (remove) {
        this.scene.remove(proj.mesh);
        this.projectiles.splice(i, 1);
      }
    }
  }

  private updatePickups(dt: number) {
    const p = this.player;
    for (let i = this.pickups.length - 1; i >= 0; i--) {
      const pk = this.pickups[i];
      pk.update(dt, this.time);
      const dist = Math.hypot(pk.x - p.x, pk.z - p.z);
      if (dist < 1.15) {
        this.audio.play('pickup');
        this.vfx.spawnRing(pk.x, 0.3, pk.z, 0x38f9d7, 2.0, true);
        if (pk.kind === 'ramen') {
          p.hp = Math.min(p.maxHp, p.hp + 40);
          this.vfx.spawnCallout('RAMEN +40 HP', p.x, 2.3, p.z, '#22c55e', true);
        } else if (pk.kind === 'cell') {
          p.overdrive = p.maxOverdrive;
          this.vfx.spawnCallout('OVERDRIVE FULL!', p.x, 2.3, p.z, '#00f0ff', true);
        } else {
          p.overclockTimer = 10;
          this.vfx.spawnCallout('OVERCLOCK 1.5x ATK!', p.x, 2.3, p.z, '#facc15', true);
        }
        this.scene.remove(pk.mesh);
        this.pickups.splice(i, 1);
      } else if (pk.life <= 0) {
        this.scene.remove(pk.mesh);
        this.pickups.splice(i, 1);
      }
    }
  }

  private updateCamera(dt: number) {
    const stage = STAGES[this.stageIndex];
    const targetX = this.waveActive
      ? (this.arenaMinX + this.arenaMaxX) * 0.5 + (this.player.x - (this.arenaMinX + this.arenaMaxX) * 0.5) * 0.35
      : Math.max(0, Math.min(stage.length - 4, this.player.x + 1.5));
    this.camX += (targetX - this.camX) * Math.min(1, dt * 6.5);

    const sx = (Math.random() - 0.5) * this.shakeMag;
    const sy = (Math.random() - 0.5) * this.shakeMag;

    this.camera.position.set(
      this.camX + sx,
      4.85 - this.camZoom * 0.35 + sy,
      10.6 - this.camZoom * 1.15
    );
    this.camera.lookAt(this.camX, 1.35 + this.player.y * 0.15, -0.35);
  }

  private emitHud() {
    const stage = STAGES[this.stageIndex];
    const activeBoss = this.enemies.find((e) => e.isBoss && e.state !== 'dead') ?? null;

    // Project 3D callouts to 2D screen pixels
    const w = this.container.clientWidth;
    const h = this.container.clientHeight;
    const projected = this.vfx.callouts.map((c) => {
      const v = c.worldPos.clone().project(this.camera);
      return {
        id: c.id,
        text: c.text,
        color: c.color,
        x: (v.x * 0.5 + 0.5) * w,
        y: (-v.y * 0.5 + 0.5) * h,
        alpha: Math.min(1, (c.life / c.maxLife) * 1.5),
        big: c.big,
      };
    });

    this.onHudUpdate({
      state: this.state,
      stageIndex: this.stageIndex,
      stageName: stage.name,
      stageSubtitle: stage.subtitle,
      hp: Math.ceil(this.player.hp),
      maxHp: this.player.maxHp,
      overdrive: Math.floor(this.player.overdrive),
      overclockTimer: this.player.overclockTimer,
      parryReady: this.player.parryCounterWindow > 0,
      score: this.score,
      bestScore: this.bestScore,
      newRecord: this.newRecord,
      combo: this.combo,
      styleRank: getStyleRank(this.stylePoints),
      parriesCount: this.parriesCount,
      killsCount: this.killsCount,
      boss: activeBoss
        ? {
            name: activeBoss.name,
            hp: Math.max(0, Math.ceil(activeBoss.hp)),
            maxHp: activeBoss.maxHp,
            stagger: Math.floor(activeBoss.stagger),
            maxStagger: activeBoss.maxStagger,
            phase2: activeBoss.phase2,
          }
        : null,
      banner: this.banner,
      showGo: !this.waveActive && this.waveIndex < stage.waves.length && this.state === 'playing',
      muted: this.audio.isMuted(),
      difficulty: this.difficulty,
      callouts: projected,
    });
  }

  public dispose() {
    cancelAnimationFrame(this.rafId);
    this.audio.stopBgm();
    window.removeEventListener('resize', this.onResize);
    document.removeEventListener('visibilitychange', this.onVisibility);
    this.renderer.dispose();
  }
}
