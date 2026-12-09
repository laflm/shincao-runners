import { SPRITE_KEYS, spriteSpec, type SpriteKey } from '../config/assets';
import { frameRect, gridColumns, gridRows } from './resolution';
import { ENEMIES } from '../config/enemies';
import { OBSTACLES } from '../config/obstacles';
import { THEME } from '../config/theme';
import { characterPainters } from './character-placeholders';
import { pickupPainters } from './pickup-placeholders';
import { multiplayerPainters } from './multiplayer-placeholders';
import { carFromBehind } from './car-drawing';
import { box, hex, oval, type Painter } from './paint';
import { AssetStore, type SpriteAsset } from './store';

/**
 * Temporary drawings made in code. They have the exact frame sizes of the
 * catalog, so they are also the templates exported for GENESIS Engine.
 * Character pieces are in character-placeholders.ts.
 */

/** Humanoid seen from behind (pursuers) or from the front (agents). */
function person(g: CanvasRenderingContext2D, w: number, h: number, step: number,
  c: { skin: number; hair: number; top: number; legs: number; shoes: number; detail: number }, front: boolean): void {
  const lift = h * 0.06;
  const ll = step > 0 ? lift : 0;
  const lr = step < 0 ? lift : 0;
  box(g, c.shoes, w * 0.2, h * 0.91 - ll, w * 0.26, h * 0.09);
  box(g, c.shoes, w * 0.54, h * 0.91 - lr, w * 0.26, h * 0.09);
  box(g, c.legs, w * 0.22, h * 0.56 - ll, w * 0.24, h * 0.36);
  box(g, c.legs, w * 0.54, h * 0.56 - lr, w * 0.24, h * 0.36);
  box(g, c.top, w * 0.14, h * 0.24, w * 0.72, h * 0.36);
  box(g, c.skin, w * 0.02, h * 0.26 + lr, w * 0.13, h * 0.28);
  box(g, c.skin, w * 0.85, h * 0.26 + ll, w * 0.13, h * 0.28);
  box(g, c.detail, w * 0.32, h * 0.24, w * 0.36, h * 0.03);
  oval(g, c.skin, w * 0.5, h * 0.14, w * 0.22, h * 0.1);
  if (front) box(g, c.detail, w * 0.32, h * 0.11, w * 0.36, h * 0.04);
  else oval(g, c.hair, w * 0.5, h * 0.1, w * 0.25, h * 0.08);
}

