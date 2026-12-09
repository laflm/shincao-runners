import { describe, expect, it } from 'vitest';
import { attackProtects, attackReadiness, triggerAttack } from '../../src/chains/attack';
import { POWERS } from '../../src/chains/powers';
import { chainStats, upgradeCost } from '../../src/chains/stats';
import { SPRITES } from '../../src/config/assets';
import { CHAIN_IDS, CHAINS, chainDef } from '../../src/config/chains';
import { OBSTACLES } from '../../src/config/obstacles';
import { PURSUIT } from '../../src/config/pursuit';
import { SIMULATION } from '../../src/config/simulation';
import { runReplay } from '../../src/core/replay';
import { Session } from '../../src/core/session';
import { stepSimulation } from '../../src/core/simulation';
import { createState, type GameState, type StateOptions } from '../../src/core/state';
import { autopilot } from '../../src/dev/autopilot';
import type { MoveAction } from '../../src/input/actions';
import { LOCALES } from '../../src/i18n';
import { ECONOMY } from '../../src/config/economy';
import { defaultProfile, parseProfile, upgradeChain } from '../../src/profile/local-profile';
import { spawnEnemy } from '../../src/world/enemies';

const dt = SIMULATION.step;
/** Empty road with one chain equipped. */
const road = (options: StateOptions): GameState => createState(1, { obstacles: false, ...options });
const run = (s: GameState, seconds: number, actions: MoveAction[] = []) => {
  for (let i = 0; i < Math.round(seconds / dt); i += 1) stepSimulation(s, i === 0 ? actions : []);
};
const place = (s: GameState, kind: keyof typeof OBSTACLES, lane: number, ahead: number) =>
  Object.assign(s.obstacles[0]!, { active: true, kind, lane, z: s.distance + ahead, hit: false });

describe('chain table and upgrades', () => {
  it('has the three demo chains: simple projectile, obstacle breaker, invincible dash', () => {
    expect(chainDef('spark').attack).toBe('projectile');
    expect(chainDef('spark').destroysObstacles).toBe(false);
    expect(chainDef('breaker').destroysObstacles).toBe(true);
    expect(chainDef('phantom').attack).toBe('dash');
    // The three demo chains feel different (more chains can be added freely).
    const s = (['spark', 'breaker', 'phantom'] as const).map((id) => chainStats(id, 1));
    expect(new Set(s.map((x) => x.cooldown)).size).toBe(3);
    expect(new Set(s.map((x) => x.range)).size).toBe(3);
  });
  it('levels improve the stats along the declared curve, up to the maximum level', () => {
    for (const id of CHAIN_IDS) {
      const def = chainDef(id);
      const one = chainStats(id, 1);
      const top = chainStats(id, def.maxLevel);
      expect(top.range).toBeGreaterThan(one.range);
      expect(top.cooldown).toBeLessThan(one.cooldown);
      expect(chainStats(id, def.maxLevel + 5)).toEqual(top);
      expect(upgradeCost(id, def.maxLevel)).toBe(null);
      expect(def.upgradeCosts.length).toBe(def.maxLevel - 1);
    }
    expect(chainStats('spark', 2).power).toBeCloseTo(1.25, 6);
  });
  it('upgrading spends coins, refuses without enough coins and at the maximum', () => {
    const p = defaultProfile();
    p.coins = 250;
    expect(upgradeChain(p, 'spark')).toBe('ok');
    expect(p.levels.spark).toBe(2);
    expect(p.coins).toBe(50);
    expect(upgradeChain(p, 'spark')).toBe('coins');
    p.coins = 1e6;
    while (upgradeChain(p, 'spark') === 'ok') { /* to the top */ }
    expect(p.levels.spark).toBe(CHAINS.spark.maxLevel);
    expect(upgradeChain(p, 'spark')).toBe('max');
  });
  it('a broken or partial save falls back to safe values', () => {
    expect(parseProfile('not json').equipped).toBe('spark');
    // Current format: an owned chain can stay equipped; bad levels fall back to 1.
    const p = parseProfile(JSON.stringify({ version: 2, coins: 12, equipped: 'phantom', owned: { chains: ['phantom'] }, levels: { breaker: 3, spark: -2 } }));
    expect([p.coins, p.equipped, p.levels.breaker, p.levels.spark]).toEqual([12, 'phantom', 3, 1]);
    // A chain that is not owned cannot stay equipped.
    expect(parseProfile(JSON.stringify({ version: 2, equipped: 'breaker' })).equipped).toBe('spark');
    expect(parseProfile(JSON.stringify({ version: 2, equipped: 'unknown' })).equipped).toBe('spark');
    // Saves from before step 6 used test coins: money, levels and purchases start over.
    const old = parseProfile(JSON.stringify({ coins: 4200, equipped: 'phantom', levels: { breaker: 3 } }));
    expect([old.coins, old.equipped, old.levels.breaker, old.owned.chains]).toEqual([ECONOMY.startCoins, 'spark', 1, ['spark']]);
  });
  it('every chain has its pictures, its name in 5 languages and a registered attack', () => {
    for (const id of CHAIN_IDS) {
      const def = chainDef(id);
      expect(def.icon in SPRITES).toBe(true);
      if (def.attack === 'projectile') expect(def.projectileSprite !== null && def.projectileSprite in SPRITES).toBe(true);
      for (const messages of Object.values(LOCALES)) expect(`chain_${id}` in messages).toBe(true);
      expect(def.attack in POWERS).toBe(true);
    }
  });
});

