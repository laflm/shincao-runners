import type { AssetStore } from '../assets/store';
import { chainDef, CHAIN_SETTINGS } from '../config/chains';
import { INTRO } from '../config/intro';
import { translate, type Locale } from '../i18n';
import { onPress } from './press-button';

/** First launch story, one text per screen, ending with the gift of the starter chain. */
export function createIntroPanel(root: HTMLElement, store: AssetStore, onDone: () => void) {
  const panel = document.createElement('div');
  panel.className = 'panel intro';
  panel.hidden = true;
  root.appendChild(panel);
  for (const type of ['pointerdown', 'pointerup']) panel.addEventListener(type, (e) => e.stopPropagation());

  let locale: Locale = 'en';
  let index = 0;
  const t = (key: string) => translate(locale, key as 'close');

  function render(): void {
    panel.replaceChildren();
    const gift = index >= INTRO.slides.length;
    panel.dataset['slide'] = gift ? 'gift' : String(index);
    const text = document.createElement('p');
    text.className = 'intro-text';
    if (gift) {
      const title = document.createElement('h1');
      title.textContent = t('giftTitle');
      panel.appendChild(title);
      const icon = document.createElement('canvas');
      icon.className = 'intro-chain';
      const asset = store.get(chainDef(CHAIN_SETTINGS.starter).icon);
      icon.width = asset.frameWidth;
      icon.height = asset.frameHeight;
      icon.getContext('2d')?.drawImage(asset.image, 0, 0, asset.frameWidth, asset.frameHeight, 0, 0, icon.width, icon.height);
      panel.appendChild(icon);
      text.textContent = `${t(`chain_${CHAIN_SETTINGS.starter}`)} — ${t('giftText')}`;
    } else {
      text.textContent = t(INTRO.slides[index]!);
    }
    panel.appendChild(text);
    const next = document.createElement('button');
    next.className = 'intro-next main-action';
    next.textContent = gift ? t('takeChain') : t('continueButton');
    onPress(next, () => {
      if (gift) {
        panel.hidden = true;
        onDone();
      } else {
        index += 1;
        render();
      }
    });
    panel.appendChild(next);
  }

  return {
    open() { index = 0; panel.hidden = false; render(); },
    isOpen: () => !panel.hidden,
    setLocale(next: Locale) { locale = next; if (!panel.hidden) render(); },
  };
}
