import type { AssetStore } from '../assets/store';
import { spriteSpec, type SpriteKey } from '../config/assets';
import { project, type Projected, type Viewport } from '../world/projection';
import type { DrawList } from './draw-list';

const at: Projected = { x: 0, y: 0, unit: 0 };

/** Frame of a named animation at a given time (seconds). Falls back to frame 0. */
export function animationFrame(key: SpriteKey, animation: string, time: number): number {
  const anim = spriteSpec(key).animations[animation];
  if (!anim || anim.frames.length === 0) return 0;
  return anim.frames[Math.floor(time * anim.fps) % anim.frames.length]!;
}

/** Sprite standing in the world: sized by its catalog worldSize, placed by its anchor. */
export function drawBillboard(list: DrawList, view: Viewport, store: AssetStore, key: SpriteKey,
  frame: number, x: number, y: number, z: number, alpha = 1): void {
  const spec = spriteSpec(key);
  const [ww, wh] = spec.worldSize ?? [1, 1];
  project(view, x, y, z, at);
  const w = ww * at.unit;
  const h = wh * at.unit;
  list.sprite(store.get(key), frame, at.x - w * spec.anchor[0], at.y - h * spec.anchor[1], w, h, alpha);
}

/** Dark ellipse on the ground under an object. */
export function drawShadow(list: DrawList, view: Viewport, x: number, z: number, width: number, alpha = 0.4): void {
  project(view, x, 0, z, at);
  list.ellipse(0x000000, at.x, at.y, width * 0.55 * at.unit, width * 0.16 * at.unit, alpha);
}
