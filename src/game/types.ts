export type Difficulty = 'casual' | 'arcade' | 'cybergod';

export type GameState = 'title' | 'playing' | 'paused' | 'stage_clear' | 'gameover' | 'victory';

export type AttackId =
  | 'jab1'
  | 'jab2'
  | 'finisher'
  | 'jumpkick'
  | 'uppercut'
  | 'dashstrike'
  | 'parry_counter'
  | 'overdrive';

export interface AttackDef {
  id: AttackId;
  name: string;
  damage: number;
  stagger: number;
  rangeX: number;
  rangeZ: number;
  duration: number;
  hitStart: number;
  hitEnd: number;
  knockX: number;
  launchY: number;
  hitstop: number;
  shake: number;
  color: number;
  guardBreak?: boolean;
  aoe?: boolean;
  dashSpeed?: number;
  invuln?: boolean;
}

export const PLAYER_ATTACKS: Record<AttackId, AttackDef> = {
  jab1: {
    id: 'jab1',
    name: 'NEON JAB',
    damage: 10,
    stagger: 12,
    rangeX: 1.7,
    rangeZ: 0.95,
    duration: 0.22,
    hitStart: 0.06,
    hitEnd: 0.14,
    knockX: 2.2,
    launchY: 0,
    hitstop: 0.038,
    shake: 0.09,
    color: 0x00f0ff,
  },
  jab2: {
    id: 'jab2',
    name: 'CYBER CROSS',
    damage: 14,
    stagger: 16,
    rangeX: 1.85,
    rangeZ: 1.0,
    duration: 0.25,
    hitStart: 0.07,
    hitEnd: 0.16,
    knockX: 3.0,
    launchY: 0,
    hitstop: 0.048,
    shake: 0.14,
    color: 0x38bdf8,
  },
  finisher: {
    id: 'finisher',
    name: 'PLASMA ROUNDHOUSE',
    damage: 24,
    stagger: 30,
    rangeX: 2.15,
    rangeZ: 1.15,
    duration: 0.36,
    hitStart: 0.1,
    hitEnd: 0.22,
    knockX: 8.5,
    launchY: 3.8,
    hitstop: 0.08,
    shake: 0.28,
    color: 0xff2a9d,
    guardBreak: true,
  },
  jumpkick: {
    id: 'jumpkick',
    name: 'SKY DIVE KICK',
    damage: 18,
    stagger: 22,
    rangeX: 1.9,
    rangeZ: 1.05,
    duration: 0.34,
    hitStart: 0.05,
    hitEnd: 0.28,
    knockX: 5.5,
    launchY: 1.5,
    hitstop: 0.06,
    shake: 0.2,
    color: 0x00f0ff,
  },
  uppercut: {
    id: 'uppercut',
    name: 'RISING DRAGON',
    damage: 20,
    stagger: 34,
    rangeX: 1.85,
    rangeZ: 1.05,
    duration: 0.4,
    hitStart: 0.08,
    hitEnd: 0.24,
    knockX: 2.8,
    launchY: 8.4,
    hitstop: 0.075,
    shake: 0.26,
    color: 0x38f9d7,
    guardBreak: true,
  },
  dashstrike: {
    id: 'dashstrike',
    name: 'PHANTOM BLITZ',
    damage: 19,
    stagger: 32,
    rangeX: 2.1,
    rangeZ: 1.15,
    duration: 0.34,
    hitStart: 0.04,
    hitEnd: 0.26,
    knockX: 7.2,
    launchY: 2.2,
    hitstop: 0.065,
    shake: 0.24,
    color: 0x60a5fa,
    guardBreak: true,
    dashSpeed: 15.5,
    invuln: true,
  },
  parry_counter: {
    id: 'parry_counter',
    name: 'FLASH COUNTER',
    damage: 32,
    stagger: 55,
    rangeX: 2.5,
    rangeZ: 1.4,
    duration: 0.32,
    hitStart: 0.04,
    hitEnd: 0.18,
    knockX: 9.5,
    launchY: 5.0,
    hitstop: 0.11,
    shake: 0.38,
    color: 0xfacc15,
    guardBreak: true,
    invuln: true,
  },
  overdrive: {
    id: 'overdrive',
    name: 'NEON PHANTOM BARRAGE',
    damage: 58,
    stagger: 90,
    rangeX: 5.2,
    rangeZ: 3.4,
    duration: 0.72,
    hitStart: 0.12,
    hitEnd: 0.56,
    knockX: 11.5,
    launchY: 7.8,
    hitstop: 0.14,
    shake: 0.55,
    color: 0xff2a9d,
    guardBreak: true,
    aoe: true,
    invuln: true,
  },
};

