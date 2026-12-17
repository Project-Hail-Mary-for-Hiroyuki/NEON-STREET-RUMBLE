import './styles.css';
import { GameEngine, type HudSnapshot } from './game/engine';
import type { Difficulty } from './game/types';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

const host = $<HTMLDivElement>('canvas-host');
const calloutsLayer = $<HTMLDivElement>('callouts-layer');
const hudEl = $<HTMLElement>('hud');
const keyBar = $<HTMLElement>('key-bar');
const touchUi = $<HTMLDivElement>('touch-ui');

const titleScreen = $<HTMLElement>('title-screen');
const pauseScreen = $<HTMLElement>('pause-screen');
const resultScreen = $<HTMLElement>('result-screen');

const hpFill = $<HTMLDivElement>('hp-fill');
const hpText = $<HTMLSpanElement>('hp-text');
const odFill = $<HTMLDivElement>('od-fill');
const odText = $<HTMLSpanElement>('od-text');
const stageChip = $<HTMLSpanElement>('stage-chip');
const statusBadges = $<HTMLDivElement>('status-badges');

const bossHud = $<HTMLDivElement>('boss-hud');
const bossName = $<HTMLSpanElement>('boss-name');
const bossPhase = $<HTMLSpanElement>('boss-phase');
const bossHpFill = $<HTMLDivElement>('boss-hp-fill');
const bossStaggerFill = $<HTMLDivElement>('boss-stagger-fill');
const waveBanner = $<HTMLDivElement>('wave-banner');
const goArrow = $<HTMLDivElement>('go-arrow');

const scoreVal = $<HTMLElement>('score-val');
const bestVal = $<HTMLElement>('best-val');
const titleBestVal = $<HTMLElement>('title-best-val');
const styleBox = $<HTMLDivElement>('style-box');
const styleRank = $<HTMLDivElement>('style-rank');
const comboVal = $<HTMLSpanElement>('combo-val');
const styleLabel = $<HTMLSpanElement>('style-label');

const btnMute = $<HTMLButtonElement>('btn-mute');
const btnPause = $<HTMLButtonElement>('btn-pause');
const btnStart = $<HTMLButtonElement>('btn-start');
const btnResume = $<HTMLButtonElement>('btn-resume');
const btnRestartPause = $<HTMLButtonElement>('btn-restart-pause');
const btnQuit = $<HTMLButtonElement>('btn-quit');
const btnRetry = $<HTMLButtonElement>('btn-retry');
const btnResultTitle = $<HTMLButtonElement>('btn-result-title');

const rngBgm = $<HTMLInputElement>('rng-bgm');
const rngSfx = $<HTMLInputElement>('rng-sfx');

const resultEyebrow = $<HTMLParagraphElement>('result-eyebrow');
const resultTitle = $<HTMLHeadingElement>('result-title');
const resultRecord = $<HTMLDivElement>('result-record');
const resScore = $<HTMLElement>('res-score');
const resBest = $<HTMLElement>('res-best');
const resKills = $<HTMLElement>('res-kills');
const resParries = $<HTMLElement>('res-parries');

const isTouch = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
let selectedDifficulty: Difficulty = 'arcade';

function padScore(n: number) {
  return String(Math.max(0, Math.floor(n))).padStart(6, '0');
}

