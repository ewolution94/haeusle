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
// The sky before the first paint, too: Safari colours its bars from what it finds then, and never again.
// The same sun and colours as src/house/sky.ts, kept in step by tests/sky.test.mjs.
(function () {
  var mode;
  try {
    mode = JSON.parse(localStorage.getItem('haeusle:taste')).light;
  } catch (e) {}
  var d = new Date();
  var day = (Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) - Date.UTC(d.getFullYear(), 0, 1)) / 864e5;
  var tilt = -0.409 * Math.cos((2 * Math.PI * (day + 10)) / 365);
  var hour = d.getUTCHours() + d.getUTCMinutes() / 60 + 0.66;
  var h = Math.sin(0.89) * Math.sin(tilt) + Math.cos(0.89) * Math.cos(tilt) * Math.cos(((hour - 12) * Math.PI) / 12);
  if (mode === 'day') h = 0.6;
  if (mode === 'night') h = -0.4;
  var sky =
    h < -0.2 ? ['#141c46', '#26306b', '#4a4a8c', '#ffffff']
    : h < -0.02 ? ['#2b2f73', '#6b4f9c', '#f08a7b', '#ffffff']
    : h < 0.125 ? ['#4d6fc4', '#e79aa6', '#ffc27a', '#ffffff']
    : h < 0.35 ? ['#57aeea', '#a5d8f3', '#ffe3b0', '#0c2440']
    : ['#4fb4f2', '#97d7f7', '#def3f3', '#0c2440'];
  ['top', 'mid', 'low', 'ink'].forEach(function (k, i) {
    document.documentElement.style.setProperty('--sky-' + k, sky[i]);
  });
  var bar = document.querySelector('meta[name="theme-color"]');
  if (bar) bar.content = sky[0];
})();
