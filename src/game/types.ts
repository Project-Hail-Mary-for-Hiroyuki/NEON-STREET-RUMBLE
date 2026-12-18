export type GamePhase =
  | 'loading'
  | 'title'
  | 'playing'
  | 'paused'
  | 'stage_clear'
  | 'bonus_intro'
  | 'continue'
  | 'victory'
  | 'gameover';

// 0: Shinjuku Alley, 1: Cyber Subway, 2: Bonus Car Smash, 3: Bayside Docks, 4: Glass Elevator, 5: Shogun Castle
export type StageId = 0 | 1 | 2 | 3 | 4 | 5;

export type PortraitKey = 'kai' | 'bredd' | 'dug' | 'simons' | 'goliath' | 'kagemaru' | 'car';

export type EnemyArchetype = 'bredd' | 'dug' | 'simons' | 'goliath' | 'kagemaru';

export type PlayerAction =
  | 'idle'
  | 'walk'
  | 'guard'
  | 'attack1'
  | 'attack2'
  | 'attack3'
  | 'attack4'
  | 'katana_down'
  | 'katana_up'
  | 'katana_horiz1'
  | 'katana_horiz2'
  | 'katana_spin'
  | 'lift_throw'
  | 'jump'
  | 'jump_kick'
  | 'wall_jump'
  | 'grab_hold'
  | 'grab_knee'
  | 'grab_throw'
  | 'uppercut'
  | 'dash'
  | 'megacrash'
  | 'hurt'
  | 'down';

export type EnemyAction =
  | 'idle'
  | 'walk'
  | 'windup'
  | 'attack'
  | 'charge'
  | 'grabbed'
  | 'thrown'
  | 'hurt'
  | 'knockdown'
  | 'getup';

export type EnemyAiMode =
  | 'stalk'
  | 'approach'
  | 'retreat'
  | 'sidestep'
  | 'flank'
  | 'lineup_charge';

export type PropKind = 'drum' | 'crate';

export type PickupKind = 'chicken' | 'katana' | 'gem';

export interface CarriedProp {
  kind: PropKind;
  drop: PickupKind;
}

export interface PlayerEntity {
  x: number;
  z: number;
  y: number;
  vx: number;
  vz: number;
  vy: number;
  facing: 1 | -1;
  hp: number;
  maxHp: number;
  lives: number;
  credits: number;
  score: number;
  action: PlayerAction;
  actionTimer: number;
  actionDuration: number;
  comboStep: number;
  comboWindow: number;
  hitCount: number;
  comboDisplayTimer: number;
  invulnTimer: number;
  hitIds: Set<number>;
  grabTargetId: number | null;
  grabKneesLeft: number;
  grabTimer: number;
  weapon: 'none' | 'katana';
  weaponHits: number;
  weaponDropHits: number;
  carriedProp: CarriedProp | null;
  animTime: number;
  flashTimer: number;
  wallJumpUsed: boolean;
  guardTime: number;
  finisherToggle: number;
}

export interface EnemyEntity {
  id: number;
  archetype: EnemyArchetype;
  displayName: string;
  portrait: PortraitKey;
  isBoss: boolean;
  x: number;
  z: number;
  y: number;
  vx: number;
  vz: number;
  vy: number;
  facing: 1 | -1;
  hp: number;
  maxHp: number;
  speed: number;
  damage: number;
  scale: number;
  action: EnemyAction;
  actionTimer: number;
  actionDuration: number;
  aiCooldown: number;
  aiMode: EnemyAiMode;
  aiTimer: number;
  evadeCooldown: number;
  preferredSide: 1 | -1;
  strafeDir: 1 | -1;
  pacePhase: number;
  hitFlash: number;
  invulnTimer: number;
  didHit: boolean;
  animTime: number;
  thrownHitIds: Set<number>;
  dead: boolean;
  fadeTimer: number;
}

export interface PropEntity {
  id: number;
  kind: PropKind;
  x: number;
  z: number;
  hp: number;
  maxHp: number;
  drop: PickupKind;
  hitFlash: number;
  shakeTimer: number;
  broken: boolean;
}

export interface ThrownPropEntity {
  id: number;
  kind: PropKind;
  drop: PickupKind;
  x: number;
  z: number;
  y: number;
  vx: number;
  vy: number;
  rot: number;
  hitIds: Set<number>;
  life: number;
}

export interface PickupEntity {
  id: number;
  kind: PickupKind;
  x: number;
  z: number;
  y: number;
  vy: number;
  bobTime: number;
  life: number;
}

export interface BonusCarEntity {
  x: number;
  z: number;
  hp: number;
  maxHp: number;
  hitFlash: number;
  shakeTimer: number;
  destroyed: boolean;
  explosionTimer: number;
}

export interface ImpactPopup {
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  scale: number;
  life: number;
  maxLife: number;
}

export interface SparkParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  life: number;
  maxLife: number;
  gravity: number;
  rot?: number;
  vrot?: number;
  isPlank?: boolean;
}

export interface HitBurst {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  color: string;
  life: number;
  maxLife: number;
  heavy: boolean;
  angle: number;
}

export type SlashKind = 'down' | 'up' | 'horiz_r' | 'horiz_l' | 'spin360' | 'boss';

export interface SlashArc {
  kind: SlashKind;
  x: number;
  y: number;
  facing: 1 | -1;
  color: string;
  radius: number;
  life: number;
  maxLife: number;
}

export interface TargetHudInfo {
  name: string;
  portrait: PortraitKey;
  hp: number;
  maxHp: number;
  isBoss: boolean;
}

export interface HudSnapshot {
  phase: GamePhase;
  stageId: StageId;
  stageTitle: string;
  stageSubtitle: string;
  timer: number;
  hp: number;
  maxHp: number;
  lives: number;
  credits: number;
  score: number;
  hiScore: number;
  combo: number;
  weapon: 'none' | 'katana';
  weaponHits: number;
  carrying: PropKind | null;
  goPrompt: boolean;
  bannerText: string;
  bannerSub: string;
  bannerTimer: number;
  targetEnemy: TargetHudInfo | null;
  activeBoss: TargetHudInfo | null;
  continueTimer: number;
  loadProgress: number;
  muted: boolean;
  grabbing: boolean;
  guarding: boolean;
  bonusComplete: boolean;
}
