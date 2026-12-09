import { PACING, type ControlKind } from '../config/pacing';
import { nextRandom, type RngState } from '../core/rng';

/**
 * Which control comes next in an intense phase (see src/config/pacing.ts).
 * Pure choice: the rows themselves are built by src/world/track.ts.
 * - a wall when `wallEvery` controls went by without one;
 * - otherwise a weighted draw in PACING.controls, never the previous kind again if `noRepeat`.
 */
export const CONTROL_KINDS: readonly ControlKind[] = ['wall', 'jumpRow', 'slideRow', 'mixed'];

export interface ControlHistory {
  /** Kind of the previous control (null before the first one). */
  last: ControlKind | null;
  /** Controls since the last wall. */
  sinceWall: number;
}

export const createControlHistory = (): ControlHistory => ({ last: null, sinceWall: 0 });

export function pickControl(rng: RngState, history: ControlHistory): ControlKind {
  const weights = PACING.controls;
  let kind: ControlKind;
  if (weights.wall > 0 && PACING.wallEvery > 0 && history.sinceWall >= PACING.wallEvery - 1) {
    kind = 'wall';
  } else {
    const allowed = CONTROL_KINDS.filter((k) => weights[k] > 0 && !(PACING.noRepeat && k === history.last));
    const list = allowed.length > 0 ? allowed : CONTROL_KINDS.filter((k) => weights[k] > 0);
    if (list.length === 0) {
      kind = 'wall'; // every weight at 0: plain walls
    } else {
      let roll = nextRandom(rng) * list.reduce((sum, k) => sum + weights[k], 0);
      kind = list[list.length - 1]!;
      for (const k of list) {
        roll -= weights[k];
        if (roll < 0) { kind = k; break; }
      }
    }
  }
  history.last = kind;
  history.sinceWall = kind === 'wall' ? 0 : history.sinceWall + 1;
  return kind;
}
