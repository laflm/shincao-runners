import { describe, expect, it } from 'vitest';
import { CHAIN_SETTINGS, chainDef } from '../../src/config/chains';
import { ECONOMY, SPECIAL_ITEMS } from '../../src/config/economy';
import { obstacleDef } from '../../src/config/obstacles';
import { BONUSES, PICKUP_SETTINGS, PICKUPS, pickupDef } from '../../src/config/pickups';
import { PURSUIT } from '../../src/config/pursuit';
import { REVIVE, type EndScreen } from '../../src/config/run-flow';
import { SIMULATION } from '../../src/config/simulation';
import { TUTORIAL } from '../../src/config/tutorial';
import { runReplay } from '../../src/core/replay';
import { Session } from '../../src/core/session';
import { stepSimulation } from '../../src/core/simulation';
import { createState, type GameState } from '../../src/core/state';
import { autopilot } from '../../src/dev/autopilot';
import { computeRewards } from '../../src/economy/rewards';
import { LOCALES } from '../../src/i18n';
import type { MoveAction } from '../../src/input/actions';
import { coinSpacingAt, createPickupPool } from '../../src/pickups/pickups';
import { SPEED } from '../../src/config/speed';
import { memoryBackend, SharedProfile } from '../../src/profile/shared-profile';
import { EndFlow, type EndScreensView, type ReviveOptions } from '../../src/run-flow/end-flow';
import { applyRevive } from '../../src/run-flow/revive';
import { buildAdapter } from '../../src/engine-adapter/genesis-adapter';
import { createEnemyPool } from '../../src/world/enemies';
import { createObstaclePool, createTrack, generateRow } from '../../src/world/track';

const dt = SIMULATION.step;
const run = (s: GameState, seconds: number, first: MoveAction[] = []) => {
  for (let i = 0; i < Math.round(seconds / dt); i += 1) stepSimulation(s, i === 0 ? first : []);
};
/** Road with hazards on but nothing generated: objects are placed by hand. */
function road(): GameState {
  const s = createState(3);
  for (const list of [s.obstacles, s.enemies, s.pickups]) for (const o of list) o.active = false;
  s.track.nextZ = 1e9;
  return s;
}
const putPickup = (s: GameState, kind: GameState['pickups'][number]['kind'], lane: number, ahead: number) => {
  const p = s.pickups.find((x) => !x.active)!;
  Object.assign(p, { active: true, kind, lane, z: s.distance + ahead, y: pickupDef(kind).height });
  return p;
};

