import { Application, Container, Graphics, Rectangle, Sprite, Texture } from 'pixi.js';
import { frameRect } from '../../assets/resolution';
import type { SpriteAsset } from '../../assets/store';
import { RENDER } from '../../config/render';
import type { DrawList } from '../draw-list';
import type { Renderer } from './renderer';

/**
 * PixiJS (WebGL) renderer. Shapes go into pooled Graphics objects, sprites into
 * pooled Sprites, in draw-list order. Textures are cut once per sprite frame.
 */
export async function createPixiRenderer(canvas: HTMLCanvasElement): Promise<Renderer> {
  const app = new Application();
  await app.init({ canvas, preference: 'webgl', antialias: true, autoStart: false, autoDensity: true });
  const root = new Container();
  app.stage.addChild(root);
  const graphicsPool: Graphics[] = [];
  const spritePool: Sprite[] = [];
  const textures = new Map<SpriteAsset, Texture[]>();
  const sources = new Map<CanvasImageSource, Texture>();
  /** One texture source per picture (a sheet is uploaded once), with mipmaps for smooth downscaling. */
  const sourceOf = (image: CanvasImageSource): Texture => {
    let base = sources.get(image);
    if (!base) {
      base = Texture.from(image as HTMLCanvasElement);
      if (RENDER.mipmaps) {
        base.source.autoGenerateMipmaps = true;
        base.source.update();
      }
      sources.set(image, base);
    }
    return base;
  };

  const frameTexture = (asset: SpriteAsset, frame: number): Texture => {
    let frames = textures.get(asset);
    if (!frames) textures.set(asset, (frames = []));
    let texture = frames[frame];
    if (!texture) {
      const base = sourceOf(asset.image);
      const [x, y, w, h] = frameRect(asset, frame);
      texture = new Texture({ source: base.source, frame: new Rectangle(x, y, w, h) });
      frames[frame] = texture;
    }
    return texture;
  };

  return {
    name: 'pixi',
    resize(width, height, cssWidth, cssHeight, pixelRatio) {
      app.renderer.resolution = pixelRatio;
      app.renderer.resize(cssWidth, cssHeight);
      app.stage.scale.set(cssWidth / width, cssHeight / height);
    },
    render(list: DrawList) {
      root.removeChildren();
      let graphics: Graphics | null = null;
      let g = 0;
      let s = 0;
      for (let i = 0; i < list.length; i += 1) {
        const { kind, color, alpha, p, asset } = list.shapes[i]!;
        if (kind === 'sprite') {
          if (!asset || !asset.image) continue;
          graphics = null;
          let sprite = spritePool[s];
          if (!sprite) spritePool.push((sprite = new Sprite()));
          s += 1;
          sprite.texture = frameTexture(asset, p[4]!);
          sprite.position.set(p[0]!, p[1]!);
          sprite.width = p[2]!;
          sprite.height = p[3]!;
          sprite.alpha = alpha;
          root.addChild(sprite);
          continue;
        }
        if (!graphics) {
          graphics = graphicsPool[g] ?? null;
          if (!graphics) graphicsPool.push((graphics = new Graphics()));
          g += 1;
          graphics.clear();
          root.addChild(graphics);
        }
        if (kind === 'rect') graphics.rect(p[0]!, p[1]!, p[2]!, p[3]!);
        else if (kind === 'ellipse') graphics.ellipse(p[0]!, p[1]!, p[2]!, p[3]!);
        else graphics.poly(p, true); // p always holds exactly 4 points for quads
        graphics.fill({ color, alpha });
      }
      app.render();
    },
  };
}
