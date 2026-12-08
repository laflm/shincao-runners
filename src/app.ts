import { applyPalette, applySprites, fetchManifest, type PackReport } from './assets/pack-loader';
import { createPlaceholderStore } from './assets/placeholders';
import { attackReadiness } from './chains/attack';
import { layerStack, randomAppearance } from './character/appearance';
import { composeCharacter } from './character/compose';
import { CHARACTER_SETTINGS, type Appearance } from './config/character';
import { chainDef, isChainId } from './config/chains';
import { PACK } from './config/pack';
import { RENDER, type BackendName } from './config/render';
import { SIMULATION } from './config/simulation';
import { THEME } from './config/theme';
import { RUN } from './config/run';
import { randomSeed } from './core/seed';
import { Session } from './core/session';
import { loadLocale, saveLocale } from './i18n';
import type { Action } from './input/actions';
import { GamepadReader, pollGamepad } from './input/gamepad';
import { bindKeyboard } from './input/keyboard';
import { bindTouch } from './input/touch';
import { createRenderer } from './render/backends/create-renderer';
import { DrawList } from './render/draw-list';
import { buildScene } from './render/scene';
import { loadProfile, saveProfile, upgradeChain } from './profile/local-profile';
import { createChainsPanel } from './ui/chains-panel';
import { createCharacterPanel } from './ui/character-panel';
import { createHud } from './ui/hud';
import { createCamera, fitViewport, type Viewport } from './world/projection';
import { createScenery } from './world/scenery';

const hex = (c: number): string => `#${c.toString(16).padStart(6, '0')}`;
const chainDefIcon = (id: Parameters<typeof chainDef>[0]) => chainDef(id).icon;

/** Loads the graphics pack (GENESIS Engine), then the placeholders for everything it does not replace. */
async function loadGraphics(packParam: string | null) {
  const report: PackReport = { loaded: false, palette: [], sprites: [], warnings: [] };
  const url = packParam ?? PACK.url;
  const manifest = url === 'none' ? null : await fetchManifest(url, PACK.timeoutMs);
  if (manifest) {
    report.loaded = true;
    applyPalette(manifest, report);
  }
  const store = createPlaceholderStore();
  if (manifest) await applySprites(manifest, new URL(url, location.href).href, store, report);
  for (const warning of report.warnings) console.warn(`[pack] ${warning}`);
  document.documentElement.style.setProperty('--neon', hex(THEME.colors.neon));
  document.documentElement.style.setProperty('--danger', hex(THEME.colors.systemEye));
  return { store, report };
}

