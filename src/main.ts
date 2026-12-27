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
mount(App, { target: document.getElementById('app')! });

// The offline shell (public/sw.js). Production only: a worker in front of the dev server would cache
// the modules Vite is trying to hot-replace.
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  addEventListener('load', () => void navigator.serviceWorker.register('/sw.js').catch(() => {}));
}