describe('coins and bonuses on the road', () => {
  it('pickups never change the obstacles of a course (separate random stream)', () => {
    const rows = (withPickups: boolean) => {
      const track = createTrack(11, true);
      const pool = createObstaclePool();
      const enemies = createEnemyPool();
      const pickups = withPickups ? createPickupPool() : null;
      const out: string[] = [];
      for (let i = 0; i < 300; i += 1) {
        for (const o of pool) o.active = false;
        for (const e of enemies) e.active = false;
        if (pickups) for (const p of pickups) p.active = false;
        const z = track.nextZ;
        generateRow(track, pool, enemies, z, pickups);
        out.push([...pool, ...enemies].filter((o) => o.active).map((o) => `${o.kind}${o.lane}@${o.z.toFixed(2)}`).join());
      }
      return out;
    };
    expect(rows(true)).toEqual(rows(false));
  });
  it('coins lie between rows, or above what is jumped over / under what is slid under, never inside a block', () => {
    const s = createState(21);
    let coins = 0;
    let bonuses = 0;
    for (let i = 0; i < 60 * 120 && s.distance < 3000; i += 1) {
      s.pursuit.gauge = 0;
      stepSimulation(s, []);
      for (const p of s.pickups) {
        if (!p.active) continue;
        if (pickupDef(p.kind).bonus) bonuses += 1; else coins += 1;
        for (const o of s.obstacles) {
          if (!o.active || o.lane !== p.lane || obstacleDef(o.kind).approachSpeed > 0) continue;
          const def = obstacleDef(o.kind);
          const inside = p.z > o.z - 0.01 && p.z < o.z + def.length + 0.01;
          if (!inside) continue;
          // Inside an obstacle's span: only a coin above a jump obstacle or under a slide obstacle.
          expect(def.avoid === 'block').toBe(false);
          if (def.avoid === 'jump') expect(p.y).toBeGreaterThan(def.top);
          if (def.avoid === 'slide') expect(p.y).toBeLessThan(def.bottom);
        }
      }
    }
    expect(coins).toBeGreaterThan(100);
    expect(bonuses).toBeGreaterThan(0);
  });
  it('coins of a trail spread out as the game speeds up', () => {
    expect(coinSpacingAt(SPEED.start)).toBeGreaterThanOrEqual(PICKUP_SETTINGS.coinSpacing);
    if (PICKUP_SETTINGS.coinSpacingTime > 0) expect(coinSpacingAt(SPEED.max)).toBeGreaterThan(coinSpacingAt(SPEED.start));
  });
  it('coins above jump obstacles and under slide obstacles appear, and jumping / sliding picks them up', () => {
    if (PICKUP_SETTINGS.obstacleCoinChance <= 0) return;
    // They appear on the course.
    const s = createState(5);
    let above = 0;
    let under = 0;
    for (let i = 0; i < 60 * 120 && s.distance < 2500; i += 1) {
      s.pursuit.gauge = 0;
      stepSimulation(s, []);
      for (const p of s.pickups) {
        if (!p.active || pickupDef(p.kind).bonus) continue;
        if (p.y > PICKUPS.coin.height + 0.3) above += 1;
        if (p.y < PICKUPS.coin.height - 0.1) under += 1;
      }
    }
    expect(above > 0 && under > 0).toBe(true);
    // A coin high above the road is picked up when jumping...
    const j = road();
    putPickup(j, 'coin', 1, 4).y = PICKUPS.coin.height + 1;
    const before = j.stats.coins;
    run(j, 0.6, ['jump']);
    expect(j.stats.coins).toBeGreaterThan(before);
    // ...and a coin just above the road when sliding.
    const sl = road();
    putPickup(sl, 'coin', 1, 4).y = 0.3;
    run(sl, 0.6, ['slide']);
    expect(sl.stats.coins).toBeGreaterThan(0);
  });
  it('rare coin trails in every lane (same length, sometimes ended by bonuses) and trails running through obstacles', () => {
    let wide = 0;
    let wideItems = 0;
    let through = 0;
    for (const seed of [1, 2, 3, 4, 5, 6]) {
      const track = createTrack(seed, true);
      const pool = createObstaclePool();
      const enemies = createEnemyPool();
      const pickups = createPickupPool(4);
      while (track.nextZ < 4000) {
        for (const o of pool) o.active = false;
        for (const e of enemies) e.active = false;
        for (const p of pickups) p.active = false;
        const z = track.nextZ;
        generateRow(track, pool, enemies, 0, pickups);
        const coins = pickups.filter((p) => p.active && p.kind === 'coin');
        // Every lane has a trail at the same places: an every-lane trail.
        const trail = (lane: number) => coins.filter((c) => c.lane === lane && c.z > z && c.y === PICKUPS.coin.height && !pool.some((o) => o.active && o.lane === lane && o.z === z && c.z < z)).map((c) => c.z.toFixed(2)).sort().join();
        const lanes = [0, 1, 2].map(trail);
        if (lanes[0] && lanes.every((l) => l === lanes[0]) && lanes[0].split(',').length >= 1) {
          const items = pickups.filter((p) => p.active && pickupDef(p.kind).bonus);
          if (items.length === 3) wideItems += 1;
          wide += 1;
        }
        // A coin above / under an obstacle with coins before or after it in the same lane.
        for (const o of pool) {
          if (!o.active || o.z !== z) continue;
          const def = obstacleDef(o.kind);
          if (def.avoid === 'block') continue;
          const on = coins.some((c) => c.lane === o.lane && c.z === o.z && c.y !== PICKUPS.coin.height);
          const around = coins.some((c) => c.lane === o.lane && c.y === PICKUPS.coin.height && (c.z < o.z || c.z > o.z + def.length) && Math.abs(c.z - o.z) < 3 * PICKUP_SETTINGS.throughCoins * coinSpacingAt(SPEED.max));
          if (on && around) through += 1;
        }
      }
    }
    if (PICKUP_SETTINGS.allLanesTrailChance > 0) expect(wide).toBeGreaterThan(0);
    if (PICKUP_SETTINGS.allLanesTrailChance > 0 && PICKUP_SETTINGS.allLanesItemChance > 0) expect(wideItems).toBeGreaterThan(0);
    if (PICKUP_SETTINGS.throughTrailChance > 0) expect(through).toBeGreaterThan(0);
    console.log(`# coin patterns: ${wide} every-lane trails, ${wideItems} with bonuses, ${through} trails through obstacles`);
  });
  it('running through a coin picks it up; the doubler doubles it', () => {
    const s = road();
    putPickup(s, 'coin', 1, 3);
    const value = PICKUPS.coin.value;
    run(s, 0.5);
    expect(s.stats.coins).toBe(value);
    s.bonuses.doubler = BONUSES.doubler.duration;
    putPickup(s, 'coin', 1, 3);
    run(s, 0.5);
    expect(s.stats.coins).toBe(3 * value);
    // A coin in another lane is not picked up...
    putPickup(s, 'coin', 0, 3);
    run(s, 0.5);
    expect(s.stats.coins).toBe(3 * value);
  });
  it('the magnet picks up the coins of every lane', () => {
    const s = road();
    s.bonuses.magnet = BONUSES.magnet.duration;
    putPickup(s, 'coin', 0, 2);
    putPickup(s, 'coin', 2, 2);
    run(s, 0.3);
    expect(s.stats.coins).toBe(2 * PICKUPS.coin.value);
  });
  it('a bonus starts its timer, pushes the System back, and runs out', () => {
    const s = road();
    s.pursuit.gauge = 60;
    putPickup(s, 'magnet', 1, 2);
    run(s, 0.3);
    expect(s.bonuses.magnet).toBeGreaterThan(BONUSES.magnet.duration - 0.5);
    expect(s.stats.bonuses).toBe(1);
    expect(s.pursuit.gauge).toBeLessThanOrEqual(60 - PURSUIT.pushBackBonus + 0.01);
    run(s, BONUSES.magnet.duration);
    expect(s.bonuses.magnet).toBe(0);
  });
  it('the shield absorbs one hit: no penalty, no stumble; the next hit counts', () => {
    const s = road();
    s.bonuses.shield = BONUSES.shield.duration;
    Object.assign(s.obstacles[0]!, { active: true, kind: 'barrier', lane: 1, z: s.distance + 2, hit: false });
    const gauge = s.pursuit.gauge;
    run(s, 0.4);
    expect([s.pursuit.hits, s.pursuit.gauge, s.bonuses.shield]).toEqual([0, gauge, 0]);
    expect(s.pursuit.invulnerable).toBe(0);
    Object.assign(s.obstacles[1]!, { active: true, kind: 'barrier', lane: 1, z: s.distance + 2, hit: false });
    run(s, 0.4);
    expect(s.pursuit.hits).toBe(1);
  });
  it('every pickup and bonus has a sprite in the GENESIS adapter and a name in 5 languages', () => {
    const adapter = buildAdapter();
    const keys = new Set(adapter.sprites.map((x) => x.key));
    for (const kind of Object.keys(adapter.entities.pickups)) expect(keys.has(pickupDef(kind as 'coin').sprite)).toBe(true);
    for (const id of Object.keys(BONUSES)) for (const m of Object.values(LOCALES)) expect(`bonus_${id}` in m).toBe(true);
    expect(keys.has(SPECIAL_ITEMS.revive.icon)).toBe(true);
    expect(PICKUP_SETTINGS.poolSize).toBeGreaterThan(20);
  });
});

