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
const { server, url: origin } = await startServer(root, { '/testpack/': 'tests/bots/fixtures/testpack', '/defaultpack/': 'genesis/default-pack' });
const base = `${origin}/?bot=1`;
// Input tests use an empty road so that a crash cannot interrupt them.
const INPUT = '&seed=2026&obstacles=0';

let failures = 0;
const check = (name, ok, detail = '') => {
  if (!ok) failures += 1;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `  (${detail})` : ''}`);
};

const browser = await chromium.launch();
async function open(options, init, query = INPUT) {
  const context = await browser.newContext(options);
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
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
  const { context, page, errors } = await open(mobile, null, '&seed=2026');
  const first = await layout(page);
  await page.reload();
  await page.waitForFunction(() => window.__shincao);
  check('same seed, same course after reload', first.length > 0 && first === await layout(page));
  await page.goto(base + '&seed=7');
  await page.waitForFunction(() => window.__shincao);
  check('another seed gives another course', first !== await layout(page));
  await page.goto(base + '&seed=2026');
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
  const { context, page, errors } = await open({ viewport: { width: 390, height: 844 }, locale: 'en-US' }, null, '&seed=4242');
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
  check('obstacles, enemies and shots appeared', ['barrier', 'cone', 'sign', 'van', 'agent', 'gunner', 'bullet'].every((k) => seen.has(k)), [...seen].join(' '));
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
  const { context, page, errors } = await open({ viewport: { width: 390, height: 844 } }, null, '');
  const seeds = [];
  const courses = [];
  for (let i = 0; i < 3; i += 1) {
    if (i > 0) { await page.reload(); await page.waitForFunction(() => window.__shincao); }
    seeds.push((await snap(page)).seed);
    courses.push(await layout(page));
  }
  check('each launch gives a new course', new Set(seeds).size === 3 && new Set(courses).size === 3, seeds.join(' / '));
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
  const exported = await page.evaluate(() => window.__shincao.genesisExport());
  const { readFile } = await import('node:fs/promises');
  const onDisk = JSON.parse(await readFile('genesis/adapter.json', 'utf8'));
  check('genesis/adapter.json is up to date with the game', JSON.stringify(onDisk) === JSON.stringify(exported.adapter));
  await context.close();
}

await browser.close();
server.close();
console.log(failures ? `\n${failures} check(s) failed` : '\nAll bot checks passed');
process.exit(failures ? 1 : 0);
