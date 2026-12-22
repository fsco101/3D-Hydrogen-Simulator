import '@fontsource/barlow/latin-400.css';
import '@fontsource/barlow/latin-500.css';
import '@fontsource/barlow/latin-600.css';
import '@fontsource/barlow-condensed/latin-600.css';
import './style.css';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { CSS2DRenderer } from 'three/addons/renderers/CSS2DRenderer.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { createSim, CAP, vapourPressure } from './sim.js';
import { createLab } from './lab.js';
import { createMicro } from './micro.js';
import { createChart } from './chart.js';
import { STEPS, PARTS } from './content.js';

const $ = (id) => document.getElementById(id);
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const sim = createSim();
const s = sim.state;
const chart = createChart($('plot'));
const ui = { explode: 0, labels: true, view: 'iso', step: 0, part: null };
let three = null;

/* ---------- 3D view ---------- */
// dir: where the camera sits, w/h: how much of the scene must fit, in cm
const VIEWS = {
  iso: { label: 'Iso', at: [0.3, 3.6, -0.6], dir: [0.3, 0.6, 1], w: 32, h: 21 },
  top: { label: 'Top', at: [0, 0, -3], dir: [0, 1, 0.02], w: 34, h: 26 },
  tanks: { label: 'Collectors', at: [4.5, 6.4, 0], dir: [0.12, 0.16, 1], w: 10, h: 14.5 },
  fan: { label: 'Output', at: [11.2, 3.6, 0.8], dir: [0.55, 0.42, 1], w: 13, h: 12 },
  ribs: { label: 'Ribs', at: [-2, 2.9, 0], dir: [0.62, 0.35, 1], w: 8.5, h: 6.5, explode: 1 },
  inside: { label: 'Inside the cell' },
  electrolyser: { at: [-2, 3.6, -1], dir: [0.35, 0.45, 1], w: 13, h: 13 },
  solar: { at: [-8.4, 5.6, 2], dir: [0.75, 0.42, 1], w: 19, h: 20 },
};

