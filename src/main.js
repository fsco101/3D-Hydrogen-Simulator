import '@fontsource/archivo/latin-400.css';
import '@fontsource/archivo/latin-500.css';
import '@fontsource/archivo/latin-600.css';
import '@fontsource/archivo-narrow/latin-600.css';
import './style.css';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { CSS2DObject, CSS2DRenderer } from 'three/addons/renderers/CSS2DRenderer.js';
import * as M from './sim.js';
import { createLab } from './lab.js';
import { createMicro } from './micro.js';
import { studioEnvironment } from './studio.js';
import { createChart, niceMax } from './chart.js';
import { EXPERIMENTS, INCIDENTS, PARTS } from './content.js';
import { INK } from './colors.js';
import { createTour, CHAPTERS, DURATION } from './tour.js';
import { createFaultSound, createSound } from './sound.js';
import { createEffects } from './effects.js';

const $ = (id) => document.getElementById(id);
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const sim = M.createSim(), s = sim.state;
const chart = createChart($('plot'));
const ui = { explode: 0, labels: true, flow: true, view: 'iso', part: null, isolate: null, step: 0, plot: 'a', sweep: null, tour: false, incident: null };
const film = document.body.hasAttribute('data-film'); // the page HyperFrames records
const steps = () => EXPERIMENTS[s.exp].steps;
const activeCell = () => (s.exp === 5 ? 'fuelcell' : 'electrolyser');
const lit = () => s.exp === 2 || (s.exp === 1 && s.source === 'solar');
let three = null;

/* ---------- 3D view ---------- */
// at: what the camera looks at, dir: where it sits, w/h: how many cm must fit
const VIEWS = {
  iso: { label: 'Iso', get: () => (s.exp === 2 ? { at: [-3, -0.5, 5.5], dir: [-0.2, 0.72, 1], w: 54, h: 42 } : lit() ? { at: [-3, 1.2, 1], dir: [-0.3, 0.58, 1], w: 53, h: 33 } : s.exp === 5 ? { at: [0, 0.4, 3], dir: [-0.16, 0.66, 1], w: 46, h: 33 } : { at: [-7.5, 0.4, 0], dir: [-0.14, 0.62, 1], w: 69, h: 34 }) },
  top: { label: 'Top', get: () => ({ at: [lit() || s.exp === 5 ? 0 : -8, 0, s.exp === 5 || s.exp === 2 ? 5 : 0], dir: [0, 1, 0.02], w: lit() || s.exp === 5 ? 46 : 60, h: 42 }) },
  tanks: { label: 'Collectors', get: () => ({ at: [-7.5, 4, 4.4], dir: [0.16, 0.92, 1], w: 16, h: 13.5 }) },
  fan: { label: 'Output', get: () => ({ at: [8.6, 3.4, -1.1], dir: [-0.8, 0.42, 0.9], w: 13, h: 10 }) },
  ribs: { label: 'Ribs', get: () => ({ at: [0, -2, 0], dir: [0, -1, 0.16], w: 47, h: 35 }) },
  base: { label: 'Base parts', explode: 1, isolate: 'base', get: () => ({ at: [0, 0, 0], dir: [-0.2, 0.95, 1], w: 60, h: 46 }) },
  cell: { label: 'Cell parts', explode: 1, isolate: true, get: () => ({ at: s.exp === 5 ? [-5, 2.2, 10.4] : [-8, 2.2, -3.2], dir: [-0.55, 0.42, 0.9], w: 16, h: 9.5 }) },
  inside: { label: 'Inside the cell' },
  // Used by the faults
  bang: { get: () => ({ at: [-4.5, 2.6, 3.5], dir: [-0.05, 0.5, 1], w: 38, h: 25 }) },
  leak: { get: () => ({ at: [-3.2, 3.6, 5.6], dir: [0.5, 0.62, 1], w: 19, h: 14 }) },
  short: { get: () => (s.exp === 2 ? { at: [-13.4, 1.6, -9.9], dir: [1, 0.85, -0.3], w: 17, h: 11 } : s.exp === 5 ? { at: [-5, 3, 10.4], dir: [0.16, 0.62, 1], w: 17, h: 11 } : { at: [-8, 3, -3.2], dir: [0.12, 0.72, 1], w: 17, h: 12 }) },
  wires: { get: () => ({ at: [-19.5, 1, 1], dir: [0, 0.6, 1], w: 38, h: 18 }) },
  electrolyser: { get: () => ({ at: [-7.7, 2.9, -2.4], dir: [0.04, 0.72, 1], w: 18, h: 13.5 }) },
  solar: { get: () => ({ at: [-17, 3.6, -8.4], dir: [-0.62, 0.5, 1], w: 29, h: 22 }) },
  loadbox: { get: () => (s.exp === 5 ? { at: [-3, 0.2, 17], dir: [0.06, 0.72, 1], w: 21, h: 19 } : { at: [-14.5, 0.4, 12.5], dir: [0.06, 0.72, 1], w: 26, h: 25 }) },
};