/** Connects graphics, inputs, simulation, renderer and interface. */
export async function startApp(): Promise<void> {
  const params = new URLSearchParams(location.search);
  const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
  // ?seed= forces one course; otherwise every run is a new random course (RUN.randomCourse).
  const fixedSeed = Number.isFinite(seedParam);
  const random = !fixedSeed && RUN.randomCourse;
  const seed = fixedSeed ? seedParam : random ? randomSeed() : SIMULATION.defaultSeed;
  const backend = (params.get('renderer') as BackendName | null) ?? RENDER.backend;

  const { store, report } = await loadGraphics(params.get('pack'));
  const stage = document.getElementById('stage')!;
  const host = document.getElementById('app')!;
  const renderer = await createRenderer(document.getElementById('game') as HTMLCanvasElement, backend);
  // Equipped chain from the profile; ?chain=breaker&level=3 overrides it (tests).
  const profile = loadProfile();
  const chainParam = params.get('chain');
  if (chainParam && isChainId(chainParam)) profile.equipped = chainParam;
  const levelParam = Number.parseInt(params.get('level') ?? '', 10);
  if (Number.isFinite(levelParam)) profile.levels[profile.equipped] = levelParam;
  // ?obstacles=0 gives an empty road (used by the input bots).
  const session = new Session(seed, {
    obstacles: params.get('obstacles') !== '0',
    chain: profile.equipped, chainLevel: profile.levels[profile.equipped],
  }, random ? randomSeed : undefined);
  let buildings = createScenery(seed);
  let buildingsSeed = seed;
  const list = new DrawList();
  const view: Viewport = { width: 0, height: 0, cameraX: 0, cam: createCamera() };

  const ui = document.getElementById('ui')!;
  /** Draws every character layer into one strip (look or equipped chain changed). */
  const recompose = (): void => { store.character = composeCharacter(store, layerStack(profile.appearance, profile.equipped)); };
  recompose();
  const applyLoadout = (): void => {
    session.setLoadout(profile.equipped, profile.levels[profile.equipped]);
    hud.attack.setIcon(store.get(chainDefIcon(profile.equipped)));
    recompose(); // the worn chain is the equipped chain
    character.refresh(profile.appearance, profile.equipped);
  };
  const chains = createChainsPanel(ui, store, {
    onEquip: (id) => { profile.equipped = id; saveProfile(profile); applyLoadout(); chains.refresh(profile); },
    onUpgrade: (id) => {
      if (upgradeChain(profile, id) === 'ok') saveProfile(profile);
      if (id === profile.equipped) applyLoadout();
      chains.refresh(profile);
    },
  });
  const setLook = (look: Appearance): void => {
    profile.appearance = look;
    saveProfile(profile);
    recompose();
    character.refresh(profile.appearance, profile.equipped);
  };
  const character = createCharacterPanel(ui, store, {
    onChange: setLook,
    onEquipChain: (id) => { profile.equipped = id; saveProfile(profile); applyLoadout(); chains.refresh(profile); },
    onRandom: () => setLook({ ...randomAppearance(Math.random, profile.appearance), created: profile.appearance.created }),
    onDone: () => { setLook({ ...profile.appearance, created: true }); character.close(); },
  });
  // While a menu screen is open, game inputs are ignored.
  const menuOpen = (): boolean => chains.isOpen() || character.isOpen();
  const onAction = (action: Action): void => { if (!menuOpen()) session.handle(action); };
  const hud = createHud(ui, {
    onTogglePause: () => session.handle('pause'),
    onLocale: (locale) => { saveLocale(locale); hud.setLocale(locale); chains.setLocale(locale); character.setLocale(locale); },
    onAttack: () => onAction('attack'),
    onOpenChains: () => chains.open(profile),
    onOpenCharacter: () => character.open(profile.appearance, profile.equipped),
  }, store);
  const locale = loadLocale();
  hud.setLocale(locale);
  chains.setLocale(locale);
  character.setLocale(locale);
  hud.attack.setIcon(store.get(chainDefIcon(profile.equipped)));
  // First launch: create the character before the first run.
  if (CHARACTER_SETTINGS.openCreatorOnFirstLaunch && !profile.appearance.created) character.open(profile.appearance, profile.equipped, true);

  bindKeyboard(window, onAction);
  // A tap anywhere starts or restarts the run; the interface lets pointer events through.
  bindTouch(host, onAction, () => { if (!menuOpen()) session.primary(); });
  const gamepad = new GamepadReader();

  const resize = (): void => {
    const fit = fitViewport(host.clientWidth, host.clientHeight);
    view.width = fit.width;
    view.height = fit.height;
    stage.style.width = `${fit.cssWidth}px`;
    stage.style.height = `${fit.cssHeight}px`;
    const ratio = Math.min(window.devicePixelRatio || 1, RENDER.maxPixelRatio);
    renderer.resize(fit.width, fit.height, fit.cssWidth, fit.cssHeight, ratio);
  };
  window.addEventListener('resize', resize);
  resize();

  document.addEventListener('visibilitychange', () => { if (document.hidden) session.pause(); });
  window.addEventListener('blur', () => session.pause());

  let previous: number | null = null;
  let frames = 0;
  let fpsTime = 0;
  const frame = (now: number): void => {
    const elapsed = previous === null ? 0 : Math.max(0, (now - previous) / 1000);
    previous = now;
    pollGamepad(gamepad, onAction);
    session.update(elapsed);
    // New course after a restart: new city too.
    if (session.state.seed !== buildingsSeed) {
      buildingsSeed = session.state.seed;
      buildings = createScenery(buildingsSeed);
    }
    buildScene(list, view, session.state, buildings, store);
    renderer.render(list);
    hud.setPhase(session.phase, session.state.distance);
    hud.setDistance(session.state.distance);
    hud.setGauge(session.state.pursuit.gauge);
    hud.setFuel(session.state.car);
    hud.attack.setCooldown(attackReadiness(session.state), session.state.attack.cooldown);
    frames += 1;
    fpsTime += elapsed;
    if (RENDER.showDebug && fpsTime >= 0.5) {
      hud.setDebug(`${Math.round(frames / fpsTime)} fps · ${session.state.speed.toFixed(1)} u/s · ${renderer.name} · seed ${session.state.seed}`);
      frames = 0;
      fpsTime = 0;
    }
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);

  // Read-only hooks for the test bots and the GENESIS export tool (?bot=1).
  if (params.has('bot')) {
    const { autopilot } = await import('./dev/autopilot');
    const { exportGenesis } = await import('./engine-adapter/export');
    Object.assign(window, {
      __shincao: {
        snapshot: () => ({ phase: session.phase, renderer: renderer.name, ...structuredClone(session.state) }),
        replay: () => session.recorder.export(session.state),
        autopilot: (useAttacks = false, steal = false) => (session.phase === 'running' ? autopilot(session.state, useAttacks, steal) : null),
        canRestart: () => session.canRestart,
        profile: () => structuredClone(profile),
        chainsOpen: () => chains.isOpen(),
        characterOpen: () => character.isOpen(),
        characterStack: () => layerStack(profile.appearance, profile.equipped),
        /** Colour [r, g, b, a] of the composed character at (x, y) of a frame. */
        characterPixel: (frame: number, x: number, y: number) => {
          const c = store.character.image as HTMLCanvasElement;
          return [...c.getContext('2d')!.getImageData(frame * store.character.frameWidth + x, y, 1, 1).data];
        },
        assets: () => ({ origins: store.origins(), report }),
        /** Camera used this frame (blend 0 = run view, 1 = drive view) and the view size. */
        camera: () => ({ ...view.cam, width: view.width, height: view.height }),
        genesisExport: exportGenesis,
      },
    });
  }
}
