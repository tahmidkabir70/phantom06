import {createRoot} from 'react-dom/client';
import {registerSW} from 'virtual:pwa-register';
import App from './App.tsx';
import './index.css';

// Register service worker safely for offline Formula Sheet caching & updates
registerSW({
  immediate: true,
  onOfflineReady() {
    // Offline resources cached cleanly
  },
  onRegisterError() {
    // Fail gracefully if service workers are unsupported or blocked
  },
});

createRoot(document.getElementById('root')!).render(<App />);
