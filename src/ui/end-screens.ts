import type { AssetStore } from '../assets/store';
import { SPECIAL_ITEMS } from '../config/economy';
import type { RunRewards } from '../economy/rewards';
import { translate, type Locale } from '../i18n';
import type { EndScreensView, ReviveOptions } from '../run-flow/end-flow';
import { onPress } from './press-button';

type Shown = { kind: 'continue'; options: ReviveOptions; choose: (c: 'item' | 'coins' | 'decline') => void }
  | { kind: 'rewards'; rewards: RunRewards; next: () => void }
  | { kind: 'shopPrompt'; answer: (yes: boolean) => void };

/** "Continue?", rewards and "Go to the shop?" screens (order: src/config/run-flow.ts). */
export function createEndScreens(root: HTMLElement, store: AssetStore): EndScreensView & {
  setLocale(locale: Locale): void; current(): Shown['kind'] | null;
} {
  const panel = document.createElement('div');
  panel.className = 'panel end-screen';
  panel.hidden = true;
  root.appendChild(panel);
  for (const type of ['pointerdown', 'pointerup']) panel.addEventListener(type, (e) => e.stopPropagation());

  let locale: Locale = 'en';
  let shown: Shown | null = null;
  const t = (key: Parameters<typeof translate>[1], value?: number) => translate(locale, key, value);

  const el = <K extends keyof HTMLElementTagNameMap>(tag: K, className: string, parent: HTMLElement, text?: string) => {
    const node = document.createElement(tag);
    node.className = className;
    if (text !== undefined) node.textContent = text;
    parent.appendChild(node);
    return node;
  };
  const button = (parent: HTMLElement, className: string, text: string, action: () => void) => {
    const b = el('button', className, parent, text);
    // One answer per screen: a second tap cannot run the next screen's action.
    onPress(b, () => { if (!panel.hidden) action(); });
    return b;
  };
  const icon = (parent: HTMLElement, key: Parameters<AssetStore['get']>[0]) => {
    const c = el('canvas', 'end-icon', parent);
    const a = store.get(key);
    c.width = a.frameWidth;
    c.height = a.frameHeight;
    c.getContext('2d')?.drawImage(a.image, 0, 0, a.frameWidth, a.frameHeight, 0, 0, c.width, c.height);
  };

  function render(): void {
    panel.replaceChildren();
    if (!shown) return;
    panel.dataset['screen'] = shown.kind;
    const actions = document.createElement('div');
    actions.className = 'end-actions';
    if (shown.kind === 'continue') {
      const { options, choose } = shown;
      el('h1', 'caught', panel, t('caught'));
      el('h2', '', panel, t('continueTitle'));
      if (options.items > 0) {
        const b = button(actions, 'revive-item', t('reviveItem', options.items), () => choose('item'));
        icon(b, SPECIAL_ITEMS.revive.icon);
      }
      if (options.coins > 0) button(actions, 'revive-coins', t('reviveCoins', options.coins), () => choose('coins'));
      button(actions, 'decline', t('noThanks'), () => choose('decline'));
      el('p', 'note', panel, t('reviveOnce'));
    } else if (shown.kind === 'rewards') {
      const r = shown.rewards;
      el('h1', '', panel, t('rewardsTitle'));
      const list = el('div', 'reward-list', panel);
      const line = (key: Parameters<typeof translate>[1], value: number, cls = '') => {
        const row = el('div', `reward ${cls}`, list);
        el('span', '', row, t(key));
        el('strong', '', row, String(value));
      };
      line('score', r.score, 'score');
      line('distanceLabel', r.distance);
      line('coinsPicked', r.coins);
      if (r.distanceBonus > 0) line('distanceBonus', r.distanceBonus);
      if (r.newRecord) line('recordBonus', r.recordBonus, 'record');
      if (r.item) {
        const row = el('div', 'reward item', list);
        icon(row, SPECIAL_ITEMS[r.item].icon);
        el('span', '', row, t('itemWon'));
      }
      button(actions, 'next main-action', t('continueButton'), shown.next);
    } else {
      const { answer } = shown;
      el('h1', '', panel, t('shopPrompt'));
      button(actions, 'yes main-action', t('yes'), () => answer(true));
      button(actions, 'no', t('no'), () => answer(false));
    }
    panel.appendChild(actions);
  }

  const show = (next: Shown): void => {
    shown = next;
    panel.hidden = false;
    render();
  };

  return {
    showContinue: (options, choose) => show({ kind: 'continue', options, choose }),
    showRewards: (rewards, next) => show({ kind: 'rewards', rewards, next }),
    showShopPrompt: (answer) => show({ kind: 'shopPrompt', answer }),
    hide() { shown = null; panel.hidden = true; panel.replaceChildren(); },
    setLocale(next) { locale = next; if (shown) render(); },
    current: () => shown?.kind ?? null,
  };
}
