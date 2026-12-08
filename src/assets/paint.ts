/** Small drawing helpers shared by the placeholder painters. Colours are 0xRRGGBB. */
export type Painter = (g: CanvasRenderingContext2D, frame: number, w: number, h: number) => void;

export const hex = (c: number): string => `#${c.toString(16).padStart(6, '0')}`;

export function box(g: CanvasRenderingContext2D, color: number, x: number, y: number, w: number, h: number): void {
  g.fillStyle = hex(color);
  g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}

export function oval(g: CanvasRenderingContext2D, color: number, cx: number, cy: number, rx: number, ry: number): void {
  g.fillStyle = hex(color);
  g.beginPath();
  g.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
  g.fill();
}
