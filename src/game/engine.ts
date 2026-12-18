import { loadAllAssets, type LoadedAssets, type SpriteKey } from './assets';
import { SoundEngine } from './audio';
import { InputManager } from './input';
import { STAGES, type StageConfig } from './stages';
import type {
  BonusCarEntity,
  EnemyArchetype,
  EnemyEntity,
  GamePhase,
  HitBurst,
  HudSnapshot,
  ImpactPopup,
  PickupEntity,
  PickupKind,
  PlayerEntity,
  PortraitKey,
  PropEntity,
  PropKind,
  SlashArc,
  SparkParticle,
  StageId,
  TargetHudInfo,
  ThrownPropEntity,
} from './types';

const LOGICAL_W = 1280;
const LOGICAL_H = 720;
const GRAVITY = 2150;
const HI_SCORE_KEY = 'neon_street_rumble_hd2d_hiscore_v1';

interface PendingSpawn {
  archetype: EnemyArchetype;
  name: string;
  side: 'left' | 'right';
  z: number;
  timer: number;
  dropIn?: boolean;
}

interface EmberParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  alpha: number;
  color: string;
}

interface Afterimage {
  spriteKey: SpriteKey;
  x: number;
  z: number;
  y: number;
  facing: 1 | -1;
  height: number;
  alpha: number;
  tint: string;
}

interface RainDrop {
  x: number;
  y: number;
  len: number;
  speed: number;
  alpha: number;
}

interface SmokePuff {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  alpha: number;
  color: string;
}

