// Prints the tour's sentences and sound cues with their exact times, for scripts/tour_audio.py.
import { CHAPTERS, DURATION, MOVE } from '../src/tour.js';

const lines = [], sounds = [];
for (const [k, c] of CHAPTERS.entries()) {
  const q = c.q, at = (type, t, d = 0, more = {}) => sounds.push({ type, at: +(c.start + t).toFixed(3), d: +d.toFixed(3), ...more });
  c.say.forEach((text, n) => lines.push({ id: c.id, n, text, at: +(c.start + q(n)).toFixed(3) }));
  // Camera moves
  if (k && !c.cut && !c.inside) at('whoosh', 0, MOVE, { gain: 1 });
  for (const s of c.shots) at('whoosh', s.from, s.over, { gain: 0.6 });
  for (const x of c.dip) at('whoosh', x - 0.35, 0.8, { gain: 0.45 });
  if (c.cut || c.inside) at('whoosh', -0.35, 1.1, { gain: 0.8 });
  for (const p of c.pins) at('pin', p.a, 0, { pan: p.side === 'left' ? -0.35 : p.side === 'right' ? 0.35 : 0 });
  const on = {
    kit: () => at('chime', 0.15, 0, { gain: 0.8 }),
    base: () => { for (const x of [0, 0.09, 0.21, 0.3]) at('snap', q(1) - 0.05 + x, 0, { pan: x * 3 - 0.45 }); at('slide', q(1) + 0.1, 1.7); at('slide', q.end(3) + 0.25, 1.5); for (const x of [0, 0.07, 0.15]) at('snap', q.end(3) + 1.6 + x, 0, { pan: 0.4 - x * 5 }); at('clunk', q.end(3) + 1.72); },
    supply: () => { at('hum', q(1), c.d - q(1) + CHAPTERS[k + 1].d, { gain: 1 }); at('ticks', q(1), q.end(1) - q(1), { n: 15 }); at('ticks', q(2) + 1.2, q.end(2) - q(2) - 1.5, { n: 7 }); },
    electrolyser: () => at('bubbles', 0.6, c.d - 0.8, { rate: 9, gain: 0.7 }),
    layers: () => { for (const x of [0, 0.12, 0.26]) at('snap', 0.62 + x, 0, { pan: 0.3 - x * 2, gain: 0.8 }); at('slide', 0.7, 1.9); },
    inside: () => at('bubbles', 0.2, c.d - 0.4, { rate: 7, deep: true }),
    tanks: () => at('bubbles', 0.3, c.d - 0.7, { rate: 22 }),
    solar: () => { at('snap', q(0) + 1.4, 0, { gain: 0.9, pan: -0.3 }); at('rail', q(2), q.end(2) - q(2)); at('rail', q.end(2) + 0.1, 1.4); },
    fuelcell: () => { for (const x of [0, 0.12, 0.26]) at('snap', q(1) + x, 0, { pan: 0.3 - x * 2, gain: 0.8 }); at('slide', q(1) + 0.1, 1.7); at('slide', q.end(2) + 0.15, 1.3); at('clunk', q.end(2) + 1.45, 0, { gain: 0.7 }); },
    load: () => at('ticks', q(1) + 0.3, q.end(1) - q(1) - 0.3, { n: 12 }),
    fan: () => at('fan', 0.5, c.d - 0.3),
    end: () => at('chime', q.end(1) + 0.25, 0, { gain: 1, end: true }),
  }[c.id];
  on?.();
}
console.log(JSON.stringify({ duration: DURATION, lines, sounds }));
