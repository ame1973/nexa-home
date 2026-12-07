// Capture the browser's one-use install prompt before the application mounts.
window.NexaInstallPrompt = null;
window.addEventListener('beforeinstallprompt', (event) => {
  if (typeof event.prompt !== 'function') return;
  event.preventDefault();
  window.NexaInstallPrompt = event;
});
window.addEventListener('appinstalled', () => {
  window.NexaInstallPrompt = null;
});