export class HD2DBeatEmUpEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  public readonly sound = new SoundEngine();
  public readonly input = new InputManager();

  private assets: LoadedAssets | null = null;
  private onHudUpdate: (hud: HudSnapshot) => void;

  private phase: GamePhase = 'loading';
  private loadProgress = 0;
  // Full 6-stage arcade campaign: Alley -> Bonus Car -> Subway -> Bayside Docks -> Glass Elevator -> Shogun Castle!
  private stageOrder: StageId[] = [0, 2, 1, 3, 4, 5];
  private stageOrderIndex = 0;
  private stage: StageConfig = STAGES[0];

  private cameraX = 0;
  private lockX: number | null = null;
  private waveIndex = 0;
  private waveActive = false;
  private pendingSpawns: PendingSpawn[] = [];
  private nextEntityId = 1;

  private player: PlayerEntity;
  private enemies: EnemyEntity[] = [];
  private props: PropEntity[] = [];
  private thrownProps: ThrownPropEntity[] = [];
  private pickups: PickupEntity[] = [];
  private bonusCar: BonusCarEntity | null = null;
  private popups: ImpactPopup[] = [];
  private sparks: SparkParticle[] = [];
  private bursts: HitBurst[] = [];
  private slashes: SlashArc[] = [];
  private afterimages: Afterimage[] = [];
  private smoke: SmokePuff[] = [];
  private rain: RainDrop[] = [];
  private embers: EmberParticle[] = [];
  private elevatorFloor = 12;

  private targetEnemy: TargetHudInfo | null = null;
  private targetEnemyTimer = 0;

  private stageTimer = 99;
  private hiScore = 0;
  private continueTimer = 9.9;
  private bannerText = '';
  private bannerSub = '';
  private bannerTimer = 0;
  private goPrompt = false;
  private bonusComplete = false;
  private stageClearDelay = 0;

  private hitstopTimer = 0;
  private shakeTimer = 0;
  private shakeIntensity = 0;
  private worldTime = 0;
  private hudEmitAccum = 0;
  private rafId = 0;
  private lastFrameMs = 0;

  constructor(canvas: HTMLCanvasElement, onHudUpdate: (hud: HudSnapshot) => void) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Could not initialize 2D context');
    this.ctx = ctx;
    this.onHudUpdate = onHudUpdate;

    try {
      const saved = localStorage.getItem(HI_SCORE_KEY);
      if (saved) this.hiScore = parseInt(saved, 10) || 0;
    } catch {
      this.hiScore = 0;
    }

    this.player = this.createInitialPlayer();
    this.initRain();
    this.initEmbers();
    this.handleResize();
    window.addEventListener('resize', this.handleResize);
    this.emitHud();
    void this.bootAssets();
  }

  private async bootAssets() {
    this.assets = await loadAllAssets((ratio) => {
      this.loadProgress = ratio;
      this.emitHud();
    });
    this.phase = 'title';
    this.stage = STAGES[0];
    this.emitHud();
    this.lastFrameMs = performance.now();
    this.rafId = requestAnimationFrame(this.loop);
  }

  private handleResize = () => {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const parent = this.canvas.parentElement;
    const w = parent ? parent.clientWidth : window.innerWidth;
    const h = parent ? parent.clientHeight : window.innerHeight;
    this.canvas.width = Math.max(1, Math.floor(w * dpr));
    this.canvas.height = Math.max(1, Math.floor(h * dpr));
  };

  private initRain() {
    this.rain = [];
    for (let i = 0; i < 85; i++) {
      this.rain.push({
        x: Math.random() * (LOGICAL_W + 240),
        y: Math.random() * LOGICAL_H,
        len: 18 + Math.random() * 24,
        speed: 820 + Math.random() * 340,
        alpha: 0.16 + Math.random() * 0.24,
      });
    }
  }

  private initEmbers() {
    this.embers = [];
    for (let i = 0; i < 42; i++) {
      this.embers.push({
        x: Math.random() * LOGICAL_W,
        y: Math.random() * LOGICAL_H,
        vx: -18 - Math.random() * 28,
        vy: -22 - Math.random() * 44,
        size: 2.5 + Math.random() * 4,
        alpha: 0.4 + Math.random() * 0.55,
        color: i % 3 === 0 ? '#ff6fa8' : i % 2 === 0 ? '#ffd047' : '#ff6a2b',
      });
    }
  }

  private createInitialPlayer(): PlayerEntity {
    return {
      x: 240,
      z: 590,
      y: 0,
      vx: 0,
      vz: 0,
      vy: 0,
      facing: 1,
      hp: 100,
      maxHp: 100,
      lives: 3,
      credits: 3,
      score: 0,
      action: 'idle',
      actionTimer: 0,
      actionDuration: 0,
      comboStep: 0,
      comboWindow: 0,
      hitCount: 0,
      comboDisplayTimer: 0,
      invulnTimer: 0,
      hitIds: new Set(),
      grabTargetId: null,
      grabKneesLeft: 2,
      grabTimer: 0,
      weapon: 'none',
      weaponHits: 0,
      weaponDropHits: 0,
      carriedProp: null,
      animTime: 0,
      flashTimer: 0,
      wallJumpUsed: false,
      guardTime: 0,
      finisherToggle: 0,
    };
  }

  // --- Public UI Controls ---

  public startNewGame(startStageId?: StageId) {
    this.sound.unlock();
    this.sound.play('coin');
    this.player = this.createInitialPlayer();
    if (startStageId !== undefined) {
      const idx = this.stageOrder.indexOf(startStageId);
      this.stageOrderIndex = idx >= 0 ? idx : 0;
    } else {
      this.stageOrderIndex = 0;
    }
    this.loadStage(this.stageOrder[this.stageOrderIndex]);
    this.phase = 'playing';
    this.emitHud();
  }

  public togglePause() {
    if (this.phase === 'playing') {
      this.phase = 'paused';
      this.emitHud();
    } else if (this.phase === 'paused') {
      this.phase = 'playing';
      this.emitHud();
    }
  }

  public useContinue() {
    if (this.phase !== 'continue' || this.player.credits <= 0) return;
    this.sound.play('coin');
    this.player.credits -= 1;
    this.player.lives = 3;
    this.player.hp = this.player.maxHp;
    this.player.action = 'idle';
    this.player.invulnTimer = 2.4;
    this.player.y = 0;
    this.player.vy = 0;
    this.phase = 'playing';
    this.showBanner('CONTINUE! FIGHT ON!', 'INVINCIBLE RECOVERY', 1.7);
    this.emitHud();
  }

  public returnToTitle() {
    this.sound.stopBgm();
    this.phase = 'title';
    this.stage = STAGES[0];
    this.cameraX = 0;
    this.emitHud();
  }

  public toggleMute() {
    this.sound.setMuted(!this.sound.isMuted());
    this.emitHud();
  }

  public advanceNextStage() {
    this.stageOrderIndex++;
    if (this.stageOrderIndex >= this.stageOrder.length) {
      this.phase = 'victory';
      this.sound.stopBgm();
      this.sound.play('stage_clear');
      this.emitHud();
      return;
    }
    this.loadStage(this.stageOrder[this.stageOrderIndex]);
    this.phase = 'playing';
    this.emitHud();
  }

  private loadStage(stageId: StageId) {
    this.stage = STAGES[stageId];
    this.cameraX = 0;
    this.lockX = null;
    this.waveIndex = 0;
    this.waveActive = false;
    this.pendingSpawns = [];
    this.enemies = [];
    this.thrownProps = [];
    this.pickups = [];
    this.elevatorFloor = 12;
    this.popups = [];
    this.sparks = [];
    this.bursts = [];
    this.slashes = [];
    this.afterimages = [];
    this.smoke = [];
    this.targetEnemy = null;
    this.targetEnemyTimer = 0;
    this.goPrompt = false;
    this.bonusComplete = false;
    this.stageClearDelay = 0;
    this.stageTimer = this.stage.timeLimit;

    // Position KAI firmly on the flat street/subway floor, recover 35 HP between stages
    this.player.x = this.stage.isBonusCar ? 250 : 210;
    this.player.z = Math.round((this.stage.zMin + this.stage.zMax) * 0.5);
    this.player.y = 0;
    this.player.vx = 0;
    this.player.vz = 0;
    this.player.vy = 0;
    this.player.facing = 1;
    this.player.action = 'idle';
    this.player.actionTimer = 0;
    this.player.grabTargetId = null;
    this.player.carriedProp = null;
    this.player.guardTime = 0;
    this.player.invulnTimer = 1.2;
    this.player.hp = Math.min(this.player.maxHp, this.player.hp + 35);

    this.props = this.stage.props.map((p) => ({
      id: this.nextEntityId++,
      kind: p.kind,
      x: p.x,
      z: p.z,
      hp: 30,
      maxHp: 30,
      drop: p.drop,
      hitFlash: 0,
      shakeTimer: 0,
      broken: false,
    }));

    if (this.stage.isBonusCar) {
      this.bonusCar = {
        x: 690,
        z: 632,
        hp: 360,
        maxHp: 360,
        hitFlash: 0,
        shakeTimer: 0,
        destroyed: false,
        explosionTimer: 0,
      };
      this.targetEnemy = {
        name: 'CYBER COUPE',
        portrait: 'car',
        hp: 360,
        maxHp: 360,
        isBoss: false,
      };
      this.targetEnemyTimer = 99;
    } else {
      this.bonusCar = null;
    }

    this.sound.setBgmMode(this.stage.bgm);
    this.sound.startBgm();
    this.showBanner(this.stage.title, this.stage.subtitle, 2.4);
  }

  private showBanner(text: string, sub = '', duration = 2.0) {
    this.bannerText = text;
    this.bannerSub = sub;
    this.bannerTimer = duration;
  }

  private addScore(points: number) {
    this.player.score += points;
    if (this.player.score > this.hiScore) {
      this.hiScore = this.player.score;
      try {
        localStorage.setItem(HI_SCORE_KEY, String(this.hiScore));
      } catch {
        // ignore
      }
    }
  }

  // --- Main Loop ---

  private loop = (nowMs: number) => {
    const rawDt = (nowMs - this.lastFrameMs) / 1000;
    this.lastFrameMs = nowMs;
    const dt = Math.min(0.05, Math.max(0.001, rawDt));

    this.update(dt);
    this.render();

    this.rafId = requestAnimationFrame(this.loop);
  };

  private update(dt: number) {
    this.worldTime += dt;
    this.updateRain(dt);

    const snap = this.input.sample();
    if (snap.mute) this.toggleMute();
    if (snap.pause && (this.phase === 'playing' || this.phase === 'paused')) {
      this.togglePause();
      return;
    }
    if (snap.restart && this.phase !== 'title' && this.phase !== 'loading') {
      this.startNewGame();
      return;
    }

    if (this.phase === 'title') {
      this.player.animTime += dt;
      return;
    }

    if (this.phase === 'continue') {
      this.continueTimer -= dt;
      if (snap.attackPressed || snap.jump) {
        this.useContinue();
        return;
      }
      if (this.continueTimer <= 0) {
        this.phase = 'gameover';
        this.sound.stopBgm();
      }
      this.hudEmitAccum += dt;
      if (this.hudEmitAccum >= 0.08) {
        this.hudEmitAccum = 0;
        this.emitHud();
      }
      return;
    }

    if (this.phase === 'stage_clear') {
      this.stageClearDelay -= dt;
      this.updateEffects(dt);
      if (this.stageClearDelay <= 0 || snap.attackPressed || snap.jump) {
        this.advanceNextStage();
      }
      this.hudEmitAccum += dt;
      if (this.hudEmitAccum >= 0.08) {
        this.hudEmitAccum = 0;
        this.emitHud();
      }
      return;
    }

    if (this.phase !== 'playing') return;

    if (this.bannerTimer > 0) this.bannerTimer = Math.max(0, this.bannerTimer - dt);
    if (this.shakeTimer > 0) this.shakeTimer = Math.max(0, this.shakeTimer - dt);
    if (this.targetEnemyTimer > 0 && !this.stage.isBonusCar) {
      this.targetEnemyTimer -= dt;
      if (this.targetEnemyTimer <= 0) this.targetEnemy = null;
    }

    // Hitstop freeze frames for crunchy Capcom arcade impact
    if (this.hitstopTimer > 0) {
      this.hitstopTimer = Math.max(0, this.hitstopTimer - dt);
      this.updateEffects(dt * 0.25);
      return;
    }

    // Countdown stage timer
    this.stageTimer = Math.max(0, this.stageTimer - dt);
    if (this.stageTimer <= 0) {
      if (this.stage.isBonusCar) {
        this.finishBonusStage(false);
        return;
      } else {
        this.damagePlayer(999, (this.player.facing === 1 ? -1 : 1));
      }
    }

    this.updateWaves(dt);
    this.updatePlayer(dt, snap);
    this.updateEnemies(dt);
    this.updatePropsAndPickups(dt);
    this.updateThrownProps(dt);
    this.updateBonusCar(dt);
    this.updateCamera(dt);
    this.updateEffects(dt);
    if (this.stage.hasEmbers) this.updateEmbers(dt);
    if (this.stage.isElevator) {
      this.elevatorFloor = Math.min(88, 12 + this.waveIndex * 28 + Math.floor((this.worldTime * 1.8) % 24));
    }

    // Emit HUD at ~20Hz for smooth bars
    this.hudEmitAccum += dt;
    if (this.hudEmitAccum >= 0.05) {
      this.hudEmitAccum = 0;
      this.emitHud();
    }
  }

  // --- Waves & Spawning ---

  private updateWaves(dt: number) {
    if (this.stage.isBonusCar) return;

    // Trigger next wave when camera/player reaches triggerX
    if (!this.waveActive && this.waveIndex < this.stage.waves.length) {
      const nextWave = this.stage.waves[this.waveIndex];
      if (this.player.x >= nextWave.triggerX) {
        this.waveActive = true;
        this.lockX = Math.max(0, Math.min(this.stage.worldLength - LOGICAL_W, nextWave.lockX));
        this.goPrompt = false;
        this.pendingSpawns = nextWave.spawns.map((s) => ({
          archetype: s.archetype,
          name: s.name,
          side: s.side,
          z: s.z,
          timer: s.delay,
          dropIn: s.dropIn,
        }));
        if (nextWave.banner) {
          this.showBanner(nextWave.banner, nextWave.isBossWave ? 'DEFEAT THE STAGE BOSS!' : '', 2.3);
        }
        if (nextWave.isBossWave) {
          this.sound.play('boss_warning');
          this.sound.setBgmMode('boss');
        }
      }
    }

    // Drain pending spawns
    for (let i = this.pendingSpawns.length - 1; i >= 0; i--) {
      this.pendingSpawns[i].timer -= dt;
      if (this.pendingSpawns[i].timer <= 0) {
        const sp = this.pendingSpawns[i];
        this.pendingSpawns.splice(i, 1);
        this.spawnEnemy(sp.archetype, sp.name, sp.side, sp.z, sp.dropIn);
      }
    }

    // Check wave completion
    if (this.waveActive && this.pendingSpawns.length === 0) {
      const aliveCount = this.enemies.filter((e) => !e.dead).length;
      if (aliveCount === 0) {
        this.waveActive = false;
        this.lockX = null;
        this.waveIndex++;
        if (this.waveIndex >= this.stage.waves.length) {
          // Stage Cleared!
          this.sound.play('stage_clear');
          this.addScore(5000 + Math.floor(this.stageTimer) * 50);
          this.showBanner('STAGE CLEAR!', `TIME BONUS +${Math.floor(this.stageTimer) * 50}`, 3.0);
          this.phase = 'stage_clear';
          this.stageClearDelay = 3.2;
          this.emitHud();
        } else {
          this.goPrompt = !this.stage.isElevator;
          this.sound.play('pickup');
        }
      }
    }
  }

  private spawnEnemy(
    archetype: EnemyArchetype,
    displayName: string,
    side: 'left' | 'right',
    z: number,
    dropIn = false
  ) {
    const camLeft = this.lockX ?? this.cameraX;
    const x = dropIn
      ? side === 'left'
        ? camLeft + 220 + Math.random() * 140
        : camLeft + LOGICAL_W - 220 - Math.random() * 140
      : side === 'left'
        ? camLeft - 70
        : camLeft + LOGICAL_W + 70;
    const stats: Record<
      EnemyArchetype,
      { hp: number; speed: number; damage: number; scale: number; portrait: PortraitKey; isBoss: boolean }
    > = {
      bredd: { hp: 72, speed: 165, damage: 10, scale: 1.0, portrait: 'bredd', isBoss: false },
      dug: { hp: 64, speed: 205, damage: 9, scale: 0.98, portrait: 'dug', isBoss: false },
      simons: { hp: 82, speed: 185, damage: 12, scale: 1.02, portrait: 'simons', isBoss: false },
      goliath: { hp: 165, speed: 140, damage: 18, scale: 1.18, portrait: 'goliath', isBoss: false },
      kagemaru: { hp: 310, speed: 215, damage: 16, scale: 1.14, portrait: 'kagemaru', isBoss: true },
    };
    const st = stats[archetype];
    const enemy: EnemyEntity = {
      id: this.nextEntityId++,
      archetype,
      displayName,
      portrait: st.portrait,
      isBoss: st.isBoss,
      x,
      z: Math.max(this.stage.zMin, Math.min(this.stage.zMax, z)),
      y: dropIn ? 480 : 0,
      vx: 0,
      vz: 0,
      vy: dropIn ? -120 : 0,
      facing: side === 'left' ? 1 : -1,
      hp: st.hp,
      maxHp: st.hp,
      speed: st.speed,
      damage: st.damage,
      scale: st.scale,
      action: 'walk',
      actionTimer: 0,
      actionDuration: 0,
      aiCooldown: 0.45 + Math.random() * 0.55,
      aiMode: archetype === 'dug' ? 'flank' : archetype === 'goliath' ? 'lineup_charge' : 'stalk',
      aiTimer: 0.6 + Math.random() * 0.8,
      evadeCooldown: 0.4 + Math.random() * 0.5,
      preferredSide: side === 'left' ? -1 : 1,
      strafeDir: Math.random() < 0.5 ? 1 : -1,
      pacePhase: Math.random() * Math.PI * 2,
      hitFlash: 0,
      invulnTimer: 0,
      didHit: false,
      animTime: Math.random() * 5,
      thrownHitIds: new Set(),
      dead: false,
      fadeTimer: 1.1,
    };
    this.enemies.push(enemy);
    if (enemy.isBoss) {
      this.setTargetHud(enemy);
    }
  }

  private setTargetHud(enemy: EnemyEntity) {
    this.targetEnemy = {
      name: enemy.displayName,
      portrait: enemy.portrait,
      hp: Math.max(0, enemy.hp),
      maxHp: enemy.maxHp,
      isBoss: enemy.isBoss,
    };
    this.targetEnemyTimer = enemy.isBoss ? 99 : 4.5;
  }

  // --- Player Combat & Final Fight Guy Mechanics ---

  private getDepthScale(z: number): number {
    const span = Math.max(1, this.stage.zMax - this.stage.zMin);
    const t = Math.max(0, Math.min(1, (z - this.stage.zMin) / span));
    return 0.88 + t * 0.16;
  }

  private countNearbyEnemies(radiusX: number, radiusZ: number): number {
    let count = 0;
    for (const e of this.enemies) {
      if (e.dead || e.action === 'knockdown' || e.action === 'thrown') continue;
      if (Math.abs(e.x - this.player.x) <= radiusX && Math.abs(e.z - this.player.z) <= radiusZ) {
        count++;
      }
    }
    return count;
  }

  private hasMidRangeEnemyAhead(): boolean {
    const p = this.player;
    for (const e of this.enemies) {
      if (e.dead || e.action === 'knockdown' || e.action === 'thrown') continue;
      const dx = (e.x - p.x) * p.facing;
      const dz = Math.abs(e.z - p.z);
      if (dx >= 150 && dx <= 315 && dz <= 68) return true;
    }
    return false;
  }

  private updatePlayer(dt: number, snap: ReturnType<InputManager['sample']>) {
    const p = this.player;
    p.animTime += dt;
    if (p.invulnTimer > 0) p.invulnTimer = Math.max(0, p.invulnTimer - dt);
    if (p.flashTimer > 0) p.flashTimer = Math.max(0, p.flashTimer - dt);
    if (p.comboWindow > 0) {
      p.comboWindow -= dt;
      if (p.comboWindow <= 0) p.comboStep = 0;
    }
    if (p.comboDisplayTimer > 0) {
      p.comboDisplayTimer -= dt;
      if (p.comboDisplayTimer <= 0) p.hitCount = 0;
    }

    const leftBound = (this.lockX ?? this.cameraX) + 46;
    const rightBound = (this.lockX ?? this.cameraX) + LOGICAL_W - 46;
    const wantsAttack = snap.attackPressed || snap.attackHeld;

    // Airtight gravity: never allow KAI to remain stuck floating in mid-air in ANY non-jump state!
    if (
      p.action !== 'jump' &&
      p.action !== 'jump_kick' &&
      p.action !== 'wall_jump' &&
      (p.y > 0 || p.vy !== 0)
    ) {
      p.y += p.vy * dt;
      p.vy -= GRAVITY * dt;
      if (p.y <= 0) {
        p.y = 0;
        p.vy = 0;
      }
    }

    // Left-Click Guard: responsive cancel from idle, walk, or attack recovery (when grounded & not hurt/down)
    if (
      snap.guardHeld &&
      p.y <= 2 &&
      p.action !== 'hurt' &&
      p.action !== 'down' &&
      p.action !== 'megacrash' &&
      p.action !== 'uppercut' &&
      !p.carriedProp
    ) {
      this.releaseGrab();
      if (p.action !== 'guard') {
        p.action = 'guard';
        p.guardTime = 0;
        p.vx = 0;
        p.vz = 0;
      } else {
        p.guardTime += dt;
      }
      if (snap.moveX > 0.25) p.facing = 1;
      else if (snap.moveX < -0.25) p.facing = -1;
      return;
    } else if (p.action === 'guard') {
      p.action = 'idle';
      p.guardTime = 0;
    }

    // Grab Hold State (Auto-grapple! Right-click press OR hold chains Knee x2 -> Shoulder Throw!)
    if (p.action === 'grab_hold') {
      const target = this.enemies.find((e) => e.id === p.grabTargetId && !e.dead);
      if (!target) {
        this.releaseGrab();
      } else {
        p.grabTimer -= dt;
        target.x = p.x + p.facing * 74;
        target.z = p.z + 1;
        target.facing = (p.facing === 1 ? -1 : 1) as 1 | -1;
        target.action = 'grabbed';

        if (p.grabTimer <= 0) {
          this.releaseGrab();
        } else if (wantsAttack) {
          const holdingOpposite =
            (snap.moveX < -0.35 && p.facing === 1) || (snap.moveX > 0.35 && p.facing === -1);
          if (holdingOpposite || p.grabKneesLeft <= 0) {
            const throwDir: 1 | -1 =
              snap.moveX < -0.35 ? -1 : snap.moveX > 0.35 ? 1 : (p.facing === 1 ? -1 : 1);
            this.executeShoulderThrow(target, throwDir);
          } else {
            p.grabKneesLeft--;
            p.grabTimer = 1.1;
            p.action = 'grab_knee';
            p.actionTimer = 0;
            p.actionDuration = 0.2;
            this.sound.play('knee');
            this.applyDamageToEnemy(target, 16, false, p.facing * 20, 0, 'KNEE!');
            this.hitstopTimer = 0.045;
          }
        } else if (snap.jump) {
          this.releaseGrab();
          this.startJump(snap.moveX);
        }
        return;
      }
    }

    // Active action timers
    const isKatanaSlash =
      p.action === 'katana_down' ||
      p.action === 'katana_up' ||
      p.action === 'katana_horiz1' ||
      p.action === 'katana_horiz2' ||
      p.action === 'katana_spin';

    if (
      p.action === 'attack1' ||
      p.action === 'attack2' ||
      p.action === 'attack3' ||
      p.action === 'attack4' ||
      isKatanaSlash ||
      p.action === 'lift_throw' ||
      p.action === 'grab_knee' ||
      p.action === 'grab_throw' ||
      p.action === 'uppercut' ||
      p.action === 'dash' ||
      p.action === 'megacrash' ||
      p.action === 'hurt' ||
      p.action === 'down'
    ) {
      p.actionTimer += dt;

      // Allow steering facing smoothly between chained hits
      if (
        (p.action === 'attack1' ||
          p.action === 'attack2' ||
          p.action === 'attack3' ||
          p.action === 'katana_down' ||
          p.action === 'katana_up' ||
          p.action === 'katana_horiz1' ||
          p.action === 'katana_horiz2') &&
        p.actionTimer >= p.actionDuration * 0.55
      ) {
        if (snap.moveX > 0.3) p.facing = 1;
        else if (snap.moveX < -0.3) p.facing = -1;
      }

      // Active attack hitboxes
      if (isKatanaSlash) {
        const frac = p.actionTimer / p.actionDuration;
        if (p.action === 'katana_spin') {
          // 360-degree full-body spinning Nade-giri finisher sweeps ALL around KAI!
          p.x += p.facing * 120 * dt;
          if (frac >= 0.14 && frac <= 0.82) {
            this.checkPlayerHitbox360(215, 86, 40);
          }
          if (Math.floor(p.actionTimer * 38) !== Math.floor((p.actionTimer - dt) * 38)) {
            this.spawnAfterimage('kai_punch', '#00f2ff');
          }
        } else {
          if (frac >= 0.16 && frac <= 0.72) {
            const isHoriz = p.action === 'katana_horiz1' || p.action === 'katana_horiz2';
            const reach = isHoriz ? 202 : 184;
            const dmg = p.action === 'katana_horiz2' ? 28 : 24;
            this.checkPlayerHitbox(
              reach,
              64,
              dmg,
              false,
              p.facing * (isHoriz ? 130 : 85),
              p.action === 'katana_up' ? 140 : 0
            );
          }
          // Smooth automatic chaining: Down -> Up -> Horiz L->R -> Horiz R->L -> 360° Spin Nade-giri!
          const chainAt = snap.attackPressed ? 0.54 : 0.8;
          if (wantsAttack && p.actionTimer >= p.actionDuration * chainAt) {
            this.startAutoChainAttack(snap.moveX);
            return;
          }
        }
      } else if (p.action === 'attack1' || p.action === 'attack2' || p.action === 'attack3' || p.action === 'attack4') {
        const frac = p.actionTimer / p.actionDuration;
        if (frac >= 0.16 && frac <= 0.68) {
          const isFinisher = p.action === 'attack4';
          const range = isFinisher ? 146 : 128;
          const dmg = isFinisher ? 26 : p.action === 'attack3' ? 18 : 14;
          this.checkPlayerHitbox(
            range,
            58,
            dmg,
            isFinisher,
            isFinisher ? p.facing * 520 : p.facing * 95,
            isFinisher ? 440 : 0
          );
        }
        const chainAt = snap.attackPressed ? 0.52 : 0.82;
        if (wantsAttack && p.action !== 'attack4' && p.actionTimer >= p.actionDuration * chainAt) {
          this.startAutoChainAttack(snap.moveX);
          return;
        }
      } else if (p.action === 'uppercut') {
        if (p.actionTimer < 0.28) {
          this.checkPlayerHitbox(138, 64, 28, true, p.facing * 260, 620);
        }
        if (Math.floor(p.actionTimer * 35) !== Math.floor((p.actionTimer - dt) * 35)) {
          this.spawnAfterimage('kai_upper', '#00f2ff');
        }
      } else if (p.action === 'dash') {
        p.x += p.vx * dt;
        const isKatana = p.weapon === 'katana';
        this.checkPlayerHitbox(isKatana ? 175 : 138, 60, isKatana ? 30 : 22, false, p.facing * 180, 0);
        if (Math.floor(p.actionTimer * 40) !== Math.floor((p.actionTimer - dt) * 40)) {
          this.spawnAfterimage('kai_kick', '#00f2ff');
        }
        if (wantsAttack && p.actionTimer >= p.actionDuration * 0.85) {
          this.startAutoChainAttack(snap.moveX);
          return;
        }
      } else if (p.action === 'megacrash') {
        p.x += p.vx * dt;
        this.checkPlayerHitbox360(175, 74, 24);
        if (Math.floor(p.actionTimer * 35) !== Math.floor((p.actionTimer - dt) * 35)) {
          this.spawnAfterimage('kai_hurricane', '#ff2e97');
        }
      } else if (p.action === 'hurt' || p.action === 'down') {
        p.x += p.vx * dt;
        p.vx *= Math.pow(0.08, dt);
      }

      p.x = Math.max(leftBound, Math.min(rightBound, p.x));

      const landedOrGrounded = p.action !== 'uppercut' || p.y <= 0;
      if (p.actionTimer >= p.actionDuration && landedOrGrounded) {
        if (p.action === 'grab_knee') {
          const target = this.enemies.find((e) => e.id === p.grabTargetId && !e.dead);
          if (target) {
            p.action = 'grab_hold';
            p.actionTimer = 0;
          } else {
            this.releaseGrab();
            p.action = 'idle';
          }
        } else if (p.action === 'down') {
          p.invulnTimer = 1.6;
          p.action = 'idle';
        } else {
          p.action = 'idle';
        }
      }
      return;
    }

    // Jump & Air Kick & Guy's Wall Triangle Jump!
    if (p.action === 'jump' || p.action === 'jump_kick' || p.action === 'wall_jump') {
      p.x += p.vx * dt;
      p.z += snap.moveZ * 170 * dt;
      p.y += p.vy * dt;
      p.vy -= GRAVITY * dt;

      const nearLeftWall = p.x <= leftBound + 18;
      const nearRightWall = p.x >= rightBound - 18;
      if (snap.jump && !p.wallJumpUsed && p.y > 35 && (nearLeftWall || nearRightWall)) {
        p.wallJumpUsed = true;
        p.facing = nearLeftWall ? 1 : -1;
        p.vx = p.facing * 520;
        p.vy = 760;
        p.action = 'wall_jump';
        this.sound.play('jump');
        this.spawnBurst(p.x, p.z - p.y - 110, '#00f2ff', false);
        this.spawnPopup(p.x, p.z - p.y - 190, 'WALL JUMP!', '#00f2ff', 1.1);
      }

      if (wantsAttack && p.action !== 'jump_kick') {
        p.action = 'jump_kick';
        p.hitIds.clear();
        this.sound.play('dash');
      }

      if (p.action === 'jump_kick') {
        this.checkPlayerHitbox(148, 58, 22, true, p.facing * 360, 260);
      }

      p.x = Math.max(leftBound, Math.min(rightBound, p.x));
      p.z = Math.max(this.stage.zMin, Math.min(this.stage.zMax, p.z));

      if (p.y <= 0) {
        p.y = 0;
        p.vy = 0;
        p.vx = 0;
        p.action = 'idle';
        p.wallJumpUsed = false;
      }
      return;
    }

    // Grounded movement (Idle / Walk)
    const carryMult = p.carriedProp ? 0.78 : 1.0;
    const speedX = 335 * carryMult;
    const speedZ = 205 * carryMult;
    p.vx = snap.moveX * speedX;
    p.vz = snap.moveZ * speedZ;
    p.x += p.vx * dt;
    p.z += p.vz * dt;

    if (snap.moveX > 0.1) p.facing = 1;
    else if (snap.moveX < -0.1) p.facing = -1;

    p.x = Math.max(leftBound, Math.min(rightBound, p.x));
    p.z = Math.max(this.stage.zMin, Math.min(this.stage.zMax, p.z));

    p.action = Math.hypot(p.vx, p.vz) > 15 ? 'walk' : 'idle';

    // Auto-Grapple Check (Only when not carrying a heavy object overhead!)
    if (!p.carriedProp && Math.abs(snap.moveX) > 0.2 && !wantsAttack) {
      for (const e of this.enemies) {
        if (
          e.dead ||
          e.isBoss ||
          e.y > 10 ||
          e.action === 'knockdown' ||
          e.action === 'thrown' ||
          e.action === 'getup' ||
          e.action === 'grabbed' ||
          e.invulnTimer > 0
        ) {
          continue;
        }
        const dx = e.x - p.x;
        const dz = Math.abs(e.z - p.z);
        if (Math.abs(dx) < 60 && dz < 32 && Math.sign(dx) === p.facing) {
          p.action = 'grab_hold';
          p.grabTargetId = e.id;
          p.grabKneesLeft = 2;
          p.grabTimer = 1.6;
          e.action = 'grabbed';
          e.vx = 0;
          e.vz = 0;
          this.sound.play('grab');
          this.setTargetHud(e);
          this.spawnPopup(p.x + p.facing * 45, p.z - 210, 'GRAB!', '#ffe140', 0.95);
          return;
        }
      }
    }

    // Unified Right-Click Action: Hurl Carried Object / Lift Crate or Drum Overhead / Auto-Chain Combo!
    if (p.carriedProp && snap.attackPressed) {
      this.throwCarriedProp();
      return;
    }
    if (!p.carriedProp && snap.attackPressed && p.weapon === 'none') {
      if (this.tryLiftNearbyProp()) return;
    }
    if (!p.carriedProp && wantsAttack) {
      this.startAutoChainAttack(snap.moveX);
      return;
    }

    if (!p.carriedProp && snap.jump) {
      this.startJump(snap.moveX);
      return;
    }
  }

  private startJump(moveX: number) {
    const p = this.player;
    p.action = 'jump';
    p.vy = 860;
    p.vx = moveX * 330;
    p.wallJumpUsed = false;
    this.sound.play('jump');
  }

  private startAutoChainAttack(moveX: number) {
    const p = this.player;

    // === 5-STAGE SAMURAI KATANA DANCE AUTO-COMBO ===
    // Downward Cleave -> Rising Slash -> Horiz L->R -> Horiz R->L -> 360° Full-Body Spin Nade-giri!
    if (p.weapon === 'katana') {
      p.comboStep = p.comboWindow > 0 ? (p.comboStep % 5) + 1 : 1;
      p.comboWindow = 0.65;
      p.hitIds.clear();
      p.actionTimer = 0;

      const dScale = this.getDepthScale(p.z);
      if (p.comboStep === 1) {
        p.action = 'katana_down';
        p.actionDuration = 0.21;
        p.x += p.facing * 12;
        this.sound.play('katana');
        this.slashes.push({
          kind: 'down',
          x: p.x + p.facing * 72 * dScale,
          y: p.z - 132 * dScale,
          facing: p.facing,
          color: '#00f2ff',
          radius: 125 * dScale,
          life: 0.2,
          maxLife: 0.2,
        });
      } else if (p.comboStep === 2) {
        p.action = 'katana_up';
        p.actionDuration = 0.21;
        p.x += p.facing * 12;
        this.sound.play('katana');
        this.slashes.push({
          kind: 'up',
          x: p.x + p.facing * 74 * dScale,
          y: p.z - 135 * dScale,
          facing: p.facing,
          color: '#5cf8ff',
          radius: 128 * dScale,
          life: 0.2,
          maxLife: 0.2,
        });
      } else if (p.comboStep === 3) {
        p.action = 'katana_horiz1';
        p.actionDuration = 0.22;
        p.x += p.facing * 16;
        this.sound.play('katana');
        this.slashes.push({
          kind: 'horiz_r',
          x: p.x + p.facing * 92 * dScale,
          y: p.z - 132 * dScale,
          facing: p.facing,
          color: '#00f2ff',
          radius: 155 * dScale,
          life: 0.2,
          maxLife: 0.2,
        });
      } else if (p.comboStep === 4) {
        p.action = 'katana_horiz2';
        p.actionDuration = 0.23;
        p.x += p.facing * 16;
        this.sound.play('katana');
        this.slashes.push({
          kind: 'horiz_l',
          x: p.x + p.facing * 92 * dScale,
          y: p.z - 122 * dScale,
          facing: p.facing,
          color: '#ff2e97',
          radius: 162 * dScale,
          life: 0.22,
          maxLife: 0.22,
        });
      } else {
        // Step 5: Full-Body 360° Spinning Nade-Giri (撫で斬り)!
        p.action = 'katana_spin';
        p.actionDuration = 0.44;
        p.invulnTimer = 0.44;
        p.x += p.facing * 20;
        this.sound.play('katana');
        this.sound.play('megacrash');
        this.triggerShake(0.2, 9);
        this.spawnPopup(p.x, p.z - 225, '撫で斬り! NADE-GIRI!', '#00f2ff', 1.25);
        this.slashes.push({
          kind: 'spin360',
          x: p.x,
          y: p.z - 125 * dScale,
          facing: p.facing,
          color: '#ff2e97',
          radius: 205 * dScale,
          life: 0.36,
          maxLife: 0.36,
        });
      }
      return;
    }

    // Smart gap-closer: if starting fresh while moving toward a mid-range enemy, auto-Blitz!
    if (p.comboStep === 0 && Math.abs(moveX) > 0.35 && this.hasMidRangeEnemyAhead()) {
      p.action = 'dash';
      p.actionTimer = 0;
      p.actionDuration = 0.28;
      p.vx = p.facing * 660;
      p.invulnTimer = 0.18;
      p.hitIds.clear();
      p.comboStep = 1;
      p.comboWindow = 0.65;
      this.sound.play('dash');
      this.spawnPopup(p.x, p.z - 190, 'BLITZ!', '#00f2ff', 0.95);
      return;
    }

    p.comboStep = p.comboWindow > 0 ? (p.comboStep % 4) + 1 : 1;
    p.comboWindow = 0.58;
    p.hitIds.clear();
    p.actionTimer = 0;

    // Step 4 is a smart automatic spectacle finisher!
    if (p.comboStep === 4) {
      const nearby = this.countNearbyEnemies(190, 75);
      if (nearby >= 2) {
        p.action = 'megacrash';
        p.actionDuration = 0.44;
        p.invulnTimer = 0.46;
        p.vx = p.facing * 80;
        p.vz = 0;
        this.sound.play('megacrash');
        this.spawnPopup(p.x, p.z - 220, 'HURRICANE CRASH!', '#00f2ff', 1.2);
        this.triggerShake(0.16, 7);
        return;
      }

      p.finisherToggle = (p.finisherToggle + 1) % 2;
      if (p.finisherToggle === 1) {
        p.action = 'uppercut';
        p.actionDuration = 0.42;
        p.vy = 640;
        p.vx = p.facing * 115;
        p.invulnTimer = 0.2;
        this.sound.play('uppercut');
        this.spawnPopup(p.x, p.z - 220, 'DRAGON UPPER!', '#ff9d2e', 1.05);
        return;
      }
    }

    const durations = [0.19, 0.2, 0.25, 0.34];
    p.actionDuration = durations[p.comboStep - 1];
    p.action = `attack${p.comboStep}` as PlayerEntity['action'];
    p.x += p.facing * (p.comboStep === 4 ? 18 : 8);
    if (p.comboStep >= 3) {
      this.sound.play('dash');
    }
  }

  private releaseGrab() {
    const p = this.player;
    if (p.grabTargetId !== null) {
      const target = this.enemies.find((e) => e.id === p.grabTargetId);
      if (target && target.action === 'grabbed') {
        target.action = 'idle';
      }
      p.grabTargetId = null;
    }
  }

  private executeShoulderThrow(target: EnemyEntity, throwDir: 1 | -1) {
    const p = this.player;
    p.grabTargetId = null;
    p.facing = throwDir;
    p.action = 'grab_throw';
    p.actionTimer = 0;
    p.actionDuration = 0.34;
    p.invulnTimer = 0.42;

    target.action = 'thrown';
    target.actionTimer = 0;
    target.actionDuration = 1.2;
    target.vx = throwDir * 740;
    target.vy = 420;
    target.y = 45;
    target.thrownHitIds.clear();
    target.hp -= 24;
    this.setTargetHud(target);
    this.addScore(400);
    p.hitCount++;
    p.comboDisplayTimer = 2.4;

    this.sound.play('throw');
    this.triggerShake(0.18, 9);
    this.spawnBurst(p.x + throwDir * 60, p.z - 150, '#ffe140', true);
    this.spawnPopup(p.x + throwDir * 50, p.z - 220, 'SHOULDER THROW!', '#ffe140', 1.15);

    if (target.hp <= 0) {
      target.hp = 0;
      this.markEnemyKo(target);
    }
  }

  private checkPlayerHitbox(
    reachX: number,
    reachZ: number,
    damage: number,
    knockdown: boolean,
    knockVx: number,
    knockVy: number
  ) {
    const p = this.player;
    let landedAny = false;

    // 1. Enemies
    for (const e of this.enemies) {
      if (e.dead || e.invulnTimer > 0 || e.action === 'knockdown' || e.action === 'thrown' || p.hitIds.has(e.id)) {
        continue;
      }
      const dx = (e.x - p.x) * p.facing;
      const dz = Math.abs(e.z - p.z);
      if (dx >= -24 && dx <= reachX && dz <= reachZ) {
        p.hitIds.add(e.id);
        landedAny = true;
        this.applyDamageToEnemy(e, damage, knockdown, knockVx, knockVy);
      }
    }

    // 2. Destructible Props (Drums / Crates)
    for (const prop of this.props) {
      if (prop.broken || p.hitIds.has(prop.id)) continue;
      const dx = (prop.x - p.x) * p.facing;
      const dz = Math.abs(prop.z - p.z);
      if (dx >= -26 && dx <= reachX && dz <= reachZ) {
        p.hitIds.add(prop.id);
        landedAny = true;
        this.hitProp(prop, damage);
      }
    }

    // 3. Bonus Stage Cyber Car!
    if (this.bonusCar && !this.bonusCar.destroyed && !p.hitIds.has(-999)) {
      const car = this.bonusCar;
      const dx = Math.abs(car.x - (p.x + p.facing * (reachX * 0.5)));
      const dz = Math.abs(car.z - p.z);
      if (dx <= 265 && dz <= 72) {
        p.hitIds.add(-999);
        landedAny = true;
        this.hitBonusCar(damage, p.x + p.facing * 95, p.z - 120);
      }
    }

    if (landedAny && p.weapon === 'katana') {
      p.weaponHits--;
      if (p.weaponHits <= 0) {
        p.weapon = 'none';
        this.spawnPopup(p.x, p.z - 220, 'KATANA BROKE!', '#ff6a2b', 0.95);
      }
    }
  }

  private checkPlayerHitbox360(radiusX: number, reachZ: number, damage: number) {
    const p = this.player;
    const isKatanaSpin = p.action === 'katana_spin';
    let landedAny = false;
    for (const e of this.enemies) {
      if (e.dead || e.invulnTimer > 0 || e.action === 'knockdown' || p.hitIds.has(e.id)) continue;
      const dx = e.x - p.x;
      const dz = Math.abs(e.z - p.z);
      if (Math.abs(dx) <= radiusX && dz <= reachZ) {
        p.hitIds.add(e.id);
        landedAny = true;
        const dir = dx >= 0 ? 1 : -1;
        this.applyDamageToEnemy(e, damage, true, dir * 560, 440, isKatanaSpin ? 'SLASH!' : 'CRASH!');
      }
    }
    for (const prop of this.props) {
      if (prop.broken || p.hitIds.has(prop.id)) continue;
      if (Math.abs(prop.x - p.x) <= radiusX && Math.abs(prop.z - p.z) <= reachZ) {
        p.hitIds.add(prop.id);
        landedAny = true;
        this.hitProp(prop, damage);
      }
    }
    if (this.bonusCar && !this.bonusCar.destroyed && !p.hitIds.has(-999)) {
      if (Math.abs(this.bonusCar.x - p.x) <= 290 && Math.abs(this.bonusCar.z - p.z) <= 78) {
        p.hitIds.add(-999);
        landedAny = true;
        this.hitBonusCar(damage + 8, this.bonusCar.x, this.bonusCar.z - 125);
      }
    }
    if (landedAny && isKatanaSpin && p.weapon === 'katana') {
      p.weaponHits--;
      if (p.weaponHits <= 0) {
        p.weapon = 'none';
        this.spawnPopup(p.x, p.z - 220, 'KATANA BROKE!', '#ff6a2b', 0.95);
      }
    }
  }

  private applyDamageToEnemy(
    e: EnemyEntity,
    damage: number,
    knockdown: boolean,
    knockVx: number,
    knockVy: number,
    label?: string
  ) {
    const p = this.player;
    e.hp = Math.max(0, e.hp - damage);
    e.hitFlash = 0.14;
    this.setTargetHud(e);

    p.hitCount++;
    p.comboDisplayTimer = 2.6;
    this.addScore(damage * 15 + p.hitCount * 25);

    const hitX = (p.x + e.x) * 0.5;
    const hitY = e.z - e.y - 135;

    if (e.hp <= 0) {
      this.markEnemyKo(e, knockVx || p.facing * 420);
      this.spawnBurst(hitX, hitY, '#ff2e97', true);
      this.spawnSparks(hitX, hitY, 18, '#ffe140');
      this.spawnPopup(e.x, hitY - 45, 'K.O.!', '#ff2e97', 1.35);
      this.hitstopTimer = 0.08;
      this.triggerShake(0.24, 12);
      return;
    }

    if (knockdown) {
      e.action = 'knockdown';
      e.actionTimer = 0;
      e.actionDuration = 0.95;
      e.vx = knockVx;
      e.vy = Math.max(320, knockVy);
      e.y = Math.max(e.y, 12);
      this.sound.play('hit_heavy');
      this.hitstopTimer = 0.062;
      this.triggerShake(0.16, 8);
      this.spawnBurst(hitX, hitY, '#ff9d2e', true);
      this.spawnSparks(hitX, hitY, 12, '#ffe140');
      this.spawnPopup(e.x, hitY - 35, label ?? 'SMASH!', '#ffe140', 1.15);
    } else {
      // Goliath has slight armor on non-finisher light hits only during charge
      if (!(e.archetype === 'goliath' && e.action === 'charge')) {
        e.action = 'hurt';
        e.actionTimer = 0;
        e.actionDuration = e.isBoss ? 0.24 : 0.36;
        e.vx = knockVx;
      }
      this.sound.play('hit_light');
      this.hitstopTimer = 0.036;
      this.triggerShake(0.08, 4);
      this.spawnBurst(hitX, hitY, '#ffe140', false);
      this.spawnSparks(hitX, hitY, 7, '#ffffff');
      this.spawnPopup(e.x, hitY - 25, label ?? `${damage}`, '#ffffff', 0.95);
    }
  }

  private markEnemyKo(e: EnemyEntity, launchVx = 380) {
    if (e.dead) return;
    e.dead = true;
    e.hp = 0;
    e.action = 'knockdown';
    e.vx = launchVx;
    e.vy = 460;
    e.y = Math.max(e.y, 15);
    e.fadeTimer = 1.15;
    this.sound.play('ko');
    this.addScore(e.isBoss ? 5000 : e.archetype === 'goliath' ? 1500 : 500);
    this.setTargetHud(e);
  }

  // --- Enemy AI & Bowling Throw Physics ---

  private updateEnemies(dt: number) {
    const p = this.player;
    const camLeft = this.lockX ?? this.cameraX;
    const leftWall = camLeft + 34;
    const rightWall = camLeft + LOGICAL_W - 34;

    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      e.animTime += dt;
      if (e.hitFlash > 0) e.hitFlash = Math.max(0, e.hitFlash - dt);
      if (e.invulnTimer > 0) e.invulnTimer = Math.max(0, e.invulnTimer - dt);

      // Handle vertical drop-in spawns (Stage 4 Glass Elevator!) and prevent any mid-air float
      if (e.action !== 'thrown' && e.action !== 'knockdown' && (e.y > 0 || e.vy !== 0)) {
        e.y += e.vy * dt;
        e.vy -= GRAVITY * dt;
        if (e.y <= 0) {
          e.y = 0;
          e.vy = 0;
          this.spawnSparks(e.x, e.z - 8, 8, '#00f2ff');
          this.triggerShake(0.06, 3);
        }
        continue;
      }

      // Thrown enemy bowls over other enemies like real Final Fight!
      if (e.action === 'thrown') {
        e.x += e.vx * dt;
        e.y += e.vy * dt;
        e.vy -= GRAVITY * dt;

        for (const other of this.enemies) {
          if (
            other.id === e.id ||
            other.dead ||
            other.action === 'knockdown' ||
            e.thrownHitIds.has(other.id)
          ) {
            continue;
          }
          if (Math.abs(other.x - e.x) < 78 && Math.abs(other.z - e.z) < 52) {
            e.thrownHitIds.add(other.id);
            this.applyDamageToEnemy(other, 24, true, Math.sign(e.vx) * 380, 340, 'BOWLED!');
          }
        }

        if (e.y <= 0) {
          e.y = 0;
          e.vy = 0;
          e.vx *= 0.3;
          e.action = 'knockdown';
          e.actionTimer = 0;
          e.actionDuration = 0.85;
          this.sound.play('hit_heavy');
          this.triggerShake(0.14, 7);
          this.spawnSparks(e.x, e.z - 12, 10, '#ffe140');
        }
        e.x = Math.max(leftWall, Math.min(rightWall, e.x));
        continue;
      }

      if (e.action === 'knockdown') {
        e.x += e.vx * dt;
        e.vx *= Math.pow(0.12, dt);
        if (e.y > 0 || e.vy !== 0) {
          e.y += e.vy * dt;
          e.vy -= GRAVITY * dt;
          if (e.y <= 0) {
            e.y = 0;
            e.vy = 0;
            this.spawnSparks(e.x, e.z - 8, 6, '#aaaaaa');
          }
        }
        e.x = Math.max(leftWall, Math.min(rightWall, e.x));
        if (e.dead) {
          if (e.y <= 0) {
            e.fadeTimer -= dt;
            if (e.fadeTimer <= 0) {
              this.enemies.splice(i, 1);
            }
          }
          continue;
        }
        e.actionTimer += dt;
        if (e.actionTimer >= e.actionDuration && e.y <= 0) {
          e.action = 'getup';
          e.actionTimer = 0;
          e.actionDuration = 0.25;
          e.invulnTimer = 0.45;
        }
        continue;
      }

      if (e.action === 'grabbed') {
        continue;
      }

      if (e.action === 'hurt' || e.action === 'getup') {
        if (e.y > 0 || e.vy !== 0) {
          e.y += e.vy * dt;
          e.vy -= GRAVITY * dt;
          if (e.y <= 0) {
            e.y = 0;
            e.vy = 0;
          }
        }
        e.x += e.vx * dt;
        e.vx *= Math.pow(0.06, dt);
        e.x = Math.max(leftWall, Math.min(rightWall, e.x));
        e.actionTimer += dt;
        if (e.actionTimer >= e.actionDuration) {
          e.action = 'idle';
          e.aiCooldown = 0.3 + Math.random() * 0.35;
        }
        continue;
      }

      if (e.action === 'windup') {
        e.actionTimer += dt;
        if (e.actionTimer >= e.actionDuration) {
          const farForCharge =
            (e.archetype === 'goliath' && (e.aiMode === 'lineup_charge' || Math.abs(p.x - e.x) > 155)) ||
            (e.isBoss && Math.abs(p.x - e.x) > 165);
          e.action = farForCharge ? 'charge' : 'attack';
          e.actionTimer = 0;
          e.actionDuration = e.action === 'charge' ? (e.isBoss ? 0.46 : 0.62) : e.isBoss ? 0.34 : 0.3;
          e.didHit = false;
          if (e.isBoss) {
            this.sound.play('katana');
            this.slashes.push({
              kind: 'boss',
              x: e.x + e.facing * 85,
              y: e.z - 145,
              facing: e.facing,
              color: '#ff3b3b',
              radius: 120,
              life: 0.2,
              maxLife: 0.2,
            });
          } else if (e.action === 'charge') {
            this.sound.play('dash');
          }
        }
        continue;
      }

      if (e.action === 'attack' || e.action === 'charge') {
        e.actionTimer += dt;
        if (e.action === 'charge') {
          const chargeSpd = e.isBoss ? 560 : 445;
          e.x += e.facing * chargeSpd * dt;
          if (e.isBoss && Math.floor(e.actionTimer * 30) !== Math.floor((e.actionTimer - dt) * 30)) {
            this.afterimages.push({
              spriteKey: 'boss_dash',
              x: e.x,
              z: e.z,
              y: e.y,
              facing: e.facing,
              height: Math.round(252 * e.scale * this.getDepthScale(e.z)),
              alpha: 0.42,
              tint: '#ff2e55',
            });
          }
        } else if (e.isBoss && e.actionTimer < 0.16) {
          e.x += e.facing * 320 * dt;
        }
        e.x = Math.max(leftWall, Math.min(rightWall, e.x));

        const frac = e.actionTimer / e.actionDuration;
        if (!e.didHit && frac >= 0.18 && frac <= 0.74) {
          const reach = e.isBoss ? 152 : e.archetype === 'goliath' ? 132 : 108;
          const dx = (p.x - e.x) * e.facing;
          const dz = Math.abs(p.z - e.z);
          if (dx >= -18 && dx <= reach && dz <= 44 && p.y < 65) {
            e.didHit = true;
            this.damagePlayer(e.damage, e.facing, e.action === 'charge' || e.isBoss, e);
          }
        }

        if (e.actionTimer >= e.actionDuration) {
          e.action = 'idle';
          // Final Fight post-attack disengagement: back off / reposition instead of sticking to KAI!
          e.aiMode = e.archetype === 'dug' || e.isBoss ? 'retreat' : Math.random() < 0.65 ? 'retreat' : 'sidestep';
          e.aiTimer = e.isBoss ? 0.65 : e.archetype === 'dug' ? 0.85 : e.archetype === 'goliath' ? 0.75 : 0.55;
          e.strafeDir = p.z > (this.stage.zMin + this.stage.zMax) * 0.5 ? -1 : 1;
          e.aiCooldown = e.isBoss ? 0.7 : e.archetype === 'goliath' ? 1.1 : 0.85 + Math.random() * 0.55;
        }
        continue;
      }

      // === Final Fight Guy Tactical Enemy AI ===
      e.aiCooldown = Math.max(0, e.aiCooldown - dt);
      e.evadeCooldown = Math.max(0, e.evadeCooldown - dt);
      e.aiTimer -= dt;

      const dxToP = p.x - e.x;
      const absDx = Math.abs(dxToP);
      const dzToP = p.z - e.z;
      const absDz = Math.abs(dzToP);
      e.facing = dxToP >= 0 ? 1 : -1;

      const playerSwinging =
        p.action === 'attack1' ||
        p.action === 'attack2' ||
        p.action === 'attack3' ||
        p.action === 'attack4' ||
        p.action === 'uppercut' ||
        p.action === 'dash' ||
        p.action === 'megacrash' ||
        p.action === 'jump_kick';

      // 1. Reactive Damage Avoidance when KAI swings nearby!
      const playerFacingMe = Math.sign(e.x - p.x) === p.facing || absDx < 85;
      if (
        playerSwinging &&
        playerFacingMe &&
        absDx < 225 &&
        absDz < 68 &&
        e.evadeCooldown <= 0 &&
        e.aiMode !== 'retreat' &&
        e.aiMode !== 'sidestep'
      ) {
        const evadeProfile: Record<EnemyArchetype, { chance: number; cd: number; preferBack: number }> = {
          bredd: { chance: 0.42, cd: 1.55, preferBack: 0.5 },
          dug: { chance: 0.68, cd: 1.15, preferBack: 0.55 },
          simons: { chance: 0.58, cd: 1.3, preferBack: 0.72 },
          goliath: { chance: 0.28, cd: 2.1, preferBack: 0.35 },
          kagemaru: { chance: 0.72, cd: 1.75, preferBack: 0.75 },
        };
        const prof = evadeProfile[e.archetype];
        e.evadeCooldown = prof.cd;
        if (Math.random() < prof.chance) {
          const goBack = Math.random() < prof.preferBack;
          e.aiMode = goBack ? 'retreat' : 'sidestep';
          e.aiTimer = e.isBoss ? 0.42 : e.archetype === 'simons' ? 0.38 : 0.52;
          // Sidestep away from the nearer road edge so they stay cleanly on the street
          const midZ = (this.stage.zMin + this.stage.zMax) * 0.5;
          e.strafeDir = e.z > midZ ? -1 : 1;
          if (e.isBoss && goBack) {
            // Sodom/Rolento shadow-step burst back!
            this.afterimages.push({
              spriteKey: 'boss_idle',
              x: e.x,
              z: e.z,
              y: e.y,
              facing: e.facing,
              height: Math.round(252 * e.scale * this.getDepthScale(e.z)),
              alpha: 0.5,
              tint: '#ff2e55',
            });
            e.x -= e.facing * 65;
          }
          if (e.archetype === 'simons' && goBack) {
            // Simons baits the whiff and primes an immediate counter-lunge!
            e.aiCooldown = Math.min(e.aiCooldown, 0.35);
          }
        }
      }

      // 2. Count active attackers so max 2 enemies rush at once (authentic Final Fight pacing!)
      let activeAttackers = 0;
      for (const other of this.enemies) {
        if (other.id === e.id || other.dead) continue;
        if (
          other.action === 'windup' ||
          other.action === 'attack' ||
          other.action === 'charge' ||
          other.aiMode === 'approach' ||
          other.aiMode === 'lineup_charge'
        ) {
          activeAttackers++;
        }
      }

      // 3. Tactical State Transitions when aiTimer expires
      if (e.aiTimer <= 0) {
        // Dynamically balance left/right sides around KAI
        let sameSideCount = 0;
        for (const other of this.enemies) {
          if (other.id !== e.id && !other.dead && other.preferredSide === e.preferredSide) {
            sameSideCount++;
          }
        }
        if (sameSideCount > 0 && Math.random() < 0.65) {
          e.preferredSide = (e.preferredSide === 1 ? -1 : 1) as 1 | -1;
        }

        const canCommit = activeAttackers < 2 && e.aiCooldown <= 0.15 && p.action !== 'down';
        const r = Math.random();

        if (e.archetype === 'goliath') {
          // Andore: deliberately lines up from far/mid range for Charging Shoulder Tackle or heavy walk-in lariat
          if (canCommit && r < 0.55) {
            e.aiMode = 'lineup_charge';
            e.aiTimer = 1.4;
          } else if (canCommit) {
            e.aiMode = 'approach';
            e.aiTimer = 1.1;
          } else {
            e.aiMode = r < 0.5 ? 'stalk' : 'sidestep';
            e.aiTimer = 0.75 + Math.random() * 0.5;
            e.strafeDir = e.z > (this.stage.zMin + this.stage.zMax) * 0.5 ? -1 : 1;
          }
        } else if (e.archetype === 'kagemaru') {
          // Boss Kage-Maru: rapid hit-and-run, long-range dash-slash lineups, and circling
          if (canCommit && r < 0.52) {
            e.aiMode = 'lineup_charge';
            e.aiTimer = 1.1;
          } else if (canCommit) {
            e.aiMode = 'approach';
            e.aiTimer = 0.85;
          } else {
            e.aiMode = r < 0.55 ? 'flank' : 'retreat';
            e.aiTimer = 0.6 + Math.random() * 0.4;
          }
        } else if (e.archetype === 'dug') {
          // Dug (cyan mohawk): fast flanker who circles behind KAI's back and darts in & out
          e.preferredSide = p.facing === 1 ? -1 : 1; // Always prefers KAI's blind spot!
          if (canCommit && r < 0.68) {
            e.aiMode = 'approach';
            e.aiTimer = 0.85;
          } else {
            e.aiMode = r < 0.65 ? 'flank' : 'sidestep';
            e.aiTimer = 0.65 + Math.random() * 0.55;
            e.strafeDir = e.z > (this.stage.zMin + this.stage.zMax) * 0.5 ? -1 : 1;
          }
        } else if (e.archetype === 'simons') {
          // Simons (gold mohawk): patient mid-range counter-fighter who stalks & punishes
          if (canCommit && r < 0.72) {
            e.aiMode = 'approach';
            e.aiTimer = 0.95;
          } else {
            e.aiMode = r < 0.6 ? 'stalk' : 'retreat';
            e.aiTimer = 0.6 + Math.random() * 0.5;
          }
        } else {
          // Bredd (classic pink mohawk punk): shifty pacing in & out, occasional Z-weave
          if (canCommit && r < 0.65) {
            e.aiMode = 'approach';
            e.aiTimer = 0.95;
          } else if (r < 0.45) {
            e.aiMode = 'stalk';
            e.aiTimer = 0.7 + Math.random() * 0.5;
          } else if (r < 0.75) {
            e.aiMode = 'sidestep';
            e.aiTimer = 0.55;
            e.strafeDir = e.z > (this.stage.zMin + this.stage.zMax) * 0.5 ? -1 : 1;
          } else {
            e.aiMode = 'retreat';
            e.aiTimer = 0.5;
          }
        }
      }

      // 4. Execute Current Tactical Maneuver!
      let moveX = 0;
      let moveZ = 0;
      const attackDist = e.isBoss ? 132 : e.archetype === 'goliath' ? 116 : 96;

      if (e.aiMode === 'lineup_charge') {
        // Andore / Boss Kage-Maru: position at 245..320px and match Z-lane, then CHARGE!
        const chargeRange = e.isBoss ? 290 : 255;
        const side = e.x < p.x ? -1 : 1;
        const goalX = p.x + side * chargeRange;
        const dxG = goalX - e.x;
        const dzG = p.z - e.z;
        if (absDx >= 175 && absDx <= 360 && absDz <= 28 && e.aiCooldown <= 0 && p.action !== 'down') {
          e.action = 'windup';
          e.actionTimer = 0;
          e.actionDuration = e.isBoss ? 0.34 : 0.46;
          continue;
        }
        const d = Math.hypot(dxG, dzG) || 1;
        moveX = (dxG / d) * e.speed * 0.95;
        moveZ = (dzG / d) * e.speed * 0.85;
      } else if (e.aiMode === 'approach') {
        const side = e.x < p.x ? -1 : 1;
        const goalX = p.x + side * (attackDist - 8);
        const dxG = goalX - e.x;
        const dzG = p.z - e.z;
        if (absDx <= attackDist + 22 && absDz <= 34 && e.aiCooldown <= 0 && p.action !== 'down') {
          e.action = 'windup';
          e.actionTimer = 0;
          e.actionDuration = e.isBoss ? 0.3 : e.archetype === 'goliath' ? 0.42 : 0.34;
          continue;
        }
        const d = Math.hypot(dxG, dzG) || 1;
        const rushMult = e.archetype === 'dug' ? 1.18 : e.archetype === 'simons' ? 1.12 : 1.0;
        moveX = (dxG / d) * e.speed * rushMult;
        moveZ = (dzG / d) * e.speed * 0.78;
      } else if (e.aiMode === 'retreat') {
        // Backpedal away from KAI while keeping eyes locked on him!
        const awayDir = e.x >= p.x ? 1 : -1;
        const backSpeed = e.isBoss ? 1.45 : e.archetype === 'dug' ? 1.32 : e.archetype === 'simons' ? 1.2 : 1.05;
        moveX = awayDir * e.speed * backSpeed;
        // Slight vertical drift away from KAI's punch line
        const midZ = (this.stage.zMin + this.stage.zMax) * 0.5;
        const zAvoid = e.z >= p.z ? 1 : -1;
        moveZ = (Math.abs(e.z - midZ) > 55 ? Math.sign(midZ - e.z) : zAvoid) * e.speed * 0.42;
        // Stop backing up once comfortably out of reach
        if (absDx > (e.isBoss ? 310 : e.archetype === 'dug' ? 265 : 210)) {
          e.aiMode = e.archetype === 'simons' ? 'approach' : 'stalk';
          e.aiTimer = 0.45;
        }
      } else if (e.aiMode === 'sidestep') {
        // Z-axis vertical weave off KAI's horizontal attack line!
        const awayX = absDx < 145 ? (e.x >= p.x ? 1 : -1) * e.speed * 0.45 : 0;
        moveX = awayX;
        moveZ = e.strafeDir * e.speed * 0.92;
        if (e.z <= this.stage.zMin + 10) e.strafeDir = 1;
        if (e.z >= this.stage.zMax - 10) e.strafeDir = -1;
      } else if (e.aiMode === 'flank') {
        // Circle around to preferredSide (e.g. behind KAI's back) while keeping wide Z-arc so they don't walk into KAI's fist!
        const flankDist = e.isBoss ? 255 : 225;
        const goalX = p.x + e.preferredSide * flankDist;
        const crossingFront = Math.sign(goalX - e.x) === Math.sign(p.x - e.x) && absDx < 190;
        const goalZ = crossingFront
          ? p.z > (this.stage.zMin + this.stage.zMax) * 0.5
            ? this.stage.zMin + 16
            : this.stage.zMax - 16
          : p.z + Math.sin(this.worldTime * 2.4 + e.pacePhase) * 34;
        const dxG = goalX - e.x;
        const dzG = goalZ - e.z;
        const d = Math.hypot(dxG, dzG) || 1;
        moveX = (dxG / d) * e.speed * 1.05;
        moveZ = (dzG / d) * e.speed * 0.85;
      } else {
        // 'stalk': Classic Final Fight menacing in-and-out footwork pacing at mid-range!
        const baseRange =
          e.isBoss ? 260 : e.archetype === 'goliath' ? 235 : e.archetype === 'simons' ? 195 : 180;
        const oscRange = baseRange + Math.sin(this.worldTime * 3.1 + e.pacePhase) * 44;
        const goalX = p.x + e.preferredSide * oscRange;
        const goalZ = p.z + Math.cos(this.worldTime * 2.1 + e.pacePhase) * 38;
        const dxG = goalX - e.x;
        const dzG = goalZ - e.z;
        const d = Math.hypot(dxG, dzG);
        if (d > 16) {
          moveX = (dxG / d) * e.speed * 0.78;
          moveZ = (dzG / d) * e.speed * 0.62;
        }
      }

      if (Math.hypot(moveX, moveZ) > 12) {
        e.action = 'walk';
        e.x += moveX * dt;
        e.z += moveZ * dt;
      } else {
        e.action = 'idle';
      }

      // Soft separation between enemies so they spread naturally instead of overlapping
      for (const other of this.enemies) {
        if (other.id === e.id || other.dead) continue;
        const sx = e.x - other.x;
        const sz = e.z - other.z;
        const sd = Math.hypot(sx, sz);
        if (sd > 0.1 && sd < 72) {
          e.x += (sx / sd) * 85 * dt;
          e.z += (sz / sd) * 55 * dt;
        }
      }

      // Keep enemies cleanly inside the arena & walkable floor
      if (this.lockX !== null) {
        if (e.x < leftWall) e.x = Math.min(leftWall, e.x + e.speed * 1.2 * dt);
        if (e.x > rightWall) e.x = Math.max(rightWall, e.x - e.speed * 1.2 * dt);
      }
      e.z = Math.max(this.stage.zMin, Math.min(this.stage.zMax, e.z));
    }
  }

  private damagePlayer(dmg: number, dir: 1 | -1, heavy = false, attacker?: EnemyEntity) {
    const p = this.player;
    if (p.invulnTimer > 0 || p.action === 'down') return;

    // Left-Click Guard & Just Guard!
    if (p.action === 'guard' && dmg < 500) {
      const isJustGuard = p.guardTime <= 0.24;
      if (isJustGuard) {
        this.sound.play('just_guard');
        this.hitstopTimer = 0.075;
        this.triggerShake(0.16, 8);
        this.spawnBurst(p.x + p.facing * 28, p.z - 168, '#ffe140', true);
        this.spawnSparks(p.x + p.facing * 28, p.z - 168, 16, '#ffffff');
        this.spawnPopup(p.x, p.z - 225, 'JUST GUARD!', '#00f2ff', 1.25);
        p.hp = Math.min(p.maxHp, p.hp + 5);
        p.invulnTimer = 0.35;
        this.addScore(500);
        if (attacker && !attacker.dead) {
          attacker.action = 'hurt';
          attacker.actionTimer = 0;
          attacker.actionDuration = 0.65;
          attacker.vx = -dir * 320;
          attacker.hitFlash = 0.18;
        }
      } else {
        const chip = Math.max(1, Math.round(dmg * 0.15));
        p.hp = Math.max(1, p.hp - chip);
        p.x += dir * 20;
        this.sound.play('guard_block');
        this.triggerShake(0.07, 4);
        this.spawnBurst(p.x + p.facing * 26, p.z - 165, '#ffffff', false);
        this.spawnSparks(p.x + p.facing * 26, p.z - 165, 8, '#ffe140');
        this.spawnPopup(p.x, p.z - 210, 'GUARD!', '#7ef6ff', 0.95);
      }
      return;
    }

    // If KAI gets hit while carrying a crate/drum overhead, drop & shatter it!
    if (p.carriedProp) {
      const dropped = p.carriedProp;
      p.carriedProp = null;
      this.spawnWoodSplinters(p.x, p.z - 160, dropped.kind);
      this.spawnPickup(dropped.drop, p.x - dir * 40, p.z);
    }

    this.releaseGrab();
    p.hp = Math.max(0, p.hp - dmg);
    p.flashTimer = 0.18;
    p.hitCount = 0;

    if (p.weapon === 'katana') {
      p.weaponDropHits++;
      if (p.weaponDropHits >= 3) {
        p.weapon = 'none';
        p.weaponDropHits = 0;
        this.spawnPickup('katana', p.x - dir * 50, p.z);
        this.spawnPopup(p.x, p.z - 210, 'DROPPED KATANA!', '#ff9d2e', 0.9);
      }
    }

    this.sound.play('player_hit');
    this.triggerShake(0.18, heavy ? 11 : 6);
    this.spawnBurst(p.x, p.z - 135, '#ff3b3b', heavy);

    if (p.hp <= 0) {
      p.lives--;
      if (p.lives > 0) {
        p.hp = p.maxHp;
        p.action = 'down';
        p.actionTimer = 0;
        p.actionDuration = 0.95;
        p.vx = dir * 320;
        p.vy = 380;
        p.y = 14;
        p.invulnTimer = 2.6;
        this.showBanner('1 PLAYER DOWN!', `${p.lives} LIVES REMAINING`, 1.8);
      } else if (p.credits > 0) {
        this.phase = 'continue';
        this.continueTimer = 9.9;
        this.emitHud();
      } else {
        this.phase = 'gameover';
        this.sound.stopBgm();
        this.emitHud();
      }
      return;
    }

    if (heavy) {
      p.action = 'down';
      p.actionTimer = 0;
      p.actionDuration = 0.72;
      p.vx = dir * 360;
      p.vy = 360;
      p.y = 12;
      p.invulnTimer = 1.25;
    } else {
      p.action = 'hurt';
      p.actionTimer = 0;
      p.actionDuration = 0.26;
      p.vx = dir * 160;
      p.invulnTimer = 0.45;
    }
  }

  // --- Props, Pickups & Bonus Stage Car ---

  private hitProp(prop: PropEntity, dmg: number) {
    prop.hp -= dmg;
    prop.hitFlash = 0.12;
    prop.shakeTimer = 0.16;
    this.sound.play(prop.hp <= 0 ? 'prop_break' : 'hit_light');
    this.spawnSparks(prop.x, prop.z - 75, 10, '#ff9d2e');
    this.triggerShake(0.1, 5);
    if (prop.hp <= 0) {
      prop.broken = true;
      this.addScore(300);
      this.spawnBurst(prop.x, prop.z - 75, prop.kind === 'drum' ? '#ff5722' : '#ff9d2e', true);
      this.spawnWoodSplinters(prop.x, prop.z - 70, prop.kind);
      this.spawnPickup(prop.drop, prop.x, prop.z);
    }
  }

  private tryLiftNearbyProp(): boolean {
    const p = this.player;
    for (const prop of this.props) {
      if (prop.broken) continue;
      if (Math.abs(prop.x - p.x) <= 95 && Math.abs(prop.z - p.z) <= 52) {
        prop.broken = true;
        p.carriedProp = { kind: prop.kind, drop: prop.drop };
        this.sound.play('grab');
        this.spawnPopup(
          p.x,
          p.z - 255,
          prop.kind === 'crate' ? 'LIFT CRATE!' : 'LIFT DRUM!',
          '#ffe140',
          1.05
        );
        return true;
      }
    }
    return false;
  }

  private throwCarriedProp() {
    const p = this.player;
    if (!p.carriedProp) return;
    const carried = p.carriedProp;
    p.carriedProp = null;
    p.action = 'lift_throw';
    p.actionTimer = 0;
    p.actionDuration = 0.28;
    this.sound.play('throw');
    this.triggerShake(0.1, 5);
    this.spawnPopup(
      p.x + p.facing * 50,
      p.z - 220,
      carried.kind === 'crate' ? 'CRATE HURL!' : 'BARREL BLAST!',
      '#ff9d2e',
      1.15
    );
    this.thrownProps.push({
      id: this.nextEntityId++,
      kind: carried.kind,
      drop: carried.drop,
      x: p.x + p.facing * 48,
      z: p.z,
      y: 155,
      vx: p.facing * 790,
      vy: 150,
      rot: 0,
      hitIds: new Set(),
      life: 1.5,
    });
  }

  private updateThrownProps(dt: number) {
    const camLeft = this.lockX ?? this.cameraX;
    for (let i = this.thrownProps.length - 1; i >= 0; i--) {
      const tp = this.thrownProps[i];
      tp.x += tp.vx * dt;
      tp.y += tp.vy * dt;
      tp.vy -= GRAVITY * 0.65 * dt;
      tp.rot += Math.sign(tp.vx) * 11 * dt;
      tp.life -= dt;

      let shattered = false;

      // Smash through every enemy in its trajectory!
      for (const e of this.enemies) {
        if (e.dead || tp.hitIds.has(e.id)) continue;
        if (Math.abs(e.x - tp.x) < 92 && Math.abs(e.z - tp.z) < 62) {
          tp.hitIds.add(e.id);
          const dmg = tp.kind === 'drum' ? 54 : 46;
          this.applyDamageToEnemy(
            e,
            dmg,
            true,
            Math.sign(tp.vx) * 560,
            450,
            tp.kind === 'drum' ? 'BOOM!' : 'CRUSH!'
          );
          if (tp.kind === 'drum') {
            shattered = true;
            // Barrel blast splashes nearby enemies too!
            for (const other of this.enemies) {
              if (other.id === e.id || other.dead || tp.hitIds.has(other.id)) continue;
              if (Math.abs(other.x - tp.x) < 165 && Math.abs(other.z - tp.z) < 82) {
                tp.hitIds.add(other.id);
                this.applyDamageToEnemy(other, 32, true, Math.sign(other.x - tp.x || 1) * 480, 420, 'BLAST!');
              }
            }
          }
        }
      }

      // Bonus car smash!
      if (this.bonusCar && !this.bonusCar.destroyed && !tp.hitIds.has(-999)) {
        if (Math.abs(this.bonusCar.x - tp.x) < 230 && Math.abs(this.bonusCar.z - tp.z) < 75) {
          tp.hitIds.add(-999);
          this.hitBonusCar(65, tp.x, tp.z - 105);
          shattered = true;
        }
      }

      const outOfBounds = tp.x < camLeft - 40 || tp.x > camLeft + LOGICAL_W + 40;
      if (tp.y <= 0 || tp.life <= 0 || outOfBounds || shattered) {
        const dropX = Math.max(camLeft + 70, Math.min(camLeft + LOGICAL_W - 70, tp.x));
        this.sound.play(tp.kind === 'drum' ? 'explosion' : 'prop_break');
        this.triggerShake(tp.kind === 'drum' ? 0.28 : 0.16, tp.kind === 'drum' ? 12 : 7);
        this.spawnBurst(dropX, tp.z - Math.max(30, tp.y), tp.kind === 'drum' ? '#ff5722' : '#ffe140', true);
        this.spawnWoodSplinters(dropX, tp.z - Math.max(30, tp.y), tp.kind);
        this.spawnPickup(tp.drop, dropX, tp.z);
        this.thrownProps.splice(i, 1);
      }
    }
  }

  private spawnWoodSplinters(x: number, y: number, kind: PropKind) {
    const count = kind === 'crate' ? 16 : 20;
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 180 + Math.random() * 440;
      this.sparks.push({
        x,
        y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp - 180,
        size: kind === 'crate' ? 12 + Math.random() * 14 : 6 + Math.random() * 8,
        color:
          kind === 'crate'
            ? i % 3 === 0
              ? '#c4422a'
              : i % 2 === 0
                ? '#a46838'
                : '#d89b5a'
            : i % 2 === 0
              ? '#ff6a2b'
              : '#ffe140',
        life: 0.48 + Math.random() * 0.35,
        maxLife: 0.85,
        gravity: 960,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 18,
        isPlank: kind === 'crate',
      });
    }
  }

  private updateEmbers(dt: number) {
    for (const em of this.embers) {
      em.x += em.vx * dt;
      em.y += em.vy * dt;
      if (em.y < -20 || em.x < -20) {
        em.y = LOGICAL_H + 15;
        em.x = Math.random() * (LOGICAL_W + 140);
      }
    }
  }

  private spawnPickup(kind: PickupKind, x: number, z: number) {
    this.pickups.push({
      id: this.nextEntityId++,
      kind,
      x,
      z,
      y: 25,
      vy: 340,
      bobTime: 0,
      life: 24,
    });
  }

  private tryCollectPickup(): boolean {
    const p = this.player;
    for (let i = this.pickups.length - 1; i >= 0; i--) {
      const item = this.pickups[i];
      if (Math.abs(item.x - p.x) < 78 && Math.abs(item.z - p.z) < 48) {
        this.pickups.splice(i, 1);
        this.sound.play('pickup');
        if (item.kind === 'chicken') {
          if (p.hp >= p.maxHp) {
            this.addScore(5000);
            this.spawnPopup(p.x, p.z - 210, 'FULL HP! +5000', '#ffe140', 1.15);
          } else {
            p.hp = Math.min(p.maxHp, p.hp + 55);
            this.spawnPopup(p.x, p.z - 210, 'ROAST MEAT +55 HP!', '#63ff7b', 1.15);
          }
        } else if (item.kind === 'katana') {
          const alreadyHad = p.weapon === 'katana';
          p.weapon = 'katana';
          p.weaponHits = alreadyHad ? Math.min(40, p.weaponHits + 16) : 24;
          p.weaponDropHits = 0;
          if (alreadyHad) this.addScore(1000);
          this.spawnPopup(
            p.x,
            p.z - 215,
            alreadyHad ? 'KATANA CHARGE!' : 'PLASMA KATANA!',
            '#00f2ff',
            1.2
          );
        } else {
          this.addScore(2000);
          this.spawnPopup(p.x, p.z - 210, 'NEON GEM +2000', '#ff64e2', 1.1);
        }
        return true;
      }
    }
    return false;
  }

  private updatePropsAndPickups(dt: number) {
    for (const prop of this.props) {
      if (prop.hitFlash > 0) prop.hitFlash = Math.max(0, prop.hitFlash - dt);
      if (prop.shakeTimer > 0) prop.shakeTimer = Math.max(0, prop.shakeTimer - dt);
    }

    for (let i = this.pickups.length - 1; i >= 0; i--) {
      const it = this.pickups[i];
      it.bobTime += dt;
      it.life -= dt;
      if (it.y > 0 || it.vy !== 0) {
        it.y += it.vy * dt;
        it.vy -= GRAVITY * dt;
        if (it.y <= 0) {
          it.y = 0;
          it.vy = 0;
        }
      }
      if (it.life <= 0) {
        this.pickups.splice(i, 1);
      }
    }

    // Auto-collect ALL pickups (weapons, chicken, gems) on walkover!
    this.tryCollectPickup();
  }

  private hitBonusCar(dmg: number, hitX: number, hitY: number) {
    const car = this.bonusCar;
    if (!car || car.destroyed) return;
    car.hp = Math.max(0, car.hp - dmg);
    car.hitFlash = 0.1;
    car.shakeTimer = 0.16;

    this.player.hitCount++;
    this.player.comboDisplayTimer = 2.4;
    this.addScore(dmg * 30);

    this.sound.play('car_hit');
    this.hitstopTimer = 0.04;
    this.triggerShake(0.12, 7);
    this.spawnBurst(hitX, hitY, '#ffe140', dmg >= 22);
    this.spawnSparks(hitX, hitY, 14, '#00f2ff');
    this.spawnPopup(hitX, hitY - 40, dmg >= 22 ? 'CRASH!' : 'SMASH!', '#ffe140', 1.1);

    this.targetEnemy = {
      name: 'CYBER COUPE',
      portrait: 'car',
      hp: car.hp,
      maxHp: car.maxHp,
      isBoss: false,
    };

    if (car.hp <= 0) {
      this.finishBonusStage(true);
    }
  }

  private finishBonusStage(destroyed: boolean) {
    if (this.bonusCar) {
      this.bonusCar.destroyed = destroyed;
    }
    this.bonusComplete = destroyed;
    if (destroyed) {
      this.sound.play('explosion');
      this.sound.play('stage_clear');
      this.triggerShake(0.5, 18);
      if (this.bonusCar) {
        for (let k = 0; k < 5; k++) {
          this.spawnBurst(
            this.bonusCar.x + (Math.random() - 0.5) * 320,
            this.bonusCar.z - 60 - Math.random() * 110,
            k % 2 === 0 ? '#ff5722' : '#ffe140',
            true
          );
          this.spawnSparks(this.bonusCar.x, this.bonusCar.z - 90, 26, '#ff9d2e');
        }
      }
      this.addScore(20000);
      this.showBanner('PERFECT! CAR DESTROYED!', 'BONUS +20,000 PTS', 3.2);
    } else {
      this.showBanner('TIME UP!', 'NEXT STOP: CYBER SUBWAY', 2.8);
    }
    this.phase = 'stage_clear';
    this.stageClearDelay = 3.2;
    this.emitHud();
  }

  private updateBonusCar(dt: number) {
    const car = this.bonusCar;
    if (!car) return;
    if (car.hitFlash > 0) car.hitFlash = Math.max(0, car.hitFlash - dt);
    if (car.shakeTimer > 0) car.shakeTimer = Math.max(0, car.shakeTimer - dt);

    const hpFrac = car.hp / car.maxHp;
    if (hpFrac < 0.65 && Math.random() < (1 - hpFrac) * 0.45) {
      this.smoke.push({
        x: car.x - 140 + (Math.random() - 0.5) * 80,
        y: car.z - 95,
        vx: (Math.random() - 0.5) * 28,
        vy: -55 - Math.random() * 55,
        r: 14 + Math.random() * 18,
        alpha: 0.65,
        color: hpFrac < 0.3 && Math.random() < 0.45 ? '#ff6a2b' : '#2a2e39',
      });
    }
  }

  private updateCamera(dt: number) {
    if (this.stage.isBonusCar) {
      this.cameraX = 0;
      return;
    }
    const maxCam = Math.max(0, this.stage.worldLength - LOGICAL_W);
    let desired = this.player.x - LOGICAL_W * 0.38;
    if (this.lockX !== null) {
      desired = this.lockX;
    }
    desired = Math.max(0, Math.min(maxCam, desired));
    // Classic belt-scroll camera advances forward smoothly (and can nudge slightly back when unlocked)
    if (this.lockX !== null) {
      this.cameraX += (desired - this.cameraX) * Math.min(1, dt * 6);
    } else if (desired > this.cameraX) {
      this.cameraX += (desired - this.cameraX) * Math.min(1, dt * 7);
    }
  }

  // --- VFX Helpers ---

  private triggerShake(duration: number, intensity: number) {
    this.shakeTimer = Math.max(this.shakeTimer, duration);
    this.shakeIntensity = Math.max(this.shakeIntensity, intensity);
  }

  private spawnPopup(x: number, y: number, text: string, color: string, scale = 1) {
    this.popups.push({ x, y, vy: -95, text, color, scale, life: 0.72, maxLife: 0.72 });
  }

  private spawnSparks(x: number, y: number, count: number, color: string) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 140 + Math.random() * 380;
      this.sparks.push({
        x,
        y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp - 90,
        size: 3 + Math.random() * 5,
        color,
        life: 0.25 + Math.random() * 0.25,
        maxLife: 0.5,
        gravity: 780,
      });
    }
  }

  private spawnBurst(x: number, y: number, color: string, heavy: boolean) {
    this.bursts.push({
      x,
      y,
      radius: heavy ? 22 : 14,
      maxRadius: heavy ? 94 : 58,
      color,
      life: heavy ? 0.2 : 0.14,
      maxLife: heavy ? 0.2 : 0.14,
      heavy,
      angle: Math.random() * Math.PI,
    });
  }

  private spawnAfterimage(spriteKey: SpriteKey, tint: string) {
    const p = this.player;
    this.afterimages.push({
      spriteKey,
      x: p.x,
      z: p.z,
      y: p.y,
      facing: p.facing,
      height: 256,
      alpha: 0.52,
      tint,
    });
  }

  private updateRain(dt: number) {
    for (const r of this.rain) {
      r.x -= 210 * dt;
      r.y += r.speed * dt;
      if (r.y > LOGICAL_H + 30) {
        r.y = -30;
        r.x = Math.random() * (LOGICAL_W + 260);
      }
    }
  }

  private updateEffects(dt: number) {
    for (let i = this.popups.length - 1; i >= 0; i--) {
      const pop = this.popups[i];
      pop.y += pop.vy * dt;
      pop.vy *= Math.pow(0.2, dt);
      pop.life -= dt;
      if (pop.life <= 0) this.popups.splice(i, 1);
    }
    for (let i = this.sparks.length - 1; i >= 0; i--) {
      const sp = this.sparks[i];
      sp.x += sp.vx * dt;
      sp.y += sp.vy * dt;
      sp.vy += sp.gravity * dt;
      if (sp.rot !== undefined && sp.vrot !== undefined) {
        sp.rot += sp.vrot * dt;
      }
      sp.life -= dt;
      if (sp.life <= 0) this.sparks.splice(i, 1);
    }
    for (let i = this.bursts.length - 1; i >= 0; i--) {
      const b = this.bursts[i];
      b.life -= dt;
      const t = 1 - Math.max(0, b.life / b.maxLife);
      b.radius = b.maxRadius * (0.3 + t * 0.7);
      if (b.life <= 0) this.bursts.splice(i, 1);
    }
    for (let i = this.slashes.length - 1; i >= 0; i--) {
      this.slashes[i].life -= dt;
      if (this.slashes[i].life <= 0) this.slashes.splice(i, 1);
    }
    for (let i = this.afterimages.length - 1; i >= 0; i--) {
      this.afterimages[i].alpha -= dt * 2.4;
      if (this.afterimages[i].alpha <= 0) this.afterimages.splice(i, 1);
    }
    for (let i = this.smoke.length - 1; i >= 0; i--) {
      const sm = this.smoke[i];
      sm.x += sm.vx * dt;
      sm.y += sm.vy * dt;
      sm.r += 24 * dt;
      sm.alpha -= dt * 0.55;
      if (sm.alpha <= 0) this.smoke.splice(i, 1);
    }
  }

  // --- HD-2D Rendering ---

  private render() {
    const ctx = this.ctx;
    const cw = this.canvas.width;
    const ch = this.canvas.height;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#050712';
    ctx.fillRect(0, 0, cw, ch);

    if (!this.assets) return;

    // Fit 16:9 logical frame cleanly into full canvas (cover/contain balanced for crispness)
    const scale = Math.min(cw / LOGICAL_W, ch / LOGICAL_H);
    const offsetX = Math.floor((cw - LOGICAL_W * scale) * 0.5);
    const offsetY = Math.floor((ch - LOGICAL_H * scale) * 0.5);

    ctx.save();
    ctx.translate(offsetX, offsetY);
    ctx.scale(scale, scale);

    // Clip to logical 1280x720 viewport
    ctx.beginPath();
    ctx.rect(0, 0, LOGICAL_W, LOGICAL_H);
    ctx.clip();

    // Camera Shake + Subway train gentle rattle
    let shakeX = 0;
    let shakeY = 0;
    if (this.shakeTimer > 0) {
      shakeX = (Math.random() - 0.5) * 2 * this.shakeIntensity;
      shakeY = (Math.random() - 0.5) * 2 * this.shakeIntensity;
    }
    if (this.stage.isSubway && this.phase === 'playing') {
      const railPulse = Math.sin(this.worldTime * 22) > 0.92 ? 2.2 : 0;
      shakeY += railPulse;
    }
    ctx.translate(shakeX, shakeY);

    // 1. Background
    this.renderBackground(ctx);

    // 2. Title attract duel preview
    if (this.phase === 'title') {
      this.renderTitleScene(ctx);
      ctx.restore();
      return;
    }

    // 3. World Space (shifted by cameraX)
    ctx.save();
    ctx.translate(-this.cameraX, 0);

    // Afterimages
    this.renderAfterimages(ctx);

    // Depth-sorted entities (belt-scroll painter's algorithm by ground Z!)
    const drawList: Array<{ z: number; draw: () => void }> = [];

    for (const prop of this.props) {
      if (!prop.broken) drawList.push({ z: prop.z, draw: () => this.renderProp(ctx, prop) });
    }
    for (const tp of this.thrownProps) {
      drawList.push({ z: tp.z + 4, draw: () => this.renderThrownProp(ctx, tp) });
    }
    for (const item of this.pickups) {
      drawList.push({ z: item.z, draw: () => this.renderPickup(ctx, item) });
    }
    if (this.bonusCar) {
      const car = this.bonusCar;
      drawList.push({ z: car.z, draw: () => this.renderBonusCar(ctx, car) });
    }
    for (const e of this.enemies) {
      drawList.push({ z: e.z, draw: () => this.renderEnemy(ctx, e) });
    }
    drawList.push({ z: this.player.z + 2, draw: () => this.renderPlayer(ctx) });

    drawList.sort((a, b) => a.z - b.z);
    for (const entry of drawList) entry.draw();

    // Smoke, Slash Arcs, Comic Hit Bursts, Sparks, Popups
    this.renderWorldVfx(ctx);
    ctx.restore();

    // 4. Foreground Atmosphere & Parallax Silhouettes (Reference Images 1 & 2!)
    this.renderForegroundParallax(ctx);
    if (this.stage.hasRain) {
      this.renderRain(ctx);
    }
    if (this.stage.hasEmbers) {
      this.renderEmbers(ctx);
    }
    if (this.stage.ambientTint) {
      ctx.fillStyle = this.stage.ambientTint;
      ctx.fillRect(0, 0, LOGICAL_W, LOGICAL_H);
    }

    // Subtle arcade cinema vignette for contrast & readability
    const vig = ctx.createRadialGradient(
      LOGICAL_W * 0.5,
      LOGICAL_H * 0.5,
      LOGICAL_W * 0.36,
      LOGICAL_W * 0.5,
      LOGICAL_H * 0.5,
      LOGICAL_W * 0.68
    );
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, 'rgba(4,6,18,0.34)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, LOGICAL_W, LOGICAL_H);

    ctx.restore();
  }

  private renderBackground(ctx: CanvasRenderingContext2D) {
    if (!this.assets) return;
    const bg = this.assets.bgs[this.stage.bgKey];
    const tileW = LOGICAL_W;
    const scrollX = this.cameraX * 0.92;
    const firstTile = Math.floor(scrollX / tileW);

    for (let t = firstTile; t <= firstTile + 2; t++) {
      const drawX = Math.floor(t * tileW - scrollX);
      ctx.save();
      // Mirror alternating tiles so street & subway seamlessly extend without hard edges!
      if (Math.abs(t) % 2 === 1) {
        ctx.translate(drawX + tileW, 0);
        ctx.scale(-1, 1);
        ctx.drawImage(bg, 0, 0, tileW, LOGICAL_H);
      } else {
        ctx.drawImage(bg, drawX, 0, tileW, LOGICAL_H);
      }
      ctx.restore();
    }

    // Stage 2: Speeding neon tunnel streaks outside subway windows!
    if (this.stage.isSubway) {
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      const speed = 1550;
      for (let i = 0; i < 6; i++) {
        const streakX = LOGICAL_W - (((this.worldTime * speed + i * 290) % (LOGICAL_W + 460)) - 230);
        const isCyan = i % 2 === 0;
        const grad = ctx.createLinearGradient(streakX - 160, 0, streakX + 160, 0);
        grad.addColorStop(0, 'rgba(0,0,0,0)');
        grad.addColorStop(0.5, isCyan ? 'rgba(0,242,255,0.22)' : 'rgba(255,46,151,0.2)');
        grad.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = grad;
        ctx.fillRect(streakX - 160, 175, 320, 145);
      }
      ctx.restore();
    } else if (this.stage.isElevator) {
      // Stage 4: Rising Glass Skyscraper Elevator — vertical downward neon light bands + Floor indicator!
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      for (let i = 0; i < 7; i++) {
        const ly = ((this.worldTime * 680 + i * 115) % 470) + 25;
        const grad = ctx.createLinearGradient(0, ly - 35, 0, ly + 35);
        grad.addColorStop(0, 'rgba(0,0,0,0)');
        grad.addColorStop(0.5, i % 2 === 0 ? 'rgba(0,242,255,0.16)' : 'rgba(255,46,151,0.14)');
        grad.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = grad;
        ctx.fillRect(190, ly - 35, 900, 70);
      }
      ctx.restore();
      // Digital Elevator Floor Readout on upper steel beam
      ctx.save();
      ctx.fillStyle = 'rgba(6, 10, 26, 0.85)';
      ctx.strokeStyle = '#00f2ff';
      ctx.lineWidth = 2;
      ctx.fillRect(560, 96, 160, 34);
      ctx.strokeRect(560, 96, 160, 34);
      ctx.font = '900 20px "Courier New", monospace';
      ctx.fillStyle = '#00f2ff';
      ctx.textAlign = 'center';
      ctx.fillText(`▲ FLOOR ${this.elevatorFloor}F`, 640, 120);
      ctx.restore();
    } else if (this.stage.id === 0 || this.stage.id === 2) {
      // Stage 1: Subtle shimmering wet-puddle neon reflection pulse on road
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      const pulse = 0.08 + Math.sin(this.worldTime * 3.8) * 0.04;
      const roadGlow = ctx.createLinearGradient(0, 500, 0, LOGICAL_H);
      roadGlow.addColorStop(0, 'rgba(0,0,0,0)');
      roadGlow.addColorStop(0.5, `rgba(0,220,255,${pulse})`);
      roadGlow.addColorStop(1, `rgba(255,46,151,${pulse * 0.85})`);
      ctx.fillStyle = roadGlow;
      ctx.fillRect(0, 500, LOGICAL_W, 220);
      ctx.restore();
    }
  }

  private renderTitleScene(ctx: CanvasRenderingContext2D) {
    if (!this.assets) return;
    const t = this.worldTime;
    // Live animated face-off in the Shinjuku alley behind the title UI
    this.drawGroundShadow(ctx, 320, 635, 86, 22, 0.55);
    this.drawSpriteAnchored(ctx, this.assets.sprites.kai_idle, 320, 635, 265, 1, 1 + Math.sin(t * 4) * 0.015, 1 - Math.sin(t * 4) * 0.015, 0);

    this.drawGroundShadow(ctx, 960, 635, 92, 22, 0.55);
    this.drawSpriteAnchored(ctx, this.assets.sprites.bredd_idle, 960, 635, 265, -1, 1 + Math.cos(t * 4) * 0.015, 1 - Math.cos(t * 4) * 0.015, 0);

    this.renderRain(ctx);
  }

  private renderPlayer(ctx: CanvasRenderingContext2D) {
    if (!this.assets) return;
    const p = this.player;

    // Blink during post-hit invulnerability (never blink during active specials / katana spin!)
    if (
      p.invulnTimer > 0 &&
      p.action !== 'megacrash' &&
      p.action !== 'katana_spin' &&
      p.action !== 'dash' &&
      p.action !== 'uppercut'
    ) {
      if (Math.floor(this.worldTime * 22) % 2 === 0) return;
    }

    const dScale = this.getDepthScale(p.z);
    const shadowScale = Math.max(0.45, 1 - p.y / 380) * dScale;
    this.drawGroundShadow(ctx, p.x, p.z, 76 * shadowScale, 19 * shadowScale, 0.52);

    const spriteKey = this.resolvePlayerSprite(p);
    const img = p.flashTimer > 0 ? this.assets.whiteMasks[spriteKey] : this.assets.sprites[spriteKey];

    let sx = 1;
    let sy = 1;
    let rot = 0;
    let bobY = 0;
    let height = Math.round(252 * dScale);

    if (p.action === 'idle') {
      const b = Math.sin(p.animTime * 6.5);
      sx = 1 + b * 0.018;
      sy = 1 - b * 0.018;
      if (p.weapon === 'katana') height = Math.round(274 * dScale);
    } else if (p.action === 'guard') {
      // Compact boxer peek-a-boo tuck — NO sci-fi shield bubble!
      const b = Math.sin(p.animTime * 9);
      sx = 1.02 + b * 0.01;
      sy = 0.94 - b * 0.01;
      rot = 0.03;
    } else if (p.action === 'walk') {
      const w = Math.sin(p.animTime * 15);
      bobY = Math.abs(w) * 9;
      rot = w * 0.045;
      if (p.weapon === 'katana') height = Math.round(274 * dScale);
    } else if (p.action === 'attack1' || p.action === 'attack2') {
      sx = 1.07;
      sy = 0.96;
    } else if (p.action === 'attack3' || p.action === 'attack4') {
      sx = 1.09;
      sy = 0.98;
      height = Math.round(258 * dScale);
    } else if (p.action === 'katana_down') {
      const f = Math.min(1, p.actionTimer / Math.max(0.01, p.actionDuration));
      sx = 1.06;
      sy = 1.0;
      height = Math.round(284 * dScale);
      rot = -0.06 + f * 0.14;
    } else if (p.action === 'katana_up') {
      const f = Math.min(1, p.actionTimer / Math.max(0.01, p.actionDuration));
      sx = 1.05;
      sy = 1.04;
      height = Math.round(288 * dScale);
      rot = 0.08 - f * 0.16;
    } else if (p.action === 'katana_horiz1' || p.action === 'katana_horiz2') {
      sx = 1.1;
      sy = 0.98;
      height = Math.round(268 * dScale);
      rot = p.action === 'katana_horiz1' ? 0.06 : -0.04;
    } else if (p.action === 'katana_spin') {
      // Full 360° body spin with REAL hand-gripped katana sprite for Nade-Giri (撫で斬り)!
      const f = Math.min(1, p.actionTimer / Math.max(0.01, p.actionDuration));
      const spinCos = Math.cos(f * Math.PI * 2);
      const spinSign: 1 | -1 = spinCos >= 0 ? 1 : -1;
      const bodySquashX = Math.max(0.38, Math.abs(spinCos));
      this.drawSpriteAnchored(
        ctx,
        img,
        p.x,
        p.z - p.y - 10,
        Math.round(272 * dScale),
        (p.facing * spinSign) as 1 | -1,
        bodySquashX * 1.1,
        0.98,
        0.06 * spinSign
      );
      return;
    } else if (p.action === 'lift_throw') {
      sx = 1.08;
      sy = 0.98;
    } else if (p.action === 'megacrash') {
      const spinFlip = Math.floor(p.actionTimer * 18) % 2 === 0 ? 1 : -1;
      this.drawSpriteAnchored(
        ctx,
        img,
        p.x,
        p.z - p.y - 24,
        Math.round(224 * dScale),
        (p.facing * spinFlip) as 1 | -1,
        1.15,
        1.05,
        0
      );
      return;
    } else if (p.action === 'down') {
      rot = -0.95;
      bobY = -20;
    } else if (p.action === 'jump_kick') {
      height = Math.round(234 * dScale);
      rot = 0.1;
    }

    if (p.carriedProp) {
      height = Math.round(276 * dScale);
    }

    this.drawSpriteAnchored(ctx, img, p.x, p.z - p.y - bobY, height, p.facing, sx, sy, rot);

    // Render Heavy Wooden Crate or Oil Drum HOISTED OVERHEAD in KAI's raised hands (Reference Image 2!)
    if (p.carriedProp) {
      const propKey: SpriteKey = p.carriedProp.kind === 'crate' ? 'prop_crate' : 'prop_drum';
      const propImg = this.assets.sprites[propKey];
      const liftH = Math.round((p.carriedProp.kind === 'crate' ? 128 : 124) * dScale);
      this.drawSpriteAnchored(
        ctx,
        propImg,
        p.x + p.facing * 4 * dScale,
        p.z - p.y - bobY - 238 * dScale,
        liftH,
        p.facing,
        1.04,
        1.04,
        rot * 0.6
      );
    }
  }

  private resolvePlayerSprite(p: PlayerEntity): SpriteKey {
    if (p.carriedProp) {
      return p.action === 'walk' && Math.floor(p.animTime * 9) % 2 === 0 ? 'kai_lift_walk' : 'kai_lift_idle';
    }
    switch (p.action) {
      case 'guard':
        return 'kai_guard';
      case 'lift_throw':
        return 'kai_lift_throw';
      case 'walk':
        if (p.weapon === 'katana') return 'kai_katana_idle';
        return Math.floor(p.animTime * 9) % 2 === 0 ? 'kai_walk' : 'kai_idle';
      case 'idle':
        return p.weapon === 'katana' ? 'kai_katana_idle' : 'kai_idle';
      case 'katana_down':
        return 'kai_katana_down';
      case 'katana_up':
        return 'kai_katana_up';
      case 'katana_horiz1':
      case 'katana_horiz2':
      case 'katana_spin':
        return 'kai_katana_horiz';
      case 'attack1':
      case 'attack2':
        return 'kai_punch';
      case 'attack3':
      case 'attack4':
      case 'dash':
        return p.weapon === 'katana' ? 'kai_katana_horiz' : 'kai_kick';
      case 'uppercut':
        return 'kai_upper';
      case 'grab_hold':
      case 'grab_knee':
        return 'kai_knee';
      case 'grab_throw':
        return 'kai_kick';
      case 'megacrash':
      case 'jump_kick':
        return 'kai_hurricane';
      case 'jump':
      case 'wall_jump':
        return 'kai_knee';
      case 'hurt':
      case 'down':
        return 'kai_hurt';
      default:
        return 'kai_idle';
    }
  }

  private renderEnemy(ctx: CanvasRenderingContext2D, e: EnemyEntity) {
    if (!this.assets) return;
    if (e.dead && e.y <= 0 && Math.floor(e.fadeTimer * 18) % 2 === 0) return;

    const dScale = this.getDepthScale(e.z);
    const shadowScale = Math.max(0.42, 1 - e.y / 380) * dScale;
    this.drawGroundShadow(ctx, e.x, e.z, 76 * e.scale * shadowScale, 19 * e.scale * shadowScale, 0.5);

    const spriteKey = this.resolveEnemySprite(e);
    let source: HTMLImageElement | HTMLCanvasElement = this.assets.sprites[spriteKey];
    if (e.hitFlash > 0) {
      source = this.assets.whiteMasks[spriteKey];
    } else if (e.archetype === 'dug' || e.archetype === 'simons') {
      const tinted = this.assets.tintedSprites[`${e.archetype}:${spriteKey}`];
      if (tinted) source = tinted;
    }

    const baseHeight = Math.round(252 * e.scale * dScale);
    let sx = 1;
    let sy = 1;
    let rot = 0;
    let bobY = 0;

    if (e.action === 'idle') {
      const b = Math.sin(e.animTime * 5.5);
      sx = 1 + b * 0.018;
      sy = 1 - b * 0.018;
    } else if (e.action === 'walk' || e.action === 'charge') {
      const w = Math.sin(e.animTime * (e.action === 'charge' ? 20 : 12));
      bobY = Math.abs(w) * 8;
      rot = w * 0.04;
    } else if (e.action === 'windup') {
      // Clear arcade telegraph flash before enemy strikes!
      sx = 0.94;
      sy = 1.05;
      ctx.save();
      ctx.fillStyle = 'rgba(255, 59, 59, 0.28)';
      ctx.beginPath();
      ctx.arc(e.x, e.z - baseHeight * 0.55, 62, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    } else if (e.action === 'thrown') {
      rot = e.actionTimer * 10 * (e.vx >= 0 ? 1 : -1);
    } else if (e.action === 'knockdown') {
      rot = -1.18;
      bobY = -36;
    } else if (e.action === 'grabbed') {
      bobY = Math.sin(this.worldTime * 35) * 2.5;
    }

    this.drawSpriteAnchored(ctx, source, e.x, e.z - e.y - bobY, baseHeight, e.facing, sx, sy, rot);
  }

  private resolveEnemySprite(e: EnemyEntity): SpriteKey {
    if (e.archetype === 'goliath') {
      if (e.action === 'hurt' || e.action === 'knockdown' || e.action === 'thrown' || e.action === 'grabbed') {
        return 'goliath_hurt';
      }
      if (e.action === 'attack') return 'goliath_lariat';
      if (e.action === 'walk' || e.action === 'charge') {
        return e.action === 'charge' || Math.floor(e.animTime * 7) % 2 === 0 ? 'goliath_charge' : 'goliath_idle';
      }
      return 'goliath_idle';
    }
    if (e.archetype === 'kagemaru') {
      if (e.action === 'hurt' || e.action === 'knockdown' || e.action === 'thrown') return 'boss_hurt';
      if (e.action === 'attack') return 'boss_slash';
      if (e.action === 'walk' || e.action === 'windup') {
        return Math.floor(e.animTime * 8) % 2 === 0 ? 'boss_dash' : 'boss_idle';
      }
      return 'boss_idle';
    }
    // Street punks (BREDD / DUG / SIMONS)
    if (e.action === 'hurt' || e.action === 'knockdown' || e.action === 'thrown' || e.action === 'grabbed') {
      return 'bredd_hurt';
    }
    if (e.action === 'attack') return 'bredd_punch';
    if (e.action === 'walk') {
      return Math.floor(e.animTime * 8) % 2 === 0 ? 'bredd_walk' : 'bredd_idle';
    }
    return 'bredd_idle';
  }

  private renderProp(ctx: CanvasRenderingContext2D, prop: PropEntity) {
    if (!this.assets) return;
    const dScale = this.getDepthScale(prop.z);
    const key: SpriteKey = prop.kind === 'drum' ? 'prop_drum' : 'prop_crate';
    const img = prop.hitFlash > 0 ? this.assets.whiteMasks[key] : this.assets.sprites[key];
    const jitter = prop.shakeTimer > 0 ? (Math.random() - 0.5) * 10 : 0;
    this.drawGroundShadow(ctx, prop.x, prop.z, 54 * dScale, 15 * dScale, 0.52);
    this.drawSpriteAnchored(ctx, img, prop.x + jitter, prop.z, Math.round(134 * dScale), 1, 1, 1, 0);
  }

  private renderThrownProp(ctx: CanvasRenderingContext2D, tp: ThrownPropEntity) {
    if (!this.assets) return;
    const dScale = this.getDepthScale(tp.z);
    const key: SpriteKey = tp.kind === 'drum' ? 'prop_drum' : 'prop_crate';
    const img = this.assets.sprites[key];
    const shScale = Math.max(0.4, 1 - tp.y / 380) * dScale;
    this.drawGroundShadow(ctx, tp.x, tp.z, 54 * shScale, 14 * shScale, 0.45);
    const drawH = Math.round(134 * dScale);
    const drawW = ((img.naturalWidth || img.width) / (img.naturalHeight || img.height)) * drawH;
    ctx.save();
    ctx.translate(tp.x, tp.z - tp.y - drawH * 0.5);
    ctx.rotate(tp.rot);
    ctx.drawImage(img, -drawW * 0.5, -drawH * 0.5, drawW, drawH);
    ctx.restore();
  }

  private renderPickup(ctx: CanvasRenderingContext2D, item: PickupEntity) {
    if (!this.assets) return;
    const bob = Math.sin(item.bobTime * 6) * 5;
    this.drawGroundShadow(ctx, item.x, item.z, 36, 10, 0.42);

    // Glowing arcade pickup aura ring on floor
    ctx.save();
    ctx.strokeStyle = item.kind === 'chicken' ? '#63ff7b' : item.kind === 'katana' ? '#00f2ff' : '#ff64e2';
    ctx.lineWidth = 2.5;
    ctx.globalAlpha = 0.55 + Math.sin(item.bobTime * 8) * 0.25;
    ctx.beginPath();
    ctx.ellipse(item.x, item.z - 2, 34, 10, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    if (item.kind === 'chicken') {
      this.drawSpriteAnchored(ctx, this.assets.sprites.item_chicken, item.x, item.z - item.y - bob, 72, 1, 1, 1, 0);
    } else if (item.kind === 'katana') {
      ctx.save();
      ctx.translate(item.x, item.z - item.y - 24 - bob);
      ctx.rotate(-0.18);
      ctx.shadowColor = '#00f2ff';
      ctx.shadowBlur = 14;
      ctx.fillStyle = '#1d2030';
      ctx.fillRect(-52, -4, 24, 8);
      ctx.fillStyle = '#ffd047';
      ctx.fillRect(-28, -11, 6, 22);
      ctx.fillStyle = '#00f2ff';
      ctx.beginPath();
      ctx.moveTo(-22, -4);
      ctx.lineTo(54, -2);
      ctx.lineTo(62, 2);
      ctx.lineTo(-22, 4);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    } else {
      // Glowing cyber diamond gem
      ctx.save();
      ctx.translate(item.x, item.z - item.y - 26 - bob);
      ctx.shadowColor = '#ff2e97';
      ctx.shadowBlur = 16;
      ctx.fillStyle = '#ff64e2';
      ctx.beginPath();
      ctx.moveTo(0, -22);
      ctx.lineTo(18, 0);
      ctx.lineTo(0, 22);
      ctx.lineTo(-18, 0);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.restore();
    }
  }

  private renderBonusCar(ctx: CanvasRenderingContext2D, car: BonusCarEntity) {
    if (!this.assets) return;
    const hpFrac = car.hp / car.maxHp;
    const jitterX = car.shakeTimer > 0 ? (Math.random() - 0.5) * 14 : 0;
    const jitterY = car.shakeTimer > 0 ? (Math.random() - 0.5) * 8 : 0;

    this.drawGroundShadow(ctx, car.x, car.z + 6, 255, 34, 0.62);

    const crushY = car.destroyed ? 0.62 : 0.85 + hpFrac * 0.15;
    this.drawSpriteAnchored(
      ctx,
      this.assets.sprites.bonus_car,
      car.x + jitterX,
      car.z + jitterY,
      195,
      1,
      1,
      crushY,
      car.destroyed ? 0.04 : 0
    );
    if (car.hitFlash > 0) {
      ctx.save();
      ctx.globalAlpha = 0.5;
      this.drawSpriteAnchored(
        ctx,
        this.assets.whiteMasks.bonus_car,
        car.x + jitterX,
        car.z + jitterY,
        195,
        1,
        1,
        crushY,
        car.destroyed ? 0.04 : 0
      );
      ctx.restore();
    }

    // Progressive comic damage cracks & scorch marks
    if (hpFrac < 0.8) {
      ctx.save();
      ctx.strokeStyle = '#12131d';
      ctx.lineWidth = 3;
      const drawCrack = (cx: number, cy: number, len: number) => {
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(cx + len * 0.4, cy - len * 0.35);
        ctx.lineTo(cx + len * 0.8, cy + len * 0.15);
        ctx.lineTo(cx + len, cy - len * 0.25);
        ctx.stroke();
      };
      drawCrack(car.x - 140 + jitterX, car.z - 85 + jitterY, 55);
      if (hpFrac < 0.55) drawCrack(car.x - 10 + jitterX, car.z - 120 + jitterY, 68);
      if (hpFrac < 0.3) drawCrack(car.x + 95 + jitterX, car.z - 90 + jitterY, 62);
      ctx.restore();
    }
  }

  private renderAfterimages(ctx: CanvasRenderingContext2D) {
    if (!this.assets) return;
    for (const a of this.afterimages) {
      ctx.save();
      ctx.globalAlpha = a.alpha;
      const img = this.assets.whiteMasks[a.spriteKey];
      ctx.shadowColor = a.tint;
      ctx.shadowBlur = 18;
      this.drawSpriteAnchored(ctx, img, a.x, a.z - a.y, a.height, a.facing, 1, 1, 0);
      ctx.restore();
    }
  }

  private renderWorldVfx(ctx: CanvasRenderingContext2D) {
    // Smoke puffs
    for (const sm of this.smoke) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, sm.alpha);
      ctx.fillStyle = sm.color;
      ctx.beginPath();
      ctx.arc(sm.x, sm.y, sm.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Katana / Boss Slash Arcs (Directional vertical, horizontal, X-cross & 360° Spinning Nade-Giri!)
    for (const sl of this.slashes) {
      const t = Math.max(0, sl.life / sl.maxLife);
      const progress = 1 - t;
      ctx.save();
      ctx.translate(sl.x, sl.y);
      ctx.scale(sl.facing, 1);
      ctx.globalAlpha = Math.min(1, t * 1.35);
      ctx.shadowColor = sl.color;
      ctx.shadowBlur = 24;

      if (sl.kind === 'spin360') {
        // Massive 360° Full-Moon Spinning Nade-Giri Cyclone Ring!
        const sweepStart = -Math.PI + progress * Math.PI * 2.2;
        const sweepEnd = sweepStart + Math.PI * 1.75;
        ctx.scale(1, 0.36); // Perspective-flattened 360° horizontal sword ring!
        ctx.strokeStyle = sl.color;
        ctx.lineWidth = 34 * t;
        ctx.beginPath();
        ctx.arc(0, 0, sl.radius, sweepStart, sweepEnd);
        ctx.stroke();

        ctx.strokeStyle = '#00f2ff';
        ctx.lineWidth = 18 * t;
        ctx.beginPath();
        ctx.arc(0, 0, sl.radius - 10, sweepStart - 0.5, sweepEnd + 0.35);
        ctx.stroke();

        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 8 * t;
        ctx.beginPath();
        ctx.arc(0, 0, sl.radius - 4, sweepStart, sweepEnd);
        ctx.stroke();
      } else if (sl.kind === 'horiz_r' || sl.kind === 'horiz_l') {
        // Blazing wide horizontal blade wave (L->R or reverse R->L!)
        const rev = sl.kind === 'horiz_l' ? -1 : 1;
        ctx.scale(1, 0.32);
        ctx.strokeStyle = sl.color;
        ctx.lineWidth = 28 * t;
        ctx.beginPath();
        ctx.arc(-40 * rev, 0, sl.radius, rev > 0 ? -0.95 : Math.PI - 0.95, rev > 0 ? 0.95 : Math.PI + 0.95);
        ctx.stroke();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 9 * t;
        ctx.beginPath();
        ctx.arc(-40 * rev, 0, sl.radius - 6, rev > 0 ? -0.85 : Math.PI - 0.85, rev > 0 ? 0.85 : Math.PI + 0.85);
        ctx.stroke();
      } else if (sl.kind === 'down' || sl.kind === 'up') {
        // Tall vertical overhead cleave / rising slash crescent!
        const isUp = sl.kind === 'up';
        ctx.strokeStyle = sl.color;
        ctx.lineWidth = 22 * t;
        ctx.beginPath();
        ctx.arc(-28, 0, sl.radius, isUp ? -1.35 : -1.5, isUp ? 1.45 : 1.35);
        ctx.stroke();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 7 * t;
        ctx.beginPath();
        ctx.arc(-24, 0, sl.radius - 5, isUp ? -1.25 : -1.35, isUp ? 1.3 : 1.25);
        ctx.stroke();
      } else {
        // Boss Kage-Maru twin crimson slash
        ctx.strokeStyle = sl.color;
        ctx.lineWidth = 16 * t;
        ctx.beginPath();
        ctx.arc(-20, 0, sl.radius, -1.1, 1.0);
        ctx.stroke();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 5 * t;
        ctx.beginPath();
        ctx.arc(-20, 0, sl.radius - 4, -1.0, 0.9);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Comic-Book Starburst Hit Impacts!
    for (const b of this.bursts) {
      const t = Math.max(0, b.life / b.maxLife);
      ctx.save();
      ctx.translate(b.x, b.y);
      ctx.rotate(b.angle);
      ctx.globalAlpha = Math.min(1, t * 1.4);

      // Outer magenta/orange ring
      ctx.strokeStyle = b.color;
      ctx.lineWidth = b.heavy ? 6 * t : 3.5 * t;
      ctx.beginPath();
      ctx.arc(0, 0, b.radius, 0, Math.PI * 2);
      ctx.stroke();

      // Starburst comic spikes
      const spikes = b.heavy ? 10 : 7;
      ctx.fillStyle = b.color;
      ctx.beginPath();
      for (let i = 0; i < spikes * 2; i++) {
        const r = i % 2 === 0 ? b.radius * 1.05 : b.radius * 0.36;
        const ang = (i * Math.PI) / spikes;
        const px = Math.cos(ang) * r;
        const py = Math.sin(ang) * r;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();

      // White hot core
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(0, 0, b.radius * 0.34, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Sparks & Flying Wooden Crate Planks (Reference Image 2!)
    for (const sp of this.sparks) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, sp.life / sp.maxLife);
      if (sp.isPlank) {
        ctx.translate(sp.x, sp.y);
        ctx.rotate(sp.rot ?? 0);
        ctx.fillStyle = sp.color;
        ctx.strokeStyle = '#1d120a';
        ctx.lineWidth = 1.5;
        ctx.fillRect(-sp.size, -3.5, sp.size * 2, 7);
        ctx.strokeRect(-sp.size, -3.5, sp.size * 2, 7);
      } else {
        ctx.fillStyle = sp.color;
        ctx.fillRect(sp.x - sp.size * 0.5, sp.y - sp.size * 0.5, sp.size, sp.size);
      }
      ctx.restore();
    }

    // Comic Impact Popups ("HIT!", "SMASH!", "K.O.!", "THROW!")
    for (const pop of this.popups) {
      const t = Math.max(0, pop.life / pop.maxLife);
      ctx.save();
      ctx.globalAlpha = Math.min(1, t * 1.5);
      ctx.font = `900 italic ${Math.round(28 * pop.scale)}px "Impact", "Arial Black", sans-serif`;
      ctx.textAlign = 'center';
      ctx.lineWidth = 6;
      ctx.strokeStyle = '#090b16';
      ctx.strokeText(pop.text, pop.x, pop.y);
      ctx.fillStyle = pop.color;
      ctx.fillText(pop.text, pop.x, pop.y);
      ctx.restore();
    }
  }

  private renderRain(ctx: CanvasRenderingContext2D) {
    ctx.save();
    ctx.strokeStyle = '#9ee7ff';
    ctx.lineWidth = 1.4;
    for (const r of this.rain) {
      ctx.globalAlpha = r.alpha;
      ctx.beginPath();
      ctx.moveTo(r.x, r.y);
      ctx.lineTo(r.x - 5, r.y + r.len);
      ctx.stroke();
    }
    ctx.restore();
  }

  private renderEmbers(ctx: CanvasRenderingContext2D) {
    ctx.save();
    for (const em of this.embers) {
      ctx.globalAlpha = em.alpha;
      ctx.fillStyle = em.color;
      ctx.shadowColor = em.color;
      ctx.shadowBlur = 8;
      ctx.beginPath();
      ctx.arc(em.x, em.y, em.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  /**
   * Reference Image 1 (Dragon's Crown iron fence) & Reference Image 2 (chain-link / streetlamp foreground parallax!)
   * Adds rich 2.5D depth along the bottom edge scrolling at 1.24x speed without obscuring gameplay!
   */
  private renderForegroundParallax(ctx: CanvasRenderingContext2D) {
    const px = (this.cameraX * 1.24) % 420;
    ctx.save();

    if (this.stage.foreground === 'castle') {
      // Ornate wrought-iron castle fence & stone pillars along very bottom edge (Reference Image 1!)
      ctx.fillStyle = 'rgba(10, 8, 16, 0.78)';
      ctx.strokeStyle = 'rgba(30, 22, 34, 0.9)';
      ctx.lineWidth = 3;
      for (let x = -px; x < LOGICAL_W + 420; x += 210) {
        // Stone fence base pillar
        ctx.fillRect(x, LOGICAL_H - 42, 34, 42);
        // Iron spear pickets
        for (let b = 46; b < 200; b += 22) {
          ctx.beginPath();
          ctx.moveTo(x + b, LOGICAL_H);
          ctx.lineTo(x + b, LOGICAL_H - 32);
          ctx.stroke();
        }
      }
    } else if (this.stage.foreground === 'docks') {
      // Harbor chain-link fence segments & iron mooring bollards (Reference Image 2!)
      ctx.strokeStyle = 'rgba(18, 22, 34, 0.65)';
      ctx.lineWidth = 2;
      for (let x = -px; x < LOGICAL_W + 420; x += 420) {
        ctx.fillStyle = 'rgba(12, 16, 28, 0.85)';
        ctx.fillRect(x, LOGICAL_H - 54, 14, 54);
        ctx.fillRect(x + 150, LOGICAL_H - 54, 14, 54);
        // Diagonal chain-link mesh
        for (let d = 14; d < 150; d += 14) {
          ctx.beginPath();
          ctx.moveTo(x + d, LOGICAL_H - 48);
          ctx.lineTo(x + Math.min(150, d + 26), LOGICAL_H);
          ctx.moveTo(x + d, LOGICAL_H);
          ctx.lineTo(x + Math.min(150, d + 26), LOGICAL_H - 48);
          ctx.stroke();
        }
      }
    } else if (this.stage.foreground === 'alley') {
      // Silhouetted guardrail posts & glowing curb reflectors
      ctx.fillStyle = 'rgba(8, 10, 22, 0.76)';
      for (let x = -px; x < LOGICAL_W + 420; x += 360) {
        ctx.fillRect(x, LOGICAL_H - 36, 12, 36);
        ctx.fillRect(x + 120, LOGICAL_H - 36, 12, 36);
        ctx.fillRect(x, LOGICAL_H - 24, 132, 8);
      }
    } else if (this.stage.foreground === 'elevator') {
      // Heavy foreground elevator corner steel beams
      ctx.fillStyle = 'rgba(10, 14, 24, 0.82)';
      ctx.fillRect(0, LOGICAL_H - 22, LOGICAL_W, 22);
      ctx.fillStyle = 'rgba(0, 242, 255, 0.25)';
      ctx.fillRect(40, LOGICAL_H - 12, 240, 4);
      ctx.fillRect(520, LOGICAL_H - 12, 240, 4);
      ctx.fillRect(1000, LOGICAL_H - 12, 240, 4);
    }

    ctx.restore();
  }

  private drawGroundShadow(
    ctx: CanvasRenderingContext2D,
    x: number,
    z: number,
    rx: number,
    ry: number,
    alpha: number
  ) {
    ctx.save();
    ctx.fillStyle = `rgba(3, 5, 16, ${alpha})`;
    ctx.beginPath();
    ctx.ellipse(x, z - 4, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  private drawSpriteAnchored(
    ctx: CanvasRenderingContext2D,
    img: HTMLImageElement | HTMLCanvasElement,
    footX: number,
    footY: number,
    targetHeight: number,
    facing: 1 | -1,
    scaleX: number,
    scaleY: number,
    rotation: number
  ) {
    const iw = img instanceof HTMLImageElement ? img.naturalWidth || img.width : img.width;
    const ih = img instanceof HTMLImageElement ? img.naturalHeight || img.height : img.height;
    if (!iw || !ih) return;
    const drawH = targetHeight;
    const drawW = (iw / ih) * drawH;

    ctx.save();
    ctx.translate(footX, footY);
    ctx.scale(facing * scaleX, scaleY);
    if (rotation !== 0) ctx.rotate(rotation);
    ctx.drawImage(img, -drawW * 0.5, -drawH, drawW, drawH);
    ctx.restore();
  }

  // --- HUD Snapshot ---

  private emitHud() {
    const boss = this.enemies.find((e) => e.isBoss && !e.dead);
    const activeBoss: TargetHudInfo | null = boss
      ? {
          name: boss.displayName,
          portrait: boss.portrait,
          hp: Math.max(0, boss.hp),
          maxHp: boss.maxHp,
          isBoss: true,
        }
      : null;

    this.onHudUpdate({
      phase: this.phase,
      stageId: this.stage.id,
      stageTitle: this.stage.title,
      stageSubtitle: this.stage.subtitle,
      timer: Math.ceil(this.stageTimer),
      hp: Math.ceil(this.player.hp),
      maxHp: this.player.maxHp,
      lives: this.player.lives,
      credits: this.player.credits,
      score: this.player.score,
      hiScore: this.hiScore,
      combo: this.player.hitCount,
      weapon: this.player.weapon,
      weaponHits: this.player.weaponHits,
      carrying: this.player.carriedProp ? this.player.carriedProp.kind : null,
      goPrompt: this.goPrompt,
      bannerText: this.bannerText,
      bannerSub: this.bannerSub,
      bannerTimer: this.bannerTimer,
      targetEnemy: this.targetEnemy ? { ...this.targetEnemy } : null,
      activeBoss,
      continueTimer: Math.ceil(this.continueTimer),
      loadProgress: this.loadProgress,
      muted: this.sound.isMuted(),
      grabbing: this.player.action === 'grab_hold' || this.player.action === 'grab_knee',
      guarding: this.player.action === 'guard',
      bonusComplete: this.bonusComplete,
    });
  }

  public dispose() {
    cancelAnimationFrame(this.rafId);
    window.removeEventListener('resize', this.handleResize);
    this.sound.stopBgm();
  }
}
