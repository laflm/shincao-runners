import type { SpriteKey } from '../config/assets';
import { THEME } from '../config/theme';
import { box, hex, oval, type Painter } from './paint';

/**
 * Temporary character pieces. Every piece uses the same poses (one per frame of
 * CHARACTER_SHEET), so any combination lines up. Tinted pieces are LIGHT GREY:
 * the game multiplies them by the chosen colour (skin, hair).
 * Clothes are drawn in their own colours.
 */
const GREY = 0xe8e8e8;
const GREY_SHADE = 0xb4b4b4;
const INK = 0x1a1414;

interface Pose {
  /** -1..1: which leg is lifted (running). */
  step: number;
  /** Facing the camera (customization screen). */
  front: boolean;
  arms: 'swing' | 'attack' | 'dash';
}

/** One pose per frame: run ×4, jump, slide, hit, attack, dash, lane left, lane right, front. */
const POSES: Pose[] = [
  { step: 1, front: false, arms: 'swing' }, { step: 0.3, front: false, arms: 'swing' },
  { step: -1, front: false, arms: 'swing' }, { step: -0.3, front: false, arms: 'swing' },
  { step: 0, front: false, arms: 'swing' }, { step: 0, front: false, arms: 'swing' },
  { step: 0, front: false, arms: 'swing' }, { step: 0.3, front: false, arms: 'attack' },
  { step: 1, front: false, arms: 'dash' }, { step: 0.3, front: false, arms: 'swing' },
  { step: -0.3, front: false, arms: 'swing' }, { step: 0, front: true, arms: 'swing' },
];

interface Rect { x: number; y: number; w: number; h: number }

/** Whole-figure transform of a frame (jump, slide, hit, dash, lane leans), around the feet. */
function applyPose(g: CanvasRenderingContext2D, frame: number, w: number, h: number): void {
  const aroundFeet = (change: () => void): void => { g.translate(w / 2, h); change(); g.translate(-w / 2, -h); };
  if (frame === 4) { g.translate(0, -h * 0.04); aroundFeet(() => g.scale(1, 0.92)); }
  else if (frame === 5) aroundFeet(() => g.scale(1.12, 0.55));
  else if (frame === 6) aroundFeet(() => g.rotate(-0.18));
  else if (frame === 8) aroundFeet(() => g.scale(1.06, 0.9));
  else if (frame === 9) aroundFeet(() => g.transform(1, 0, 0.08, 1, 0, 0));
  else if (frame === 10) aroundFeet(() => g.transform(1, 0, -0.08, 1, 0, 0));
}

/** Wraps a piece painter: picks the pose and applies the frame transform. */
function piece(draw: (g: CanvasRenderingContext2D, w: number, h: number, pose: Pose) => void): Painter {
  return (g, frame, w, h) => {
    g.save();
    applyPose(g, frame, w, h);
    draw(g, w, h, POSES[frame] ?? POSES[0]!);
    g.restore();
  };
}

const lift = (pose: Pose, h: number) => ({ left: Math.max(0, pose.step) * h * 0.06, right: Math.max(0, -pose.step) * h * 0.06 });

function legs(w: number, h: number, pose: Pose, top = 0.56, bottom = 0.92): Rect[] {
  const l = lift(pose, h);
  return [
    { x: w * 0.22, y: h * top - l.left, w: w * 0.24, h: h * (bottom - top) },
    { x: w * 0.54, y: h * top - l.right, w: w * 0.24, h: h * (bottom - top) },
  ];
}

/** `loose`: a little wider, for sleeves worn over the arms. */
function arms(w: number, h: number, pose: Pose, loose = false): Rect[] {
  const l = lift(pose, h);
  const out = loose ? 0.02 : 0;
  const left: Rect = { x: w * (0.02 - out), y: h * 0.26 + l.right, w: w * 0.13, h: h * 0.28 };
  let right: Rect = { x: w * (0.85 + out), y: h * 0.26 + l.left, w: w * 0.13, h: h * 0.28 };
  if (pose.arms === 'attack') right = { x: w * (0.85 + out), y: h * 0.04, w: w * 0.13, h: h * 0.26 };
  if (pose.arms === 'dash') {
    left.y = h * 0.3; left.h = h * 0.2;
    right = { ...right, y: h * 0.3, h: h * 0.2 };
  }
  return [left, right];
}

const fill = (g: CanvasRenderingContext2D, color: number, r: Rect): void => box(g, color, r.x, r.y, r.w, r.h);

function body() {
  return piece((g, w, h, pose) => {
    for (const r of arms(w, h, pose)) {
      fill(g, GREY, r);
      box(g, GREY_SHADE, r.x, r.y + r.h - h * 0.04, r.w, h * 0.04); // hands
    }
    for (const r of legs(w, h, pose)) fill(g, GREY, r);
    box(g, GREY, w * 0.16, h * 0.24, w * 0.68, h * 0.36);
    box(g, GREY, w * 0.42, h * 0.2, w * 0.16, h * 0.06);
    oval(g, GREY, w * 0.5, h * 0.14, w * 0.22, h * 0.1);
    if (pose.front) {
      oval(g, GREY_SHADE, w * 0.27, h * 0.145, w * 0.035, h * 0.03); // ears
      oval(g, GREY_SHADE, w * 0.73, h * 0.145, w * 0.035, h * 0.03);
    } else box(g, GREY_SHADE, w * 0.42, h * 0.235, w * 0.16, h * 0.01);
  });
}

