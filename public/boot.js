// Applies the theme before first paint: light or dark, as saved on this device, else Dashboard's default
// (#ewo-config), else the system's. Mirrors src/lib/theme.svelte.ts.
try {
  var config = {};
  try {
    config = JSON.parse(document.getElementById('ewo-config').textContent) || {};
  } catch (e) {}
  var theme;
  try {
    theme = localStorage.getItem('ewo:theme');
  } catch (e) {}
  if (theme !== 'light' && theme !== 'dark') theme = config.theme;
  if (theme === 'light' || theme === 'dark') document.documentElement.dataset.theme = theme;
} catch (e) {}
