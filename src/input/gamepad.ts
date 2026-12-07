import { GAMEPAD } from '../config/controls';
import type { Action, ActionHandler } from './actions';

interface PadLike {
  buttons: ReadonlyArray<{ pressed: boolean }>;
  axes: ReadonlyArray<number>;
}

const ACTIONS = Object.keys(GAMEPAD.buttons) as Action[];

function isHeld(pad: PadLike, action: Action): boolean {
  const x = pad.axes[GAMEPAD.stickX] ?? 0;
  const y = pad.axes[GAMEPAD.stickY] ?? 0;
  const t = GAMEPAD.stickThreshold;
  if (action === 'left' && x < -t) return true;
  if (action === 'right' && x > t) return true;
  if (action === 'jump' && y < -t) return true;
  if (action === 'slide' && y > t) return true;
  return GAMEPAD.buttons[action].some((i) => pad.buttons[i]?.pressed);
}

/** Emits an action only when a button or stick direction becomes pressed. */
export class GamepadReader {
  private readonly held = new Set<Action>();

  read(pad: PadLike | null, onAction: ActionHandler): void {
    for (const action of ACTIONS) {
      if (pad && isHeld(pad, action)) {
        if (!this.held.has(action)) {
          this.held.add(action);
          onAction(action);
        }
      } else this.held.delete(action);
    }
  }
}

export function pollGamepad(reader: GamepadReader, onAction: ActionHandler): void {
  const pads = navigator.getGamepads?.();
  let pad: Gamepad | null = null;
  if (pads) for (let i = 0; i < pads.length && !pad; i += 1) pad = pads[i] ?? null;
  reader.read(pad, onAction);
}
