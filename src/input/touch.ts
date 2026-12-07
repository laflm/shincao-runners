import { TOUCH } from '../config/controls';
import type { ActionHandler } from './actions';
import { SwipeDetector } from './swipe';

/** Swipes on the game surface (finger, pen or mouse drag). */
export function bindTouch(surface: HTMLElement, onAction: ActionHandler, onTap: () => void): void {
  const swipe = new SwipeDetector(TOUCH.swipeDistance);
  let pointer: number | null = null;
  let swiped = false;

  surface.addEventListener('pointerdown', (e) => {
    if (pointer !== null) return;
    pointer = e.pointerId;
    swiped = false;
    surface.setPointerCapture?.(e.pointerId);
    swipe.begin(e.clientX, e.clientY);
  });

  const read = (e: PointerEvent): void => {
    const action = swipe.move(e.clientX, e.clientY);
    if (!action) return;
    swiped = true;
    onAction(action);
  };

  surface.addEventListener('pointermove', (e) => {
    if (e.pointerId === pointer) read(e);
  });
  surface.addEventListener('pointerup', (e) => {
    if (e.pointerId !== pointer) return;
    read(e);
    if (!swiped) onTap();
    swipe.end();
    pointer = null;
  });
  surface.addEventListener('pointercancel', (e) => {
    if (e.pointerId !== pointer) return;
    swipe.end();
    pointer = null;
  });
}