const painters: Partial<Record<SpriteKey, Painter>> = {
  ...characterPainters,
  ...pickupPainters,
  ...multiplayerPainters,
  'obstacle.barrier'(g, _f, w, h) {
    const o = OBSTACLES.barrier;
    box(g, THEME.colors.post, w * 0.06, h * 0.3, w * 0.07, h * 0.7);
    box(g, THEME.colors.post, w * 0.87, h * 0.3, w * 0.07, h * 0.7);
    box(g, o.color, 0, h * 0.08, w, h * 0.42);
    for (let i = 0; i < 5; i += 1) box(g, o.stripe, w * (0.04 + i * 0.2), h * 0.08, w * 0.09, h * 0.42);
  },
  'obstacle.cone'(g, _f, w, h) {
    const o = OBSTACLES.cone;
    g.fillStyle = hex(o.color);
    g.beginPath(); g.moveTo(w * 0.5, 0); g.lineTo(w * 0.82, h * 0.9); g.lineTo(w * 0.18, h * 0.9); g.closePath(); g.fill();
    box(g, o.stripe, w * 0.3, h * 0.45, w * 0.4, h * 0.12);
    box(g, o.color, w * 0.05, h * 0.88, w * 0.9, h * 0.12);
  },
  'obstacle.sign'(g, _f, w, h) {
    const o = OBSTACLES.sign;
    box(g, THEME.colors.post, w * 0.05, 0, w * 0.06, h);
    box(g, THEME.colors.post, w * 0.89, 0, w * 0.06, h);
    box(g, o.color, 0, 0, w, h * 0.56);
    box(g, o.stripe, w * 0.08, h * 0.08, w * 0.84, h * 0.4);
    box(g, o.color, w * 0.2, h * 0.22, w * 0.6, h * 0.1);
  },
  'obstacle.van'(g, _f, w, h) {
    const o = OBSTACLES.van;
    // Front view: windscreen, System logo, headlights.
    box(g, o.color, w * 0.04, 0, w * 0.92, h * 0.86);
    box(g, 0x7fd8ff, w * 0.1, h * 0.08, w * 0.8, h * 0.28);
    box(g, 0x0d0a1f, w * 0.12, h * 0.1, w * 0.76, h * 0.24);
    box(g, o.stripe, w * 0.04, h * 0.5, w * 0.92, h * 0.06);
    oval(g, THEME.colors.systemEye, w * 0.5, h * 0.66, w * 0.07, h * 0.05);
    oval(g, 0xfff6c8, w * 0.15, h * 0.64, w * 0.09, h * 0.05);
    oval(g, 0xfff6c8, w * 0.85, h * 0.64, w * 0.09, h * 0.05);
    box(g, 0x0a0a0a, w * 0.1, h * 0.86, w * 0.2, h * 0.14);
    box(g, 0x0a0a0a, w * 0.7, h * 0.86, w * 0.2, h * 0.14);
  },
  'obstacle.roadblock'(g, _f, w, h) {
    const o = OBSTACLES.roadblock;
    // Concrete block, wider at the base, with hazard stripes.
    g.fillStyle = hex(o.color);
    g.beginPath(); g.moveTo(w * 0.1, 0); g.lineTo(w * 0.9, 0); g.lineTo(w, h); g.lineTo(0, h); g.closePath(); g.fill();
    for (let i = 0; i < 5; i += 1) box(g, o.stripe, w * (0.08 + i * 0.19), h * 0.12, w * 0.09, h * 0.16);
    box(g, 0x6a6c8c, 0, h * 0.86, w, h * 0.14);
  },
  'obstacle.parked_car'(g, _f, w, h) { carFromBehind(g, w, h, OBSTACLES.parked.color, false, 0); },
  'vehicle.car'(g, frame, w, h) { carFromBehind(g, w, h, OBSTACLES.parked.color, true, frame); },
  'enemy.agent'(g, frame, w, h) {
    const e = ENEMIES.agent;
    person(g, w, h, frame === 0 ? 1 : -1, { skin: THEME.colors.playerSkin, hair: e.color, top: e.color, legs: e.color, shoes: 0x050505, detail: e.accent }, true);
  },
  'enemy.pursuer'(g, frame, w, h) {
    const e = ENEMIES.agent;
    person(g, w, h, frame === 0 ? 1 : -1, { skin: THEME.colors.playerSkin, hair: 0x050505, top: e.color, legs: e.color, shoes: 0x050505, detail: e.accent }, false);
  },
  'enemy.gunner'(g, frame, w, h) {
    const e = ENEMIES.gunner;
    person(g, w, h, 0, { skin: THEME.colors.playerSkin, hair: e.color, top: e.color, legs: e.color, shoes: 0x050505, detail: e.accent }, true);
    box(g, 0x2b2b33, w * 0.36, h * 0.34, w * 0.28, h * 0.1);
    if (frame === 1) oval(g, e.accent, w * 0.5, h * 0.36, w * 0.2, h * 0.08);
  },
  'enemy.drone'(g, frame, w, h) {
    const e = ENEMIES.drone;
    box(g, e.color, w * 0.25, h * 0.35, w * 0.5, h * 0.35);
    oval(g, e.accent, w * 0.5, h * 0.55, w * 0.1, h * 0.12);
    const blade = frame === 0 ? 0.36 : 0.2;
    box(g, 0x9a9cc4, w * (0.15 - blade / 2), h * 0.2, w * blade, h * 0.06);
    box(g, 0x9a9cc4, w * (0.85 - blade / 2), h * 0.2, w * blade, h * 0.06);
    box(g, e.color, w * 0.13, h * 0.22, w * 0.04, h * 0.2);
    box(g, e.color, w * 0.83, h * 0.22, w * 0.04, h * 0.2);
  },
  'enemy.shield'(g, frame, w, h) {
    const e = ENEMIES.shield;
    person(g, w, h, frame === 0 ? 1 : -1, { skin: THEME.colors.playerSkin, hair: e.color, top: e.color, legs: e.color, shoes: 0x050505, detail: e.accent }, true);
    g.globalAlpha = 0.85;
    box(g, 0x6a7aa8, w * 0.08, h * 0.22, w * 0.84, h * 0.62);
    g.globalAlpha = 1;
    box(g, e.accent, w * 0.08, h * 0.22, w * 0.84, h * 0.04);
  },
  'projectile.bullet'(g, frame, w, h) {
    oval(g, THEME.colors.systemEye, w / 2, h / 2, w * 0.45, h * 0.45);
    oval(g, 0xffffff, w / 2, h / 2, w * (frame === 0 ? 0.2 : 0.28), h * (frame === 0 ? 0.2 : 0.28));
  },
  'projectile.spark'(g, frame, w, h) {
    oval(g, THEME.colors.chain, w / 2, h / 2, w * 0.42, h * 0.42);
    oval(g, 0xffffff, w / 2, h / 2, w * (frame === 0 ? 0.18 : 0.26), h * (frame === 0 ? 0.18 : 0.26));
  },
  'projectile.breaker'(g, frame, w, h) {
    g.fillStyle = hex(0xff8a1f);
    g.beginPath();
    for (let i = 0; i < 8; i += 1) {
      const r = (i % 2 === 0 ? 0.48 : 0.24) * w;
      const a = (i / 8) * Math.PI * 2 + frame * 0.4;
      g.lineTo(w / 2 + Math.cos(a) * r, h / 2 + Math.sin(a) * r);
    }
    g.closePath(); g.fill();
    oval(g, 0xfff6c8, w / 2, h / 2, w * 0.14, h * 0.14);
  },
  'fx.dash'(g, frame, w, h) {
    g.globalAlpha = frame === 0 ? 0.45 : 0.3;
    g.strokeStyle = hex(THEME.colors.neon);
    g.lineWidth = w * 0.07;
    g.beginPath(); g.ellipse(w / 2, h * 0.55, w * 0.42, h * 0.43, 0, 0, Math.PI * 2); g.stroke();
    for (let i = 0; i < 4; i += 1) box(g, THEME.colors.neon, w * (0.15 + i * 0.22), h * (0.9 - (frame * 0.1)), w * 0.05, h * 0.1);
    g.globalAlpha = 1;
  },
  'icon.chain_spark'(g, _f, w, h) { chainIcon(g, w, h, THEME.colors.chain, 0xffffff); },
  'icon.chain_breaker'(g, _f, w, h) { chainIcon(g, w, h, 0xff8a1f, 0xfff6c8); },
  'icon.chain_phantom'(g, _f, w, h) { chainIcon(g, w, h, THEME.colors.neon, 0x0d0a1f); },
  'scenery.facade_a'(g, _f, w, h) { facade(g, w, h, THEME.colors.buildingA, 3); },
  'scenery.facade_b'(g, _f, w, h) { facade(g, w, h, THEME.colors.buildingB, 7); },
  'background.sky'(g, _f, w, h) {
    const grad = g.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, hex(THEME.colors.sky));
    grad.addColorStop(0.7, hex(THEME.colors.sky));
    grad.addColorStop(1, hex(THEME.colors.skyGlow));
    g.fillStyle = grad;
    g.fillRect(0, 0, w, h);
    g.globalAlpha = 0.22; oval(g, THEME.colors.systemEye, w / 2, h * 0.5, w * 0.125, h * 0.08);
    g.globalAlpha = 1; oval(g, THEME.colors.systemEye, w / 2, h * 0.5, h * 0.055, h * 0.055);
  },
  'ui.pursuit_icon'(g, _f, w, h) {
    oval(g, THEME.colors.systemEye, w / 2, h / 2, w * 0.45, h * 0.3);
    oval(g, 0x0d0a1f, w / 2, h / 2, w * 0.17, h * 0.17);
    oval(g, 0xffffff, w * 0.56, h * 0.44, w * 0.05, h * 0.05);
  },
};

