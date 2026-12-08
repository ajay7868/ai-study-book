import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { RouterProvider } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { OfflineProvider } from './context/OfflineContext';
import ErrorBoundary from './components/common/ErrorBoundary';
import router from './router';
import './index.css';

// Register Service Worker for offline support (production only — Vite dev modules are not content-hashed)
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker
      .register('/sw.js', { scope: '/' })
      .catch(() => {
        // SW registration failed (e.g. Firefox private mode) — app still works online
      });
  });
} else if (import.meta.env.DEV && 'serviceWorker' in navigator) {
  // Drop any previously installed SW that could serve a stale/broken app shell in Vite.
  window.addEventListener('load', () => {
    navigator.serviceWorker.getRegistrations().then((regs) => {
      regs.forEach((reg) => reg.unregister());
    }).catch(() => {});
  });
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <ErrorBoundary>
      <AuthProvider>
        <OfflineProvider>
          <RouterProvider router={router} />
        </OfflineProvider>
      </AuthProvider>
    </ErrorBoundary>
  </StrictMode>
);
