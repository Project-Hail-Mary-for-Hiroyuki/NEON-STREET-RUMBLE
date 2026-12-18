import './styles.css';
import { PORTRAIT_URLS } from './game/assets';
import { HD2DBeatEmUpEngine } from './game/engine';
import type { HudSnapshot, StageId } from './game/types';

function byId<T extends HTMLElement>(id: string): T {
  const el = document.getElementById(id);
  if (!el) throw new Error(`Missing element #${id}`);
  return el as T;
}

const canvas = byId<HTMLCanvasElement>('game-canvas');
const loadingOverlay = byId<HTMLDivElement>('loading-overlay');
const loadingFill = byId<HTMLDivElement>('loading-bar-fill');
const arcadeHud = byId<HTMLElement>('arcade-hud');
const p1Portrait = byId<HTMLImageElement>('p1-portrait');
const p1HpFill = byId<HTMLDivElement>('p1-hp-fill');
const hudLives = byId<HTMLSpanElement>('hud-lives');
const hudScore = byId<HTMLSpanElement>('hud-score');
const hudHiScore = byId<HTMLSpanElement>('hud-hiscore');
const hudWeapon = byId<HTMLSpanElement>('hud-weapon');
const hudCarryTip = byId<HTMLSpanElement>('hud-carry-tip');
const hudGuardTip = byId<HTMLSpanElement>('hud-guard-tip');
const hudGrabTip = byId<HTMLSpanElement>('hud-grab-tip');
const bottomBossHud = byId<HTMLDivElement>('bottom-boss-hud');
const bottomBossName = byId<HTMLSpanElement>('bottom-boss-name');
const bottomBossFill = byId<HTMLDivElement>('bottom-boss-fill');
const hudTimer = byId<HTMLDivElement>('hud-timer');
const btnMute = byId<HTMLButtonElement>('btn-mute');
const btnPause = byId<HTMLButtonElement>('btn-pause');

const enemyPanel = byId<HTMLDivElement>('enemy-panel');
const enemyTag = byId<HTMLSpanElement>('enemy-tag');
const enemyName = byId<HTMLSpanElement>('enemy-name');
const enemyHpFill = byId<HTMLDivElement>('enemy-hp-fill');
const enemyHpNum = byId<HTMLSpanElement>('enemy-hp-num');
const enemyPortrait = byId<HTMLImageElement>('enemy-portrait');

const comboBadge = byId<HTMLDivElement>('combo-badge');
const comboNum = byId<HTMLSpanElement>('combo-num');
const goArrow = byId<HTMLDivElement>('go-arrow');
const stageBanner = byId<HTMLDivElement>('stage-banner');
const bannerMain = byId<HTMLDivElement>('banner-main');
const bannerSub = byId<HTMLDivElement>('banner-sub');

const titleOverlay = byId<HTMLDivElement>('title-overlay');
const pauseOverlay = byId<HTMLDivElement>('pause-overlay');
const continueOverlay = byId<HTMLDivElement>('continue-overlay');
const continueCount = byId<HTMLDivElement>('continue-count');
const continueCredits = byId<HTMLDivElement>('continue-credits');
const resultOverlay = byId<HTMLDivElement>('result-overlay');
const resultKicker = byId<HTMLDivElement>('result-kicker');
const resultTitle = byId<HTMLHeadingElement>('result-title');
const resultScore = byId<HTMLDivElement>('result-score');
const resultHiScore = byId<HTMLDivElement>('result-hiscore');
const touchControls = byId<HTMLDivElement>('touch-controls');

p1Portrait.src = PORTRAIT_URLS.kai;
let lastEnemyPortraitKey = '';

const isTouchDevice = 'ontouchstart' in window || navigator.maxTouchPoints > 0;

function formatScore(n: number): string {
  return String(Math.max(0, Math.floor(n))).padStart(6, '0');
}

