import type { EnemyKind } from './enemies';
import type { ObstacleKind } from './obstacles';

/**
 * Guided first run (after the intro). Each step puts one row on the road and shows its prompt
 * (text key `tuto_<id>` in src/i18n/locales/*.ts). A step that ends with a hit is played again.
 * After the last step the normal course starts in the same run.
 *
 * Placements:
 *  goLeft  = blocks the player's lane and every lane on its right (move left)
 *  goRight = blocks the player's lane and every lane on its left (move right)
 *  jump    = a jump obstacle in every lane
 *  slide   = a slide obstacle in every lane
 *  attack  = an agent in the player's lane, the other lanes blocked (use the chain attack)
 */
export type TutorialPlacement = 'goLeft' | 'goRight' | 'jump' | 'slide' | 'attack';

export interface TutorialStep {
  id: 'left' | 'right' | 'jump' | 'slide' | 'attack';
  place: TutorialPlacement;
}

export const TUTORIAL = {
  /** false = no guided run, the first run is a normal run. */
  enabled: true,
  steps: [
    { id: 'left', place: 'goLeft' },
    { id: 'right', place: 'goRight' },
    { id: 'jump', place: 'jump' },
    { id: 'slide', place: 'slide' },
    { id: 'attack', place: 'attack' },
  ] as TutorialStep[],
  /** What each placement uses. */
  kinds: { block: 'roadblock' as ObstacleKind, jump: 'barrier' as ObstacleKind, slide: 'sign' as ObstacleKind, enemy: 'agent' as EnemyKind },
  /** Distance before the first step and between two steps (world units). */
  firstAt: 25,
  gap: 14,
  /** How far ahead a step's row is placed (it is visible and the prompt is shown meanwhile). */
  spawnAhead: 28,
  /** Distance after the row before the step counts as passed. */
  passMargin: 1.5,
  /** The System gauge never goes above this during the tutorial (nobody gets caught while learning). */
  maxGauge: 60,
  /** The "well done" message stays this far (world units) after the last step. */
  doneMessageDistance: 45,
};
