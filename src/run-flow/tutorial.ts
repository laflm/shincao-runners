import { enemyDef } from '../config/enemies';
import { LANES } from '../config/lanes';
import { obstacleDef, type ObstacleKind } from '../config/obstacles';
import { TRACK } from '../config/track';
import { TUTORIAL, type TutorialStep } from '../config/tutorial';
import { speedAt } from '../core/speed';
import type { GameState } from '../core/state';
import { spawnEnemy } from '../world/enemies';

/** Progress of the guided first run (src/config/tutorial.ts). Plain data, part of the game state. */
export interface TutorialState {
  /** Index of the current step in TUTORIAL.steps. */
  step: number;
  /** true while the step's row is on the road. */
  active: boolean;
  /** Distance where the next step's row is placed. */
  nextAt: number;
  /** End of the current row: the step is passed after it. */
  endZ: number;
  /** Pursuit hits when the row appeared: more hits = the step is played again. */
  hitsAt: number;
  repeats: number;
  done: boolean;
  /** Distance where the tutorial ended (for the "well done" message). */
  doneAt: number;
}

export const createTutorial = (): TutorialState => ({
  step: 0, active: false, nextAt: TUTORIAL.firstAt, endZ: 0, hitsAt: 0, repeats: 0, done: false, doneAt: 0,
});

/** Step shown to the player now, or null. */
export function currentStep(t: TutorialState | null): TutorialStep | null {
  if (!t || t.done || !t.active) return null;
  return TUTORIAL.steps[t.step] ?? null;
}

/** true while the "well done" message should be shown. */
export const tutorialJustDone = (t: TutorialState | null, distance: number): boolean =>
  !!t && t.done && distance < t.doneAt + TUTORIAL.doneMessageDistance;

function putObstacle(state: GameState, kind: ObstacleKind, lane: number, z: number): number {
  for (const o of state.obstacles) {
    if (o.active) continue;
    Object.assign(o, { active: true, kind, lane, z, hit: false });
    break;
  }
  return obstacleDef(kind).length;
}

/** Places the row of a step `ahead` units in front of the player. Returns the row length. */
function placeStep(state: GameState, step: TutorialStep, z: number): number {
  const lane = state.player.lane;
  const last = LANES.count - 1;
  const k = TUTORIAL.kinds;
  let length = 0;
  const block = (l: number) => { length = Math.max(length, putObstacle(state, k.block, l, z)); };
  switch (step.place) {
    case 'goLeft':
      // No lane on the left: only the player's lane is blocked (any move works).
      for (let l = lane; l <= last; l += 1) if (lane > 0 || l === lane) block(l);
      break;
    case 'goRight':
      for (let l = 0; l <= lane; l += 1) if (lane < last || l === lane) block(l);
      break;
    case 'jump':
    case 'slide':
      for (let l = 0; l <= last; l += 1) length = Math.max(length, putObstacle(state, step.place === 'jump' ? k.jump : k.slide, l, z));
      break;
    case 'attack': {
      for (let l = 0; l <= last; l += 1) if (l !== lane) block(l);
      // The agent runs towards the player: placed further so that it arrives with the row.
      const def = enemyDef(k.enemy);
      spawnEnemy(state.enemies, k.enemy, lane, z + (def.approachSpeed * (z - state.distance)) / speedAt(z));
      length = Math.max(length, def.length);
      break;
    }
  }
  return length;
}

/** Nobody gets caught while learning: called by the simulation after the collisions. */
export function limitTutorialGauge(state: GameState): void {
  if (state.tutorial && !state.tutorial.done) state.pursuit.gauge = Math.min(state.pursuit.gauge, TUTORIAL.maxGauge);
}

/** Runs the tutorial for one fixed step. Called by the simulation before collisions. */
export function updateTutorial(state: GameState): void {
  const t = state.tutorial;
  if (!t || t.done) return;
  if (t.active) {
    if (state.distance < t.endZ + TUTORIAL.passMargin) return;
    t.active = false;
    t.nextAt = state.distance + TUTORIAL.gap;
    if (state.pursuit.hits > t.hitsAt) {
      t.repeats += 1; // hit: the same step again
      return;
    }
    t.step += 1;
    if (t.step >= TUTORIAL.steps.length) finishTutorial(state);
    return;
  }
  if (state.distance < t.nextAt) return;
  const step = TUTORIAL.steps[t.step];
  if (!step) {
    finishTutorial(state);
    return;
  }
  const z = state.distance + TUTORIAL.spawnAhead;
  t.endZ = z + placeStep(state, step, z);
  t.hitsAt = state.pursuit.hits;
  t.active = true;
}

/** End of the guided part: the normal course starts a little further on. */
function finishTutorial(state: GameState): void {
  const t = state.tutorial!;
  t.done = true;
  t.doneAt = state.distance;
  state.track.enabled = true;
  state.track.nextZ = Math.max(state.track.nextZ, state.distance + TRACK.safeStart);
}
