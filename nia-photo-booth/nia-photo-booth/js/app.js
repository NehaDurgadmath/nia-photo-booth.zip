/* The booth itself: camera, countdown, drawing the picture, stickers, saving. */
const $ = id => document.getElementById(id), view = $('view'), vc = view.getContext('2d');
const MODELS = ['Bow cat', 'Penguin', 'Puppy', 'Matcha cat', 'Froggy', 'Bow penguin', 'Duckling', 'Shark cat', 'Teddy'], TINT = ['#ffd3e2', '#cfe6fb', '#fff0c2', '#d9f0d0', '#e6dbff'];
const st = { frame: FRAMES[0], shots: [], cur: 0, bg: null, look: 'None', zoom: 100, timer: 3, all: true, scope: 'all', items: [], sel: -1, title: '', sub: '', facing: 'user', busy: false, font: 'fat', color: '#ff4f92' };
let stream, video = document.createElement('video'), layers = {}, dirty = true, liveCut = null, cutting = false, own = [], actx;
video.playsInline = video.muted = true;
const hint = t => $('hint').textContent = t;
const live = () => stream && video.readyState >= 2;

/* ---------- looks (made with blend modes so they work in every browser) ---------- */
const wash = (c, w, h, mode, col, a = 1) => { c.globalCompositeOperation = mode; c.globalAlpha = a; box(c, 0, 0, w, h, col); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; };
const punch = (c, w, h, a, mode = 'soft-light') => { const k = mkCanvas(w, h); k.getContext('2d').drawImage(c.canvas, 0, 0, w, h, 0, 0, w, h); c.globalCompositeOperation = mode; c.globalAlpha = a; c.drawImage(k, 0, 0); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; };
let grainC; function grain(c, w, h, a) { if (!grainC) { grainC = mkCanvas(256, 256); const x = grainC.getContext('2d'), d = x.createImageData(256, 256); for (let i = 0; i < d.data.length; i += 4) { d.data[i] = d.data[i + 1] = d.data[i + 2] = Math.random() * 255; d.data[i + 3] = 255; } x.putImageData(d, 0, 0); } c.globalCompositeOperation = 'overlay'; c.globalAlpha = a; c.fillStyle = c.createPattern(grainC, 'repeat'); c.fillRect(0, 0, w, h); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; }
const edge = (c, w, h, a) => box(c, 0, 0, w, h, rad(c, w / 2, h / 2, Math.hypot(w, h) * .56, [0, 'rgba(0,0,0,0)'], [.6, 'rgba(0,0,0,0)'], [1, `rgba(0,0,0,${a})`]));
const LOOKS = {
  'None': () => {},
  'Black and white': (c, w, h) => { wash(c, w, h, 'saturation', '#808080'); punch(c, w, h, .55); },
  'Booth 1965': (c, w, h) => { wash(c, w, h, 'saturation', '#808080'); punch(c, w, h, .9, 'overlay'); grain(c, w, h, .22); edge(c, w, h, .5); },
  'Old film': (c, w, h) => { wash(c, w, h, 'saturation', '#808080', .45); wash(c, w, h, 'multiply', '#ffe2b0', .75); wash(c, w, h, 'lighten', '#3a2438', .8); grain(c, w, h, .16); edge(c, w, h, .4); },
  'Golden hour': (c, w, h) => { wash(c, w, h, 'soft-light', '#ff9a2e', .55); wash(c, w, h, 'screen', '#5a2a00', .5); punch(c, w, h, .25); },
  'Rosy': (c, w, h) => { wash(c, w, h, 'soft-light', '#ff6fa8', .5); wash(c, w, h, 'screen', '#5a1a38', .45); },
  'Soft glow': (c, w, h) => { const k = mkCanvas(w / 14, h / 14); k.getContext('2d').drawImage(c.canvas, 0, 0, w, h, 0, 0, k.width, k.height); c.globalCompositeOperation = 'screen'; c.globalAlpha = .38; c.imageSmoothingQuality = 'high'; c.drawImage(k, 0, 0, w, h); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; wash(c, w, h, 'soft-light', '#ffe0ea', .35); },
  'Cool blue': (c, w, h) => { wash(c, w, h, 'soft-light', '#3f8fff', .5); wash(c, w, h, 'lighten', '#14264a', .7); },
  'Matcha': (c, w, h) => { wash(c, w, h, 'soft-light', '#8fc46a', .5); wash(c, w, h, 'lighten', '#24381c', .7); wash(c, w, h, 'multiply', '#fffbe0', .8); },
  'Y2K flash': (c, w, h) => { punch(c, w, h, .8, 'overlay'); box(c, 0, 0, w, h, rad(c, w / 2, h * .42, Math.hypot(w, h) * .4, 'rgba(255,255,255,.28)', 'rgba(255,255,255,0)')); edge(c, w, h, .55); grain(c, w, h, .1); },
  'Pop colour': (c, w, h) => { punch(c, w, h, .7); wash(c, w, h, 'saturation', '#ff0040', .28); },
  'Lilac haze': (c, w, h) => { wash(c, w, h, 'soft-light', '#9a6bff', .6); wash(c, w, h, 'screen', '#3a1f5a', .5); },
  'Pink duotone': (c, w, h) => { wash(c, w, h, 'saturation', '#808080'); wash(c, w, h, 'multiply', '#ffd0e4'); wash(c, w, h, 'screen', '#7a0f4a'); }
};