function start3D() {
  const canvas = $('view'), stage = $('stage');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(2, devicePixelRatio || 1));
  renderer.shadowMap.enabled = true;
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 0.95;
  const env = studioEnvironment(renderer);
  const lab = createLab(), micro = createMicro(), fx = createEffects(lab.scene);
  lab.scene.environment = micro.scene.environment = env;
  lab.scene.environmentIntensity = 0.85; micro.scene.environmentIntensity = 0.55;
  // Glossy black parts take their own, dimmer copy of the studio so softboxes don't bleach them
  lab.scene.traverse((o) => { if (o.material?.envMapIntensity !== undefined && o.material.envMapIntensity !== 1) o.material.envMap = env; });
  const tagLayer = () => { const r = new CSS2DRenderer(); r.domElement.className = 'tags'; stage.insertBefore(r.domElement, $('veil')); return r; };
  const labTags = tagLayer(), microTags = tagLayer();

  const camera = new THREE.PerspectiveCamera(30, 1, 0.5, 600), controls = new OrbitControls(camera, canvas);
  Object.assign(controls, { enableDamping: true, dampingFactor: 0.09, minDistance: 6, maxDistance: 340 });
  const microCam = new THREE.PerspectiveCamera(34, 1, 0.5, 160), microCtl = new OrbitControls(microCam, canvas);
  Object.assign(microCtl, { enableDamping: true, dampingFactor: 0.09, minDistance: 10, maxDistance: 70, enabled: false });

  const tools = document.querySelector('.tools');
  const footer = () => (ui.tour ? $('tour') : tools).offsetHeight + 12;
  let inside = false, tween = null, timer = 0, pins = [], pinsFor = -1;
  const clearPins = () => { for (const q of pins) { q.o.removeFromParent(); q.el.remove(); } pins = []; pinsFor = -1; };
  const frame = (cam, at, dir, w, h) => {
    const t = Math.tan((cam.fov * Math.PI) / 360);
    const room = 1 - Math.min(0.45, footer() / (stage.clientHeight || 1)); // clear of the buttons or the tour caption
    return { at, pos: at.clone().addScaledVector(dir.clone().normalize(), Math.max(h / room / 2 / t, w / 2 / t / cam.aspect)) };
  };
  const pose = (name) => {
    const v = VIEWS[name].get(), grow = VIEWS[name].explode ? 0 : ui.explode;
    v.at[1] += grow * 1.6; // the kit rises as it comes apart
    return frame(camera, new THREE.Vector3(...v.at), new THREE.Vector3(...v.dir), v.w * (1 + grow * 0.24), v.h * (1 + grow * 0.24));
  };
  function placeMicro() {
    const p = frame(microCam, new THREE.Vector3(0, 1, 0), new THREE.Vector3(0.2, 0.12, 1), 16, 14);
    microCam.position.copy(p.pos); microCtl.target.copy(p.at); microCtl.update();
  }
  function glide(to, time = 1.2) {
    if (calm) { camera.position.copy(to.pos); controls.target.copy(to.at); tween = null; return; }
    tween = { p0: camera.position.clone(), a0: controls.target.clone(), ...to, k: 0, time };
  }
  function setInside(on) {
    inside = on; controls.enabled = !on; microCtl.enabled = on;
    labTags.domElement.hidden = on; microTags.domElement.hidden = !on;
    stage.classList.toggle('inside', on);
    if (on) placeMicro();
  }
  const isolate = () => { for (const [k, p] of Object.entries(lab.parts)) if (k !== 'supply' && k !== 'loadbox' && p.group.userData.part !== 'base') p.group.visible = !ui.isolate || ui.isolate === k; };
  function go(name) {
    clearTimeout(timer);
    const veil = $('veil'), wait = (t, f) => { timer = setTimeout(f, calm ? 0 : t); };
    if (name === 'inside') {
      if (inside) { veil.classList.remove('on'); return placeMicro(); }
      const at = s.exp === 5 ? new THREE.Vector3(-5, 2.1, 10.4) : new THREE.Vector3(-8, 2.1, -3.2);
      glide({ at, pos: at.clone().add(new THREE.Vector3(1.2, 2.2, 6)) }, 0.8);
      wait(520, () => { veil.classList.add('on'); wait(300, () => { setInside(true); veil.classList.remove('on'); }); });
    } else if (inside) {
      veil.classList.add('on');
      wait(300, () => { setInside(false); isolate(); glide(pose(name)); veil.classList.remove('on'); });
    } else { veil.classList.remove('on'); isolate(); glide(pose(name)); }
  }
  function focus(name) {
    isolate();
    const f = lab.focusOf(name, ui.explode), dir = camera.position.clone().sub(controls.target);
    if (name !== 'base') dir.y = Math.max(dir.y, dir.length() * 0.25);
    glide(frame(camera, f.at, dir, f.size, f.size));
  }

  function resize() {
    const w = stage.clientWidth, h = stage.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false); labTags.setSize(w, h); microTags.setSize(w, h);
    for (const c of [camera, microCam]) { c.aspect = w / h; c.setViewOffset(w, h, 0, footer() / 2, w, h); }
    if (ui.tour) return;
    if (inside) placeMicro();
    else if (VIEWS[ui.view]?.get) { const p = pose(ui.view); if (tween) { tween.pos = p.pos; tween.at = p.at; } else { camera.position.copy(p.pos); controls.target.copy(p.at); } }
  }
  new ResizeObserver(resize).observe(stage);
  resize(); setInside(false);

  // Pointer: drag the lamp, or tap a part
  const ray = new THREE.Raycaster(), mouse = new THREE.Vector2(), plane = new THREE.Plane(), hit = new THREE.Vector3();
  let down = null, lampDrag = false;
  const aim = (e) => { const b = canvas.getBoundingClientRect(); mouse.set(((e.clientX - b.left) / b.width) * 2 - 1, -((e.clientY - b.top) / b.height) * 2 + 1); ray.setFromCamera(mouse, camera); };
  const shown = (o) => { for (; o; o = o.parent) if (!o.visible) return false; return true; };
  const onLamp = () => lit() && !ui.isolate && ray.intersectObject(lab.lampTarget).length > 0;
  const partUnder = () => {
    let o = ray.intersectObjects(lab.targets, true).find((h) => !h.object.isInstancedMesh && shown(h.object))?.object;
    while (o && !o.userData.part) o = o.parent;
    return o?.userData.part;
  };
  canvas.addEventListener('pointerdown', (e) => {
    tween = null;
    if (inside || ui.tour) return;
    aim(e); down = { x: e.clientX, y: e.clientY };
    if (onLamp()) { lampDrag = true; controls.enabled = false; canvas.setPointerCapture(e.pointerId); }
    canvas.classList.add('drag');
  }, { capture: true });
  canvas.addEventListener('pointermove', (e) => {
    if (inside || ui.tour) return;
    aim(e);
    if (lampDrag) {
      const { centre, n, side } = lab.lampPlane, c = centre();
      plane.setFromNormalAndCoplanarPoint(new THREE.Vector3().crossVectors(n, side), c);
      if (ray.ray.intersectPlane(plane, hit)) {
        hit.sub(c);
        s.angle = Math.round(Math.max(-50, Math.min(50, (Math.atan2(hit.dot(side), hit.dot(n)) * 180) / Math.PI)));
        syncInputs(); readout();
      }
    } else if (!down && e.pointerType === 'mouse') canvas.classList.toggle('hot', onLamp() || !!partUnder());
  });
  const up = (e) => {
    canvas.classList.remove('drag');
    if (lampDrag) { lampDrag = false; controls.enabled = !inside; } else if (down && !inside && e.type === 'pointerup' && Math.hypot(e.clientX - down.x, e.clientY - down.y) < 6) {
      aim(e); const name = partUnder(); if (name) selectPart(name);
    }
    down = null;
  };
  canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
  labTags.domElement.addEventListener('click', (e) => { const p = e.target.dataset?.part; if (p) selectPart(p); });

  // Keyboard: W A S D across the bench, Q and E down and up
  const held = new Set();
  addEventListener('keydown', (e) => { if (!e.ctrlKey && !e.metaKey && !e.altKey && 'wasdqe'.includes(e.key.toLowerCase())) held.add(e.key.toLowerCase()); });
  addEventListener('keyup', (e) => held.delete(e.key.toLowerCase()));
  addEventListener('blur', () => held.clear());
  function walk(dt) {
    if (!held.size || inside || ui.tour) return;
    tween = null;
    const f = controls.target.clone().sub(camera.position).setY(0).normalize(), r = new THREE.Vector3(-f.z, 0, f.x), m = new THREE.Vector3();
    const has = (k) => (held.has(k) ? 1 : 0);
    m.addScaledVector(f, has('w') - has('s')).addScaledVector(r, has('d') - has('a')).setY(has('e') - has('q')).multiplyScalar(dt * 14);
    camera.position.add(m); controls.target.add(m);
  }

  // On slow devices, give up sharpness first and the base reflection second.
  let slow = 0, frames = 0, quality = 2;
  function watchSpeed(dt) {
    if (dt <= 0 || document.hidden) return;
    frames++; if (dt > 0.042) slow++;
    if (frames < 90) return;
    if (slow > 55 && quality) { quality--; if (quality === 1) { renderer.setPixelRatio(1); resize(); } else lab.setShadows(false); }
    frames = slow = 0;
  }

  // Smoke, haze and flame keep coming for as long as the fault lasts
  let emit = 0;
  const every = (rate, dt, k) => Math.floor((emit + k) * rate) !== Math.floor((emit + k - dt) * rate);
  function faultEffects(dt, r) {
    const f = s.f; emit += dt;
    if (s.running) {
      if (f.leak && s.h2 > 0 && !f.flame && every(16, dt, 0)) fx.haze(lab.placeOf('leak', s), Math.min(1, f.air / 6));
      if (f.flame && every(40, dt, 0)) fx.flame(lab.placeOf('leak', s));
      if (f.deadCell && r.out.i > 0.5 && every(9, dt, 0.03)) fx.smoke(lab.placeOf('electrolyser', s));
      if (f.short && f.limit > 3 && every(3, dt, 0.05)) fx.smoke(lab.placeOf('short', s), false);
      if (r.cellTemp > 65 && every(4, dt, 0.07)) fx.smoke(lab.placeOf(activeCell(), s), false);
    }
    fx.update(dt);
  }

  return {
    go, focus,
    faults: {
      clear: () => fx.clear(),
      show(e) {
        if (e.type === 'spark') fx.spark(lab.placeOf(s.f.short || !(s.exp === 1 || s.exp === 4 || s.exp === 5) ? 'short' : 'leak', s));
        if (e.type === 'bang') fx.bang(lab.placeOf(e.big ? 'tank' : 'leak', s), e.size, e.big);
        if (e.type === 'burn') { const at = lab.placeOf(e.part, s); fx.spark(at, 24); for (let k = 0; k < 12; k++) fx.smoke(at); }
        if (e.type === 'trip') fx.smoke(lab.placeOf('supply', s), false);
      },
    },
    /* The tour places the camera itself, for one exact second at a time */
    tour: {
      begin() { clearTimeout(timer); tween = null; $('veil').classList.remove('on'); controls.enabled = microCtl.enabled = false; resize(); },
      end() { $('veil').style.opacity = ''; clearPins(); setInside(false); resize(); },
      // Callouts on the model. They belong to one chapter and are attached to the part they name.
      pins(c, k, show, r) {
        if (pinsFor !== k) { clearPins(); pinsFor = k; pins = c.pins.map((p) => { const el = document.createElement('div'); el.className = `pin ${p.side ?? 'up'}`; const b = el.appendChild(document.createElement('b')), o = new CSS2DObject(el); o.position.set(...p.at); lab.anchor(p).add(o); return { p, el, b, o }; }); }
        for (const { p, el, b, o } of pins) { const x = show(p); o.visible = x > 0; b.style.opacity = x; el.style.setProperty('--x', x); if (x) { const text = typeof p.text === 'function' ? p.text(s, r) : p.text; if (b.textContent !== text) b.textContent = text; } }
      },
      camera({ at, dir, w, h }, within) {
        if (within !== inside) { setInside(within); controls.enabled = microCtl.enabled = false; }
        isolate();
        const f = frame(camera, new THREE.Vector3(...at), new THREE.Vector3(...dir), w, h);
        camera.position.copy(f.pos); camera.lookAt(f.at); controls.target.copy(f.at);
      },
      micro({ at, dir, w, h }) { const f = frame(microCam, new THREE.Vector3(...at), new THREE.Vector3(...dir), w, h); microCam.position.copy(f.pos); microCam.lookAt(f.at); microCtl.target.copy(f.at); },
      step(dt, r) { lab.update(dt, sim, r, ui); if (inside) { micro.setFuelCell(false); micro.update(dt, r.cell.i, true); } },
      settle(r) { lab.settle(sim, r, ui); if (inside) for (let k = 0; k < 90; k++) micro.update(1 / 30, r.cell.i, true); },
      paint() { const [a, b] = inside ? [micro.scene, microCam] : [lab.scene, camera]; renderer.render(a, b); (inside ? microTags : labTags).render(a, b); },
      speed: (dt) => watchSpeed(dt),
    },
    refit() { if (!inside) { if (ui.part) focus(ui.part); else if (VIEWS[ui.view]?.get) glide(pose(ui.view), 0.5); } },
    render(dt, r) {
      watchSpeed(dt);
      if (inside) {
        micro.setFuelCell(s.exp === 5);
        micro.update(dt, (s.exp === 5 ? r.fc : r.cell).i, s.running);
        microCtl.update(); renderer.render(micro.scene, microCam); microTags.render(micro.scene, microCam);
        return;
      }
      walk(dt);
      if (tween) {
        tween.k = Math.min(1, tween.k + dt / tween.time);
        const e = 1 - (1 - tween.k) ** 3;
        camera.position.lerpVectors(tween.p0, tween.pos, e); controls.target.lerpVectors(tween.a0, tween.at, e);
        if (tween.k === 1) tween = null;
      }
      controls.update();
      faultEffects(dt, r);
      const j = calm ? 0 : fx.shake * 0.55, kick = new THREE.Vector3((Math.random() - 0.5) * j, (Math.random() - 0.5) * j, (Math.random() - 0.5) * j);
      if (j > 0.005) camera.position.add(kick);
      lab.update(dt, sim, r, camera.position.y < -1 ? { ...ui, labels: false } : ui); // labels would float over the underside
      renderer.render(lab.scene, camera); labTags.render(lab.scene, camera);
      if (j > 0.005) camera.position.sub(kick);
    },
  };
}

