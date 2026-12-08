import type { AssetStore, SpriteAsset } from '../assets/store';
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
  drawStanding(list, view, store.get(key), spec.anchor, spec.worldSize ?? [1, 1], frame, x, y, z, alpha);
}

/** Same as drawBillboard for an asset outside the catalog (the composed character). */
export function drawStanding(list: DrawList, view: Viewport, asset: SpriteAsset, anchor: readonly [number, number],
  worldSize: readonly [number, number], frame: number, x: number, y: number, z: number, alpha = 1): void {
  project(view, x, y, z, at);
  const w = worldSize[0] * at.unit;
  const h = worldSize[1] * at.unit;
  list.sprite(asset, frame, at.x - w * anchor[0], at.y - h * anchor[1], w, h, alpha);
}

/** Dark ellipse on the ground under an object. */
export function drawShadow(list: DrawList, view: Viewport, x: number, z: number, width: number, alpha = 0.4): void {
  project(view, x, 0, z, at);
  list.ellipse(0x000000, at.x, at.y, width * 0.55 * at.unit, width * 0.16 * at.unit, alpha);
}
