import bgStage1Url from '../assets/bg/stage1.webp';
import bgStage2Url from '../assets/bg/stage2.webp';
import bgStage3Url from '../assets/bg/stage3.webp';
import bgStage4Url from '../assets/bg/stage4.webp';
import bgStage5Url from '../assets/bg/stage5.webp';

import kaiIdleUrl from '../assets/sprites/kai_idle.webp';
import kaiWalkUrl from '../assets/sprites/kai_walk.webp';
import kaiPunchUrl from '../assets/sprites/kai_punch.webp';
import kaiKickUrl from '../assets/sprites/kai_kick.webp';
import kaiUpperUrl from '../assets/sprites/kai_upper.webp';
import kaiKneeUrl from '../assets/sprites/kai_knee.webp';
import kaiHurricaneUrl from '../assets/sprites/kai_hurricane.webp';
import kaiHurtUrl from '../assets/sprites/kai_hurt.webp';
import kaiGuardUrl from '../assets/sprites/kai_guard.webp';
import kaiKatanaIdleUrl from '../assets/sprites/kai_katana_idle.webp';
import kaiKatanaDownUrl from '../assets/sprites/kai_katana_down.webp';
import kaiKatanaHorizUrl from '../assets/sprites/kai_katana_horiz.webp';
import kaiKatanaUpUrl from '../assets/sprites/kai_katana_up.webp';
import kaiLiftIdleUrl from '../assets/sprites/kai_lift_idle.webp';
import kaiLiftWalkUrl from '../assets/sprites/kai_lift_walk.webp';
import kaiLiftThrowUrl from '../assets/sprites/kai_lift_throw.webp';
import kaiShoutUrl from '../assets/sprites/kai_shout.webp';

import breddIdleUrl from '../assets/sprites/bredd_idle.webp';
import breddWalkUrl from '../assets/sprites/bredd_walk.webp';
import breddPunchUrl from '../assets/sprites/bredd_punch.webp';
import breddHurtUrl from '../assets/sprites/bredd_hurt.webp';

import goliathIdleUrl from '../assets/sprites/goliath_idle.webp';
import goliathChargeUrl from '../assets/sprites/goliath_charge.webp';
import goliathLariatUrl from '../assets/sprites/goliath_lariat.webp';
import goliathHurtUrl from '../assets/sprites/goliath_hurt.webp';

import bossIdleUrl from '../assets/sprites/boss_idle.webp';
import bossDashUrl from '../assets/sprites/boss_dash.webp';
import bossSlashUrl from '../assets/sprites/boss_slash.webp';
import bossHurtUrl from '../assets/sprites/boss_hurt.webp';

import propDrumUrl from '../assets/sprites/prop_drum.webp';
import propCrateUrl from '../assets/sprites/prop_crate.webp';
import itemChickenUrl from '../assets/sprites/item_chicken.webp';
import bonusCarUrl from '../assets/sprites/bonus_car.webp';

import portraitKaiUrl from '../assets/portraits/kai.webp';
import portraitBreddUrl from '../assets/portraits/bredd.webp';
import portraitDugUrl from '../assets/portraits/dug.webp';
import portraitSimonsUrl from '../assets/portraits/simons.webp';
import portraitGoliathUrl from '../assets/portraits/goliath.webp';
import portraitKagemaruUrl from '../assets/portraits/kagemaru.webp';
import portraitCarUrl from '../assets/portraits/car.webp';

import type { PortraitKey } from './types';

export type SpriteKey =
  | 'kai_idle'
  | 'kai_walk'
  | 'kai_punch'
  | 'kai_kick'
  | 'kai_upper'
  | 'kai_knee'
  | 'kai_hurricane'
  | 'kai_hurt'
  | 'kai_guard'
  | 'kai_katana_idle'
  | 'kai_katana_down'
  | 'kai_katana_horiz'
  | 'kai_katana_up'
  | 'kai_lift_idle'
  | 'kai_lift_walk'
  | 'kai_lift_throw'
  | 'kai_shout'
  | 'bredd_idle'
  | 'bredd_walk'
  | 'bredd_punch'
  | 'bredd_hurt'
  | 'goliath_idle'
  | 'goliath_charge'
  | 'goliath_lariat'
  | 'goliath_hurt'
  | 'boss_idle'
  | 'boss_dash'
  | 'boss_slash'
  | 'boss_hurt'
  | 'prop_drum'
  | 'prop_crate'
  | 'item_chicken'
  | 'bonus_car';

export type BgKey = 'stage1' | 'stage2' | 'stage3' | 'stage4' | 'stage5';

export const PORTRAIT_URLS: Record<PortraitKey, string> = {
  kai: portraitKaiUrl,
  bredd: portraitBreddUrl,
  dug: portraitDugUrl,
  simons: portraitSimonsUrl,
  goliath: portraitGoliathUrl,
  kagemaru: portraitKagemaruUrl,
  car: portraitCarUrl,
};

const BG_URLS: Record<BgKey, string> = {
  stage1: bgStage1Url,
  stage2: bgStage2Url,
  stage3: bgStage3Url,
  stage4: bgStage4Url,
  stage5: bgStage5Url,
};

