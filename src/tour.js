// The guided 3D tour. draw(t) sets up everything for second t and nothing else, so the
// same script plays live on the site and renders to video through HyperFrames (tour/).
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const ease = (x) => { x = clamp(x); return x < 0.5 ? 4 * x ** 3 : 1 - (-2 * x + 2) ** 3 / 2; }; // slow in, slow out
const ramp = (t, a, b) => ease((t - a) / (b - a));
const mix = (a, b, x) => a + (b - a) * x;
const DEG = Math.PI / 180;

/* cam: at = point of interest in cm, az and el = camera direction in degrees,
   w and h = how many cm must fit. A smaller w and h is a closer zoom.
   to: a second framing the camera pushes into between two times.
   live: what the kit does at second t of the chapter.
   control: the matching control in the side panel. */
export const CHAPTERS = [
  { id: 'kit', d: 6, title: 'Meet the kit', text: 'It turns light or electricity into hydrogen, stores the gas, then turns it back into power.',
    exp: 1, cam: { at: [-6.5, 0.8, 0], az: -14, el: 28, w: 64, h: 36, turn: 2.2 }, live: (t, s) => { s.dcVolts = 1.85; s.h2 = 4; s.o2 = 2; } },
  { id: 'base', d: 12, title: 'Base', text: 'Four ribbed tiles clip together from below. Pockets hold each part, and rails run across the right side.',
    exp: 1, control: 'explode', isolate: (t) => (t > 0.7 && t < 11.3 ? 'base' : null), cam: { at: [0, 0.2, 0], az: -24, el: 27, w: 52, h: 30, turn: 1.5 },
    to: { from: 4.6, until: 7, at: [0, 0.4, 0], az: -34, el: -38, w: 50, h: 31 },
    live: (t, s, ui) => { s.dcVolts = 0; s.h2 = 4; s.o2 = 2; ui.explode = ramp(t, 1.4, 3.4) - ramp(t, 9.4, 11); } },
  { id: 'supply', d: 7, title: 'DC supply', text: 'Set the voltage here. Almost no current flows until about 1.55 V, then it climbs quickly.',
    exp: 1, control: 'volts', cam: { at: [-27, 1.4, 4], az: 36, el: 20, w: 23, h: 14 }, to: { from: 1.6, until: 4.6, at: [-27, 1.7, 4.4], az: 40, el: 14, w: 14.5, h: 8.8 },
    live: (t, s) => { s.dcVolts = +(1.85 * ramp(t, 1.4, 5.2)).toFixed(2); s.h2 = 4; s.o2 = 2; } },
  { id: 'electrolyser', d: 7, title: 'Electrolyser', text: 'Current enters through the red and black leads. The gas leaves through the clear hoses.',
    exp: 1, control: 'rI', cam: { at: [-7.8, 2.8, -2.4], az: 0, el: 35, w: 15, h: 11.5, turn: 1.5 }, to: { from: 5.6, until: 7, at: [-8, 2.3, -3.2], az: 8, el: 24, w: 3.2, h: 2.4 },
    live: (t, s) => { s.dcVolts = 1.85; s.h2 = 4.2; s.o2 = 2.1; }, fadeOut: 0.35 },
  { id: 'inside', d: 9, title: 'Inside the cell', text: 'Water splits on the left. Protons cross the membrane, electrons take the wire, and hydrogen forms on the right.',
    exp: 1, control: 'rI', inside: true, fadeIn: 0.45, fadeOut: 0.35, micro: { turn: 3.4, w: 19, h: 16.5, zoomW: 14, zoomH: 13.2 }, cam: { at: [-8, 2.3, -3.2], az: 8, el: 24, w: 3.2, h: 2.4 },
    live: (t, s) => { s.dcVolts = 1.85; s.h2 = 4.4; s.o2 = 2.2; } },
  { id: 'tanks', d: 8, title: 'Gas tanks', text: 'Gas pushes the water up. Hydrogen fills twice as fast as oxygen. Time is sped up here.',
    exp: 1, control: 'gH', cut: true, fadeIn: 0.45, cam: { at: [-7.5, 4.6, 4.4], az: 6, el: 36, w: 17, h: 14 }, to: { from: 1.2, until: 6.4, at: [-7.6, 2.9, 4.8], az: 10, el: 40, w: 13.5, h: 9 },
    live: (t, s) => { s.dcVolts = 1.85; const x = ramp(t, 0.6, 7.4); s.h2 = mix(4.4, 26, x); s.o2 = mix(2.2, 13, x); s.t = x * 211; } },
  { id: 'solar', d: 9, title: 'Solar module and lamp', text: 'Swing the lamp along its rail. The more directly it shines, the more current the module gives.',
    exp: 1, source: 'solar', control: 'angle', cam: { at: [-16.5, 3.4, -7], az: -36, el: 25, w: 30, h: 22, turn: 1.5 },
    live: (t, s) => { s.angle = Math.round(48 * Math.sin(ramp(t, 1.8, 8.2) * Math.PI * 2)); s.brightness = 1; s.h2 = 26; s.o2 = 13; } },
  { id: 'load', d: 8, title: 'Load box', text: 'Turn the knob to change the resistance, and read voltage and current at each step to plot a curve.',
    exp: 5, control: 'load', cam: { at: [-3, 0.4, 17], az: 6, el: 36, w: 22, h: 17 }, to: { from: 1.6, until: 3.2, at: [-3, -0.6, 23.2], az: 0, el: 48, w: 11, h: 7 },
    live: (t, s) => { s.load = 1 - 0.82 * ramp(t, 2.2, 7); s.h2 = 26 - t * 0.2; s.o2 = 13 - t * 0.1; } },
  { id: 'fuelcell', d: 9, title: 'Fuel cell', text: 'Plates, ribs, gaskets and the membrane. Hydrogen and oxygen meet here to make electricity and water.',
    exp: 5, control: 'rP', isolate: (t) => (t > 0.8 && t < 8.2 ? 'fuelcell' : null), cam: { at: [-5, 2.3, 10.4], az: -36, el: 22, w: 15.5, h: 9.5, turn: 3 },
    live: (t, s, ui) => { s.load = 0.4; s.h2 = 24; s.o2 = 12; ui.explode = ramp(t, 1.2, 3) - ramp(t, 6.6, 8); } },
  { id: 'fan', d: 6, title: 'Fan', text: 'The fuel cell’s electricity turns the fan. It needs only about 10 mW.',
    exp: 5, load: 'fan', control: 'fcLoad', cam: { at: [8.6, 3.5, -1.1], az: -46, el: 18, w: 13, h: 10, turn: 3 }, live: (t, s) => { s.h2 = 23; s.o2 = 11.5; } },
  { id: 'end', d: 6, title: 'Now try it yourself', text: 'Pick an experiment, change the settings and measure your own results.',
    exp: 1, control: 'tabs', cam: { at: [-6.5, 0.8, 0], az: -16, el: 32, w: 62, h: 35, turn: 2.2 }, live: (t, s) => { s.dcVolts = 1.85; s.h2 = 23; s.o2 = 11.5; } },
];
{ let at = 0; for (const c of CHAPTERS) { c.start = at; at += c.d; } }
export const DURATION = CHAPTERS.reduce((a, c) => a + c.d, 0);
const MOVE = 1.7; // seconds the camera takes to fly to the next stop
export const chapterAt = (t) => { let k = CHAPTERS.length - 1; while (k && t < CHAPTERS[k].start - 1e-6) k--; return k; };