export type EnemyKind =
  | 'ninja'
  | 'robot'
  | 'gunner'
  | 'shield'
  | 'boss_shogun_ninja'
  | 'boss_titan'
  | 'boss_overlord';

export type PickupKind = 'ramen' | 'cell' | 'overclock';

export interface WaveSpawn {
  kind: EnemyKind;
  offsetX: number;
  z: number;
}

export interface StageWave {
  lockX: number;
  spawns: WaveSpawn[];
  boss?: boolean;
  banner?: string;
}

export interface StageDef {
  id: number;
  name: string;
  subtitle: string;
  length: number;
  theme: 'alley' | 'metro' | 'heliport';
  fogColor: number;
  ambientColor: number;
  accentColor: number;
  secondaryColor: number;
  waves: StageWave[];
}

export const DIFFICULTY_MULT: Record<
  Difficulty,
  { enemyHp: number; enemyDmg: number; aggro: number; label: string }
> = {
  casual: { enemyHp: 0.78, enemyDmg: 0.7, aggro: 0.85, label: 'CASUAL' },
  arcade: { enemyHp: 1.0, enemyDmg: 1.0, aggro: 1.0, label: 'ARCADE' },
  cybergod: { enemyHp: 1.35, enemyDmg: 1.45, aggro: 1.25, label: 'CYBER-GOD' },
};

export const WORLD = {
  Z_MIN: -2.45,
  Z_MAX: 2.45,
  GRAVITY: 26,
  JUMP_VEL: 10.6,
};