/** Chain links in a circle with a coloured pendant. */
function chainIcon(g: CanvasRenderingContext2D, w: number, h: number, color: number, gem: number): void {
  g.strokeStyle = hex(color);
  g.lineWidth = w * 0.07;
  for (let i = 0; i < 8; i += 1) {
    const a = (i / 8) * Math.PI * 2;
    g.beginPath(); g.ellipse(w / 2 + Math.cos(a) * w * 0.3, h * 0.42 + Math.sin(a) * h * 0.26, w * 0.07, h * 0.05, a, 0, Math.PI * 2); g.stroke();
  }
  oval(g, color, w / 2, h * 0.76, w * 0.16, h * 0.16);
  oval(g, gem, w / 2, h * 0.76, w * 0.07, h * 0.07);
}

function facade(g: CanvasRenderingContext2D, w: number, h: number, wall: number, salt: number): void {
  box(g, wall, 0, 0, w, h);
  for (let row = 0; row < 12; row += 1) {
    for (let col = 0; col < 4; col += 1) {
      const lit = (row * 5 + col * 3 + salt) % 7 < 2;
      g.globalAlpha = lit ? 0.85 : 0.25;
      box(g, lit ? THEME.colors.window : 0x0d0a1f, w * (0.1 + col * 0.21), h * (0.04 + row * 0.08), w * 0.13, h * 0.05);
    }
  }
  g.globalAlpha = 1;
}

