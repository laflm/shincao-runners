import { describe, expect, it } from 'vitest';
import { CAMERA, CAMERA_VIEWS } from '../../src/config/camera';
import { CHARACTER_SHEET } from '../../src/config/character';
import { detectLocale, LOCALES, translate } from '../../src/i18n';
import type { Action } from '../../src/input/actions';
import { GamepadReader } from '../../src/input/gamepad';
import { keyToAction } from '../../src/input/keyboard';
import { SwipeDetector } from '../../src/input/swipe';
import { createState } from '../../src/core/state';
import { createStubStore } from '../../src/assets/store';
import { DrawList } from '../../src/render/draw-list';
import { buildScene } from '../../src/render/scene';
import { blendCamera, createCamera, fitViewport, project, unitPixels } from '../../src/world/projection';
import { createScenery } from '../../src/world/scenery';

describe('keyboard (AZERTY)', () => {
  it('maps Q D Z S M', () => {
    expect(['q', 'D', 'z', 's', 'm'].map(keyToAction)).toEqual(['left', 'right', 'jump', 'slide', 'pause']);
    expect(keyToAction('a')).toBe(null);
  });
});

describe('swipe', () => {
  const swipe = (dx: number, dy: number) => {
    const d = new SwipeDetector(28);
    d.begin(100, 100);
    return d.move(100 + dx, 100 + dy);
  };
  it('reads four directions and ignores small moves', () => {
    expect([swipe(-40, 5), swipe(40, -5), swipe(3, -40), swipe(-3, 40), swipe(10, 10)])
      .toEqual(['left', 'right', 'jump', 'slide', null]);
  });
  it('gives one action per gesture', () => {
    const d = new SwipeDetector(28);
    d.begin(0, 0);
    expect(d.move(50, 0)).toBe('right');
    expect(d.move(120, 0)).toBe(null);
  });
});

describe('gamepad', () => {
  it('fires once per press, for buttons and stick', () => {
    const seen: Action[] = [];
    const reader = new GamepadReader();
    const pad = (pressed: number[], axes = [0, 0]) => ({
      buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: pressed.includes(i) })),
      axes,
    });
    const read = (p: ReturnType<typeof pad> | null) => reader.read(p, (a) => seen.push(a));
    read(pad([0])); read(pad([0])); read(pad([])); read(pad([], [-0.9, 0])); read(pad([], [-0.9, 0]));
    read(null); read(pad([9]));
    expect(seen).toEqual(['jump', 'left', 'pause']);
  });
});

describe('projection', () => {
  const view = { width: 720, height: 1280, cameraX: 0, cam: createCamera() };
  const at = (x: number, z: number) => project(view, x, 0, z, { x: 0, y: 0, unit: 0 });
  it('makes far things smaller, higher and closer to the centre', () => {
    const near = at(2, 0);
    const far = at(2, 30);
    expect(far.unit).toBeLessThan(near.unit);
    expect(far.y).toBeLessThan(near.y);
    expect(far.x - 360).toBeLessThan(near.x - 360);
    expect(far.y).toBeGreaterThan(view.height * view.cam.horizon);
  });
  it('run view: the character is at least a third of the screen; drive view: the old wide view', () => {
    for (const height of [CAMERA.minViewHeight, 1560, CAMERA.maxViewHeight]) {
      const v = { width: 720, height, cameraX: 0, cam: createCamera() };
      if (CAMERA.runView === 'main') expect((unitPixels(v) * CHARACTER_SHEET.worldSize[1]) / height).toBeGreaterThanOrEqual(1 / 3);
      // The camera is lower than in the wide view (flatter road, taller buildings).
      const camHeight = ((v.cam.playerLine - v.cam.horizon) * height) / unitPixels(v);
      blendCamera(v.cam, 1);
      expect(v.cam.horizon).toBe(CAMERA_VIEWS[CAMERA.driveView].horizon);
      if (CAMERA.runView === 'main' && CAMERA.driveView === 'wide') {
        const wideHeight = ((v.cam.playerLine - v.cam.horizon) * height) / unitPixels(v);
        expect(camHeight).toBeLessThan(wideHeight / 2);
        // Halfway the values are between the two views.
        blendCamera(v.cam, 0.5);
        expect(v.cam.focal > CAMERA_VIEWS.main.focal && v.cam.focal < CAMERA_VIEWS.wide.focal).toBe(true);
      }
    }
  });
  it('every view keeps its nearest drawn depth in front of the camera', () => {
    for (const v of Object.values(CAMERA_VIEWS)) expect(v.nearDepth).toBeGreaterThan(-v.focal);
  });
  it('keeps a portrait view on every screen', () => {
    for (const [w, h] of [[360, 640], [390, 844], [430, 932], [1920, 1080], [844, 390]] as const) {
      const fit = fitViewport(w, h);
      expect(fit.cssWidth).toBeLessThanOrEqual(w);
      expect(fit.cssHeight).toBeLessThanOrEqual(h);
      expect(fit.height).toBeGreaterThanOrEqual(CAMERA.minViewHeight);
    }
  });
});

describe('scene', () => {
  it('reuses its shapes and does not touch the state', () => {
    const list = new DrawList();
    const view = { width: 720, height: 1280, cameraX: 0, cam: createCamera() };
    const state = createState(7);
    const buildings = createScenery(7);
    const store = createStubStore();
    let most = 0;
    for (let i = 0; i < 400; i += 1) {
      state.distance = i * 0.37;
      const before = JSON.stringify(state);
      buildScene(list, view, state, buildings, store);
      expect(JSON.stringify(state)).toBe(before);
      for (let s = 0; s < list.length; s += 1) expect(list.shapes[s]!.p.every(Number.isFinite)).toBe(true);
      most = Math.max(most, list.length);
    }
    expect(list.shapes.length).toBe(most);
    expect(createScenery(7)).toEqual(buildings);
  });
});

describe('languages', () => {
  it('has the five languages with every text filled', () => {
    for (const code of ['fr', 'en', 'es', 'ko', 'ja']) expect(code in LOCALES).toBe(true);
    for (const messages of Object.values(LOCALES))
      for (const text of Object.values(messages)) expect(text.length).toBeGreaterThan(0);
    expect(translate('ko', 'distance', 12)).toBe('12 m');
  });
  it('picks the saved language, then the browser language, then English', () => {
    expect(detectLocale('ja', 'fr-FR')).toBe('ja');
    expect(detectLocale(null, 'es-ES')).toBe('es');
    expect(detectLocale('xx', 'zz-ZZ')).toBe('en');
  });
});
