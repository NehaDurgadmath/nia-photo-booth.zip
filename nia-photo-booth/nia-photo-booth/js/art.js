/* Small drawing toolbox. Every frame, sticker and background is painted with these. */
const TAU = Math.PI * 2;
const FONT = { round: 'Fredoka', fat: 'Bagel Fat One', hand: 'Caveat', serif: 'Playfair Italic', serifB: 'Playfair Bold', mono: 'Space Mono', brush: 'Pacifico', comic: 'Bangers' };

function rng(a) { return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function mkCanvas(w, h) { const k = document.createElement('canvas'); k.width = Math.max(1, Math.round(w)); k.height = Math.max(1, Math.round(h)); return k; }
function rgb(h) { h = h.slice(1); if (h.length === 3) h = [...h].map(x => x + x).join(''); return [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16)); }
function mix(a, b, t) { const x = rgb(a), y = rgb(b); return '#' + x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, '0')).join(''); }
function alpha(h, a) { return `rgba(${rgb(h).join(',')},${a})`; }
const pick = (r, list) => list[Math.floor(r() * list.length)];

function lin(c, x0, y0, x1, y1, ...cols) { const g = c.createLinearGradient(x0, y0, x1, y1); cols.forEach((k, i) => Array.isArray(k) ? g.addColorStop(k[0], k[1]) : g.addColorStop(i / (cols.length - 1), k)); return g; }
function rad(c, x, y, r, ...cols) { const g = c.createRadialGradient(x, y, 0, x, y, r); cols.forEach((k, i) => Array.isArray(k) ? g.addColorStop(k[0], k[1]) : g.addColorStop(i / (cols.length - 1), k)); return g; }
function paint(c, fill, stroke, lw) { if (fill) { c.fillStyle = fill; c.fill(); } if (stroke) { c.strokeStyle = stroke; c.lineWidth = lw || 2; c.stroke(); } }
function box(c, x, y, w, h, fill) { c.fillStyle = fill; c.fillRect(x, y, w, h); }
function circ(c, x, y, r, fill, stroke, lw) { c.beginPath(); c.arc(x, y, Math.max(0, r), 0, TAU); paint(c, fill, stroke, lw); }
function ell(c, x, y, rx, ry, rot, fill, stroke, lw) { c.beginPath(); c.ellipse(x, y, rx, ry, rot || 0, 0, TAU); paint(c, fill, stroke, lw); }
function rrPath(c, x, y, w, h, r) { r = Math.min(r, w / 2, h / 2); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
function rr(c, x, y, w, h, r, fill, stroke, lw) { c.beginPath(); rrPath(c, x, y, w, h, r); paint(c, fill, stroke, lw); }
function poly(c, pts, fill, stroke, lw) { c.beginPath(); pts.forEach((p, i) => i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])); c.closePath(); paint(c, fill, stroke, lw); }
function path(c, d, fill, stroke, lw) { const p = new Path2D(d); if (fill) { c.fillStyle = fill; c.fill(p); } if (stroke) { c.strokeStyle = stroke; c.lineWidth = lw || 2; c.lineCap = c.lineJoin = 'round'; c.stroke(p); } }
function at(c, x, y, rot, sc, fn) { c.save(); c.translate(x, y); if (rot) c.rotate(rot * Math.PI / 180); if (sc !== 1) c.scale(sc, sc); fn(c); c.restore(); }
function shadow(c, blur, col, dy) { c.shadowBlur = blur; c.shadowColor = col || 'rgba(0,0,0,.3)'; c.shadowOffsetY = dy || 0; }
function noShadow(c) { c.shadowBlur = 0; c.shadowColor = 'transparent'; c.shadowOffsetY = 0; }

/* Text that shrinks to fit max width */
function txt(c, s, x, y, size, font, col, o = {}) {
  c.save(); c.textAlign = o.align || 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round';
  const set = z => { c.font = `${o.w || 500} ${z}px "${FONT[font] || font}", sans-serif`; };
  set(size); if (o.max) { const w = c.measureText(s).width; if (w > o.max) set(size * o.max / w); }
  c.translate(x, y); if (o.rot) c.rotate(o.rot * Math.PI / 180);
  if (o.drop) { c.fillStyle = o.drop; for (let i = (o.dropN || 6); i > 0; i--) { if (o.stroke) { c.strokeStyle = o.drop; c.lineWidth = o.lw || 6; c.strokeText(s, i, i); } c.fillText(s, i, i); } }
  if (o.stroke) { c.strokeStyle = o.stroke; c.lineWidth = o.lw || 6; c.strokeText(s, 0, 0); }
  c.fillStyle = col; c.fillText(s, 0, 0); c.restore();
}

