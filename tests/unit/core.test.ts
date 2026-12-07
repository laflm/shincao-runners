import { describe, expect, it } from 'vitest';
import { LANES } from '../../src/config/lanes';
import { SIMULATION } from '../../src/config/simulation';
import { SPEED } from '../../src/config/speed';
import { FixedLoop } from '../../src/core/fixed-loop';
import { runReplay } from '../../src/core/replay';
import { createRng } from '../../src/core/rng';
import { Session } from '../../src/core/session';
import { speedAt, stepSimulation } from '../../src/core/simulation';
import { exp2 } from '../../src/core/speed';
import { createState } from '../../src/core/state';

const count = (frame: number, seconds: number): number => {
  const loop = new FixedLoop(SIMULATION.step, SIMULATION.maxFrameTime);
  let ticks = 0;
  for (let i = 0; i < Math.round(seconds / frame); i += 1) loop.advance(frame, () => (ticks += 1));
  return ticks;
};

describe('fixed loop', () => {
  it('gives the same number of ticks at 30, 60 and 120 fps', () => {
    expect(count(1 / 30, 5)).toBe(300);
    expect(count(1 / 60, 5)).toBe(300);
    expect(count(1 / 120, 5)).toBe(300);
  });
  it('caps a very long frame and ignores negative time', () => {
    const loop = new FixedLoop(SIMULATION.step, SIMULATION.maxFrameTime);
    expect(loop.advance(10, () => {})).toBe(15);
    expect(loop.advance(-1, () => {})).toBe(0);
  });
});

describe('random generator', () => {
  it('repeats the same sequence for the same seed', () => {
    const a = createRng(42);
    const b = createRng(42);
    for (let i = 0; i < 100; i += 1) expect(a()).toBe(b());
    expect(createRng(1)() === createRng(2)()).toBe(false);
  });
});

describe('simulation', () => {
  it('speeds up with distance and never passes the maximum', () => {
    expect(speedAt(0)).toBe(SPEED.start);
    expect(speedAt(500)).toBeGreaterThan(SPEED.start);
    expect(speedAt(1e9)).toBe(SPEED.max);
  });
  it('follows the chosen curve (exponential: each stretch adds more speed than the previous one)', () => {
    const gain = (from: number) => speedAt(from + 300) - speedAt(from);
    if (SPEED.curve === 'exponential') {
      expect(gain(300)).toBeGreaterThan(gain(0));
      expect(gain(900)).toBeGreaterThan(gain(600));
      expect(speedAt(SPEED.doublingDistance)).toBeCloseTo(Math.min(SPEED.max, SPEED.start * 2), 6);
    } else {
      expect(gain(300)).toBeCloseTo(gain(0), 6);
    }
  });
  it('computes 2^x exactly like Math.pow, without depending on it', () => {
    for (const x of [0, 0.3, 0.5, 1, 1.75, 2.4, 5.1, -1.5]) expect(exp2(x)).toBeCloseTo(2 ** x, 10);
  });
  it('advances the distance every tick', () => {
    const state = createState(1);
    for (let i = 0; i < 60; i += 1) stepSimulation(state, []);
    expect(state.tick).toBe(60);
    expect(state.distance).toBeGreaterThan(SPEED.start * 0.99);
  });
});

describe('session and replay', () => {
  it('does not move before the start, nor while paused', () => {
    const s = new Session(5);
    s.update(0.1);
    expect(s.state.tick).toBe(0);
    s.handle('left');
    expect(s.phase).toBe('running');
    s.update(0.1);
    expect(s.state.player.lane).toBe(LANES.start);
    s.handle('pause');
    s.handle('right');
    s.update(0.2);
    expect(s.state.tick).toBe(6);
    s.handle('pause');
    s.update(0.1);
    expect(s.state.player.lane).toBe(LANES.start);
    expect(s.state.tick).toBe(12);
  });
  it('restart: same course without a seed source, a new course with one', () => {
    const play = (s: Session) => {
      s.start();
      while (!s.state.over) s.update(0.25);
      s.update(1); // past the restart delay
      s.restart();
      return s.state.seed;
    };
    expect(play(new Session(5))).toBe(5);
    let next = 100;
    const s = new Session(5, {}, () => (next += 1));
    expect(play(s)).toBe(101);
    expect(play(s)).toBe(102);
    expect(s.phase).toBe('running');
  });
  it('replays a run to exactly the same state', () => {
    const s = new Session(99);
    s.start();
    const actions = ['left', 'jump', 'right', 'slide', 'right', 'jump', 'slide', 'left'] as const;
    const rng = createRng(3);
    for (let i = 0; i < 900; i += 1) {
      if (i % 37 === 0) s.handle(actions[(i / 37) % actions.length]!);
      s.update(0.008 + rng() * 0.03);
    }
    expect(runReplay(s.recorder.export(s.state))).toEqual(s.state);
  });
});
