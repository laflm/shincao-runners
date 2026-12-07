import { KEYBOARD } from '../config/controls';
import type { Action, ActionHandler } from './actions';

export function keyToAction(key: string): Action | null {
  const k = key.toLowerCase();
  const found = (Object.keys(KEYBOARD) as Action[]).find((a) => KEYBOARD[a].includes(k));
  return found ?? null;
}

export function bindKeyboard(target: Window, onAction: ActionHandler): void {
  target.addEventListener('keydown', (event) => {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    const action = keyToAction(event.key);
    if (!action) return;
    event.preventDefault();
    if (!event.repeat) onAction(action);
  });
}
