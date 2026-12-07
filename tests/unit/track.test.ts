import { describe, expect, it } from 'vitest';
import { LANES } from '../../src/config/lanes';
import { obstacleDef } from '../../src/config/obstacles';
import { TRACK } from '../../src/config/track';
import { stepSimulation } from '../../src/core/simulation';
import { createState, type GameState } from '../../src/core/state';
import { autopilot } from '../../src/dev/autopilot';
import { findObstacleHit } from '../../src/entities/collision';
import { applyPlayerAction, createPlayer, updatePlayer } from '../../src/entities/player';
import type { MoveAction } from '../../src/input/actions';
import { createBulletPool, createEnemyPool, updateEnemies } from '../../src/world/enemies';
import { createObstaclePool, createTrack, updateTrack, type Obstacle } from '../../src/world/track';

const findCollision = (p: Parameters<typeof findObstacleHit>[0], pool: Obstacle[], d: number) => findObstacleHit(p, pool, d)?.kind ?? null;

const layout = (s: GameState) =>
  [...s.obstacles, ...s.enemies].filter((o) => o.active).map((o) => `${o.kind}@${o.lane}:${o.z.toFixed(3)}`).sort();

/** Runs a whole course and returns every obstacle row ever created. */
function collectRows(seed: number, distance: number) {
  const track = createTrack(seed, true);
  const pool = createObstaclePool();
  const enemies = createEnemyPool();
  const bullets = createBulletPool();
  const rows = new Map<number, Set<number>>();
  for (let d = 0; d < distance; d += 0.5) {
    updateTrack(track, pool, enemies, d);
    updateEnemies(enemies, bullets, d, 0); // recycling only: enemies stay where they spawned
    for (const o of [...pool, ...enemies]) if (o.active) (rows.get(o.z) ?? rows.set(o.z, new Set()).get(o.z)!).add(o.lane);
  }
  return [...rows.entries()].sort((x, y) => x[0] - y[0]);
}

describe('course generation', () => {
  it('gives the same course for the same seed and another one for another seed', () => {
    expect(layout(createState(2026))).toEqual(layout(createState(2026)));
    expect(layout(createState(2026)).join() === layout(createState(7)).join()).toBe(false);
  });
  it('keeps the start clear and leaves a reachable free lane in every row', () => {
    for (const seed of [1, 2, 3, 2026]) {
      const rows = collectRows(seed, 4000);
      expect(rows.length).toBeGreaterThan(100);
      expect(rows[0]![0]).toBeGreaterThanOrEqual(TRACK.safeStart);
      let reachable = new Set(Array.from({ length: LANES.count }, (_, i) => i));
      for (const [, lanes] of rows) {
        expect(lanes.size).toBeLessThan(LANES.count);
        const next = new Set<number>();
        for (const lane of reachable) for (const l of [lane - 1, lane, lane + 1]) if (l >= 0 && l < LANES.count && !lanes.has(l)) next.add(l);
        expect(next.size).toBeGreaterThan(0);
        reachable = next;
      }
    }
  });
  it('makes rows closer when the run goes on', () => {
    const rows = collectRows(5, 4000);
    const early = rows[3]![0] - rows[2]![0];
    const late = rows[rows.length - 2]![0] - rows[rows.length - 3]![0];
    expect(late).toBeGreaterThan(0);
    expect(early).toBeGreaterThan(0);
    expect(rows.filter(([z]) => z > 3000).length).toBeGreaterThan(rows.filter(([z]) => z < 1000).length);
  });
  it('never creates objects during the run (pool) and can be turned off', () => {
    const s = createState(9);
    const pool = s.obstacles;
    for (let i = 0; i < 6000 && !s.over; i += 1) stepSimulation(s, []);
    expect(s.obstacles).toBe(pool);
    expect(s.obstacles.length).toBe(TRACK.poolSize);
    const empty = createState(9, { obstacles: false });
    for (let i = 0; i < 3000; i += 1) stepSimulation(empty, []);
    expect(empty.over).toBe(false);
    expect(empty.obstacles.some((o) => o.active)).toBe(false);
  });
});

