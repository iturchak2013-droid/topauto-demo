(() => {
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const calm = document.documentElement.classList.contains('calm'), clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const film = $('#film'), stage = $('.stage'), cv = $('#screen'), g = cv.getContext('2d', { alpha: false });
const acts = $$('.act').map(el => ({ el, hold: el.firstElementChild, from: +el.dataset.from, key: +el.dataset.key, hit: el.dataset.hit ? el.dataset.hit.split(',').map(Number) : null }));
acts.forEach((a, i) => a.to = +a.el.dataset.to || (acts[i + 1] ? acts[i + 1].from : 639));
// отрезки, которые проигрываются сами: перелёт камеры к узлу и сама замена
const auto = []; acts.forEach((a, i) => { if (a.hit) auto.push(a.hit); if (acts[i + 1] && acts[i + 1].from > a.to) auto.push([a.to, acts[i + 1].from]); });

/* ---------- кадры: сначала каждый восьмой, потом остальные ---------- */
const web = location.protocol.startsWith('http');
let set = null;
function makeSet(name) {
  const list = FRAMES[name], n = list.length, S = { name, list, n, src: Array(n), bmp: Array(n), busy: Array(n), left: [] };
  const seen = new Set(), add = i => { if (i < n && !seen.has(i)) { seen.add(i); S.left.push(i); } };
  if (calm) acts.forEach(a => add(near(S, a.key))); else for (const st of [16, 8, 4, 2, 1]) for (let i = 0; i < n; i += st) add(i);
  add(n - 1); return S;
}
function near(S, f) { let a = 0, b = S.list.length - 1; while (a < b) { const m = (a + b) >> 1; if (S.list[m] < f) a = m + 1; else b = m; } return a > 0 && f - S.list[a - 1] < S.list[a] - f ? a - 1 : a; }
function pump(S) {
  // ближние к текущему кадру важнее, но только после грубой сетки
  while (S === set && S.run < 6 && S.left.length) {
    let k = 0;
    if (S.done > S.n / 8) { const c = near(S, cur); let best = 1e9; S.left.forEach((i, q) => { const d = i >= c - 4 ? Math.abs(i - c) : Math.abs(i - c) * 3; if (d < best) { best = d; k = q; } }); }
    const i = S.left.splice(k, 1)[0], url = `frames/${S.name}/${String(S.list[i]).padStart(4, '0')}.webp`; S.run++;
    const ok = v => { S.src[i] = v; S.run--; S.done++; dirty = true; pump(S); }, bad = () => { S.run--; pump(S); };
    if (web) fetch(url).then(r => r.ok ? r.blob() : Promise.reject()).then(ok, bad);
    else { const m = new Image(); m.onload = () => ok(m); m.onerror = bad; m.src = url; }
  }
}
let jobs = 0, dir = 1, lastC = 0;
function warm(S, c) {      // держим распакованными только соседние кадры, не больше трёх распаковок сразу
  if (c !== lastC) { dir = c > lastC ? 1 : -1; lastC = c; }
  const inside = i => { const k = (i - c) * dir; return k >= -3 && k <= 8; };
  for (let i = 0; i < S.n; i++) if (S.bmp[i] && !inside(i)) { if (S.bmp[i].close) S.bmp[i].close(); S.bmp[i] = null; }
  for (const k of [0, 1, -1, 2, 3, 4, 5, -2, 6, 7]) {
    const i = c + k * dir; if (jobs >= 3) return; if (i < 0 || i >= S.n || S.bmp[i] || S.busy[i] || !S.src[i]) continue;
    S.busy[i] = 1; jobs++; const m = S.src[i], done = v => { jobs--; S.busy[i] = 0; if (!v) return; if (S !== set || !(((i - lastC) * dir >= -3) && ((i - lastC) * dir <= 8))) { if (v.close) v.close(); return; } S.bmp[i] = v; dirty = true; };
    if (m instanceof Image) m.decode().then(() => done(m), () => done(null)); else createImageBitmap(m).then(done, () => done(null));
  }
}
const pic = (S, i) => S.bmp[i] || null;

/* ---------- размеры ---------- */
let W, H, box, tops = [], end = 0, ride = null, dirty = true, target = 0, cur = 0;
function size() {
  const phone = innerWidth / innerHeight < .8, name = phone ? 'p' : 'd';
  const r = stage.getBoundingClientRect(), d = Math.min(devicePixelRatio || 1, phone ? 2 : 1.5); W = r.width; H = r.height;
  const cw = Math.round(W * d), ch = Math.round(H * d); if (cv.width !== cw || cv.height !== ch) { cv.width = cw; cv.height = ch; }
  const iw = phone ? 720 : 1600, ih = phone ? 1280 : 900, s = Math.max(W / iw, H / ih); box = { s, w: iw * s, h: ih * s, x: (W - iw * s) * (phone ? .5 : .62), y: (H - ih * s) * (phone ? .3 : .5) };
  if (!set || set.name !== name) { set = makeSet(name); set.run = 0; set.done = 0; pump(set); tags(phone); }
  tops = acts.map(a => a.el.getBoundingClientRect().top + scrollY); end = film.getBoundingClientRect().bottom + scrollY - innerHeight;
  const sec = $('.ride'), row = $('.ride-row'); if (!calm) { const run = Math.max(0, row.scrollWidth - innerWidth); sec.style.setProperty('--run', run + 'px'); ride = { sec, row, run, x: ride ? ride.x : 0 }; }
  dirty = true;
}

/* ---------- подписи к деталям ---------- */
let T = [];
function tags(phone) {
  const L = phone ? [['tyre', 'Колесо', 74], ['disc', 'Тормоза', 118], ['coil', 'Стойка', -150], ['engine', 'Двигатель', -64], ['radiator', 'Радиатор', 96]]
    : [['tyre', 'Колесо', 104], ['disc', 'Тормозной диск', 150], ['coil', 'Стойка', -190], ['engine', 'Двигатель', -170], ['radiator', 'Радиатор', 170]];
  $('#tags').innerHTML = ''; T = L.map(([k, t, l], i) => { const e = document.createElement('div'); e.className = 'tag ' + (l < 0 ? 'up' : 'dn'); e.style.setProperty('--l', Math.abs(l) + 'px'); e.innerHTML = `<b></b><i></i><span>${t}</span>`; $('#tags').append(e); return { e, p: LABELS[phone ? 'PHONE' : 'CAM'][k], i }; });
}
function placeTags(f) {
  for (const { e, p, i } of T) {
    const a = 176 + i * 5, o = calm ? +(f > 200 && f < 258) : clamp((f - a) / 9) * clamp((258 - f) / 10);
    if (o <= 0) { if (e.style.opacity !== '0') e.style.opacity = 0; continue; }
    const q = clamp((f - 170) / 6, 0, p.length - 1.001), k = q | 0, u = q - k, x = p[k][0] * (1 - u) + p[k + 1][0] * u, y = p[k][1] * (1 - u) + p[k + 1][1] * u;
    e.style.opacity = o; e.style.transform = `translate(${(box.x + x * box.w).toFixed(1)}px,${(box.y + y * box.h).toFixed(1)}px)`;
  }
}

/* ---------- рисуем ---------- */
let shown = -1;
function draw(f) {
  const S = set, L = S.list; let c = near(S, f), a = L[c] > f && c ? c - 1 : c, b = Math.min(a + 1, S.n - 1);
  warm(S, c);
  let A = a, B = b; while (A > 0 && !pic(S, A)) A--; while (B < S.n - 1 && !pic(S, B)) B++;
  const pa = pic(S, A), pb = pic(S, B); let one = pa && pb ? (f - L[A] < L[B] - f ? pa : pb) : pa || pb;
  if (!one) { const i = [c, ...L.keys()].filter(i => S.src[i]).sort((x, y) => Math.abs(x - c) - Math.abs(y - c))[0]; if (i === undefined) return false; if (S.src[i] instanceof Image) one = S.src[i]; else return false; }
  const k = cv.width / W, put = m => g.drawImage(m, box.x * k, box.y * k, box.w * k, box.h * k); g.imageSmoothingQuality = 'high';
  if (pa && pb && A === a && B === b && a !== b && L[b] - L[a] <= 2) { const u = (f - L[a]) / (L[b] - L[a]), w = u; g.globalAlpha = 1; put(w >= 1 ? pb : pa); if (w > 0 && w < 1) { g.globalAlpha = w; put(pb); g.globalAlpha = 1; } }
  else put(one);
  shown = f; return true;
}
function where(y) {
  let i = 0; while (i < acts.length - 1 && y >= tops[i + 1]) i++;
  const a = acts[i], t1 = i < acts.length - 1 ? tops[i + 1] : end, p = clamp((y - tops[i]) / Math.max(1, t1 - tops[i])); if (calm) return { i, f: a.key };
  if (!a.hit) return { i, f: a.from + (a.to - a.from) * p };
  // замена детали не ждёт прокрутку: после короткого листания она проигрывается сама
  const k = .2, [h0, h1] = a.hit; return { i, f: p < k ? a.from + (h0 - a.from) * p / k : h1 + (a.to - h1) * (p - k) / (1 - k) };
}
let last = performance.now();
function tick(now) {
  requestAnimationFrame(tick); const dt = Math.min(.05, (now - last) / 1000); last = now; const y = scrollY, vh = innerHeight;
  if (y < end + vh) {
    const q = where(y); target = calm ? q.f : set.list[near(set, q.f)] ;
    const was = cur; let d = q.f - cur;
    if (calm) cur = target;
    else {
      if (Math.abs(d) > 150) cur = q.f - Math.sign(d) * 60; d = q.f - cur;
      let step = d * (1 - Math.exp(-dt * 6.5)); const z = d > 0 && auto.find(q => cur >= q[0] - 7 && cur < q[1] - 1 && target > q[0]);
      if (z && d < 60) step = Math.min(d, 34 * dt);          // свои отрезки идут с постоянной скоростью, около 0,6 секунды
      cur += step; if (Math.abs(d) < .6) cur += (target - cur) * (1 - Math.exp(-dt * 8)); if (Math.abs(target - cur) < .02) cur = target;
      const b = acts.find(a => a.hit && was < a.hit[0] + 8 && cur >= a.hit[0] + 8 && cur - was < 4);
      if (b) cv.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.022) translateY(-5px)', offset: .18 }, { transform: 'scale(1.004) translateY(2px)', offset: .5 }, { transform: 'scale(1)' }], { duration: 380, easing: 'ease-out' });
    }
    if (dirty || Math.abs(cur - shown) > .004) { dirty = false; if (!draw(cur)) dirty = true; placeTags(cur); }
    if (!calm) acts.forEach((a, i) => { const t = tops[i], b = i < acts.length - 1 ? tops[i + 1] : end + vh, en = i ? clamp((y - t + vh * .22) / (vh * .3)) : 1, ex = i < acts.length - 1 ? clamp((b - vh * .72 - y) / (vh * .3)) : 1, o = Math.min(en, ex).toFixed(3); if (a.o !== o) { a.o = o; a.hold.style.setProperty('--o', o); a.hold.style.visibility = o > 0 ? '' : 'hidden'; } });
    for (const a of acts) if (a.hit) { const v = calm || cur >= a.hit[0] + 8; if (v !== a.v) { a.v = v; a.el.classList.toggle('done', v); } }
  }
  if (ride && ride.run) { const x = clamp(y - ride.sec.offsetTop - $('.after').offsetTop, 0, ride.run); ride.x += (x - ride.x) * (1 - Math.exp(-dt * 9)); if (Math.abs(x - ride.x) < .1) ride.x = x; if (ride.x !== ride.p) { ride.p = ride.x; ride.row.style.transform = `translate3d(${-ride.x.toFixed(1)}px,0,0)`; } }
  const solid = y > end + vh - 80; if (solid !== tick.s) { tick.s = solid; $('.top').classList.toggle('solid', solid); }
}

/* ---------- признаки поломок ---------- */
const A = {
  knock: ['strut', 'Проверим ходовую', 'Чаще всего стучат стойки, втулки или шаровые опоры. На подъёмнике видно, какая деталь болтается.'],
  brake: ['disc', 'Проверим тормоза', 'Скрипят стёртые колодки или ржавый диск. Снимем колесо и посмотрим износ.'],
  pull: ['wheel', 'Сделаем развал-схождение', 'Колёса стоят под неверным углом, поэтому резина стирается с одного края. Выставим углы.'],
  smoke: ['engine', 'Посмотрим двигатель', 'Масло может уходить через изношенные кольца и цилиндры. После проверки станет ясно, нужна ли расточка.'],
  diesel: ['merc', 'Проверим топливную систему', 'На морозе подводят форсунки, насос и фильтр. Ремонтируем топливную систему дизелей.'],
  rust: ['rust', 'Обработаем днище', 'Соль с дорог разъедает металл снизу. Антикоррозийная обработка днища стоит от 30 000 ₽.']
};
$$('.picks button').forEach(b => b.addEventListener('click', () => {
  $$('.picks button').forEach(x => x.setAttribute('aria-pressed', x === b)); const [im, h, t] = A[b.dataset.k], box = $('.answer'), src = `img/${im}.webp`; const go = () => { $('#aimg').src = src; $('#ahead').textContent = h; $('#atext').textContent = t; box.classList.remove('swap'); };
  if (calm) return go(); box.classList.add('swap'); const m = new Image(); let n = 0; const both = () => ++n === 2 && $('.picks [aria-pressed=true]') === b && go(); m.onload = m.onerror = both; m.src = src; setTimeout(both, 200);
}));

/* фокус внутри бокового ряда не должен сдвигать страницу */
let rt; addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(size, 120); }); addEventListener('load', size); if (document.fonts) document.fonts.ready.then(size);
size(); cur = where(scrollY).f; requestAnimationFrame(tick);
window.__film = { get cur() { return cur; }, get target() { return target; }, get set() { return set; }, acts, get tops() { return tops; }, get end() { return end; } };
})();