describe('guided first run', () => {
  const play = (s: GameState, until: (s: GameState) => boolean, attacks = true) => {
    for (let i = 0; i < 60 * 120 && !until(s); i += 1) {
      const a = autopilot(s, attacks);
      stepSimulation(s, a ? [a] : []);
    }
  };
  it('plays every step in order, then the normal course starts in the same run', () => {
    const s = createState(5, { tutorial: true });
    expect(s.track.enabled).toBe(false);
    const seen: string[] = [];
    play(s, (x) => {
      const step = x.tutorial!.active ? TUTORIAL.steps[x.tutorial!.step]!.id : null;
      if (step && seen[seen.length - 1] !== step) seen.push(step);
      return x.tutorial!.done;
    });
    expect(seen).toEqual(TUTORIAL.steps.map((x) => x.id));
    expect([s.tutorial!.done, s.tutorial!.repeats, s.pursuit.hits, s.track.enabled]).toEqual([true, 0, 0, true]);
    const rows = s.track.rows;
    play(s, (x) => x.distance > s.tutorial!.doneAt + 400);
    expect(s.track.rows).toBeGreaterThan(rows);
  });
  it('a step failed is played again, and nobody gets caught while learning', () => {
    const s = createState(5, { tutorial: true });
    for (let i = 0; i < 60 * 40; i += 1) stepSimulation(s, []); // does nothing at all
    expect(s.over).toBe(false);
    expect(s.pursuit.gauge).toBeLessThanOrEqual(TUTORIAL.maxGauge);
    expect(s.tutorial!.repeats).toBeGreaterThan(0);
    expect(s.tutorial!.step).toBe(0);
  });
  it('without hazards (empty road) or when turned off there is no tutorial', () => {
    expect(createState(5, { tutorial: true, obstacles: false }).tutorial).toBe(null);
    expect(createState(5).tutorial).toBe(null);
  });
});