function start3D() {
  const canvas = $('view'), stage = $('stage');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(2, devicePixelRatio || 1));
  renderer.shadowMap.enabled = true;
  renderer.toneMapping = THREE.NeutralToneMapping;
  const env = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;

  const lab = createLab(), micro = createMicro();
  for (const world of [lab, micro]) { world.scene.environment = env; world.scene.environmentIntensity = 0.55; }
  const tagLayer = () => { const r = new CSS2DRenderer(); r.domElement.className = 'tags'; stage.insertBefore(r.domElement, $('veil')); return r; };
  const labTags = tagLayer(), microTags = tagLayer();

  const camera = new THREE.PerspectiveCamera(34, 1, 0.5, 260);
  const controls = new OrbitControls(camera, canvas);
  Object.assign(controls, { enableDamping: true, dampingFactor: 0.09, minDistance: 5, maxDistance: 110, maxPolarAngle: Math.PI * 0.55 });
  const microCam = new THREE.PerspectiveCamera(34, 1, 0.5, 160);
  const microCtl = new OrbitControls(microCam, canvas);
  Object.assign(microCtl, { enableDamping: true, dampingFactor: 0.09, minDistance: 10, maxDistance: 70, enabled: false });

  const tools = document.querySelector('.tools');
  let inside = false, tween = null, timer = 0;
  const frame = (cam, at, dir, w, h) => {
    const t = Math.tan((cam.fov * Math.PI) / 360);
    const room = 1 - Math.min(0.4, (tools.offsetHeight + 12) / (stage.clientHeight || 1)); // clear of the buttons
    const d = Math.max(h / room / 2 / t, w / 2 / t / cam.aspect);
    return { at, pos: at.clone().addScaledVector(dir.clone().normalize(), d) };
  };
  const pose = (name) => {
    const v = VIEWS[name];
    return frame(camera, new THREE.Vector3(...v.at), new THREE.Vector3(...v.dir), v.w * (1 + ui.explode * 0.75), v.h * (1 + ui.explode * 0.3));
  };
  function placeMicro() {
    const p = frame(microCam, new THREE.Vector3(0, 1, 0), new THREE.Vector3(0.22, 0.12, 1), 16, 14);
    microCam.position.copy(p.pos); microCtl.target.copy(p.at); microCtl.update();
  }
  function glide(to, time = 1.1) {
    if (calm) { camera.position.copy(to.pos); controls.target.copy(to.at); tween = null; return; }
    tween = { p0: camera.position.clone(), a0: controls.target.clone(), ...to, k: 0, time };
  }
  function setInside(on) {
    inside = on;
    controls.enabled = !on; microCtl.enabled = on;
    labTags.domElement.hidden = on; microTags.domElement.hidden = !on;
    if (on) placeMicro();
  }
  function go(name) {
    clearTimeout(timer);
    const veil = $('veil');
    if (name === 'inside') {
      if (inside) { veil.classList.remove('on'); return placeMicro(); }
      const at = new THREE.Vector3(-2, 2.9, 0);
      glide({ at, pos: at.clone().add(new THREE.Vector3(1.6, 0.9, 4.6)) }, 0.8);
      timer = setTimeout(() => { veil.classList.add('on'); timer = setTimeout(() => { setInside(true); veil.classList.remove('on'); }, calm ? 0 : 300); }, calm ? 0 : 520);
    } else if (inside) {
      veil.classList.add('on');
      timer = setTimeout(() => { setInside(false); glide(pose(name)); veil.classList.remove('on'); }, calm ? 0 : 300);
    } else { veil.classList.remove('on'); glide(pose(name)); }
  }
  function focus(name) {
    const at = lab.focusOf(name, ui.explode);
    const dir = camera.position.clone().sub(controls.target);
    dir.y = Math.max(dir.y, dir.length() * 0.25);
    glide(frame(camera, at, dir, name === 'base' ? 34 : 14 + ui.explode * 5, name === 'base' ? 20 : 14));
  }

  function resize() {
    const w = stage.clientWidth, h = stage.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    labTags.setSize(w, h); microTags.setSize(w, h);
    for (const c of [camera, microCam]) { c.aspect = w / h; c.setViewOffset(w, h, 0, (tools.offsetHeight + 12) / 2, w, h); }
    if (!tween) { if (inside) placeMicro(); else if (VIEWS[ui.view]?.at) { const p = pose(ui.view); camera.position.copy(p.pos); controls.target.copy(p.at); } }
  }
  new ResizeObserver(resize).observe(stage);
  resize();
  setInside(false);

  // Pointer: drag the lamp, or tap a part
  const ray = new THREE.Raycaster(), mouse = new THREE.Vector2();
  let down = null, lampDrag = false;
  const aim = (e) => {
    const b = canvas.getBoundingClientRect();
    mouse.set(((e.clientX - b.left) / b.width) * 2 - 1, -((e.clientY - b.top) / b.height) * 2 + 1);
    ray.setFromCamera(mouse, camera);
  };
  const onLamp = () => s.source === 'solar' && ray.intersectObjects(lab.bulb).length > 0;
  const partUnder = () => {
    let o = ray.intersectObjects(lab.targets, true).find((h) => !h.object.isInstancedMesh && h.object.parent.visible)?.object;
    while (o && !o.userData.part) o = o.parent;
    return o?.userData.part;
  };
  canvas.addEventListener('pointerdown', (e) => {
    tween = null;
    if (inside) return;
    aim(e);
    down = { x: e.clientX, y: e.clientY };
    if (onLamp()) { lampDrag = true; controls.enabled = false; canvas.setPointerCapture(e.pointerId); }
    canvas.classList.add('drag');
  }, { capture: true });
  const n = new THREE.Vector3(0, Math.SQRT1_2, Math.SQRT1_2);
  const plane = new THREE.Plane(), hit = new THREE.Vector3();
  canvas.addEventListener('pointermove', (e) => {
    if (inside) return;
    aim(e);
    if (lampDrag) {
      const c = lab.panelCentre.clone().addScaledVector(lab.parts.solar.away, ui.explode);
      plane.setFromNormalAndCoplanarPoint(new THREE.Vector3(0, -Math.SQRT1_2, Math.SQRT1_2), c);
      if (ray.ray.intersectPlane(plane, hit)) {
        hit.sub(c);
        s.angle = Math.round(Math.max(-80, Math.min(80, (Math.atan2(hit.x, hit.dot(n)) * 180) / Math.PI)));
        syncInputs();
      }
    } else if (!down && e.pointerType === 'mouse') canvas.classList.toggle('hot', onLamp() || !!partUnder());
  });
  const up = (e) => {
    canvas.classList.remove('drag');
    if (lampDrag) { lampDrag = false; controls.enabled = !inside; } else if (down && !inside && e.type === 'pointerup' && Math.hypot(e.clientX - down.x, e.clientY - down.y) < 6) {
      aim(e);
      const name = partUnder();
      if (name) selectPart(name);
    }
    down = null;
  };
  canvas.addEventListener('pointerup', up);
  canvas.addEventListener('pointercancel', up);
  labTags.domElement.addEventListener('click', (e) => { const p = e.target.dataset?.part; if (p) selectPart(p); });

  // Keyboard: W A S D across the bench, Q and E down and up
  const held = new Set();
  addEventListener('keydown', (e) => { if (!e.ctrlKey && !e.metaKey && !e.altKey && 'wasdqe'.includes(e.key.toLowerCase())) held.add(e.key.toLowerCase()); });
  addEventListener('keyup', (e) => held.delete(e.key.toLowerCase()));
  addEventListener('blur', () => held.clear());
  function walk(dt) {
    if (!held.size || inside) return;
    tween = null;
    const f = controls.target.clone().sub(camera.position).setY(0).normalize();
    const r = new THREE.Vector3(-f.z, 0, f.x);
    const m = new THREE.Vector3();
    const has = (k) => (held.has(k) ? 1 : 0);
    m.addScaledVector(f, has('w') - has('s')).addScaledVector(r, has('d') - has('a')).setY(has('e') - has('q'));
    m.multiplyScalar(dt * 14);
    camera.position.add(m); controls.target.add(m);
  }

  return {
    go, focus,
    refit() { if (!inside) { if (ui.part) focus(ui.part); else glide(pose(ui.view), 0.5); } },
    render(dt, r) {
      if (inside) {
        micro.update(dt, r.i, s.running);
        microCtl.update();
        renderer.render(micro.scene, microCam);
        microTags.render(micro.scene, microCam);
        return;
      }
      walk(dt);
      if (tween) {
        tween.k = Math.min(1, tween.k + dt / tween.time);
        const e = 1 - (1 - tween.k) ** 3;
        camera.position.lerpVectors(tween.p0, tween.pos, e);
        controls.target.lerpVectors(tween.a0, tween.at, e);
        if (tween.k === 1) tween = null;
      }
      controls.update();
      lab.update(dt, sim, r, ui);
      renderer.render(lab.scene, camera);
      labTags.render(lab.scene, camera);
    },
  };
}

