import type { SpriteKey } from '../config/assets';
import { box, oval, type Painter } from './paint';
import { carFromBehind } from './car-drawing';

/** Temporary drawings of the multiplayer race: other runners and the System players' car. */
export const multiplayerPainters: Partial<Record<SpriteKey, Painter>> = {
  'vehicle.system_car'(g, frame, w, h) {
    carFromBehind(g, w, h, 0x141418, true, frame);
    // Red System stripes and eye.
    box(g, 0xff2d55, w * 0.12, h * 0.52, w * 0.76, h * 0.05);
    box(g, 0xff2d55, w * 0.46, h * 0.18, w * 0.08, h * 0.3);
    oval(g, 0xff2d55, w * 0.5, h * 0.12, w * 0.06, h * 0.04);
  },
  'rival.runner'(g, frame, w, h) {
    // Neutral runner seen from behind; legs swing with the frame.
    const swing = [0.06, 0.02, -0.06, -0.02][frame]! * w;
    oval(g, 0x2b2840, w * 0.5, h * 0.14, w * 0.13, h * 0.08);
    box(g, 0x46406a, w * 0.32, h * 0.22, w * 0.36, h * 0.36);
    box(g, 0x2b2840, w * 0.36 + swing, h * 0.58, w * 0.12, h * 0.36);
    box(g, 0x2b2840, w * 0.52 - swing, h * 0.58, w * 0.12, h * 0.36);
    box(g, 0xc8c8d8, w * 0.36 + swing, h * 0.92, w * 0.12, h * 0.05);
    box(g, 0xc8c8d8, w * 0.52 - swing, h * 0.92, w * 0.12, h * 0.05);
  },
};
