import { applyPalette, applySprites, fetchManifest, type PackReport } from './assets/pack-loader';
import { frameRect, pixelRatio } from './assets/resolution';
import { createPlaceholderStore } from './assets/placeholders';
import { attackReadiness } from './chains/attack';
import { keepAllowed, layerStack, randomAppearance } from './character/appearance';
import { composeCharacter } from './character/compose';
import { CHARACTER_SETTINGS, CHARACTER_SHEET, type Appearance, type ItemSlot } from './config/character';
import { CHAIN_IDS, chainDef, isChainId, type ChainId } from './config/chains';
import { SHOP } from './config/economy';
import { INTRO } from './config/intro';
import { PACK } from './config/pack';
import { RENDER, type BackendName } from './config/render';
import { END_SEQUENCE } from './config/run-flow';
import { SIMULATION } from './config/simulation';
import { THEME } from './config/theme';
import { TUTORIAL } from './config/tutorial';
import { RUN } from './config/run';
import { randomSeed } from './core/seed';
import { Session, type Phase } from './core/session';
import { loadLocale, saveLocale, translate, type Locale } from './i18n';
import type { Action } from './input/actions';
import { GamepadReader, pollGamepad } from './input/gamepad';
import { bindKeyboard } from './input/keyboard';
import { bindTouch } from './input/touch';
import { createRenderer } from './render/backends/create-renderer';
import { DrawList } from './render/draw-list';
import { buildScene } from './render/scene';
import { SharedProfile } from './profile/shared-profile';
import { EndFlow } from './run-flow/end-flow';
import { currentStep, tutorialJustDone } from './run-flow/tutorial';
import { createChainsPanel } from './ui/chains-panel';
import { createCharacterPanel, type CharacterAccess } from './ui/character-panel';
import { createEndScreens } from './ui/end-screens';
import { createHud } from './ui/hud';
import { createIntroPanel } from './ui/intro-panel';
import { createShopPanel } from './ui/shop-panel';
import { createRaceUi } from './ui/race-ui';
import { RaceMode } from './multiplayer/race-mode';
import { gaugeMarkers } from './multiplayer/shared-system';
import { MULTIPLAYER } from './config/multiplayer';
import { rivalViews } from './render/draw-rivals';
import type { OtherPlayer } from './render/draw-entities';
import { createCamera, fitViewport, type Viewport } from './world/projection';
import { createScenery } from './world/scenery';

const hex = (c: number): string => `#${c.toString(16).padStart(6, '0')}`;
const chainDefIcon = (id: ChainId) => chainDef(id).icon;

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

