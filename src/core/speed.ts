import { SPEED } from '../config/speed';

/**
 * 2^x computed with additions and multiplications only, so every browser gives
 * exactly the same result (Math.pow/Math.exp may differ in the last digits,
 * which would break replays and future multiplayer on the same seed).
 */
export function exp2(x: number): number {
  const whole = Math.floor(x);
  const t = (x - whole) * Math.LN2; // 2^f = e^(f ln 2), f in [0, 1)
  let term = 1;
  let sum = 1;
  for (let i = 1; i <= 12; i += 1) {
    term = (term * t) / i;
    sum += term;
  }
  let scale = 1;
  for (let i = 0; i < Math.abs(whole); i += 1) scale *= 2;
  return whole >= 0 ? sum * scale : sum / scale;
}

/** Running speed at a given distance (curve chosen in src/config/speed.ts). */
export function speedAt(distance: number): number {
  const d = Math.max(0, distance);
  const speed = SPEED.curve === 'exponential'
    ? SPEED.start * exp2(d / SPEED.doublingDistance)
    : SPEED.start + SPEED.gainPerUnit * d;
  return Math.min(SPEED.max, speed);
}
