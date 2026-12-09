// Game bots: drive the built game with real keyboard, touch and gamepad input.
// Usage: node tests/bots/run-bots.mjs <build folder>
import { createRequire } from 'node:module';
import { mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';

const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_PATH ?? 'playwright');
const root = resolve(process.argv[2] ?? 'dist');
const shots = resolve(process.env.SHOTS ?? 'dist-offline/screenshots');
await mkdir(shots, { recursive: true });

const { startServer } = await import('../../tools/static-server.mjs');
// Test packs: a modified pack (fixture) and the exported default pack (GENESIS templates).
const { server, url: origin } = await startServer(root, { '/testpack/': 'tests/bots/fixtures/testpack', '/defaultpack/': 'genesis/default-pack', '/defaultpack2k/': 'genesis/default-pack-2k', '/genesis/': 'genesis', '/fixtures/': 'tests/bots/fixtures' });
const base = `${origin}/?bot=1`;
// Input tests use an empty road so that a crash cannot interrupt them.
const INPUT = '&seed=2026&obstacles=0';

let failures = 0;
const check = (name, ok, detail = '') => {
  if (!ok) failures += 1;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `  (${detail})` : ''}`);
};

const browser = await chromium.launch();
// Most bots play with a test profile: intro and tutorial already done, character created,
// every chain and outfit owned, 5000 coins. `profile: null` = a brand new player (first launch).
const ALL_ITEMS = ['shoes.boots', 'pants.cargo', 'pants.shorts', 'shirt.hoodie', 'shirt.tank', 'accessory.cap', 'accessory.headphones', 'accessory.glasses'];
const testProfile = (extra = {}) => ({
  version: 2, coins: 5000, owned: { chains: ['spark', 'breaker', 'phantom'], items: ALL_ITEMS }, inventory: { revive: 0 },
  progress: { introSeen: true, tutorialDone: true, bestDistance: 0, bestScore: 0, runs: 0 }, appearance: { created: true }, ...extra,
});
const seedProfile = (profile) => {
  const key = 'shincao.profile.v1';
  if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify(profile));
};
async function open(options, init, query = INPUT) {
  const { profile = testProfile(), ...contextOptions } = options;
  const context = await browser.newContext(contextOptions);
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  if (profile) await page.addInitScript(seedProfile, profile);
  if (init) await page.addInitScript(init);
  await page.goto(base + query);
  await page.waitForFunction(() => window.__shincao);
  return { context, page, errors };
}
const snap = (page) => page.evaluate(() => window.__shincao.snapshot());
const wait = (page, ms) => page.waitForTimeout(ms);
const until = (page, expression) => page.waitForFunction(expression, null, { timeout: 3000 }).then(() => true, () => false);
const settle = (page, lane) => until(page, `window.__shincao.snapshot().player.x === ${lane}`);

// ---------- Mobile, touch ----------
{
  const { context, page, errors } = await open({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true, locale: 'fr-FR' });
  const cdp = await context.newCDPSession(page);
  const touch = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
  const swipe = async (dx, dy) => {
    await touch('touchStart', 195, 600);
    for (let i = 1; i <= 4; i += 1) await touch('touchMove', 195 + (dx * i) / 4, 600 + (dy * i) / 4);
    await touch('touchEnd');
  };
  await wait(page, 300);
  await page.screenshot({ path: `${shots}/1-start-mobile.png` });
  check('start screen waits', (await snap(page)).phase === 'ready' && (await snap(page)).tick === 0);

  for (const [code, text] of [['en', 'Tap the screen'], ['es', 'Toca la pantalla'], ['ko', '화면을'], ['ja', '画面を'], ['fr', 'Touche']]) {
    await page.tap(`button[data-locale="${code}"]`);
    const shown = await page.textContent('.ready .main');
    check(`language ${code} (button does not start the run)`, shown.includes(text) && (await snap(page)).phase === 'ready');
    if (code === 'ko' || code === 'ja') await page.screenshot({ path: `${shots}/lang-${code}.png` });
  }
  await page.tap('button[data-locale="es"]');
  await page.reload();
  await page.waitForFunction(() => window.__shincao);
  check('language is saved after reload', (await page.textContent('.ready .main')).includes('Toca'));
  await page.tap('button[data-locale="fr"]');

  await page.touchscreen.tap(195, 650);
  check('tap starts the run', await until(page, `window.__shincao.snapshot().phase === 'running'`));

  await swipe(-120, 0);
  check('swipe left changes lane', await settle(page, 0));
  await swipe(-120, 0);
  await wait(page, 250);
  check('cannot leave the road on the left', (await snap(page)).player.lane === 0);
  await swipe(120, 0);
  await settle(page, 1);
  await swipe(120, 0);
  check('swipe right twice reaches the right lane', await settle(page, 2));
  await swipe(0, -120);
  check('swipe up jumps', await until(page, `window.__shincao.snapshot().player.y > 0.8`));
  await page.screenshot({ path: `${shots}/2-jump.png` });
  check('player lands', await until(page, `window.__shincao.snapshot().player.y === 0`));
  await swipe(0, 120);
  check('swipe down slides', await until(page, `window.__shincao.snapshot().player.slide > 0`));
  await page.screenshot({ path: `${shots}/3-slide.png` });
  check('slide ends', await until(page, `window.__shincao.snapshot().player.slide === 0`));

  // Regression: a tap right after a fast swipe must still reach the button.
  for (let i = 0; i < 3; i += 1) {
    await swipe(0, 120);
    await page.tap('.hud-pause');
    check(`pause right after a swipe (${i + 1}/3)`, await until(page, `window.__shincao.snapshot().phase === 'paused'`));
    await page.tap('.resume');
    await until(page, `window.__shincao.snapshot().phase === 'running'`);
  }

  await page.tap('.hud-pause');
  const paused = await snap(page);
  await wait(page, 500);
  check('pause button freezes the game', paused.phase === 'paused' && (await snap(page)).tick === paused.tick);
  await page.screenshot({ path: `${shots}/4-pause.png` });
  await page.tap('.resume');
  check('resume button restarts', await until(page, `window.__shincao.snapshot().tick > ${paused.tick + 10}`));
  await page.evaluate(() => window.dispatchEvent(new Event('blur')));
  check('losing focus pauses', (await snap(page)).phase === 'paused');
  check('mobile: no console error', errors.length === 0, errors.join(' | '));
  await context.close();
}

// ---------- Desktop, AZERTY keyboard, long random run ----------
{
  const { context, page, errors } = await open({ viewport: { width: 1280, height: 800 }, locale: 'en-US' });
  await page.keyboard.press('z');
  check('a key starts the run', (await until(page, `window.__shincao.snapshot().phase === 'running'`)));
  await page.keyboard.press('q');
  check('Q goes left', await settle(page, 0));
  await page.keyboard.press('d');
  check('D goes right', await settle(page, 1));
  await page.keyboard.press('z');
  check('Z jumps', await until(page, `window.__shincao.snapshot().player.y > 0.5`));
  await until(page, `window.__shincao.snapshot().player.y === 0`);
  await page.keyboard.press('s');
  check('S slides', await until(page, `window.__shincao.snapshot().player.slide > 0`));
  await page.keyboard.press('m');
  check('M pauses', await until(page, `window.__shincao.snapshot().phase === 'paused'`));
  await page.keyboard.press('m');
  check('M resumes', await until(page, `window.__shincao.snapshot().phase === 'running'`));

  const seconds = Number(process.env.BOT_SECONDS ?? 45);
  const keys = ['q', 'd', 'z', 's', 'q', 'd'];
  let outside = 0;
  const end = Date.now() + seconds * 1000;
  for (let i = 0; Date.now() < end; i += 1) {
    await page.keyboard.press(keys[(i * 7 + (i >> 2)) % keys.length]);
    await wait(page, 40 + ((i * 53) % 260));
    const { player } = await snap(page);
    if (player.x < 0 || player.x > 2 || player.y < 0 || player.y > 1.7) outside += 1;
  }
  const final = await snap(page);
  check(`random bot ${seconds}s: player always in bounds`, outside === 0);
  check('random bot: distance and speed increased', final.distance > seconds * 8 && final.speed > 11, `${Math.round(final.distance)} m, ${final.speed.toFixed(1)} u/s`);
  await page.screenshot({ path: `${shots}/5-desktop.png` });

  // Replay inside the page versus live state, with the game frozen.
  await page.keyboard.press('m');
  const live = await snap(page);
  const replay = await page.evaluate(() => window.__shincao.replay());
  check('recorded inputs cover the run', replay.ticks === live.tick && replay.inputs.length > 50, `${replay.inputs.length} inputs`);
  const { writeFile } = await import('node:fs/promises');
  await writeFile(`${shots}/replay.json`, JSON.stringify({ replay, live }));

  await page.setViewportSize({ width: 844, height: 390 });
  await wait(page, 300);
  const box = await page.locator('#stage').boundingBox();
  check('landscape keeps a portrait stage', box.height <= 390 && box.width < box.height);
  check('desktop: no console error', errors.length === 0, errors.join(' | '));
  await context.close();
}

// ---------- Gamepad (simulated) ----------
{
  const { context, page, errors } = await open({ viewport: { width: 390, height: 844 } }, () => {
    window.__pad = { buttons: Array.from({ length: 17 }, () => ({ pressed: false })), axes: [0, 0] };
    navigator.getGamepads = () => [window.__pad];
  });
  const press = async (index) => {
    await page.evaluate((i) => { window.__pad.buttons[i].pressed = true; }, index);
    await wait(page, 80);
    await page.evaluate((i) => { window.__pad.buttons[i].pressed = false; }, index);
    await wait(page, 80);
  };
  await press(0);
  check('gamepad: button starts', (await snap(page)).phase === 'running');
  await press(14);
  check('gamepad: d-pad left', await settle(page, 0));
  await page.evaluate(() => { window.__pad.axes[0] = 0.9; });
  await wait(page, 300);
  check('gamepad: held stick moves one lane only', (await snap(page)).player.lane === 1);
  await page.evaluate(() => { window.__pad.axes[0] = 0; });
  await page.evaluate(() => { window.__pad.buttons[0].pressed = true; });
  check('gamepad: A jumps', await until(page, `window.__shincao.snapshot().player.y > 0.5`));
  await page.evaluate(() => { window.__pad.buttons[0].pressed = false; });
  await until(page, `window.__shincao.snapshot().player.y === 0`);
  await press(1);
  check('gamepad: B slides', (await snap(page)).player.slide > 0);
  await press(2);
  check('gamepad: X uses the chain attack', await until(page, 'window.__shincao.snapshot().stats.attacks === 1'));
  await press(9);
  check('gamepad: Start pauses', (await snap(page)).phase === 'paused');
  check('gamepad: no console error', errors.length === 0, errors.join(' | '));
  await context.close();
}

// ---------- Obstacles: course, crash, restart, autopilot ----------
const layout = (page) => page.evaluate(() => [...window.__shincao.snapshot().obstacles, ...window.__shincao.snapshot().enemies]
  .filter((o) => o.active).map((o) => `${o.kind}@${o.lane}:${o.z.toFixed(2)}`).sort().join());
{
  const mobile = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'fr-FR' };
  // Old end of run (a tap restarts at once): ?endflow=0. The end screens are tested further down.
  const { context, page, errors } = await open(mobile, null, '&seed=2026&endflow=0');
  const first = await layout(page);
  await page.reload();
  await page.waitForFunction(() => window.__shincao);
  check('same seed, same course after reload', first.length > 0 && first === await layout(page));
  await page.goto(base + '&seed=7&endflow=0');
  await page.waitForFunction(() => window.__shincao);
  check('another seed gives another course', first !== await layout(page));
  await page.goto(base + '&seed=2026&endflow=0');
  await page.waitForFunction(() => window.__shincao);

  // Doing nothing: each hit fills the pursuit gauge until the System catches the player.
  const startWidth = await page.evaluate(() => document.querySelector('.gauge-fill').style.width);
  await page.touchscreen.tap(195, 650);
  check('first hit raises the gauge', await page.waitForFunction(() => window.__shincao.snapshot().pursuit.hits >= 1, null, { timeout: 30000 }).then(() => true, () => false));
  const afterHit = await snap(page);
  await wait(page, 300);
  const hitWidth = await page.evaluate(() => document.querySelector('.gauge-fill').style.width);
  check('HUD gauge follows the hit', afterHit.pursuit.gauge > 30 && hitWidth !== startWidth, `${startWidth} -> ${hitWidth}`);
  await page.screenshot({ path: `${shots}/6-hit.png` });
  check('idle player is caught', await page.waitForFunction(() => window.__shincao.snapshot().phase === 'over', null, { timeout: 60000 }).then(() => true, () => false));
  const crashed = await snap(page);
  check('caught when the gauge is full, game frozen', crashed.endCause === 'caught' && crashed.pursuit.gauge >= 100 && crashed.over, `last hit: ${crashed.pursuit.lastHit}`);
  check('HUD shows the danger level', (await page.getAttribute('.gauge', 'data-level')) === 'danger');
  check('game over title in French', (await page.textContent('.over h1')).includes('System'));
  const shown = await page.textContent('.over .result');
  check('game over screen shows the distance', (await page.isVisible('.over')) && shown.includes(String(Math.floor(crashed.distance))), shown);
  await page.screenshot({ path: `${shots}/7-caught.png` });
  await page.touchscreen.tap(195, 650);
  check('a tap right after the crash does not restart', (await snap(page)).phase === 'over');
  await until(page, 'window.__shincao.canRestart()');
  await page.touchscreen.tap(195, 650);
  const again = await snap(page);
  check('tap restarts a new run on the same course, gauge reset', again.phase === 'running' && again.tick < 30 && !again.over && again.pursuit.hits === 0 && await layout(page) === first);
  check('obstacles: no console error', errors.length === 0, errors.join(' | '));
  await context.close();
}
{
  // Autopilot playing through the real keyboard input path.
  const { context, page, errors } = await open({ viewport: { width: 390, height: 844 }, locale: 'en-US' }, null, '&seed=4246');
  await page.evaluate(() => {
    const keys = { left: 'q', right: 'd', jump: 'z', slide: 's' };
    const loop = () => {
      const action = window.__shincao.autopilot();
      if (action) window.dispatchEvent(new KeyboardEvent('keydown', { key: keys[action] }));
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  });
  await page.keyboard.press('z');
  const seconds = Number(process.env.AUTO_SECONDS ?? 50);
  let seen = new Set();
  const end = Date.now() + seconds * 1000;
  let shot = false;
  while (Date.now() < end) {
    await wait(page, 500);
    const s = await snap(page);
    for (const o of [...s.obstacles, ...s.enemies]) if (o.active) seen.add(o.kind);
    if (s.bullets.some((b) => b.active)) seen.add('bullet');
    if (s.over) break;
    if (!shot && s.enemies.some((o) => o.active && o.z - s.distance > 3 && o.z - s.distance < 16)) {
      await page.screenshot({ path: `${shots}/8-enemies.png` });
      shot = true;
    }
  }
  const s = await snap(page);
  check(`autopilot with keyboard: ${seconds}s without a hit`, !s.over && s.pursuit.hits === 0, s.pursuit.hits ? `hit ${s.pursuit.lastHit} at ${Math.round(s.distance)} m` : `${Math.round(s.distance)} m`);
  check('clean running lowers the gauge', s.pursuit.gauge < 30, s.pursuit.gauge.toFixed(1));
  // Jump obstacles: barrier OR cone. Shots: a gunner often stands in a blocked lane of a control and is passed
  // before it fires, so its shot can be missing in a short run (gunner shots have their own unit tests).
  check('obstacles, enemies and shots appeared', ['sign', 'van', 'roadblock', 'parked', 'agent', 'gunner'].every((k) => seen.has(k)) && (seen.has('barrier') || seen.has('cone')), [...seen].join(' '));
  check('intense sequences: varied controls (walls among them) and rests came', s.track.controls >= 10 && s.track.walls >= 3 && s.track.rests >= 1, `${s.track.controls} controls, ${s.track.walls} walls, ${s.track.rests} rests`);
  const replay = await page.evaluate(() => window.__shincao.replay());
  const { writeFile } = await import('node:fs/promises');
  await page.keyboard.press('m');
  const live = await snap(page);
  const replay2 = await page.evaluate(() => window.__shincao.replay());
  await writeFile(`${shots}/replay-obstacles.json`, JSON.stringify({ replay: replay2, live }));
  check('autopilot run recorded', replay.inputs.length >= 5, `${replay.inputs.length} inputs`);
  check('autopilot: no console error', errors.length === 0, errors.join(' | '));
  await context.close();
}

// ---------- Every run is a new course (no ?seed=) ----------
{
  const { context, page, errors } = await open({ viewport: { width: 390, height: 844 } }, null, '&endflow=0');
  const seeds = [];
  const courses = [];
  for (let i = 0; i < 3; i += 1) {
    if (i > 0) { await page.reload(); await page.waitForFunction(() => window.__shincao); }
    seeds.push((await snap(page)).seed);
    courses.push(await layout(page));
  }
  // Only the first rows are visible at launch, and a control row (e.g. a row of signs) can look the same
  // for two seeds: three different seeds and at least two different starts are asked.
  check('each launch gives a new course', new Set(seeds).size === 3 && new Set(courses).size >= 2, seeds.join(' / '));
  await page.keyboard.press('z');
  await page.waitForFunction(() => window.__shincao.snapshot().phase === 'over', null, { timeout: 90000 });
  const before = await snap(page);
  await until(page, 'window.__shincao.canRestart()');
  await page.keyboard.press('z');
  const after = await snap(page);
  check('each restart gives a new course', after.phase === 'running' && after.seed !== before.seed && await layout(page) !== courses[2], `${before.seed} -> ${after.seed}`);
  check('random courses: no console error', errors.length === 0, errors.join(' | '));
  await context.close();
}

// ---------- Chains: screen, equip, upgrade, attack button, keyboard ----------
{
  const mobile = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'fr-FR' };
  const { context, page, errors } = await open(mobile);
  await page.tap('.open-chains');
  check('chains screen opens', await page.isVisible('.panel.chains'));
  check('demo chains listed', (await page.locator('.chain-card').count()) >= 3);
  const onTop = await page.evaluate(() => {
    // Every probe point must hit the chains screen, never the start screen behind it.
    const pts = [[0.5, 0.3], [0.5, 0.55], [0.5, 0.8], [0.2, 0.6]];
    return pts.every(([x, y]) => !!document.elementFromPoint(innerWidth * x, innerHeight * y)?.closest('.panel.chains'));
  });
  check('chains screen drawn above the start screen', onTop);
  const title = await page.locator('.panel.chains h1').boundingBox();
  await page.touchscreen.tap(title.x + title.width / 2, title.y + title.height / 2);
  check('a tap on the chains screen does not start the run', (await snap(page)).phase === 'ready');
  const coins0 = (await page.evaluate(() => window.__shincao.profile())).coins;
  await page.tap('.chain-card[data-chain="breaker"] .equip');
  const equipped = await snap(page);
  check('equip Breaker: the run will use it', equipped.attack.chain === 'breaker' && (await page.evaluate(() => window.__shincao.profile())).equipped === 'breaker');
  const before = await page.textContent('.chain-card[data-chain="breaker"] .chain-stats');
  check('upgrade shows values before → after', before.includes('→'), before.replace(/\s+/g, ' ').slice(0, 60));
  await page.screenshot({ path: `${shots}/10-chains.png` });
  await page.tap('.chain-card[data-chain="breaker"] .upgrade');
  const after = await page.evaluate(() => window.__shincao.profile());
  check('upgrade spends coins and raises the level', after.levels.breaker === 2 && after.coins === coins0 - 300, `${coins0} -> ${after.coins}`);
  check('equipped chain gets the new level', (await snap(page)).attack.level === 2);
  await page.reload();
  await page.waitForFunction(() => window.__shincao);
  const saved = await page.evaluate(() => window.__shincao.profile());
  check('chain choice and level are saved', saved.equipped === 'breaker' && saved.levels.breaker === 2);
  await page.tap('.open-chains');
  await page.tap('.chain-card[data-chain="spark"] .equip');
  await page.tap('.panel.chains .close');
  check('chains screen closes', !(await page.isVisible('.panel.chains')));

  await page.touchscreen.tap(195, 650);
  await until(page, `window.__shincao.snapshot().phase === 'running'`);
  await wait(page, 150); // the interface updates on the next frame
  check('attack button visible during the run', await page.isVisible('.attack'));
  await page.tap('.attack');
  await until(page, 'window.__shincao.snapshot().stats.attacks === 1');
  const fired = await snap(page);
  check('attack button fires the chain', fired.stats.attacks === 1 && fired.shots.some((s) => s.active) && fired.attack.cooldown > 0);
  await page.screenshot({ path: `${shots}/11-shot.png` });
  await page.tap('.attack');
  check('no second shot during the cooldown (no ammo, only cooldown)', (await snap(page)).stats.attacks === 1);
  check('cooldown shown on the button', ((await page.textContent('.attack-time')) ?? '').length > 0);
  await until(page, 'window.__shincao.snapshot().attack.cooldown === 0');
  await wait(page, 100); // the interface updates on the next frame
  check('cooldown text disappears once the chain is ready (never stuck on 0.0)', ((await page.textContent('.attack-time')) ?? '') === '' && (await page.getAttribute('.attack', 'data-ready')) === 'true');
  await page.keyboard.press('j');
  check('J key fires again after the cooldown', await until(page, 'window.__shincao.snapshot().stats.attacks === 2'));
  check('tap on the attack button is not read as a swipe', (await snap(page)).player.lane === 1 && (await snap(page)).player.y === 0);
  check('chains: no console error', errors.length === 0, errors.join(' | '));
  await context.close();
}
for (const chain of ['breaker', 'phantom']) {
  const { context, page, errors } = await open({ viewport: { width: 390, height: 844 } }, null, `&seed=909&chain=${chain}`);
  await page.evaluate(() => {
    const keys = { left: 'q', right: 'd', jump: 'z', slide: 's', attack: 'j' };
    const loop = () => {
      const action = window.__shincao.autopilot(true);
      if (action) window.dispatchEvent(new KeyboardEvent('keydown', { key: keys[action] }));
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  });
  await page.keyboard.press('z');
  let dashSeen = false, carMoved = false, shot = false;
  const end = Date.now() + Number(process.env.CHAIN_SECONDS ?? 30) * 1000;
  while (Date.now() < end) {
    const a = await snap(page);
    if (a.attack.dash > 0) {
      dashSeen = true;
      if (!shot) { await page.screenshot({ path: `${shots}/12-dash.png` }); shot = true; }
    }
    const van = a.obstacles.find((o) => o.active && o.kind === 'van' && o.z - a.distance > 10);
    if (van && !carMoved) {
      await wait(page, 200);
      const b = await snap(page);
      const same = b.obstacles.find((o) => o.active && o.kind === 'van' && o.lane === van.lane && Math.abs(o.z - van.z) < 5);
      if (same && same.z < van.z - 0.5) carMoved = true;
    }
    if (a.over) break;
    await wait(page, 100);
  }
  const s = await snap(page);
  check(`${chain}: bot with attacks runs without a hit`, !s.over && s.pursuit.hits === 0, `${Math.round(s.distance)} m, ${JSON.stringify(s.stats)}`);
  if (chain === 'breaker') check('breaker destroys obstacles in a real run', s.stats.destroyed > 0);
  if (chain === 'phantom') check('phantom dash used (invincible)', dashSeen && s.stats.attacks > 0);
  check(`${chain}: cars drive towards the player`, carMoved);
  check(`${chain}: no console error`, errors.length === 0, errors.join(' | '));
  await context.close();
}

// ---------- Side collisions, camera views, stolen car ----------
{
  const mobile = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'fr-FR' };
  const { context, page, errors } = await open(mobile, null, '&seed=4');
  const cam = () => page.evaluate(() => window.__shincao.camera());
  const c0 = await cam();
  const charShare = c0.playerScreenShare;
  check('run view: low camera, the character is at least a third of the screen', c0.blend === 0 && charShare >= 1 / 3, charShare.toFixed(3));
  await page.keyboard.press('z');
  await until(page, `window.__shincao.snapshot().phase === 'running'`);
  await page.keyboard.press('q');
  await settle(page, 0);
  const g0 = (await snap(page)).pursuit.gauge;
  await page.keyboard.press('q');
  await wait(page, 60);
  const bumped = await snap(page);
  check('edge bump: left in the left lane hits the side of the road', bumped.stats.bumps === 1 && bumped.player.lane === 0 && bumped.pursuit.gauge > g0, `${g0} -> ${bumped.pursuit.gauge}`);
  await page.keyboard.press('d');
  await settle(page, 1);
  // Steal bot: moves into the side of the first parked car it can reach.
  await page.evaluate(() => {
    const keys = { left: 'q', right: 'd', jump: 'z', slide: 's' };
    const loop = () => {
      const action = window.__shincao.autopilot(false, true);
      if (action) window.dispatchEvent(new KeyboardEvent('keydown', { key: keys[action] }));
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  });
  const stole = await page.waitForFunction(() => window.__shincao.snapshot().car.active, null, { timeout: 60000 }).then(() => true, () => false);
  check('a parked car touched from the side is stolen', stole && (await snap(page)).stats.steals === 1);
  await wait(page, 150);
  check('fuel gauge shown while driving', await page.isVisible('.fuel') && (await page.textContent('.fuel-label')) === 'Essence');
  const w1 = await page.evaluate(() => document.querySelector('.fuel-fill').style.width);
  await wait(page, 900);
  const driving = await snap(page);
  const w2 = await page.evaluate(() => document.querySelector('.fuel-fill').style.width);
  check('driving: speed boost and the fuel empties', driving.speed > 18 && parseFloat(w2) < parseFloat(w1), `${driving.speed.toFixed(1)} u/s, ${w1} -> ${w2}`);
  check('driving switches to the wide view', (await cam()).blend === 1);
  await page.screenshot({ path: `${shots}/17-driving-wide-view.png` });
  const ended = await page.waitForFunction(() => !window.__shincao.snapshot().car.active, null, { timeout: 15000 }).then(() => true, () => false);
  await wait(page, 900);
  const after = await snap(page);
  check('out of fuel (or wrecked): back on foot, back to the run view, gauge hidden', ended && !after.car.active && (await cam()).blend === 0 && !(await page.isVisible('.fuel')), JSON.stringify(after.stats));
  await page.screenshot({ path: `${shots}/18-run-view.png` });
  check('side collisions and car: no console error', errors.length === 0, errors.join(' | '));
  await context.close();
}

// ---------- Character: creation, customization, layers, saving ----------
{
  // Character not created yet (intro already seen): the creation screen opens at launch.
  const mobile = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'fr-FR', profile: testProfile({ appearance: { created: false } }) };
  const { context, page, errors } = await open(mobile);
  const look = () => page.evaluate(() => window.__shincao.profile().appearance);
  const preview = () => page.evaluate(() => document.querySelector('.preview-front').toDataURL());
  const px = (frame, x, y) => page.evaluate(([f, a, b]) => window.__shincao.characterPixel(f, a, b), [frame, x, y]);
  check('first launch opens the character creation', await page.isVisible('.panel.character') && (await page.textContent('.panel.character h1')).includes('Crée'));
  await page.touchscreen.tap(195, 300);
  await page.keyboard.press('z');
  check('creation screen: taps and keys do not start the run', (await snap(page)).phase === 'ready');
  await page.screenshot({ path: `${shots}/14-character.png` });

  // Every outfit layer can be changed, the preview follows live.
  const changes = [['hair', 'afro'], ['shoes', 'boots'], ['pants', 'cargo'], ['shirt', 'hoodie'], ['accessory', 'cap']];
  for (const [slot, expected] of changes) {
    const before = await preview();
    await page.tap(`[data-slot="${slot}"] .next`);
    await until(page, `window.__shincao.profile().appearance.items.${slot} === '${expected}'`);
    check(`change ${slot} → ${expected}, live preview updated`, (await look()).items[slot] === expected && (await preview()) !== before);
  }
  await page.tap('[data-slot="chain"] .next');
  check('chain row equips the next Shincao chain (worn chain = attack chain)', await until(page, `window.__shincao.profile().equipped === 'breaker' && window.__shincao.snapshot().attack.chain === 'breaker'`));
  // No body size choice and no top colour: only skin and hair colours are offered.
  check('no body size row and no top colour swatches', (await page.locator('[data-slot="body"]').count()) === 0
    && (await page.locator('[data-tint="shirt"]').count()) === 0 && (await page.locator('[data-tint="skin"]').count()) > 0);
  const torso = await px(0, 48, 64); // middle of the back, frame 0
  check('the hoodie keeps its own colour (navy, not tinted)', torso[2] > 70 && torso[0] < 70 && torso[3] === 255, torso.join(','));
  await page.tap('[data-tint="skin"][data-index="0"]');
  await until(page, 'window.__shincao.profile().appearance.tints.skin === 0');
  const order = (await page.evaluate(() => window.__shincao.characterStack())).map((e) => e.slot);
  const at = (slot) => order.indexOf(slot);
  check('layers drawn in the configured order: shoes < pants < t-shirt < chain < accessory',
    at('body') < at('shoes') && at('shoes') < at('pants') && at('pants') < at('shirt') && at('shirt') < at('chain') && at('chain') < at('accessory'), order.join(' > '));
  const capPixel = await px(0, 48, 6); // top of the head: cap drawn over the hair
  check('accessory layer is above the hair (cap colour on top of the head)', capPixel[0] > 200 && capPixel[1] < 80 && capPixel[2] > 50, capPixel.join(','));
  const boots = await px(0, 30, 140); // left boot, above where sneakers would be
  check('boots layer drawn (dark brown)', boots[3] === 255 && boots[0] < 90 && boots[0] > 40, boots.join(','));
  await page.screenshot({ path: `${shots}/15-character-edited.png` });
  const chosen = await look();
  await page.tap('.char-actions .done');
  check('validate closes the screen and marks the character as created', !(await page.isVisible('.panel.character')) && (await look()).created === true);

  await page.reload();
  await page.waitForFunction(() => window.__shincao);
  const saved = await look();
  check('appearance saved after reload, creation not shown again', !(await page.isVisible('.panel.character')) && JSON.stringify(saved) === JSON.stringify({ ...chosen, created: true }));
  await page.tap('.open-character');
  check('character screen opens from the start screen', await page.isVisible('.panel.character') && (await page.textContent('.panel.character h1')).includes('Personnage'));
  const randomBefore = await preview();
  await page.tap('.char-actions .random');
  await wait(page, 150);
  check('random look stays valid and keeps the created flag', (await look()).created === true && (await preview()) !== randomBefore);
  await page.tap('.char-actions .done');
  await page.tap('button[data-locale="ko"]');
  await page.tap('.open-character');
  check('character screen translated (Korean)', (await page.textContent('[data-slot="shirt"] .char-label')) === '티셔츠');
  await page.tap('.char-actions .done');
  await page.tap('button[data-locale="fr"]');

  await page.touchscreen.tap(195, 650);
  await until(page, `window.__shincao.snapshot().phase === 'running'`);
  await wait(page, 400);
  // Hair and accessory are optional: a random look may leave them empty, so count what the look really has.
  const runLook = await look();
  const expectedLayers = 8 + ['hair', 'accessory'].filter((s) => runLook.items[s] !== null && runLook.items[s] !== undefined).length;
  const stackLen = await page.evaluate(() => window.__shincao.characterStack().length);
  check('the run shows the composed character (one sprite for all layers)', stackLen === expectedLayers, `${stackLen} / ${expectedLayers}`);
  await page.keyboard.press('q');
  await wait(page, 60);
  await page.screenshot({ path: `${shots}/16-run-outfit.png` });
  check('character: no console error', errors.length === 0, errors.join(' | '));
  await context.close();
}


// ---------- Step 6: first launch, tutorial, coins, end screens, revive, rewards, shop ----------
const autoplayKeys = (page, attacks) => page.evaluate((useAttacks) => {
  const keys = { left: 'q', right: 'd', jump: 'z', slide: 's', attack: 'j' };
  window.__autoplay = true;
  const loop = () => {
    if (!window.__autoplay) return;
    const action = window.__shincao.autopilot(useAttacks);
    if (action) window.dispatchEvent(new KeyboardEvent('keydown', { key: keys[action] }));
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}, attacks);
const waitFor = (page, expression, timeout) => page.waitForFunction(expression, null, { timeout }).then(() => true, () => false);
{
  const mobile = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'fr-FR', profile: null };
  const { context, page, errors } = await open(mobile, null, '&seed=31');
  const profile = () => page.evaluate(() => window.__shincao.profile());
  const fresh = await profile();
  check('new player: no test coins, only the starter chain', fresh.coins === 0 && fresh.owned.chains.join() === 'spark' && fresh.equipped === 'spark');
  check('first launch shows the intro story (French)', await page.isVisible('.panel.intro') && (await page.textContent('.intro-text')).includes('Shincao'));
  await page.screenshot({ path: `${shots}/19-intro.png` });
  await page.touchscreen.tap(195, 300);
  check('intro: a tap outside the button does not start the run', (await snap(page)).phase === 'ready');
  for (let i = 0; i < 3; i += 1) await page.tap('.intro-next');
  check('last intro screen gives the starter chain', (await page.getAttribute('.panel.intro', 'data-slide')) === 'gift' && await page.isVisible('.intro-chain'));
  await page.screenshot({ path: `${shots}/20-intro-gift.png` });
  await page.tap('.intro-next');
  check('then the character creation opens', await page.isVisible('.panel.character') && !(await page.isVisible('.panel.intro')));
  // Only one pair of shoes owned (the free sneakers): no shoes row to cycle through.
  check('character screen: only owned pieces are offered', (await page.locator('[data-slot="shoes"]').count()) === 0
    && (await page.locator('[data-slot="hair"]').count()) === 1);
  await page.tap('.char-actions .done');
  check('intro seen is saved', (await profile()).progress.introSeen === true);
  check('start screen shows the balance', (await page.textContent('.ready-coins')).includes('0 pièces'));
  const tutorial = await snap(page);
  check('first run is the guided run (course off until the steps are done)', tutorial.tutorial !== null && tutorial.track.enabled === false);

  await page.touchscreen.tap(195, 650);
  check('tutorial: first prompt (move left) shown', await waitFor(page, `document.querySelector('.tutorial-prompt') && !document.querySelector('.tutorial-prompt').hidden && document.querySelector('.tutorial-prompt').textContent.includes('gauche')`, 8000));
  await page.screenshot({ path: `${shots}/21-tutorial.png` });
  await autoplayKeys(page, true);
  const prompts = new Set();
  const tutoEnd = Date.now() + 60000;
  while (Date.now() < tutoEnd) {
    const t = await page.evaluate(() => { const el = document.querySelector('.tutorial-prompt'); return el.hidden ? '' : el.textContent; });
    if (t) prompts.add(t);
    if ((await snap(page)).tutorial?.done) break;
    await wait(page, 120);
  }
  const afterTuto = await snap(page);
  check('tutorial: every step played by the bot (left, right, jump, slide, attack)', afterTuto.tutorial.done && afterTuto.tutorial.repeats === 0 && prompts.size >= 5, [...prompts].join(' | ').slice(0, 160));
  check('tutorial: then the normal course starts, finished flag saved', afterTuto.track.enabled && (await profile()).progress.tutorialDone);
  check('tutorial: "well done" message', await waitFor(page, `document.querySelector('.tutorial-prompt').textContent.includes('Bien joué')`, 3000));
  const gotCoins = await waitFor(page, `window.__shincao.snapshot().stats.coins >= 3`, 40000);
  check('coins are picked up during the run, HUD counter follows', gotCoins
    && await waitFor(page, `document.querySelector('.hud-coins').textContent.includes(String(window.__shincao.snapshot().stats.coins))`, 2000));
  await page.screenshot({ path: `${shots}/22-coins.png` });
  await page.evaluate(() => { window.__autoplay = false; });
  check('caught: the "Continue?" screen offers to spend all the coins', await waitFor(page, `window.__shincao.endScreen() === 'continue'`, 90000)
    && await page.isVisible('.revive-coins') && !(await page.isVisible('.revive-item')));
  const caught = await snap(page);
  const balance = (await profile()).coins;
  check('the coins picked up are already in the balance', balance === caught.stats.coins && balance > 0, `${balance}`);
  await page.screenshot({ path: `${shots}/23-continue.png` });
  await page.touchscreen.tap(195, 120);
  check('end screen: a tap elsewhere does not restart', (await snap(page)).phase === 'over' && (await page.evaluate(() => window.__shincao.endScreen())) === 'continue');
  await page.tap('.revive-coins');
  const revived = await snap(page);
  check('revive with all the coins: run goes on, balance spent, agents pushed away', revived.phase === 'running' && revived.revives === 1 && (await profile()).coins === 0 && revived.pursuit.gauge <= 40);
  check('caught again: no second revive, the rewards come', await waitFor(page, `window.__shincao.endScreen() === 'rewards'`, 90000));
  const rewards = await page.evaluate(() => window.__shincao.lastRewards());
  const shown = await page.textContent('.reward.score strong');
  check('rewards screen: score, distance and coins of the run', Number(shown) === rewards.score && rewards.distance > 100, `${rewards.score} pts, ${rewards.distance} m, ${rewards.coins} coins`);
  await page.screenshot({ path: `${shots}/24-rewards.png` });
  await page.tap('.end-actions .next');
  check('then "Go to the shop?"', (await page.evaluate(() => window.__shincao.endScreen())) === 'shopPrompt' && (await page.textContent('.end-screen h1')).includes('boutique'));
  await page.tap('.end-actions .yes');
  check('yes opens the shop', await page.isVisible('.panel.shop') && (await page.locator('.shop-card').count()) >= 3);
  await page.tap('.shop-tab[data-tab="outfits"]');
  await page.screenshot({ path: `${shots}/25-shop-outfits.png` });
  await page.tap('.panel.shop .close');
  const menu = await snap(page);
  const after = await profile();
  check('closing the shop goes back to the pre-run menu', menu.phase === 'ready' && menu.tick === 0 && await page.isVisible('.ready'));
  // Balance = coins picked up after the revive (the ones before paid for it) + distance bonus.
  const expected = rewards.coins - caught.stats.coins + rewards.distanceBonus;
  check('distance bonus credited, run counted, best distance saved', after.progress.runs === 1 && after.progress.bestDistance === rewards.distance && after.coins === expected, `${after.coins} / ${expected} coins`);
  check('next run is a normal run (no tutorial)', menu.tutorial === null && menu.track.enabled);
  check('step 6 first launch: no console error', errors.length === 0, errors.join(' | '));
  await context.close();
}
{
  // A player with coins: buys a chain (a run starts with it), an outfit and a revive item, then uses the item.
  const mobile = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'fr-FR',
    profile: testProfile({ coins: 2900, owned: { chains: ['spark'], items: [] } }) };
  const { context, page, errors } = await open(mobile, null, '&seed=77');
  const profile = () => page.evaluate(() => window.__shincao.profile());
  await page.tap('.open-chains');
  check('chains screen: a chain not owned shows its price, cannot be equipped', (await page.locator('.chain-card[data-chain="breaker"] .equip').count()) === 0
    && (await page.textContent('.chain-card[data-chain="breaker"] .buy')).includes('1500'));
  check('chains screen: a chain too expensive cannot be bought', await page.isDisabled('.chain-card[data-chain="phantom"] .buy'));
  await page.tap('.panel.chains .close');
  await page.tap('.open-shop');
  check('shop opens from the menu with the balance', await page.isVisible('.panel.shop') && (await page.textContent('.panel.shop .coins')).includes('2900'));
  await page.screenshot({ path: `${shots}/26-shop-chains.png` });
  await page.tap('.shop-tab[data-tab="outfits"]');
  await page.tap('.shop-card[data-id="shoes.boots"] .buy');
  const p1 = await profile();
  check('buying boots: coins spent, owned and worn at once', p1.coins === 2600 && p1.owned.items.includes('shoes.boots') && p1.appearance.items.shoes === 'boots');
  await page.tap('.shop-tab[data-tab="items"]');
  await page.tap('.shop-card[data-id="revive"] .buy');
  check('buying a revive item adds it to the inventory', (await profile()).inventory.revive === 1 && (await page.textContent('.shop-card[data-id="revive"] .shop-extra')).includes('1'));
  await page.tap('.shop-tab[data-tab="vehicles"]');
  await page.tap('.shop-card[data-id="car"] .buy');
  check('vehicle upgrade: car level 2 for the next runs (more fuel)', (await profile()).vehicleLevels.car === 2
    && (await snap(page)).car.levels.car === 2 && (await page.textContent('.shop-card[data-id="car"] .shop-extra')).includes('7s'));
  await page.tap('.shop-tab[data-tab="chains"]');
  await page.tap('.shop-card[data-id="breaker"] .buy');
  const started = await snap(page);
  const p2 = await profile();
  check('buying a chain equips it and starts a run with it at once', started.phase === 'running' && started.attack.chain === 'breaker' && p2.equipped === 'breaker' && !(await page.isVisible('.panel.shop')), `${p2.coins} coins`);
  check('chain purchase saved', p2.owned.chains.includes('breaker') && p2.coins === 2600 - 600 - 400 - 1500);
  check('caught: "Continue?" offers the revive item', await waitFor(page, `window.__shincao.endScreen() === 'continue'`, 90000) && await page.isVisible('.revive-item'));
  await page.tap('.revive-item');
  check('revive with the item: item used, run goes on', (await snap(page)).phase === 'running' && (await profile()).inventory.revive === 0);
  check('caught again: rewards (one revive per run)', await waitFor(page, `window.__shincao.endScreen() === 'rewards'`, 90000));
  await page.tap('.end-actions .next');
  await page.tap('.end-actions .no');
  check('"no" to the shop goes straight back to the menu', (await snap(page)).phase === 'ready' && !(await page.isVisible('.panel.shop')));
  check('step 6 shop: no console error', errors.length === 0, errors.join(' | '));
  await context.close();
}


// ---------- Multiplayer race (against bots) ----------
{
  const mobile = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'fr-FR', profile: testProfile({ coins: 0 }) };
  const { context, page, errors } = await open(mobile, null, '&raceseed=11');
  const race = () => page.evaluate(() => window.__shincao.race());
  await page.tap('.open-race');
  check('multiplayer: setup screen opens from the menu', await page.isVisible('.panel.race-setup') && (await page.textContent('.race-lanes')).includes('12'));
  await page.tap('.race-count-button[data-players="2"]');
  check('multiplayer: 2 players = 6 lanes', (await page.textContent('.race-lanes')).includes('6'));
  await page.screenshot({ path: `${shots}/27-race-setup.png` });
  await page.tap('.race-start');
  const r0 = await race();
  check('multiplayer: race starts with a countdown, 2 players, each in the middle of his band', r0.phase === 'countdown' && r0.players.length === 2
    && r0.players.map((p) => p.state.player.lane).join() === '1,4' && await page.isVisible('.race-countdown'));
  check('multiplayer: everyone starts on foot, main view', r0.players.every((p) => !p.state.car.active) && (await page.evaluate(() => window.__shincao.camera().blend)) === 0);
  check('multiplayer: then GO', await waitFor(page, `window.__shincao.race().phase === 'running'`, 6000));
  await page.evaluate(() => {
    const keys = { left: 'q', right: 'd', jump: 'z', slide: 's', attack: 'j' };
    window.__autoplay = true;
    const loop = () => {
      if (!window.__autoplay) return;
      const a = window.__shincao.raceAutopilot();
      if (a) window.dispatchEvent(new KeyboardEvent('keydown', { key: keys[a] }));
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  });
  await wait(page, 6000);
  const r1 = await race();
  check('multiplayer: both run at the race pace (nobody far ahead without mistakes)', r1.players[0].state.distance > 50 && Math.abs(r1.players[0].state.distance - r1.players[1].state.distance) < 40,
    r1.players.map((p) => Math.round(p.state.distance)).join(' / '));
  check('multiplayer: HUD place and players board', (await page.textContent('.race-place')).startsWith('Place') && (await page.locator('.race-row').count()) === 2);
  // One System for everybody: one pin per runner on the gauge, at his own gauge value.
  const pins = await page.evaluate(() => [...document.querySelectorAll('.gauge-pin')].map((e) => ({ id: Number(e.dataset.player), left: parseFloat(e.style.left), me: e.classList.contains('me') })));
  const raceNow = await race();
  check('multiplayer: shared System gauge shows every runner (pins, mine highlighted)', pins.length === 2 && pins.some((p) => p.me && p.id === 0)
    && pins.every((p) => Math.abs(p.left - raceNow.players[p.id].state.pursuit.gauge) < 6), JSON.stringify(pins));
  await page.screenshot({ path: `${shots}/28-race.png` });
  const stole = await waitFor(page, `window.__shincao.race().players.some((p) => p.state.car.active)`, 60000);
  const r2 = await race();
  check('multiplayer: a car is stolen and kept (no fuel gauge in a race)', stole && await page.locator('.fuel').isHidden(), r2.players.map((p) => p.state.car.active).join());
  await page.evaluate(() => { window.__autoplay = false; });
  check('multiplayer: you caught = you become a System player (black and red car, wide view)', await waitFor(page, `window.__shincao.race().players[0].role === 'system'`, 120000)
    && (await page.textContent('.race-banner')).includes('System'));
  const r3 = await race();
  check('multiplayer: 2 players, one left = the clock starts for the System player', r3.lastStand > 0 && await page.isVisible('.race-timer'), String(r3.lastStand));
  check('multiplayer: System car appears behind the leader, no chain attack button', r3.players[0].state.car.id === 'system' && r3.players[0].state.distance < r3.players[1].state.distance
    && await page.locator('button.attack').isHidden());
  await wait(page, 1000);
  await page.screenshot({ path: `${shots}/29-race-system.png` });
  const ended = await waitFor(page, `window.__shincao.race().over`, 20000);
  const r4 = await race();
  check('multiplayer: the race ends at the latest 15 s after one runner is left', ended && (r4.timedOut || r4.caught.length === 2), `${r4.timedOut ? 'escaped' : 'caught'} at ${Math.round(r4.tick / 60)} s`);
  await context.close();
}
{
  // Short race (bots make many mistakes, content pack fixture): the end, the ranking, the coins, back to solo.
  const mobile = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'fr-FR', profile: testProfile({ coins: 0 }) };
  const { context, page, errors } = await open(mobile, null, '&raceseed=12&content=/fixtures/fast-race.json');
  await page.tap('.open-race');
  await page.tap('.race-count-button[data-players="4"]');
  await page.tap('.race-start');
  const done = await waitFor(page, `window.__shincao.raceResultsOpen()`, 240000);
  const r = await page.evaluate(() => window.__shincao.race());
  check('multiplayer (4 players, 12 lanes): race ends when the last runner is caught or escapes in time', done && r.over && r.caught.length === (r.timedOut ? 3 : 4) && r.ranking.length === 4, `${Math.round(r.tick / 60)} s`);
  const rows = await page.locator('.race-result').count();
  const coins = (await page.evaluate(() => window.__shincao.profile())).coins;
  check('multiplayer: ranking screen with every player, coins of the race credited', rows === 4 && coins > 0 && (await page.textContent('.race-coins')).includes(String(coins)), `${coins} coins`);
  await page.screenshot({ path: `${shots}/30-race-results.png` });
  await page.tap('.race-menu');
  const solo = await snap(page);
  check('multiplayer: back to the solo menu on 3 lanes', solo.phase === 'ready' && solo.player.lane === 1 && solo.obstacles.every((o) => !o.active || o.lane < 3)
    && (await page.evaluate(() => window.__shincao.race())) === null);
  check('multiplayer: no console error', errors.length === 0, errors.join(' | '));
  await context.close();
}

// ---------- GENESIS Engine graphics contract ----------
{
  const { context, page, errors } = await open({ viewport: { width: 390, height: 844 } }, null, '&seed=2026&pack=/testpack/pack.json');
  const { origins, report } = await page.evaluate(() => window.__shincao.assets());
  check('modified pack: barrier sprite comes from the pack', origins['obstacle.barrier'] === 'pack');
  check('modified pack: other sprites keep their placeholder', Object.entries(origins).every(([k, o]) => k === 'obstacle.barrier' || o === 'placeholder'));
  check('modified pack: bad entries are reported, not fatal', report.warnings.length === 2, report.warnings.join(' | '));
  const readSky = () => page.evaluate(() => [...document.getElementById('game').getContext('2d').getImageData(3, 3, 1, 1).data]);
  // Wait for a drawn frame (the first animation frame may not have run yet).
  await page.waitForFunction(() => document.getElementById('game').getContext('2d').getImageData(3, 3, 1, 1).data[1] > 0, null, { timeout: 3000 }).catch(() => {});
  const sky = await readSky();
  check('modified pack: palette recolors the sky', sky[1] > 200 && sky[0] < 60 && sky[2] < 60, sky.join(','));
  await page.keyboard.press('z');
  await page.waitForFunction(() => window.__shincao.snapshot().obstacles.some((o) => o.active && o.kind === 'barrier' && o.z - window.__shincao.snapshot().distance < 25), null, { timeout: 20000 }).catch(() => {});
  await page.screenshot({ path: `${shots}/9-test-pack.png` });
  check('modified pack: no console error', errors.length === 0, errors.join(' | '));
  await context.close();
}
{
  const { context, page, errors } = await open({ viewport: { width: 390, height: 844 } }, null, '&seed=2026&pack=/defaultpack/pack.json');
  const { origins, report } = await page.evaluate(() => window.__shincao.assets());
  check('exported default pack loads back: every sprite from the pack', Object.values(origins).every((o) => o === 'pack') && report.warnings.length === 0, `${report.sprites.length} sprites`);
  await page.keyboard.press('z');
  await wait(page, 1500);
  check('default pack: game runs, no console error', (await snap(page)).tick > 30 && errors.length === 0, errors.join(' | '));
  const fromPack = await page.evaluate(() => window.__shincao.characterPixel(0, 48, 64));
  check('default pack: the character is composed from the pack pieces', fromPack[3] === 255, fromPack.join(','));
  const exported = await page.evaluate(() => window.__shincao.genesisExport());
  const { readFile } = await import('node:fs/promises');
  const onDisk = JSON.parse(await readFile('genesis/adapter.json', 'utf8'));
  check('genesis/adapter.json is up to date with the game', JSON.stringify(onDisk) === JSON.stringify(exported.adapter));
  const defaultOnDisk = JSON.parse(await readFile('genesis/default-content.json', 'utf8'));
  check('genesis/default-content.json is up to date with the game', JSON.stringify(defaultOnDisk) === JSON.stringify(exported.content));
  check('adapter v3 describes the content pack (sections, enums, export paths)', onDisk.version === 3 && Object.keys(onDisk.content.sections).length >= 30
    && onDisk.content.enums.spriteKeys.length === onDisk.sprites.length && onDisk.exports.content.file === 'public/content/content.json');
  await context.close();
}
{
  // 2K: the 2K templates load as a pack, the character is composed at 2K, the canvas is drawn at up to 1440 × 2560.
  const { context, page, errors } = await open({ viewport: { width: 360, height: 640 }, deviceScaleFactor: 4 }, null, '&seed=2026&pack=/defaultpack2k/pack.json');
  const { origins, report } = await page.evaluate(() => window.__shincao.assets());
  check('2K templates load back: every sprite from the pack, no warning', Object.values(origins).every((o) => o === 'pack') && report.warnings.length === 0, report.warnings.join(' | '));
  const sheet = await page.evaluate(() => window.__shincao.characterSheet());
  check('2K: the character is composed at 2K, on several rows', sheet.frameHeight >= 800 && sheet.columns < 12 && sheet.frameWidth * sheet.columns <= 4096, JSON.stringify(sheet));
  const pixel = await page.evaluate(() => window.__shincao.characterPixel(0, 48, 64));
  check('2K: the composed character is drawn from the 2K pieces', pixel[3] === 255, pixel.join(','));
  // The head is a tinted layer (skin): tinting must survive the 2K grid layout.
  const head = await page.evaluate(() => window.__shincao.characterPixel(0, 48, 24));
  check('2K: tinted layers (skin) are drawn too', head[3] === 255, head.join(','));
  const canvas = await page.evaluate(() => { const c = document.getElementById('game'); return [c.width, c.height]; });
  check('2K: a 4x screen is drawn at 2K real pixels, never more', canvas[0] <= 1440 && canvas[1] <= 2560 && canvas[0] >= 1400, canvas.join('x'));
  await page.keyboard.press('z');
  await wait(page, 2000);
  check('2K: game runs, no console error', (await snap(page)).tick > 30 && errors.length === 0, errors.join(' | '));
  await page.screenshot({ path: `${shots}/31-2k-pack.png` });
  await context.close();
}
{
  // An ordinary phone keeps its own density (390 × 844 at 3x → 1170 px wide).
  const { context, page } = await open({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3 }, null);
  const width = await page.evaluate(() => document.getElementById('game').width);
  check('density: a 3x phone is drawn at its own density', width >= 1100 && width <= 1440, String(width));
  await context.close();
}
{
  // Content pack made with GENESIS Engine: the default one changes nothing, the example adds a chain, an obstacle, an outfit.
  const mobile = { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, locale: 'fr-FR' };
  const { context, page, errors } = await open(mobile, null, '&seed=2026&content=/genesis/default-content.json');
  const report = await page.evaluate(() => window.CONTENT_REPORT);
  check('default content pack: read, no warning, nothing added', report.applied.length >= 30 && report.warnings.length === 0 && report.added.length === 0, report.warnings.join(' | '));
  await page.goto(`${base}&seed=2026&content=/genesis/example-content.json`);
  await page.waitForFunction(() => window.__shincao);
  const example = await page.evaluate(() => window.CONTENT_REPORT);
  check('example content pack: applied without warning, 6 things added + texts', example.warnings.length === 0 && example.added.filter((a) => !a.startsWith('texts.')).length === 6, example.warnings.join(' | '));
  check('content pack: title changed', (await page.textContent('.ready h1')) === 'SHIN CAO RUNNERS X');
  await page.tap('.open-shop');
  const neon = page.locator('.shop-card[data-id="neon"]');
  check('content pack: the new chain is sold in the shop with its name and price', (await neon.count()) === 1 && (await neon.textContent()).includes('Néon') && (await neon.textContent()).includes('2200'));
  await page.tap('.shop-tab[data-tab="outfits"]');
  check('content pack: the new outfit is sold too', (await page.locator('.shop-card[data-id="accessory.bandana"]').textContent()).includes('Bandana'));
  await page.tap('.panel.shop .close');
  const run = await page.evaluate(() => { const o = window.__shincao.snapshot(); return o.obstacles.length; });
  check('content pack: the game still starts and runs', run > 0 && errors.length === 0, errors.join(' | '));
  await context.close();
}

// ---------- Deployment: never a black screen ----------
{
  // The built game must not show the boot message, even after its delay.
  const { context, page, errors } = await open({ viewport: { width: 390, height: 844 } });
  await wait(page, 11000);
  check('built game: boot message stays hidden', await page.locator('#boot-error').isHidden() && errors.length === 0, errors.join(' | '));
  await context.close();
  // The unbuilt source served as is (what GitHub Pages shows without the build workflow).
  const { server: raw, url: rawUrl } = await startServer('.');
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: 'fr-FR' });
  const src = await ctx.newPage();
  await src.goto(`${rawUrl}/index.html`);
  const shown = await src.waitForSelector('#boot-error:not([hidden])', { timeout: 15000 }).then(() => true, () => false);
  const text = shown ? await src.textContent('#boot-error') : '';
  check('unbuilt source: readable message instead of a black screen', shown && (await src.getAttribute('#boot-error', 'data-reason')) === 'unbuilt' && text.includes('GitHub Actions'), text.slice(0, 80));
  await src.screenshot({ path: `${shots}/13-unbuilt-source.png` });
  await ctx.close();
  raw.close();
}

await browser.close();
server.close();
console.log(failures ? `\n${failures} check(s) failed` : '\nAll bot checks passed');
process.exit(failures ? 1 : 0);
