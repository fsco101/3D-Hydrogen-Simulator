import { INK } from './colors.js';

const nice = (x) => { const e = 10 ** Math.floor(Math.log10(x)); return [1, 2, 5, 10].find((m) => m * e >= x) * e; };

// Small line plot with labels on the lines and a readout under the pointer.
export function createChart(canvas) {
  let kind = 'gas', log = [], hover = null;
  const at = (e) => { hover = e.clientX - canvas.getBoundingClientRect().left; draw(); };
  canvas.addEventListener('pointermove', at);
  canvas.addEventListener('pointerdown', at);
  canvas.addEventListener('pointerleave', () => { hover = null; draw(); });
  new ResizeObserver(() => draw()).observe(canvas);

  function draw() {
    const w = canvas.clientWidth, h = canvas.clientHeight, dpr = Math.min(3, devicePixelRatio || 1);
    if (!w) return;
    if (canvas.width !== Math.round(w * dpr)) { canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr); }
    const g = canvas.getContext('2d');
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, w, h);
    g.font = '500 13px Barlow, sans-serif';
    const lines = kind === 'gas'
      ? [['h2', 'H₂', INK.h2, 1], ['o2', 'O₂', INK.o2, 1]]
      : [['p', 'Power', INK.power, 3]];
    const top = kind === 'gas' ? 30 : Math.max(1, nice(Math.max(...log.map((d) => d.p), 0.1)));
    const tMax = Math.max(10, log.at(-1)?.t ?? 0);
    const L = 30, T = 20, X = w - L - 46, Y = h - T - 24;
    const px = (t) => L + (t / tMax) * X, py = (v) => T + Y - (v / top) * Y;
    g.strokeStyle = '#dbe5e0'; g.fillStyle = '#4c675f'; g.lineWidth = 1;
    g.textAlign = 'right'; g.textBaseline = 'middle';
    for (let k = 0; k <= (kind === 'gas' ? 3 : 2); k++) {
      const v = (top * k) / (kind === 'gas' ? 3 : 2);
      g.beginPath(); g.moveTo(L, py(v)); g.lineTo(L + X, py(v)); g.stroke();
      g.fillText(+v.toFixed(2), L - 6, py(v));
    }
    g.textAlign = 'left'; g.fillText(kind === 'gas' ? 'mL in tank' : 'W', 0, 7);
    g.textBaseline = 'alphabetic'; g.fillText('0', L, h - 4);
    g.textAlign = 'right';
    g.fillText(tMax >= 120 ? `${(tMax / 60).toFixed(1)} min` : `${tMax.toFixed(0)} s`, L + X, h - 4);
    if (!log.length) return;
    for (const [key, name, color, dp] of lines) {
      g.strokeStyle = g.fillStyle = color; g.lineWidth = 2.5; g.lineJoin = 'round';
      g.beginPath();
      log.forEach((d, k) => (k ? g.lineTo(px(d.t), py(d[key])) : g.moveTo(px(d.t), py(d[key]))));
      g.stroke();
      const end = log.at(-1);
      g.beginPath(); g.arc(px(end.t), py(end[key]), 4, 0, 7); g.fill();
      g.textAlign = 'left'; g.textBaseline = 'middle'; g.font = '600 14px Barlow, sans-serif';
      if (hover === null) g.fillText(name, px(end.t) + 9, py(end[key]) + (key === 'h2' ? -4 : key === 'o2' ? 5 : 0));
      if (hover !== null) {
        const t = ((hover - L) / X) * tMax;
        const d = log.reduce((a, b) => (Math.abs(b.t - t) < Math.abs(a.t - t) ? b : a));
        if (key === lines[0][0]) { g.save(); g.strokeStyle = '#10302a'; g.lineWidth = 1; g.beginPath(); g.moveTo(px(d.t), T); g.lineTo(px(d.t), T + Y); g.stroke(); g.restore(); }
        g.beginPath(); g.arc(px(d.t), py(d[key]), 5, 0, 7); g.fill();
        g.textAlign = 'right';
        const col = lines.findIndex((l) => l[0] === key);
        g.fillText(`${name} ${d[key].toFixed(dp)}`, w - (lines.length - 1 - col) * 78, 8);
      }
    }
  }
  return { set(k) { kind = k; draw(); }, data(l) { log = l; draw(); } };
}