function no3D(error) {
  console.warn('3D view is off:', error);
  three = null;
  $('no3d').hidden = false; $('view').hidden = true; document.querySelector('.tools').hidden = true;
  document.querySelector('.corner').hidden = true;
  document.querySelectorAll('.tags').forEach((t) => t.remove());
}

/* ---------- Controls ---------- */
const press = (box, value) => box.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.v === String(value))));
const buttons = (box, list) => { box.innerHTML = list.map(([v, t]) => `<button type="button" data-v="${v}">${t}</button>`).join(''); };
const onPick = (box, fn) => box.addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) fn(b.dataset.v); });
const ohms = (o) => (!Number.isFinite(o) ? 'Open circuit' : `${o >= 100 ? o.toFixed(0) : o >= 10 ? o.toFixed(1) : o.toFixed(2)} Ω`);

buttons($('tabs'), Object.entries(EXPERIMENTS).map(([k, v]) => [k, `Exp ${k}: ${v.tab}`]));
buttons($('speed'), [1, 5, 15, 30].map((v) => [v, `${v}×`]));
buttons($('views'), Object.entries(VIEWS).filter(([, v]) => v.label).map(([k, v]) => [k, v.label]));

function syncInputs() {
  $('volts').max = s.exp === 4 ? 2 : 2.3; $('volts').min = s.exp === 4 ? 1.6 : 0; $('volts').classList.toggle('safe', s.exp === 4);
  document.querySelector('.ends').hidden = s.exp === 4;
  $('volts').value = s.dcVolts; $('voltsOut').textContent = `${s.dcVolts.toFixed(2)} V`;
  $('bright').value = s.brightness; $('brightOut').textContent = `${Math.round(s.brightness * 100)}%`;
  $('angle').value = s.angle; $('angleOut').textContent = `${s.angle}°`;
  $('load').value = s.load; $('loadOut').textContent = s.exp === 2 || s.exp === 5 ? ohms(M.sliderToOhm(s.exp, s.load)) : '';
  $('temp').value = s.temp; $('tempOut').textContent = `${s.temp} °C`;
  $('press').value = s.pressure; $('pressOut').textContent = `${s.pressure.toFixed(1)} kPa`;
  $('vap').textContent = `Water vapour pressure: ${M.vapourPressure(s.temp).toFixed(2)} kPa`;
  $('fan').checked = s.fan; $('explode').value = ui.explode;
  $('dcBox').hidden = s.exp === 2 || s.exp === 5 || s.source === 'solar';
  $('solarBox').hidden = !lit();
  $('loadBox').hidden = !(s.exp === 2 || (s.exp === 5 && s.fcLoad === 'box'));
  $('volts').disabled = $('duration').inert = !!s.run;
  $('play').textContent = s.running ? 'Pause' : 'Play';
  $('labels').setAttribute('aria-pressed', String(ui.labels)); $('flow').setAttribute('aria-pressed', String(ui.flow));
  press($('source'), s.source); press($('fcLoad'), s.fcLoad); press($('duration'), s.duration); press($('speed'), s.speed); press($('views'), ui.view);
  $('run').textContent = s.run ? 'Stop run' : 'Start run';
  $('sweep').textContent = ui.sweep ? 'Stop' : 'Measure curve';
  const f = s.f, faulty = sim.readings().faulty;
  $('sweep').disabled = $('point').disabled = s.exp === 5 && s.fcLoad === 'fan'; if (faulty) $('point').disabled = true;
  for (const [id, on] of [['fShort', f.short], ['fSwap', f.swap], ['fLeak', f.leak]]) { $(id).setAttribute('aria-pressed', String(on)); $(id).disabled = f.burst; }
  $('fShort').textContent = f.short ? 'Remove the wire' : 'Short circuit'; $('fSwap').textContent = f.swap ? 'Leads swapped' : 'Swap the leads'; $('fLeak').textContent = f.leak ? 'Tighten H₂ hose' : 'Loosen H₂ hose';
  if (s.source === 'solar') $('fSwap').disabled = true;
  $('repair').hidden = !faulty && !f.wearCell && !f.wearFc; $('noise').setAttribute('aria-pressed', String(noise.on));
  $('faultHint').textContent = s.exp === 2 ? 'Bridge the solar module’s sockets, and see why it survives.' : s.exp === 5 ? 'Loosen the hose, wait a few seconds, then make a spark.' : s.exp === 3 ? 'Raise the voltage above 2.0 V, or try a fault below.' : s.exp === 4 ? 'The supply is on only during a run, so start one first.' : 'Raise the voltage above 2.0 V, or try a fault below. A hydrogen leak needs a fuller tank before it can ignite.';
}
const slide = (id, fn) => $(id).addEventListener('input', (e) => { stopSweep(); fn(+e.target.value); syncInputs(); readout(); });
slide('volts', (v) => { s.dcVolts = v; });
slide('bright', (v) => { s.brightness = v; });
slide('angle', (v) => { s.angle = v; });
slide('load', (v) => { s.load = v; });
slide('temp', (v) => { s.temp = v; });
slide('press', (v) => { s.pressure = v; });
$('explode').addEventListener('input', (e) => { ui.explode = +e.target.value; });
$('explode').addEventListener('change', () => three?.refit());
$('fan').addEventListener('change', (e) => { s.fan = e.target.checked; });
$('labels').onclick = () => { ui.labels = !ui.labels; syncInputs(); };
$('flow').onclick = () => { ui.flow = !ui.flow; syncInputs(); };
$('play').onclick = () => { s.running = !s.running; syncInputs(); };
$('reset').onclick = () => { stopSweep(); mend(true); syncInputs(); readout(); };
onPick($('speed'), (v) => { s.speed = +v; syncInputs(); });
onPick($('source'), (v) => { mend(); s.source = v; syncInputs(); readout(); if (ui.view === 'iso') three?.refit(); });
onPick($('fcLoad'), (v) => { stopSweep(); s.fcLoad = v; syncInputs(); readout(); });
onPick($('duration'), (v) => { s.duration = +v; syncInputs(); });
onPick($('views'), (v) => { ui.part = null; showCard(); show(v); });
onPick($('tabs'), (v) => openExp(+v));

