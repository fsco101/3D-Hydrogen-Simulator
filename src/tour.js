// The guided 3D tour. draw(t) sets up everything for second t and nothing else, so the
// same script plays live on the site and renders to video through HyperFrames (tour/).
import { SPEECH } from './narration.js';

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const ease = (x) => { x = clamp(x); return x < 0.5 ? 4 * x ** 3 : 1 - (-2 * x + 2) ** 3 / 2; }; // slow in, slow out
const ramp = (t, a, b) => ease((t - a) / (b - a));
const mix = (a, b, x) => a + (b - a) * x;
const DEG = Math.PI / 180;

/* say: the narration, one entry per sentence. After changing a sentence, run scripts/tour_audio.py.
   q(k) = the second sentence k starts within its chapter, q.end(k) = when it ends. Everything else is timed from these.
   cam: at = point of interest in cm, az and el = camera direction in degrees, w and h = how many cm must fit.
   A smaller w and h is a closer zoom. shots: later framings the camera moves into.
   live: what the kit does at second t. pins: callouts on the model, shown from a to b.
   control: the matching control in the side panel. lead, gap, tail: pauses before, between and after sentences. */
export const CHAPTERS = [
  { id: 'kit', title: 'Meet the kit', exp: 1, lead: 1.2,
    say: ['Welcome to the hydrogen simulator.', 'This kit uses electricity or light to make hydrogen, stores the gas, and then turns it back into power.', 'Let’s look at each part and see what it does.'],
    cam: { at: [-6.5, 0.8, 0], az: -14, el: 28, w: 66, h: 36, turn: 1.3 }, live: (t, s) => { s.dcVolts = 1.85; s.h2 = 4; s.o2 = 2; } },

  { id: 'base', title: 'Base', exp: 1, control: 'explode', tail: 2.3,
    say: ['Everything stands on the base. It is made of four tiles, laid out two by two.', 'Take it apart, and you can see the clips that lock the tiles together from below.', 'Underneath, ribs keep each tile stiff.', 'On top, pockets hold the cells and tanks in place, and two rails run across the right side.'],
    cam: { at: [-1, 0, 0], az: -14, el: 46, w: 62, h: 42, turn: 0.7 },
    shots: (q) => [{ from: q.end(1) - 0.2, over: 2.2, at: [0, 0, 0], az: -30, el: -46, w: 66, h: 47 }, { from: q(3) - 1, over: 2.4, at: [-1, 0.5, 0], az: -18, el: 50, w: 60, h: 41 }],
    live: (t, s, ui, q) => { s.h2 = 4; s.o2 = 2; ui.explode = ramp(t, q(1) - 0.2, q(1) + 1.9) - ramp(t, q.end(3) + 0.2, q.end(3) + 1.9); },
    pins: (q) => [
      { text: 'Tile', on: 'tile-1-1', at: [-7, 0, -12], a: q(0) + 2.4, b: q.end(0) }, { text: 'Tile', on: 'tile1-1', at: [12, 0, -11], a: q(0) + 2.6, b: q.end(0) },
      { text: 'Tile', on: 'tile-11', at: [-15, 0, 12], a: q(0) + 2.8, b: q.end(0) }, { text: 'Tile', on: 'tile11', at: [12, 0, 11.5], a: q(0) + 3, b: q.end(0) },
      { text: 'Clip', on: 'clips', at: [0, -1.4, 11.25], a: q(1) + 2.2, b: q.end(1) },
      { text: 'Ribs', on: 'tile-11', at: [-13.3, -1.86, 7.5], a: q(2) + 0.5, b: q.end(2) }, { text: 'Ribs', on: 'tile11', at: [10.4, -1.76, 8.2], a: q(2) + 0.5, b: q.end(2) },
      { text: 'Pocket', on: 'tile-11', at: [-11.6, -0.2, 6.4], side: 'left', a: q(3) + 0.8, b: q.end(3) }, { text: 'Rail', on: 'rail1', at: [10.4, -0.2, 7.5], a: q(3) + 3.2, b: q.end(3) }, { text: 'Rail', on: 'rail-1', at: [12, -0.2, -7.5], a: q(3) + 3.4, b: q.end(3) },
    ] },

  { id: 'supply', title: 'DC supply', exp: 1, control: 'volts',
    say: ['The DC supply powers the electrolyser, and this knob sets the voltage.', 'As the voltage rises, almost no current flows at first.', 'Above about one point five five volts, water starts to split, and the current climbs quickly.', 'Stay below two volts, because more can damage the cell.'],
    show: { 2: 'Above about 1.55 V, water starts to split, and the current climbs quickly.', 3: 'Stay below 2 V, because more can damage the cell.' },
    cam: { at: [-28.5, 1.4, 4.4], az: 36, el: 20, w: 23, h: 14 }, shots: (q) => [{ from: q(1) - 1, over: 2.6, at: [-28.5, 1.7, 4.9], az: 40, el: 14, w: 18.5, h: 8.8 }],
    live: (t, s, ui, q) => { s.dcVolts = +(1.5 * ramp(t, q(1), q.end(1)) + 0.35 * ramp(t, q(2) + 1.2, q.end(2) - 0.3)).toFixed(2); s.h2 = 4; s.o2 = 2; },
    pins: (q) => [{ text: 'Voltage knob', on: 'supply', at: [2.6, 6.3, 4.6], a: q(0) + 2, b: q.end(0) + 0.3 }, { text: 'Voltage', on: 'supply', at: [-5.3, 6.1, 4.3], side: 'left', a: q(1) + 0.2, b: q.end(2) }, { text: 'Current', on: 'supply', at: [-5.3, 4.3, 4.3], side: 'left', a: q(1) + 1.6, b: q.end(2) }] },

  { id: 'electrolyser', title: 'Electrolyser', exp: 1, control: 'rI', fadeOut: 0.35,
    say: ['This is the electrolyser, where water becomes gas.', 'Current comes in through the red lead and goes back through the black one.', 'Oxygen leaves on the left, and hydrogen leaves on the right.', 'The lower hoses bring water back from the tanks.'],
    cam: { at: [-7.8, 2.8, -2.4], az: 0, el: 35, w: 16, h: 12, turn: 0.6 }, shots: (q) => [{ from: q(2) - 0.8, over: 2, at: [-7.9, 2.2, -2.6], az: 4, el: 24, w: 13, h: 8.6 }],
    live: (t, s) => { s.dcVolts = 1.85; s.h2 = 4.2; s.o2 = 2.1; },
    pins: (q) => [
      { text: 'Red lead (+)', at: [-8.72, 5.1, -4.2], side: 'left', a: q(1) + 0.6, b: q.end(1) }, { text: 'Black lead (−)', at: [-7.28, 5.1, -4.2], side: 'right', a: q(1) + 2.2, b: q.end(1) },
      { text: 'Oxygen out', at: [-10.6, 3.2, -2.2], side: 'left', a: q(2) + 0.1, b: q.end(2) }, { text: 'Hydrogen out', at: [-5.4, 3.2, -2.2], side: 'right', a: q(2) + 1.7, b: q.end(2) },
      { text: 'Water in', at: [-10.6, 0.9, -2.2], side: 'left', a: q(3) + 0.2, b: q.end(3) }, { text: 'Water in', at: [-5.4, 0.9, -2.2], side: 'right', a: q(3) + 0.3, b: q.end(3) },
    ] },

  { id: 'layers', title: 'Cell layers', exp: 1, control: 'rI', cut: true, fadeIn: 0.35, fadeOut: 0.4, lead: 0.8, tail: 1.5, isolate: () => 'electrolyser',
    say: ['Opened up, the cell is a stack of layers between two clear end plates.', 'Metal collectors carry the current, and their ribs leave channels for water and gas.', 'Soft gaskets seal the edges.', 'In the middle is the membrane. It lets protons through, but keeps the two gases apart.'],
    cam: { at: [-8, 2.2, -3.2], az: -38, el: 22, w: 16.5, h: 9.5, turn: 0.8 }, shots: (q) => [{ from: q.end(3) - 0.1, over: 1.6, at: [-8, 2.1, -3.2], az: -50, el: 14, w: 3.4, h: 2.6 }],
    live: (t, s, ui, q) => { s.dcVolts = 1.85; s.h2 = 4.2; s.o2 = 2.1; ui.explode = ramp(t, 0.6, 2.8); },
    pins: (q) => [
      { text: 'End plate', on: 'electrolyser/0', at: [0, 2.55, 0], a: q(0) + 2.4, b: q.end(0) }, { text: 'End plate', on: 'electrolyser/3', at: [0, -2.55, 0], side: 'down', a: q(0) + 2.4, b: q.end(0) },
      { text: 'Collector', on: 'electrolyser/1', at: [0, 1.95, 0], a: q(1) + 0.3, b: q.end(1) }, { text: 'Collector', on: 'electrolyser/4', at: [0, -1.95, 0], side: 'down', a: q(1) + 0.3, b: q.end(1) },
      { text: 'Gasket', on: 'electrolyser/2', at: [0, 2.35, 0], a: q(2) + 0.2, b: q.end(2) }, { text: 'Gasket', on: 'electrolyser/5', at: [0, -2.35, 0], side: 'down', a: q(2) + 0.2, b: q.end(2) },
      { text: 'Membrane', on: 'electrolyser/6', at: [0, 2.2, 0], a: q(3) + 0.8, b: q.end(3) },
    ] },

  { id: 'inside', title: 'Inside the cell', exp: 1, control: 'rI', inside: true, fadeIn: 0.45, fadeOut: 0.4, micro: { turn: 1.6, w: 19, h: 16.5, zoomW: 14.5, zoomH: 13.4 }, cam: { at: [-8, 2.1, -3.2], az: -50, el: 14, w: 3.4, h: 2.6 },
    say: ['Now we are inside. On the left, water splits into oxygen, protons and electrons.', 'The protons cross the membrane, while the electrons take the long way around, through the wire.', 'On the right they meet again and form hydrogen.'],
    live: (t, s) => { s.dcVolts = 1.85; s.h2 = 4.4; s.o2 = 2.2; } },

  { id: 'tanks', title: 'Gas tanks', exp: 1, control: 'gH', cut: true, fadeIn: 0.45,
    say: ['The gas collects in these two tanks. As it builds up, it pushes water into the chamber above.', 'You read the volume on the scale. Time is sped up here.', 'Hydrogen fills twice as fast as oxygen, because every water molecule holds two hydrogen atoms and one oxygen atom.'],
    cam: { at: [-7.6, 4.4, 4.4], az: -34, el: 32, w: 21, h: 14 }, shots: (q) => [{ from: q(1) - 1, over: 3, at: [-7.9, 2.9, 4.6], az: -40, el: 28, w: 18.5, h: 9.4 }],
    live: (t, s, ui, q) => { s.dcVolts = 1.85; const x = clamp((t - 0.6) / (q.end(2) - 0.6)); s.h2 = mix(4.4, 26, x); s.o2 = mix(2.2, 13, x); s.t = x * 211; },
    pins: (q) => [
      { text: 'Water', on: 'o2tank', at: [-1.8, 4.1, 1.2], side: 'left', a: q(0) + 3.6, b: q.end(0) }, { text: 'Gas', on: 'o2tank', at: [-1.8, 3, 1.2], side: 'left', a: q(0) + 2.6, b: q.end(0) },
      { text: 'Scale', on: 'h2tank', at: [0.1, 2.3, 1.95], side: 'right', a: q(1) + 0.6, b: q.end(1) },
      { text: (s) => `H₂ ${s.h2.toFixed(1)} mL`, on: 'h2tank', at: [1.85, 2.6, 1.2], side: 'right', a: q(2) + 0.1, b: q.end(2) + 0.6 }, { text: (s) => `O₂ ${s.o2.toFixed(1)} mL`, on: 'o2tank', at: [-1.85, 2.6, 1.2], side: 'left', a: q(2) + 1.4, b: q.end(2) + 0.6 },
    ] },

  { id: 'solar', title: 'Solar module and lamp', exp: 1, source: 'solar', control: 'angle', lead: 1.8,
    say: ['Light can do the same job. Here the lamp and solar module take the place of the DC supply.', 'With the lamp pointing straight at the cells, the module gives its highest current.', 'Swing the lamp to the side, and the current drops.'],
    cam: { at: [-17, 3.4, -8.6], az: -36, el: 25, w: 31, h: 22, turn: 0.7 },
    live: (t, s, ui, q) => { s.brightness = +ramp(t, q(0) + 1.4, q(0) + 2.6).toFixed(2); s.angle = Math.round(50 * (ramp(t, q(2), q.end(2)) - ramp(t, q.end(2) + 0.1, q.end(2) + 1.5))); s.h2 = 26; s.o2 = 13; }, tail: 1.9,
    pins: (q) => [{ text: 'Lamp', lamp: true, at: [0, 1.6, 0], a: q(0) + 1.8, b: q.end(0) }, { text: 'Solar module', on: 'solar', at: [-16.4, 6.6, -10.1], side: 'right', a: q(0) + 2.4, b: q.end(0) }, { text: (s, r) => `${r.cell.i.toFixed(3)} A`, on: 'solar', at: [-13, 1.2, -9], side: 'right', a: q(1) + 0.4, b: q.end(2) + 1.5 }] },

  { id: 'fuelcell', title: 'Fuel cell', exp: 5, control: 'rP', tail: 2.4,
    say: ['The fuel cell does the reverse. It joins hydrogen and oxygen to make electricity and water.', 'Its layers match the electrolyser: end plates, collectors, gaskets and a membrane.', 'Hydrogen feeds the right side, and oxygen feeds the left. The membrane keeps them apart, so the electrons have to travel through the wires.'],
    dip: (q) => [q(1) - 0.35, q.end(2) + 1.9], isolate: (t, q) => (t > q(1) - 0.35 && t < q.end(2) + 1.9 ? 'fuelcell' : null),
    cam: { at: [-5, 2.6, 10], az: -20, el: 26, w: 17, h: 11.5, turn: 0.8 }, shots: (q) => [{ from: q(1) - 1.4, over: 2.2, at: [-5, 2.2, 10.4], az: -38, el: 22, w: 16.5, h: 9.5 }],
    live: (t, s, ui, q) => { s.load = 0.4; s.h2 = 24; s.o2 = 12; ui.explode = ramp(t, q(1), q(1) + 2) - ramp(t, q.end(2) + 0.1, q.end(2) + 1.6); },
    pins: (q) => [
      { text: 'End plate', on: 'fuelcell/0', at: [0, 2.55, 0], a: q(1) + 1.6, b: q.end(1) }, { text: 'Collector', on: 'fuelcell/1', at: [0, -1.95, 0], side: 'down', a: q(1) + 2.2, b: q.end(1) }, { text: 'Gasket', on: 'fuelcell/2', at: [0, 2.35, 0], a: q(1) + 3, b: q.end(1) }, { text: 'Membrane', on: 'fuelcell/6', at: [0, -2.2, 0], side: 'down', a: q(1) + 3.6, b: q.end(1) },
      { text: 'Hydrogen side', on: 'fuelcell/3', at: [0, 2.7, 0], a: q(2) + 0.2, b: q.end(2) }, { text: 'Oxygen side', on: 'fuelcell/0', at: [0, 2.7, 0], a: q(2) + 1.7, b: q.end(2) },
    ] },

  { id: 'load', title: 'Load box', exp: 5, control: 'load',
    say: ['The load box measures what the fuel cell can deliver.', 'Turn the knob to lower the resistance. The current rises, and the voltage falls.', 'Note both readings at every step, and you can plot the fuel cell’s curve.'],
    cam: { at: [-3, 0.4, 17], az: 6, el: 36, w: 22, h: 17 }, shots: (q) => [{ from: q(1) - 1.4, over: 2, at: [-3, -0.6, 23.2], az: 0, el: 48, w: 16.5, h: 7.4 }],
    live: (t, s, ui, q) => { s.load = 1 - 0.82 * ramp(t, q(1) + 0.3, q.end(1)); s.h2 = 26 - t * 0.12; s.o2 = 13 - t * 0.06; },
    pins: (q) => [{ text: 'Load knob', on: 'loadbox', at: [3.65, 3.5, -0.1], side: 'right', a: q(1) - 0.2, b: q.end(1) }, { text: 'Voltage', on: 'loadbox', at: [-4.2, 3.7, -0.8], side: 'left', a: q(1) + 2.6, b: q.end(2) }, { text: 'Current', on: 'loadbox', at: [-4.2, 3, 0.45], side: 'left', a: q(1) + 2.4, b: q.end(2) }] },

  { id: 'fan', title: 'Fan', exp: 5, load: 'fan', control: 'fcLoad',
    say: ['You can also connect the fan, and see the stored hydrogen do some work.', 'It needs only about ten milliwatts, so a little gas keeps it turning for a long time.'],
    show: { 1: 'It needs only about 10 mW, so a little gas keeps it turning for a long time.' },
    cam: { at: [8.6, 3.5, -1.1], az: -46, el: 18, w: 14, h: 10, turn: 1.6 }, live: (t, s) => { s.h2 = 23; s.o2 = 11.5; } },

  { id: 'end', title: 'Now try it yourself', exp: 1, control: 'tabs', tail: 2.2,
    say: ['That is the whole cycle: from electricity to hydrogen, and back again.', 'Now it’s your turn. Pick an experiment, change the settings, and measure your own results.'],
    cam: { at: [-6.5, 0.8, 0], az: -18, el: 32, w: 64, h: 35, turn: 1.2 }, live: (t, s) => { s.dcVolts = 1.85; s.h2 = 23; s.o2 = 11.5; } },
];