function updateHud(h: HudSnapshot) {
  loadingOverlay.classList.toggle('hidden', h.phase !== 'loading');
  loadingFill.style.width = `${Math.round(h.loadProgress * 100)}%`;

  const inAction =
    h.phase === 'playing' ||
    h.phase === 'paused' ||
    h.phase === 'stage_clear' ||
    h.phase === 'continue';

  arcadeHud.classList.toggle('hidden', !inAction);
  titleOverlay.classList.toggle('hidden', h.phase !== 'title');
  pauseOverlay.classList.toggle('hidden', h.phase !== 'paused');
  continueOverlay.classList.toggle('hidden', h.phase !== 'continue');
  resultOverlay.classList.toggle('hidden', h.phase !== 'victory' && h.phase !== 'gameover');

  if (isTouchDevice) {
    touchControls.classList.toggle('hidden', h.phase !== 'playing');
  }

  // Player 1 HUD
  const hpPct = Math.max(0, Math.min(100, (h.hp / h.maxHp) * 100));
  p1HpFill.style.width = `${hpPct}%`;
  hudLives.textContent = `x${Math.max(0, h.lives)}`;
  hudScore.textContent = formatScore(h.score);
  hudHiScore.textContent = `HI ${formatScore(h.hiScore)}`;
  hudTimer.textContent = String(Math.max(0, h.timer)).padStart(2, '0');
  btnMute.textContent = h.muted ? '🔇' : '🔊';

  if (h.weapon === 'katana') {
    hudWeapon.classList.remove('hidden');
    hudWeapon.textContent = `KATANA x${h.weaponHits}`;
  } else {
    hudWeapon.classList.add('hidden');
  }
  hudGrabTip.classList.toggle('hidden', !h.grabbing);
  hudGuardTip.classList.toggle('hidden', !h.guarding);
  if (h.carrying) {
    hudCarryTip.classList.remove('hidden');
    hudCarryTip.textContent =
      h.carrying === 'crate' ? '木箱持ち上げ中！左クリックで投げ！' : 'ドラム缶持ち上げ中！左クリックで投げ！';
  } else {
    hudCarryTip.classList.add('hidden');
  }

  // Dragon's Crown style Bottom Boss HP Bar
  if (h.activeBoss && h.phase === 'playing') {
    bottomBossHud.classList.remove('hidden');
    bottomBossName.textContent = h.activeBoss.name;
    const bPct = Math.max(0, Math.min(100, (h.activeBoss.hp / h.activeBoss.maxHp) * 100));
    bottomBossFill.style.width = `${bPct}%`;
  } else {
    bottomBossHud.classList.add('hidden');
  }

  // Last-Hit Enemy HUD (Classic Final Fight signature!)
  if (h.targetEnemy) {
    enemyPanel.classList.remove('invisible');
    enemyName.textContent = h.targetEnemy.name;
    enemyTag.classList.toggle('hidden', !h.targetEnemy.isBoss);
    const ePct = Math.max(0, Math.min(100, (h.targetEnemy.hp / h.targetEnemy.maxHp) * 100));
    enemyHpFill.style.width = `${ePct}%`;
    enemyHpNum.textContent = `${Math.ceil(h.targetEnemy.hp)} / ${h.targetEnemy.maxHp}`;
    if (lastEnemyPortraitKey !== h.targetEnemy.portrait) {
      lastEnemyPortraitKey = h.targetEnemy.portrait;
      enemyPortrait.src = PORTRAIT_URLS[h.targetEnemy.portrait];
    }
  } else {
    enemyPanel.classList.add('invisible');
  }

  // Combo Badge
  if (h.combo >= 2 && h.phase === 'playing') {
    comboBadge.classList.remove('hidden');
    comboNum.textContent = String(h.combo);
  } else {
    comboBadge.classList.add('hidden');
  }

  // Blinking GO >>> Prompt
  goArrow.classList.toggle('hidden', !h.goPrompt || h.phase !== 'playing');

  // Stage / Warning / Clear Banner
  if (h.bannerTimer > 0 && (h.phase === 'playing' || h.phase === 'stage_clear')) {
    stageBanner.classList.remove('hidden');
    bannerMain.textContent = h.bannerText;
    bannerSub.textContent = h.bannerSub;
  } else {
    stageBanner.classList.add('hidden');
  }

  // Continue
  if (h.phase === 'continue') {
    continueCount.textContent = String(Math.max(0, h.continueTimer));
    continueCredits.textContent = `CREDITS: ${h.credits}`;
  }

  // Victory / Game Over
  if (h.phase === 'victory' || h.phase === 'gameover') {
    resultKicker.textContent =
      h.phase === 'victory' ? 'ALL STAGES CLEARED — SHINJUKU SAVED!' : 'OUT OF CREDITS';
    resultTitle.textContent = h.phase === 'victory' ? 'VICTORY!' : 'GAME OVER';
    resultScore.textContent = `SCORE: ${formatScore(h.score)}`;
    resultHiScore.textContent = `HI-SCORE: ${formatScore(h.hiScore)}`;
  }
}

const engine = new HD2DBeatEmUpEngine(canvas, updateHud);
engine.input.bindMouseTarget(byId<HTMLDivElement>('game-shell'));
engine.input.bindVirtualControls(touchControls);

// Bind UI buttons
byId<HTMLButtonElement>('btn-start-arcade').addEventListener('click', () => engine.startNewGame(0));
document.querySelectorAll<HTMLButtonElement>('[data-stage]').forEach((btn) => {
  btn.addEventListener('click', () => {
    const sid = Number(btn.dataset.stage) as StageId;
    engine.startNewGame(sid);
  });
});

btnMute.addEventListener('click', () => engine.toggleMute());
btnPause.addEventListener('click', () => engine.togglePause());
byId<HTMLButtonElement>('btn-resume').addEventListener('click', () => engine.togglePause());
byId<HTMLButtonElement>('btn-restart').addEventListener('click', () => engine.startNewGame());
byId<HTMLButtonElement>('btn-title').addEventListener('click', () => engine.returnToTitle());
byId<HTMLButtonElement>('btn-continue').addEventListener('click', () => engine.useContinue());
byId<HTMLButtonElement>('btn-play-again').addEventListener('click', () => engine.startNewGame(0));
byId<HTMLButtonElement>('btn-result-title').addEventListener('click', () => engine.returnToTitle());

const bgmSlider = byId<HTMLInputElement>('bgm-slider');
const sfxSlider = byId<HTMLInputElement>('sfx-slider');
bgmSlider.addEventListener('input', () => engine.sound.setBgmVolume(Number(bgmSlider.value) / 100));
sfxSlider.addEventListener('input', () => engine.sound.setSfxVolume(Number(sfxSlider.value) / 100));

// Enter key starts game cleanly on title screen
window.addEventListener('keydown', (e) => {
  if (e.code === 'Enter' && !titleOverlay.classList.contains('hidden')) {
    engine.startNewGame(0);
  }
});