/* Automatic measurements */
function startSweep() {
  stopSweep(); mend(); s.running = true; if (s.exp === 5) sim.reset();
  sim.clearSeries(); ui.sweep = { plan: sim.sweepPlan(), k: 0, wait: 0 }; syncInputs();
}
function stopSweep() { if (ui.sweep) { ui.sweep = null; syncInputs(); } }
function runSweep(dt) {
  const w = ui.sweep;
  if (!w || (w.wait -= dt) > 0) return;
  if (w.k) sim.addPoint();
  if (w.k === w.plan.length) { ui.sweep = null; if (s.exp === 5) s.load = 0.4; if (s.exp === 2) s.load = 0.396; if (s.exp === 3) s.dcVolts = 1.85; syncInputs(); readout(); return; }
  Object.assign(s, w.plan[w.k++]); w.wait = calm ? 0.02 : 0.32; syncInputs(); readout();
}
function startRun() { mend(); sim.startRun(); s.speed = 15; syncInputs(); }
$('sweep').onclick = () => (ui.sweep ? stopSweep() : startSweep());
$('point').onclick = () => { stopSweep(); sim.addPoint(); readout(); };
$('run').onclick = () => { if (s.run) sim.reset(); else startRun(); syncInputs(); readout(); };
$('clear').onclick = () => { stopSweep(); if (s.exp === 4) s.runs = []; else sim.clearPoints(); readout(); };

