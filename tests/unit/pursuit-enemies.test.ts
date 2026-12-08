import { describe, expect, it } from 'vitest';
import { SPRITE_KEYS, SPRITES } from '../../src/config/assets';
import { BULLET, ENEMIES } from '../../src/config/enemies';
import { OBSTACLES } from '../../src/config/obstacles';
import { PURSUIT } from '../../src/config/pursuit';
import { SIMULATION } from '../../src/config/simulation';
import { createPursuit, isCaught, pursuitLevel, pushBack, registerHit, updatePursuit } from '../../src/core/pursuit';
import { stepSimulation } from '../../src/core/simulation';
import { createState } from '../../src/core/state';
import { buildAdapter, buildDefaultManifest, spriteFileName } from '../../src/engine-adapter/genesis-adapter';
import { findBulletHit, findEnemyHit } from '../../src/entities/collision';
import { createPlayer } from '../../src/entities/player';
import { createBulletPool, createEnemyPool, spawnEnemy, updateEnemies } from '../../src/world/enemies';
import { createStubStore } from '../../src/assets/store';
import { DrawList } from '../../src/render/draw-list';

const dt = SIMULATION.step;

describe('pursuit gauge', () => {
  it('a hit brings the agents closer, then protects for a moment', () => {
    const p = createPursuit();
    expect(p.gauge).toBe(PURSUIT.start);
    expect(registerHit(p, 25, 'obstacle.barrier')).toBe(true);
    expect(p.gauge).toBe(PURSUIT.start + 25 * PURSUIT.penaltyScale);
    expect(registerHit(p, 25, 'obstacle.barrier')).toBe(false);
    for (let t = 0; t < PURSUIT.hitInvulnerable + 0.05; t += dt) updatePursuit(p, dt);
    expect(registerHit(p, 25, 'enemy.agent')).toBe(true);
    expect(p.hits).toBe(2);
    expect(p.lastHit).toBe('enemy.agent');
  });
  it('falls only after a calm period, never below 0, and catches at the maximum', () => {
    const p = createPursuit();
    registerHit(p, 10, 'x');
    const after = p.gauge;
    for (let t = 0; t < PURSUIT.decayDelay - 0.1; t += dt) updatePursuit(p, dt);
    expect(p.gauge).toBe(after);
    for (let t = 0; t < 60; t += dt) updatePursuit(p, dt);
    expect(p.gauge).toBe(0);
    p.gauge = PURSUIT.max - 1;
    p.invulnerable = 0;
    registerHit(p, 50, 'x');
    expect(p.gauge).toBe(PURSUIT.max);
    expect(isCaught(p)).toBe(true);
    pushBack(p, 30);
    expect(p.gauge).toBe(PURSUIT.max - 30);
  });
  it('is filled in two or three hits from the start (fast pursuit)', () => {
    const p = createPursuit();
    let hits = 0;
    while (!isCaught(p) && hits < 10) {
      p.invulnerable = 0;
      registerHit(p, 25, 'obstacle.barrier'); // typical penalty
      hits += 1;
    }
    expect(hits >= 2 && hits <= 3).toBe(true);
  });
  it('has the three levels of the thresholds', () => {
    expect([0, PURSUIT.warning, PURSUIT.danger].map(pursuitLevel)).toEqual(['calm', 'warning', 'danger']);
  });
  it('a hit in a run slows the player and ends the run when the gauge is full', () => {
    const s = createState(1);
    Object.assign(s.obstacles[0]!, { active: true, kind: 'barrier', lane: 1, z: 0.4, hit: false });
    s.pursuit.gauge = PURSUIT.max - 10;
    stepSimulation(s, []);
    stepSimulation(s, []);
    expect(s.over).toBe(true);
    expect(s.endCause).toBe('caught');
    const t = createState(1);
    Object.assign(t.obstacles[0]!, { active: true, kind: 'cone', lane: 1, z: 0.4, hit: false });
    stepSimulation(t, []);
    stepSimulation(t, []);
    expect(t.pursuit.hits).toBe(1);
    expect(t.speed).toBeLessThan(11);
    expect(t.over).toBe(false);
  });
});

