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
// The splash screen's switch (#splash, written into index.html by plans/splash-rollout/launch.mjs).
// Copy this block to the end of the app's pre-paint script (public/boot.js or its equivalent, a
// script in <head> that runs before the first paint). TCGSL's public/boot.js is the original.
//
// The splash shows in the installed app only, or with ?splash for a look in a browser tab. It starts
// where the iOS launch image left the mark, plays once, then fades into the app once the first screen
// is in (the app dispatches `splash:ready`), and it never stays past 1.5 s: on a slow connection the
// app's skeletons take over. Once faded it leaves the DOM, which keeps it out of every view transition.
//
// The move waits for a painted frame (`splash-go`): a CSS animation's clock starts the moment its
// style applies, which can be long before the first frame reaches the screen, and iOS has swapped
// its launch image for the web view by then. Without the wait you see white, then the mark already
// part-way through its move. See learnings/offline-and-service-workers.md.
try {
  var standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  if (standalone || /[?&]splash\b/.test(location.search)) {
    var root = document.documentElement;
    root.classList.add('splash');
    // The launch image centres the mark on the whole screen. Should the page start below the
    // status bar (with viewport-fit=cover it doesn't), lift the mark by half the bar.
    var lift = (screen.height - innerHeight) / 2;
    if (standalone && innerHeight > innerWidth && lift > 0 && lift < 60) root.style.setProperty('--splash-lift', lift + 'px');
    // Clinch keeps its own motion setting on <html data-motion> (set just before this runs).
    var still = matchMedia('(prefers-reduced-motion: reduce)').matches || root.dataset.motion === 'reduced';
    var played = still;
    var ready = false;
    var gone = false;
    var leave = function () {
      if (gone) return;
      gone = true;
      root.classList.add('splash-out');
      setTimeout(function () {
        var splash = document.getElementById('splash');
        if (splash) splash.remove();
        root.classList.remove('splash', 'splash-out');
      }, still ? 220 : 340);
    };
    document.addEventListener('animationend', function (e) {
      if (e.animationName !== 'splash-glint') return;
      played = true;
      if (ready) leave();
    });
    addEventListener('splash:ready', function () {
      ready = true;
      if (played) leave();
    });
    // The frame after the splash's own first paint: rAF runs before a frame, so the second one is
    // the first moment the mark is known to have been on screen. `still` plays nothing at all, which
    // is also how reduced motion is honoured (the keyframe rules are the more specific ones).
    var going = false;
    var go = function () {
      if (going) return;
      going = true;
      if (!still) root.classList.add('splash-go');
      // From here, not from boot: a slow start must not eat the move.
      setTimeout(leave, 1500);
    };
    requestAnimationFrame(function () {
      requestAnimationFrame(go);
    });
    // Should frames be starved (the app opened into the background), start anyway: the splash can
    // never be left up without a way out.
    setTimeout(go, 400);
  } else {
    addEventListener('DOMContentLoaded', function () {
      var splash = document.getElementById('splash');
      if (splash) splash.remove();
    });
  }
} catch (e) {}