$('csv').onclick = async () => {
  const text = sim.csv(), b = $('csv'), say = (t) => { b.textContent = t; setTimeout(() => { b.textContent = 'Export CSV'; }, 2200); };
  if (window.self !== window.top) { // embedded previews block downloads
    try { await navigator.clipboard.writeText(text); say('CSV copied'); } catch { say('This preview blocked the copy'); }
    return;
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type: 'text/csv' })); a.download = `hydrogen-exp-${s.exp}.csv`; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
};

/* ---------- Faults ---------- */
const noise = createFaultSound();
let cardIn = 0; // seconds until the message appears, so it doesn't cover what just happened
function closeIncident() { ui.incident = null; cardIn = 0; $('incident').hidden = true; }
// Puts the kit back in working order. After an explosion, or when asked, it also refills the tanks.
function mend(refill = false) {
  if (refill || s.f.burst || s.f.mix > 0) sim.reset(); else sim.repair();
  closeIncident(); three?.faults.clear(); noise.hiss(false);
}
function incident(key, repairable = true, wait = 0.9) {
  const [title, what, fix] = INCIDENTS[key]; ui.incident = key;
  $('incidentTitle').textContent = title; $('incidentWhat').textContent = what; $('incidentFix').textContent = fix;
  $('incidentRepair').textContent = repairable ? 'Repair the kit' : 'Remove the wire'; $('incident').hidden = true; cardIn = wait;
}
let alarmAt = 0;
function runFaults(dt) {
  for (const e of s.events.splice(0)) {
    if (e.type === 'bang' && (ui.view === 'inside' || ui.isolate || e.big)) { ui.part = null; showCard(); show('bang'); }
    three?.faults.show(e);
    if (e.type === 'spark') noise.spark();
    if (e.type === 'bang') { noise.bang(e.size, e.big); incident(e.why === 'mix' ? 'mix' : e.big ? 'leak' : 'pop', true, e.big ? 2.6 : 1.8); }
    if (e.type === 'burn') { noise.burn(); if (ui.view === 'iso') show('short'); incident(e.why, true, 1.8); }
    if (e.type === 'trip') { noise.trip(); if (e.why === 'short' || ui.incident === null) incident(e.why, e.why !== 'short'); }
    syncInputs();
  }
  if (ui.incident && cardIn > 0 && (cardIn -= dt) <= 0) $('incident').hidden = false;
  noise.hiss(s.running && s.f.leak && s.h2 > 0);
  if (s.running && s.f.air >= M.LFL && (alarmAt -= dt) < 0) { alarmAt = 1.6; noise.alarm(); }
}
function fault(name, view) {
  stopSweep(); noise.wake(); s.running = true; s.speed = 1; closeIncident();
  sim.toggleFault(name); if (s.f[name]) { ui.part = null; showCard(); show(view); }
  syncInputs(); readout();
}
$('fShort').onclick = () => fault('short', 'short');
$('fSwap').onclick = () => fault('swap', 'wires');
$('fLeak').onclick = () => fault('leak', 'leak');
$('fSpark').onclick = () => { noise.wake(); if (ui.view === 'inside' || ui.isolate) show('iso'); sim.spark(); };
$('repair').onclick = () => { mend(); syncInputs(); readout(); };
$('incidentRepair').onclick = () => { if (ui.incident === 'short') { closeIncident(); if (s.f.short) sim.toggleFault('short'); } else mend(); if (['bang', 'leak', 'short', 'wires'].includes(ui.view)) show('iso'); syncInputs(); readout(); };
$('incidentClose').onclick = closeIncident;
$('noise').onclick = () => { noise.on = !noise.on; syncInputs(); };
function warning(r) {
  const f = s.f, left = Math.max(1, Math.ceil(M.TRIP_AFTER - f.limit));
  if (ui.incident) return '';
  if (f.burst) return 'The tank is broken. Repair the kit to continue.';
  if (f.flame) return 'Hydrogen is burning at the loose hose. Tighten it to put the flame out.';
  if (r.flammable) return `Hydrogen in the air has reached ${f.air.toFixed(1)}%. Any spark can ignite it.`;
  if (f.tripped) return f.short ? 'The supply has switched off. Remove the wire to restart it.' : 'The supply has switched off. Repair the kit to continue.';
  if (f.short && r.limited) return `Short circuit. The supply is at its 3 A limit and will switch off in ${left} s.`;
  if (f.deadCell) return 'The electrolyser has burned through. Repair the kit to continue.';
  if (f.deadFc && (s.exp === 5 || s.fan)) return 'The fuel cell has failed. Repair the kit to continue.';
  if (f.short && s.exp === 2) return 'Short circuit, but no harm done. A solar module can’t give more than about 0.35 A.';
  if (f.short && s.source === 'solar') return 'Short circuit. No current reaches the electrolyser, but the solar module is safe.';
  if (f.short && s.exp === 5 && r.fc.i) return `Short circuit. The fuel cell is at ${r.cellTemp.toFixed(0)} °C and ${f.fcHeat + s.temp > 70 ? 'drying out' : 'heating up'}.`;
  if (f.swap && r.cell.i < -0.05) return 'The leads are swapped. Hydrogen and oxygen are mixing in the tanks.';
  if (r.overVolt) return `Above the 2.0 V limit. The membrane is ${Math.round(f.wearCell * 100)}% worn.`;
  if (f.leak && s.h2 > 0) return 'The hydrogen hose is loose, and gas is escaping.';
  if (r.full) return 'The hydrogen tank is full. Extra gas bubbles away.';
  if ((s.exp === 5 || s.fan) && !r.hasGas) return s.exp === 5 ? 'The tanks are empty. Press Reset to refill them.' : 'The tanks are empty, so the fan has stopped.';
  return '';
}

/* ---------- Full screen ---------- */
// "View" hides everything but the 3D view, "site" keeps the panel. Phones and embeds that don't
// allow real full screen still get the enlarged 3D view.
const root = document.documentElement, native = () => document.fullscreenElement ?? document.webkitFullscreenElement;
const canFull = document.fullscreenEnabled ?? document.webkitFullscreenEnabled ?? false;
let viewOwns = false; // the 3D view turned real full screen on, so it also turns it off
const enter = async () => { try { await (root.requestFullscreen ?? root.webkitRequestFullscreen).call(root); return true; } catch { return false; } };
const leave = () => { if (native()) (document.exitFullscreen ?? document.webkitExitFullscreen).call(document); };
const wide = () => document.body.classList.contains('wide');
function syncFull() {
  $('fullView').setAttribute('aria-pressed', String(wide())); $('fullView').querySelector('span').textContent = wide() ? 'Exit full screen' : 'Full screen'; $('fullView').title = wide() ? 'Exit full screen' : 'Full screen 3D view';
  const on = !!native() && !wide(); $('fullSite').setAttribute('aria-pressed', String(on)); $('fullSite').ariaLabel = $('fullSite').title = on ? 'Exit full screen' : 'Full screen website';
}
async function setWide(on) {
  document.body.classList.toggle('wide', on);
  if (on && canFull && !native()) viewOwns = await enter(); else if (!on && viewOwns) { viewOwns = false; leave(); }
  syncFull(); setTimeout(() => three?.refit(), 60);
}
$('fullView').onclick = () => setWide(!wide());
$('fullSite').hidden = !canFull;
$('fullSite').onclick = async () => { if (native()) leave(); else await enter(); syncFull(); };
for (const name of ['fullscreenchange', 'webkitfullscreenchange']) document.addEventListener(name, () => { if (!native() && viewOwns) { viewOwns = false; document.body.classList.remove('wide'); setTimeout(() => three?.refit(), 60); } syncFull(); });

