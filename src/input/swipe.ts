import type { MoveAction } from './actions';

/** One gesture gives at most one action, as soon as the finger has moved enough. */
export class SwipeDetector {
  private startX = 0;
  private startY = 0;
  private active = false;

  constructor(private readonly distance: number) {}

  begin(x: number, y: number): void {
    this.startX = x;
    this.startY = y;
    this.active = true;
  }

  move(x: number, y: number): MoveAction | null {
    if (!this.active) return null;
    const dx = x - this.startX;
    const dy = y - this.startY;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < this.distance) return null;
    this.active = false;
    if (Math.abs(dx) > Math.abs(dy)) return dx < 0 ? 'left' : 'right';
    return dy < 0 ? 'jump' : 'slide';
  }

  end(): void {
    this.active = false;
  }
}
