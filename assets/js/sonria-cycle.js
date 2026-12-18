/* sonria color cycling – palettrotation på canvas. v0.2 (2026-12-18)
   Användning: sonriaCycle(canvas, data, {limit})
   data = {w,h,px(base64, ett index per pixel), pal:[[r,g,b]|null...], ranges:[{lo,hi,rate}], frozen:[steg per range]}
   Ingen pausknapp: varje körning stannar av sig själv efter högst `limit` sekunder (WCAG 2.2.2 undantaget
   för rörelse under 5 s). Startar när rosetten kommer in i bild, och igen när man för musen över den.
   Startar aldrig vid prefers-reduced-motion. */
function sonriaCycle(canvas, data, opt = {}) {
  const limit = Math.min(opt.limit || 4.5, 4.9);
  const ctx = canvas.getContext('2d');
  const px = Uint8Array.from(atob(data.px), c => c.charCodeAt(0));
  const img = ctx.createImageData(data.w, data.h);
  const pal = data.pal, ranges = data.ranges;
  const steps = data.frozen.slice();
  const cur = pal.map(c => c);
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  let raf = 0, t0 = 0, offset = 0, end = 0;
  const tStart = ranges.map((r, i) => data.frozen[i] / r.rate);

  function draw() {
    for (let i = 0; i < pal.length; i++) cur[i] = pal[i];
    ranges.forEach((r, i) => {
      const n = r.hi - r.lo + 1, s = ((steps[i] % n) + n) % n;
      for (let k = 0; k < n; k++) cur[r.lo + ((k + s) % n)] = pal[r.lo + k];
    });
    const d = img.data;
    for (let p = 0, q = 0; p < px.length; p++, q += 4) {
      const c = cur[px[p]];
      if (!c) { d[q + 3] = 0; continue; }
      d[q] = c[0]; d[q + 1] = c[1]; d[q + 2] = c[2]; d[q + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
  }
  function tick(now) {
    if (now >= end || document.hidden) { stop(now); return; }
    const t = offset + (now - t0) / 1000;
    let changed = false;
    ranges.forEach((r, i) => {
      const s = Math.floor((t + tStart[i]) * r.rate);
      if (s !== steps[i]) { steps[i] = s; changed = true; }
    });
    if (changed) draw();
    raf = requestAnimationFrame(tick);
  }
  function stop(now) {
    if (!raf) return;
    cancelAnimationFrame(raf); raf = 0;
    offset += (Math.min(now, end) - t0) / 1000;
  }
  function play() {
    if (raf || reduce.matches) return;
    t0 = performance.now(); end = t0 + limit * 1000;
    raf = requestAnimationFrame(tick);
  }
  reduce.addEventListener('change', () => { if (reduce.matches) stop(performance.now()); });
  // En körning första gången rosetten syns, sedan igen vid hovring
  const io = new IntersectionObserver(e => { if (e[0].isIntersecting) { io.disconnect(); play(); } });
  io.observe(canvas);
  canvas.addEventListener('pointerenter', play);
  draw();
  return { play };
}