/** Face pieces are only seen from the front (frame 11). */
const face = (draw: (g: CanvasRenderingContext2D, w: number, h: number) => void): Painter =>
  piece((g, w, h, pose) => { if (pose.front) draw(g, w, h); });

function eyes(sharp: boolean): Painter {
  return face((g, w, h) => {
    for (const cx of [0.41, 0.59]) {
      oval(g, 0xffffff, w * cx, h * 0.135, w * (sharp ? 0.05 : 0.045), h * (sharp ? 0.012 : 0.022));
      oval(g, INK, w * cx, h * 0.135, w * 0.02, h * (sharp ? 0.011 : 0.016));
    }
  });
}

function brows(arched: boolean): Painter {
  return face((g, w, h) => {
    if (!arched) {
      box(g, GREY, w * 0.34, h * 0.104, w * 0.13, h * 0.013);
      box(g, GREY, w * 0.53, h * 0.104, w * 0.13, h * 0.013);
      return;
    }
    g.strokeStyle = hex(GREY);
    g.lineWidth = h * 0.012;
    for (const cx of [0.405, 0.595]) {
      g.beginPath(); g.ellipse(w * cx, h * 0.118, w * 0.065, h * 0.016, 0, Math.PI * 1.1, Math.PI * 1.9); g.stroke();
    }
  });
}

function mouth(smile: boolean): Painter {
  return face((g, w, h) => {
    if (!smile) { box(g, 0x6a2c2c, w * 0.44, h * 0.184, w * 0.12, h * 0.01); return; }
    g.strokeStyle = hex(0x6a2c2c);
    g.lineWidth = h * 0.011;
    g.beginPath(); g.ellipse(w * 0.5, h * 0.172, w * 0.065, h * 0.016, 0, Math.PI * 0.15, Math.PI * 0.85); g.stroke();
  });
}

function hair(style: 'short' | 'afro' | 'braids'): Painter {
  return piece((g, w, h, pose) => {
    if (style === 'afro') {
      if (pose.front) oval(g, GREY, w * 0.5, h * 0.045, w * 0.33, h * 0.06);
      else oval(g, GREY, w * 0.5, h * 0.11, w * 0.33, h * 0.12);
      return;
    }
    if (pose.front) {
      oval(g, GREY, w * 0.5, h * 0.065, w * 0.24, h * 0.045);
      box(g, GREY, w * 0.27, h * 0.06, w * 0.05, h * 0.06);
      box(g, GREY, w * 0.68, h * 0.06, w * 0.05, h * 0.06);
    } else oval(g, GREY, w * 0.5, h * 0.12, w * 0.235, h * 0.095);
    if (style === 'braids') {
      const xs = pose.front ? [0.26, 0.7] : [0.36, 0.46, 0.56];
      for (const x of xs) {
        box(g, GREY, w * x, h * 0.12, w * 0.06, h * 0.2);
        box(g, GREY_SHADE, w * x, h * 0.31, w * 0.06, h * 0.02);
      }
    }
  });
}

function shoes(boots: boolean): Painter {
  return piece((g, w, h, pose) => {
    const l = lift(pose, h);
    for (const [x, up] of [[0.2, l.left], [0.54, l.right]] as const) {
      if (boots) {
        box(g, 0x3b2a1e, w * x, h * 0.84 - up, w * 0.26, h * 0.16);
        box(g, 0x1e140e, w * x, h * 0.97 - up, w * 0.26, h * 0.03);
      } else {
        box(g, THEME.colors.playerShoes, w * x, h * 0.91 - up, w * 0.26, h * 0.09);
        box(g, 0xffffff, w * x, h * 0.97 - up, w * 0.26, h * 0.03);
      }
    }
  });
}

function pants(style: 'jeans' | 'cargo' | 'shorts'): Painter {
  return piece((g, w, h, pose) => {
    // Read here (not at load time) so a GENESIS palette applies to the placeholders.
    const color = { jeans: THEME.colors.playerPants, cargo: 0x5f6340, shorts: 0x2f6b8a }[style];
    const bottom = style === 'shorts' ? 0.74 : 0.92;
    for (const r of legs(w, h, pose, 0.56, bottom)) {
      fill(g, color, r);
      if (style === 'cargo') box(g, 0x474a2e, r.x + r.w * 0.15, r.y + h * 0.1, r.w * 0.7, h * 0.07);
    }
    box(g, color, w * 0.2, h * 0.54, w * 0.6, h * 0.06);
  });
}

/** Own colours of each top (clothes are not tinted). */
const SHIRT_COLORS = {
  tee: [0xf2f2f7, 0xc4c4d0],
  hoodie: [0x2b2d52, 0x1a1b36],
  tank: [0xe0284a, 0xa81c37],
} as const;