/* ---------- one photo, sized for one window ---------- */
function cover(c, src, w, h, ty = .5) { const z = Math.max(w / src.width, h / src.height), a = src.width * z, b = src.height * z; c.drawImage(src, (w - a) / 2, (h - b) * ty, a, b); }
const person = mkCanvas(1, 1);
function develop(k, src, mask, bg, w, h, look, zoom) {
  k.width = w; k.height = h; const c = k.getContext('2d'); c.imageSmoothingQuality = 'high'; const s = bg && scene(bg);
  if (s && mask) { cover(c, s, w, h); if (person.width !== src.width || person.height !== src.height) { person.width = src.width; person.height = src.height; } const p = person.getContext('2d'); p.globalCompositeOperation = 'copy'; p.imageSmoothingQuality = 'high'; p.drawImage(mask, 0, 0, src.width, src.height); p.globalCompositeOperation = 'source-in'; p.drawImage(src, 0, 0); const z = Math.max(w / src.width, h / src.height) * zoom / 100, a = src.width * z, b = src.height * z; c.drawImage(person, (w - a) / 2, b > h ? (h - b) * .4 : h - b, a, b); }
  else cover(c, src, w, h, .4);
  LOOKS[look](c, w, h); return k;
}
const SMAX = 1500;
function shotPic(sh, s) { const key = [s.w, s.h, sh.bg, sh.mask ? 1 : 0, st.look, st.zoom].join(); sh.pics ||= {}; if (sh.pics.key !== key) { sh.pics = { key, k: develop(mkCanvas(1, 1), sh.src, sh.mask, sh.bg, Math.round(s.w), Math.round(s.h), st.look, st.zoom) }; } return sh.pics.k; }