/* ---------- Experiments, guide and part card ---------- */
function show(view) {
  ui.view = view;
  if (view !== 'inside') { ui.explode = VIEWS[view].explode ?? 0; const iso = VIEWS[view].isolate; ui.isolate = iso === true ? activeCell() : iso ?? null; }
  syncInputs(); three?.go(view);
}
function showCard() {
  const part = ui.part && PARTS[ui.part], step = steps()[ui.step];
  $('cardTitle').textContent = part ? part[0] : step.title; $('cardText').textContent = part ? part[1] : step.text;
  $('dots').innerHTML = part ? '' : steps().map((_, k) => `<i class="${k <= ui.step ? 'on' : ''}"></i>`).join('');
  $('back').hidden = !!part; $('back').disabled = ui.step === 0;
  $('next').textContent = part ? 'Back to the guide' : ui.step === steps().length - 1 ? 'Start again' : 'Next';
}
function goStep(k) {
  stopSweep(); mend(!!s.run);
  ui.part = null; ui.step = (k + steps().length) % steps().length;
  const step = steps()[ui.step];
  s.speed = 1; Object.assign(s, step.set);
  showCard(); show(step.view);
  if (step.act === 'sweep') startSweep(); if (step.act === 'run') startRun();
  readout();
}
function layoutFor(n) {
  ui.plot = 'a';
  document.querySelectorAll('[data-exp]').forEach((el) => { el.hidden = !el.dataset.exp.split(' ').includes(String(n)); });
  $('tabs').querySelectorAll('button').forEach((b) => { const on = +b.dataset.v === n; b.setAttribute('aria-current', String(on)); if (on) $('tabs').scrollTo({ left: b.offsetLeft - $('tabs').offsetLeft - 60, behavior: calm ? 'auto' : 'smooth' }); });
  const kinds = { 1: ['Gas', 'Power'], 2: ['Current', 'Power'], 5: ['Voltage', 'Power'] }[n];
  $('plotKind').hidden = !kinds; buttons($('plotKind'), kinds ? [['a', kinds[0]], ['b', kinds[1]]] : []); press($('plotKind'), 'a');
}
function openExp(n) {
  stopSweep(); mend(); sim.setExp(n); layoutFor(n);
  document.querySelector('aside').scrollTop = 0;
  if (location.hash !== `#exp-${n}`) history.replaceState(null, '', `#exp-${n}`);
  goStep(0);
}
onPick($('plotKind'), (v) => { ui.plot = v; press($('plotKind'), v); readout(); });
function selectPart(name) { ui.part = name; ui.view = null; if (ui.isolate !== name) ui.isolate = null; showCard(); syncInputs(); three?.focus(name); }
$('next').onclick = () => { if (ui.part) { ui.part = null; showCard(); show(steps()[ui.step].view); } else goStep(ui.step + 1); };
$('back').onclick = () => goStep(ui.step - 1);

/* ---------- Readings, plots and results ---------- */
const xy = (pts, a, b) => pts.map((d) => [d[a], d[b]]);
function plotSpec(r) {
  if (s.exp === 1 || s.exp === 4) {
    const tMax = s.exp === 4 ? s.duration : niceMax(Math.max(10, s.t)), x = { max: tMax, label: 'Time (s)', unit: 's', dp: 0 };
    if (s.exp === 1 && ui.plot === 'b') return { title: 'Power over time', room: 58, x, y: { max: niceMax(Math.max(0.1, ...s.log.map((d) => d.p))), label: 'Power (W)', unit: 'W' }, lines: [{ pts: xy(s.log, 't', 'p'), color: INK.power, name: 'Power' }] };
    if (s.exp === 1) return { title: 'Gas in the tanks', room: 34, x, y: { max: 30, label: 'Volume (mL)', unit: 'mL', dp: 1 }, lines: [{ pts: xy(s.log, 't', 'h2'), color: INK.h2, name: 'H₂', dy: -4 }, { pts: xy(s.log, 't', 'o2'), color: INK.o2, name: 'O₂', dy: 5 }] };
    return { title: 'Hydrogen during the run', room: 76, x, y: { max: niceMax(Math.max(2, ...s.log.map((d) => d.theory))), label: 'Volume (mL)', unit: 'mL', dp: 1 }, empty: 'Start a run to plot it', lines: [{ pts: xy(s.log, 't', 'theory'), color: INK.fit, dash: true, name: 'Predicted', dy: -7 }, { pts: xy(s.log, 't', 'h2'), color: INK.h2, name: 'Collected', dy: 8 }] };
  }
  const all = s.series[s.exp], cur = all.at(-1)?.pts ?? [], old = all.slice(0, -1), power = ui.plot === 'b' && s.exp !== 3;
  const live = [], empty = 'Measure the curve to plot it';
  if (s.exp === 2) {
    const k = power ? 'p' : 'i'; live.push(r.v, r[k]);
    const best = M.analyseSolar(cur)?.best;
    return { title: power ? 'Power against voltage' : 'Current against voltage', x: { max: 2.4, label: 'Voltage (V)', unit: 'V' }, y: { max: power ? 0.6 : 0.4, label: power ? 'Power (W)' : 'Current (A)', unit: power ? 'W' : 'A', dp: 3 }, live, empty,
      lines: [...old.map((q) => ({ pts: xy(q.pts, 'v', k), color: INK.main, alpha: 0.32, dots: true })), { pts: xy(cur, 'v', k), color: INK.power, dots: true }], mark: best && { x: best.v, y: best[k], text: 'Max power', left: true } };
  }
  if (s.exp === 3) {
    const f = M.analyseElectrolyser(cur);
    return { title: 'Current against voltage', x: { max: 2.4, label: 'Voltage (V)', unit: 'V' }, y: { max: 1.6, label: 'Current (A)', unit: 'A', dp: 3 }, live: [r.v, r.i], empty,
      lines: [...(f ? [{ pts: [[f.uz, 0], [2.05, f.slope * (2.05 - f.uz)]], color: INK.fit, dash: true }] : []), { pts: xy(cur, 'v', 'i'), color: INK.h2, dots: true }], mark: f && { x: f.uz, y: 0, text: `${f.uz.toFixed(2)} V`, left: true } };
  }
  const k = power ? 'p' : 'v', best = M.analyseFuelCell(cur)?.best;
  return { title: power ? 'Power against current' : 'Voltage against current', x: { max: 2.4, label: 'Current (A)', unit: 'A' }, y: { max: power ? 0.8 : 1, label: power ? 'Power (W)' : 'Voltage (V)', unit: power ? 'W' : 'V', dp: 3 }, live: [r.i, r[k]], empty,
    lines: [{ pts: xy(cur, 'i', k), color: INK.o2, dots: true }], mark: best && power && { x: best.i, y: best.p, text: 'Max power', left: true } };
}