export const STAGES: StageDef[] = [
  {
    id: 1,
    name: 'SHINJUKU NEON ALLEY',
    subtitle: 'SECTOR 01 // RAIN-SOAKED BACKSTREETS',
    length: 44,
    theme: 'alley',
    fogColor: 0x090617,
    ambientColor: 0x3b2d6e,
    accentColor: 0x00f0ff,
    secondaryColor: 0xff2a9d,
    waves: [
      {
        lockX: 11,
        banner: 'AMBUSH // CYBER CLAN',
        spawns: [
          { kind: 'ninja', offsetX: 8.5, z: -0.9 },
          { kind: 'ninja', offsetX: 10.0, z: 1.1 },
          { kind: 'gunner', offsetX: 11.5, z: 0.0 },
        ],
      },
      {
        lockX: 24,
        banner: 'HEAVY UNIT DETECTED',
        spawns: [
          { kind: 'shield', offsetX: 8.8, z: -0.6 },
          { kind: 'ninja', offsetX: -8.5, z: 1.2 },
          { kind: 'robot', offsetX: 10.5, z: 0.8 },
          { kind: 'gunner', offsetX: 11.5, z: -1.4 },
        ],
      },
      {
        lockX: 37,
        boss: true,
        banner: 'BOSS // KAGE-MARU: TWIN BLADE PHANTOM',
        spawns: [
          { kind: 'boss_shogun_ninja', offsetX: 9.5, z: 0 },
          { kind: 'ninja', offsetX: -8.5, z: -1.4 },
        ],
      },
    ],
  },
  {
    id: 2,
    name: 'CYBER METRO UNDERPASS',
    subtitle: 'SECTOR 02 // SUBTERRANEAN TRANSIT LINE',
    length: 46,
    theme: 'metro',
    fogColor: 0x06101c,
    ambientColor: 0x26486b,
    accentColor: 0x38f9d7,
    secondaryColor: 0xa855f7,
    waves: [
      {
        lockX: 12,
        banner: 'TRANSIT SECURITY BREACH',
        spawns: [
          { kind: 'shield', offsetX: 8.5, z: -1.0 },
          { kind: 'gunner', offsetX: 10.5, z: 1.3 },
          { kind: 'ninja', offsetX: -8.5, z: 0.2 },
          { kind: 'shield', offsetX: 10.0, z: 0.1 },
        ],
      },
      {
        lockX: 25,
        banner: 'ARMORED SQUADRON',
        spawns: [
          { kind: 'robot', offsetX: 9.0, z: -1.1 },
          { kind: 'robot', offsetX: 10.2, z: 1.1 },
          { kind: 'gunner', offsetX: -8.8, z: 0.0 },
          { kind: 'ninja', offsetX: 11.5, z: 0.0 },
        ],
      },
      {
        lockX: 39,
        boss: true,
        banner: 'BOSS // TITAN-X: SIEGE AUTOMATON',
        spawns: [
          { kind: 'boss_titan', offsetX: 9.8, z: 0 },
          { kind: 'gunner', offsetX: -8.8, z: -1.5 },
        ],
      },
    ],
  },
  {
    id: 3,
    name: 'SKYLINE HELIPORT',
    subtitle: 'SECTOR 03 // STORM AT THE SUMMIT',
    length: 42,
    theme: 'heliport',
    fogColor: 0x10051c,
    ambientColor: 0x4c1d5e,
    accentColor: 0xfacc15,
    secondaryColor: 0xff2a9d,
    waves: [
      {
        lockX: 13,
        banner: 'ELITE GUARD // FINAL ASCENT',
        spawns: [
          { kind: 'shield', offsetX: 8.6, z: -1.1 },
          { kind: 'robot', offsetX: 10.0, z: 1.1 },
          { kind: 'ninja', offsetX: -8.5, z: -0.7 },
          { kind: 'gunner', offsetX: 11.2, z: 0.0 },
          { kind: 'ninja', offsetX: -9.5, z: 1.4 },
        ],
      },
      {
        lockX: 32,
        boss: true,
        banner: 'FINAL BOSS // SHOGUN ZERO: NEON OVERLORD',
        spawns: [{ kind: 'boss_overlord', offsetX: 9.2, z: 0 }],
      },
    ],
  },
];

export interface StyleRankInfo {
  rank: 'D' | 'C' | 'B' | 'A' | 'S' | 'SS' | 'SSS';
  label: string;
  color: string;
  multiplier: number;
}

export function getStyleRank(points: number): StyleRankInfo {
  if (points >= 150) return { rank: 'SSS', label: 'CYBER GODLIKE', color: '#ff2a9d', multiplier: 3.0 };
  if (points >= 115) return { rank: 'SS', label: 'SUPERNOVA', color: '#facc15', multiplier: 2.5 };
  if (points >= 82) return { rank: 'S', label: 'SAVAGE NEON', color: '#38f9d7', multiplier: 2.0 };
  if (points >= 54) return { rank: 'A', label: 'APEX STRIKER', color: '#00f0ff', multiplier: 1.6 };
  if (points >= 32) return { rank: 'B', label: 'BRUTAL FLOW', color: '#60a5fa', multiplier: 1.35 };
  if (points >= 14) return { rank: 'C', label: 'CLEAN COMBO', color: '#a78bfa', multiplier: 1.15 };
  return { rank: 'D', label: 'DANGER', color: '#94a3b8', multiplier: 1.0 };
}