describe('revive', () => {
  const caught = (): Session => {
    const session = new Session(8, {}, undefined, false);
    session.start();
    while (session.phase !== 'over') session.update(0.25);
    return session;
  };
  it('brings the player back once: gauge down, invincible, road ahead cleared', () => {
    const session = caught();
    const s = session.state;
    expect(session.revive()).toBe(true);
    expect([session.phase, s.over, s.revives]).toEqual(['running', false, 1]);
    expect(s.pursuit.gauge).toBeLessThanOrEqual(REVIVE.gaugeAfter);
    expect(s.pursuit.invulnerable).toBe(REVIVE.invulnerable);
    for (const o of s.obstacles) if (o.active) expect(o.z > s.distance + REVIVE.clearAhead - 0.01 || o.z + obstacleDef(o.kind).length < s.distance).toBe(true);
    while (session.phase !== 'over') session.update(0.25);
    expect(session.revive()).toBe(REVIVE.maxPerRun > 1);
    expect(applyRevive(session.state)).toBe(false);
  });
  it('a tap does not restart while the end screens decide', () => {
    const session = caught();
    session.update(1);
    session.primary();
    session.handle('jump');
    expect(session.phase).toBe('over');
  });
  it('a run with a revive replays to exactly the same state', () => {
    const session = caught();
    session.revive();
    for (let i = 0; i < 200; i += 1) {
      if (i % 30 === 0) session.handle(i % 60 === 0 ? 'left' : 'right');
      session.update(1 / 60);
    }
    expect(runReplay(session.recorder.export(session.state))).toEqual(session.state);
  });
});