const pct = (x) => `${(x * 100).toFixed(1)}%`;
function results(r) {
  const cur = s.series[s.exp]?.at(-1)?.pts;
  if (s.exp === 1) return [[['Hydrogen rate', `${r.rH2.toFixed(2)} mL/min`], ['Gas ratio, H₂ to O₂', r.ratio ? `${r.ratio.toFixed(2)} : 1` : 'No gas yet'], ['Charge passed', `${s.charge.toFixed(1)} C`], ['H₂ predicted by Faraday’s law', `${r.nTheory.toFixed(3)} mmol`], ['H₂ produced', `${r.nCollected.toFixed(3)} mmol`]], ''];
  if (s.exp === 2) { const a = M.analyseSolar(cur); return [[['Open-circuit voltage', a ? `${a.voc.toFixed(2)} V` : '–'], ['Short-circuit current', a ? `${(a.isc * 1000).toFixed(0)} mA` : '–'], ['Maximum power', a ? `${(a.best.p * 1000).toFixed(0)} mW` : '–'], ['Best load', a ? ohms(a.ohm) : '–'], ['Fill factor', a ? a.fill.toFixed(2) : '–']], 'Fill factor is the maximum power divided by open-circuit voltage times short-circuit current. Closer to 1 is better.']; }
  if (s.exp === 3) { const a = M.analyseElectrolyser(cur); return [[['Decomposition voltage', a ? `${a.uz.toFixed(2)} V` : '–'], ['Theoretical minimum', `${M.E_REV.toFixed(2)} V`], ['Overvoltage', a ? `${a.over.toFixed(2)} V` : '–'], ['Internal resistance', a ? `${a.ohm.toFixed(2)} Ω` : '–']], 'Overvoltage is the extra voltage a real cell needs above the theoretical minimum.']; }
  if (s.exp === 4) { const d = s.runs.at(-1); return [[['Hydrogen predicted', d ? `${d.theory.toFixed(2)} mL` : '–'], ['Hydrogen collected', d ? `${d.made.toFixed(2)} mL` : '–'], ['Faraday efficiency', d ? pct(d.faraday) : '–'], ['Energy efficiency', d ? pct(d.energy) : '–']], 'Energy efficiency compares the energy stored in the hydrogen, by its higher heating value, with the electricity used.']; }
  const a = M.analyseFuelCell(cur);
  return [[['Open-circuit voltage', a ? `${a.ocv.toFixed(2)} V` : '–'], ['Maximum power', a ? `${(a.best.p * 1000).toFixed(0)} mW at ${a.best.i.toFixed(2)} A` : '–'], ['Best load', a ? ohms(a.ohm) : '–'], ['Efficiency now', r.i ? pct(r.fcEff) : '–'], ['Hydrogen used', `${s.usedH2.toFixed(1)} mL`]], 'Efficiency compares the electricity produced with the energy in the hydrogen used, by its higher heating value.'];
}
const setHTML = (el, html) => { if (el.dataset.h !== html) { el.dataset.h = html; el.innerHTML = html; } };
function readout() {
  const r = sim.readings();
  $('clock').textContent = s.t < 120.05 ? `${s.t.toFixed(1)} s` : `${(s.t / 60).toFixed(1)} min`;
  $('rV').textContent = `${r.v.toFixed(2)} V`; $('rI').textContent = `${r.i.toFixed(3)} A`; $('rP').textContent = `${r.p.toFixed(3)} W`;
  $('gH').textContent = `${s.h2.toFixed(1)} of ${M.CAP} mL`; $('gO').textContent = `${s.o2.toFixed(1)} of ${M.CAP} mL`;
  $('bH').style.width = `${(s.h2 / M.CAP) * 100}%`; $('bO').style.width = `${(s.o2 / M.CAP) * 100}%`;
  const [rows, note] = results(r), row = (tag, list) => `<tr>${list.map((t) => `<${tag}>${t}</${tag}>`).join('')}</tr>`;
  setHTML($('results'), rows.map(([a, b]) => `<dt>${a}</dt><dd>${b}</dd>`).join(''));
  $('meaning').textContent = note; $('meaning').hidden = !note;
  const pts = s.exp === 4 ? s.runs : s.series[s.exp]?.at(-1)?.pts ?? [];
  $('tableBox').hidden = !pts.length;
  setHTML($('thead'), row('th', s.exp === 4 ? ['Voltage', 'Time', 'Faraday', 'Energy'] : ['Voltage (V)', 'Current (A)', 'Power (W)']));
  setHTML($('tbody'), pts.map((d) => row('td', s.exp === 4 ? [`${d.v.toFixed(2)} V`, `${d.t.toFixed(0)} s`, pct(d.faraday), pct(d.energy)] : [d.v.toFixed(3), d.i.toFixed(3), d.p.toFixed(3)])).join(''));
  const spec = plotSpec(r); $('plotTitle').textContent = spec.title; chart.show(spec);
  const cellName = s.exp === 5 ? 'Fuel cell' : 'Electrolyser', hot = r.cellTemp > 60;
  $('health').hidden = s.exp === 2;
  setHTML($('health'), [[`${cellName} temperature`, `${r.cellTemp.toFixed(0)} °C`, hot], [`${cellName} wear`, `${Math.round(r.wear * 100)}%`, r.wear > 0.5], ...(s.exp === 3 ? [] : [['Hydrogen in the air', `${s.f.air < 0.05 ? '0' : s.f.air.toFixed(1)}%${r.flammable ? ', can ignite' : ''}`, r.flammable]])].map(([a, b, bad]) => `<dt>${a}</dt><dd${bad ? ' class="bad"' : ''}>${b}</dd>`).join(''));
  if ($('repair').hidden === (r.faulty || r.wear > 0)) syncInputs();
  const warn = ui.tour ? '' : warning(r);
  $('alert').hidden = !warn; if ($('alert').textContent !== warn) $('alert').textContent = warn;
  if (($('run').textContent === 'Stop run') !== !!s.run) syncInputs();
}

