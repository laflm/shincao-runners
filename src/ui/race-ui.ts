import { MULTIPLAYER } from '../config/multiplayer';
import { translate, type Locale } from '../i18n';
import { leader, position, runners, type RaceState } from '../multiplayer/race';
import type { RacePhase } from '../multiplayer/race-session';
import { raceReward } from '../multiplayer/ranking';
import { onPress } from './press-button';

export interface RaceUiCallbacks {
  /** Start a race with this many players (the others are bots). */
  onStart(players: number): void;
  onBack(): void;
  onAgain(): void;
  onMenu(): void;
}

const hex = (c: number): string => `#${c.toString(16).padStart(6, '0')}`;

/** Multiplayer screens: setup (number of players), race overlay (place, players, countdown), results. */
export function createRaceUi(root: HTMLElement, callbacks: RaceUiCallbacks) {
  let locale: Locale = 'en';
  let players = MULTIPLAYER.defaultPlayers;
  const t = (key: string, value?: number) => translate(locale, key as 'close', value);
  const el = <K extends keyof HTMLElementTagNameMap>(tag: K, className: string, parent: HTMLElement, text?: string) => {
    const node = document.createElement(tag);
    node.className = className;
    if (text !== undefined) node.textContent = text;
    parent.appendChild(node);
    return node;
  };
  const stop = (node: HTMLElement) => { for (const type of ['pointerdown', 'pointerup']) node.addEventListener(type, (e) => e.stopPropagation()); };

  // Setup panel.
  const setup = el('div', 'panel race-setup', root);
  setup.hidden = true;
  stop(setup);
  // Race overlay (pointer events go through to the game).
  const overlay = el('div', 'race-overlay', root);
  overlay.hidden = true;
  const place = el('div', 'race-place', overlay);
  const board = el('div', 'race-board', overlay);
  const banner = el('div', 'race-banner', overlay);
  const count = el('div', 'race-countdown', overlay);
  // Results panel.
  const results = el('div', 'panel race-results', root);
  results.hidden = true;
  stop(results);

  function renderSetup(): void {
    setup.replaceChildren();
    el('h1', '', setup, t('mpTitle'));
    el('p', 'note', setup, t('mpRules'));
    const choice = el('div', 'race-count', setup);
    for (let n = MULTIPLAYER.minPlayers; n <= MULTIPLAYER.maxPlayers; n += 1) {
      const b = el('button', 'race-count-button', choice, t('mpPlayers', n));
      b.dataset['players'] = String(n);
      b.setAttribute('aria-pressed', String(n === players));
      onPress(b, () => { players = n; renderSetup(); });
    }
    el('p', 'race-lanes', setup, t('mpLanes', players * MULTIPLAYER.lanesPerPlayer));
    el('p', 'note', setup, t('mpBots'));
    const go = el('button', 'race-start main-action', setup, t('mpStart'));
    onPress(go, () => { setup.hidden = true; callbacks.onStart(players); });
    const back = el('button', 'close', setup, t('close'));
    onPress(back, () => { setup.hidden = true; callbacks.onBack(); });
  }

  let shown = '';
  /** Race overlay, every frame (only rewritten when the text changes). */
  function update(race: RaceState, me: number, phase: RacePhase, countdown: number): void {
    const n = race.players.length;
    const mine = race.players[me]!;
    const lead = leader(race);
    const key = `${phase}|${Math.ceil(countdown)}|${position(race, me)}|${race.players.map((p) => p.role + p.hitsOnLeader).join()}|${lead?.id}|${mine.state.car.active}|${Math.ceil(race.lastStand)}`;
    if (key === shown) return;
    shown = key;
    place.textContent = `${t('place')} ${position(race, me)}/${n}`;
    board.replaceChildren();
    const order = race.players.slice().sort((a, b) => position(race, a.id) - position(race, b.id));
    for (const p of order) {
      const row = el('div', `race-row ${p.role}${p.id === me ? ' me' : ''}`, board);
      row.style.borderColor = hex(p.color);
      el('span', 'race-dot', row).style.background = hex(p.color);
      el('span', '', row, `${position(race, p.id)}. ${p.id === me ? t('you') : p.name}${p.role === 'system' ? ` · ${t('systemPlayer')}` : p.role === 'out' ? ` · ${t('caughtShort')}` : ''}${p === lead ? ' ★' : ''}`);
    }
    el('div', 'race-left', board, t('runnersLeft', runners(race).length));
    // Last runner: seconds left for the System players to catch him.
    if (race.lastStand > 0) el('div', 'race-timer', board, t('lastStand', Math.ceil(race.lastStand)));
    banner.hidden = false;
    if (mine.role === 'system') banner.textContent = t('youAreSystem');
    else if (mine.role === 'out') banner.textContent = t('caughtWait');
    else if (!mine.state.car.active && phase !== 'over') banner.textContent = t('findCar');
    else banner.hidden = true;
    count.hidden = phase !== 'countdown';
    count.textContent = countdown > 0 ? String(Math.ceil(countdown)) : t('go');
  }

  function showResults(race: RaceState, me: number, coins: { picked: number; place: number; bonus: number }): void {
    results.replaceChildren();
    results.hidden = false;
    el('h1', '', results, t('results'));
    const list = el('div', 'reward-list', results);
    for (const id of race.ranking ?? []) {
      const p = race.players[id]!;
      const row = el('div', `reward race-result${id === me ? ' me' : ''}`, list);
      row.dataset['player'] = String(id);
      row.style.borderLeft = `6px solid ${hex(p.color)}`;
      el('span', '', row, `${race.ranking!.indexOf(id) + 1}. ${id === me ? t('you') : p.name}`);
      const escaped = race.timedOut && race.ranking![0] === id && p.role === 'runner';
      const extra = [escaped ? t('escaped') : '', p.hitsOnLeader > 0 ? t('placesGained', p.hitsOnLeader) : '', race.leaderBonus === id ? t('leaderBonus') : ''].filter(Boolean).join(' · ');
      el('strong', '', row, extra || String(raceReward(race, id).placeCoins));
    }
    const total = coins.picked + coins.place + coins.bonus;
    el('div', 'race-coins', results, t('raceCoins', total));
    const actions = el('div', 'end-actions', results);
    const again = el('button', 'race-again main-action', actions, t('playAgain'));
    onPress(again, () => { results.hidden = true; callbacks.onAgain(); });
    const menu = el('button', 'race-menu', actions, t('toMenu'));
    onPress(menu, () => { results.hidden = true; callbacks.onMenu(); });
  }

  return {
    openSetup() { renderSetup(); setup.hidden = false; },
    isSetupOpen: () => !setup.hidden,
    isResultsOpen: () => !results.hidden,
    showOverlay(on: boolean) { overlay.hidden = !on; shown = ''; },
    update,
    showResults,
    hideAll() { setup.hidden = true; results.hidden = true; overlay.hidden = true; },
    setLocale(next: Locale) { locale = next; shown = ''; if (!setup.hidden) renderSetup(); },
  };
}
