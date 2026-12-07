/**
 * Makes a button react to the finger itself, not to the "click" event:
 * browsers can drop the click of a tap made right after a fast swipe.
 * Also keeps the press from being read as a tap or swipe on the game.
 */
export function onPress(button: HTMLButtonElement, action: () => void): void {
  let pointer: number | null = null;
  button.type = 'button';
  button.addEventListener('pointerdown', (e) => {
    e.stopPropagation();
    pointer = e.pointerId;
  });
  button.addEventListener('pointerup', (e) => {
    e.stopPropagation();
    if (pointer !== e.pointerId) return;
    pointer = null;
    action();
    button.blur();
  });
  button.addEventListener('pointercancel', () => (pointer = null));
  // detail is 0 only for a click made with the keyboard (Enter on a focused button).
  button.addEventListener('click', (e) => {
    if (e.detail === 0) action();
  });
}