describe('profile, shop and rewards (SharedProfile)', () => {
  it('a new profile owns only the starter chain and the free pieces, with the start coins', () => {
    const p = new SharedProfile(memoryBackend());
    expect(p.coins).toBe(ECONOMY.startCoins);
    expect(p.ownsChain(CHAIN_SETTINGS.starter)).toBe(true);
    expect(p.ownsChain('phantom')).toBe(false);
    expect(p.ownsItem('shoes', 'sneakers')).toBe(true);
    expect(p.ownsItem('shoes', 'boots')).toBe(false);
    expect(p.equip('phantom')).toBe(false);
    expect(p.data.progress).toEqual({ introSeen: false, tutorialDone: false, bestDistance: 0, bestScore: 0, runs: 0 });
  });
  it('buys chains, outfits and special items with the coins, and saves at once', () => {
    const backend = memoryBackend();
    const p = new SharedProfile(backend);
    p.spendAllCoins(); // whatever ECONOMY.startCoins is
    expect(p.buyChain('breaker')).toBe('coins');
    p.addCoins(chainDef('breaker').price + 300 + SPECIAL_ITEMS.revive.price);
    expect(p.buyChain('breaker')).toBe('ok');
    expect(p.buyChain('breaker')).toBe('owned');
    expect(p.equip('breaker')).toBe(true);
    expect(p.buyItem('shoes', 'boots')).toBe('ok');
    expect(p.buyItem('shoes', 'sneakers')).toBe('owned');
    expect(p.buySpecial('revive')).toBe('ok');
    expect(p.coins).toBe(0);
    const again = new SharedProfile(backend);
    expect([again.ownsChain('breaker'), again.data.equipped, again.ownsItem('shoes', 'boots'), again.itemCount('revive')]).toEqual([true, 'breaker', true, 1]);
    expect(again.useItem('revive')).toBe(true);
    expect(again.useItem('revive')).toBe(false);
    again.addCoins(77);
    expect([again.spendAllCoins(), again.coins]).toEqual([77, 0]);
  });
  it('rewards: score, distance bonus, record bonus after the first run, item at the set distance', () => {
    const p = new SharedProfile(memoryBackend());
    const s = createState(1);
    s.distance = 1234.6;
    s.stats.coins = 40;
    s.stats.defeated = 2;
    const first = computeRewards(s, p.data);
    expect(first.score).toBe(Math.floor(1234.6 * ECONOMY.score.perMeter + 40 * ECONOMY.score.perCoin + 2 * ECONOMY.score.perDefeat));
    expect(first.distanceBonus).toBe(12 * ECONOMY.distanceBonus.coins);
    expect([first.newRecord, first.item]).toEqual([false, null]);
    p.finishRun(first);
    expect([p.data.progress.bestDistance, p.data.progress.runs]).toEqual([1234, 1]);
    s.distance = ECONOMY.itemRewardDistance + 1;
    const second = computeRewards(s, p.data);
    expect([second.newRecord, second.recordBonus, second.item]).toEqual([true, ECONOMY.recordBonus, ECONOMY.itemReward]);
  });
});

