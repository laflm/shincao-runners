import type { SpriteAsset } from '../assets/store';

/** Renderer-independent list of shapes and sprites, back to front. Entries are reused. */
export type ShapeKind = 'rect' | 'quad' | 'ellipse' | 'sprite';

export interface Shape {
  kind: ShapeKind;
  color: number;
  alpha: number;
  /** rect: x, y, w, h. ellipse: cx, cy, rx, ry. quad: four x,y pairs. sprite: x, y, w, h, frame. */
  p: number[];
  /** Image of a sprite entry (null for shapes). */
  asset: SpriteAsset | null;
}

export class DrawList {
  readonly shapes: Shape[] = [];
  length = 0;

  clear(): void {
    this.length = 0;
  }

  private next(kind: ShapeKind, color: number, alpha: number, asset: SpriteAsset | null = null): number[] {
    let shape = this.shapes[this.length];
    if (!shape) {
      shape = { kind, color, alpha, p: [0, 0, 0, 0, 0, 0, 0, 0], asset };
      this.shapes.push(shape);
    }
    shape.kind = kind;
    shape.color = color;
    shape.alpha = alpha;
    shape.asset = asset;
    this.length += 1;
    return shape.p;
  }

  rect(color: number, x: number, y: number, w: number, h: number, alpha = 1): void {
    const p = this.next('rect', color, alpha);
    p[0] = x; p[1] = y; p[2] = w; p[3] = h;
  }

  ellipse(color: number, cx: number, cy: number, rx: number, ry: number, alpha = 1): void {
    const p = this.next('ellipse', color, alpha);
    p[0] = cx; p[1] = cy; p[2] = rx; p[3] = ry;
  }

  quad(color: number, x1: number, y1: number, x2: number, y2: number,
    x3: number, y3: number, x4: number, y4: number, alpha = 1): void {
    const p = this.next('quad', color, alpha);
    p[0] = x1; p[1] = y1; p[2] = x2; p[3] = y2;
    p[4] = x3; p[5] = y3; p[6] = x4; p[7] = y4;
  }

  /** One frame of a sprite strip, drawn in the screen rectangle x, y, w, h. */
  sprite(asset: SpriteAsset, frame: number, x: number, y: number, w: number, h: number, alpha = 1): void {
    const p = this.next('sprite', 0, alpha, asset);
    p[0] = x; p[1] = y; p[2] = w; p[3] = h; p[4] = ((frame % asset.frames) + asset.frames) % asset.frames;
  }
}