/* ---------- the whole picture ---------- */
function layer(f) { const key = f.id + '|' + st.title + '|' + st.sub; if (layers.key === key) return layers; const T = { title: st.title, sub: st.sub }; const mk = fn => { const k = mkCanvas(f.w, f.h); fn.call(f, k.getContext('2d'), T); return k; }; return layers = { key, bg: mk(f.bg), over: mk(f.over) }; }
/* same layers at screen size, so the live view stays quick */
function screenLayer(f) { const L = layer(f), k = view.width + 'x' + view.height; if (L.k === k) return L.s; const z = a => { const n = mkCanvas(view.width, view.height), x = n.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(a, 0, 0, n.width, n.height); return n; }; L.k = k; return L.s = { bg: z(L.bg), over: z(L.over) }; }
function inWindow(c, s, fn) { if (s.mask) { const k = mkCanvas(s.w, s.h), x = k.getContext('2d'); fn(x, 0, 0); x.globalCompositeOperation = 'destination-in'; x.drawImage(s.mask, 0, 0, s.w, s.h); c.drawImage(k, s.x, s.y); } else tilt(c, s, () => { slotPath(c, s); c.save(); c.clip(); fn(c, s.x, s.y); c.restore(); }); }
function empty(c, x, y, s, i) { box(c, x, y, s.w, s.h, TINT[i % 5]); const z = Math.min(s.w, s.h) * 1.02; c.drawImage(sprite(MODELS[i % MODELS.length], false), x + s.w / 2 - z / 2, y + s.h - z * .86, z, z); }
const liveK = mkCanvas(1, 1), camK = mkCanvas(1, 1);
function grab() { const w = video.videoWidth, h = video.videoHeight; if (camK.width !== w || camK.height !== h) { camK.width = w; camK.height = h; } const c = camK.getContext('2d'); c.save(); if (st.facing === 'user') { c.translate(w, 0); c.scale(-1, 1); } c.drawImage(video, 0, 0); c.restore(); return camK; }
const copyOf = k => { const n = mkCanvas(k.width, k.height); n.getContext('2d').drawImage(k, 0, 0); return n; };
function textItem(c, it) { txt(c, it.text, 0, 0, 100, it.font, it.color, { w: it.font === 'round' ? 700 : 400, stroke: it.color === '#ffffff' ? INK : '#ffffff', lw: 14 }); }
function itemSize(it) { if (it.type === 'text') { vc.save(); vc.font = `400 100px "${FONT[it.font]}"`; const w = vc.measureText(it.text).width + 30; vc.restore(); return [w, 130]; } if (it.type === 'img') { const z = 200 / Math.max(it.img.width, it.img.height); return [it.img.width * z, it.img.height * z]; } return [214, 214]; }
function drawItem(c, it) { c.save(); c.translate(it.x, it.y); c.rotate(it.rot * Math.PI / 180); c.scale(it.s, it.s); if (it.type === 'text') textItem(c, it); else if (it.type === 'img') { const [w, h] = itemSize(it); c.drawImage(it.img, -w / 2, -h / 2, w, h); } else { c.restore(); stick(c, it.name, it.x, it.y, 200 * it.s, it.rot); return; } c.restore(); }
function render(c, f, showLive) {
  const L = showLive ? screenLayer(f) : layer(f), z = showLive ? Math.min(1, vz * dpr) : 1; c.drawImage(L.bg, 0, 0, f.w, f.h);
  f.slots.forEach((s, i) => inWindow(c, s, (x, a, b) => {
    if (showLive && i === st.cur && live() && (st.busy || !st.shots[i])) { const cut = st.bg && liveCut; develop(liveK, cut ? liveCut.src : grab(), cut ? liveCut.mask : null, st.bg, Math.ceil(s.w * z), Math.ceil(s.h * z), st.look, st.zoom); x.drawImage(liveK, a, b, s.w, s.h); }
    else if (st.shots[i]) x.drawImage(shotPic(st.shots[i], s), a, b, s.w, s.h); else empty(x, a, b, s, i);
  }));
  c.drawImage(L.over, 0, 0, f.w, f.h); st.items.forEach(it => drawItem(c, it));
}
let vz = 1, dpr = 1;
function size() { const r = $('stage').getBoundingClientRect(), f = st.frame; dpr = Math.min(2, devicePixelRatio || 1); vz = Math.min((r.width - 8) / f.w, (r.height - 8) / f.h); view.style.width = f.w * vz + 'px'; view.style.height = f.h * vz + 'px'; view.width = Math.round(f.w * vz * dpr); view.height = Math.round(f.h * vz * dpr); dirty = true; }
function loop() {
  if (document.hidden) return setTimeout(() => requestAnimationFrame(loop), 300);
  const isLive = st.cur >= 0 && live() && (st.busy || !st.shots[st.cur]);
  if (dirty || isLive) { dirty = false; const f = st.frame, z = view.width / f.w; vc.setTransform(z, 0, 0, z, 0, 0); vc.imageSmoothingQuality = 'high'; render(vc, f, true);
    if (st.cur >= 0) { const s = f.slots[st.cur]; vc.save(); vc.setLineDash([16 / vz * .6, 10 / vz * .6]); if (s.mask) { vc.strokeStyle = '#ff2f7e'; vc.lineWidth = 3 / vz; vc.strokeRect(s.x, s.y, s.w, s.h); } else tilt(vc, s, () => { slotPath(vc, s); vc.strokeStyle = '#ff2f7e'; vc.lineWidth = 3 / vz; vc.stroke(); }); vc.restore(); }
    const it = st.items[st.sel]; if (it) { const [w, h] = itemSize(it).map(v => v * it.s / 2); at(vc, it.x, it.y, it.rot, 1, c => { c.setLineDash([8 / vz, 6 / vz]); c.strokeStyle = '#ff2f7e'; c.lineWidth = 2 / vz; c.strokeRect(-w, -h, w * 2, h * 2); c.setLineDash([]); circ(c, w, h, 13 / vz, '#ff2f7e', '#fff', 3 / vz); circ(c, -w, -h, 13 / vz, INK, '#fff', 3 / vz); path(c, `M${-w - 5 / vz} ${-h - 5 / vz} l${10 / vz} ${10 / vz} m0 ${-10 / vz} l${-10 / vz} ${10 / vz}`, null, '#fff', 3 / vz); }); }
  }
  if (isLive && st.bg && !cutting && !st.busyShot) { cutting = true; const src = copyOf(small(grab())); Cutout.run(src).then(mask => liveCut = { src, mask }).catch(cutFail).finally(() => cutting = false); }
  requestAnimationFrame(loop);
}
const smallK = mkCanvas(1, 1); function small(k) { const z = Math.min(1, 720 / k.width); if (z === 1) return k; smallK.width = k.width * z; smallK.height = k.height * z; smallK.getContext('2d').drawImage(k, 0, 0, smallK.width, smallK.height); return smallK; }
let failed = false; function cutFail() { if (failed) return; failed = true; st.bg = null; st.shots.forEach(s => s && (s.bg = null)); liveCut = null; mark(); hint('Backgrounds could not load here. Check the internet, then pick one again.'); dirty = true; }

