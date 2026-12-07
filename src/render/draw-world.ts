import type { AssetStore } from '../assets/store';
import { CAMERA } from '../config/camera';
import { LANES } from '../config/lanes';
import { SCENERY } from '../config/scenery';
import { THEME } from '../config/theme';
import { project, type Projected, type Viewport } from '../world/projection';
import { buildingAt, type Building } from '../world/scenery';
import type { DrawList } from './draw-list';

const a: Projected = { x: 0, y: 0, unit: 0 };
const b: Projected = { x: 0, y: 0, unit: 0 };

/** Flat strip lying on the ground between two depths. */
function groundStrip(list: DrawList, view: Viewport, color: number,
  left: number, right: number, zNear: number, zFar: number, alpha = 1): void {
  project(view, left, 0, zNear, a);
  const x1 = a.x;
  const yNear = a.y;
  project(view, right, 0, zNear, a);
  project(view, left, 0, zFar, b);
  const x4 = b.x;
  const yFar = b.y;
  project(view, right, 0, zFar, b);
  list.quad(color, x1, yNear, a.x, yNear, b.x, yFar, x4, yFar, alpha);
}

function drawBuilding(list: DrawList, view: Viewport, store: AssetStore, building: Building,
  side: number, zNear: number, zFar: number): void {
  const c = THEME.colors;
  const sign = side === 0 ? -1 : 1;
  const inner = sign * SCENERY.buildingOffset;
  const outer = sign * (SCENERY.buildingOffset + SCENERY.buildingWidth);
  const color = building.colorIndex === 0 ? c.buildingA : c.buildingB;

  // Wall facing the road, then the face turned towards the camera.
  project(view, inner, 0, zNear, a);
  project(view, inner, 0, zFar, b);
  const nx = a.x, ny = a.y, nu = a.unit, fx = b.x, fy = b.y, fu = b.unit;
  const nTop = ny - building.height * nu;
  const fTop = fy - building.height * fu;
  list.quad(color, nx, ny, fx, fy, fx, fTop, nx, nTop);
  if (building.lit) {
    list.quad(c.window, nx, ny - 1.5 * nu, fx, fy - 1.5 * fu,
      fx, fy - 1.75 * fu, nx, ny - 1.75 * nu, 0.55);
  }
  // Front facing the camera: facade sprite (editable in GENESIS Engine).
  project(view, outer, 0, zNear, b);
  const left = Math.min(nx, b.x);
  list.sprite(store.get(building.colorIndex === 0 ? 'scenery.facade_a' : 'scenery.facade_b'), 0,
    left, nTop, Math.abs(b.x - nx), ny - nTop);
  list.quad(c.neon, nx, nTop, b.x, nTop, b.x, nTop + 0.08 * nu, nx, nTop + 0.08 * nu, 0.5);
}

/** Road, lane lines and buildings, drawn from the farthest segment to the nearest. */
export function drawWorld(list: DrawList, view: Viewport, store: AssetStore, buildings: Building[], distance: number): void {
  const c = THEME.colors;
  const len = SCENERY.segmentLength;
  const half = (LANES.count * LANES.width) / 2;
  const first = Math.floor((distance + CAMERA.nearDepth) / len);
  const last = Math.floor((distance + CAMERA.farDepth) / len);

  groundStrip(list, view, c.road, -half, half, CAMERA.nearDepth, CAMERA.farDepth);

  for (let segment = last; segment >= first; segment -= 1) {
    const start = segment * len - distance;
    const zNear = Math.max(CAMERA.nearDepth, start);
    const zFar = Math.min(CAMERA.farDepth, start + len * 0.8);
    if (zFar <= zNear) continue;
    if (segment % 2 === 0) groundStrip(list, view, c.roadStripe, -half, half, zNear, zFar);
    for (let line = 0; line <= LANES.count; line += 1) {
      const x = -half + line * LANES.width;
      const edge = line === 0 || line === LANES.count;
      groundStrip(list, view, c.laneLine, x - 0.04, x + 0.04, zNear, zFar, edge ? 0.9 : 0.4);
    }
    drawBuilding(list, view, store, buildingAt(buildings, segment, 0), 0, zNear, zFar);
    drawBuilding(list, view, store, buildingAt(buildings, segment, 1), 1, zNear, zFar);
  }
}
