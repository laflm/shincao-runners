import type { AssetStore } from '../assets/store';
import { PURSUIT } from '../config/pursuit';
import { RENDER } from '../config/render';
import { THEME } from '../config/theme';
import { pursuitLevel } from '../core/pursuit';
import { VEHICLES } from '../config/vehicles';
import { fuelLevel, type VehicleState } from '../vehicles/drive';
import type { Phase } from '../core/session';
import { LOCALES, translate, type Locale } from '../i18n';
import { BONUSES, type BonusId } from '../config/pickups';
import { BONUS_IDS, bonusLevel, type BonusTimers } from '../pickups/bonuses';
import { createAttackButton } from './attack-button';
import { onPress } from './press-button';

export interface HudCallbacks {
  onTogglePause(): void;
  onLocale(locale: Locale): void;
  onAttack(): void;
  onOpenChains(): void;
  onOpenCharacter(): void;
  onOpenShop(): void;
  onOpenMultiplayer(): void;
}

function element<K extends keyof HTMLElementTagNameMap>(tag: K, className: string, parent: HTMLElement) {
  const node = document.createElement(tag);
  node.className = className;
  parent.appendChild(node);
  return node;
}

/** HTML overlay: distance, pause button, start and pause screens. */
export function createHud(root: HTMLElement, callbacks: HudCallbacks, store: AssetStore, showOverPanel = true) {
  root.style.fontFamily = THEME.fontStack;
  const top = element('div', 'hud-top', root);
  const left = element('div', '', top);
  const distance = element('div', 'hud-distance', left);
  // Coins picked up in this run.
  const runCoins = element('div', 'hud-coins', left);
  const debug = element('div', 'hud-debug', left);
  debug.hidden = !RENDER.showDebug;
  // Pursuit gauge: icon (sprite ui.pursuit_icon) and bar with threshold marks.
  const gauge = element('div', 'gauge', top);
  const icon = element('canvas', 'gauge-icon', gauge);
  const iconAsset = store.get('ui.pursuit_icon');
  icon.width = iconAsset.frameWidth;
  icon.height = iconAsset.frameHeight;
  icon.getContext('2d')?.drawImage(iconAsset.image, 0, 0, iconAsset.frameWidth, iconAsset.frameHeight, 0, 0, icon.width, icon.height);
  const gaugeBody = element('div', 'gauge-body', gauge);
  const gaugeLabel = element('div', 'gauge-label', gaugeBody);
  const bar = element('div', 'gauge-bar', gaugeBody);
  const fill = element('div', 'gauge-fill', bar);
  for (const mark of [PURSUIT.warning, PURSUIT.danger]) element('div', 'gauge-mark', bar).style.left = `${(mark / PURSUIT.max) * 100}%`;
  // Multiplayer: where every runner is on the shared System gauge (one coloured pin per runner).
  const pins = element('div', 'gauge-pins', bar);
  let shownPins = '';
  // Fuel gauge of the stolen vehicle (it is the ride timer). Only shown while driving.
  const fuel = element('div', 'fuel', root);
  const fuelLabel = element('div', 'fuel-label', fuel);
  const fuelBar = element('div', 'fuel-bar', fuel);
  const fuelFill = element('div', 'fuel-fill', fuelBar);
  fuel.hidden = true;
  // Active bonuses: icon + time left.
  const bonusBar = element('div', 'bonus-bar', root);
  const bonusChips = new Map<BonusId, { chip: HTMLDivElement; fill: HTMLDivElement }>();
  for (const id of BONUS_IDS) {
    const chip = element('div', 'bonus-chip', bonusBar);
    chip.dataset['bonus'] = id;
    chip.hidden = true;
    const c = element('canvas', 'bonus-icon', chip);
    const a = store.get(BONUSES[id].icon);
    c.width = a.frameWidth;
    c.height = a.frameHeight;
    c.getContext('2d')?.drawImage(a.image, 0, 0, a.frameWidth, a.frameHeight, 0, 0, c.width, c.height);
    const fillBar = element('div', 'bonus-time', chip);
    bonusChips.set(id, { chip, fill: element('div', 'bonus-fill', fillBar) });
  }
  // Prompt of the guided first run.
  const tutorial = element('div', 'tutorial-prompt', root);
  tutorial.hidden = true;
  const pauseButton = element('button', 'hud-pause', top);
  pauseButton.textContent = '❚❚';

  const ready = element('div', 'panel ready', root);
  element('h1', '', ready).textContent = THEME.title;
  const start = element('div', 'main', ready);
  const help = element('p', '', ready);
  const keys = element('p', '', ready);
  const balance = element('div', 'ready-coins', ready);
  const languages = element('div', 'languages', ready);
  const menu = element('div', 'menu-buttons', ready);
  const characterButton = element('button', 'open-character', menu);
  onPress(characterButton, callbacks.onOpenCharacter);
  const chainsButton = element('button', 'open-chains', menu);
  onPress(chainsButton, callbacks.onOpenChains);
  const shopButton = element('button', 'open-shop', menu);
  onPress(shopButton, callbacks.onOpenShop);
  const raceButton = element('button', 'open-race', menu);
  onPress(raceButton, callbacks.onOpenMultiplayer);
  const attack = createAttackButton(root, callbacks.onAttack);

  const over = element('div', 'panel over', root);
  const overTitle = element('h1', '', over);
  overTitle.className = 'caught';
  const result = element('p', 'result', over);
  const retry = element('div', 'main', over);

  const paused = element('div', 'panel paused', root);
  const pausedTitle = element('h1', '', paused);
  const resume = element('button', 'resume', paused);

  onPress(pauseButton, callbacks.onTogglePause);
  onPress(resume, callbacks.onTogglePause);
  const languageButtons = (Object.keys(LOCALES) as Locale[]).map((locale) => {
    const button = element('button', '', languages);
    button.textContent = locale;
    button.dataset['locale'] = locale;
    onPress(button, () => callbacks.onLocale(locale));
    return button;
  });

  let locale: Locale = 'en';
  let shownDistance = -1;
  let shownPhase: Phase | null = null;
  let shownCoins = -1;
  let shownBalance = '';
  let shownTutorial = '';

  return {
    setLocale(next: Locale) {
      locale = next;
      shownDistance = -1;
      document.documentElement.lang = next;
      start.textContent = translate(next, 'start');
      help.textContent = translate(next, 'help');
      keys.textContent = translate(next, 'keys');
      pausedTitle.textContent = translate(next, 'paused');
      overTitle.textContent = translate(next, 'caught');
      gaugeLabel.textContent = translate(next, 'pursuit');
      fuelLabel.textContent = translate(next, 'fuel');
      retry.textContent = translate(next, 'retry');
      shownPhase = null;
      resume.textContent = translate(next, 'resume');
      chainsButton.textContent = translate(next, 'chains');
      characterButton.textContent = translate(next, 'character');
      shopButton.textContent = translate(next, 'shop');
      raceButton.textContent = translate(next, 'multiplayer');
      shownCoins = -1;
      shownBalance = '';
      attack.setLabel(translate(next, 'attack'));
      pauseButton.setAttribute('aria-label', translate(next, 'pause'));
      for (const b of languageButtons) b.setAttribute('aria-pressed', String(b.dataset['locale'] === next));
    },
    setPhase(phase: Phase, distanceNow: number) {
      if (phase === shownPhase) return;
      shownPhase = phase;
      if (phase === 'over') result.textContent = translate(locale, 'result', Math.floor(distanceNow));
      // With end screens (src/config/run-flow.ts) the old "caught" panel is not used.
      over.hidden = phase !== 'over' || !showOverPanel;
      ready.hidden = phase !== 'ready';
      paused.hidden = phase !== 'paused';
      pauseButton.hidden = phase !== 'running';
      runCoins.hidden = phase === 'ready';
      bonusBar.hidden = phase !== 'running' && phase !== 'paused';
      attack.setVisible(phase === 'running');
    },
    setDistance(value: number) {
      const rounded = Math.floor(value);
      if (rounded === shownDistance) return;
      shownDistance = rounded;
      distance.textContent = translate(locale, 'distance', rounded);
    },
    setGauge(value: number) {
      const percent = Math.round((Math.min(value, PURSUIT.max) / PURSUIT.max) * 1000) / 10;
      if (fill.dataset['value'] === String(percent)) return;
      fill.dataset['value'] = String(percent);
      fill.style.width = `${percent}%`;
      const level = pursuitLevel(value);
      gauge.dataset['level'] = level;
      root.dataset['level'] = level;
    },
    /** Pins of the runners on the shared gauge (race), or null to hide them (solo). */
    setGaugeMarkers(markers: ReadonlyArray<{ id: number; gauge: number; color: number; me: boolean }> | null) {
      const key = markers ? markers.map((m) => `${m.id}:${Math.round(m.gauge)}:${m.me}`).join() : '';
      if (key === shownPins) return;
      shownPins = key;
      pins.replaceChildren();
      for (const m of markers ?? []) {
        const pin = element('div', `gauge-pin${m.me ? ' me' : ''}`, pins);
        pin.dataset['player'] = String(m.id);
        pin.style.left = `${(Math.min(m.gauge, PURSUIT.max) / PURSUIT.max) * 100}%`;
        pin.style.background = `#${m.color.toString(16).padStart(6, '0')}`;
      }
    },
    setFuel(car: VehicleState) {
      fuel.hidden = !car.active;
      if (!car.active) return;
      const percent = Math.round(fuelLevel(car) * 1000) / 10;
      if (fuelFill.dataset['value'] === String(percent)) return;
      fuelFill.dataset['value'] = String(percent);
      fuelFill.style.width = `${percent}%`;
      fuel.dataset['low'] = String(fuelLevel(car) < VEHICLES[car.id].lowFuel);
    },
    setRunCoins(value: number) {
      if (value === shownCoins) return;
      shownCoins = value;
      runCoins.textContent = translate(locale, 'runCoins', value);
    },
    /** Balance and best distance on the start screen. */
    setBalance(coins: number, best: number) {
      const text = `${translate(locale, 'coins', coins)} · ${translate(locale, 'best', best)}`;
      if (text === shownBalance) return;
      shownBalance = text;
      balance.textContent = text;
    },
    setBonuses(timers: BonusTimers) {
      for (const [id, { chip, fill }] of bonusChips) {
        const on = timers[id] > 0;
        chip.hidden = !on;
        if (on) fill.style.width = `${Math.round(bonusLevel(timers, id) * 100)}%`;
      }
    },
    /** Text of the guided first run, or '' to hide it. */
    setTutorial(text: string) {
      if (text === shownTutorial) return;
      shownTutorial = text;
      tutorial.hidden = text === '';
      tutorial.textContent = text;
    },
    get locale() { return locale; },
    attack,
    setDebug(text: string) {
      debug.textContent = text;
    },
  };
}