/* ---------- camera and shooting ---------- */
async function camOn() {
  if (!navigator.mediaDevices?.getUserMedia) return $('startmsg').textContent = 'This browser will not share the camera here. Open the https link in Chrome, Edge or Safari, or use your own photos.';
  try { stream?.getTracks().forEach(t => t.stop()); $('startmsg').textContent = 'Say yes when the browser asks for the camera.'; stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: st.facing, width: { ideal: 1280 }, height: { ideal: 960 } }, audio: false }); video.srcObject = stream; await video.play(); $('start').hidden = true; liveCut = null; if (st.cur < 0) st.cur = nextEmpty(); status(); }
  catch (e) { stream = null; $('start').hidden = false; $('startmsg').textContent = e.name === 'NotAllowedError' ? 'The camera is blocked. Tap the camera icon in the address bar, allow it, then try again.' : e.name === 'NotFoundError' ? 'No camera found on this device. You can use your own photos instead.' : 'Another app may be using the camera. Close it and try again.'; }
}
const nextEmpty = () => { const i = st.frame.slots.findIndex((_, i) => !st.shots[i]); return i; };
function status() { const n = st.frame.slots.length, done = st.frame.slots.filter((_, i) => st.shots[i]).length; dirty = true;
  if (st.cur < 0) hint(done === n ? 'All done. Save it, tap a photo to redo it, or press the pink button to start over.' : 'Tap a window to start.'); else hint(st.shots[st.cur] && !st.busy ? `Photo ${st.cur + 1} picked. Press the pink button to take it again.` : `Photo ${st.cur + 1} of ${n}`); }
function beep(f, d, type = 'sine', v = .12) { try { actx ||= new (window.AudioContext || webkitAudioContext)(); const o = actx.createOscillator(), g = actx.createGain(); o.type = type; o.frequency.value = f; g.gain.setValueAtTime(v, actx.currentTime); g.gain.exponentialRampToValueAtTime(.001, actx.currentTime + d); o.connect(g).connect(actx.destination); o.start(); o.stop(actx.currentTime + d); } catch {} }
const wait = ms => new Promise(r => setTimeout(r, ms));
async function countdown(n) { const k = $('count'); for (let i = n; i > 0; i--) { k.textContent = i; k.classList.remove('go'); void k.offsetWidth; k.classList.add('go'); beep(i === 1 ? 990 : 660, .16); await wait(1000); } k.textContent = ''; }
async function snap() {
  const i = st.cur; await countdown(st.shots[i] ? st.timer || 3 : st.timer); if (!live()) return false;
  const sh = { src: copyOf(grab()), bg: st.bg }; $('flash').classList.remove('on'); void $('flash').offsetWidth; $('flash').classList.add('on'); beep(1800, .05, 'square', .06); setTimeout(() => beep(1200, .07, 'square', .06), 70);
  if (sh.bg) { st.busyShot = true; hint('Cutting you out...'); try { sh.mask = await Cutout.run(sh.src); } catch { cutFail(); } st.busyShot = false; }
  st.shots[i] = sh; liveCut = null; return true;
}
async function shoot() {
  if (st.busy) { st.stop = true; return; } if (!live()) return camOn();
  if (st.cur < 0) { if (nextEmpty() < 0) st.shots = []; st.cur = nextEmpty(); }
  st.busy = true; st.stop = false; st.sel = -1; $('shoot').setAttribute('aria-label', 'Stop'); const again = !!st.shots[st.cur];
  do { status(); if (!await snap()) break; st.cur = nextEmpty(); status(); if (st.cur >= 0 && st.all && !again) await wait(700); } while (st.cur >= 0 && st.all && !again && !st.stop);
  st.busy = false; $('shoot').setAttribute('aria-label', 'Take photo'); status();
}
async function addPics(files) { let i = st.cur >= 0 ? st.cur : 0; const n = st.frame.slots.length; for (const f of files) { try { st.shots[i] = { src: fit(await loadImg(f), SMAX), bg: st.bg }; } catch { hint('That file did not open. Try a JPG or PNG.'); continue; } i = (i + 1) % n; } await cutAll(); st.cur = nextEmpty(); if (st.shots.some(Boolean)) $('start').hidden = true; status(); }
async function cutAll() { const todo = st.shots.filter(s => s && s.bg && !s.mask); if (todo.length) hint('Cutting you out...'); for (const s of todo) { try { s.mask = await Cutout.run(s.src); dirty = true; } catch { cutFail(); break; } } }

