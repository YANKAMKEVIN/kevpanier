/**
 * Enregistre le service worker (hors développement). Quand une nouvelle version est prête,
 * elle s'active au prochain passage en arrière-plan : jamais de rechargement surprise pendant les courses.
 */
export function registerServiceWorker(): void {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return;
  window.addEventListener('load', () => {
    navigator.serviceWorker
      .register('./sw.js')
      .then((reg) => {
        reg.addEventListener('updatefound', () => {
          const next = reg.installing;
          next?.addEventListener('statechange', () => {
            if (next.state !== 'installed' || !navigator.serviceWorker.controller) return;
            const activate = () => {
              if (document.visibilityState === 'hidden') {
                next.postMessage('activer');
                document.removeEventListener('visibilitychange', activate);
              }
            };
            document.addEventListener('visibilitychange', activate);
          });
        });
      })
      .catch(() => undefined);
  });
}
