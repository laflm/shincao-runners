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
  /** Seconds of side bump left (drawing shake) and its direction (-1 left, 1 right). */
  bump: number;
  bumpDir: number;
}

export function createPlayer(): PlayerState {
  return { lane: LANES.start, x: LANES.start, y: 0, vy: 0, slide: 0, jumpBuffer: 0, slideQueued: false, bump: 0, bumpDir: 0 };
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

/** What an action did: 'edge' = the player pushed against the side of the road. */
export type ActionResult = 'edge' | null;

/** Changes lane, or reports an edge bump when there is no lane on that side. */
function changeLane(p: PlayerState, step: -1 | 1): ActionResult {
  const target = p.lane + step;
  if (target < 0 || target > LANES.count - 1) return 'edge';
  p.lane = target;
  return null;
}

export function applyPlayerAction(p: PlayerState, action: MoveAction): ActionResult {
  switch (action) {
    case 'left':
      return changeLane(p, -1);
    case 'right':
      return changeLane(p, 1);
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
  return null;
}

/** Starts the bump shake (drawing only, see src/config/side-collisions.ts). */
export function startBump(p: PlayerState, dir: number, seconds: number): void {
  p.bump = seconds;
  p.bumpDir = dir;
}

export function updatePlayer(p: PlayerState, dt: number): void {
  p.bump = Math.max(0, p.bump - dt);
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