/* ---------- choosing things ---------- */
function setFrame(f) { if (st.busy) return; st.frame = f; st.title = f.title || ''; st.sub = f.sub || ''; st.items = []; st.sel = -1; st.cur = nextEmpty(); $('ttl').value = st.title; $('sub').value = st.sub; $('framewords').hidden = f.title === undefined; size(); mark(); status(); }
async function setBg(id) { failed = false; const one = st.scope === 'one' && st.cur >= 0 && st.shots[st.cur]; if (one) st.shots[st.cur].bg = id; else { st.bg = id; st.shots.forEach(s => s && (s.bg = id)); } mark(); dirty = true; if (id) { if (live()) hint('Getting the scene ready...'); await cutAll(); try { await Cutout.load(); } catch { cutFail(); return; } } status(); }
function mark() { const s1 = st.scope === 'one' && st.cur >= 0 && st.shots[st.cur] ? st.shots[st.cur].bg : st.bg; document.querySelectorAll('[data-frame]').forEach(b => b.setAttribute('aria-pressed', b.dataset.frame === st.frame.id)); document.querySelectorAll('[data-scene]').forEach(b => b.setAttribute('aria-pressed', b.dataset.scene === s1)); document.querySelectorAll('[data-look]').forEach(b => b.setAttribute('aria-pressed', b.dataset.look === st.look)); }
function add(it) { st.items.push({ rot: Math.random() * 16 - 8, x: st.frame.w * (.35 + Math.random() * .3), y: st.frame.h * (.35 + Math.random() * .3), s: Math.min(st.frame.w, 1100) / 900, ...it }); st.sel = st.items.length - 1; dirty = true; }
function decorate() { const f = st.frame, names = Object.values(STICKERS).filter(s => s.group !== 'Words'), theme = pick(Math.random, [['Cats', 'Cute'], ['Penguins', 'Cute'], ['Flowers', 'Friends'], ['Food', 'Cute'], ['Party', 'Cute']]), pool = names.filter(s => theme.includes(s.group)).sort(() => Math.random() - .5); st.items = st.items.filter(i => !i.auto); const spots = []; f.slots.forEach(s => spots.push([s.x + s.w * .03, s.y + s.h * .95], [s.x + s.w * .97, s.y + s.h * .06])); spots.sort(() => Math.random() - .5).slice(0, 9).forEach(([x, y], i) => st.items.push({ auto: 1, name: pool[i % pool.length].name, x, y, s: Math.min(f.slots[0].w, f.slots[0].h) / 200 * (.36 + Math.random() * .14), rot: Math.random() * 30 - 15 })); if (Math.random() < .8) { const w = pick(Math.random, Object.values(STICKERS).filter(s => s.group === 'Words')).name, s = pick(Math.random, f.slots); st.items.push({ auto: 1, name: w, x: s.x + s.w * .2, y: s.y + s.h * .16, s: Math.min(s.w, s.h) / 420, rot: -8 }); } st.sel = -1; dirty = true; }

