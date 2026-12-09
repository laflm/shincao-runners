import { OBSTACLES } from '../config/obstacles';
import { THEME } from '../config/theme';
import { box, oval } from './paint';

/** Car seen from behind: body, rear window, rear lights, wheels. `driving` adds exhaust puffs. */
export function carFromBehind(g: CanvasRenderingContext2D, w: number, h: number, color: number, driving: boolean, frame: number): void {
  box(g, 0x0a0a0a, w * 0.08, h * 0.78, w * 0.2, h * 0.22);
  box(g, 0x0a0a0a, w * 0.72, h * 0.78, w * 0.2, h * 0.22);
  box(g, color, w * 0.18, h * 0.12, w * 0.64, h * 0.3);
  box(g, 0x7fd8ff, w * 0.24, h * 0.17, w * 0.52, h * 0.2);
  box(g, color, w * 0.04, h * 0.4, w * 0.92, h * 0.42);
  box(g, THEME.colors.systemEye, w * 0.07, h * 0.5, w * 0.16, h * 0.08);
  box(g, THEME.colors.systemEye, w * 0.77, h * 0.5, w * 0.16, h * 0.08);
  box(g, 0xf2f2f7, w * 0.38, h * 0.62, w * 0.24, h * 0.08);
  box(g, OBSTACLES.parked.stripe, w * 0.04, h * 0.44, w * 0.92, h * 0.03);
  if (driving) {
    g.globalAlpha = 0.6;
    oval(g, 0xc4c4d0, w * 0.3, h * (0.88 - frame * 0.04), w * (0.06 + frame * 0.03), h * 0.05);
    g.globalAlpha = 1;
  }
}