/** Used for any catalog key without a painter: a labelled box, so nothing is ever missing. */
const generic: Painter = (g, frame, w, h) => {
  box(g, 0x444466, 0, 0, w, h);
  g.fillStyle = '#ffffff';
  g.font = `${Math.max(8, Math.round(h / 8))}px sans-serif`;
  g.fillText(String(frame), 4, h / 2);
};

/** Size of a painted placeholder sheet: frame size and frames per row. */
export interface SheetSize { frameWidth: number; frameHeight: number; columns: number }

/** Catalog size of a sprite, laid out to stay under RENDER.maxTextureSize. */
export const catalogSize = (key: SpriteKey): SheetSize => {
  const s = spriteSpec(key);
  return { frameWidth: s.frameWidth, frameHeight: s.frameHeight, columns: gridColumns(s.frameWidth, s.frames) };
};

/**
 * Paints a placeholder sheet. `size` defaults to the catalog size; a bigger size (e.g. size2K for the 2K
 * templates) paints the same drawing scaled up, so it stays sharp.
 */
export function paintPlaceholder(key: SpriteKey, size: SheetSize = catalogSize(key)): HTMLCanvasElement {
  const s = spriteSpec(key);
  const canvas = document.createElement('canvas');
  canvas.width = size.frameWidth * Math.min(size.columns, s.frames);
  canvas.height = size.frameHeight * gridRows(s.frames, size.columns);
  const g = canvas.getContext('2d')!;
  const paint = painters[key] ?? generic;
  for (let f = 0; f < s.frames; f += 1) {
    const [x, y] = frameRect(size, f);
    g.save();
    g.translate(x, y);
    g.beginPath(); g.rect(0, 0, size.frameWidth, size.frameHeight); g.clip();
    g.scale(size.frameWidth / s.frameWidth, size.frameHeight / s.frameHeight);
    paint(g, f, s.frameWidth, s.frameHeight);
    g.restore();
  }
  return canvas;
}

export function createPlaceholderStore(): AssetStore {
  const map = new Map<SpriteKey, SpriteAsset>();
  for (const key of SPRITE_KEYS) {
    const s = spriteSpec(key);
    const size = catalogSize(key);
    map.set(key, { key, image: paintPlaceholder(key, size), frameWidth: s.frameWidth, frameHeight: s.frameHeight, frames: s.frames, columns: size.columns, origin: 'placeholder' });
  }
  return new AssetStore(map);
}
