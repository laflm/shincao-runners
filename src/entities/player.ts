import { LANES } from '../config/lanes';
import { MOVEMENT } from '../config/movement';
import type { MoveAction } from '../input/actions';

export interface PlayerState {
  /** Lane the player is heading to. */
  lane: number;
  /** Real sideways position in lane units (moves smoothly towards `lane`). */
  x: number;
  /** Height above the ground and vertical speed. */
  y: number;
  vy: number;
  /** Seconds of slide remaining. */
  slide: number;
  /** Seconds during which an early jump press is remembered. */
  jumpBuffer: number;
  /** Slide requested in mid-air: starts on landing. */
  slideQueued: boolean;
}

export function createPlayer(): PlayerState {
  return { lane: LANES.start, x: LANES.start, y: 0, vy: 0, slide: 0, jumpBuffer: 0, slideQueued: false };
}

export const isAirborne = (p: PlayerState): boolean => p.y > 0 || p.vy > 0;
export const isSliding = (p: PlayerState): boolean => p.slide > 0;

const gravity = (): number => (8 * MOVEMENT.jumpHeight) / MOVEMENT.jumpAirTime ** 2;
const jumpSpeed = (): number => (4 * MOVEMENT.jumpHeight) / MOVEMENT.jumpAirTime;

function jump(p: PlayerState): void {
  p.vy = jumpSpeed();
  p.slide = 0;
  p.jumpBuffer = 0;
  p.slideQueued = false;
}

export function applyPlayerAction(p: PlayerState, action: MoveAction): void {
  switch (action) {
    case 'left':
      p.lane = Math.max(0, p.lane - 1);
      break;
    case 'right':
      p.lane = Math.min(LANES.count - 1, p.lane + 1);
      break;
    case 'jump':
      if (isAirborne(p)) {
        p.jumpBuffer = MOVEMENT.jumpBufferTime;
        p.slideQueued = false;
      } else jump(p);
      break;
    case 'slide':
      if (isAirborne(p)) {
        p.vy = Math.min(p.vy, -MOVEMENT.fastFallSpeed);
        p.slideQueued = true;
        p.jumpBuffer = 0;
      } else p.slide = MOVEMENT.slideTime;
      break;
    default:
      break; // 'attack' is handled by src/chains
  }
}

export function updatePlayer(p: PlayerState, dt: number): void {
  const move = dt / MOVEMENT.laneChangeTime;
  const gap = p.lane - p.x;
  p.x = Math.abs(gap) <= move ? p.lane : p.x + Math.sign(gap) * move;

  if (isAirborne(p)) {
    const g = gravity();
    p.y += p.vy * dt - 0.5 * g * dt * dt;
    p.vy -= g * dt;
    p.jumpBuffer = Math.max(0, p.jumpBuffer - dt);
    if (p.y <= 0) land(p);
  } else if (p.slide > 0) {
    p.slide = Math.max(0, p.slide - dt);
  }
}

function land(p: PlayerState): void {
  p.y = 0;
  p.vy = 0;
  if (p.jumpBuffer > 0) jump(p);
  else if (p.slideQueued) {
    p.slide = MOVEMENT.slideTime;
    p.slideQueued = false;
  }
}
