import { describe, expect, it } from 'vitest';
import { LANES } from '../../src/config/lanes';
import { MOVEMENT } from '../../src/config/movement';
import { SIMULATION } from '../../src/config/simulation';
import { applyPlayerAction, createPlayer, isAirborne, isSliding, updatePlayer, type PlayerState } from '../../src/entities/player';

const dt = SIMULATION.step;
const run = (p: PlayerState, seconds: number) => {
  for (let i = 0; i < Math.round(seconds / dt); i += 1) updatePlayer(p, dt);
};

describe('lanes', () => {
  it('moves smoothly and stays inside the road', () => {
    const p = createPlayer();
    const last = LANES.count - 1;
    applyPlayerAction(p, 'left');
    updatePlayer(p, dt);
    expect(p.x).toBeLessThan(LANES.start);
    expect(p.x).toBeGreaterThan(LANES.start - 1);
    for (let i = 0; i < LANES.count; i += 1) applyPlayerAction(p, 'left');
    expect(p.lane).toBe(0);
    run(p, 1);
    expect(p.x).toBe(0);
    for (let i = 0; i < LANES.count + 2; i += 1) applyPlayerAction(p, 'right');
    expect(p.lane).toBe(last);
    run(p, 1);
    expect(p.x).toBe(last);
  });
});

describe('jump', () => {
  it('reaches the configured height and lands on time', () => {
    const p = createPlayer();
    applyPlayerAction(p, 'jump');
    let top = 0;
    let time = 0;
    do {
      updatePlayer(p, dt);
      time += dt;
      top = Math.max(top, p.y);
    } while (isAirborne(p) && time < 3);
    expect(top).toBeCloseTo(MOVEMENT.jumpHeight, 1);
    expect(time).toBeCloseTo(MOVEMENT.jumpAirTime, 1);
    expect(p.y).toBe(0);
  });
  it('has no double jump but remembers a press made just before landing', () => {
    const p = createPlayer();
    applyPlayerAction(p, 'jump');
    run(p, 0.1);
    const speed = p.vy;
    applyPlayerAction(p, 'jump');
    expect(p.vy).toBe(speed);
    run(p, MOVEMENT.jumpAirTime);
    expect(isAirborne(p)).toBe(false); // pressed too early: forgotten

    applyPlayerAction(p, 'jump');
    run(p, MOVEMENT.jumpAirTime - 0.07);
    applyPlayerAction(p, 'jump');
    run(p, 0.15);
    expect(isAirborne(p)).toBe(true);
  });
});

describe('slide', () => {
  it('ends after its duration', () => {
    const p = createPlayer();
    applyPlayerAction(p, 'slide');
    run(p, MOVEMENT.slideTime - 0.05);
    expect(isSliding(p)).toBe(true);
    run(p, 0.1);
    expect(isSliding(p)).toBe(false);
  });
  it('is cancelled by a jump', () => {
    const p = createPlayer();
    applyPlayerAction(p, 'slide');
    applyPlayerAction(p, 'jump');
    expect(isSliding(p)).toBe(false);
    expect(isAirborne(p)).toBe(true);
  });
  it('in mid-air drops fast and slides on landing', () => {
    const p = createPlayer();
    applyPlayerAction(p, 'jump');
    run(p, 0.2);
    applyPlayerAction(p, 'slide');
    run(p, 0.12);
    expect(p.y).toBe(0);
    expect(isSliding(p)).toBe(true);
  });
});
