// Sakura Drift uses a 3D scene graph. Keep its controls consistent with the shader scenes.
(function () {
  'use strict';
  const query = new URLSearchParams(location.search);
  const key = 'infinite-ambient:sakura:v1';
  const get = id => document.getElementById('ia-' + id);
  let saved = {};
  try { saved = JSON.parse(localStorage.getItem(key)) || {}; } catch {}
  function save(name, value) {
    saved[name] = value;
    try { localStorage.setItem(key, JSON.stringify(saved)); } catch {}
  }
  const cap = (v, low, high) => Math.max(low, Math.min(v, high));
  const fixed = Number(query.get('scale'));
  const still = query.has('shot');
  let fps = Number(query.get('fps') || saved.fps || 30);
  if (![15, 30, 60].includes(fps)) fps = 30;
  let scale = fixed > 0 ? Math.round(cap(fixed, .2, 1) * 100) : saved.quality || 0;
  const panel = get('panel'), btn = get('btn'), volume = get('volume'), sound = get('sound');
  sound.checked = !query.has('mute') && !still && saved.sound !== false;
  volume.value = saved.volume ?? 62;
  get('volume-v').value = volume.value + '%';
  volume.addEventListener('input', () => {
    save('volume', +volume.value);
    get('volume-v').value = volume.value + '%';
    settings.onVolume?.(+volume.value);
  });
  sound.addEventListener('change', () => settings.onSound?.(sound.checked));
  get('fps').value = String(fps);
  if (![...get('quality').options].some(o => +o.value === scale)) {
    get('quality').add(new Option(scale + '%', String(scale)));
  }
  get('quality').value = String(scale);
  get('fps').onchange = e => { fps = +e.target.value; save('fps', fps); reset(); };
  get('quality').onchange = e => {
    scale = +e.target.value; save('quality', scale); reset(); settings.onResize?.();
  };

  function togglePanel() {
    const open = document.body.classList.toggle('panel');
    btn.setAttribute('aria-expanded', String(open));
    document.getElementById('help').classList.remove('show');
    if (open) sound.focus({preventScroll: true});
    else document.getElementById('scene').focus({preventScroll: true});
    window.revealControls?.();
  }
  btn.addEventListener('click', togglePanel);
  window.addEventListener('keydown', e => {
    if (still || e.ctrlKey || e.altKey || e.metaKey || e.repeat) return;
    if (e.code === 'KeyG' || (e.code === 'Escape' && document.body.classList.contains('panel'))) {
      e.preventDefault();
      togglePanel();
    }
  });
  if (still) document.body.classList.add('shot');

  // Budget frames against an absolute deadline, so 30 fps also works on 144 Hz screens.
  let next = 0, sampleStart = 0, count = 0, stable = 0, auto = 1;
  function reset() { next = sampleStart = count = stable = 0; }
  document.addEventListener('visibilitychange', reset);
  const settings = window.sakuraSettings = {
    start: cap(Number(query.get('t')) || 0, 0, 86400),
    still,
    noHint: still || query.has('nohint') || query.has('wallpaper'),
    wallpaper: query.has('wallpaper'),
    get volume() { return +volume.value; },
    get sound() { return sound.checked; },
    setSound(on) { sound.checked = on; save('sound', on); },
    pixelRatio(w, h) {
      if (scale) return scale / 100;
      return Math.min(devicePixelRatio || 1, w / h < .84 ? 1.55 : 1.78, Math.sqrt(2360000 / (w * h))) * auto;
    },
    frameDue(ms) {
      const interval = 1000 / fps;
      if (ms + .6 < next) return false;
      next = (next && ms - next < interval ? next : ms) + interval;
      return true;
    },
    measure(ms, canvas) {
      if (!sampleStart) { sampleStart = ms; return; }
      count++;
      const dt = ms - sampleStart;
      if (dt < 2500) return;
      const rate = count * 1000 / dt;
      get('res').textContent = canvas.width + ' × ' + canvas.height;
      get('rate').textContent = Math.round(rate) + ' fps';
      count = 0; sampleStart = ms;
      if (scale) return;
      stable = rate > .965 * fps ? stable + 1 : 0;
      let target = auto;
      if (rate < fps * .84) target = Math.max(.45, auto - .1);
      else if (stable >= 6) { target = Math.min(1, auto + .05); stable = 0; }
      if (target !== auto) { auto = target; settings.onResize?.(); }
    }
  };
})();