/* Shapes used for photo windows and stickers */
function heartPath(c, x, y, w, h) { const m = x + w / 2; c.moveTo(m, y + h); c.bezierCurveTo(x - w * .22, y + h * .58, x - w * .02, y - h * .1, x + w * .27, y); c.bezierCurveTo(x + w * .4, y, m, y + h * .1, m, y + h * .22); c.bezierCurveTo(m, y + h * .1, x + w * .6, y, x + w * .73, y); c.bezierCurveTo(x + w * 1.02, y - h * .1, x + w * 1.22, y + h * .58, m, y + h); c.closePath(); }
function heart(c, x, y, s, fill, stroke, lw) { c.beginPath(); heartPath(c, x - s / 2, y - s * .46, s, s * .92); paint(c, fill, stroke, lw); }
function starPts(x, y, R, r, n, rot) { const p = []; for (let i = 0; i < n * 2; i++) { const a = rot + i * Math.PI / n, q = i % 2 ? r : R; p.push([x + Math.cos(a) * q, y + Math.sin(a) * q]); } return p; }
function star(c, x, y, R, fill, o = {}) { c.save(); c.lineJoin = 'round'; poly(c, starPts(x, y, R, R * (o.in || .48), o.n || 5, (o.rot || 0) - Math.PI / 2), fill, o.stroke || fill, o.lw ?? R * .18); c.restore(); }
function sparkle(c, x, y, R, fill) { c.beginPath(); for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 - Math.PI / 2, b = a + Math.PI / 2; if (!i) c.moveTo(x + Math.cos(a) * R, y + Math.sin(a) * R); c.quadraticCurveTo(x, y, x + Math.cos(b) * R, y + Math.sin(b) * R); } paint(c, fill); }
function cloud(c, x, y, s, col) { c.fillStyle = col; c.beginPath(); [[-.55, .08, .26], [-.25, -.12, .34], [.14, -.2, .4], [.52, .04, .29]].forEach(([a, b, r]) => { c.moveTo(x + a * s + r * s, y + b * s); c.arc(x + a * s, y + b * s, r * s, 0, TAU); }); rrPath(c, x - .8 * s, y, 1.6 * s, .34 * s, .17 * s); c.fill(); }

/* Patterns */
function gingham(c, w, h, s, col, base = '#ffffff') { box(c, 0, 0, w, h, base); c.fillStyle = alpha(col, .45); for (let x = 0; x < w; x += s * 2) c.fillRect(x, 0, s, h); for (let y = 0; y < h; y += s * 2) c.fillRect(0, y, w, s); }
function checker(c, x0, y0, w, h, s, a, b) { box(c, x0, y0, w, h, a); c.save(); c.beginPath(); c.rect(x0, y0, w, h); c.clip(); c.fillStyle = b; for (let j = 0; j * s < h; j++) for (let i = j % 2; i * s < w; i += 2) c.fillRect(x0 + i * s, y0 + j * s, s + .5, s + .5); c.restore(); }
function dots(c, w, h, gap, r, col) { for (let y = gap / 2, j = 0; y < h + gap; y += gap * .86, j++) for (let x = j % 2 ? 0 : gap / 2; x < w + gap; x += gap) circ(c, x, y, r, col); }
function stripes(c, x, y, w, h, s, cols, rot = 0) { c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip(); c.translate(x + w / 2, y + h / 2); c.rotate(rot * Math.PI / 180); const d = Math.hypot(w, h); for (let i = -d / 2, k = 0; i < d / 2; i += s, k++) box(c, i, -d / 2, s + 1, d, cols[k % cols.length]); c.restore(); }
function paper(c, w, h, base, seed = 1, k = 1) { box(c, 0, 0, w, h, base); const r = rng(seed); for (let i = 0; i < 260 * k; i++) { const x = r() * w, y = r() * h, l = 30 + r() * 140, a = r() * TAU; c.strokeStyle = r() < .5 ? 'rgba(255,255,255,.10)' : 'rgba(0,0,0,.045)'; c.lineWidth = 1 + r() * 5; c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); c.stroke(); } }
function bokeh(c, w, h, n, cols, seed, rmin = 10, rmax = 60, a = .35) { const r = rng(seed); for (let i = 0; i < n; i++) { const R = rmin + r() * (rmax - rmin), x = r() * w, y = r() * h, k = pick(r, cols); circ(c, x, y, R, rad(c, x, y, R, [0, alpha(k, a * .7)], [.8, alpha(k, a)], [1, alpha(k, 0)])); } }
function strokesBg(c, w, h, cols, seed, n = 900, len = 90, lw = 16) { const r = rng(seed); box(c, 0, 0, w, h, cols[0]); c.lineCap = 'round'; for (let i = 0; i < n; i++) { const x = r() * w, y = r() * h, a = r() * 1.2 - .6 + (r() < .5 ? 1.5 : 0), l = len * (.4 + r()); c.strokeStyle = alpha(mix(pick(r, cols), pick(r, cols), r()), .55); c.lineWidth = lw * (.3 + r()); c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + Math.cos(a) * l * .5 + 10, y + Math.sin(a) * l * .5 - 10, x + Math.cos(a) * l, y + Math.sin(a) * l); c.stroke(); } }