// Lay the sentences out in time, then give every chapter its length and start.
{ let start = 0;
  for (const c of CHAPTERS) {
    let t = c.lead ?? 1.3;
    c.lines = c.say.map((text, k) => { const a = t, b = a + (SPEECH[c.id]?.[k]?.[1] ?? text.length / 15); t = b + (c.gap ?? 0.45); return { a, b, text: c.show?.[k] ?? text }; });
    c.q = Object.assign((k) => c.lines[k].a, { end: (k) => c.lines[k].b });
    c.start = start; c.d = +(c.lines.at(-1).b + (c.tail ?? 1)).toFixed(3); start += c.d;
    c.shots = c.shots?.(c.q) ?? []; c.pins = c.pins?.(c.q) ?? []; c.dip = c.dip?.(c.q) ?? [];
  } }
export const DURATION = CHAPTERS.reduce((a, c) => a + c.d, 0);
export const MOVE = 1.8; // seconds the camera takes to fly to the next stop
export const chapterAt = (t) => { let k = CHAPTERS.length - 1; while (k && t < CHAPTERS[k].start - 1e-6) k--; return k; };

const blend = (a, b, x, arc = 0) => {
  const far = Math.hypot(...a.at.map((v, k) => v - b.at[k])), lift = 1 + arc * Math.min(0.55, far / 34) * Math.sin(Math.PI * x);
  const size = (k) => Math.exp(mix(Math.log(a[k]), Math.log(b[k]), x)) * lift; // zoom out a little on the way
  return { at: a.at.map((v, k) => mix(v, b.at[k], x)), az: mix(a.az, b.az, x), el: mix(a.el, b.el, x), w: size('w'), h: size('h') };
};
function ownPose(c, t) {
  const slow = Math.max(0, t), base = { ...c.cam, az: c.cam.az + (c.cam.turn ?? 0) * slow };
  return c.shots.reduce((p, x) => blend(p, x, ramp(t, x.from, x.from + x.over)), base);
}
export function cameraAt(t) {
  const k = chapterAt(t), c = CHAPTERS[k], local = t - c.start, own = ownPose(c, local);
  if (!k || c.cut || c.inside || local >= MOVE) return own;
  return blend(ownPose(CHAPTERS[k - 1], CHAPTERS[k - 1].d + local), own, ease(local / MOVE), 1);
}

