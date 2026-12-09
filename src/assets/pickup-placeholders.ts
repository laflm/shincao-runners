import type { SpriteKey } from '../config/assets';
import { THEME } from '../config/theme';
import { box, hex, oval, type Painter } from './paint';

/** Temporary drawings of the coins, bonuses, shield bubble and revive item (step 6). */

/** Round badge with a glow on frame 1, used by the bonuses. */
function badge(g: CanvasRenderingContext2D, w: number, h: number, frame: number, color: number): void {
  if (frame === 1) {
    g.globalAlpha = 0.35;
    oval(g, color, w / 2, h / 2, w * 0.5, h * 0.5);
    g.globalAlpha = 1;
  }
  oval(g, 0x0d0a1f, w / 2, h / 2, w * 0.4, h * 0.4);
  g.strokeStyle = hex(color);
  g.lineWidth = w * 0.06;
  g.beginPath(); g.ellipse(w / 2, h / 2, w * 0.38, h * 0.38, 0, 0, Math.PI * 2); g.stroke();
}

export const pickupPainters: Partial<Record<SpriteKey, Painter>> = {
  'pickup.coin'(g, frame, w, h) {
    // Turning coin: the width shrinks to the edge (frame 2) and grows back.
    const widths = [0.42, 0.28, 0.08, 0.28];
    const rx = w * widths[frame]!;
    oval(g, 0xb8860b, w / 2, h / 2, rx, h * 0.42);
    oval(g, 0xffd34d, w / 2, h / 2, rx * 0.8, h * 0.34);
    if (frame !== 2) box(g, 0xb8860b, w / 2 - rx * 0.15, h * 0.32, rx * 0.3, h * 0.36);
  },
  'pickup.magnet'(g, frame, w, h) {
    badge(g, w, h, frame, 0xff2d55);
    g.strokeStyle = '#ff2d55';
    g.lineWidth = w * 0.11;
    g.beginPath(); g.arc(w / 2, h * 0.5, w * 0.16, Math.PI, 0, true); g.stroke();
    box(g, 0xf2f2f7, w * 0.29, h * 0.3, w * 0.11, h * 0.12);
    box(g, 0xf2f2f7, w * 0.6, h * 0.3, w * 0.11, h * 0.12);
  },
  'pickup.shield'(g, frame, w, h) {
    badge(g, w, h, frame, THEME.colors.neon);
    g.fillStyle = hex(THEME.colors.neon);
    g.beginPath();
    g.moveTo(w * 0.5, h * 0.24); g.lineTo(w * 0.7, h * 0.32); g.lineTo(w * 0.66, h * 0.6);
    g.lineTo(w * 0.5, h * 0.76); g.lineTo(w * 0.34, h * 0.6); g.lineTo(w * 0.3, h * 0.32);
    g.closePath(); g.fill();
  },
  'pickup.doubler'(g, frame, w, h) {
    badge(g, w, h, frame, 0xffd34d);
    g.fillStyle = '#ffd34d';
    g.font = `bold ${Math.round(h * 0.36)}px sans-serif`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('x2', w / 2, h * 0.53);
  },
  'fx.shield'(g, frame, w, h) {
    g.globalAlpha = frame === 0 ? 0.28 : 0.4;
    oval(g, THEME.colors.neon, w / 2, h * 0.55, w * 0.46, h * 0.44);
    g.globalAlpha = 0.9;
    g.strokeStyle = hex(THEME.colors.neon);
    g.lineWidth = w * 0.04;
    g.beginPath(); g.ellipse(w / 2, h * 0.55, w * 0.46, h * 0.44, 0, 0, Math.PI * 2); g.stroke();
    g.globalAlpha = 1;
  },
  'icon.revive'(g, _f, w, h) {
    oval(g, 0x0d0a1f, w / 2, h / 2, w * 0.46, h * 0.46);
    // Heart with a chain link.
    g.fillStyle = hex(THEME.colors.systemEye);
    g.beginPath();
    g.moveTo(w * 0.5, h * 0.78);
    g.bezierCurveTo(w * 0.1, h * 0.5, w * 0.22, h * 0.18, w * 0.5, h * 0.36);
    g.bezierCurveTo(w * 0.78, h * 0.18, w * 0.9, h * 0.5, w * 0.5, h * 0.78);
    g.fill();
    g.strokeStyle = hex(THEME.colors.chain);
    g.lineWidth = w * 0.06;
    g.beginPath(); g.ellipse(w * 0.5, h * 0.5, w * 0.1, h * 0.07, 0, 0, Math.PI * 2); g.stroke();
  },
};
