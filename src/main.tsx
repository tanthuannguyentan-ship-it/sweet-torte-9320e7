import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import {ErrorBoundary} from './components/ErrorBoundary.tsx';
import {tryRecoverStaleChunkReload} from './lazyWithRetry.ts';
import {loadInitialBoardTheme} from './themeStorage.ts';
import {registerSW} from 'virtual:pwa-register';
import './index.css';

if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
  registerSW({ immediate: true });
}

if (typeof window !== 'undefined') {
  if (typeof document !== 'undefined') {
    document.documentElement.setAttribute('data-app-theme', loadInitialBoardTheme());
  }
  window.addEventListener('vite:preloadError', (event) => {
    if (tryRecoverStaleChunkReload()) {
      event.preventDefault();
    }
  });
}

createRoot(document.getElementById('root')!).render(
  <ErrorBoundary>
    <App />
  </ErrorBoundary>,
);
