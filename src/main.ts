import { loadContent } from './content/load';

/** Flags read by the boot guard in index.html (shows a message instead of a black screen). */
type BootWindow = Window & { __shincaoStarted?: boolean; __shincaoBootError?: (error: unknown) => void; CONTENT_REPORT?: unknown };
const boot = window as BootWindow;

async function main(): Promise<void> {
  // 1. Game data made with GENESIS Engine (content/content.json), applied BEFORE the game is built.
  boot.CONTENT_REPORT = await loadContent(new URLSearchParams(location.search).get('content'));
  // 2. The game itself, loaded afterwards so that it sees the edited data.
  const { startApp } = await import('./app');
  await startApp();
}

main().then(() => {
  boot.__shincaoStarted = true;
  document.getElementById('boot-error')?.setAttribute('hidden', ''); // slow start: hide a message shown too early
}).catch((error: unknown) => {
  console.error(error);
  boot.__shincaoBootError?.(error);
});