function renderHud(hud: HudSnapshot) {
  const inGame = hud.state === 'playing' || hud.state === 'paused' || hud.state === 'stage_clear';
  hudEl.classList.toggle('hidden', !inGame);
  keyBar.classList.toggle('hidden', !inGame || isTouch);
  touchUi.classList.toggle('hidden', !(hud.state === 'playing' && isTouch));

  titleScreen.classList.toggle('hidden', hud.state !== 'title');
  pauseScreen.classList.toggle('hidden', hud.state !== 'paused');
  resultScreen.classList.toggle('hidden', hud.state !== 'gameover' && hud.state !== 'victory');

  titleBestVal.textContent = padScore(hud.bestScore);

  if (hud.state === 'gameover' || hud.state === 'victory') {
    resultEyebrow.textContent =
      hud.state === 'victory' ? 'ALL SECTORS LIBERATED' : 'NEURAL LINK SEVERED';
    resultTitle.textContent = hud.state === 'victory' ? 'MISSION COMPLETE' : 'GAME OVER';
    resultRecord.classList.toggle('hidden', !hud.newRecord);
    resScore.textContent = padScore(hud.score);
    resBest.textContent = padScore(hud.bestScore);
    resKills.textContent = String(hud.killsCount);
    resParries.textContent = String(hud.parriesCount);
  }

  if (!inGame) {
    calloutsLayer.innerHTML = '';
    return;
  }

  // Player bars
  const hpPct = Math.max(0, Math.min(100, (hud.hp / hud.maxHp) * 100));
  hpFill.style.width = `${hpPct}%`;
  hpFill.classList.toggle('low', hpPct <= 30);
  hpText.textContent = `HP ${hud.hp} / ${hud.maxHp}`;

  const odPct = Math.max(0, Math.min(100, hud.overdrive));
  odFill.style.width = `${odPct}%`;
  odFill.classList.toggle('ready', odPct >= 100);
  odText.textContent = odPct >= 100 ? 'OVERDRIVE READY!! [O]' : `OVERDRIVE ${odPct}%`;

  stageChip.textContent = `STAGE 0${hud.stageIndex + 1} // ${hud.difficulty.toUpperCase()}`;

  const pills: string[] = [];
  if (hud.parryReady) pills.push('<span class="status-pill">COUNTER READY [J]</span>');
  if (hud.overclockTimer > 0)
    pills.push(`<span class="status-pill">OVERCLOCK ${hud.overclockTimer.toFixed(1)}s</span>`);
  statusBadges.innerHTML = pills.join('');

  // Boss HUD
  if (hud.boss) {
    bossHud.classList.remove('hidden');
    bossName.textContent = hud.boss.name;
    bossPhase.textContent = hud.boss.phase2 ? 'PHASE 2 // AWAKENED' : 'BOSS';
    bossHpFill.style.width = `${(hud.boss.hp / hud.boss.maxHp) * 100}%`;
    bossStaggerFill.style.width = `${(hud.boss.stagger / hud.boss.maxStagger) * 100}%`;
  } else {
    bossHud.classList.add('hidden');
  }

  // Wave Banner & GO Arrow
  if (hud.banner) {
    waveBanner.textContent = hud.banner;
    waveBanner.classList.remove('hidden');
  } else {
    waveBanner.classList.add('hidden');
  }
  goArrow.classList.toggle('hidden', !hud.showGo);

  // Score & Stylish Rank
  scoreVal.textContent = padScore(hud.score);
  bestVal.textContent = padScore(hud.bestScore);
  btnMute.textContent = hud.muted ? 'SFX OFF' : 'SFX ON';

  if (hud.combo >= 1) {
    styleBox.classList.remove('hidden');
    styleBox.style.borderRightColor = hud.styleRank.color;
    styleRank.textContent = hud.styleRank.rank;
    styleRank.style.color = hud.styleRank.color;
    comboVal.textContent = `${hud.combo} HIT`;
    styleLabel.textContent = hud.styleRank.label;
  } else {
    styleBox.classList.add('hidden');
  }

  // Floating 3D-projected callouts
  calloutsLayer.innerHTML = hud.callouts
    .map(
      (c) =>
        `<div class="callout${c.big ? ' big' : ''}" style="left:${c.x.toFixed(0)}px;top:${c.y.toFixed(0)}px;color:${c.color};opacity:${c.alpha.toFixed(2)}">${c.text}</div>`
    )
    .join('');
}

const engine = new GameEngine(host, renderHud);
engine.input.bindVirtualControls(touchUi);

// Difficulty buttons
const diffBtns = document.querySelectorAll<HTMLButtonElement>('.diff-btn');
diffBtns.forEach((btn) => {
  btn.addEventListener('click', () => {
    const diff = btn.dataset.diff as Difficulty;
    selectedDifficulty = diff;
    diffBtns.forEach((b) => b.classList.toggle('active', b === btn));
    engine.saveSettings({ difficulty: diff });
  });
});

btnStart.addEventListener('click', () => engine.startNewGame(selectedDifficulty));
btnMute.addEventListener('click', () => engine.toggleMute());
btnPause.addEventListener('click', () => engine.togglePause());
btnResume.addEventListener('click', () => engine.togglePause());
btnRestartPause.addEventListener('click', () => engine.startNewGame(selectedDifficulty));
btnQuit.addEventListener('click', () => engine.quitToTitle());
btnRetry.addEventListener('click', () => engine.startNewGame(selectedDifficulty));
btnResultTitle.addEventListener('click', () => engine.quitToTitle());

rngBgm.addEventListener('input', () => engine.saveSettings({ bgm: Number(rngBgm.value) / 100 }));
rngSfx.addEventListener('input', () => engine.saveSettings({ sfx: Number(rngSfx.value) / 100 }));

window.addEventListener('keydown', (e) => {
  if (e.code === 'Enter' && !titleScreen.classList.contains('hidden')) {
    engine.startNewGame(selectedDifficulty);
  }
});