/* ---------- Guided 3D tour ---------- */
const clockText = (t) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
let tourTime = 0, tourPlaying = false, before = 1, shownLine = '';
const sound = film ? null : createSound(['audio/voice.mp3', 'audio/effects.mp3']);
const tour = createTour({
  s, ui,
  camera: (c, inside) => three.tour.camera(c, inside), micro: (c) => three.tour.micro(c),
  step: (dt) => three.tour.step(dt, sim.readings()), jump: () => three.tour.settle(sim.readings()),
  veil: (x) => { $('veil').style.opacity = x; },
  line(text, x, title) {
    if (text !== shownLine) $('tourText').textContent = shownLine = text;
    $('tourText').style.opacity = x; $('tourTitle').style.opacity = title;
  },
  pins: (c, k, show) => three.tour.pins(c, k, show, sim.readings()),
  chapter(c, k) {
    $('tourTitle').textContent = c.title;
    if (film) return;
    [...$('tourStops').children].forEach((b, n) => b.setAttribute('aria-current', String(n === k)));
    { const list = $('tourStops'), b = list.children[k]; list.scrollTo({ left: b.offsetLeft - list.offsetLeft - 60, behavior: calm ? 'auto' : 'smooth' }); }
    layoutFor(c.exp); syncInputs();
    document.querySelectorAll('.spot').forEach((el) => el.classList.remove('spot'));
    const el = $(c.control), box = el && (el.closest('.nums > div, .gas, #dcBox, #solarBox, #loadBox, #fcLoad, #tabs, .opts') ?? el);
    if (box) { box.classList.add('spot'); if (box.closest('aside')) { const a = document.querySelector('aside'); a.scrollTo({ top: box.offsetTop - a.offsetTop - 90, behavior: calm ? 'auto' : 'smooth' }); } }
  },
});
function drawTour(t) {
  tourTime = Math.min(DURATION, Math.max(0, t));
  tour.draw(tourTime); three.tour.paint();
  $('tourBar').value = tourTime; $('tourBar').style.setProperty('--done', `${(tourTime / DURATION) * 100}%`);
  $('tourClock').textContent = `${clockText(tourTime)} / ${clockText(DURATION)}`;
}
const setTourPlaying = (on) => { tourPlaying = on; if (on) sound?.play(tourTime); else sound?.pause(); $('tourPlay').textContent = on ? 'Pause' : tourTime >= DURATION ? 'Replay' : 'Play'; };
function startTour() {
  if (!three) return;
  stopSweep(); before = s.exp; mend(true); s.log = []; ui.tour = true; ui.part = null; tour.forget();
  document.body.classList.add('touring'); $('tour').hidden = false; $('tourStart').hidden = true;
  three.tour.begin(); drawTour(0); setTourPlaying(true); if (!film) $('tourPlay').focus({ preventScroll: true });
}
function stopTour() {
  ui.tour = false; ui.labels = true; tourPlaying = false; sound?.pause();
  document.body.classList.remove('touring'); $('tour').hidden = true; $('tourStart').hidden = false;
  document.querySelectorAll('.spot').forEach((el) => el.classList.remove('spot'));
  three?.tour.end(); openExp(before);
}
const seekTour = (t) => { drawTour(t); readout(); syncInputs(); setTourPlaying(tourPlaying); };
$('tourBar').max = DURATION;
buttons($('tourStops'), CHAPTERS.map((c, k) => [k, c.title]));
$('tourStart').onclick = startTour;
$('tourClose').onclick = stopTour;
$('tourPlay').onclick = () => { if (!tourPlaying && tourTime >= DURATION) seekTour(0); setTourPlaying(!tourPlaying); };
$('tourBar').addEventListener('input', (e) => seekTour(+e.target.value));
for (const [k, id] of ['tourVoice', 'tourSound'].entries()) $(id).onclick = () => { const on = $(id).getAttribute('aria-pressed') !== 'true'; $(id).setAttribute('aria-pressed', String(on)); sound.mute(k, !on); };
document.addEventListener('visibilitychange', () => { if (document.hidden && ui.tour && tourPlaying) setTourPlaying(false); });
onPick($('tourStops'), (k) => { seekTour(CHAPTERS[+k].start + (+k ? 0.001 : 0)); setTourPlaying(true); });
addEventListener('keydown', (e) => { if (e.key !== 'Escape') return; if (ui.incident) closeIncident(); else if (wide() && !native()) setWide(false); else if (ui.tour) stopTour(); });
// Using any control in the panel or the tabs hands the kit back to the person.
for (const el of [document.querySelector('aside'), document.querySelector('header')]) el.addEventListener('pointerdown', (e) => { if (ui.tour && e.target.closest('button, input, label, summary') && !e.target.closest('#fullSite')) stopTour(); }, { capture: true });

/* ---------- Start ---------- */
const fromHash = () => +(/^#exp-([1-5])$/.exec(location.hash)?.[1] ?? 1);
const begin = () => {
  try { three = start3D(); } catch (e) { no3D(e); }
  $('view').addEventListener('webglcontextlost', (e) => { e.preventDefault(); no3D(new Error('graphics context lost')); });
  openExp(fromHash());
  if (film) return startFilm();
  if (calm) { s.running = false; syncInputs(); }
  addEventListener('hashchange', () => { if (fromHash() !== s.exp) openExp(fromHash()); });
  requestAnimationFrame(tick);
};
// HyperFrames asks for one exact second at a time through its hf-seek event.
function startFilm() {
  startTour(); $('tour').removeAttribute('hidden');
  addEventListener('hf-seek', (e) => drawTour(e.detail.time));
}
let last = null, sinceUi = 0;
function tick(now) {
  requestAnimationFrame(tick);
  const real = last === null ? 0 : (now - last) / 1000, dt = Math.min(0.1, real);
  last = now;
  if (ui.tour) {
    try {
      if (tourPlaying) { drawTour(sound.follow(tourTime, dt)); three.tour.speed(dt); if (tourTime >= DURATION) setTourPlaying(false); }
      if ((sinceUi += dt) > 0.12) { sinceUi = 0; readout(); syncInputs(); }
    } catch (e) { stopTour(); no3D(e); }
    return;
  }
  runSweep(dt);
  if (s.running) sim.step(dt * s.speed);
  runFaults(dt);
  sinceUi += dt;
  if (sinceUi > 0.12) { sinceUi = 0; readout(); }
  if (three) { try { three.render(dt, sim.readings()); } catch (e) { no3D(e); } }
}
// Labels printed on the model need the font, so wait for it briefly.
const ready = Promise.race([Promise.all(['400', '600'].map((w) => document.fonts.load(`${w} 40px Archivo`))), new Promise((ok) => setTimeout(ok, 1500))]).catch(() => {}).then(begin);
if (film) ((window.__hf ??= {}).buildReady ??= {}).tour = ready; // HyperFrames waits for the scene before the first frame