describe('projectile attack', () => {
  it('fires a shot that knocks out an agent ahead and pushes the pursuit back', () => {
    const s = road({ chain: 'spark' });
    s.pursuit.gauge = 60;
    spawnEnemy(s.enemies, 'agent', 1, 20);
    run(s, 1.2, ['attack']);
    expect(s.stats.defeated).toBe(1);
    expect(s.enemies[0]!.defeated).toBe(true);
    expect(s.pursuit.gauge).toBeLessThan(60 - PURSUIT.pushBackEnemyHit + 0.01);
    expect(s.pursuit.hits).toBe(0);
  });
  it('has no ammunition: only the cooldown limits it', () => {
    const s = road({ chain: 'spark' });
    expect(triggerAttack(s)).toBe(true);
    expect(triggerAttack(s)).toBe(false);
    expect(attackReadiness(s)).toBe(0);
    run(s, chainStats('spark', 1).cooldown + 0.05);
    expect(attackReadiness(s)).toBe(1);
    expect(triggerAttack(s)).toBe(true);
    expect(s.stats.attacks).toBe(2);
  });
  it('stops at its range', () => {
    const s = road({ chain: 'spark' });
    spawnEnemy(s.enemies, 'gunner', 1, chainStats('spark', 1).range + 15);
    s.enemies[0]!.cooldown = 99; // does not shoot back
    run(s, 1.5, ['attack']);
    expect(s.shots.some((x) => x.active)).toBe(false);
    expect(s.stats.defeated).toBe(0);
  });
  it('a front shield blocks the Spark shot but not the Breaker shot', () => {
    const a = road({ chain: 'spark', chainLevel: 5 });
    spawnEnemy(a.enemies, 'shield', 1, 18);
    run(a, 1, ['attack']);
    expect(a.enemies[0]!.hp).toBe(3);
    const b = road({ chain: 'breaker' });
    spawnEnemy(b.enemies, 'shield', 1, 18);
    run(b, 1, ['attack']);
    expect(b.enemies[0]!.hp).toBe(1); // power 2 out of 3
    // Second shot once the cooldown is over (the agent is put back ahead).
    b.enemies[0]!.active = false; // out of the way while the chain recharges
    run(b, chainStats('breaker', 1).cooldown);
    Object.assign(b.enemies[0]!, { active: true, z: b.distance + 18 });
    run(b, 1, ['attack']);
    expect(b.enemies[0]!.defeated).toBe(true);
  });
  it('Spark flies over barriers but stops on a car; Breaker destroys both', () => {
    const a = road({ chain: 'spark' });
    place(a, 'van', 1, 15);
    run(a, 0.3, ['attack']);
    expect(a.obstacles[0]!.active).toBe(true);
    expect(a.shots.some((x) => x.active)).toBe(false);
    for (const kind of ['van', 'barrier'] as const) {
      const b = road({ chain: 'breaker' });
      place(b, kind, 1, 12);
      run(b, 0.6, ['attack']);
      expect(b.obstacles[0]!.active).toBe(false);
      expect(b.stats.destroyed).toBe(1);
    }
  });
  it('shoots in the lane the player is in', () => {
    const s = road({ chain: 'spark' });
    spawnEnemy(s.enemies, 'agent', 0, 20);
    run(s, 0.4, ['left']);
    run(s, 1.2, ['attack']);
    expect(s.stats.defeated).toBe(1);
  });
});