describe('enemies', () => {
  it('agents run towards the player; gunners shoot only in range; shots fly towards the player', () => {
    const enemies = createEnemyPool();
    const bullets = createBulletPool();
    spawnEnemy(enemies, 'agent', 0, 50);
    spawnEnemy(enemies, 'gunner', 2, 80);
    for (let t = 0; t < 1; t += dt) updateEnemies(enemies, bullets, 0, dt);
    expect(enemies[0]!.z).toBeLessThan(50 - ENEMIES.agent.approachSpeed * 0.95);
    expect(enemies[1]!.z).toBe(80);
    expect(bullets.some((b) => b.active)).toBe(false); // 80 is beyond fireRange
    for (let t = 0; t < 1; t += dt) updateEnemies(enemies, bullets, 60, dt);
    const shots = bullets.filter((b) => b.active);
    expect(shots.length).toBeGreaterThan(0);
    expect(shots.every((b) => b.lane === 2 && b.z < 80)).toBe(true);
  });
  it('a drone is passed by sliding; a shot by sliding, jumping or changing lane', () => {
    const enemies = createEnemyPool();
    spawnEnemy(enemies, 'drone', 1, 10);
    const p = createPlayer();
    expect(findEnemyHit(p, enemies, 10)?.kind).toBe('drone');
    p.slide = 0.5;
    expect(findEnemyHit(p, enemies, 10)).toBe(null);
    const bullets = createBulletPool();
    Object.assign(bullets[0]!, { active: true, lane: 1, z: 10 });
    const q = createPlayer();
    expect(findBulletHit(q, bullets, 10) !== null).toBe(true);
    q.slide = 0.5;
    expect(findBulletHit(q, bullets, 10)).toBe(null);
    const r = createPlayer();
    r.y = 1.4; r.vy = 1;
    expect(findBulletHit(r, bullets, 10)).toBe(null);
    const side = createPlayer();
    side.x = 0; side.lane = 0;
    expect(findBulletHit(side, bullets, 10)).toBe(null);
    expect(BULLET.bottom).toBeGreaterThan(0.8);
  });
  it('every enemy kind appears in a long run', () => {
    const s = createState(31);
    const seen = new Set<string>();
    for (let i = 0; i < 60 * 240 && s.distance < 4000; i += 1) {
      s.pursuit.gauge = 0; // never caught
      stepSimulation(s, []);
      for (const e of s.enemies) if (e.active) seen.add(e.kind);
    }
    expect([...seen].sort()).toEqual(Object.keys(ENEMIES).sort());
  });
});

describe('graphics contract (GENESIS Engine)', () => {
  it('every obstacle, enemy and shot uses a sprite key of the catalog', () => {
    for (const d of [...Object.values(OBSTACLES), ...Object.values(ENEMIES), BULLET]) expect(d.sprite in SPRITES).toBe(true);
  });
  it('file names are stable, lower case, unique and GitHub Pages safe', () => {
    const names = SPRITE_KEYS.map(spriteFileName);
    expect(new Set(names).size).toBe(names.length);
    for (const n of names) expect(/^[a-z0-9_]+\.png$/.test(n)).toBe(true);
    expect(spriteFileName('obstacle.barrier')).toBe('obstacle_barrier.png');
  });
  it('the adapter and the default pack describe every sprite and color', () => {
    const adapter = buildAdapter();
    expect(adapter.sprites.map((s) => s.key)).toEqual(SPRITE_KEYS);
    expect(Object.keys(buildDefaultManifest().sprites)).toEqual(SPRITE_KEYS);
    expect(adapter.palette['road']).toBe('#221f33');
    for (const s of adapter.sprites) {
      for (const anim of Object.values(s.animations)) for (const f of anim.frames) expect(f).toBeLessThan(s.frames);
      expect(s.anchor.length).toBe(2);
    }
  });
  it('sprite entries keep a valid frame index', () => {
    const list = new DrawList();
    const asset = createStubStore().get('enemy.agent'); // 2 frames
    list.sprite(asset, 9, 0, 0, 10, 10);
    list.sprite(asset, -2, 0, 0, 10, 10);
    expect([list.shapes[0]!.p[4], list.shapes[1]!.p[4]]).toEqual([1, 0]);
  });
});
