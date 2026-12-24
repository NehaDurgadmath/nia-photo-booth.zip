/* Your own themes: open any picture, find its blank windows, cut them out, keep it in this browser. */
const DB = (() => {
  let p; const open = () => p ||= new Promise((ok, no) => { const r = indexedDB.open('nia-photo-booth', 1); r.onupgradeneeded = () => { r.result.createObjectStore('themes', { keyPath: 'id' }); r.result.createObjectStore('scenes', { keyPath: 'id' }); }; r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
  const go = (store, mode, fn) => open().then(db => new Promise((ok, no) => { const t = db.transaction(store, mode), q = fn(t.objectStore(store)); t.oncomplete = () => ok(q.result); t.onerror = () => no(t.error); }));
  return { all: s => go(s, 'readonly', o => o.getAll()), put: (s, v) => go(s, 'readwrite', o => o.put(v)), del: (s, id) => go(s, 'readwrite', o => o.delete(id)) };
})();
const toBlob = (k, type = 'image/png', q) => new Promise(ok => k.toBlob(ok, type, q));
async function loadImg(blob) { const u = URL.createObjectURL(blob); try { const i = new Image(); i.src = u; await i.decode(); return i; } finally { setTimeout(() => URL.revokeObjectURL(u), 5000); } }
function fit(img, max) { const z = Math.min(1, max / Math.max(img.width, img.height)), k = mkCanvas(img.width * z, img.height * z); k.getContext('2d').drawImage(img, 0, 0, k.width, k.height); return k; }

const Cutter = (() => {
  let img, px, W, H, wins = [], drag, resolve; const dlg = document.getElementById('cutter'), view = document.getElementById('cutc');
  /* paint-bucket fill from one point; returns the window found there */
  function flood(sx, sy, tol) {
    const m = new Uint8Array(W * H), q = [sy * W + sx], o = q[0] * 4, r = px[o], g = px[o + 1], b = px[o + 2], a0 = px[o + 3]; m[q[0]] = 1; let n = 0, x0 = sx, x1 = sx, y0 = sy, y1 = sy;
    const ok = i => { i *= 4; if (a0 < 40) return px[i + 3] < 40; return px[i + 3] > 40 && Math.abs(px[i] - r) <= tol && Math.abs(px[i + 1] - g) <= tol && Math.abs(px[i + 2] - b) <= tol; };
    while (q.length) { const i = q.pop(), x = i % W, y = i / W | 0; n++; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; if (x > 0 && !m[i - 1] && ok(i - 1)) m[i - 1] = 1, q.push(i - 1); if (x < W - 1 && !m[i + 1] && ok(i + 1)) m[i + 1] = 1, q.push(i + 1); if (y > 0 && !m[i - W] && ok(i - W)) m[i - W] = 1, q.push(i - W); if (y < H - 1 && !m[i + W] && ok(i + W)) m[i + W] = 1, q.push(i + W); }
    return { m, n, x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
  }
  /* swallow words or marks printed inside the window, and the thin light edge around it */
  function tidy(f) { const { m, x, y, w, h } = f, out = new Uint8Array(W * H), q = []; const add = i => { if (!m[i] && !out[i]) out[i] = 1, q.push(i); };
    for (let i = x; i < x + w; i++) add(y * W + i), add((y + h - 1) * W + i); for (let j = y; j < y + h; j++) add(j * W + x), add(j * W + x + w - 1);
    while (q.length) { const i = q.pop(), a = i % W, b = i / W | 0; if (a > x) add(i - 1); if (a < x + w - 1) add(i + 1); if (b > y) add(i - W); if (b < y + h - 1) add(i + W); }
    for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) { const k = j * W + i; if (!out[k]) m[k] = 1; }
    const g = m.slice(); for (let j = Math.max(2, y - 2); j < Math.min(H - 2, y + h + 2); j++) for (let i = Math.max(2, x - 2); i < Math.min(W - 2, x + w + 2); i++) { const k = j * W + i; if (!g[k] && (g[k - 1] || g[k + 1] || g[k - W] || g[k + W] || g[k - 2] || g[k + 2] || g[k - 2 * W] || g[k + 2 * W])) m[k] = 1; } return f; }
  function auto() { const seen = new Uint8Array(W * H), S = Math.max(10, Math.round(Math.min(W, H) / 40)); wins = [];
    for (let y = S; y < H; y += S) for (let x = S; x < W; x += S) { if (seen[y * W + x]) continue; const f = flood(x, y, 14); for (let i = 0; i < f.m.length; i++) if (f.m[i]) seen[i] = 1; const sides = (f.x === 0) + (f.y === 0) + (f.x + f.w === W) + (f.y + f.h === H); if (f.n > W * H * .012 && f.n / (f.w * f.h) > .48 && sides < 3 && Math.min(f.w, f.h) > Math.min(W, H) * .1) wins.push(tidy(f)); }
    wins.sort((a, b) => Math.abs(a.y - b.y) > H * .06 ? a.y - b.y : a.x - b.x); if (wins.length > 12) wins.length = 12; }
  function show() { const c = view.getContext('2d'); c.clearRect(0, 0, W, H); c.drawImage(img, 0, 0); wins.forEach((f, i) => { const k = maskCanvas(f), x = k.getContext('2d'); x.globalCompositeOperation = 'source-in'; box(x, 0, 0, f.w, f.h, 'rgba(255,79,146,.72)'); c.drawImage(k, f.x, f.y); txt(c, String(i + 1), f.x + f.w / 2, f.y + f.h / 2, Math.min(f.w, f.h) * .45, 'fat', '#fff'); }); if (drag?.w) { c.strokeStyle = '#ff2f7e'; c.lineWidth = 5; c.setLineDash([14, 10]); c.strokeRect(drag.x, drag.y, drag.w, drag.h); c.setLineDash([]); } document.getElementById('cutsave').disabled = !wins.length; }
  function maskCanvas(f) { const k = mkCanvas(f.w, f.h), c = k.getContext('2d'), d = c.createImageData(f.w, f.h); for (let j = 0; j < f.h; j++) for (let i = 0; i < f.w; i++) if (f.m[(j + f.y) * W + i + f.x]) { const o = (j * f.w + i) * 4; d.data[o] = d.data[o + 1] = d.data[o + 2] = d.data[o + 3] = 255; } c.putImageData(d, 0, 0); return k; }
  const pos = e => { const r = view.getBoundingClientRect(); return [Math.max(0, Math.min(W - 1, Math.round((e.clientX - r.left) * W / r.width))), Math.max(0, Math.min(H - 1, Math.round((e.clientY - r.top) * H / r.height)))]; };
  view.addEventListener('pointerdown', e => { const [x, y] = pos(e); drag = { sx: x, sy: y }; view.setPointerCapture(e.pointerId); });
  view.addEventListener('pointermove', e => { if (!drag) return; const [x, y] = pos(e); if (Math.hypot(x - drag.sx, y - drag.sy) < W * .03) return; Object.assign(drag, { x: Math.min(x, drag.sx), y: Math.min(y, drag.sy), w: Math.abs(x - drag.sx), h: Math.abs(y - drag.sy) }); show(); });
  view.addEventListener('pointerup', () => { const d = drag; drag = null; if (!d) return;
    if (d.w > 20 && d.h > 20) { const m = new Uint8Array(W * H); for (let j = d.y; j < d.y + d.h; j++) m.fill(1, j * W + d.x, j * W + d.x + d.w); wins.push({ m, n: d.w * d.h, x: d.x, y: d.y, w: d.w, h: d.h }); }
    else { const i = d.sy * W + d.sx, hit = wins.findIndex(f => f.m[i]); if (hit >= 0) wins.splice(hit, 1); else wins.push(tidy(flood(d.sx, d.sy, 26))); } show(); });
  dlg.addEventListener('close', async () => { if (dlg.returnValue !== 'save' || !wins.length) return resolve(null);
    const k = fit(img, 9999), c = k.getContext('2d'); c.globalCompositeOperation = 'destination-out'; const masks = wins.map(maskCanvas); wins.forEach((f, i) => c.drawImage(masks[i], f.x, f.y));
    resolve({ id: 'my-' + Date.now(), name: document.getElementById('cutname').value.trim() || 'My theme', w: W, h: H, img: await toBlob(k), slots: wins.map(({ x, y, w, h }) => ({ x, y, w, h })), masks: await Promise.all(masks.map(m => toBlob(m))) }); });
  async function open(file) { img = fit(await loadImg(file), 1500); W = view.width = img.width; H = view.height = img.height; px = img.getContext('2d').getImageData(0, 0, W, H).data; document.getElementById('cutname').value = 'My theme'; dlg.returnValue = ''; dlg.showModal(); auto(); show(); return new Promise(r => resolve = r); }
  return { open };
})();
async function themeToFrame(t) { const img = await loadImg(t.img), slots = await Promise.all(t.slots.map(async (s, i) => ({ ...s, mask: await loadImg(t.masks[i]) }))); return { id: t.id, name: t.name, group: 'My themes', w: t.w, h: t.h, slots, mine: true, bg(c) { box(c, 0, 0, t.w, t.h, '#fff'); }, over(c) { c.drawImage(img, 0, 0, t.w, t.h); } }; }