/* ---------- Painted flowers (thick oil-paint feel) ---------- */
function petal(c, L, W, cols, r, tip = .5) {
  const sh = () => { c.beginPath(); c.moveTo(0, 0); c.bezierCurveTo(L * .25, -W, L * (.55 + tip * .3), -W, L, 0); c.bezierCurveTo(L * (.55 + tip * .3), W, L * .25, W, 0, 0); };
  c.save(); shadow(c, W * .5, 'rgba(0,0,0,.35)', 2); sh(); c.fillStyle = lin(c, 0, 0, L, 0, cols[0], cols[1], cols[2]); c.fill(); noShadow(c); sh(); c.clip(); c.lineCap = 'round';
  for (let i = 0; i < 9; i++) { const t = (i / 8 - .5) * 1.7; c.strokeStyle = alpha(mix(pick(r, cols), r() < .35 ? '#ffffff' : cols[1], r() * .45), .5); c.lineWidth = W * (.08 + r() * .2); c.beginPath(); c.moveTo(L * r() * .2, t * W * .15); c.quadraticCurveTo(L * .5, t * W * 1.05, L * (.7 + r() * .3), t * W * .45); c.stroke(); }
  c.restore();
}
function ringOfPetals(c, n, L, W, cols, r, off = 0, tip = .5, inner = 0) { for (let i = 0; i < n; i++) { c.save(); c.rotate(off + i / n * TAU + (r() - .5) * .12); c.translate(inner, 0); petal(c, L * (.92 + r() * .14), W, cols, r, tip); c.restore(); } }
const FLOWER = {
  dahlia(c, R, r, k = ['#3d0613', '#8d1230', '#d04a5c']) { for (let i = 0; i < 6; i++) ringOfPetals(c, 17 - i * 2, R * (1 - i * .155), R * .15 * (1 - i * .07), k.map(x => mix(x, '#000000', i * .05)), r, i * .21, .35); circ(c, 0, 0, R * .09, mix(k[0], '#000000', .2)); },
  sunflower(c, R, r) { const k = ['#b35a00', '#f2a900', '#ffdf4d']; ringOfPetals(c, 20, R, R * .13, k, r, 0, .3); ringOfPetals(c, 18, R * .85, R * .12, k, r, .17, .3); circ(c, 0, 0, R * .4, rad(c, 0, 0, R * .4, '#1d0d04', '#3b1c07', '#6b3710')); for (let i = 0; i < 150; i++) { const a = i * 2.39996, q = Math.sqrt(i / 150) * R * .38; circ(c, Math.cos(a) * q, Math.sin(a) * q, R * .016, i % 3 ? '#8f5420' : '#d08a2c'); } },
  rose(c, R, r, k = ['#a82a5c', '#ec7fa6', '#ffd3e0']) { for (let i = 0; i < 6; i++) { const q = R * (1 - i * .15), n = 7 - (i >> 1); for (let j = 0; j < n; j++) { const a = j / n * TAU + i * .7 + r() * .2; c.save(); c.translate(Math.cos(a) * q * .5, Math.sin(a) * q * .5); c.rotate(a); shadow(c, R * .1, 'rgba(70,0,30,.4)', 1); ell(c, 0, 0, q * .46, q * .52, 0, lin(c, -q * .4, 0, q * .46, 0, [0, k[0]], [.55, k[1]], [.86, k[1]], [1, k[2]])); noShadow(c); c.lineCap = 'round'; for (let s = 0; s < 4; s++) { c.strokeStyle = alpha(r() < .6 ? k[2] : '#ffffff', .4); c.lineWidth = R * .02 * (1 + r()); c.beginPath(); c.arc(0, 0, q * (.32 + s * .03), -.9 + r() * .5, .3 + r() * .7); c.stroke(); } c.restore(); } } circ(c, 0, 0, R * .1, k[0]); },
  lily(c, R, r) { const k = ['#b9c98a', '#fbf7ea', '#ffffff']; ringOfPetals(c, 3, R, R * .24, k, r, .3, .1); ringOfPetals(c, 3, R, R * .27, k, r, .3 + TAU / 6, .1); for (let i = 0; i < 6; i++) { const a = i * 1.05 + .5; c.strokeStyle = '#c9d48e'; c.lineWidth = R * .025; c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(Math.cos(a) * R * .2, Math.sin(a) * R * .2 - 8, Math.cos(a) * R * .42, Math.sin(a) * R * .42); c.stroke(); ell(c, Math.cos(a) * R * .42, Math.sin(a) * R * .42, R * .06, R * .025, a + 1.4, '#b5651d'); } },
  blossom(c, R, r, k = ['#e0638f', '#ffc3d8', '#fff0f5']) { ringOfPetals(c, 5, R, R * .42, k, r, r() * 2, .75); for (let i = 0; i < 10; i++) { const a = i * .63; c.strokeStyle = '#c2406f'; c.lineWidth = R * .02; c.beginPath(); c.moveTo(0, 0); c.lineTo(Math.cos(a) * R * .3, Math.sin(a) * R * .3); c.stroke(); circ(c, Math.cos(a) * R * .3, Math.sin(a) * R * .3, R * .04, '#ffd257'); } },
  hydrangea(c, R, r) { const pal = [['#27508f', '#6c9fe0', '#cfe3ff'], ['#33489a', '#7f95e6', '#dcdfff'], ['#2f6fa8', '#84c1ec', '#e0f4ff']]; for (let i = 0; i < 46; i++) { const a = i * 2.39996, q = Math.sqrt(1 - i / 46) * R * .85; c.save(); c.translate(Math.cos(a) * q, Math.sin(a) * q); ringOfPetals(c, 4, R * .21, R * .12, pick(r, pal), r, r() * 2, .8); circ(c, 0, 0, R * .022, '#f4f6d8'); c.restore(); } },
  tulip(c, R, r, k = ['#a11246', '#ef4f7b', '#ffb3c4']) { c.rotate(-Math.PI / 2); c.strokeStyle = '#4c8a45'; c.lineWidth = R * .1; c.beginPath(); c.moveTo(0, 0); c.lineTo(-R * 1.5, R * .1); c.stroke(); c.save(); c.translate(-R * .9, 0); c.rotate(.55); petal(c, R * 1.2, R * .13, ['#2f6b38', '#5da254', '#9ccf7d'], r, .2); c.restore(); [[-.42, .95], [.42, .95], [-.18, 1.05], [.18, 1.05], [0, .92]].forEach(([a, l]) => { c.save(); c.translate(-R * .1, a * R * .3); c.rotate(a * .5); petal(c, R * l, R * .34, k, r, .3); c.restore(); }); },
  lavender(c, R, r) { c.rotate(-Math.PI / 2); c.strokeStyle = '#6d8f5a'; c.lineWidth = R * .035; c.beginPath(); c.moveTo(-R * 1.3, 0); c.quadraticCurveTo(0, R * .1, R, 0); c.stroke(); for (let i = 0; i < 13; i++) { const x = -R * .15 + i * R * .095; [-1, 1, 0].forEach(s => { c.save(); c.translate(x, 0); c.rotate(s * .8); petal(c, R * .24 * (1.15 - i * .05), R * .07, ['#4b2f8f', '#9270d6', '#d9c8ff'], r, .6); c.restore(); }); } },
  daisy(c, R, r) { ringOfPetals(c, 13, R, R * .16, ['#e6e2d6', '#ffffff', '#ffffff'], r, 0, .7); circ(c, 0, 0, R * .28, rad(c, 0, 0, R * .28, '#ffd94d', '#f0a500')); },
  marigold(c, R, r, k = ['#c24a00', '#ff8c12', '#ffc24a']) { for (let i = 0; i < 5; i++) ringOfPetals(c, 15 - i * 2, R * (1 - i * .18), R * .17, k, r, i * .3, .95); }
};
function flower(c, kind, x, y, R, seed, rot = 0, cols) { c.save(); c.translate(x, y); c.rotate(rot); FLOWER[kind](c, R, rng(seed), cols); c.restore(); }
function leaf(c, x, y, L, rot, seed, k = ['#1f3b22', '#4c7a3d', '#a3bf74']) { c.save(); c.translate(x, y); c.rotate(rot); petal(c, L, L * .2, k, rng(seed), .2); c.strokeStyle = alpha(k[2], .7); c.lineWidth = L * .015; c.beginPath(); c.moveTo(0, 0); c.lineTo(L * .9, 0); c.stroke(); c.restore(); }
async function loadFonts() { await Promise.all([...Object.values(FONT).map(f => document.fonts.load('500 20px "' + f + '"')), document.fonts.load('700 20px Fredoka')]); }
