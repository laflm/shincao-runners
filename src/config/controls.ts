import type { Action } from '../input/actions';

/** Keyboard keys as printed on the keyboard (AZERTY), lower case. */
export const KEYBOARD: Record<Action, string[]> = {
  left: ['q', 'arrowleft'],
  right: ['d', 'arrowright'],
  jump: ['z', 'arrowup', ' '],
  slide: ['s', 'arrowdown'],
  attack: ['j'],
  pause: ['m', 'escape'],
};

export const TOUCH = {
  /** Finger travel (CSS pixels) that triggers a swipe. */
  swipeDistance: 28,
};

/** Standard gamepad mapping: button and axis indexes. */
export const GAMEPAD = {
  buttons: {
    left: [14],
    right: [15],
    jump: [12, 0],
    slide: [13, 1],
    attack: [2, 7],
    pause: [9],
  } as Record<Action, number[]>,
  stickX: 0,
  stickY: 1,
  stickThreshold: 0.55,
};
