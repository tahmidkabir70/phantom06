import {createRoot} from 'react-dom/client';
import {registerSW} from 'virtual:pwa-register';
import App from './App.tsx';
import './index.css';

// Inside the standalone Android APK (local bundled assets), no Service Worker is needed.
const isNativeAndroid = Boolean(window.PhantomAndroidBridge?.isNativeWebView?.());

if (!isNativeAndroid) {
  registerSW({
    immediate: true,
    onOfflineReady() {
      // Offline resources cached cleanly
    },
    onRegisterError() {
      // Fail gracefully if service workers are unsupported or blocked
    },
  });
}

createRoot(document.getElementById('root')!).render(<App />);
