// The kit, modeled on photos and dimensions of the real J101. 1 unit = 1 cm.
// Everything that moves is driven by the readings.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { C } from './colors.js';
import { CAP } from './sim.js';
import { metal, plastic, glass, canvasTexture, decal, roundedRect, slab, drawDigits } from './studio.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const BENCH = -2.05; // the base stands on a ribbed frame and rubber feet
const LOW = BENCH + 0.95;
const LIFT = 4.8; // how far the kit rises above its base when exploded
const TANK_IN = 3.2, MM = 1 / (TANK_IN * TANK_IN); // cm of height per mL
const GAS_TOP = 3.5, UPPER_FLOOR = 3.85, TANK_H = 9.4;
const TILT = (50 * Math.PI) / 180; // solar module leans back 50 degrees
const PANEL_N = V(-Math.sin(TILT), Math.cos(TILT), 0);
const PANEL_C = V(-12.7, 3.45, 0);
const LAMP_R = 10.5;

export function createLab({ mirrorSize = 1024 } = {}) {
  const scene = new THREE.Scene();
  const parts = {}, labels = [], tmp = new THREE.Object3D();
  const cyl = (r1, r2, h, n = 28) => new THREE.CylinderGeometry(r1, r2, h, n);
  const box = (w, h, d, r = 0.08, n = 3) => new RoundedBoxGeometry(w, h, d, n, r);
  const steel = metal(C.steel, 0.24), blackPlastic = plastic(0x17191b, 0.42), rubber = plastic(0x0d0e0f, 0.85);

  /* ---- light and bench ---- */
  const key = new THREE.DirectionalLight(0xfffaf2, 2.1);
  key.position.set(-12, 30, 15);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  Object.assign(key.shadow.camera, { left: -30, right: 28, top: 26, bottom: -24, near: 4, far: 75 });
  key.shadow.bias = -0.0006; key.shadow.normalBias = 0.03; key.shadow.radius = 5;
  scene.add(key);
  const bench = new THREE.Mesh(new THREE.PlaneGeometry(240, 240), new THREE.ShadowMaterial({ opacity: 0.3 }));
  bench.rotation.x = -Math.PI / 2; bench.position.y = BENCH; bench.receiveShadow = true;
  scene.add(bench);
  const softTex = canvasTexture(256, 256, (g) => {
    const r = g.createRadialGradient(128, 128, 20, 128, 128, 128);
    r.addColorStop(0, 'rgba(0,0,0,.62)'); r.addColorStop(0.6, 'rgba(0,0,0,.3)'); r.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = r; g.fillRect(0, 0, 256, 256);
  });
  const contact = (w, d, x = 0, z = 0, y = 0) => { // soft shadow where an object meets the bench
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshBasicMaterial({ map: softTex, transparent: true, depthWrite: false, toneMapped: false }));
    m.rotation.x = -Math.PI / 2; m.position.set(x, y + 0.02, z); m.renderOrder = -1;
    return m;
  };

  function part(name, home, away, title, tagAt) {
    const group = new THREE.Group();
    group.position.copy(home); group.userData.part = name;
    scene.add(group);
    if (title) {
      const el = document.createElement('button');
      el.className = 'tag'; el.type = 'button'; el.textContent = title; el.dataset.part = name;
      const tag = new CSS2DObject(el);
      tag.position.set(...tagAt);
      group.add(tag); labels.push(tag);
    }
    parts[name] = { group, home, away };
    return group;
  }
  const add = (group, geo, mat, x = 0, y = 0, z = 0, order = 0) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.castShadow = m.receiveShadow = !mat.transparent;
    m.renderOrder = order;
    group.add(m);
    return m;
  };

  /* ---- base plate: gloss black acrylic with a real reflection ---- */
  const base = part('base', V(0, 0, 0), V(0, LIFT - 0.9, 0), 'Base', [9.5, -0.3, 8]);
  const frame = part('frame', V(0, 0, 0), V(0, 1.9, 0)), feet = part('feet', V(0, 0, 0), V(0, 0, 0)), screws = part('screws', V(0, 0, 0), V(0, LIFT + 1.4, 0));
  for (const g of [frame, feet, screws]) g.userData.part = 'base'; // tapping any layer explains the base
  const gloss = new THREE.MeshPhysicalMaterial({ color: 0x07080a, roughness: 0.07, clearcoat: 1, clearcoatRoughness: 0.03, envMapIntensity: 0.4 });
  const plan = roundedRect(30, 15, 1.1);
  const top = gloss.clone(); top.envMapIntensity = 0.2; // the mirror below adds the sharp reflections
  add(base, slab(plan, 0.55, 0.07), top);
  // Moulded support frame: rim, crossed ribs and screw bosses
  const mould = plastic(0x2c3033, 0.58);
  const rim = roundedRect(29.4, 14.4, 0.9);
  rim.holes.push(new THREE.Path(roundedRect(28.6, 13.6, 0.6).getPoints(12).reverse()));
  add(frame, slab(rim, 1.12, 0.03), mould, 0, -0.56, 0);
  for (let k = -4; k <= 4; k++) add(frame, box(0.2, 0.85, 13.8, 0.05, 2), mould, k * 3.1, -1.05, 0);
  for (const z of [-3.6, 0, 3.6]) add(frame, box(28.8, 0.85, 0.2, 0.05, 2), mould, 0, -1.05, z);
  for (const x of [-7, 7]) add(frame, box(5.6, 0.14, 5.6, 0.05, 2), mould, x, -0.66, 0); // pads under the two cells
  for (const x of [-14.2, 14.2]) for (const z of [-6.7, 6.7]) {
    add(frame, cyl(0.5, 0.56, 1.08), mould, x * 0.985, -1.12, z * 0.97);
    add(frame, cyl(0.2, 0.2, 0.02), metal(C.brass), x * 0.985, -0.57, z * 0.97); // threaded insert
  }
  for (const x of [-12.6, 0, 12.6]) for (const z of [-5.6, 5.6]) {
    add(feet, cyl(0.75, 0.85, 0.34, 32), rubber, x, -1.87, z);
    add(feet, cyl(0.3, 0.3, 0.3, 20), rubber, x, -1.6, z);
  }
  for (const x of [-14.2, 14.2]) for (const z of [-6.7, 6.7]) { // stainless corner screws
    add(screws, cyl(0.3, 0.3, 0.1), steel, x, 0.04, z);
    add(screws, cyl(0.13, 0.13, 0.03, 6), blackPlastic, x, 0.09, z);
    add(screws, cyl(0.12, 0.12, 1.4, 14), steel, x, -0.7, z);
  }
  const mirror = new Reflector(new THREE.ShapeGeometry(roundedRect(29.6, 14.6, 1), 20), {
    textureWidth: mirrorSize, textureHeight: mirrorSize, clipBias: 0.002, multisample: 4,
    shader: {
      name: 'GlossReflection',
      uniforms: { color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null } },
      vertexShader: 'uniform mat4 textureMatrix; varying vec4 vUv; varying vec3 vView; varying vec3 vN; void main(){ vUv = textureMatrix * vec4(position,1.0); vec4 mv = modelViewMatrix * vec4(position,1.0); vView = -mv.xyz; vN = normalMatrix * normal; gl_Position = projectionMatrix * mv; }',
      fragmentShader: `uniform vec3 color; uniform sampler2D tDiffuse; varying vec4 vUv; varying vec3 vView; varying vec3 vN;
        void main(){
          float c = clamp(dot(normalize(vView), normalize(vN)), 0.0, 1.0);
          float f = 0.13 + 0.75 * pow(1.0 - c, 3.0);
          gl_FragColor = vec4(texture2DProj(tDiffuse, vUv).rgb * f, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    },
  });
  Object.assign(mirror.material, { transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
  mirror.rotation.x = -Math.PI / 2; mirror.position.y = 0.012; mirror.renderOrder = 1;
  base.add(mirror);
  const print = decal(29, 14, canvasTexture(2900, 1400, (g) => {
    g.fillStyle = g.strokeStyle = '#c9cdd0'; g.textAlign = 'center';
    const block = (x, y, a, b) => { g.font = '600 52px Archivo, sans-serif'; g.fillText(a, x, y); g.font = '400 42px Archivo, sans-serif'; g.fillText(b, x, y + 58); };
    block(750, 1250, 'PEM electrolyser', '2 H₂O + energy → 2 H₂ + O₂');
    block(2150, 1250, 'PEM fuel cell', '2 H₂ + O₂ → 2 H₂O + energy');
    block(1450, 1290, 'Gas storage', '30 mL each');
    g.lineWidth = 3; g.globalAlpha = 0.65;
    g.strokeRect(455, 395, 590, 610); g.strokeRect(1855, 395, 590, 610);
  }), { roughness: 0.3, metalness: 0.4, polygonOffset: false });
  print.rotation.x = -Math.PI / 2; print.position.y = 0.025; print.renderOrder = 2;
  base.add(print);
  const baseShade = contact(37, 21, 0, 0, BENCH); scene.add(baseShade);

  /* ---- solar module ---- */
  const solar = part('solar', V(0, 0, 0), V(-3.5, LIFT + 1, 0), 'Solar module', [-13.4, 8, 0]);
  const panel = new THREE.Group();
  panel.position.copy(PANEL_C);
  panel.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(V(0, 0, 1), V(Math.cos(TILT), Math.sin(TILT), 0), PANEL_N)); // x across, y up the slope, z out
  solar.add(panel);
  add(panel, box(11.6, 8.2, 0.5, 0.12), blackPlastic, 0, 0, -0.27);
  const cells = new THREE.MeshPhysicalMaterial({
    map: canvasTexture(1400, 1000, (g, w, h) => {
      g.fillStyle = '#07090d'; g.fillRect(0, 0, w, h);
      for (let k = 0; k < 4; k++) {
        const y = 28 + k * 240;
        const f = g.createLinearGradient(0, y, w, y + 224);
        f.addColorStop(0, '#0d1630'); f.addColorStop(0.5, '#13204a'); f.addColorStop(1, '#0b1329');
        g.fillStyle = f; g.fillRect(30, y, w - 60, 224);
        g.fillStyle = 'rgba(190,200,215,.32)';
        for (let x = 44; x < w - 40; x += 15) g.fillRect(x, y + 3, 1.6, 218);
        g.fillStyle = '#b9c0c6';
        for (const q of [60, 158]) g.fillRect(30, y + q, w - 60, 6);
      }
    }),
    roughness: 0.32, metalness: 0.35, clearcoat: 1, clearcoatRoughness: 0.04, envMapIntensity: 0.6,
  });
  add(panel, new THREE.PlaneGeometry(10.9, 7.5), cells, 0, 0, 0.005).castShadow = false;
  for (const [w, h, x, y] of [[11.6, 0.34, 0, 3.93], [11.6, 0.34, 0, -3.93], [0.34, 7.6, 5.63, 0], [0.34, 7.6, -5.63, 0]]) add(panel, box(w, h, 0.16, 0.05), blackPlastic, x, y, 0.04);
  // Folded acrylic bracket behind the module
  const bracket = add(solar, new THREE.ExtrudeGeometry(roundedRect(6.1, 8, 0.4), { depth: 0.22, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 2 }), gloss, -9.35, 3, 0);
  bracket.rotation.set(-Math.PI / 2, -1.18, -Math.PI / 2, 'YXZ');
  bracket.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(V(Math.cos(1.95), Math.sin(1.95), 0), V(0, 0, 1), V(Math.sin(1.95), -Math.cos(1.95), 0)));

  /* ---- lamp on an arc rail ---- */
  const rig = new THREE.Group();
  scene.add(rig);
  const onArc = (a, r = LAMP_R) => PANEL_C.clone().addScaledVector(PANEL_N, Math.cos(a) * r).addScaledVector(V(0, 0, 1), Math.sin(a) * r);
  const END = 1.24;
  const rail = new THREE.CatmullRomCurve3(Array.from({ length: 25 }, (_, k) => onArc(-END + (k / 24) * 2 * END, LAMP_R + 1.5)));
  add(rig, new THREE.TubeGeometry(rail, 90, 0.17, 14), steel);
  for (const a of [-END, END]) {
    const p = onArc(a, LAMP_R + 1.5);
    add(rig, cyl(0.2, 0.2, p.y - BENCH), steel, p.x, (p.y + BENCH) / 2, p.z);
    add(rig, cyl(1.5, 1.6, 0.45, 40), blackPlastic, p.x, BENCH + 0.23, p.z);
    add(rig, new THREE.SphereGeometry(0.32, 20, 14), blackPlastic, p.x, p.y, p.z);
    rig.add(contact(5, 5, p.x, p.z, BENCH));
  }
  const lamp = new THREE.Group();
  rig.add(lamp);
  const lathe = (pts, mat) => { const m = new THREE.Mesh(new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), 44).rotateX(Math.PI / 2), mat); m.castShadow = true; lamp.add(m); return m; };
  lathe([[0, -1.9], [0.75, -1.9], [0.9, -1.7], [0.95, -0.7], [1.55, 0.35], [1.68, 1.1], [1.62, 1.16]], plastic(0x202325, 0.36, { side: THREE.DoubleSide }));
  lathe([[0.3, -0.5], [0.95, -0.2], [1.45, 0.45], [1.6, 1.12]], metal(0xf0f0ec, 0.18)).material.side = THREE.DoubleSide;
  for (let k = 0; k < 5; k++) lathe([[0.95, -1.6 + k * 0.18], [1.12, -1.6 + k * 0.18], [1.12, -1.53 + k * 0.18], [0.95, -1.53 + k * 0.18]], blackPlastic);
  const bulbMat = new THREE.MeshBasicMaterial({ color: 0xfff1cf, toneMapped: false });
  const lens = add(lamp, new THREE.CircleGeometry(1.5, 40), bulbMat, 0, 0, 0.95);
  lens.castShadow = false;
  add(lamp, box(0.5, 0.9, 0.5), blackPlastic, 0, 0, -2.1);
  const grab = add(lamp, new THREE.SphereGeometry(2.6, 12, 10), new THREE.MeshBasicMaterial({ visible: false }));
  grab.castShadow = false;
  const beamMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { power: { value: 1 } },
    vertexShader: 'varying float d; varying vec3 n; varying vec3 e; void main(){ d = uv.y; vec4 m = modelViewMatrix*vec4(position,1.0); n = normalMatrix*normal; e = -m.xyz; gl_Position = projectionMatrix*m; }',
    fragmentShader: 'uniform float power; varying float d; varying vec3 n; varying vec3 e; void main(){ float s = pow(abs(dot(normalize(n), normalize(e))), 1.6); gl_FragColor = vec4(1.0,0.93,0.74, power*0.34*s*d*d); }',
  });
  const beam = add(lamp, new THREE.CylinderGeometry(1.5, 5, LAMP_R - 1, 48, 1, true).translate(0, -(LAMP_R - 1) / 2, 0).rotateX(-Math.PI / 2), beamMat, 0, 0, 1);
  beam.castShadow = beam.receiveShadow = false; beam.renderOrder = 8;
  const spot = new THREE.SpotLight(0xffe7bd, 0, 40, 0.42, 0.7, 1.2);
  scene.add(spot, spot.target);

  /* ---- PEM cells: clear end plates, bolts, collectors, gaskets, membrane ---- */
  const meshTex = canvasTexture(512, 512, (g) => {
    g.fillStyle = '#8f969a'; g.fillRect(0, 0, 512, 512);
    for (let y = 0; y < 18; y++) for (let x = 0; x < 13; x++) {
      const cx = x * 42 + (y % 2) * 21, cy = y * 30;
      g.fillStyle = '#2c3033'; g.beginPath(); g.ellipse(cx, cy, 15, 9, 0, 0, 7); g.fill();
      g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 2; g.beginPath(); g.ellipse(cx, cy + 1.5, 15, 9, 0, 0.2, 2.9); g.stroke();
    }
  });
  const collectorMat = new THREE.MeshStandardMaterial({ map: meshTex, metalness: 0.85, roughness: 0.38 });
  function cell(name, x, title, color, dir) {
    const g = part(name, V(x, 0.05, 0), V(0, LIFT, 0), title, name === 'electrolyser' ? [0, 0.1, 6.9] : [0, 7, 0]);
    const layers = [];
    const layer = (z, spread) => { const l = new THREE.Group(); l.position.set(0, 2.6, z); l.userData = { z, spread }; g.add(l); layers.push(l); return l; };
    for (const s of [-1, 1]) {
      const end = layer(s * 1.5, 3.1);
      const plate = add(end, box(5.1, 5.1, 1.05, 0.12), glass({ opacity: 0.05, edge: 0.5, shine: 0.35 }), 0, 0, 0, 4);
      plate.castShadow = true;
      add(end, box(3.7, 3.7, 0.42, 0.2), glass({ opacity: 0.025, edge: 0.35, shine: 0.25 }), 0, 0, -s * 0.28, 3); // machined pocket
      for (const [a, b] of [[-2.05, -2.05], [0, -2.05], [2.05, -2.05], [-2.05, 0], [2.05, 0], [-2.05, 2.05], [0, 2.05], [2.05, 2.05]]) {
        for (const [r, h, z, m] of [[0.27, 0.07, 0.56, steel], [0.2, 0.24, 0.7, steel], [0.1, 0.02, 0.825, rubber], [0.09, 1.1, 0, steel]]) add(end, cyl(r, r, h, h < 0.05 ? 6 : 20).rotateX(Math.PI / 2), m, a, b, s * z);
      }
      for (const [y, r] of [[1.15, 0.3], [-1.35, 0.3]]) { // hose barbs
        add(end, cyl(r + 0.12, r + 0.12, 0.3, 6).rotateX(Math.PI / 2), plastic(0xe9ebea, 0.35), dir * 1.05, y, s * 0.68);
        add(end, cyl(r * 0.72, r * 0.72, 0.8).rotateX(Math.PI / 2), plastic(0xe9ebea, 0.35), dir * 1.05, y, s * 1.1);
      }
      const flow = layer(s * 0.72, 5);
      add(flow, box(3.9, 3.9, 0.16, 0.05), metal(C.titanium, 0.36), 0, 0, s * 0.1);
      add(flow, new THREE.BoxGeometry(3.1, 3.1, 0.03), collectorMat, 0, 0, s * 0.19);
      for (let k = 0; k < 9; k++) add(flow, box(0.15, 3.1, 0.17, 0.03, 2), metal(0xa9b0b3, 0.3), -1.44 + k * 0.36, 0, -s * 0.07);
      add(flow, box(0.62, 1.0, 0.12, 0.03), metal(C.brass, 0.28), -dir * 1.2, 2.35, s * 0.1);
      const jack = add(flow, cyl(0.3, 0.3, 0.75), plastic((name === 'electrolyser') === (s < 0) ? 0xc02418 : 0x141617, 0.35), -dir * 1.2, 3.05, s * 0.1);
      add(jack, cyl(0.36, 0.36, 0.12), jack.material, 0, -0.32, 0);
      const ring = roundedRect(4.7, 4.7, 0.15);
      const hole = roundedRect(3.15, 3.15, 0.1); ring.holes.push(new THREE.Path(hole.getPoints(8).reverse()));
      add(layer(s * 0.36, 4), new THREE.ExtrudeGeometry(ring, { depth: 0.13, bevelEnabled: false }), plastic(C.silicone, 0.75), 0, 0, -0.065);
    }
    const mem = layer(0, 0);
    add(mem, new THREE.BoxGeometry(4.4, 4.4, 0.05), plastic(0xb98f52, 0.35, { transparent: true, opacity: 0.8 }));
    const active = plastic(0x17181b, 0.82, { emissive: 0xff8a1f, emissiveIntensity: 0 });
    for (const s of [-1, 1]) add(mem, new THREE.BoxGeometry(3.05, 3.05, 0.04), active, 0, 0, s * 0.045);
    const strip = decal(4.7, 0.92, canvasTexture(940, 184, (c, w, h) => {
      c.fillStyle = color; c.beginPath(); c.roundRect(0, 0, w, h, 26); c.fill();
      c.fillStyle = '#fff'; c.font = '600 84px Archivo, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(title, w / 2, h / 2 + 5);
    }));
    strip.rotation.x = -Math.PI / 2; strip.position.set(0, 2.565, 0); strip.renderOrder = 5;
    layers[3].add(strip);
    return { layers, active };
  }
  const ely = cell('electrolyser', -7, 'Electrolyser', '#1a62bd', 1);
  const fc = cell('fuelcell', 7, 'Fuel cell', '#c9301f', -1);

  /* ---- storage tanks: gas below, displaced water above ---- */
  const scale = canvasTexture(420, 800, (g, w, h) => {
    g.fillStyle = '#101315';
    for (let ml = 0; ml <= CAP; ml++) {
      const y = 40 + (ml / CAP) * (h - 80), big = ml % 10 === 0, mid = ml % 5 === 0;
      g.fillRect(40, y - 2.5, big ? 130 : mid ? 95 : 60, big ? 6 : 4);
      if (big) { g.font = '600 62px Archivo, sans-serif'; g.textBaseline = 'middle'; g.fillText(ml, 195, y); }
    }
    g.font = '500 46px Archivo, sans-serif'; g.fillText('mL', 300, 42);
  });
  const outer = roundedRect(3.7, 3.7, 0.35);
  outer.holes.push(new THREE.Path(roundedRect(3.24, 3.24, 0.18).getPoints(8).reverse()));
  const wallGeo = new THREE.ExtrudeGeometry(outer, { depth: TANK_H - 0.3, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 2, curveSegments: 8 }).rotateX(-Math.PI / 2);
  const fillGeo = new THREE.ExtrudeGeometry(roundedRect(TANK_IN, TANK_IN, 0.18), { depth: 1, bevelEnabled: false, curveSegments: 8 }).rotateX(-Math.PI / 2);
  const topGeo = new THREE.ShapeGeometry(roundedRect(TANK_IN, TANK_IN, 0.18), 8).rotateX(-Math.PI / 2);
  function tank(name, x, z, title, gasName, color) {
    const g = part(name, V(x, 0, z), V(0, LIFT + 1.8, 0), title, [0, TANK_H + 1.1, 0]);
    add(g, box(4, 0.3, 4, 0.1), glass({ opacity: 0.16, edge: 0.6 }), 0, 0.15, 0, 3);
    const w1 = add(g, wallGeo, glass({ opacity: 0.06, edge: 0.42, shine: 0.3, side: THREE.FrontSide }), 0, 0.3, 0, 7);
    w1.castShadow = true; // clear acrylic still throws a light shadow
    for (const a of [-1.66, 1.66]) for (const b of [-1.66, 1.66]) add(g, cyl(0.33, 0.33, TANK_H - 0.4, 20), glass({ opacity: 0.03, edge: 0.3, shine: 0.25, side: THREE.FrontSide }), a, TANK_H / 2 + 0.1, b, 6);
    add(g, box(3.24, 0.24, 3.24, 0.05), glass({ opacity: 0.2, edge: 0.6 }), 0, 3.65, 0, 5);
    add(g, cyl(0.42, 0.42, 5.4, 24), glass({ opacity: 0.06, edge: 0.5 }), 0, 3.3, 0, 3); // riser between the chambers
    const water = () => { const m = add(g, fillGeo, glass({ tint: 0x86aecb, opacity: 0.24, edge: 0.3, shine: 0.14, side: THREE.FrontSide }), 0, 0, 0, 2); return m; };
    const skin = () => add(g, topGeo, glass({ tint: 0xb4cfdf, opacity: 0.26, edge: 0.4, shine: 0.14 }), 0, 0, 0, 2);
    const lower = water(), upper = water(), s1 = skin(), s2 = skin();
    const marks = decal(1.5, CAP * MM * 800 / 720, scale); marks.position.set(-0.65, GAS_TOP - (CAP * MM) / 2, 1.9); marks.renderOrder = 9;
    const badge = decal(1.7, 0.72, canvasTexture(340, 144, (c) => {
      c.fillStyle = color; c.beginPath(); c.roundRect(0, 0, 340, 144, 24); c.fill();
      c.fillStyle = '#fff'; c.font = '600 92px Archivo, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(gasName, 170, 80);
    }));
    badge.position.set(0, 8.4, 1.9); badge.renderOrder = 9;
    g.add(marks, badge);
    for (const [y, side] of [[1.25, -1], [0.7, -1], [3.15, 1]]) add(g, cyl(0.26, 0.26, 0.6).rotateZ(Math.PI / 2), plastic(0xe9ebea, 0.35), side * 2.05, y, 0);
    const N = 46;
    const bubbles = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 14, 10), glass({ tint: 0xeef6fa, opacity: 0.35, edge: 0.6, shine: 1.1, side: THREE.FrontSide }), N);
    bubbles.frustumCulled = false; bubbles.renderOrder = 4;
    g.add(bubbles);
    const seeds = Array.from({ length: N }, (_, k) => ({ p: (k * 0.618) % 1, a: k * 2.4, r: 0.2 + ((k * 0.37) % 1) * 1, s: 0.045 + ((k * 0.71) % 1) ** 2 * 0.085, on: 0 }));
    return { lower, upper, s1, s2, bubbles, seeds };
  }
  const tanks = {
    h2: tank('h2tank', -2, 3.3, 'Hydrogen', 'H₂', '#1a62bd'),
    o2: tank('o2tank', 2, -3.3, 'Oxygen', 'O₂', '#c9301f'),
  };

  /* ---- fan on its folded upright ---- */
  const fan = part('fan', V(0, 0, 0), V(3, LIFT, 0), 'Fan', [14.4, 11.6, 0]);
  const upright = new THREE.Group();
  upright.position.set(12.3, 0.1, 0); upright.rotation.z = -0.36; // leans outward
  fan.add(upright);
  const plate = new THREE.Shape();
  plate.moveTo(-6.3, 0); plate.lineTo(6.3, 0); plate.lineTo(1.7, 8.2); plate.absarc(0, 7.9, 1.75, 0.3, Math.PI - 0.3); plate.lineTo(-6.3, 0);
  add(upright, new THREE.ExtrudeGeometry(plate, { depth: 0.26, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.05, bevelSegments: 3, curveSegments: 24 }).rotateY(Math.PI / 2), gloss);
  const crease = add(upright, cyl(0.36, 0.36, 12.6).rotateX(Math.PI / 2), gloss, -0.05, 0.02, 0); crease.scale.set(1, 0.8, 1);
  const alongX = (r1, r2, h, n) => cyl(r1, r2, h, n).rotateZ(-Math.PI / 2);
  add(upright, alongX(1.02, 1.02, 1.5, 44), metal(0xb9bec1, 0.32), -0.78, 7.8, 0);
  add(upright, alongX(0.95, 0.7, 0.14, 44), blackPlastic, -1.58, 7.8, 0);
  add(upright, alongX(0.1, 0.1, 2.2, 14), steel, 1, 7.8, 0);
  for (const z of [-0.5, 0.5]) add(upright, box(0.4, 0.1, 0.24, 0.02), metal(C.brass), -1.72, 7.8, z);
  const rotor = new THREE.Group(); rotor.position.set(1.7, 7.8, 0); upright.add(rotor);
  add(rotor, alongX(0.5, 0.42, 0.8, 32), blackPlastic);
  add(rotor, new THREE.SphereGeometry(0.42, 24, 14, 0, Math.PI * 2, 0, Math.PI / 2).rotateZ(-Math.PI / 2), blackPlastic, 0.4, 0, 0);
  // Two twisted blades
  const bladeGeo = new THREE.BoxGeometry(0.08, 4.5, 1, 1, 26, 6).translate(0, 2.55, 0);
  { const p = bladeGeo.attributes.position, q = V(0, 0, 0);
    for (let k = 0; k < p.count; k++) {
      q.fromBufferAttribute(p, k);
      const t = (q.y - 0.3) / 4.5, chord = 0.5 + 0.85 * Math.sin(Math.min(1, t * 1.35 + 0.12) * Math.PI * 0.62) * (1 - 0.75 * t ** 5), a = 0.75 - 0.5 * t;
      const z = q.z * chord * 1.25 + 0.18 * t, x = q.x * (1 - 0.6 * t) + 0.1 * (1 - 4 * q.z * q.z);
      p.setXYZ(k, x * Math.cos(a) + z * Math.sin(a), q.y, z * Math.cos(a) - x * Math.sin(a));
    }
    bladeGeo.computeVertexNormals(); }
  const bladeMat = new THREE.MeshPhysicalMaterial({ color: 0xf4f6f6, roughness: 0.25, clearcoat: 0.6, transparent: true, opacity: 0.93, side: THREE.DoubleSide });
  for (const a of [0, Math.PI]) { const m = add(rotor, bladeGeo, bladeMat); m.rotation.x = a; m.castShadow = true; }
  const blur = new THREE.Mesh(new THREE.CircleGeometry(4.8, 64).rotateY(Math.PI / 2), new THREE.MeshBasicMaterial({
    map: canvasTexture(256, 256, (g) => { const r = g.createRadialGradient(128, 128, 8, 128, 128, 126); r.addColorStop(0, 'rgba(235,240,240,.55)'); r.addColorStop(0.75, 'rgba(235,240,240,.4)'); r.addColorStop(0.97, 'rgba(255,255,255,.6)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 256, 256); }),
    transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide }));
  blur.position.copy(rotor.position); blur.renderOrder = 9; upright.add(blur);

  /* ---- bench instruments ---- */
  const screen = (w, h, pw, ph) => {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(pw, ph), new THREE.MeshBasicMaterial({ map: t, toneMapped: false }));
    let last = '';
    return { m, draw(key, f) { if (key === last) return; last = key; const g = c.getContext('2d'); g.fillStyle = '#0a0d0e'; g.fillRect(0, 0, w, h); f(g); t.needsUpdate = true; } };
  };
  const knobOn = (g, x, y, z, r = 0.75) => {
    const k = new THREE.Group(); k.position.set(x, y, z); g.add(k);
    add(k, cyl(r, r * 1.06, 0.7, 40).rotateX(Math.PI / 2), blackPlastic, 0, 0, 0.35);
    add(k, cyl(r * 0.82, r * 0.82, 0.06, 40).rotateX(Math.PI / 2), metal(0xb4babd, 0.35), 0, 0, 0.72);
    add(k, new THREE.BoxGeometry(0.08, r * 0.55, 0.03), plastic(0xffffff), 0, r * 0.48, 0.76);
    return k;
  };
  const post = (g, color, x, y, z) => { add(g, cyl(0.34, 0.34, 0.8).rotateX(Math.PI / 2), plastic(color, 0.35), x, y, z + 0.4); add(g, cyl(0.42, 0.42, 0.14, 6).rotateX(Math.PI / 2), steel, x, y, z + 0.07); };
  const ventTex = canvasTexture(512, 256, (g) => { g.fillStyle = '#cfd2d2'; g.fillRect(0, 0, 512, 256); g.fillStyle = '#4a4f52'; for (let k = 0; k < 11; k++) { g.beginPath(); g.roundRect(90 + k * 31, 60, 11, 136, 5); g.fill(); } });
  const words = (g, list, w, h, pw, ph, x, y, z, ink = '#e4e7e8') => { const d = decal(pw, ph, canvasTexture(w, h, (c) => { c.fillStyle = ink; c.textAlign = 'center'; for (const [t, a, b, s = 40, q = 500] of list) { c.font = `${q} ${s}px Archivo, sans-serif`; c.fillText(t, a, b); } })); d.position.set(x, y, z); g.add(d); };

  const supply = part('supply', V(-7.5, BENCH, -14.5), V(0, 0, -2), 'DC supply', [0, 9.4, 0]);
  add(supply, box(13, 7.6, 8, 0.25), plastic(0xcfd2d2, 0.55), 0, 4.1, 0);
  const vent = decal(6, 4, ventTex, { transparent: false, roughness: 0.55 }); vent.rotation.y = -Math.PI / 2; vent.position.set(-6.51, 4.2, 0); supply.add(vent);
  add(supply, box(12.5, 7.1, 0.3, 0.15), plastic(0x1d2022, 0.5), 0, 4.1, 4);
  for (const x of [-5.4, 5.4]) for (const z of [-3, 3]) add(supply, cyl(0.5, 0.55, 0.35), rubber, x, 0.17, z);
  const psu = screen(560, 380, 5.6, 3.8); psu.m.position.set(-2.6, 5.2, 4.17); supply.add(psu.m);
  const knobV = knobOn(supply, 2.6, 5.4, 4.15), knobA = knobOn(supply, 4.9, 5.4, 4.15);
  post(supply, 0x202325, -1.2, 1.7, 4.15); post(supply, 0xc02418, 1.2, 1.7, 4.15);
  add(supply, box(1, 0.7, 0.25, 0.08), plastic(0x2d8a4a, 0.4, { emissive: 0x1d8a3e, emissiveIntensity: 0.6 }), -5, 1.7, 4.2);
  words(supply, [['Voltage', 460, 122], ['Current', 690, 122], ['−', 80, 250, 70], ['+', 320, 250, 70]], 800, 330, 8, 3.3, 2, 3.4, 4.162);
  supply.add(contact(17, 12, 0, 0));

  const loadbox = part('loadbox', V(-8, BENCH, 13), V(0, 0, 2.5), 'Load box', [0, 5.6, -1]);
  const wedge = new THREE.Shape([[-3, 0], [3, 0], [3, 1.2], [-2.2, 4], [-3, 4]].map(([a, b]) => new THREE.Vector2(a, b)));
  add(loadbox, new THREE.ExtrudeGeometry(wedge, { depth: 9.4, bevelEnabled: true, bevelSize: 0.12, bevelThickness: 0.12, bevelSegments: 3 }).translate(0, 0, -4.7).rotateY(-Math.PI / 2), plastic(0x2a2e31, 0.5), 0, 0.15, 0);
  const face = new THREE.Group(); face.position.set(0, 2.88, 0.45); face.rotation.x = -(Math.PI / 2 - 0.494); loadbox.add(face);
  add(face, box(9, 5.5, 0.08, 0.04), plastic(0xdfe2e1, 0.5), 0, 0, 0);
  const meter = screen(500, 460, 5, 4.6); meter.m.position.set(-1.7, 0, 0.06); face.add(meter.m);
  const knobR = knobOn(face, 2.8, 0.75, 0.03, 0.95);
  post(face, 0xc02418, 2.2, -1.7, 0); post(face, 0x202325, 3.6, -1.7, 0);
  words(face, [['Load', 100, 40, 44, 600]], 200, 60, 2, 0.6, 2.8, 2.35, 0.05, '#15181a');
  loadbox.add(contact(14, 10, 0, 0.3));

  function drawInstruments(s, r) {
    if (supply.visible) {
      const on = s.exp !== 4 || !!s.run, v = r.cell.v, i = r.cell.i, red = r.overVolt, col = red ? '#ff4a35' : '#ff6a4d';
      psu.draw(`${v.toFixed(2)}${i.toFixed(3)}${on}${red}${s.dcVolts}`, (g) => {
        drawDigits(g, (on ? v : s.dcVolts).toFixed(2), 40, 36, 130, on ? col : '#7a3a30');
        drawDigits(g, i.toFixed(3), 40, 214, 130, on ? '#59d08a' : '#2f6146');
        g.fillStyle = '#c9ced0'; g.font = '600 62px Archivo, sans-serif'; g.fillText('V', 460, 150); g.fillText('A', 460, 330);
      });
    }
    if (loadbox.visible) meter.draw(`${r.v.toFixed(3)}${r.i.toFixed(3)}${r.ohm.toFixed(2)}`, (g) => {
      drawDigits(g, r.v.toFixed(3), 34, 26, 108, '#7fd4ff'); drawDigits(g, r.i.toFixed(3), 34, 168, 108, '#59d08a');
      const o = r.ohm; drawDigits(g, !Number.isFinite(o) ? ' OL' : o >= 100 ? o.toFixed(0) : o >= 10 ? o.toFixed(1) : o.toFixed(2), 34, 310, 108, '#ffc65c');
      g.fillStyle = '#c9ced0'; g.font = '600 54px Archivo, sans-serif'; g.fillText('V', 415, 122); g.fillText('A', 415, 264); g.fillText('Ω', 415, 406);
    });
  }

  /* ---- hoses and leads ---- */
  const links = [];
  const hoseMat = () => glass({ tint: 0xe3e6e5, opacity: 0.3, edge: 0.55, roughness: 0.2, shine: 0.4, side: THREE.FrontSide });
  function link(name, pts, kind, on, color) {
    const curve = new THREE.CatmullRomCurve3(pts.map((p) => V(...p)), false, 'centripetal');
    const g = new THREE.Group(), hose = kind === 'hose';
    const mat = hose ? hoseMat() : plastic(color, 0.45, { transparent: true });
    const m = new THREE.Mesh(new THREE.TubeGeometry(curve, 110, hose ? 0.3 : 0.115, 14), mat);
    m.castShadow = true; m.renderOrder = hose ? 5 : 0;
    const n = Math.max(4, Math.round(curve.getLength() / (hose ? 1.5 : 2.4)));
    const dots = new THREE.InstancedMesh(hose ? new THREE.CapsuleGeometry(0.13, 0.32, 5, 12) : new THREE.SphereGeometry(0.17, 12, 10),
      hose ? glass({ tint: 0xffffff, opacity: 0.55, edge: 0.4, shine: 0.8 }) : new THREE.MeshBasicMaterial({ color: C.current, toneMapped: false }), n);
    dots.frustumCulled = false; dots.renderOrder = hose ? 4 : 0;
    g.add(m, dots);
    if (!hose) for (const t of [0, 1]) { // banana plugs
      const p = curve.getPointAt(t), d = curve.getTangentAt(t), plug = add(g, cyl(0.22, 0.26, 1.1), plastic(color, 0.4, { transparent: true }), 0, 0, 0);
      plug.castShadow = true;
      plug.position.copy(p).addScaledVector(d, t ? -0.3 : 0.3); plug.quaternion.setFromUnitVectors(V(0, 1, 0), t ? d : d.clone().negate());
    }
    scene.add(g);
    links.push({ name, g, on, hose, dots, n, phase: 0, mats: g.children.filter((c) => c !== dots).map((c) => [c.material, c.material.opacity]), pts: curve.getSpacedPoints(300), tan: Array.from({ length: 301 }, (_, k) => curve.getTangentAt(k / 300)) });
  }
  const RED = 0xb5231a, BLACK = 0x1a1c1e;
  const cellOn = (s, r) => (r.cell.i > 0.002 ? 0.04 + 0.2 * Math.min(1, r.cell.i / 1.2) : 0), fcOn = (s, r) => (r.fc.i > 0.002 ? 0.05 + 0.2 * Math.min(1, r.fc.i / 1.2) : 0), sunOn = (s, r) => (r.solar.i > 0.002 ? 0.05 + 0.5 * r.solar.i : 0);
  const hide = -1, viaDc = (s, r) => (s.exp === 2 || s.exp === 5 || s.source === 'solar' ? hide : cellOn(s, r)), viaSun = (s, r) => (s.exp === 1 && s.source === 'solar' ? cellOn(s, r) : hide);
  const toBox2 = (s, r) => (s.exp === 2 ? sunOn(s, r) : hide), toBox5 = (s, r) => (s.exp === 5 && s.fcLoad === 'box' ? fcOn(s, r) : hide), toFan = (s, r) => (s.exp === 5 && s.fcLoad === 'box' ? hide : fcOn(s, r));
  link('H2 out', [[-5.95, 3.8, 2.7], [-5.9, 3.8, 3.5], [-5.4, 2.8, 3.95], [-4.9, 1.6, 3.6], [-4.3, 1.25, 3.3]], 'hose', cellOn);
  link('H2 water', [[-4.3, 0.7, 3.3], [-4.9, 0.6, 3.5], [-5.6, 0.8, 3.9], [-5.95, 1.3, 2.7]], 'hose', () => 0);
  link('O2 out', [[-5.95, 3.8, -2.7], [-5.9, 3.9, -3.7], [-4.6, 3.2, -4.4], [-2, 1.7, -4], [-0.3, 1.25, -3.3]], 'hose', cellOn);
  link('O2 water', [[-0.3, 0.7, -3.3], [-2, 0.55, -3.7], [-4.7, 0.7, -4.1], [-5.95, 1.3, -2.7]], 'hose', () => 0);
  link('H2 feed', [[0.3, 3.15, 3.3], [1.6, 3.2, 3.7], [4, 3.7, 4.4], [5.6, 4, 3.8], [5.95, 3.8, 2.7]], 'hose', fcOn);
  link('O2 feed', [[4.3, 3.15, -3.3], [4.9, 3.2, -3.6], [5.6, 3.8, -4], [5.95, 3.8, -2.7]], 'hose', fcOn);
  link('dc+', [[-6.3, -0.35, -9.4], [-6.3, -0.4, -8.2], [-6.9, 1.5, -6.4], [-8, 7.2, -3.2], [-8.2, 7.2, -1.1], [-8.2, 6.1, -0.82]], 'wire', viaDc, RED);
  link('dc-', [[-8.2, 6.1, 0.82], [-8.25, 7.7, 0.5], [-8.9, 7.7, -2.8], [-9, 1.7, -6.4], [-8.7, -0.4, -8.2], [-8.7, -0.35, -9.4]], 'wire', viaDc, BLACK);
  link('sun+', [[-10.2, 1.2, -1.6], [-9.6, 1.6, -2.4], [-9.5, 5, -2.6], [-8.8, 7.1, -1.6], [-8.2, 6.1, -0.82]], 'wire', viaSun, RED);
  link('sun-', [[-8.2, 6.1, 0.82], [-8.8, 7.1, 1.4], [-9.5, 5, 2.4], [-9.6, 1.6, 2.2], [-10.2, 1.2, 1.6]], 'wire', viaSun, BLACK);
  link('sun box+', [[-10.2, 1.2, -1.6], [-9.7, 1, 0], [-9.8, -0.6, 5], [-9, -0.9, 8.4], [-3.6, -0.8, 11.4], [-4.2, 1.5, 15.6], [-5.8, 0.8, 15.1]], 'wire', toBox2, RED);
  link('sun box-', [[-4.4, 0.8, 15.1], [-3, 1.3, 15.4], [-2.6, -0.9, 11.4], [-8.4, -0.9, 7.6], [-9.3, 0.5, 4.2], [-9.5, 0.9, 2], [-10.2, 1.2, 1.6]], 'wire', toBox2, BLACK);
  link('box5+', [[8.2, 6.1, -0.82], [9.4, 7.3, -0.4], [10.4, 5, 3], [10.8, -0.5, 8], [9.9, -0.5, 12.4], [9.2, 1.5, 15.6], [8.2, 0.8, 15.1]], 'wire', toBox5, RED);
  link('box5-', [[9.6, 0.8, 15.1], [10.9, 1.3, 15.2], [11.6, -0.6, 11.6], [11.4, -0.5, 7], [10.6, 4.6, 3.4], [9.2, 7, 1.4], [8.2, 6.1, 0.82]], 'wire', toBox5, BLACK);
  link('fan+', [[8.2, 6.1, -0.82], [9, 7.3, -1.3], [10.8, 5.6, -2], [12, 6.2, -1.3], [13.2, 7.95, -0.5]], 'wire', toFan, RED);
  link('fan-', [[13.2, 7.95, 0.5], [12, 6.2, 1.3], [10.8, 5.4, 2], [9, 7.2, 1.4], [8.2, 6.1, 0.82]], 'wire', toFan, BLACK);

  const live = { explode: 0, spin: 0, supply: 1, loadbox: 0, rig: 0 };
  const toward = (k, on, dt) => { live[k] += ((on ? 1 : 0) - live[k]) * Math.min(1, dt * 7); if (Math.abs(live[k] - (on ? 1 : 0)) < 0.004) live[k] = on ? 1 : 0; };
  const X = V(0, 1, 0);

  function update(dt, sim, r, opts) {
    const s = sim.state, moving = s.running ? dt : 0;
    live.explode += (opts.explode - live.explode) * Math.min(1, dt * 7);
    const e = live.explode < 0.001 ? 0 : live.explode;

    const lit = s.exp === 2 || (s.exp === 1 && s.source === 'solar'), alone = opts.isolate;
    parts.loadbox.home.x = s.exp === 5 ? 6 : -8;
    toward('supply', !lit && s.exp !== 5 && !alone, dt);
    toward('loadbox', !alone && (s.exp === 2 || (s.exp === 5 && s.fcLoad === 'box')), dt);
    toward('rig', lit && !alone, dt);
    const lift = alone && alone !== 'base' ? 0 : e; // a cell taken apart alone stays on the base
    for (const p of Object.values(parts)) p.group.position.copy(p.home).addScaledVector(p.away, lift);
    for (const l of [...ely.layers, ...fc.layers]) l.position.z = l.userData.z * (1 + e * l.userData.spread);
    // Instruments slide in and out as the experiment changes
    supply.visible = live.supply > 0.01; supply.scale.setScalar(Math.max(0.01, live.supply)); supply.position.z -= (1 - live.supply) * 9;
    loadbox.visible = live.loadbox > 0.01; loadbox.scale.setScalar(Math.max(0.01, live.loadbox)); loadbox.position.z += (1 - live.loadbox) * 9;
    rig.visible = live.rig > 0.01;
    baseShade.material.opacity = 1 - 0.35 * lift;

    // Lamp
    const a = (s.angle * Math.PI) / 180, away = parts.solar.away;
    lamp.position.copy(onArc(a)); lamp.lookAt(PANEL_C);
    rig.position.copy(away).multiplyScalar(lift).add(V(-(1 - live.rig) * 16, 0, 0));
    spot.position.copy(lamp.position).add(rig.position); spot.target.position.copy(PANEL_C).add(rig.position);
    spot.intensity = 900 * s.brightness * live.rig * (alone ? 0 : 1);
    beamMat.uniforms.power.value = s.brightness;
    bulbMat.color.setRGB(1, 0.94, 0.8).multiplyScalar(0.25 + 0.75 * s.brightness);

    drawInstruments(s, r);
    knobV.rotation.z = 2.3 - s.dcVolts * 2; knobA.rotation.z = -1.1; knobR.rotation.z = 2.3 - s.load * 4.6;
    ely.active.emissive.setHex(r.overVolt ? 0xff2a10 : 0xff8a1f);
    ely.active.emissiveIntensity = r.overVolt ? 1.1 : Math.min(0.06, r.cell.i * 0.06);
    fc.active.emissiveIntensity = Math.min(0.06, r.fc.i * 0.05);

    // Tanks: gas pushes water into the upper chamber
    const act = Math.min(1, r.rH2 / 9);
    for (const [k, share] of [['h2', 1], ['o2', 0.5]]) {
      const q = tanks[k], h = s[k] * MM, level = GAS_TOP - h, up = UPPER_FLOOR + 0.3 + h;
      q.lower.position.y = 0.32; q.lower.scale.y = Math.max(0.001, level - 0.32); q.s1.position.y = level;
      q.upper.position.y = UPPER_FLOOR; q.upper.scale.y = 0.3 + h; q.s2.position.y = up;
      const full = s[k] >= CAP - 1e-6, from = full ? UPPER_FLOOR : 0.7, to = full ? up : level;
      const want = r.rH2 > 0.01 ? Math.ceil(act * share * q.seeds.length) : 0;
      q.seeds.forEach((b, n) => {
        const next = b.p + (moving * (0.5 + b.s * 5)) / Math.max(0.35, (to - from) / 3);
        if (next >= 1) b.on = n < want ? 1 : 0; else if (!b.on && n < want) b.on = 1;
        b.p = next % 1;
        const w = b.a + b.p * 4, spread = b.r * Math.min(1, 0.25 + b.p * 1.6);
        tmp.position.set(-0.8 * (1 - Math.min(1, b.p * 2.2)) + Math.cos(w) * spread, from + (to - from) * b.p, Math.sin(w) * spread);
        tmp.quaternion.identity(); tmp.scale.setScalar(b.on ? b.s * (0.75 + b.p * 0.5) : 0.0001); tmp.scale.y *= 0.86;
        tmp.updateMatrix(); q.bubbles.setMatrixAt(n, tmp.matrix);
      });
      q.bubbles.instanceMatrix.needsUpdate = true;
    }

    // Fan spins up and coasts down
    live.spin += ((r.fanOn && s.running ? 1 : 0) - live.spin) * Math.min(1, dt * 1.6);
    if (s.running) rotor.rotation.x += dt * 24 * live.spin;
    bladeMat.opacity = 0.93 - 0.55 * live.spin; blur.material.opacity = 0.75 * live.spin;

    // Hoses and leads fade as the kit comes apart
    const fade = alone ? 0 : 1 - Math.min(1, e * 9);
    for (const l of links) {
      const flow = l.on(s, r);
      l.g.visible = flow !== hide && fade > 0.02 && (l.name.startsWith('dc') ? live.supply > 0.97 : l.name.includes('box') ? live.loadbox > 0.97 : true);
      if (!l.g.visible) continue;
      for (const [m, o] of l.mats) m.opacity = o * fade;
      l.phase = (l.phase + moving * flow) % 1;
      l.dots.visible = flow > 0 && fade > 0.9 && (l.hose || opts.flow);
      if (!l.dots.visible) continue;
      for (let k = 0; k < l.n; k++) {
        const at = Math.floor(((k / l.n + l.phase) % 1) * 300);
        tmp.position.copy(l.pts[at]); tmp.quaternion.setFromUnitVectors(X, l.tan[at]); tmp.scale.setScalar(1);
        tmp.updateMatrix(); l.dots.setMatrixAt(k, tmp.matrix);
      }
      l.dots.instanceMatrix.needsUpdate = true;
    }
    for (const t of labels) { t.visible = t.parent.visible; t.element.classList.toggle('off', !opts.labels); }
  }

  const FOCUS = { base: [0, -0.6, 0, 34], solar: [-12.7, 3.6, 0, 15], fan: [13.6, 5.4, 0, 15], h2tank: [0, 4.6, 0, 11], o2tank: [0, 4.6, 0, 11], electrolyser: [0, 2.7, 0, 9], fuelcell: [0, 2.7, 0, 9], supply: [0, 4.2, 3, 16], loadbox: [0, 2.6, 0, 13] };
  function focusOf(name, explode) {
    const p = parts[name], [x, y, z, size] = FOCUS[name];
    return { at: p.home.clone().addScaledVector(p.away, explode).add(V(x, y, z)), size: size * (1 + (name === 'electrolyser' || name === 'fuelcell' ? explode : 0)) };
  }
  return {
    scene, parts, update, focusOf, targets: Object.values(parts).map((p) => p.group), lampTarget: grab,
    lampPlane: { centre: () => PANEL_C.clone().add(rig.position), n: PANEL_N, side: V(0, 0, 1) },
    setMirror(on) { mirror.visible = on; },
    // Jump straight to the resting state, for seeking in the tour
    settle(sim, r, opts) { for (let k = 0; k < 50; k++) update(1 / 30, sim, r, opts); },
  };
}