describe('collisions', () => {
  const at = (kind: 'barrier' | 'sign' | 'van', lane = 1) => {
    const pool = createObstaclePool();
    Object.assign(pool[0]!, { active: true, kind, lane, z: 10 });
    return pool;
  };
  it('a barrier is cleared by jumping, not by standing or sliding', () => {
    const p = createPlayer();
    expect(findCollision(p, at('barrier'), 10)).toBe('barrier');
    p.slide = 0.5;
    expect(findCollision(p, at('barrier'), 10)).toBe('barrier');
    p.slide = 0;
    p.y = 1.2;
    p.vy = 1;
    expect(findCollision(p, at('barrier'), 10)).toBe(null);
  });
  it('a sign is cleared by sliding, not by standing or jumping', () => {
    const p = createPlayer();
    expect(findCollision(p, at('sign'), 10)).toBe('sign');
    p.y = 1.5;
    p.vy = 1;
    expect(findCollision(p, at('sign'), 10)).toBe('sign');
    const q = createPlayer();
    q.slide = 0.5;
    expect(findCollision(q, at('sign'), 10)).toBe(null);
  });
  it('a van blocks its lane over its whole length, even at the top of a jump', () => {
    const p = createPlayer();
    p.y = 1.6;
    p.vy = 0.1;
    expect(findCollision(p, at('van'), 10.5)).toBe('van');
    expect(findCollision(createPlayer(), at('van'), 11)).toBe('van');
    expect(findCollision(createPlayer(), at('van'), 11.8)).toBe(null);
  });
  it('only hits in the same lane, and an obstacle ahead or behind does not count', () => {
    const p = createPlayer();
    expect(findCollision(p, at('van', 0), 10.5)).toBe(null);
    expect(findCollision(p, at('barrier'), 9)).toBe(null);
    expect(findCollision(p, at('barrier'), 11)).toBe(null);
  });
  it('touches a van in the next lane when changing lane beside it', () => {
    const p = createPlayer();
    applyPlayerAction(p, 'left');
    updatePlayer(p, 0.084); // 60% of the way from lane 1 to lane 0
    expect(findCollision(p, at('van', 0), 10.5)).toBe('van');
  });
});

describe('full runs', () => {
  it('a player who does nothing is caught by the System', () => {
    for (const seed of [1, 2, 3, 4, 5]) {
      const s = createState(seed);
      for (let i = 0; i < 60 * 60 && !s.over; i += 1) stepSimulation(s, []);
      expect(s.over).toBe(true);
      expect(s.endCause).toBe('caught');
      expect(s.pursuit.hits).toBeGreaterThan(1);
    }
  });
  it('the course can always be finished: a bot runs 3000 m on 8 seeds without a single hit', () => {
    for (let seed = 1; seed <= 8; seed += 1) {
      const s = createState(seed * 101);
      const actions: MoveAction[] = [];
      let jumps = 0, slides = 0, moves = 0;
      while (s.distance < 3000 && !s.over) {
        actions.length = 0;
        const a = autopilot(s);
        if (a) {
          actions.push(a);
          if (a === 'jump') jumps += 1; else if (a === 'slide') slides += 1; else moves += 1;
        }
        stepSimulation(s, actions);
      }
      const hit = s.pursuit.hits > 0 ? `seed ${seed * 101} hit ${s.pursuit.lastHit} at ${Math.round(s.distance)} m` : 'ok';
      expect(hit).toBe('ok');
      expect(jumps >= 5 && slides >= 5 && moves >= 4).toBe(true);
    }
  });
  it('obstacle kinds keep their rule: jump obstacles are low, slide obstacles are high, blocks are tall', () => {
    expect(obstacleDef('barrier').top).toBeLessThan(1.4);
    expect(obstacleDef('sign').bottom).toBeGreaterThan(0.85);
    expect(obstacleDef('van').top).toBeGreaterThan(1.9);
  });
});
