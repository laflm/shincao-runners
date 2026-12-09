import { MULTIPLAYER } from '../config/multiplayer';
import { penalize } from '../core/simulation';
import { bounceBack } from '../entities/side-collision';
import { leader, type RacePlayer, type RaceState } from './race';

const changingLane = (p: RacePlayer): boolean => Math.abs(p.state.player.lane - p.state.player.x) > 0.05;

const touching = (a: RacePlayer, b: RacePlayer): boolean =>
  Math.abs(a.state.player.x - b.state.player.x) < MULTIPLAYER.contacts.width
  && Math.abs(a.state.distance - b.state.distance) < MULTIPLAYER.contacts.depth;

/**
 * Contacts between players, after every player moved:
 * - side contact (one of them changing lane into the other): a hit for BOTH, the movers bounce back;
 * - contact from behind: a hit for the one in FRONT only; the one behind stays behind him;
 * - a System player touching the leader: a hit for the leader, one place won for the System player.
 */
export function resolveContacts(race: RaceState): void {
  const c = MULTIPLAYER.contacts;
  const running = race.players.filter((p) => p.role === 'runner' && !p.state.over);
  for (let i = 0; i < running.length; i += 1) {
    for (let j = i + 1; j < running.length; j += 1) {
      const a = running[i]!;
      const b = running[j]!;
      if (!touching(a, b)) continue;
      if (changingLane(a) || changingLane(b)) {
        if (c.sidePenalty > 0) {
          penalize(a.state, c.sidePenalty, `player.${b.id}`);
          penalize(b.state, c.sidePenalty, `player.${a.id}`);
        }
        if (changingLane(a)) bounceBack(a.state.player);
        if (changingLane(b)) bounceBack(b.state.player);
      } else {
        const [front, back] = a.state.distance >= b.state.distance ? [a, b] : [b, a];
        if (c.rearPenalty > 0) penalize(front.state, c.rearPenalty, `player.${back.id}`);
        back.state.distance = front.state.distance - c.depth; // cannot go through him
      }
    }
  }
  const first = leader(race);
  if (!first || first.state.over) return;
  for (const s of race.players) {
    if (s.role !== 'system' || s.cooldown > 0 || !touching(s, first)) continue;
    if (!penalize(first.state, MULTIPLAYER.system.hitPenalty, `system-player.${s.id}`)) continue;
    race.hits.push({ by: s.id, on: first.id, tick: race.tick });
    s.hitsOnLeader += 1;
    first.lastHitBy = s.id;
    first.lastHitTick = race.tick;
    s.cooldown = MULTIPLAYER.system.hitCooldown;
    s.state.distance -= MULTIPLAYER.system.knockBack;
  }
}