/* stage: { s, ui, jump, step, camera, micro, veil, chapter, line, pins } from main.js */
export function createTour(stage) {
  const { s, ui } = stage;
  let last = null, shown = -1;
  function draw(t) {
    t = clamp(t, 0, DURATION - 1e-4);
    const k = chapterAt(t), c = CHAPTERS[k], local = t - c.start;
    Object.assign(s, { exp: c.exp, source: c.source ?? 'dc', fcLoad: c.load ?? 'box', fan: false, load: 1, angle: 0, brightness: 1, dcVolts: 0, run: null, t: 0, running: true, speed: 1 });
    ui.explode = 0; ui.isolate = c.isolate?.(local, c.q) ?? null; ui.labels = false; ui.flow = true;
    c.live(local, s, ui, c.q);
    if (k !== shown) { shown = k; stage.chapter(c, k); }
    const p = cameraAt(t), a = p.az * DEG, e = p.el * DEG;
    stage.camera({ at: p.at, dir: [Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)], w: p.w, h: p.h }, !!c.inside);
    if (c.inside) { const m = c.micro, x = ramp(local, 2, 9), q = (-12 + m.turn * local) * DEG; stage.micro({ dir: [Math.sin(q), 0.1, Math.cos(q)], w: mix(m.w, m.zoomW, x), h: mix(m.h, m.zoomH, x), at: [0, 1.05, 0] }); }
    stage.veil(Math.max(c.fadeIn ? 1 - clamp(local / c.fadeIn) : 0, c.fadeOut ? clamp((local - c.d + c.fadeOut) / c.fadeOut) : 0, ...c.dip.map((x) => 1 - Math.abs(local - x) / 0.28)));
    // The caption holds each sentence until just before the next one starts
    let n = 0; while (n < c.lines.length - 1 && local >= c.lines[n + 1].a - 0.15) n++;
    const from = n ? c.lines[n].a - 0.15 : k ? 0.1 : 0.4, until = n < c.lines.length - 1 ? c.lines[n + 1].a - 0.15 : k === CHAPTERS.length - 1 ? Infinity : c.d;
    const fade = (a, b) => Math.min(clamp((local - a) / 0.25), clamp((b - local) / 0.12));
    stage.line(c.lines[n].text, fade(from, until), n ? 1 : k ? fade(0.1, Infinity) : fade(0.4, Infinity));
    // Moving parts depend on time passed. Play forward in small steps; after a jump, settle first.
    const gap = last === null ? 1 : t - last;
    if (gap < 0 || gap > 0.5) stage.jump(); else stage.step(gap);
    last = t;
    stage.pins(c, k, (p) => Math.min(clamp((local - p.a) / 0.25), clamp((p.b + 0.25 - local) / 0.25)));
  }
  return { draw, forget() { last = null; shown = -1; } };
}