function no3D(error) {
  console.warn('3D view is off:', error);
  three = null;
  $('no3d').hidden = false;
  $('view').hidden = true;
  document.querySelector('.tools').hidden = true;
  document.querySelectorAll('.tags').forEach((t) => t.remove());
}

/* ---------- Controls ---------- */
const press = (box, value) => box.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.v === String(value))));
const buttons = (box, list) => { box.innerHTML = list.map(([v, t]) => `<button type="button" data-v="${v}">${t}</button>`).join(''); };
const onPick = (box, fn) => box.addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) fn(b.dataset.v); });

buttons($('speed'), [1, 5, 15, 30].map((v) => [v, `${v}×`]));
buttons($('views'), Object.entries(VIEWS).filter(([, v]) => v.label).map(([k, v]) => [k, v.label]));

function syncInputs() {
  $('volts').value = s.dcVolts; $('voltsOut').textContent = `${s.dcVolts.toFixed(2)} V`;
  $('bright').value = s.brightness; $('brightOut').textContent = `${Math.round(s.brightness * 100)}%`;
  $('angle').value = s.angle; $('angleOut').textContent = `${s.angle}°`;
  $('temp').value = s.temp; $('tempOut').textContent = `${s.temp} °C`;
  $('press').value = s.pressure; $('pressOut').textContent = `${s.pressure.toFixed(1)} kPa`;
  $('vap').textContent = `Water vapour pressure: ${vapourPressure(s.temp).toFixed(2)} kPa`;
  $('fan').checked = s.fan;
  $('explode').value = ui.explode;
  $('dcBox').hidden = s.source !== 'dc'; $('solarBox').hidden = s.source !== 'solar';
  $('play').textContent = s.running ? 'Pause' : 'Play';
  $('labels').setAttribute('aria-pressed', String(ui.labels));
  press($('source'), s.source); press($('speed'), s.speed); press($('views'), ui.view);
}
const slide = (id, fn) => $(id).addEventListener('input', (e) => { fn(+e.target.value); syncInputs(); readout(); });
slide('volts', (v) => { s.dcVolts = v; });
slide('bright', (v) => { s.brightness = v; });
slide('angle', (v) => { s.angle = v; });
slide('temp', (v) => { s.temp = v; });
slide('press', (v) => { s.pressure = v; });
slide('explode', (v) => { ui.explode = v; });
$('explode').addEventListener('change', () => three?.refit());
$('fan').addEventListener('change', (e) => { s.fan = e.target.checked; });
$('labels').onclick = () => { ui.labels = !ui.labels; syncInputs(); };
$('play').onclick = () => { s.running = !s.running; syncInputs(); };
$('reset').onclick = () => { sim.reset(); readout(); };
onPick($('speed'), (v) => { s.speed = +v; syncInputs(); });
onPick($('source'), (v) => { s.source = v; syncInputs(); readout(); });
onPick($('views'), (v) => { ui.part = null; showCard(); show(v); });
let plotKind = 'gas';
onPick($('plotKind'), (v) => { plotKind = v; chart.set(v); press($('plotKind'), v); });
press($('plotKind'), plotKind);

