import { SIMULATION } from '../config/simulation';
import type { RacePlayer, RaceState } from '../multiplayer/race';
import { laneToWorld } from '../world/projection';
import { animationFrame } from './billboard';
import type { OtherPlayer } from './draw-entities';

/** Reused list: no allocation per frame. */
const views: OtherPlayer[] = [];

/** The other players of a race as seen by `me`: a runner, his stolen car, or a black and red System car. */
export function rivalViews(race: RaceState, me: RacePlayer): readonly OtherPlayer[] {
  views.length = 0;
  const time = race.tick * SIMULATION.step;
  for (const o of race.players) {
    if (o === me) continue;
    const s = o.state;
    const sprite = o.role !== 'runner' ? 'vehicle.system_car' : s.car.active ? 'vehicle.car' : 'rival.runner';
    const animation = sprite === 'rival.runner' ? 'run' : 'drive';
    const blink = s.pursuit.invulnerable > 0 && Math.floor(race.tick / 5) % 2 === 0;
    views.push({
      rel: s.distance - me.state.distance, x: laneToWorld(s.player.x), y: o.role === 'runner' ? s.player.y : 0,
      sprite, frame: animationFrame(sprite, animation, time + o.id * 0.13), color: o.color, alpha: o.role === 'out' ? 0.4 : blink ? 0.45 : 1, // out = waiting with the System
    });
  }
  return views;
}