const SPRITE_URLS: Record<SpriteKey, string> = {
  kai_idle: kaiIdleUrl,
  kai_walk: kaiWalkUrl,
  kai_punch: kaiPunchUrl,
  kai_kick: kaiKickUrl,
  kai_upper: kaiUpperUrl,
  kai_knee: kaiKneeUrl,
  kai_hurricane: kaiHurricaneUrl,
  kai_hurt: kaiHurtUrl,
  kai_guard: kaiGuardUrl,
  kai_katana_idle: kaiKatanaIdleUrl,
  kai_katana_down: kaiKatanaDownUrl,
  kai_katana_horiz: kaiKatanaHorizUrl,
  kai_katana_up: kaiKatanaUpUrl,
  kai_lift_idle: kaiLiftIdleUrl,
  kai_lift_walk: kaiLiftWalkUrl,
  kai_lift_throw: kaiLiftThrowUrl,
  kai_shout: kaiShoutUrl,
  bredd_idle: breddIdleUrl,
  bredd_walk: breddWalkUrl,
  bredd_punch: breddPunchUrl,
  bredd_hurt: breddHurtUrl,
  goliath_idle: goliathIdleUrl,
  goliath_charge: goliathChargeUrl,
  goliath_lariat: goliathLariatUrl,
  goliath_hurt: goliathHurtUrl,
  boss_idle: bossIdleUrl,
  boss_dash: bossDashUrl,
  boss_slash: bossSlashUrl,
  boss_hurt: bossHurtUrl,
  prop_drum: propDrumUrl,
  prop_crate: propCrateUrl,
  item_chicken: itemChickenUrl,
  bonus_car: bonusCarUrl,
};

export interface LoadedAssets {
  bgs: Record<BgKey, HTMLImageElement>;
  sprites: Record<SpriteKey, HTMLImageElement>;
  whiteMasks: Record<SpriteKey, HTMLCanvasElement>;
  tintedSprites: Record<string, HTMLCanvasElement>;
}

function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => resolve(img);
    img.onerror = (err) => reject(err);
    img.src = url;
  });
}

function buildWhiteMask(img: HTMLImageElement): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = img.naturalWidth || img.width;
  c.height = img.naturalHeight || img.height;
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.drawImage(img, 0, 0);
    ctx.globalCompositeOperation = 'source-in';
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, c.width, c.height);
  }
  return c;
}

function buildTintedCanvas(img: HTMLImageElement, variant: 'dug' | 'simons'): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = img.naturalWidth || img.width;
  c.height = img.naturalHeight || img.height;
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.drawImage(img, 0, 0);
    const id = ctx.getImageData(0, 0, c.width, c.height);
    const d = id.data;
    for (let i = 0; i < d.length; i += 4) {
      if (d[i + 3] < 20) continue;
      const r = d[i];
      const g = d[i + 1];
      const b = d[i + 2];
      // Target ONLY magenta/pink mohawk & crimson sneakers (preserve human skin tones!)
      const isPinkMohawk = r > 125 && b > 75 && r - g > 45 && b - g > 15;
      const isRedShoe = r > 115 && g < 72 && b < 72 && r - g > 45;
      if (isPinkMohawk || isRedShoe) {
        if (variant === 'dug') {
          d[i] = Math.round(g * 0.65);
          d[i + 1] = Math.min(255, Math.round(r * 0.95));
          d[i + 2] = Math.min(255, Math.round(r * 1.05));
        } else {
          d[i] = Math.min(255, Math.round(r * 1.05));
          d[i + 1] = Math.min(255, Math.round(r * 0.78));
          d[i + 2] = Math.round(g * 0.45);
        }
      }
    }
    ctx.putImageData(id, 0, 0);
  }
  return c;
}

export async function loadAllAssets(onProgress?: (ratio: number) => void): Promise<LoadedAssets> {
  const bgKeys = Object.keys(BG_URLS) as BgKey[];
  const spriteKeys = Object.keys(SPRITE_URLS) as SpriteKey[];
  const portraitKeys = Object.keys(PORTRAIT_URLS) as PortraitKey[];
  const total = bgKeys.length + spriteKeys.length + portraitKeys.length;
  let done = 0;
  const bump = () => {
    done++;
    onProgress?.(done / total);
  };

  const bgs = {} as Record<BgKey, HTMLImageElement>;
  const sprites = {} as Record<SpriteKey, HTMLImageElement>;
  const whiteMasks = {} as Record<SpriteKey, HTMLCanvasElement>;
  const tintedSprites: Record<string, HTMLCanvasElement> = {};

  await Promise.all([
    ...bgKeys.map(async (k) => {
      bgs[k] = await loadImage(BG_URLS[k]);
      bump();
    }),
    ...spriteKeys.map(async (k) => {
      const img = await loadImage(SPRITE_URLS[k]);
      sprites[k] = img;
      whiteMasks[k] = buildWhiteMask(img);
      bump();
    }),
    ...portraitKeys.map(async (k) => {
      await loadImage(PORTRAIT_URLS[k]);
      bump();
    }),
  ]);

  const breddKeys: SpriteKey[] = ['bredd_idle', 'bredd_walk', 'bredd_punch', 'bredd_hurt'];
  for (const k of breddKeys) {
    tintedSprites[`dug:${k}`] = buildTintedCanvas(sprites[k], 'dug');
    tintedSprites[`simons:${k}`] = buildTintedCanvas(sprites[k], 'simons');
  }

  return { bgs, sprites, whiteMasks, tintedSprites };
}