function shirt(style: 'tee' | 'hoodie' | 'tank'): Painter {
  const [main, shade] = SHIRT_COLORS[style];
  return piece((g, w, h, pose) => {
    if (style === 'tank') {
      box(g, main, w * 0.2, h * 0.25, w * 0.6, h * 0.35);
      box(g, shade, w * 0.2, h * 0.57, w * 0.6, h * 0.03);
      return;
    }
    box(g, main, w * 0.13, h * 0.24, w * 0.74, h * 0.36);
    box(g, shade, w * 0.13, h * 0.57, w * 0.74, h * 0.03);
    for (const r of arms(w, h, pose, true)) {
      const raised = r.y < h * 0.2;
      const sleeve = style === 'hoodie' ? r.h - h * 0.05 : h * 0.1;
      box(g, main, r.x, raised ? r.y + r.h - sleeve : r.y, r.w, sleeve);
    }
    if (style === 'hoodie') {
      if (pose.front) {
        box(g, shade, w * 0.44, h * 0.25, w * 0.02, h * 0.1);
        box(g, shade, w * 0.54, h * 0.25, w * 0.02, h * 0.1);
      } else {
        box(g, main, w * 0.3, h * 0.19, w * 0.4, h * 0.08);
        box(g, shade, w * 0.3, h * 0.26, w * 0.4, h * 0.012);
      }
    }
  });
}

function chain(colorOf: () => number, gem: number): Painter {
  return piece((g, w, h, pose) => {
    const color = colorOf();
    if (!pose.front) { box(g, color, w * 0.32, h * 0.23, w * 0.36, h * 0.02); return; }
    g.strokeStyle = hex(color);
    g.lineWidth = h * 0.014;
    g.beginPath(); g.moveTo(w * 0.36, h * 0.245); g.lineTo(w * 0.5, h * 0.32); g.lineTo(w * 0.64, h * 0.245); g.stroke();
    oval(g, color, w * 0.5, h * 0.335, w * 0.045, h * 0.026);
    oval(g, gem, w * 0.5, h * 0.335, w * 0.02, h * 0.012);
  });
}

const cap = piece((g, w, h, pose) => {
  if (pose.front) {
    oval(g, 0xff2d55, w * 0.5, h * 0.065, w * 0.245, h * 0.05);
    box(g, 0xb81f3c, w * 0.26, h * 0.085, w * 0.48, h * 0.02);
  } else {
    oval(g, 0xff2d55, w * 0.5, h * 0.08, w * 0.25, h * 0.06);
    box(g, 0xffffff, w * 0.4, h * 0.125, w * 0.2, h * 0.015);
  }
});

const headphones = piece((g, w, h) => {
  g.strokeStyle = hex(0x22222a);
  g.lineWidth = h * 0.018;
  g.beginPath(); g.ellipse(w * 0.5, h * 0.14, w * 0.25, h * 0.11, 0, Math.PI, Math.PI * 2); g.stroke();
  oval(g, THEME.colors.neon, w * 0.26, h * 0.15, w * 0.05, h * 0.04);
  oval(g, THEME.colors.neon, w * 0.74, h * 0.15, w * 0.05, h * 0.04);
});

const glasses = piece((g, w, h, pose) => {
  if (pose.front) {
    box(g, 0x101018, w * 0.34, h * 0.122, w * 0.14, h * 0.03);
    box(g, 0x101018, w * 0.52, h * 0.122, w * 0.14, h * 0.03);
    box(g, 0x101018, w * 0.48, h * 0.128, w * 0.04, h * 0.008);
  } else {
    box(g, 0x101018, w * 0.27, h * 0.132, w * 0.06, h * 0.008);
    box(g, 0x101018, w * 0.67, h * 0.132, w * 0.06, h * 0.008);
  }
});

export const characterPainters: Partial<Record<SpriteKey, Painter>> = {
  'layer.body.base': body(),
  'layer.mouth.smile': mouth(true),
  'layer.mouth.neutral': mouth(false),
  'layer.eyes.round': eyes(false),
  'layer.eyes.sharp': eyes(true),
  'layer.brows.straight': brows(false),
  'layer.brows.arched': brows(true),
  'layer.hair.short': hair('short'),
  'layer.hair.afro': hair('afro'),
  'layer.hair.braids': hair('braids'),
  'layer.shoes.sneakers': shoes(false),
  'layer.shoes.boots': shoes(true),
  'layer.pants.jeans': pants('jeans'),
  'layer.pants.cargo': pants('cargo'),
  'layer.pants.shorts': pants('shorts'),
  'layer.shirt.tee': shirt('tee'),
  'layer.shirt.hoodie': shirt('hoodie'),
  'layer.shirt.tank': shirt('tank'),
  'layer.chain.spark': chain(() => THEME.colors.chain, 0xffffff),
  'layer.chain.breaker': chain(() => 0xff8a1f, 0xfff6c8),
  'layer.chain.phantom': chain(() => THEME.colors.neon, 0x0d0a1f),
  'layer.accessory.cap': cap,
  'layer.accessory.headphones': headphones,
  'layer.accessory.glasses': glasses,
};
