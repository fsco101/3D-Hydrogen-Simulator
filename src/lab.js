// The kit itself: 1 unit = 1 cm. Everything that moves is driven by the readings.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import { C } from './colors.js';
import { CAP } from './sim.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const TANK_R = 1.5, MM = 1 / (Math.PI * TANK_R * TANK_R); // cm of height per mL
const GAS_TOP = 4.8, UPPER_FLOOR = 5.25;

const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.45, metalness: 0.1, ...o });
const clear = (color, opacity, o = {}) => new THREE.MeshPhysicalMaterial({
  color, transparent: true, opacity, roughness: 0.08, clearcoat: 1, depthWrite: false, side: THREE.DoubleSide, ...o,
});
const glow = (color) => new THREE.MeshBasicMaterial({ color, toneMapped: false });

export function createLab() {
  const scene = new THREE.Scene();
  const parts = {}; // name -> { group, home, away, focus }
  const labels = [];
  const tmp = new THREE.Object3D();

  const sun = new THREE.DirectionalLight(0xfff4e0, 2.4);
  sun.position.set(-9, 24, 16);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -26, right: 30, top: 20, bottom: -18, near: 1, far: 70 });
  sun.shadow.bias = -0.0008;
  sun.shadow.normalBias = 0.04;
  scene.add(sun, new THREE.HemisphereLight(0xd8fff2, 0x16352d, 0.9));

  const floor = new THREE.Mesh(new THREE.CircleGeometry(90, 48), new THREE.ShadowMaterial({ opacity: 0.35 }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -6;
  floor.receiveShadow = true;
  scene.add(floor);

  function part(name, home, away, title, labelY, labelX = 0) {
    const group = new THREE.Group();
    group.position.copy(home);
    group.userData.part = name;
    scene.add(group);
    if (title) {
      const el = document.createElement('button');
      el.className = 'tag';
      el.type = 'button';
      el.textContent = title;
      el.dataset.part = name;
      const tag = new CSS2DObject(el);
      tag.position.set(labelX, labelY, 0);
      group.add(tag);
      labels.push(tag);
    }
    parts[name] = { group, home, away };
    return group;
  }
  const add = (group, geo, mat, x = 0, y = 0, z = 0, shadow = true) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.castShadow = shadow && !mat.transparent;
    m.receiveShadow = !mat.transparent;
    group.add(m);
    return m;
  };

  // Base plate
  const base = part('base', V(0, 0, 0), V(0, -4, 0));
  add(base, new RoundedBoxGeometry(30, 0.8, 15, 4, 0.35), std(C.base, { roughness: 0.18, metalness: 0.25 }), 0, -0.4, 0);

  // Solar module, 90 cm2, leaning back 45 degrees
  const solar = part('solar', V(-10, 0, -1.6), V(-4, 1, 0), 'Solar module', 8.6);
  const panel = new THREE.Group();
  panel.position.y = 4.1;
  panel.rotation.x = -Math.PI / 4;
  solar.add(panel);
  add(panel, new RoundedBoxGeometry(9.6, 10.6, 0.5, 3, 0.2), std(0xe9efe9), 0, 0, -0.1);
  const cellMat = new THREE.MeshPhysicalMaterial({ color: 0x2747c9, roughness: 0.25, metalness: 0.5, clearcoat: 1, emissive: C.current, emissiveIntensity: 0 });
  for (let k = 0; k < 4; k++) add(panel, new THREE.BoxGeometry(2.1, 9.7, 0.1), cellMat, -3.3 + k * 2.2, 0, 0.17);
  const bus = std(0xdfe8ef, { metalness: 0.8, roughness: 0.3 });
  for (let k = 0; k < 4; k++) for (const d of [-0.5, 0.5]) add(panel, new THREE.BoxGeometry(0.07, 9.7, 0.02), bus, -3.3 + k * 2.2 + d, 0, 0.235, false);
  for (const x of [-3.6, 3.6]) {
    const leg = add(solar, new THREE.CylinderGeometry(0.16, 0.16, 6.6), std(C.metal, { metalness: 0.7 }), x, 3.1, -2.7);
    leg.rotation.x = 0.12;
  }

  // Lamp the user drags around the panel
  const lamp = new THREE.Group();
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(1.15, 32, 20), glow(0xffd257));
  bulb.userData.lamp = true;
  const halo = new THREE.Mesh(new THREE.SphereGeometry(1.9, 24, 16), new THREE.MeshBasicMaterial({ color: 0xffd257, transparent: true, opacity: 0.18, depthWrite: false }));
  halo.userData.lamp = true;
  const beamGeo = new THREE.CylinderGeometry(0.8, 4.4, 1, 40, 1, true).translate(0, -0.5, 0).rotateX(-Math.PI / 2);
  const beam = new THREE.Mesh(beamGeo, new THREE.MeshBasicMaterial({ color: 0xffd257, transparent: true, opacity: 0.13, depthWrite: false, side: THREE.DoubleSide }));
  lamp.add(bulb, halo, beam);
  scene.add(lamp);
  const lampLight = new THREE.PointLight(0xffd98a, 0, 40, 1.4);
  lamp.add(lampLight);
  const LAMP_DIST = 10.5;
  const panelCentre = V(-10, 4.1, -1.6);
  // The lamp swings left and right in the plane of the panel's normal.
  function placeLamp(angleDeg) {
    const a = (angleDeg * Math.PI) / 180;
    const dir = V(Math.sin(a), Math.cos(a) * Math.SQRT1_2, Math.cos(a) * Math.SQRT1_2);
    const c = panelCentre.clone().add(parts.solar.group.position).sub(parts.solar.home);
    lamp.position.copy(c).addScaledVector(dir, LAMP_DIST);
    lamp.lookAt(c);
    beam.scale.z = LAMP_DIST;
  }

  // PEM cell used for both the electrolyser and the fuel cell
  function cell(group, accentLeft, accentRight, mark) {
    const layers = [];
    const layer = (x) => { const g = new THREE.Group(); g.position.set(x, 2.9, 0); g.userData.x = x; group.add(g); layers.push(g); return g; };
    const plate = (sx, accent, flip) => {
      const end = layer(sx * 1.6);
      add(end, new RoundedBoxGeometry(0.9, 5.1, 5.1, 3, 0.15), clear(C.acrylic, 0.3));
      for (const y of [-2, 2]) for (const z of [-2, 2]) {
        const bolt = add(end, new THREE.CylinderGeometry(0.28, 0.28, 0.35, 6), std(C.metal, { metalness: 0.9, roughness: 0.25 }), sx * 0.55, y, z);
        bolt.rotation.z = Math.PI / 2;
      }
      const port = add(end, new THREE.CylinderGeometry(0.25, 0.25, 0.7, 16), std(accent), sx * 0.7, 1.4, 1);
      port.rotation.z = Math.PI / 2;
      const flow = layer(sx * 0.8);
      flow.userData.wide = true; // moves further out when exploded, so the ribs show
      add(flow, new THREE.BoxGeometry(0.3, 4.6, 4.6), std(0x9fb0b4, { metalness: 0.75, roughness: 0.35 }), sx * 0.12);
      for (let k = 0; k < 8; k++) add(flow, new THREE.BoxGeometry(0.26, 3.3, 0.2), std(accent, { metalness: 0.3 }), -sx * 0.14, 0, -1.4 + k * 0.4);
      add(flow, new THREE.BoxGeometry(0.16, 0.9, 0.7), std(0xd9b45a, { metalness: 0.85, roughness: 0.3 }), sx * 0.12, 2.6, 0);
      const gasket = layer(sx * 0.36);
      const shape = new THREE.Shape([[-2.4, -2.4], [2.4, -2.4], [2.4, 2.4], [-2.4, 2.4]].map(([a, b]) => new THREE.Vector2(a, b)));
      shape.holes.push(new THREE.Path([[-1.75, -1.75], [-1.75, 1.75], [1.75, 1.75], [1.75, -1.75]].map(([a, b]) => new THREE.Vector2(a, b))));
      const gg = new THREE.ExtrudeGeometry(shape, { depth: 0.14, bevelEnabled: false }).rotateY(Math.PI / 2);
      add(gasket, gg, std(accent, { roughness: 0.7 }), -0.07);
    };
    plate(-1, accentLeft); plate(1, accentRight);
    const mem = layer(0);
    const memMat = std(C.membrane, { emissive: C.membrane, emissiveIntensity: 0.15, roughness: 0.6 });
    add(mem, new THREE.BoxGeometry(0.1, 4.6, 4.6), memMat);
    for (const sx of [-1, 1]) add(mem, new THREE.BoxGeometry(0.05, 3.2, 3.2), std(0x30283f), sx * 0.08);
    add(group, new RoundedBoxGeometry(3.2, 0.35, 3.4, 2, 0.1), std(C.dark), 0, 0.17, 0);
    return { layers, memMat, mark };
  }
  const electrolyser = part('electrolyser', V(-2, 0, 0), V(0, 0, 0), 'Electrolyser', 6.9);
  const ely = cell(electrolyser, C.o2, C.h2);
  const fuelcell = part('fuelcell', V(10.9, 0, -3.2), V(10.5, 0, 0), 'Fuel cell', 6.9);
  const fc = cell(fuelcell, C.h2, C.o2);

  // Graduated storage tanks: gas below, displaced water above
  function scaleTexture() {
    const c = document.createElement('canvas');
    c.width = 1024; c.height = 512;
    const g = c.getContext('2d');
    g.fillStyle = g.strokeStyle = '#ffffff';
    g.font = '600 40px Barlow, sans-serif';
    g.textBaseline = 'middle';
    for (let ml = 0; ml <= CAP; ml++) {
      const y = 8 + (ml / CAP) * 490, long = ml % 5 === 0;
      g.fillRect(200, y - 2, long ? 90 : 48, long ? 5 : 3);
      if (ml % 10 === 0) g.fillText(ml, 304, Math.min(488, Math.max(22, y)));
    }
    const t = new THREE.CanvasTexture(c);
    t.anisotropy = 8;
    return t;
  }
  const scaleTex = scaleTexture();
  function tank(name, x, away, title, color, labelY) {
    const g = part(name, V(x, 0, 0), away, title, labelY);
    add(g, new THREE.CylinderGeometry(1.75, 1.85, 0.45, 40), std(C.dark), 0, 0.22, 0);
    add(g, new THREE.CylinderGeometry(1.6, 1.6, 0.3, 40), std(color, { roughness: 0.35 }), 0, 5, 0);
    const cyl = new THREE.CylinderGeometry(1.4, 1.4, 1, 40).translate(0, 0.5, 0);
    const liquid = () => { const m = add(g, cyl, new THREE.MeshStandardMaterial({ color: C.water, transparent: true, opacity: 0.55, depthWrite: false, roughness: 0.15, emissive: C.water, emissiveIntensity: 0.12 })); m.renderOrder = 2; return m; };
    const lower = liquid(), upper = liquid();
    const gas = add(g, cyl, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.3, depthWrite: false }));
    gas.renderOrder = 1;
    const surface = add(g, new THREE.CylinderGeometry(1.4, 1.4, 0.05, 40), new THREE.MeshBasicMaterial({ color: 0xc9e4ff, transparent: true, opacity: 0.75, depthWrite: false }));
    surface.renderOrder = 2;
    const wall = (y, h) => { const m = add(g, new THREE.CylinderGeometry(TANK_R, TANK_R, h, 48, 1, true), clear(C.acrylic, 0.16), 0, y + h / 2, 0); m.renderOrder = 5; };
    wall(0.45, 4.4); wall(5.15, 4.7);
    const marks = add(g, new THREE.CylinderGeometry(1.53, 1.53, CAP * MM + 0.12, 48, 1, true, -0.75, Math.PI), new THREE.MeshBasicMaterial({ map: scaleTex, transparent: true, depthWrite: false }), 0, GAS_TOP - (CAP * MM) / 2, 0);
    marks.renderOrder = 6;
    const riser = add(g, new THREE.CylinderGeometry(0.2, 0.2, 4.7, 16, 1, true), clear(0xffffff, 0.3), 0, 2.95, -0.9);
    riser.renderOrder = 3;
    const N = 34;
    const bubbles = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 12, 8), new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.55, roughness: 0.2 }), N);
    bubbles.frustumCulled = false;
    g.add(bubbles);
    const seeds = Array.from({ length: N }, (_, k) => ({ p: (k * 0.618) % 1, a: k * 2.4, r: 0.15 + ((k * 0.37) % 1) * 0.75, s: 0.07 + ((k * 0.71) % 1) * 0.08, on: 0 }));
    return { lower, upper, gas, surface, bubbles, seeds };
  }
  const tanks = {
    h2: tank('h2tank', 2.7, V(5, 0, 0), 'Hydrogen', C.h2, 12.4),
    o2: tank('o2tank', 6.4, V(5, 0, 0), 'Oxygen', C.o2, 10.7),
  };

  // Fan
  const fan = part('fan', V(11.6, 0, 4.1), V(10.5, 0, 3), 'Fan', 6.5);
  add(fan, new THREE.CylinderGeometry(1, 1.15, 0.4, 32), std(C.dark), 0, 0.2, 0);
  add(fan, new THREE.CylinderGeometry(0.16, 0.2, 3.4, 16), std(C.metal, { metalness: 0.7 }), 0, 2, -0.3);
  const motor = add(fan, new THREE.CylinderGeometry(0.5, 0.5, 1, 24), std(0xf2f6f3), 0, 3.8, -0.2);
  motor.rotation.x = Math.PI / 2;
  const rotor = new THREE.Group();
  rotor.position.set(0, 3.8, 0.5);
  fan.add(rotor);
  add(rotor, new THREE.SphereGeometry(0.36, 20, 14), std(0xffffff));
  const blade = new THREE.Shape();
  blade.moveTo(0, 0.2); blade.bezierCurveTo(0.9, 0.5, 1.1, 1.7, 0.25, 1.95); blade.bezierCurveTo(-0.45, 1.9, -0.4, 0.9, 0, 0.2);
  const bladeGeo = new THREE.ExtrudeGeometry(blade, { depth: 0.08, bevelEnabled: false });
  for (let k = 0; k < 4; k++) {
    const arm = new THREE.Group();
    arm.rotation.z = (k * Math.PI) / 2;
    add(arm, bladeGeo, std(C.output, { roughness: 0.35 })).rotation.y = 0.35;
    rotor.add(arm);
  }

  // Bench supply with a live display
  const supply = part('supply', V(-2, 0, -11), V(0, 0, -3), 'DC supply', 5.2, -3);
  add(supply, new RoundedBoxGeometry(8, 5, 4, 4, 0.35), std(0xf2f6f3), 0, 1.7, 0);
  const screen = document.createElement('canvas');
  screen.width = 512; screen.height = 200;
  const sg = screen.getContext('2d');
  const screenTex = new THREE.CanvasTexture(screen);
  screenTex.colorSpace = THREE.SRGBColorSpace;
  add(supply, new THREE.PlaneGeometry(5.6, 2.2), new THREE.MeshBasicMaterial({ map: screenTex, toneMapped: false }), -0.7, 2.4, 2.02, false);
  const knob = add(supply, new THREE.CylinderGeometry(0.55, 0.6, 0.5, 28), std(C.current), 3, 2.5, 2.15);
  knob.rotation.x = Math.PI / 2;
  add(supply, new THREE.CylinderGeometry(0.22, 0.22, 0.6), std(0xe33b2e), -0.9, 0, 2.2).rotation.x = Math.PI / 2;
  add(supply, new THREE.CylinderGeometry(0.22, 0.22, 0.6), std(0x20272a), 0.9, 0, 2.2).rotation.x = Math.PI / 2;
  let shown = '';
  function drawScreen(v, i, over) {
    const text = `${v.toFixed(2)} V|${i.toFixed(3)} A|${over}`;
    if (text === shown) return;
    shown = text;
    sg.fillStyle = over ? '#5a130b' : '#0d2b24';
    sg.fillRect(0, 0, 512, 200);
    sg.fillStyle = over ? '#ffb4a3' : '#ffd86b';
    sg.font = '600 84px "Barlow Condensed", sans-serif';
    sg.textBaseline = 'middle';
    sg.fillText(`${v.toFixed(2)} V`, 24, 58);
    sg.fillText(`${i.toFixed(3)} A`, 24, 146);
    screenTex.needsUpdate = true;
  }

  // Hoses and wires, each with small carriers travelling along it
  const links = [];
  function link(name, pts, { color, tube, r, opacity = 1, n, size }) {
    const curve = new THREE.CatmullRomCurve3(pts.map((p) => V(...p)), false, 'centripetal');
    const g = new THREE.Group();
    const mat = opacity < 1 ? clear(tube, opacity) : std(tube, { transparent: true });
    const m = new THREE.Mesh(new THREE.TubeGeometry(curve, 90, r, 12), mat);
    m.castShadow = opacity === 1;
    m.renderOrder = opacity < 1 ? 4 : 0;
    const dots = new THREE.InstancedMesh(new THREE.SphereGeometry(size, 10, 8), glow(color), n);
    dots.frustumCulled = false;
    g.add(m, dots);
    scene.add(g);
    links.push({ name, g, mat, opacity, dots, n, lut: curve.getSpacedPoints(300), phase: 0 });
  }
  const hose = (color, n = 9) => ({ color, tube: 0xffffff, r: 0.2, opacity: 0.28, n, size: 0.13 });
  const wire = (tube, color, n) => ({ color, tube, r: 0.13, n, size: 0.2 });
  link('gasH2', [[0.1, 4.3, 1], [0.75, 4.2, 1.3], [0.8, 2.4, 1.5], [0.8, 0.95, 1.1], [1.35, 0.85, 0.3]], hose(C.h2, 7));
  link('gasO2', [[-4.05, 4.3, 1], [-4.9, 4.2, 2.2], [-4.8, 1.2, 3.8], [-3, 0.35, 4.2], [2, 0.3, 4], [5.6, 0.35, 3.2], [6.4, 0.85, 1.4]], hose(C.o2, 12));
  link('feedH2', [[2.7, 4.7, -1.4], [3, 5.6, -3], [6, 6, -4.6], [8, 4.8, -2.8], [8.85, 4.3, -2.2]], hose(C.h2, 7));
  link('feedO2', [[6.4, 4.7, -1.4], [6.9, 6.4, -2.4], [9, 7.4, -1.6], [12.6, 7, -1.4], [13.9, 5.4, -1.8], [12.95, 4.3, -2.2]], hose(C.o2, 9));
  link('dcPlus', [[-2.9, 0, -8.6], [-3.2, 0.3, -7.6], [-3.6, 3.6, -5], [-3.1, 7, -1.6], [-2.92, 5.9, 0]], wire(0xd8342a, C.current, 9));
  link('dcMinus', [[-1.08, 5.9, 0], [-0.9, 7, -1.6], [-0.4, 3.6, -5], [-0.8, 0.3, -7.6], [-1.1, 0, -8.6]], wire(0x2b3a3d, C.current, 9));
  link('sunPlus', [[-6, 0.9, 1.6], [-5, 0.5, 2.4], [-4.7, 3.6, 0.6], [-3.6, 6.6, -0.2], [-2.92, 5.9, 0]], wire(0xd8342a, C.current, 7));
  link('sunMinus', [[-1.08, 5.9, 0], [-1.6, 7.6, -1], [-4.4, 6.6, -2.6], [-5.2, 1.2, -2.4], [-6.4, 0.8, -0.6]], wire(0x2b3a3d, C.current, 9));
  link('outPlus', [[11.8, 5.9, -3.2], [12.6, 6.6, -2.2], [13.6, 3, 0.6], [12.6, 0.6, 3.4], [12.2, 0.4, 4]], wire(0xd8342a, C.output, 7));
  link('outMinus', [[11.1, 0.4, 3.9], [10.2, 0.4, 2.8], [9.6, 3, 0], [9.4, 6.4, -2.2], [10, 5.9, -3.2]], wire(0x2b3a3d, C.output, 7));

  // Click targets: every mesh in a part answers for that part.
  const targets = Object.values(parts).map((p) => p.group);

  const live = { explode: 0, bubbleTime: 0, dim: null };

  function update(dt, sim, r, opts) {
    const s = sim.state;
    const solarMode = s.source === 'solar';
    const moving = s.running ? dt : 0;
    live.explode += (opts.explode - live.explode) * Math.min(1, dt * 7);
    const e = live.explode;

    for (const p of Object.values(parts)) p.group.position.copy(p.home).addScaledVector(p.away, e);
    for (const c of [ely, fc]) for (const l of c.layers) l.position.x = l.userData.x * (1 + e * (l.userData.wide ? 3.3 : 2.2));
    supply.visible = !solarMode;
    for (const o of supply.children) if (o.isCSS2DObject) o.visible = !solarMode;
    lamp.visible = solarMode;

    // Lamp and panel
    placeLamp(s.angle);
    const g = solarMode ? s.brightness * Math.max(0, Math.cos((s.angle * Math.PI) / 180)) : 0;
    lampLight.intensity = solarMode ? 260 * s.brightness : 0;
    beam.material.opacity = 0.05 + 0.13 * s.brightness;
    halo.scale.setScalar(0.8 + 0.4 * s.brightness);
    cellMat.emissiveIntensity = g * 0.22;

    if (!solarMode) drawScreen(r.v, r.i, r.overVolt);
    knob.rotation.y = -s.dcVolts * 2;

    // Membrane brightens with current and turns red over the limit
    ely.memMat.emissive.setHex(r.overVolt ? 0xff2a10 : C.membrane);
    ely.memMat.emissiveIntensity = 0.12 + Math.min(1.4, r.i * 0.7);
    fc.memMat.emissiveIntensity = r.fanOn ? 0.7 : 0.1;

    // Tanks: gas pushes water into the upper chamber
    const act = Math.min(1, r.rH2 / 11);
    for (const [key, share] of [['h2', 1], ['o2', 0.5]]) {
      const k = tanks[key], h = s[key] * MM, level = GAS_TOP - h;
      k.lower.position.y = 0.45; k.lower.scale.y = Math.max(0.001, level - 0.45);
      k.gas.position.y = level; k.gas.scale.y = Math.max(0.001, h);
      k.surface.position.y = level;
      k.upper.position.y = UPPER_FLOOR; k.upper.scale.y = 0.1 + h;
      const full = s[key] >= CAP - 1e-6;
      const from = full ? UPPER_FLOOR : 0.6, to = full ? UPPER_FLOOR + 0.1 + h : level;
      const want = r.i > 0.002 ? Math.ceil(act * share * k.seeds.length) : 0;
      k.seeds.forEach((b, n) => {
        const next = b.p + (moving * (0.45 + act * 0.5) * (1 + b.s * 3)) / Math.max(0.6, (to - from) / 3.5);
        if (next >= 1) b.on = n < want ? 1 : 0;
        else if (!b.on && n < want) b.on = 1;
        b.p = next % 1;
        const swirl = b.a + b.p * 5;
        tmp.position.set(Math.cos(swirl) * b.r, from + (to - from) * b.p, Math.sin(swirl) * b.r);
        tmp.scale.setScalar(b.on ? b.s * (0.6 + b.p * 0.6) : 0.0001);
        tmp.rotation.set(0, 0, 0);
        tmp.updateMatrix();
        k.bubbles.setMatrixAt(n, tmp.matrix);
      });
      k.bubbles.instanceMatrix.needsUpdate = true;
    }

    rotor.rotation.z -= r.fanOn ? moving * 13 : 0;

    // Hoses and wires fade away as the kit comes apart
    const fade = 1 - Math.min(1, e * 8);
    for (const l of links) {
      const isDc = l.name.startsWith('dc'), isSun = l.name.startsWith('sun');
      l.g.visible = fade > 0.02 && !(isDc && solarMode) && !(isSun && !solarMode);
      if (!l.g.visible) continue;
      l.mat.opacity = l.opacity * fade;
      const supplySide = isDc || isSun || l.name.startsWith('gas');
      const flow = supplySide ? (r.i > 0.002 ? 0.05 + 0.3 * Math.min(1, r.i / 1.3) : 0) : r.fanOn ? 0.16 : 0;
      l.phase = (l.phase + moving * flow) % 1;
      l.dots.visible = flow > 0 && fade > 0.9;
      for (let k = 0; k < l.n; k++) {
        tmp.position.copy(l.lut[Math.floor((((k / l.n) + l.phase) % 1) * 300)]);
        tmp.scale.setScalar(1);
        tmp.updateMatrix();
        l.dots.setMatrixAt(k, tmp.matrix);
      }
      l.dots.instanceMatrix.needsUpdate = true;
    }
    for (const t of labels) t.element.classList.toggle('off', !opts.labels);
  }

  // Where the camera should look for a part, allowing for the exploded offset
  function focusOf(name, explode) {
    const p = parts[name];
    return p.home.clone().addScaledVector(p.away, explode).add(V(0, name === 'base' ? 0 : name.endsWith('tank') ? 5 : 3.2, 0));
  }

  return { scene, targets, bulb: [bulb, halo], update, focusOf, panelCentre, parts };
}
