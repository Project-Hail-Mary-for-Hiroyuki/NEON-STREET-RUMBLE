import type { EnemyArchetype, PickupKind, PropKind, StageId } from './types';
import type { BgKey } from './assets';
import type { BgmMode } from './audio';

export interface WaveSpawn {
  archetype: EnemyArchetype;
  name: string;
  side: 'left' | 'right';
  z: number;
  delay: number;
}

export interface StageWave {
  triggerX: number;
  lockX: number;
  isBossWave?: boolean;
  banner?: string;
  spawns: WaveSpawn[];
}

export interface StagePropDef {
  kind: PropKind;
  x: number;
  z: number;
  drop: PickupKind;
}

export interface StageConfig {
  id: StageId;
  title: string;
  subtitle: string;
  bgKey: BgKey;
  bgm: BgmMode;
  worldLength: number;
  timeLimit: number;
  zMin: number;
  zMax: number;
  hasRain: boolean;
  isSubway: boolean;
  isBonusCar: boolean;
  props: StagePropDef[];
  waves: StageWave[];
}

export const STAGES: StageConfig[] = [
  {
    id: 0,
    title: 'STAGE 1 — SHINJUKU NEON ALLEY',
    subtitle: 'AREA 1-1 : DENNOU DISTRICT',
    bgKey: 'stage1',
    bgm: 'stage1',
    worldLength: 3100,
    timeLimit: 99,
    zMin: 488,
    zMax: 682,
    hasRain: true,
    isSubway: false,
    isBonusCar: false,
    props: [
      { kind: 'drum', x: 560, z: 540, drop: 'katana' },
      { kind: 'crate', x: 1180, z: 515, drop: 'chicken' },
      { kind: 'drum', x: 1740, z: 625, drop: 'gem' },
      { kind: 'crate', x: 2220, z: 520, drop: 'chicken' },
      { kind: 'drum', x: 2560, z: 635, drop: 'katana' },
    ],
    waves: [
      {
        triggerX: 220,
        lockX: 160,
        spawns: [
          { archetype: 'bredd', name: 'BREDD', side: 'right', z: 565, delay: 0.1 },
          { archetype: 'dug', name: 'DUG', side: 'right', z: 630, delay: 0.55 },
          { archetype: 'bredd', name: 'JAKE', side: 'left', z: 545, delay: 1.5 },
        ],
      },
      {
        triggerX: 1020,
        lockX: 880,
        spawns: [
          { archetype: 'dug', name: 'DUG', side: 'right', z: 530, delay: 0.1 },
          { archetype: 'simons', name: 'SIMONS', side: 'right', z: 645, delay: 0.45 },
          { archetype: 'bredd', name: 'BREDD', side: 'left', z: 590, delay: 1.1 },
          { archetype: 'dug', name: 'AXEL', side: 'right', z: 575, delay: 1.9 },
        ],
      },
      {
        triggerX: 1760,
        lockX: 1580,
        banner: 'HEAVYWEIGHT APPROACHING!',
        spawns: [
          { archetype: 'goliath', name: 'ANDORE', side: 'right', z: 580, delay: 0.2 },
          { archetype: 'bredd', name: 'BREDD', side: 'left', z: 530, delay: 0.8 },
          { archetype: 'simons', name: 'SIMONS', side: 'right', z: 650, delay: 1.7 },
        ],
      },
      {
        triggerX: 2380,
        lockX: 1820,
        isBossWave: true,
        banner: 'WARNING! BOSS: KAGE-MARU',
        spawns: [
          { archetype: 'kagemaru', name: 'KAGE-MARU', side: 'right', z: 585, delay: 0.45 },
          { archetype: 'bredd', name: 'BREDD', side: 'left', z: 525, delay: 2.2 },
          { archetype: 'dug', name: 'DUG', side: 'right', z: 655, delay: 4.5 },
        ],
      },
    ],
  },
  {
    id: 1,
    title: 'STAGE 2 — SHINJUKU CYBER EXPRESS',
    subtitle: 'AREA 2-1 : MOVING SUBWAY CAR',
    bgKey: 'stage2',
    bgm: 'stage2',
    worldLength: 2650,
    timeLimit: 99,
    zMin: 486,
    zMax: 678,
    hasRain: false,
    isSubway: true,
    isBonusCar: false,
    props: [
      { kind: 'crate', x: 520, z: 515, drop: 'katana' },
      { kind: 'drum', x: 1220, z: 620, drop: 'chicken' },
      { kind: 'crate', x: 1880, z: 518, drop: 'chicken' },
    ],
    waves: [
      {
        triggerX: 210,
        lockX: 140,
        spawns: [
          { archetype: 'dug', name: 'DUG', side: 'right', z: 545, delay: 0.1 },
          { archetype: 'simons', name: 'SIMONS', side: 'right', z: 635, delay: 0.5 },
          { archetype: 'bredd', name: 'JAKE', side: 'left', z: 585, delay: 1.2 },
        ],
      },
      {
        triggerX: 1050,
        lockX: 880,
        banner: 'SUBWAY AMBUSH!',
        spawns: [
          { archetype: 'goliath', name: 'ANDORE JR.', side: 'right', z: 550, delay: 0.15 },
          { archetype: 'goliath', name: 'FATHER ANDORE', side: 'left', z: 635, delay: 1.2 },
          { archetype: 'simons', name: 'SIMONS', side: 'right', z: 590, delay: 2.1 },
        ],
      },
      {
        triggerX: 1920,
        lockX: 1370,
        isBossWave: true,
        banner: 'FINAL SHOWDOWN: KAGE-MARU EX',
        spawns: [
          { archetype: 'kagemaru', name: 'KAGE-MARU EX', side: 'right', z: 585, delay: 0.4 },
          { archetype: 'goliath', name: 'ANDORE', side: 'left', z: 645, delay: 2.8 },
        ],
      },
    ],
  },
  {
    id: 2,
    title: 'BONUS STAGE — BREAK THE CYBER CAR!',
    subtitle: 'SMASH IT BEFORE TIME RUNS OUT!',
    bgKey: 'stage1',
    bgm: 'bonus',
    worldLength: 1280,
    timeLimit: 35,
    zMin: 490,
    zMax: 680,
    hasRain: true,
    isSubway: false,
    isBonusCar: true,
    props: [
      { kind: 'drum', x: 210, z: 555, drop: 'katana' },
    ],
    waves: [],
  },
];
