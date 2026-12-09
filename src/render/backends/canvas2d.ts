import type { DrawList } from '../draw-list';
import { frameRect } from '../../assets/resolution';
import type { Renderer } from './renderer';

export function createCanvasRenderer(canvas: HTMLCanvasElement): Renderer {
  const context = canvas.getContext('2d', { alpha: false });
  if (!context) throw new Error('Canvas 2D is not available');
  const colors = new Map<number, string>();
  const css = (color: number): string => {
    let value = colors.get(color);
    if (!value) colors.set(color, (value = `#${color.toString(16).padStart(6, '0')}`));
    return value;
  };

  return {
    name: 'canvas2d',
    resize(width, height, cssWidth, cssHeight, pixelRatio) {
      canvas.width = Math.round(cssWidth * pixelRatio);
      canvas.height = Math.round(cssHeight * pixelRatio);
      canvas.style.width = `${cssWidth}px`;
      canvas.style.height = `${cssHeight}px`;
      context.setTransform(canvas.width / width, 0, 0, canvas.height / height, 0, 0);
    },
    render(list: DrawList) {
      for (let i = 0; i < list.length; i += 1) {
        const { kind, color, alpha, p, asset } = list.shapes[i]!;
        context.globalAlpha = alpha;
        if (kind === 'sprite') {
          if (!asset || !asset.image || p[2]! <= 0 || p[3]! <= 0) continue;
          const [sx, sy, sw, sh] = frameRect(asset, p[4]!);
          context.drawImage(asset.image, sx, sy, sw, sh, p[0]!, p[1]!, p[2]!, p[3]!);
          continue;
        }
        context.fillStyle = css(color);
        if (kind === 'rect') context.fillRect(p[0]!, p[1]!, p[2]!, p[3]!);
        else {
          context.beginPath();
          if (kind === 'ellipse') context.ellipse(p[0]!, p[1]!, Math.max(0, p[2]!), Math.max(0, p[3]!), 0, 0, Math.PI * 2);
          else {
            context.moveTo(p[0]!, p[1]!);
            context.lineTo(p[2]!, p[3]!);
            context.lineTo(p[4]!, p[5]!);
            context.lineTo(p[6]!, p[7]!);
            context.closePath();
          }
          context.fill();
        }
      }
      context.globalAlpha = 1;
    },
  };
}
