import { LANES } from '../config/lanes';
import { MULTIPLAYER } from '../config/multiplayer';
import { SIMULATION } from '../config/simulation';
import { nextRandom } from '../core/rng';
import { autopilot } from '../dev/autopilot';
import type { MoveAction } from '../input/actions';
import { leader, type RacePlayer, type RaceState } from './race';

/**
 * Bot players. A runner bot uses the test autopilot (dodges, attacks, steals a car).
 * A System bot steers towards the leader's lane once it is close enough.
 * Deterministic: same race, same choices (so a race can be replayed from the human inputs only).
 */
/** Settings of the bots: MULTIPLAYER.bots in src/config/multiplayer.ts (editable in GENESIS Engine). */
const BOTS = MULTIPLAYER.bots;

export function botActions(race: RaceState, p: RacePlayer): MoveAction[] {
  if (p.role === 'runner') {
    if (p.bot.freeze > 0) {
      p.bot.freeze -= SIMULATION.step;
      return [];
    }
    if (nextRandom(p.bot) < BOTS.freezePerSecond * SIMULATION.step) {
      p.bot.freeze = BOTS.freezeTime;
      return [];
    }
    const me = p.state.player;
    // A System car coming from behind in my lane: move out of its way.
    const hunter = race.players.find((o) => o.role === 'system' && Math.round(o.state.player.x) === me.lane
      && p.state.distance - o.state.distance > 0 && p.state.distance - o.state.distance < BOTS.dodgeSystem);
    if (hunter && me.x === me.lane) {
      const side = me.lane > 0 && (me.lane >= LANES.count - 1 || nextRandom(p.bot) < 0.5) ? 'left' : 'right';
      return [side];
    }
    const others = race.players.filter((o) => o !== p && o.role === 'runner')
      .map((o) => ({ lane: o.state.player.lane, x: o.state.player.x, distance: o.state.distance }));
    const action = autopilot(p.state, BOTS.attacks, BOTS.steal, others);
    return action ? [action] : [];
  }
  if (p.role === 'out') return []; // waiting with the System
  const target = leader(race);
  if (!target) return [];
  const gap = target.state.distance - p.state.distance;
  if (gap > BOTS.steerRange || gap < -2) return [];
  const me = p.state.player;
  if (me.lane !== Math.round(me.x)) return []; // still moving
  const want = target.state.player.lane;
  if (want < me.lane) return ['left'];
  if (want > me.lane) return ['right'];
  return [];
}
