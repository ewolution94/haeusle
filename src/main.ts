import './app.css';
import '../vendor/ewo/elements/button.js';
import '../vendor/ewo/elements/field.js';
import '../vendor/ewo/elements/segmented.js';
import '../vendor/ewo/elements/settings-basics.js';
import '../vendor/ewo/elements/settings-button.js';
import '../vendor/ewo/elements/sheet.js';
import '../vendor/ewo/elements/switch.js';
import '../vendor/ewo/elements/toaster.js';
import { pressFeedback } from '../vendor/ewo/elements/press.js';

import { mount } from 'svelte';
import App from './App.svelte';

pressFeedback({ preset: 'calm' });
const start = () => void mount(App, { target: document.getElementById('app')! });

// Over plain http there's no offline copy and no share sheet: off to https.
// Installed, the app opens on the splash screen (index.html, switched on by public/boot.js; written by
// development/plans/splash-rollout). It has to be on screen before the first render takes the main
// thread, so the app mounts a frame later; App.svelte says `splash:ready` once the house stands.
if (location.protocol === 'http:' && location.hostname.endsWith('.ewolution.cloud')) {
  location.replace(location.href.replace('http:', 'https:'));
} else if (document.documentElement.classList.contains('splash')) {
  let started = false;
  const once = () => {
    if (started) return;
    started = true;
    start();
  };
  requestAnimationFrame(() => setTimeout(once));
  setTimeout(once, 100);
} else {
  start();
}

// The offline shell (public/sw.js). Production only: a worker in front of the dev server would cache
// the modules Vite is trying to hot-replace.
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  addEventListener('load', () => void navigator.serviceWorker.register('/sw.js').catch(() => {}));
}
