/* Телефон: вместо сотен картинок одно видео. Каждая глава проигрывает свой отрезок и останавливается. */
(() => {
const root = document.documentElement; if (!root.classList.contains('vid')) return;
const $ = s => document.querySelector(s), clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const REST = { hero: 0, osmotr: 100, razbor: 240, tormoza: 314, stoyki: 356, radiator: 406, motor: 456, vyhlop: 512, sborka: 590, vydacha: 639 }, FPS = 30;
const acts = [...document.querySelectorAll('.act')].map(el => ({ el, hold: el.firstElementChild, from: +el.dataset.from, key: +el.dataset.key, rest: REST[el.id], hit: el.dataset.hit ? +el.dataset.hit.split(',')[0] : 0 }));
const stage = $('.stage'), cv = $('#screen'), g = cv.getContext('2d', { alpha: false }), v = document.createElement('video'), top = $('.top');
v.muted = true; v.defaultMuted = true; v.playsInline = true; v.preload = 'auto'; v.disablePictureInPicture = true; v.tabIndex = -1;
v.setAttribute('muted', ''); v.setAttribute('playsinline', ''); v.poster = 'frames/p/0000.webp'; v.src = 'film-phone.mp4'; cv.before(v); cv.style.opacity = 0;

let W, H, vh, box, tops = [], filmEnd = 0, now = -1, f = 0, goal = 0, job = 0, locked = false, solid = null;
function size() {
  W = stage.clientWidth; H = stage.clientHeight; vh = innerHeight; const s = Math.max(W / 720, H / 1280); box = { w: 720 * s, h: 1280 * s, x: (W - 720 * s) / 2, y: (H - 1280 * s) * .3 };
  cv.width = Math.min(W * 2, 900); cv.height = Math.round(cv.width * H / W);
  const y = scrollY; tops = acts.map(a => a.el.getBoundingClientRect().top + y); filmEnd = $('#film').getBoundingClientRect().bottom + y; tags(); update(f); scroll();
}
const paint = m => { const k = cv.width / W; g.drawImage(m, box.x * k, box.y * k, box.w * k, box.h * k); };
const cover = on => { cv.style.transition = on ? 'none' : 'opacity .35s'; cv.style.opacity = on ? 1 : 0; };

/* подписи к деталям */
let T = [];
function tags() {
  const L = [['tyre', 'Колесо', 74], ['disc', 'Тормоза', 118], ['coil', 'Стойка', -150], ['engine', 'Двигатель', -64], ['radiator', 'Радиатор', 96]];
  if (!T.length) T = L.map(([k, t, l], i) => { const e = document.createElement('div'); e.className = 'tag ' + (l < 0 ? 'up' : 'dn'); e.style.setProperty('--l', Math.abs(l) + 'px'); e.innerHTML = `<b></b><i></i><span>${t}</span>`; $('#tags').append(e); return { e, p: LABELS.PHONE[k], i, o: 0 }; });
}
function update(x) {
  f = x;
  for (const t of T) {
    const o = clamp((x - 176 - t.i * 5) / 9) * clamp((258 - x) / 10); if (!o && !t.o) continue; t.o = o;
    const q = clamp((x - 170) / 6, 0, t.p.length - 1.001), k = q | 0, u = q - k, a = t.p[k], b = t.p[k + 1];
    t.e.style.opacity = o; t.e.style.transform = `translate3d(${(box.x + (a[0] + (b[0] - a[0]) * u) * box.w).toFixed(1)}px,${(box.y + (a[1] + (b[1] - a[1]) * u) * box.h).toFixed(1)}px,0)`;
  }
  for (const a of acts) if (a.hit) { const d = x >= a.hit + 8; if (d !== a.d) { if (d && a.d === false && x < a.hit + 14 && !v.paused) bump(); a.d = d; a.el.classList.toggle('done', d); } }
}
const bump = () => v.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.022) translateY(-5px)', offset: .18 }, { transform: 'scale(1.004) translateY(2px)', offset: .5 }, { transform: 'scale(1)' }], { duration: 380, easing: 'ease-out' });

/* видео */
const rvfc = 'requestVideoFrameCallback' in v; let watching = false;
function watch() { if (watching) return; watching = true; rvfc ? v.requestVideoFrameCallback(step) : requestAnimationFrame(t => step(t, null)); }
function step(t, m) {
  watching = false; const x = (m ? m.mediaTime : v.currentTime) * FPS; if (v.seeking) return watch(); update(x);
  if (x >= goal - .6) { v.pause(); return; }
  const r = x < (now ? acts[now - 1].rest : 0) - 3 ? 2 : 1; if (v.playbackRate !== r) v.playbackRate = r;
  if (!v.paused) watch();
}
function play() {
  if (f >= goal - .6 || locked) return; const p = v.play(); watch();
  if (p) p.catch(e => { if (e.name === 'NotAllowedError') { locked = true; still(now); } });
}
function cut(to, then) {           // прыжок назад или через несколько глав: мягкая подмена кадра
  const id = ++job; v.pause(); if (v.readyState >= 2 && !locked) { paint(v); cover(true); }
  v.addEventListener('seeked', () => { if (id !== job) return; update(to); setTimeout(() => id === job && cover(false), 40); if (then) then(); }, { once: true });
  v.currentTime = to / FPS + .004;
}
function still(i) { const id = job, m = new Image(); m.src = `frames/p/${String(acts[i].key).padStart(4, '0')}.webp`; m.decode().then(() => { if (i === now && id === job && (locked || v.readyState < 2)) { paint(m); cover(true); update(acts[i].rest); f = 0; } }, () => {}); }
function go(i) {
  goal = acts[i].rest; if (locked || v.error) return still(i);
  if (v.readyState < 1) { if (i) still(i); return; }
  if (goal < f - 1) return cut(goal); if (i > 1 && f < acts[i - 2].rest - 1) return cut(acts[i].from, play);
  play();
}
v.addEventListener('loadedmetadata', () => { if (now > 0) cut(acts[now].rest); });
v.addEventListener('playing', () => { if (!v.seeking) cover(false); });
v.addEventListener('error', () => still(Math.max(now, 0)));
const unlock = () => { if (!locked) return; locked = false; v.play().then(() => { v.pause(); cut(acts[now].from, play); }, () => { locked = true; }); };
addEventListener('touchend', unlock, { passive: true }); addEventListener('click', unlock);
document.addEventListener('visibilitychange', () => { if (!document.hidden && !v.seeking) play(); });

/* прокрутка только выбирает главу, сама она ничего не рисует */
function scroll() {
  const y = scrollY; let i = 0; while (i < acts.length - 1 && y >= tops[i + 1] - vh * .35) i++;
  if (i !== now) { if (now >= 0) acts[now].hold.classList.remove('on'); now = i; acts[i].hold.classList.add('on'); go(i); }
  const s = y > filmEnd - 80; if (s !== solid) { solid = s; top.classList.toggle('solid', s); }
}
addEventListener('scroll', scroll, { passive: true });
let w0 = innerWidth, rt; addEventListener('resize', () => { if (innerWidth === w0) return; w0 = innerWidth; clearTimeout(rt); rt = setTimeout(size, 150); });
addEventListener('load', size); if (document.fonts) document.fonts.ready.then(size); size();
window.__phone = { v, get f() { return f; }, get now() { return now; }, get goal() { return goal; }, get locked() { return locked; }, acts, get tops() { return tops; } };
})();