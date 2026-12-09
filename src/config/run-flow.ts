/**
 * What happens when the System catches the player.
 * The screens are shown in this order; reorder or remove entries freely.
 *  continue   = "Continue?": revive with a special item or with ALL the coins (skipped if neither is possible)
 *  rewards    = score, distance, coins earned, bonuses of the run
 *  shopPrompt = "Go to the shop?" (yes opens the shop, then the menu)
 * After the last screen the game goes back to the pre-run menu.
 * An empty list = the old behaviour: a tap restarts at once.
 */
export type EndScreen = 'continue' | 'rewards' | 'shopPrompt';

export const END_SEQUENCE: EndScreen[] = ['continue', 'rewards', 'shopPrompt'];

export const REVIVE = {
  /** Revives allowed in one run. */
  maxPerRun: 1,
  /** Ways to revive offered on the "Continue?" screen. */
  withItem: true,
  withAllCoins: true,
  /** The coin option needs at least this many coins (the whole balance is spent anyway). */
  minCoins: 1,
  /** After a revive: seconds of invincibility and System gauge (agents pushed away). */
  invulnerable: 2.5,
  gaugeAfter: 40,
  /** Obstacles and agents this close ahead (world units) are removed so the run restarts fairly. */
  clearAhead: 14,
};
