import type { AssetStore } from '../assets/store';
import { BULLET, enemyDef } from '../config/enemies';
import { LANES } from '../config/lanes';
import { obstacleDef } from '../config/obstacles';
import { SIMULATION } from '../config/simulation';
import type { GameState } from '../core/state';
import { laneToWorld, project, type Viewport } from '../world/projection';
import type { SpriteKey } from '../config/assets';
import { animationFrame, drawBillboard, drawShadow } from './billboard';
import { drawShot } from './draw-attacks';
import { drawPickup } from './draw-pickups';
import type { DrawList } from './draw-list';

/** One thing to draw this frame. The array is reused: no allocation during a run. */
interface Item { type: 0 | 1 | 2 | 3 | 4 | 5; index: number; rel: number }
const items: Item[] = [];
let count = 0;
const farToNear = (a: Item, b: Item): number => b.rel - a.rel;

function add(type: Item['type'], index: number, rel: number): void {
  let item = items[count];
  if (!item) items.push((item = { type, index, rel }));
  item.type = type;
  item.index = index;
  item.rel = rel;
  count += 1;
}

/** Another player of a race, drawn in depth order with the rest (src/render/draw-rivals.ts). */
export interface OtherPlayer {
  rel: number;
  x: number;
  y: number;
  sprite: SpriteKey;
  frame: number;
  /** Colour of the ring under him (who he is). */
  color: number;
  alpha: number;
}
let others: readonly OtherPlayer[] = [];

/** Things that passed the player fade out, so the low run camera never hides the runner behind them. */
export const BEHIND_FADE = { perUnit: 0.6, min: 0.25 };
export const behindFade = (rel: number): number => (rel >= 0 ? 1 : Math.max(BEHIND_FADE.min, 1 + rel * BEHIND_FADE.perUnit));

function drawItem(list: DrawList, view: Viewport, store: AssetStore, state: GameState, item: Item): void {
  const time = state.tick * SIMULATION.step;
  const z = item.rel;
  const fade = behindFade(z);
  if (item.type === 0) {
    const o = state.obstacles[item.index]!;
    const d = obstacleDef(o.kind);
    const x = laneToWorld(o.lane);
    drawShadow(list, view, x, z, d.width * LANES.width);
    drawBillboard(list, view, store, d.sprite, 0, x, 0, z, (o.hit ? 0.5 : 1) * fade);
  } else if (item.type === 1) {
    const e = state.enemies[item.index]!;
    const d = enemyDef(e.kind);
    const x = laneToWorld(e.lane);
    drawShadow(list, view, x, z, d.width * LANES.width * 1.4, d.bottom > 0 ? 0.25 : 0.4);
    const shooting = d.fireInterval > 0 && e.cooldown > d.fireInterval - 0.15;
    const animation = d.fireInterval > 0 ? (shooting ? 'shoot' : 'idle') : d.bottom > 0 ? 'fly' : 'run';
    // Flying enemies are anchored at their centre and bob a little (drawing only).
    const y = d.bottom > 0 ? (d.bottom + d.top) / 2 + Math.sin(time * 5 + e.lane) * 0.05 : 0;
    // Knocked out agents sink and fade.
    const sink = e.defeated ? -0.4 : 0;
    drawBillboard(list, view, store, d.sprite, animationFrame(d.sprite, animation, time + e.lane * 0.2), x, y + sink, z, (e.defeated ? 0.25 : e.hit ? 0.35 : 1) * fade);
  } else if (item.type === 3) {
    drawShot(list, view, store, state, item.index, z);
  } else if (item.type === 4) {
    drawPickup(list, view, store, state, item.index, z, fade);
  } else if (item.type === 5) {
    const o = others[item.index]!;
    drawShadow(list, view, o.x, z, 1.4, 0.35 * fade);
    drawRing(list, view, o.x, z, o.color, fade);
    drawBillboard(list, view, store, o.sprite, o.frame, o.x, o.y, z, o.alpha * fade);
  } else {
    const b = state.bullets[item.index]!;
    drawBillboard(list, view, store, BULLET.sprite, animationFrame(BULLET.sprite, 'fly', time),
      laneToWorld(b.lane), (BULLET.bottom + BULLET.top) / 2, z);
  }
}

/** Coloured ring on the ground under another player. */
function drawRing(list: DrawList, view: Viewport, x: number, z: number, color: number, alpha: number): void {
  project(view, x, 0, z, ringAt);
  list.ellipse(color, ringAt.x, ringAt.y, 0.75 * ringAt.unit, 0.22 * ringAt.unit, 0.85 * alpha);
  list.ellipse(0x000000, ringAt.x, ringAt.y, 0.6 * ringAt.unit, 0.16 * ringAt.unit, 0.5 * alpha);
}
const ringAt = { x: 0, y: 0, unit: 0 };

/**
 * Obstacles, enemies, shots, pickups (and the other players of a race) in depth order.
 * `front` = those nearer than the player.
 */
export function drawEntities(list: DrawList, view: Viewport, store: AssetStore, state: GameState, front: boolean,
  players: readonly OtherPlayer[] = []): void {
  count = 0;
  others = players;
  const visible = (rel: number): boolean => rel > view.cam.nearDepth && rel < view.cam.farDepth && (rel < 0) === front;
  state.obstacles.forEach((o, i) => { if (o.active && visible(o.z - state.distance)) add(0, i, o.z - state.distance); });
  state.enemies.forEach((e, i) => { if (e.active && visible(e.z - state.distance)) add(1, i, e.z - state.distance); });
  state.bullets.forEach((b, i) => { if (b.active && visible(b.z - state.distance)) add(2, i, b.z - state.distance); });
  state.shots.forEach((s, i) => { if (s.active && visible(s.z - state.distance)) add(3, i, s.z - state.distance); });
  state.pickups.forEach((p, i) => { if (p.active && visible(p.z - state.distance)) add(4, i, p.z - state.distance); });
  players.forEach((o, i) => { if (visible(o.rel)) add(5, i, o.rel); });
  // Unused entries sink to the end of the sort.
  for (let i = count; i < items.length; i += 1) items[i]!.rel = -1e9;
  items.sort(farToNear);
  for (let i = 0; i < count; i += 1) drawItem(list, view, store, state, items[i]!);
}