$('csv').onclick = async () => {
  const text = sim.csv(), b = $('csv');
  const say = (t) => { b.textContent = t; setTimeout(() => { b.textContent = 'Export CSV'; }, 2200); };
  if (window.self !== window.top) { // embedded previews block downloads
    try { await navigator.clipboard.writeText(text); say('CSV copied'); } catch { say('This preview blocked the copy'); }
    return;
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type: 'text/csv' }));
  a.download = 'htk-j101-exp1.csv';
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
};

/* ---------- Guide and part card ---------- */
function show(view) {
  ui.view = view;
  if (view !== 'inside') ui.explode = VIEWS[view].explode ?? 0;
  syncInputs();
  three?.go(view);
}
$('dots').innerHTML = STEPS.map(() => '<i></i>').join('');
function showCard() {
  const part = ui.part && PARTS[ui.part], step = STEPS[ui.step];
  $('cardTitle').textContent = part ? part[0] : step.title;
  $('cardText').textContent = part ? part[1] : step.text;
  $('dots').hidden = !!part;
  [...$('dots').children].forEach((d, k) => d.classList.toggle('on', k <= ui.step));
  $('back').hidden = !!part;
  $('back').disabled = ui.step === 0;
  $('next').textContent = part ? 'Back to the guide' : ui.step === STEPS.length - 1 ? 'Start again' : 'Next';
}
function goStep(k) {
  ui.step = (k + STEPS.length) % STEPS.length;
  Object.assign(s, STEPS[ui.step].set);
  if (ui.step === 0) s.speed = 1;
  showCard(); show(STEPS[ui.step].view); readout();
}
function selectPart(name) { ui.part = name; ui.view = null; showCard(); syncInputs(); three?.focus(name); }
$('next').onclick = () => { if (ui.part) { ui.part = null; showCard(); show(STEPS[ui.step].view); } else goStep(ui.step + 1); };
$('back').onclick = () => goStep(ui.step - 1);

/* ---------- Readings ---------- */
function readout() {
  const r = sim.readings();
  $('clock').textContent = s.t < 120 ? `${s.t.toFixed(1)} s` : `${(s.t / 60).toFixed(1)} min`;
  $('rV').textContent = `${r.v.toFixed(2)} V`;
  $('rI').textContent = `${r.i.toFixed(3)} A`;
  $('rP').textContent = `${r.p.toFixed(3)} W`;
  $('gH').textContent = `${s.h2.toFixed(1)} of ${CAP} mL`;
  $('gO').textContent = `${s.o2.toFixed(1)} of ${CAP} mL`;
  $('bH').style.width = `${(s.h2 / CAP) * 100}%`;
  $('bO').style.width = `${(s.o2 / CAP) * 100}%`;
  $('cRate').textContent = `${r.rH2.toFixed(2)} mL/min`;
  $('cRatio').textContent = r.ratio ? `${r.ratio.toFixed(2)} : 1` : 'No gas yet';
  $('cQ').textContent = `${s.charge.toFixed(1)} C`;
  $('cTh').textContent = `${r.nTheory.toFixed(3)} mmol`;
  $('cCo').textContent = `${r.nCollected.toFixed(3)} mmol`;
  const note = r.overVolt ? 'Above the 2.0 V limit. A real cell would be damaged.'
    : r.full ? 'The hydrogen tank is full. Extra gas bubbles away.'
      : s.fan && !r.fanOn ? 'The tanks are empty, so the fan has stopped.' : '';
  $('alert').hidden = !note;
  if ($('alert').textContent !== note) $('alert').textContent = note;
}

/* ---------- Start ---------- */
if (calm) s.running = false;
syncInputs();
showCard();
readout();
chart.data(s.log);
try { three = start3D(); } catch (e) { no3D(e); }
$('view').addEventListener('webglcontextlost', (e) => { e.preventDefault(); no3D(new Error('graphics context lost')); });

let last = null, sinceUi = 0;
function tick(now) {
  requestAnimationFrame(tick);
  const dt = last === null ? 0 : Math.min(0.1, (now - last) / 1000);
  last = now;
  if (s.running) sim.step(dt * s.speed);
  sinceUi += dt;
  if (sinceUi > 0.12) { sinceUi = 0; readout(); chart.data(s.log); }
  if (three) { try { three.render(dt, sim.readings()); } catch (e) { no3D(e); } }
}
requestAnimationFrame(tick);
