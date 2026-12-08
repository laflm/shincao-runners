import type { SpriteAsset } from '../assets/store';

/**
 * Round attack button in the thumb zone (bottom right). Fires on touch-down for
 * instant response, shows the chain icon and the cooldown as a filling ring.
 */
export function createAttackButton(root: HTMLElement, onAttack: () => void) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'attack';
  const icon = document.createElement('canvas');
  icon.className = 'attack-icon';
  const ring = document.createElement('div');
  ring.className = 'attack-ring';
  const label = document.createElement('span');
  label.className = 'attack-time';
  button.append(ring, icon, label);
  root.appendChild(button);

  button.addEventListener('pointerdown', (e) => {
    e.stopPropagation();
    e.preventDefault();
    onAttack();
  });
  button.addEventListener('pointerup', (e) => e.stopPropagation());
  // Enter/space on a focused button (keyboard users).
  button.addEventListener('click', (e) => { if (e.detail === 0) onAttack(); });

  let shown = -1;
  return {
    element: button,
    setIcon(asset: SpriteAsset) {
      icon.width = asset.frameWidth;
      icon.height = asset.frameHeight;
      const g = icon.getContext('2d');
      g?.clearRect(0, 0, icon.width, icon.height);
      g?.drawImage(asset.image, 0, 0, asset.frameWidth, asset.frameHeight, 0, 0, icon.width, icon.height);
    },
    setLabel(text: string) {
      button.setAttribute('aria-label', text);
    },
    /** readiness: 0 = just used, 1 = ready; seconds left shown while recharging. */
    setCooldown(readiness: number, secondsLeft: number) {
      const step = Math.round(readiness * 50);
      if (step === shown) return;
      shown = step;
      ring.style.setProperty('--ready', `${Math.round(readiness * 360)}deg`);
      button.dataset['ready'] = String(readiness >= 1);
      label.textContent = readiness >= 1 ? '' : secondsLeft.toFixed(1);
    },
    setVisible(visible: boolean) {
      button.hidden = !visible;
    },
  };
}