/* ---------- panels ---------- */
function chips(id, list, cb) { const h = $(id); h.replaceChildren(...list.map((n, i) => { const b = document.createElement('button'); b.textContent = n; b.setAttribute('aria-pressed', i === 0); b.onclick = () => { [...h.children].forEach(x => x.setAttribute('aria-pressed', x === b)); cb(n); }; return b; })); }
function card(label, pic, key, val, onclick, onDel) { const b = document.createElement('button'); b.className = 'card'; b.dataset[key] = val; b.onclick = onclick; if (pic) b.append(pic); if (label) b.append(label); if (!onDel) return b; const w = document.createElement('div'); w.className = 'wrap'; const d = document.createElement('button'); d.className = 'del'; d.textContent = '×'; d.setAttribute('aria-label', 'Delete ' + label); d.onclick = onDel; w.append(b, d); return w; }
/* small preview: ready-made file if there is one, else drawn now */
function thumbFrame(f, max = 340) { const z = Math.min(1, max / Math.max(f.w, f.h)), big = mkCanvas(f.w, f.h), c = big.getContext('2d'), T = { title: f.title, sub: f.sub }; f.bg(c, T); f.slots.forEach((s, i) => inWindow(c, s, (x, a, b) => empty(x, a, b, s, i))); f.over(c, T); const k = mkCanvas(f.w * z, f.h * z), x = k.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(big, 0, 0, k.width, k.height); return k; }
function pic(id, w, h, draw) { if (!window.THUMBS?.[id]) return draw(); const i = new Image(); i.alt = ''; i.width = w; i.height = h; i.src = THUMBS[id]; return i; }
let fgroup = 'All', sgroup = 'All', kgroup = 'Cats';
function showFrames() { const list = [...own, ...FRAMES].filter(f => fgroup === 'All' || f.group === fgroup); $('fgrid').replaceChildren(...list.map(f => card(f.name, f.mine ? thumbFrame(f) : pic(f.id, f.w, f.h, () => thumbFrame(f)), 'frame', f.id, () => setFrame(f), f.mine && (async () => { await DB.del('themes', f.id).catch(() => {}); own = own.filter(o => o !== f); if (st.frame === f) setFrame(FRAMES[0]); frameChips(); showFrames(); })))); mark(); }
function frameChips() { const g = [...new Set(FRAMES.map(f => f.group))]; fgroup = 'All'; chips('fchips', ['All', ...(own.length ? ['My themes'] : []), ...g], n => { fgroup = n; showFrames(); }); }
function shrink(k) { const t = mkCanvas(320, 240); const c = t.getContext('2d'); c.imageSmoothingQuality = 'high'; cover(c, k, 320, 240); return t; }
function showScenes() { $('sgrid').replaceChildren(...SCENES.filter(s => sgroup === 'All' || s.group === sgroup).map(s => card(s.name, s.mine ? shrink(scene(s.id)) : pic(s.id, 320, 240, () => shrink(scene(s.id))), 'scene', s.id, () => setBg(s.id), s.mine && (async () => { await DB.del('scenes', s.id).catch(() => {}); SCENES.splice(SCENES.indexOf(s), 1); if (st.bg === s.id) st.bg = null; st.shots.forEach(x => x && x.bg === s.id && (x.bg = null)); delete _bg[s.id]; sceneChips(); showScenes(); dirty = true; })))); mark(); }
function sceneChips() { sgroup = 'All'; chips('schips', ['All', ...new Set(SCENES.map(s => s.group))], n => { sgroup = n; showScenes(); }); }
function addScene(rec, img) { const k = fit(img, 1600); SCENES.unshift({ id: rec.id, name: 'My picture', group: 'Mine', mine: true }); _bg[rec.id] = k; }
const small96 = {}; function stickThumb(n) { if (small96[n]) return small96[n]; const had = _spr[n + 1], k = mkCanvas(150, 150), c = k.getContext('2d'); c.imageSmoothingQuality = 'high'; c.drawImage(sprite(n), 0, 0, 150, 150); if (!had) delete _spr[n + 1]; return small96[n] = k; }
let kn = 0; function showStickers() { const my = ++kn, list = Object.values(STICKERS).filter(s => s.group === kgroup); $('kgrid').replaceChildren(); (function next(i) { if (my !== kn || i >= list.length) return; for (let j = i; j < Math.min(i + 5, list.length); j++) { const b = card('', stickThumb(list[j].name), 'stick', list[j].name, () => add({ name: list[j].name })); b.setAttribute('aria-label', list[j].name); $('kgrid').append(b); } setTimeout(next, 0, i + 5); })(0); }
function showLooks() { const s = st.shots.find(Boolean), base = mkCanvas(280, 210), c = base.getContext('2d'); if (s) cover(c, s.src, 280, 210, .4); else if (live()) cover(c, grab(), 280, 210, .4); else { c.drawImage(scene('bg-sunset-beach'), 0, 0, 280, 210); c.drawImage(sprite('Cool cat', false), 45, 30, 190, 190); } $('lgrid').replaceChildren(...Object.keys(LOOKS).map(n => { const k = copyOf(base); LOOKS[n](k.getContext('2d'), 280, 210); return card(n, k, 'look', n, () => { st.look = n; mark(); dirty = true; }); })); mark(); }