describe('dash attack', () => {
  it('rushes forward invincible through a car, knocks out agents, then ends', () => {
    const s = road({ chain: 'phantom' });
    place(s, 'van', 1, 4);
    spawnEnemy(s.enemies, 'agent', 1, 8);
    const before = s.distance;
    triggerAttack(s);
    expect(attackProtects(s)).toBe(true);
    run(s, chainStats('phantom', 1).duration);
    expect(s.pursuit.hits).toBe(0);
    expect(s.stats.defeated).toBe(1);
    expect(s.distance - before).toBeGreaterThan(chainStats('phantom', 1).range);
    run(s, 0.4);
    expect(s.attack.dash).toBe(0);
    expect(attackProtects(s)).toBe(false);
  });
  it('without a dash the same car is a hit', () => {
    const s = road({ chain: 'phantom' });
    place(s, 'van', 1, 4);
    run(s, 0.8);
    expect(s.pursuit.hits).toBe(1);
  });
  it('a higher level dashes further and longer', () => {
    const one = chainStats('phantom', 1);
    const five = chainStats('phantom', 5);
    expect(five.range).toBeGreaterThan(one.range);
    expect(five.duration).toBeGreaterThan(one.duration);
  });
});

describe('cars drive at the player', () => {
  it('a car moves towards the player on its own', () => {
    const s = road({});
    place(s, 'van', 0, 60);
    const z = s.obstacles[0]!.z;
    run(s, 1);
    expect(s.obstacles[0]!.z).toBeCloseTo(z - OBSTACLES.van.approachSpeed, 1);
    expect(OBSTACLES.van.approachSpeed).toBeGreaterThan(5);
  });
});

describe('runs with attacks', () => {
  it('replays a run with attacks to exactly the same state', () => {
    const s = new Session(77, { chain: 'breaker' });
    s.start();
    for (let i = 0; i < 2400 && !s.state.over; i += 1) {
      const a = autopilot(s.state, true);
      if (a) s.handle(a);
      s.update(1 / 60);
    }
    expect(s.state.stats.attacks).toBeGreaterThanOrEqual(2);
    expect(runReplay(s.recorder.export(s.state))).toEqual(s.state);
  });
  it('the bot using each chain gets through 2500 m without a hit and uses its attack', () => {
    for (const chain of CHAIN_IDS) {
      for (const seed of [11, 22, 33]) {
        const s = createState(seed, { chain });
        while (s.distance < 2500 && !s.over) {
          const a = autopilot(s, true);
          stepSimulation(s, a ? [a] : []);
        }
        expect(s.pursuit.hits === 0 ? 'ok' : `${chain} seed ${seed}: hit ${s.pursuit.lastHit} at ${Math.round(s.distance)} m`).toBe('ok');
        expect(s.stats.attacks).toBeGreaterThanOrEqual(2);
        if (chain === 'breaker') expect(s.stats.destroyed).toBeGreaterThan(0);
        if (chainDef(chain).attack === 'projectile') expect(s.stats.defeated + s.stats.destroyed).toBeGreaterThan(0);
      }
    }
  });
});
