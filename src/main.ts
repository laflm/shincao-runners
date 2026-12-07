import { startApp } from './app';

startApp().catch((error) => {
  console.error(error);
  document.body.textContent = 'Shin Cao Runners: startup error (see console).';
});