/* ---------- moving stickers on the picture ---------- */
let grabIt; const where = e => { const r = view.getBoundingClientRect(); return [(e.clientX - r.left) / vz, (e.clientY - r.top) / vz]; };
const local = (it, x, y) => { const a = -it.rot * Math.PI / 180, dx = x - it.x, dy = y - it.y; return [dx * Math.cos(a) - dy * Math.sin(a), dx * Math.sin(a) + dy * Math.cos(a)]; };
view.addEventListener('pointerdown', e => { if (st.busy) return; const [x, y] = where(e), it = st.items[st.sel]; view.setPointerCapture(e.pointerId);
  if (it) { const [w, h] = itemSize(it).map(v => v * it.s / 2), [a, b] = local(it, x, y), R = 24 / vz; if (Math.hypot(a + w, b + h) < R) { st.items.splice(st.sel, 1); st.sel = -1; dirty = true; return; } if (Math.hypot(a - w, b - h) < R) { grabIt = { it, size: Math.hypot(x - it.x, y - it.y) / it.s, ang: Math.atan2(y - it.y, x - it.x) * 180 / Math.PI - it.rot }; return; } }
  for (let i = st.items.length - 1; i >= 0; i--) { const q = st.items[i], [w, h] = itemSize(q).map(v => v * q.s / 2 * .92), [a, b] = local(q, x, y); if (Math.abs(a) < w && Math.abs(b) < h) { st.sel = i; grabIt = { it: q, dx: x - q.x, dy: y - q.y }; dirty = true; return; } }
  st.sel = -1; const s = st.frame.slots.findIndex(s => { const a = -(s.a || 0) * Math.PI / 180, cx = s.x + s.w / 2, cy = s.y + s.h / 2, dx = x - cx, dy = y - cy; return Math.abs(dx * Math.cos(a) - dy * Math.sin(a)) < s.w / 2 && Math.abs(dx * Math.sin(a) + dy * Math.cos(a)) < s.h / 2; }); if (s >= 0) { st.cur = s === st.cur && st.shots[s] ? -1 : s; mark(); } status(); });
view.addEventListener('pointermove', e => { if (!grabIt) return; const [x, y] = where(e), { it } = grabIt; if (grabIt.size) { it.s = Math.max(.12, Math.min(8, Math.hypot(x - it.x, y - it.y) / grabIt.size)); it.rot = Math.atan2(y - it.y, x - it.x) * 180 / Math.PI - grabIt.ang; } else { it.x = x - grabIt.dx; it.y = y - grabIt.dy; } dirty = true; });
['pointerup', 'pointercancel'].forEach(n => view.addEventListener(n, () => grabIt = null));
addEventListener('keydown', e => { if (/INPUT|BUTTON/.test(e.target.tagName) || $('cutter').open) return; if (e.code === 'Space') { e.preventDefault(); shoot(); } if ((e.key === 'Delete' || e.key === 'Backspace') && st.sel >= 0) { st.items.splice(st.sel, 1); st.sel = -1; dirty = true; } });

/* ---------- saving ---------- */
async function finished() { const f = st.frame, k = mkCanvas(f.w, f.h), c = k.getContext('2d'); c.imageSmoothingQuality = 'high'; render(c, f, false); return toBlob(k); }
const fileName = () => 'photo-booth-' + new Date().toLocaleString('sv').replace(/[^0-9]/g, '-') + '.png';
$('save').onclick = async () => { if (!st.shots.some(Boolean)) return hint('Take a photo first, then save it.'); const a = document.createElement('a'); a.href = URL.createObjectURL(await finished()); a.download = fileName(); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 9000); hint('Saved to your downloads.'); };
if (navigator.canShare?.({ files: [new File([''], 'a.png', { type: 'image/png' })] })) $('share').hidden = false;
$('share').onclick = async () => { if (!st.shots.some(Boolean)) return hint('Take a photo first, then share it.'); try { await navigator.share({ files: [new File([await finished()], fileName(), { type: 'image/png' })] }); } catch {} };