describe('end screens (src/config/run-flow.ts)', () => {
  function setup(sequence: EndScreen[], coins = 0, items = 0) {
    const profile = new SharedProfile(memoryBackend());
    profile.spendAllCoins(); // whatever ECONOMY.startCoins is
    profile.addCoins(coins);
    for (let i = 0; i < items; i += 1) profile.data.inventory.revive += 1;
    const session = new Session(8, {}, undefined, false);
    const log: string[] = [];
    let answer: ((...a: never[]) => void) | null = null;
    let offered: ReviveOptions | null = null;
    const view: EndScreensView = {
      showContinue: (options, choose) => { log.push('continue'); offered = options; answer = choose as never; },
      showRewards: (_r, next) => { log.push('rewards'); answer = next as never; },
      showShopPrompt: (a) => { log.push('shopPrompt'); answer = a as never; },
      hide: () => {},
    };
    let shopOpened = 0;
    const flow = new EndFlow({ session, profile, view, sequence, openShop: (close) => { shopOpened += 1; close(); }, onMenu: () => log.push('menu') });
    const catchPlayer = () => {
      session.start();
      while (session.phase !== 'over') session.update(0.25);
      flow.onCaught();
    };
    return { profile, session, flow, log, catchPlayer, reply: (...a: unknown[]) => (answer as (...x: unknown[]) => void)(...a),
      offered: () => offered, shopOpened: () => shopOpened };
  }
  it('no way to revive: rewards → shop question → menu, coins of the run credited once', () => {
    const t = setup(['continue', 'rewards', 'shopPrompt']);
    t.catchPlayer();
    const picked = t.session.state.stats.coins;
    // Coins picked up during the run are credited at once: they can pay a revive.
    if (picked > 0) {
      expect(t.log).toEqual(['continue']);
      expect(t.offered()).toEqual({ items: 0, coins: picked });
      t.reply('decline');
      t.log.shift();
    }
    expect(t.log).toEqual(['rewards']);
    t.reply();
    expect(t.log).toEqual(['rewards', 'shopPrompt']);
    t.reply(true);
    expect(t.shopOpened()).toBe(1);
    expect(t.log).toEqual(['rewards', 'shopPrompt', 'menu']);
    expect(t.session.phase).toBe('ready');
    const r = t.flow.lastRewards;
    expect(r).toBe(null); // reset for the next run
    expect(t.profile.data.progress.runs).toBe(1);
    expect(t.profile.coins).toBe(picked + Math.floor(t.profile.data.progress.bestDistance / ECONOMY.distanceBonus.meters) * ECONOMY.distanceBonus.coins);
  });
  it('"Continue?" with an item: revives once, the item is used; caught again goes on to the rewards', () => {
    const t = setup(['continue', 'rewards', 'shopPrompt'], 0, 2);
    t.catchPlayer();
    expect(t.log).toEqual(['continue']);
    expect(t.offered()!.items).toBe(2);
    t.reply('item');
    expect([t.session.phase, t.profile.itemCount('revive')]).toEqual(['running', 1]);
    while (t.session.phase !== 'over') t.session.update(0.25);
    t.flow.onCaught();
    if (REVIVE.maxPerRun === 1) expect(t.log).toEqual(['continue', 'rewards']); // only one revive per run
    else expect(t.log).toEqual(['continue', 'continue']);
  });
  it('"Continue?" with the coins spends the whole balance', () => {
    const t = setup(['continue', 'rewards'], 345);
    t.catchPlayer();
    expect(t.offered()!.coins).toBe(345 + t.session.state.stats.coins);
    t.reply('coins');
    expect([t.session.phase, t.profile.coins]).toEqual(['running', 0]);
  });
  it('declining and reordered or removed screens follow the configuration', () => {
    const t = setup(['shopPrompt', 'continue'], 0, 1);
    t.catchPlayer();
    expect(t.log).toEqual(['shopPrompt']);
    t.reply(false);
    expect(t.log).toEqual(['shopPrompt', 'continue']);
    t.reply('decline');
    expect(t.log).toEqual(['shopPrompt', 'continue', 'menu']);
    const none = setup([]);
    none.catchPlayer();
    expect(none.log).toEqual([]);
    expect(none.profile.data.progress.runs).toBe(1); // rewards still given
  });
});

describe('vehicle upgrades in the shop', () => {
  it('raise the level of the stolen car (more fuel and boost) until the maximum', async () => {
    const { VEHICLES, vehicleStats, vehicleUpgradeCost } = await import('../../src/config/vehicles');
    const p = new SharedProfile(memoryBackend());
    p.spendAllCoins();
    expect(p.upgradeVehicle('car')).toBe('coins');
    p.addCoins(VEHICLES.car.upgradeCosts.reduce((a, b) => a + b, 0));
    while (p.upgradeVehicle('car') === 'ok') { /* to the top */ }
    expect([p.data.vehicleLevels.car, p.coins, vehicleUpgradeCost('car', p.data.vehicleLevels.car)]).toEqual([VEHICLES.car.maxLevel, 0, null]);
    expect(p.upgradeVehicle('car')).toBe('owned');
    const s = createState(1, { vehicleLevels: { ...p.data.vehicleLevels } });
    expect(s.car.levels.car).toBe(VEHICLES.car.maxLevel);
    expect(vehicleStats('car', VEHICLES.car.maxLevel).fuel).toBeGreaterThan(vehicleStats('car', 1).fuel);
  });
});