const blend = (a, b, x, arc = 0) => {
  const far = Math.hypot(...a.at.map((v, k) => v - b.at[k])), lift = 1 + arc * Math.min(0.55, far / 34) * Math.sin(Math.PI * x);
  const size = (k) => Math.exp(mix(Math.log(a[k]), Math.log(b[k]), x)) * lift; // zoom out a little on the way
  return { at: a.at.map((v, k) => mix(v, b.at[k], x)), az: mix(a.az, b.az, x), el: mix(a.el, b.el, x), w: size('w'), h: size('h') };
};
function ownPose(c, t) {
  const slow = Math.max(0, t), base = { ...c.cam, az: c.cam.az + (c.cam.turn ?? 0) * slow };
  return c.to ? blend(base, c.to, ramp(t, c.to.from, c.to.until)) : base;
}
export function cameraAt(t) {
  const k = chapterAt(t), c = CHAPTERS[k], local = t - c.start, own = ownPose(c, local);
  if (!k || c.cut || c.inside || local >= MOVE) return own;
  return blend(ownPose(CHAPTERS[k - 1], CHAPTERS[k - 1].d + local), own, ease(local / MOVE), 1);
}

/* stage: { s, ui, reset, jump, step, camera, micro, veil, caption, chapter } from main.js */
export function createTour(stage) {
  const { s, ui } = stage;
  let last = null, shown = -1;
  function draw(t) {
    t = clamp(t, 0, DURATION - 1e-4);
    const k = chapterAt(t), c = CHAPTERS[k], local = t - c.start;
    Object.assign(s, { exp: c.exp, source: c.source ?? 'dc', fcLoad: c.load ?? 'box', fan: false, load: 1, angle: 0, brightness: 1, dcVolts: 0, run: null, t: 0, running: true, speed: 1 });
    ui.explode = 0; ui.isolate = c.isolate?.(local) ?? null; ui.labels = false; ui.flow = true;
    c.live(local, s, ui);
    if (k !== shown) { shown = k; stage.chapter(c, k); }
    const p = cameraAt(t), a = p.az * DEG, e = p.el * DEG;
    stage.camera({ at: p.at, dir: [Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)], w: p.w, h: p.h }, !!c.inside);
    if (c.inside) { const m = c.micro, x = ramp(local, 1.5, 5.5), q = (-12 + m.turn * local) * DEG; stage.micro({ dir: [Math.sin(q), 0.1, Math.cos(q)], w: mix(m.w, m.zoomW, x), h: mix(m.h, m.zoomH, x), at: [0, 1.05, 0] }); }
    stage.veil(Math.max(c.fadeIn ? 1 - clamp(local / c.fadeIn) : 0, c.fadeOut ? clamp((local - c.d + c.fadeOut) / c.fadeOut) : 0));
    stage.caption(k === 0 ? clamp((local - 0.4) / 0.4) : Math.min(clamp((local - 0.1) / 0.35), k === CHAPTERS.length - 1 ? 1 : clamp((c.d - local) / 0.15)));
    // Moving parts depend on time passed. Play forward in small steps; after a jump, settle first.
    const gap = last === null ? 1 : t - last;
    if (gap < 0 || gap > 0.5) stage.jump(); else stage.step(gap);
    last = t;
  }
  return { draw, forget() { last = null; shown = -1; } };
}
