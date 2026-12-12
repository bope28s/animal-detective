import React from 'react';
import ReactDOM from 'react-dom/client';
import './index.css';
import App from './App';

const rootElement = document.getElementById('root');
if (!rootElement) throw new Error('Could not find root element to mount to');

// Service Worker 관리 (production only)
if ('serviceWorker' in navigator) {
  if (!import.meta.env.PROD) {
    (async () => {
      try {
        const registrations = await navigator.serviceWorker.getRegistrations();
        if (registrations.length > 0) {
          await Promise.all(registrations.map((r) => r.unregister()));
          if ('caches' in window) {
            const names = await caches.keys();
            await Promise.all(names.map((n) => caches.delete(n)));
          }
        }
      } catch (error) {
        console.error('Error managing Service Workers:', error);
      }
    })();
  } else {
    // 새 배포로 서비스 워커가 교체되면 페이지를 한 번 새로고침한다.
    const hadController = Boolean(navigator.serviceWorker.controller);
    let refreshing = false;

    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (!hadController || refreshing) return;
      refreshing = true;
      window.location.reload();
    });

    const UPDATE_THROTTLE_MS = 30 * 1000;
    let lastUpdateAt = 0;

    window.addEventListener('load', () => {
      navigator.serviceWorker
        .register('/sw.js', { updateViaCache: 'none' })
        .then((registration) => {
          const checkForUpdate = () => {
            const now = Date.now();
            if (now - lastUpdateAt < UPDATE_THROTTLE_MS) return;
            lastUpdateAt = now;
            registration.update().catch(() => {
              /* 오프라인 등에서는 조용히 넘어간다 */
            });
          };

          checkForUpdate();

          document.addEventListener('visibilitychange', () => {
            if (document.visibilityState === 'visible') checkForUpdate();
          });
          window.addEventListener('pageshow', checkForUpdate);
        })
        .catch((err) => {
          console.log('ServiceWorker registration failed: ', err);
        });
    });
  }
}

ReactDOM.createRoot(rootElement).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
