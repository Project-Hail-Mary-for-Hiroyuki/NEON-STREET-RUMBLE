import type { EnemyArchetype, PickupKind, PropKind, StageId } from './types';
import type { BgKey } from './assets';
import type { BgmMode } from './audio';

export interface WaveSpawn {
  archetype: EnemyArchetype;
  name: string;
  side: 'left' | 'right';
  z: number;
  delay: number;
  dropIn?: boolean; // For Elevator / Rooftop vertical drop-in spawns!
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

export type ForegroundStyle = 'alley' | 'subway' | 'docks' | 'elevator' | 'castle';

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
  hasEmbers: boolean;
  isSubway: boolean;
  isElevator: boolean;
  isBonusCar: boolean;
  foreground: ForegroundStyle;
  ambientTint?: string;
  props: StagePropDef[];
  waves: StageWave[];
}

export const STAGES: StageConfig[] = [
  // STAGE 1: Shinjuku Neon Alley (Final Fight / Streets of Rage Downtown)
  {
    id: 0,
    title: 'STAGE 1 — SHINJUKU NEON ALLEY',
    subtitle: 'AREA 1-1 : DENNOU DISTRICT',
    bgKey: 'stage1',
    bgm: 'stage1',
    worldLength: 3100,
    timeLimit: 99,
    zMin: 562,
    zMax: 696,
    hasRain: true,
    hasEmbers: false,
    isSubway: false,
    isElevator: false,
    isBonusCar: false,
    foreground: 'alley',
    props: [
      { kind: 'drum', x: 520, z: 595, drop: 'katana' },
      { kind: 'crate', x: 1120, z: 590, drop: 'chicken' },
      { kind: 'drum', x: 1720, z: 655, drop: 'gem' },
      { kind: 'crate', x: 2220, z: 592, drop: 'chicken' },
      { kind: 'drum', x: 2560, z: 658, drop: 'katana' },
    ],
    waves: [
      {
        triggerX: 220,
        lockX: 160,
        spawns: [
          { archetype: 'bredd', name: 'BREDD', side: 'right', z: 610, delay: 0.1 },
          { archetype: 'dug', name: 'DUG', side: 'right', z: 662, delay: 0.55 },
          { archetype: 'bredd', name: 'JAKE', side: 'left', z: 592, delay: 1.5 },
        ],
      },
      {
        triggerX: 1020,
        lockX: 880,
        spawns: [
          { archetype: 'dug', name: 'DUG', side: 'right', z: 588, delay: 0.1 },
          { archetype: 'simons', name: 'SIMONS', side: 'right', z: 668, delay: 0.45 },
          { archetype: 'bredd', name: 'BREDD', side: 'left', z: 625, delay: 1.1 },
          { archetype: 'dug', name: 'AXEL', side: 'right', z: 610, delay: 1.9 },
        ],
      },
      {
        triggerX: 1760,
        lockX: 1580,
        banner: 'HEAVYWEIGHT APPROACHING!',
        spawns: [
          { archetype: 'goliath', name: 'ANDORE', side: 'right', z: 625, delay: 0.2 },
          { archetype: 'bredd', name: 'BREDD', side: 'left', z: 585, delay: 0.8 },
          { archetype: 'simons', name: 'SIMONS', side: 'right', z: 672, delay: 1.7 },
        ],
      },
      {
        triggerX: 2380,
        lockX: 1820,
        isBossWave: true,
        banner: 'WARNING! BOSS: KAGE-MARU',
        spawns: [
          { archetype: 'kagemaru', name: 'KAGE-MARU', side: 'right', z: 628, delay: 0.45 },
          { archetype: 'bredd', name: 'BREDD', side: 'left', z: 585, delay: 2.2 },
          { archetype: 'dug', name: 'DUG', side: 'right', z: 674, delay: 4.5 },
        ],
      },
    ],
  },

  // STAGE 2: Shinjuku Cyber Express (Final Fight Moving Subway Car)
  {
    id: 1,
    title: 'STAGE 2 — SHINJUKU CYBER EXPRESS',
    subtitle: 'AREA 2-1 : MOVING SUBWAY CAR',
    bgKey: 'stage2',
    bgm: 'stage2',
    worldLength: 2650,
    timeLimit: 99,
    zMin: 534,
    zMax: 690,
    hasRain: false,
    hasEmbers: false,
    isSubway: true,
    isElevator: false,
    isBonusCar: false,
    foreground: 'subway',
    props: [
      { kind: 'crate', x: 520, z: 562, drop: 'katana' },
      { kind: 'drum', x: 1220, z: 645, drop: 'chicken' },
      { kind: 'crate', x: 1880, z: 560, drop: 'chicken' },
    ],
    waves: [
      {
        triggerX: 210,
        lockX: 140,
        spawns: [
          { archetype: 'dug', name: 'DUG', side: 'right', z: 575, delay: 0.1 },
          { archetype: 'simons', name: 'SIMONS', side: 'right', z: 655, delay: 0.5 },
          { archetype: 'bredd', name: 'JAKE', side: 'left', z: 615, delay: 1.2 },
        ],
      },
      {
        triggerX: 1050,
        lockX: 880,
        banner: 'SUBWAY AMBUSH!',
        spawns: [
          { archetype: 'goliath', name: 'ANDORE JR.', side: 'right', z: 580, delay: 0.15 },
          { archetype: 'goliath', name: 'FATHER ANDORE', side: 'left', z: 655, delay: 1.2 },
          { archetype: 'simons', name: 'SIMONS', side: 'right', z: 618, delay: 2.1 },
        ],
      },
      {
        triggerX: 1920,
        lockX: 1370,
        isBossWave: true,
        banner: 'SUBWAY BOSS: KAGE-MARU',
        spawns: [
          { archetype: 'kagemaru', name: 'KAGE-MARU', side: 'right', z: 615, delay: 0.4 },
          { archetype: 'goliath', name: 'ANDORE', side: 'left', z: 662, delay: 2.8 },
        ],
      },
    ],
  },

  // BONUS STAGE: Break the Cyber Car!
  {
    id: 2,
    title: 'BONUS STAGE — BREAK THE CYBER CAR!',
    subtitle: 'SMASH IT BEFORE TIME RUNS OUT!',
    bgKey: 'stage1',
    bgm: 'bonus',
    worldLength: 1280,
    timeLimit: 35,
    zMin: 562,
    zMax: 696,
    hasRain: true,
    hasEmbers: false,
    isSubway: false,
    isElevator: false,
    isBonusCar: true,
    foreground: 'alley',
    props: [
      { kind: 'drum', x: 210, z: 600, drop: 'katana' },
    ],
    waves: [],
  },

  // NEW STAGE 3: Neo-Tokyo Bayside Docks (Streets of Rage / Final Fight Bay Area Homage!)
  {
    id: 3,
    title: 'STAGE 3 — NEO-TOKYO BAYSIDE DOCKS',
    subtitle: 'AREA 3-1 : TWILIGHT CARGO PIER',
    bgKey: 'stage3',
    bgm: 'stage1',
    worldLength: 3200,
    timeLimit: 99,
    zMin: 530,
    zMax: 696,
    hasRain: false,
    hasEmbers: false,
    isSubway: false,
    isElevator: false,
    isBonusCar: false,
    foreground: 'docks',
    ambientTint: 'rgba(255, 130, 50, 0.06)',
    props: [
      { kind: 'crate', x: 460, z: 585, drop: 'katana' },
      { kind: 'drum', x: 960, z: 655, drop: 'gem' },
      { kind: 'crate', x: 1480, z: 575, drop: 'chicken' },
      { kind: 'drum', x: 1980, z: 650, drop: 'katana' },
      { kind: 'crate', x: 2560, z: 580, drop: 'chicken' },
    ],
    waves: [
      {
        triggerX: 220,
        lockX: 160,
        banner: 'DOCKSIDE GANG AMBUSH!',
        spawns: [
          { archetype: 'bredd', name: 'BREDD', side: 'right', z: 590, delay: 0.1 },
          { archetype: 'simons', name: 'SIMONS', side: 'right', z: 655, delay: 0.45 },
          { archetype: 'dug', name: 'DUG', side: 'left', z: 615, delay: 1.2 },
          { archetype: 'bredd', name: 'HOLLY', side: 'right', z: 570, delay: 1.9 },
        ],
      },
      {
        triggerX: 1120,
        lockX: 920,
        banner: 'WRESTLER BROTHERS!',
        spawns: [
          { archetype: 'goliath', name: 'ANDORE', side: 'right', z: 585, delay: 0.2 },
          { archetype: 'goliath', name: 'G. ANDORE', side: 'left', z: 660, delay: 1.1 },
          { archetype: 'dug', name: 'DUG', side: 'right', z: 615, delay: 2.0 },
        ],
      },
      {
        triggerX: 2050,
        lockX: 1920,
        isBossWave: true,
        banner: 'HARBOR BOSS: IRON ANDORE & KAGE',
        spawns: [
          { archetype: 'kagemaru', name: 'DOCKS KAGE-MARU', side: 'right', z: 615, delay: 0.35 },
          { archetype: 'goliath', name: 'IRON ANDORE', side: 'left', z: 655, delay: 1.5 },
          { archetype: 'simons', name: 'SIMONS', side: 'right', z: 568, delay: 3.4 },
        ],
      },
    ],
  },

  // NEW STAGE 4: Skyline Glass Elevator (Streets of Rage 2/4 Iconic Rising Elevator Battle!)
  {
    id: 4,
    title: 'STAGE 4 — SKYLINE GLASS ELEVATOR',
    subtitle: 'AREA 4-1 : ASCENDING TO FLOOR 88F',
    bgKey: 'stage4',
    bgm: 'stage2',
    worldLength: 1280,
    timeLimit: 99,
    zMin: 536,
    zMax: 686,
    hasRain: false,
    hasEmbers: false,
    isSubway: false,
    isElevator: true,
    isBonusCar: false,
    foreground: 'elevator',
    props: [
      { kind: 'crate', x: 340, z: 580, drop: 'katana' },
      { kind: 'drum', x: 960, z: 655, drop: 'chicken' },
    ],
    waves: [
      {
        triggerX: 0,
        lockX: 0,
        banner: 'FLOOR 20F — ELEVATOR AMBUSH!',
        spawns: [
          { archetype: 'dug', name: 'SKY DUG', side: 'right', z: 590, delay: 0.3, dropIn: true },
          { archetype: 'bredd', name: 'BREDD', side: 'left', z: 645, delay: 0.8, dropIn: true },
          { archetype: 'simons', name: 'SIMONS', side: 'right', z: 625, delay: 1.6, dropIn: true },
        ],
      },
      {
        triggerX: 0,
        lockX: 0,
        banner: 'FLOOR 48F — HEAVY STRIKERS!',
        spawns: [
          { archetype: 'goliath', name: 'ANDORE', side: 'right', z: 615, delay: 0.4, dropIn: true },
          { archetype: 'dug', name: 'DUG', side: 'left', z: 575, delay: 1.0, dropIn: true },
          { archetype: 'simons', name: 'SIMONS', side: 'right', z: 662, delay: 1.8, dropIn: true },
        ],
      },
      {
        triggerX: 0,
        lockX: 0,
        isBossWave: true,
        banner: 'FLOOR 88F — PENTHOUSE GUARD!',
        spawns: [
          { archetype: 'kagemaru', name: 'SKYLINE KAGE-MARU', side: 'right', z: 612, delay: 0.5, dropIn: true },
          { archetype: 'goliath', name: 'ANDORE JR.', side: 'left', z: 658, delay: 2.2, dropIn: true },
        ],
      },
    ],
  },

  // NEW STAGE 5: Shogun Cyber Castle (Double Dragon / Dragon's Crown Final Showdown!)
  {
    id: 5,
    title: 'FINAL STAGE — SHOGUN CYBER CASTLE',
    subtitle: 'AREA 5-1 : CRIMSON MOON PENTHOUSE DOJO',
    bgKey: 'stage5',
    bgm: 'boss',
    worldLength: 2600,
    timeLimit: 99,
    zMin: 545,
    zMax: 696,
    hasRain: false,
    hasEmbers: true,
    isSubway: false,
    isElevator: false,
    isBonusCar: false,
    foreground: 'castle',
    ambientTint: 'rgba(180, 20, 45, 0.08)',
    props: [
      { kind: 'crate', x: 480, z: 590, drop: 'katana' },
      { kind: 'drum', x: 1180, z: 655, drop: 'chicken' },
      { kind: 'crate', x: 1840, z: 585, drop: 'katana' },
      { kind: 'drum', x: 2150, z: 660, drop: 'chicken' },
    ],
    waves: [
      {
        triggerX: 220,
        lockX: 160,
        banner: 'ROYAL DOJO VANGUARD!',
        spawns: [
          { archetype: 'simons', name: 'ELITE SIMONS', side: 'right', z: 595, delay: 0.15 },
          { archetype: 'dug', name: 'SHADOW DUG', side: 'right', z: 660, delay: 0.5 },
          { archetype: 'goliath', name: 'DOJO ANDORE', side: 'left', z: 620, delay: 1.3 },
        ],
      },
      {
        triggerX: 1080,
        lockX: 900,
        banner: 'TWIN GIANTS OF THE CASTLE!',
        spawns: [
          { archetype: 'goliath', name: 'RED ANDORE', side: 'right', z: 590, delay: 0.2 },
          { archetype: 'goliath', name: 'BLACK ANDORE', side: 'left', z: 662, delay: 0.9 },
          { archetype: 'simons', name: 'SIMONS', side: 'right', z: 622, delay: 1.8 },
          { archetype: 'dug', name: 'DUG', side: 'left', z: 575, delay: 2.6 },
        ],
      },
      {
        triggerX: 1850,
        lockX: 1320,
        isBossWave: true,
        banner: 'FINAL BOSS: SHIN KAGE-MARU',
        spawns: [
          { archetype: 'kagemaru', name: 'SHIN KAGE-MARU', side: 'right', z: 620, delay: 0.5 },
          { archetype: 'simons', name: 'ROYAL GUARD', side: 'left', z: 575, delay: 2.6 },
          { archetype: 'goliath', name: 'CASTLE ANDORE', side: 'right', z: 668, delay: 5.0 },
        ],
      },
    ],
  },
];
