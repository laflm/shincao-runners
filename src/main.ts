import { startApp } from './app';

/** Flags read by the boot guard in index.html (shows a message instead of a black screen). */
type BootWindow = Window & { __shincaoStarted?: boolean; __shincaoBootError?: (error: unknown) => void };
const boot = window as BootWindow;

startApp().then(() => {
  boot.__shincaoStarted = true;
  document.getElementById('boot-error')?.setAttribute('hidden', ''); // slow start: hide a message shown too early
}).catch((error: unknown) => {
  console.error(error);
  boot.__shincaoBootError?.(error);
});
