// Play the label's stream through the SoundCloud widget. No recording is bundled.
(function () {
  'use strict';
  const settings = window.sakuraSettings;
  if (settings.still || location.protocol === 'file:') return;
  const button = document.getElementById('music');
  const label = document.getElementById('songState');
  const credit = document.getElementById('credit');
  const labels = {
    paused: 'Play', waiting: 'Connecting', playing: 'Pause',
    retry: 'Tap for sound', error: 'Retry', slow: 'Buffering'
  };
  let wanted = settings.sound, active = true, ready = false, player;
  let serial = 0, last = 0, lastCall = -5000, timer, retryTimer, retries = 0;
  const allowed = () => wanted && active && !document.hidden && (settings.wallpaper || document.hasFocus());
  function paint(state) {
    if (button.dataset.state === state) return;
    button.dataset.state = state;
    label.textContent = labels[state];
    button.setAttribute('aria-pressed', String(state === 'playing'));
    button.setAttribute('aria-label', labels[state] + ' · Luv(sic) Part 6');
    credit.hidden = state === 'waiting';
  }
  function start() {
    if (!allowed()) return;
    if (!player && !document.getElementById('audioSource')) { prepare(); return; }
    if (!ready) return;
    clearTimeout(timer);
    lastCall = performance.now();
    paint('waiting');
    player.play();
    timer = setTimeout(() => { if (allowed()) paint('retry'); }, 4500);
  }
  function prepare() {
    if (!allowed()) return;
    const token = ++serial;
    clearTimeout(timer); clearTimeout(retryTimer);
    player = null; ready = false; last = 0;
    button.dataset.ready = 'no';
    document.getElementById('audioSource')?.remove();
    const frame = document.createElement('iframe');
    frame.id = 'audioSource';
    frame.hidden = true; frame.tabIndex = -1;
    frame.title = 'Luv(sic) Grand Finale / Part6 · SoundCloud';
    frame.setAttribute('aria-hidden', 'true');
    frame.allow = 'autoplay; encrypted-media';
    frame.src = 'https://w.soundcloud.com/player/?url=https%3A%2F%2Fapi.soundcloud.com%2Ftracks%2F80331646&visual=false&auto_play=true&show_artwork=false&show_comments=false&show_reposts=false&show_teaser=false&single_active=true';
    paint('waiting');
    document.body.appendChild(frame);
    function fail() {
      if (token !== serial) return;
      clearTimeout(timer); ready = false; player = null;
      frame.remove();
      if (!wanted) return;
      paint('error');
      if (retries++ === 0) retryTimer = setTimeout(() => {
        if (serial === token && !ready) prepare();
      }, 3500);
    }
    function attach() {
      if (token !== serial || !frame.isConnected) return;
      const api = window.SC?.Widget;
      if (!api) { fail(); return; }
      const widget = player = api(frame);
      const listen = (event, cb) => widget.bind(api.Events[event], v => {
        if (token === serial && frame.isConnected) cb(v);
      });
      listen('READY', () => {
        clearTimeout(timer); ready = true; button.dataset.ready = 'yes';
        widget.setVolume(settings.volume);
        if (!allowed()) widget.pause();
        else if (button.dataset.state !== 'playing') start();
      });
      listen('ERROR', fail);
      listen('PLAY', () => { if (!allowed()) widget.pause(); });
      listen('PLAY_PROGRESS', e => {
        if (!allowed() || !Number.isFinite(e.currentPosition) || e.currentPosition < 5 || last === e.currentPosition) return;
        last = e.currentPosition;
        button.dataset.ms = String(Math.floor(last));
        retries = 0; clearTimeout(timer); paint('playing');
        timer = setTimeout(() => { if (allowed()) paint('slow'); }, 6000);
      });
      listen('PAUSE', () => {
        if (!allowed() || button.dataset.state !== 'playing') return;
        clearTimeout(timer);
        paint('retry');
      });
      listen('FINISH', () => {
        last = 0; clearTimeout(timer);
        if (allowed()) { widget.seekTo(0); start(); }
      });
    }
    timer = setTimeout(fail, 32000);
    if (window.SC?.Widget) attach();
    else {
      const script = document.createElement('script');
      script.src = 'https://w.soundcloud.com/player/api.js';
      script.onload = attach; script.onerror = fail;
      document.head.appendChild(script);
    }
  }
  function pause() {
    if (ready) { clearTimeout(timer); player.pause(); }
    clearTimeout(retryTimer);
    paint('paused');
  }
  function change(on) {
    wanted = on;
    settings.setSound(wanted);
    if (wanted) start();
    else pause();
  }
  settings.onVolume = value => { if (ready) player.setVolume(value); };
  settings.onSound = change;
  window.musicControl = () => change(!wanted || ['retry', 'error'].includes(button.dataset.state));
  button.onclick = () => { window.musicControl(); button.blur(); };
  function sync() {
    if (!allowed()) pause();
    else if (button.dataset.state !== 'playing') start();
  }
  window.addEventListener('blur', () => { if (!settings.wallpaper) pause(); });
  window.addEventListener('focus', sync);
  window.addEventListener('pagehide', () => { active = false; pause(); });
  window.addEventListener('pageshow', () => { active = true; sync(); });
  document.addEventListener('visibilitychange', sync);

  // Browsers that block audible autoplay can unlock on the first flight gesture.
  function join(e) {
    if (!allowed() || button.dataset.state === 'playing' || !e.isTrusted || e.repeat) return;
    if (e.target.closest?.('#sound, #ia-panel, #ia-btn') || ['KeyY', 'KeyS'].includes(e.code)) return;
    if (e.type === 'click' && performance.now() - lastCall < 155) return;
    start();
  }
  for (const event of ['pointerdown', 'pointerup', 'keydown', 'touchend', 'click']) {
    window.addEventListener(event, join, {passive: true, capture: true});
  }
  paint('paused');
  sync();
})();

// Always wake navigation, even in silent and offline modes.
let idleTimer;
window.revealControls = () => {
  document.body.classList.remove('idle');
  clearTimeout(idleTimer);
  idleTimer = setTimeout(() => document.body.classList.add('idle'), 2800);
};
for (const name of ['pointermove', 'pointerdown', 'focusin']) {
  window.addEventListener(name, window.revealControls, {passive: true});
}
