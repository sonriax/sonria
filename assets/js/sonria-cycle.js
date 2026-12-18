/* sonria color cycling – palettrotation på canvas. v0.1 (förslag 2026-12-18)
   Användning: sonriaCycle(canvas, data, {button, status})
   data = {w,h,px(base64, ett index per pixel), pal:[[r,g,b]|null...], ranges:[{lo,hi,rate}], frozen:[steg per range]} */
function sonriaCycle(canvas, data, ui = {}) {
  const ctx = canvas.getContext('2d');
  const px = Uint8Array.from(atob(data.px), c => c.charCodeAt(0));
  const img = ctx.createImageData(data.w, data.h);
  const pal = data.pal, ranges = data.ranges;
  const steps = data.frozen.slice();
  const cur = pal.map(c => c);
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  let playing = false, raf = 0, t0 = 0, offset = 0, visible = true;
  // Sparad offset så att paus/fortsätt inte hoppar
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
    const t = offset + (now - t0) / 1000;
    let changed = false;
    ranges.forEach((r, i) => {
      const s = Math.floor((t + tStart[i]) * r.rate);
      if (s !== steps[i]) { steps[i] = s; changed = true; }
    });
    if (changed) draw();
    raf = requestAnimationFrame(tick);
  }
  function run() { if (!raf && playing && visible) { t0 = performance.now(); raf = requestAnimationFrame(tick); } }
  function halt() { if (raf) { cancelAnimationFrame(raf); raf = 0; offset += (performance.now() - t0) / 1000; } }
  function setPlaying(on) {
    playing = on;
    on ? run() : halt();
    if (ui.button) {
      ui.button.textContent = on ? 'Pausa animationen' : 'Spela animationen';
    }
    if (ui.status) ui.status.textContent = on ? '' : (reduce.matches && !userChose
      ? 'Pausad eftersom du har valt minskad rörelse i systemet.' : 'Animationen är pausad.');
  }
  let userChose = false;
  const KEY = ui.key || 'sonria-rorelse';
  let saved = null; try { saved = sessionStorage.getItem(KEY); } catch (e) {}
  if (saved) userChose = true;
  if (ui.button) ui.button.addEventListener('click', () => {
    userChose = true; setPlaying(!playing);
    try { sessionStorage.setItem(KEY, playing ? 'spela' : 'paus'); } catch (e) {}
  });
  reduce.addEventListener('change', () => { if (!userChose) setPlaying(!reduce.matches); });
  // Rendera inte när canvasen inte syns eller fliken är dold
  new IntersectionObserver(e => { visible = e[0].isIntersecting; visible ? run() : halt(); }).observe(canvas);
  document.addEventListener('visibilitychange', () => { if (document.hidden) halt(); else if (visible) run(); });
  draw();
  setPlaying(saved ? saved === 'spela' : !reduce.matches);
  return { play: () => setPlaying(true), pause: () => setPlaying(false) };
}