/** Connects graphics, inputs, simulation, renderer, profile, shop and interface. */
export async function startApp(): Promise<void> {
  const params = new URLSearchParams(location.search);
  const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
  // ?seed= forces one course; otherwise every run is a new random course (RUN.randomCourse).
  const fixedSeed = Number.isFinite(seedParam);
  const random = !fixedSeed && RUN.randomCourse;
  const seed = fixedSeed ? seedParam : random ? randomSeed() : SIMULATION.defaultSeed;
  const backend = (params.get('renderer') as BackendName | null) ?? RENDER.backend;
  const hazards = params.get('obstacles') !== '0';
  // ?endflow=0: no end screens, a tap restarts at once (old behaviour, used by some test bots).
  const sequence = params.get('endflow') === '0' ? [] : END_SEQUENCE;

  const { store, report } = await loadGraphics(params.get('pack'));
  const stage = document.getElementById('stage')!;
  const host = document.getElementById('app')!;
  const renderer = await createRenderer(document.getElementById('game') as HTMLCanvasElement, backend);

  // The ONE door to money, purchases, levels and progress (src/profile/shared-profile.ts).
  const profile = new SharedProfile();
  const data = profile.data;
  // ?chain=breaker&level=3 overrides the loadout for this page only (tests); not saved.
  const chainParam = params.get('chain');
  if (chainParam && isChainId(chainParam)) data.equipped = chainParam;
  const levelParam = Number.parseInt(params.get('level') ?? '', 10);
  if (Number.isFinite(levelParam)) data.levels[data.equipped] = levelParam;

  const wantsTutorial = (): boolean => TUTORIAL.enabled && hazards && !data.progress.tutorialDone;
  const session = new Session(seed, {
    obstacles: hazards, chain: data.equipped, chainLevel: data.levels[data.equipped], tutorial: wantsTutorial(),
    vehicleLevels: { ...data.vehicleLevels },
  }, random ? randomSeed : undefined, sequence.length === 0);
  let buildings = createScenery(seed);
  let buildingsSeed = seed;
  const list = new DrawList();
  const view: Viewport = { width: 0, height: 0, cameraX: 0, cam: createCamera() };

  const ui = document.getElementById('ui')!;
  const access = (): CharacterAccess => ({
    items: (slot: ItemSlot, id: string) => profile.ownsItem(slot, id),
    chains: CHAIN_IDS.filter((id) => profile.ownsChain(id)),
  });
  /** Draws every character layer into one strip (look or equipped chain changed). */
  const recompose = (): void => { store.character = composeCharacter(store, layerStack(data.appearance, data.equipped)); };
  // A look saved with pieces that are not owned (old save, test switch) keeps only owned pieces.
  data.appearance = keepAllowed(data.appearance, access().items);
  recompose();

  const refreshPanels = (): void => {
    chains.refresh(data);
    shop.refresh();
    character.refresh(data.appearance, data.equipped, access());
  };
  const applyLoadout = (): void => {
    session.setLoadout(data.equipped, data.levels[data.equipped]);
    hud.attack.setIcon(store.get(chainDefIcon(data.equipped)));
    recompose(); // the worn chain is the equipped chain
    refreshPanels();
  };
  const equip = (id: ChainId): void => {
    if (profile.equip(id)) applyLoadout();
  };
  const setLook = (look: Appearance): void => {
    profile.setAppearance(look);
    recompose();
    character.refresh(data.appearance, data.equipped, access());
  };
  /** Starts a run now (after buying a chain): every menu closes. */
  const playNow = (): void => {
    afterShop = null; // the end screens waiting for the shop are over
    chains.close();
    shop.close();
    character.close();
    endFlow.newRun();
    session.newRun();
  };
  const buyChain = (id: ChainId): void => {
    if (profile.buyChain(id) !== 'ok') return;
    profile.equip(id);
    applyLoadout();
    if (SHOP.playAfterChainPurchase) playNow();
  };

  const chains = createChainsPanel(ui, store, {
    onEquip: equip,
    onUpgrade: (id) => {
      profile.upgradeChain(id);
      if (id === data.equipped) applyLoadout();
      else refreshPanels();
    },
    onBuy: buyChain,
  });
  const character = createCharacterPanel(ui, store, {
    onChange: setLook,
    onEquipChain: equip,
    onRandom: () => setLook({ ...randomAppearance(Math.random, data.appearance, access().items), created: data.appearance.created }),
    onDone: () => { setLook({ ...data.appearance, created: true }); character.close(); },
  });
  let afterShop: (() => void) | null = null;
  const shop = createShopPanel(ui, store, {
    onBuyChain: buyChain,
    onBuyItem: (slot, id) => {
      if (profile.buyItem(slot, id) !== 'ok') return;
      if (SHOP.wearAfterOutfitPurchase) setLook({ ...data.appearance, items: { ...data.appearance.items, [slot]: id } });
      refreshPanels();
    },
    onBuySpecial: (id) => { profile.buySpecial(id); refreshPanels(); },
    onUpgradeVehicle: (id) => {
      if (profile.upgradeVehicle(id) === 'ok') session.setOptions({ vehicleLevels: { ...data.vehicleLevels } });
      refreshPanels();
    },
    onClose: () => { const next = afterShop; afterShop = null; next?.(); },
  });
  const endScreens = createEndScreens(ui, store);
  const endFlow = new EndFlow({
    session, profile, view: endScreens, sequence,
    openShop: (onClose) => { afterShop = onClose; shop.open(profile); },
    onMenu: () => session.setOptions({ tutorial: wantsTutorial() }),
  });
  const openCreator = (first: boolean): void => character.open(data.appearance, data.equipped, first, access());
  const intro = createIntroPanel(ui, store, () => {
    profile.setProgress({ introSeen: true });
    if (CHARACTER_SETTINGS.openCreatorOnFirstLaunch && !data.appearance.created) openCreator(true);
  });

  // Multiplayer race (src/multiplayer): you + bots on 3 lanes per player. ?raceseed= forces one course (tests).
  const raceSeedParam = Number.parseInt(params.get('raceseed') ?? '', 10);
  const raceUi = createRaceUi(ui, {
    onStart: (players) => { if (!raceMode.active) raceMode.start(players); },
    onBack: () => {},
    onAgain: () => { raceMode.exit(); raceMode.start(); },
    onMenu: () => raceMode.exit(),
  });
  const raceMode = new RaceMode(profile, raceUi, () => { session.toMenu(); endFlow.newRun(); },
    Number.isFinite(raceSeedParam) ? raceSeedParam : null);

  // While a menu or end screen is open, game inputs are ignored.
  const menuOpen = (): boolean => chains.isOpen() || character.isOpen() || shop.isOpen() || intro.isOpen()
    || endScreens.current() !== null || raceUi.isSetupOpen() || raceUi.isResultsOpen();
  const onAction = (action: Action): void => {
    if (menuOpen()) return;
    if (raceMode.active) raceMode.handle(action);
    else session.handle(action);
  };
  const setLocale = (locale: Locale): void => {
    saveLocale(locale);
    for (const part of [hud, chains, character, shop, endScreens, intro, raceUi]) part.setLocale(locale);
  };
  const hud = createHud(ui, {
    onTogglePause: () => session.handle('pause'),
    onLocale: setLocale,
    onAttack: () => onAction('attack'),
    onOpenChains: () => chains.open(data),
    onOpenCharacter: () => openCreator(false),
    onOpenShop: () => { afterShop = null; shop.open(profile); },
    onOpenMultiplayer: () => raceUi.openSetup(),
  }, store, sequence.length === 0);
  for (const part of [hud, chains, character, shop, endScreens, intro, raceUi]) part.setLocale(loadLocale());
  hud.attack.setIcon(store.get(chainDefIcon(data.equipped)));

  // First launch: story and starter chain, then the character creation, then the guided run.
  if (!data.progress.introSeen) {
    if (INTRO.enabled) intro.open();
    else profile.setProgress({ introSeen: true });
  }
  if (!intro.isOpen() && CHARACTER_SETTINGS.openCreatorOnFirstLaunch && !data.appearance.created) openCreator(true);

  bindKeyboard(window, onAction);
  // A tap anywhere starts the run; the interface lets pointer events through.
  bindTouch(host, onAction, () => { if (!menuOpen() && !raceMode.active) session.primary(); });
  const gamepad = new GamepadReader();

  const resize = (): void => {
    const fit = fitViewport(host.clientWidth, host.clientHeight);
    view.width = fit.width;
    view.height = fit.height;
    stage.style.width = `${fit.cssWidth}px`;
    stage.style.height = `${fit.cssHeight}px`;
    const ratio = pixelRatio(fit.cssWidth, fit.cssHeight, window.devicePixelRatio);
    renderer.resize(fit.width, fit.height, fit.cssWidth, fit.cssHeight, ratio);
  };
  window.addEventListener('resize', resize);
  resize();

  document.addEventListener('visibilitychange', () => { if (document.hidden) { session.pause(); raceMode.pause(); } });
  window.addEventListener('blur', () => { session.pause(); raceMode.pause(); });

  let previous: number | null = null;
  let lastPhase: Phase = session.phase;
  let lastState = session.state;
  let frames = 0;
  let fpsTime = 0;
  const frame = (now: number): void => {
    const elapsed = previous === null ? 0 : Math.max(0, (now - previous) / 1000);
    previous = now;
    pollGamepad(gamepad, onAction);
    if (raceMode.active) {
      raceFrame(elapsed);
      requestAnimationFrame(frame);
      return;
    }
    session.update(elapsed);
    const state = session.state;
    // A new run (restart, new run, back to the menu): nothing credited yet.
    if (state !== lastState) {
      lastState = state;
      if (!endFlow.isActive) endFlow.newRun();
    }
    if (session.phase === 'over' && lastPhase !== 'over') endFlow.onCaught();
    lastPhase = session.phase;
    // Guided run finished: never again, and the next runs are normal runs.
    if (state.tutorial?.done && !data.progress.tutorialDone) {
      profile.setProgress({ tutorialDone: true });
      session.setOptions({ tutorial: false });
    }
    // New course after a restart: new city too.
    if (state.seed !== buildingsSeed) {
      buildingsSeed = state.seed;
      buildings = createScenery(buildingsSeed);
    }
    buildScene(list, view, state, buildings, store);
    renderer.render(list);
    hud.setPhase(session.phase, state.distance);
    hud.setDistance(state.distance);
    hud.setGauge(state.pursuit.gauge);
    hud.setGaugeMarkers(null);
    hud.setFuel(state.car);
    hud.setRunCoins(state.stats.coins);
    hud.setBonuses(state.bonuses);
    if (session.phase === 'ready') hud.setBalance(profile.coins, data.progress.bestDistance);
    const step = currentStep(state.tutorial);
    hud.setTutorial(step ? translate(hud.locale, `tuto_${step.id}`) : tutorialJustDone(state.tutorial, state.distance) ? translate(hud.locale, 'tuto_done') : '');
    hud.attack.setCooldown(attackReadiness(state), state.attack.cooldown);
    frames += 1;
    fpsTime += elapsed;
    if (RENDER.showDebug && fpsTime >= 0.5) {
      hud.setDebug(`${Math.round(frames / fpsTime)} fps · ${state.speed.toFixed(1)} u/s · ${renderer.name} · seed ${state.seed}`);
      frames = 0;
      fpsTime = 0;
    }
    requestAnimationFrame(frame);
  };
  /** One frame of a multiplayer race: your own copy of the course, with the other players drawn in it. */
  const noFuel = { active: false, id: 'car', fuel: 0, maxFuel: 0, boost: 0, levels: { car: 1, system: 1 } } as const;
  const raceFrame = (elapsed: number): void => {
    raceMode.update(elapsed);
    const s = raceMode.session;
    if (!s) return;
    const me = s.player;
    const state = me.state;
    if (state.seed !== buildingsSeed) {
      buildingsSeed = state.seed;
      buildings = createScenery(buildingsSeed);
    }
    const others: readonly OtherPlayer[] = rivalViews(s.race, me);
    buildScene(list, view, state, buildings, store, others);
    renderer.render(list);
    hud.setPhase(s.phase === 'paused' ? 'paused' : 'running', state.distance);
    hud.setDistance(state.distance);
    hud.setGauge(me.role === 'runner' ? state.pursuit.gauge : 0);
    // One System for everybody: every runner's place on the gauge.
    hud.setGaugeMarkers(MULTIPLAYER.rules.sharedSystem ? gaugeMarkers(s.race).map((m) => ({ ...m, me: m.id === me.id })) : null);
    hud.setFuel(noFuel as never); // race rule: the car is kept, no fuel gauge
    hud.setRunCoins(state.stats.coins);
    hud.setBonuses(state.bonuses);
    hud.setTutorial('');
    // A System player only steers: no chain attack.
    hud.attack.setVisible(me.role === 'runner');
    hud.attack.setCooldown(attackReadiness(state), state.attack.cooldown);
  };
  requestAnimationFrame(frame);

  // Read-only hooks for the test bots and the GENESIS export tool (?bot=1).
  if (params.has('bot')) {
    const { autopilot } = await import('./dev/autopilot');
    const { botActions } = await import('./multiplayer/bots');
    const { exportGenesis, exportGenesis2K } = await import('./engine-adapter/export');
    Object.assign(window, {
      __shincao: {
        snapshot: () => ({ phase: session.phase, renderer: renderer.name, ...structuredClone(session.state) }),
        replay: () => session.recorder.export(session.state),
        autopilot: (useAttacks = false, steal = false) => (session.phase === 'running' ? autopilot(session.state, useAttacks, steal) : null),
        canRestart: () => session.canRestart,
        profile: () => structuredClone(data),
        chainsOpen: () => chains.isOpen(),
        characterOpen: () => character.isOpen(),
        shopOpen: () => shop.isOpen(),
        introOpen: () => intro.isOpen(),
        /** End screen shown now ('continue', 'rewards', 'shopPrompt') or null. */
        endScreen: () => endScreens.current(),
        lastRewards: () => endFlow.lastRewards,
        characterStack: () => layerStack(data.appearance, data.equipped),
        /** Colour [r, g, b, a] of the composed character at (x, y) of a frame. */
        characterPixel: (frame: number, x: number, y: number) => {
          const c = store.character.image as HTMLCanvasElement;
          // x, y in catalog pixels (CHARACTER_SHEET grid), whatever the composed resolution.
          const [sx, sy, sw, sh] = frameRect(store.character, frame);
          const px = Math.floor((x * sw) / CHARACTER_SHEET.frameWidth);
          const py = Math.floor((y * sh) / CHARACTER_SHEET.frameHeight);
          return [...c.getContext('2d')!.getImageData(sx + px, sy + py, 1, 1).data];
        },
        assets: () => ({ origins: store.origins(), report }),
        /** Size and layout of the composed character sheet (2K pieces give a 2K character). */
        characterSheet: () => ({ frameWidth: store.character.frameWidth, frameHeight: store.character.frameHeight, columns: store.character.columns }),
        /** Camera used this frame (blend 0 = run view, 1 = drive view) and the view size. */
        camera: () => ({ ...view.cam, width: view.width, height: view.height }),
        genesisExport: exportGenesis,
        /** 2K templates (pack.json + PNG at size2K), written by tools/export-genesis.mjs. */
        genesisExport2K: exportGenesis2K,
        /** Multiplayer race now (null in solo). */
        race: () => {
          const s = raceMode.session;
          return s ? { phase: s.phase, me: s.me, countdown: s.countdown, ...structuredClone({ ...s.race, players: s.race.players.map((p) => ({ ...p })) }) } : null;
        },
        /** Test bot plays your runner in the race (same autopilot as the bots). */
        raceAutopilot: () => {
          const s = raceMode.session;
          if (!s || s.phase !== 'running' || s.player.role !== 'runner') return null;
          return botActions(s.race, s.player)[0] ?? null;
        },
        raceSetupOpen: () => raceUi.isSetupOpen(),
        raceResultsOpen: () => raceUi.isResultsOpen(),
      },
    });
  }
}
