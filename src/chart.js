// Line and point plot. The caller passes a spec with axes, lines and an optional live marker.
export const niceMax = (x) => { if (!(x > 0)) return 1; const e = 10 ** Math.floor(Math.log10(x)); return [1, 1.5, 2, 3, 4, 5, 6, 8, 10].find((m) => m * e >= x * 0.999) * e; };
const trim = (v) => String(+v.toFixed(3));

export function createChart(canvas) {
  let spec = null, hover = null;
  const at = (e) => { const b = canvas.getBoundingClientRect(); hover = [e.clientX - b.left, e.clientY - b.top]; draw(); };
  canvas.addEventListener('pointermove', at);
  canvas.addEventListener('pointerdown', at);
  canvas.addEventListener('pointerleave', () => { hover = null; draw(); });
  new ResizeObserver(() => draw()).observe(canvas);

  function draw() {
    const w = canvas.clientWidth, h = canvas.clientHeight, dpr = Math.min(3, devicePixelRatio || 1);
    if (!w || !spec) return;
    if (canvas.width !== Math.round(w * dpr)) { canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr); }
    const g = canvas.getContext('2d'), { x, y, lines, live, mark, empty } = spec;
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, w, h);
    const L = 38, T = 24, X = w - L - (spec.room ?? 14), Y = h - T - 40;
    const px = (v) => L + (v / x.max) * X, py = (v) => T + Y - (v / y.max) * Y;
    const text = (t, a, b, align = 'left', base = 'middle', font = 400) => { g.font = `${font} 13px Archivo, sans-serif`; g.textAlign = align; g.textBaseline = base; g.fillText(t, a, b); };
    g.lineWidth = 1; g.strokeStyle = '#dfe3e2';
    for (let k = 0; k <= 4; k++) { const v = (y.max * k) / 4; g.beginPath(); g.moveTo(L, py(v)); g.lineTo(L + X, py(v)); g.stroke(); g.fillStyle = '#596166'; text(trim(v), L - 7, py(v), 'right'); }
    for (let k = 0; k <= 4; k++) text(trim((x.max * k) / 4), L + (X * k) / 4, T + Y + 14, 'center');
    text(y.label, 0, 8); text(x.label, L + X, h - 7, 'right');
    g.strokeStyle = '#596166'; g.beginPath(); g.moveTo(L, T + Y); g.lineTo(L + X, T + Y); g.stroke();
    if (empty && !lines.some((l) => l.pts.length)) text(empty, L + X / 2, T + Y / 2, 'center');

    g.save(); g.beginPath(); g.rect(L - 5, T - 5, X + 10, Y + 10); g.clip();
    for (const l of lines) {
      g.strokeStyle = g.fillStyle = l.color; g.globalAlpha = l.alpha ?? 1; g.lineWidth = l.dash ? 1.5 : 2.2; g.lineJoin = 'round'; g.setLineDash(l.dash ? [5, 4] : []);
      g.beginPath(); l.pts.forEach(([a, b], k) => (k ? g.lineTo(px(a), py(b)) : g.moveTo(px(a), py(b)))); g.stroke();
      if (l.dots) for (const [a, b] of l.pts) { g.beginPath(); g.arc(px(a), py(b), 3.4, 0, 7); g.fill(); }
    }
    g.globalAlpha = 1; g.setLineDash([]);
    if (live) { g.strokeStyle = '#15181a'; g.fillStyle = '#fff'; g.lineWidth = 2; g.beginPath(); g.arc(px(live[0]), py(live[1]), 5.5, 0, 7); g.fill(); g.stroke(); }
    g.restore();
    if (mark) { g.fillStyle = '#15181a'; g.beginPath(); g.moveTo(px(mark.x), py(mark.y)); g.lineTo(px(mark.x) - 5, py(mark.y) + (mark.y ? -9 : 9)); g.lineTo(px(mark.x) + 5, py(mark.y) + (mark.y ? -9 : 9)); g.fill(); text(mark.text, px(mark.x) + (mark.left ? -9 : 9), py(mark.y) - 13, mark.left ? 'right' : 'left', 'middle', 600); }
    for (const l of lines) if (l.name && l.pts.length && !hover) { const [a, b] = l.pts.at(-1); g.fillStyle = l.color; text(l.name, Math.min(px(a) + 8, w - 2 - g.measureText(l.name).width), py(b) + (l.dy ?? 0), 'left', 'middle', 600); }

    if (hover) {
      let best = null;
      for (const l of lines) if (!l.dash || lines.length < 3) for (const q of l.pts) { const d = Math.abs(px(q[0]) - hover[0]) + 0.35 * Math.abs(py(q[1]) - hover[1]); if (!best || d < best.d) best = { d, q, l }; }
      if (best && best.d < 60) {
        const [a, b] = best.q; g.fillStyle = best.l.color; g.beginPath(); g.arc(px(a), py(b), 5, 0, 7); g.fill();
        const t = `${best.l.name ? `${best.l.name}  ` : ''}${a.toFixed(x.dp ?? 2)} ${x.unit}, ${b.toFixed(y.dp ?? 2)} ${y.unit}`; g.fillStyle = '#15181a'; text(t, w - 2, 8, 'right', 'middle', 600);
      }
    }
  }
  return { show(s) { spec = s; draw(); } };
}
