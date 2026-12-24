/* Телефон: один сжатый фильм. Кадры распаковывает видеочип, а показывает их прокрутка, вперёд и назад, без прыжков. */
(() => {
const root = document.documentElement; if (!root.classList.contains('vid')) return;
const $ = s => document.querySelector(s), clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const acts = [...document.querySelectorAll('.act')].map(el => ({ el, hold: el.firstElementChild, from: +el.dataset.from, to: +el.dataset.to, hit: el.dataset.hit ? el.dataset.hit.split(',').map(Number) : null }));
acts.forEach((a, i) => a.to = a.to || (acts[i + 1] ? acts[i + 1].from : 639));
const auto = []; acts.forEach((a, i) => { if (a.hit) auto.push(a.hit); if (acts[i + 1] && acts[i + 1].from > a.to) auto.push([a.to, acts[i + 1].from]); });
const stage = $('.stage'), cv = $('#screen'), g = cv.getContext('2d', { alpha: false }), top = $('.top'), K = REEL.k, G = REEL.gop, N = REEL.size.length, FW = 720, FH = 1280;

/* ---------- источник кадров: get(n) отдаёт готовую картинку или null, want(n, dir) готовит соседние ---------- */
function chip() {                                   // WebCodecs: сам фильм в памяти, рядом с текущим кадром держим 24 распакованных
  const off = [0]; for (const z of REEL.size) off.push(off.at(-1) + z); const data = new Uint8Array(off[N]); let got = 0, avail = 0;
  const slots = [], at = new Map(), pending = new Set(); let dec = null, pos = -1, c = 0, dir = 1, beat = 0;
  const near = i => { const k = (i - c) * dir; return k >= -5 && k <= 12; };
  function keep(fr) {
    const i = Math.round(fr.timestamp / 1000); pending.delete(i); beat = performance.now();
    if (!at.has(i) && (near(i) || Math.abs(i - c) < G + 2)) {
      let s = slots.length < 24 ? null : slots.reduce((a, b) => Math.abs(b.i - c) > Math.abs(a.i - c) ? b : a);
      if (!s) { const e = document.createElement('canvas'); e.width = FW; e.height = FH; s = { e, x: e.getContext('2d', { alpha: false }), i: -1 }; slots.push(s); }
      if (s.i < 0 || Math.abs(s.i - c) >= Math.abs(i - c)) { at.delete(s.i); s.x.drawImage(fr, 0, 0, FW, FH); s.i = i; at.set(i, s); }
    }
    fr.close(); plan();
  }
  function open() { pending.clear(); pos = -1; dec = new VideoDecoder({ output: keep, error: () => { dec = null; setTimeout(() => { open(); plan(); }, 60); } }); dec.configure({ codec: 'avc1.640020', codedWidth: FW, codedHeight: FH, optimizeForLatency: true }); }
  function plan() {
    if (!dec || dec.state !== 'configured') return;
    for (let k = 0; k <= 12 && pending.size < 10; k++) for (const q of k && k <= 3 ? [k, -k] : [k]) {
      const i = c + q * dir; if (i < 0 || i >= avail || at.has(i) || pending.has(i)) continue;
      const a = pos >= 0 && pos <= i && i - pos < G ? pos : i - i % G;
      for (let j = a; j <= i; j++) { pending.add(j); dec.decode(new EncodedVideoChunk({ type: j % G ? 'delta' : 'key', timestamp: j * 1000, data: data.subarray(off[j], off[j + 1]) })); }
      pos = i + 1; if (!beat) beat = performance.now();
    }
  }
  (async () => {
    for (let t = 0; got < off[N] && t < 6; t++) try {
      const r = await fetch('film-phone.bin?v=' + REEL.v, got ? { headers: { Range: `bytes=${got}-` } } : {}); if (!r.ok) throw 0; if (got && r.status !== 206) got = 0; const rd = r.body.getReader();
      for (;;) { const { done, value } = await rd.read(); if (done) break; data.set(value, got); got += value.length; const was = avail; while (avail < N && off[avail + 1] <= got) avail++; if (!was && avail) plan(); }
    } catch { await new Promise(r => setTimeout(r, 700)); }
  })();
  open();
  return {
    get last() { return avail - 1; }, get: n => at.get(n)?.e || null,
    close(n) { let b = null; for (const s of slots) if (s.i >= 0 && (!b || Math.abs(s.i - n) < Math.abs(b.i - n))) b = s; return b; },
    want(n, d) { c = n; if (d) dir = d; plan(); if (pending.size && performance.now() - beat > 400) { beat = performance.now(); try { dec.flush().catch(() => {}); pos = -1; } catch {} } }
  };
}
function seeker() {                                 // старый браузер: то же видео, перематываем по одному кадру
  const v = document.createElement('video'); v.muted = true; v.playsInline = true; v.preload = 'auto'; v.setAttribute('playsinline', ''); v.src = 'film-phone.mp4?v=' + REEL.v; let want = 0, have = -1;
  const e = document.createElement('canvas'); e.width = FW; e.height = FH; const x = e.getContext('2d', { alpha: false }), next = () => { if (!v.seeking && v.readyState && want !== have) { have = want; v.currentTime = (have + .5) / (30 * K); } };
  let shown = { e, i: -1 }; v.addEventListener('seeked', () => { x.drawImage(v, 0, 0, FW, FH); shown = { e, i: have }; next(); }); v.addEventListener('loadeddata', () => { have = -1; next(); }); v.load();
  return { get last() { return N - 1; }, get: n => shown.i === n ? e : null, close: () => shown.i >= 0 ? shown : null, want(n) { want = n; next(); } };
}

/* ---------- размеры и подписи ---------- */
let W, H, vh, box, tops = [], end = 0, reel = null, cur = 0, seen = -1, now = 0, solid = null, T = [];
function size() {
  W = stage.clientWidth; H = stage.clientHeight; vh = innerHeight; const s = Math.max(W / FW, H / FH); box = { w: FW * s, h: FH * s, x: (W - FW * s) / 2, y: (H - FH * s) * .3 };
  const cw = Math.min(FW, Math.round(W * (devicePixelRatio || 1))), ch = Math.round(cw * H / W); if (cv.width !== cw || cv.height !== ch) { cv.width = cw; cv.height = ch; seen = -1; }
  const y = scrollY; tops = acts.map(a => a.el.getBoundingClientRect().top + y); end = $('#film').getBoundingClientRect().bottom + y - vh; labels(cur);
}
function labels(f) {
  if (!T.length) T = [['tyre', 'Колесо', 74], ['disc', 'Тормоза', 118], ['coil', 'Стойка', -150], ['engine', 'Двигатель', -64], ['radiator', 'Радиатор', 96]].map(([k, t, l], i) => { const e = document.createElement('div'); e.className = 'tag ' + (l < 0 ? 'up' : 'dn'); e.style.setProperty('--l', Math.abs(l) + 'px'); e.innerHTML = `<b></b><i></i><span>${t}</span>`; $('#tags').append(e); return { e, p: LABELS.PHONE[k], i, o: 0 }; });
  for (const t of T) {
    const o = clamp((f - 176 - t.i * 5) / 9) * clamp((258 - f) / 10); if (!o && !t.o) continue; t.o = o;
    const q = clamp((f - 170) / 6, 0, t.p.length - 1.001), k = q | 0, u = q - k, a = t.p[k], b = t.p[k + 1];
    t.e.style.opacity = o; t.e.style.transform = `translate3d(${(box.x + (a[0] + (b[0] - a[0]) * u) * box.w).toFixed(1)}px,${(box.y + (a[1] + (b[1] - a[1]) * u) * box.h).toFixed(1)}px,0)`;
  }
}

/* ---------- прокрутка → место в фильме ---------- */
function where(y) {
  let i = 0; while (i < acts.length - 1 && y >= tops[i + 1]) i++;
  const a = acts[i], t1 = i < acts.length - 1 ? tops[i + 1] : end, p = clamp((y - tops[i]) / Math.max(1, t1 - tops[i])); if (!a.hit) return a.from + (a.to - a.from) * p;
  const k = .2, [h0, h1] = a.hit; return p < k ? a.from + (h0 - a.from) * p / k : h1 + (a.to - h1) * (p - k) / (1 - k);
}
let last = performance.now(), v = 0, lag = 0;
function tick(t) {
  requestAnimationFrame(tick); const dt = Math.min(.05, (t - last) / 1000); last = t; const y = scrollY;
  let i = 0; while (i < acts.length - 1 && y >= tops[i + 1] - vh * .3) i++;
  const show = i < acts.length - 1 && y > tops[i + 1] - vh * (acts[i].el.id === 'razbor' ? .88 : .65) ? -1 : i; if (show !== now) { if (now >= 0) acts[now].hold.classList.remove('on'); now = show; if (show >= 0) acts[show].hold.classList.add('on'); }   // текст гаснет раньше, чем уедет под шапку
  const s = y > end + vh - 80; if (s !== solid) { solid = s; top.classList.toggle('solid', s); }
  if (y > end + vh && Math.abs(cur - 639) < .5) return;
  const goal = Math.min(where(y), Math.max(0, reel.last) / K), d = goal - cur, far = Math.abs(d), was = cur;
  // догоняем прокрутку плавно: скорость растёт постепенно и ограничена, поэтому фильм не перескакивает
  let sp = Math.min(far * 6.5, Math.max(120, far * 1.5)); const z = d > 0 && auto.find(q => cur >= q[0] - 7 && cur < q[1] - 1 && goal > q[0]); if (z && far < 60) sp = 34;
  v += (sp * Math.sign(d) - v) * (1 - Math.exp(-dt * 14)); let step = v * dt; if (Math.abs(step) > far || step * d < 0) step = step * d < 0 ? 0 : d; cur += step; if (Math.abs(goal - cur) < .02) { cur = goal; v = 0; }
  let n = clamp(Math.round(cur * K), 0, N - 1); lag += ((seen < 0 ? 0 : Math.abs(seen - n)) - lag) * .1;
  if (lag > 5 && Math.abs(v) * K > 100) n = Math.min(N - 1 - (N - 1) % G, Math.round(n / G) * G);   // слабый телефон: на быстром ходу берём только опорные кадры
  reel.want(n, Math.sign(d));
  if (n !== seen) { let e = reel.get(n), m = n; if (!e) { const b = reel.close(n); if (b && (seen < 0 || Math.abs(b.i - n) < Math.abs(seen - n))) { e = b.e; m = b.i; } } if (e && m !== seen) { const k = cv.width / W; g.drawImage(e, box.x * k, box.y * k, box.w * k, box.h * k); seen = m; } }
  labels(seen < 0 ? cur : seen / K);
  for (const a of acts) if (a.hit) { const on = cur >= a.hit[0] + 8; if (on !== a.on) { if (on && a.on === false && cur - was < 4) cv.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.022) translateY(-5px)', offset: .18 }, { transform: 'scale(1.004) translateY(2px)', offset: .5 }, { transform: 'scale(1)' }], { duration: 380, easing: 'ease-out' }); a.on = on; a.el.classList.toggle('done', on); } }
}
let w0 = innerWidth, rt; addEventListener('resize', () => { if (innerWidth === w0) return; w0 = innerWidth; clearTimeout(rt); rt = setTimeout(size, 150); });
addEventListener('load', size); if (document.fonts) document.fonts.ready.then(size); size();
(async () => {
  let ok = false; try { ok = !!window.VideoDecoder && location.protocol !== 'file:' && (await VideoDecoder.isConfigSupported({ codec: 'avc1.640020', codedWidth: FW, codedHeight: FH, optimizeForLatency: true })).supported; } catch {}
  reel = ok ? chip() : seeker(); root.dataset.reel = ok ? 'chip' : 'seek'; requestAnimationFrame(tick);
})();
window.__phone = { get seen() { return seen / K; }, get f() { return cur; }, get now() { return now; }, get last() { return reel && reel.last / K; }, get tops() { return tops; } };
})();