/* ---------- buttons ---------- */
$('camon').onclick = camOn; $('shoot').onclick = shoot; $('usephotos').onclick = $('upload').onclick = () => $('fpics').click();
$('fpics').onchange = e => { addPics([...e.target.files]); e.target.value = ''; };
$('timer').onclick = () => { st.timer = { 3: 5, 5: 10, 10: 0, 0: 3 }[st.timer]; $('timer').firstChild.textContent = st.timer ? st.timer + 's' : 'off'; };
$('mode').onclick = () => { st.all = !st.all; $('mode').innerHTML = st.all ? '<b>All</b><span>in a row</span>' : '<b>One</b><span>by one</span>'; $('mode').setAttribute('aria-label', st.all ? 'Take all photos in a row' : 'Take photos one by one'); };
$('flip').onclick = () => { st.facing = st.facing === 'user' ? 'environment' : 'user'; camOn(); };
$('surprise').onclick = () => { const f = pick(Math.random, FRAMES); setFrame(f); $('fgrid').querySelector(`[data-frame="${f.id}"]`)?.scrollIntoView({ block: 'nearest' }); };
$('nobg').onclick = () => setBg(null); $('zoom').oninput = e => { st.zoom = +e.target.value; dirty = true; }; document.querySelectorAll('[name=scope]').forEach(r => r.onchange = () => { st.scope = r.value; mark(); if (r.value === 'one' && !(st.cur >= 0 && st.shots[st.cur])) hint('Tap a finished photo, then pick its background.'); });
$('deco').onclick = decorate; $('clearst').onclick = () => { st.items = []; st.sel = -1; dirty = true; };
$('ownstick').onclick = () => $('fstick').click(); $('fstick').onchange = async e => { for (const f of e.target.files) try { add({ type: 'img', img: fit(await loadImg(f), 700) }); } catch { hint('That file did not open. Try a PNG.'); } e.target.value = ''; };
$('ownbg').onclick = () => $('fbg').click(); $('fbg').onchange = async e => { const f = e.target.files[0]; e.target.value = ''; if (!f) return; try { const img = await loadImg(f), rec = { id: 'own-' + Date.now(), img: await toBlob(fit(img, 1600), 'image/jpeg', .9) }; addScene(rec, img); DB.put('scenes', rec).catch(() => {}); sceneChips(); showScenes(); setBg(rec.id); } catch { hint('That picture did not open. Try a JPG or PNG.'); } };
$('addtheme').onclick = () => $('ftheme').click(); $('ftheme').onchange = async e => { const f = e.target.files[0]; e.target.value = ''; if (!f) return; let t; try { t = await Cutter.open(f); } catch { return hint('That picture did not open. Try a JPG or PNG.'); } if (!t) return; const fr = await themeToFrame(t); own.unshift(fr); DB.put('themes', t).catch(() => hint('Added for now, but this browser would not keep it for next time.')); frameChips(); showFrames(); setFrame(fr); };
$('ttl').oninput = e => { st.title = e.target.value; dirty = true; }; $('sub').oninput = e => { st.sub = e.target.value; dirty = true; };
$('fonts').append(...['fat', 'brush', 'hand', 'serif', 'comic', 'mono', 'round'].map(k => { const b = document.createElement('button'); b.textContent = 'Hello'; b.style.fontFamily = `"${FONT[k]}"`; b.setAttribute('aria-label', FONT[k]); b.setAttribute('aria-pressed', k === st.font); b.onclick = () => { st.font = k; [...$('fonts').children].forEach(x => x.setAttribute('aria-pressed', x === b)); const it = st.items[st.sel]; if (it?.type === 'text') { it.font = k; dirty = true; } }; return b; }));
$('cols').append(...[['#ff4f92', 'Pink'], ['#d3143f', 'Red'], ['#ff8a1f', 'Orange'], ['#ffd21f', 'Yellow'], ['#3f9a45', 'Green'], ['#3f7fe0', 'Blue'], ['#8a4fd8', 'Purple'], ['#2b1a22', 'Black'], ['#ffffff', 'White']].map(([k, n]) => { const b = document.createElement('button'); b.style.background = k; b.setAttribute('aria-label', n); b.setAttribute('aria-pressed', k === st.color); b.onclick = () => { st.color = k; [...$('cols').children].forEach(x => x.setAttribute('aria-pressed', x === b)); const it = st.items[st.sel]; if (it?.type === 'text') { it.color = k; dirty = true; } }; return b; }));
$('addtext').onclick = () => { const t = $('free').value.trim(); if (!t) return $('free').focus(); add({ type: 'text', text: t, font: st.font, color: st.color }); $('free').value = ''; };
$('tabs').onclick = e => { const b = e.target.closest('[data-t]'); if (!b) return; [...$('tabs').children].forEach(x => { x.setAttribute('aria-selected', x === b); $('p-' + x.dataset.t).hidden = x !== b; }); if (b.dataset.t === 'stickers' && !$('kgrid').children.length) showStickers(); if (b.dataset.t === 'looks') showLooks(); };

/* ---------- go ---------- */
(async () => {
  await loadFonts().catch(() => {});
  new ResizeObserver(size).observe($('stage'));
  chips('kchips', [...new Set(Object.values(STICKERS).map(s => s.group))], n => { kgroup = n; showStickers(); });
  frameChips(); showFrames(); sceneChips(); showScenes(); setFrame(FRAMES[0]); hint(`${FRAMES.length} frames and ${SCENES.length} backgrounds inside`); requestAnimationFrame(loop);
  try { for (const r of await DB.all('scenes')) addScene(r, await loadImg(r.img)); if (SCENES[0].mine) { sceneChips(); showScenes(); } } catch {}
  try { own = await Promise.all((await DB.all('themes')).reverse().map(themeToFrame)); if (own.length) { frameChips(); showFrames(); } } catch {}
})();
