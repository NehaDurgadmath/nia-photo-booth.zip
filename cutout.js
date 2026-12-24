/* Cuts the person out of a photo, on this device. Uses MediaPipe Selfie Segmentation (Apache 2.0, in /vendor). */
const Cutout = (() => {
  // Opened by double-clicking the file? Browsers block local model files, so use the public copy instead.
  const base = location.protocol === 'file:' ? 'https://cdn.jsdelivr.net/npm/@mediapipe/selfie_segmentation@0.1.1675465747/' : 'vendor/';
  let net, ready, chain = Promise.resolve(), got;
  function load() {
    return ready ||= new Promise((ok, no) => { const s = document.createElement('script'); s.src = base + 'selfie_segmentation.js'; s.crossOrigin = location.protocol === 'file:' ? 'anonymous' : null; s.onload = ok; s.onerror = () => no(new Error('model')); document.head.append(s); })
      .then(async () => { net = new SelfieSegmentation({ locateFile: f => base + f }); net.setOptions({ modelSelection: 0, selfieMode: false }); net.onResults(r => got = r); await net.initialize(); })
      .catch(e => { ready = null; throw e; });
  }
  const N = 256;
  function clean(mask) { // soft mask -> tidy edge
    const k = mkCanvas(N, N), c = k.getContext('2d', { willReadFrequently: true }); c.drawImage(mask, 0, 0, N, N);
    const d = c.getImageData(0, 0, N, N), a = d.data; for (let i = 0; i < a.length; i += 4) { let t = (a[i + 3] / 255 - .32) / .5; t = t < 0 ? 0 : t > 1 ? 1 : t; a[i] = a[i + 1] = a[i + 2] = 255; a[i + 3] = 255 * t * t * (3 - 2 * t); }
    c.putImageData(d, 0, 0); return k;
  }
  /* canvas in, mask canvas out */
  function run(src) { const p = chain.then(async () => { await load(); got = null; await net.send({ image: src }); if (!got) throw new Error('no result'); return clean(got.segmentationMask); }); chain = p.catch(() => {}); return p; }
  return { run, load };
})();
