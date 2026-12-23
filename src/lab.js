// The kit, modeled on photos and dimensions of the real J101. 1 unit = 1 cm.
// Everything that moves is driven by the readings.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import { C } from './colors.js';
import { CAP } from './sim.js';
import { metal, plastic, glass, canvasTexture, decal, roundedRect, slab, drawDigits } from './studio.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const BENCH = -3.2; // top of the platform is y = 0; it stands 3.2 cm above the bench
// Exploded positions, measured from two screenshots of the original at full explode:
// tiles slide out with everything fixed to them, equipment lifts, clips drop.
const HOVER = 1.4; // raises the whole set a little so the clips clear the bench
const SLIDE = [5.5, 4.7], LIFT = HOVER + 2.1, DROP = HOVER - 2.2;
const TANK_IN = 3.2, MM = 1 / (TANK_IN * TANK_IN); // cm of height per mL
const GAS_TOP = 3.5, UPPER_FLOOR = 3.85, TANK_H = 9.4;
const TILT = (50 * Math.PI) / 180; // solar module leans back 50 degrees
const PANEL_N = V(-Math.sin(TILT), Math.cos(TILT), 0);
const PANEL_C = V(-16.4, 3.2, -10.1); // set back so the leads have a clear path in front of it
const PANEL_W = 8.2, PANEL_H = 7.6;
const LAMP_R = 11.5, RAIL_R = 13;
// Where the parts stand on the platform, measured from the original simulator
const SPOT = { ely: [-8, -3.2], fc: [-5.05, 10.45], h2: [-3.9, 3.05], o2: [-11.6, 5.55], fan: [8.75, -0.4] };
const POCKET = [5.3, 4.6, 0.25]; // width, depth, recess
const CELL = 0.88; // the cells are scaled to fit their pockets

export function createLab() {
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
  scene.add(key, new THREE.HemisphereLight(0x000000, 0xc4ceda, 1.5)); // soft light from below, for the ribs underneath
  const bench = new THREE.Mesh(new THREE.PlaneGeometry(240, 240), new THREE.ShadowMaterial({ opacity: 0.3 }));
  bench.rotation.x = -Math.PI / 2; bench.position.y = BENCH; bench.receiveShadow = true;
  const grid = new THREE.GridHelper(240, 24, 0x8f9aa6, 0x8f9aa6);
  grid.position.y = BENCH - 0.01; grid.material.transparent = true; grid.material.opacity = 0.28; grid.material.depthWrite = false;
  scene.add(bench, grid);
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

  /* ---- base: four ribbed tiles clipped together, as in the original simulator ---- */
  const shell = new THREE.MeshPhysicalMaterial({ color: 0xc9ced5, roughness: 0.46, clearcoat: 0.3, clearcoatRoughness: 0.3, envMapIntensity: 0.62 });
  const shade = plastic(0xb4bcc5, 0.6), gapMat = plastic(0x4b545e, 0.8), clipMat = plastic(0x23282e, 0.45), cream = plastic(0xe9ead0, 0.5), alu = metal(0xc9ced2, 0.3);
  const layer = (name, x, y, z) => { const g = part(name, V(0, 0, 0), V(x, y, z)); g.userData.part = 'base'; return g; };
  const TW = 20, TD = 15, WALL = 2, T = 0.45;
  const rectPath = (x, z, w, d) => new THREE.Path([[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => new THREE.Vector2(x + (a * w) / 2, -z + (b * d) / 2)));
  const pockets = [SPOT.ely, SPOT.fc, SPOT.h2, SPOT.o2], baseParts = [];
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const g = layer(`tile${sx}${sz}`, sx * SLIDE[0], HOVER, sz * SLIDE[1]), cx = (sx * TW) / 2, cz = (sz * TD) / 2, w = TW - 0.13, d = TD - 0.13;
    baseParts.push(g);
    const top = roundedRect(w, d, 0.12), at = new THREE.Shape(top.getPoints(6).map((q) => new THREE.Vector2(q.x + cx, q.y - cz)));
    const mine = pockets.filter(([x, z]) => Math.sign(x) === sx && Math.sign(z) === sz);
    for (const [x, z] of mine) at.holes.push(rectPath(x, z, POCKET[0], POCKET[1]));
    if (sx > 0) { at.holes.push(rectPath(10.35, cz, 13.9, 0.8)); for (const x of [2.8, 17.9]) at.holes.push(new THREE.Path().absarc(x, -cz, 0.17, 0, Math.PI * 2)); }
    add(g, slab(at, 0.32, 0.03), shell);
    for (const [x, z] of mine) { // recessed pocket: a floor with a dark joint around it
      add(g, new THREE.BoxGeometry(POCKET[0] + 0.3, 0.12, POCKET[1] + 0.3), gapMat, x, -POCKET[2] - 0.13, z);
      add(g, new THREE.BoxGeometry(POCKET[0] + 0.4, 0.06, POCKET[1] + 0.4), shade, x, -POCKET[2] - 0.22, z);
      add(g, box(POCKET[0] - 0.16, 0.16, POCKET[1] - 0.16, 0.04, 2), shell, x, -POCKET[2] - 0.08, z);
    }
    // Side walls, then ribs at the thirds and across the middle
    for (const e of [-1, 1]) {
      add(g, box(T, WALL - 0.04, d, 0.06, 2), shell, cx + e * (w / 2 - T / 2), -WALL / 2 - 0.02, cz);
      add(g, box(w, WALL - 0.04, T, 0.06, 2), shell, cx, -WALL / 2 - 0.02, cz + e * (d / 2 - T / 2));
      add(g, new THREE.BoxGeometry(0.32, 1.55, d - 2 * T), shade, cx + e * (TW / 6), -1.08, cz);
    }
    if (sx < 0) add(g, new THREE.BoxGeometry(w - 2 * T, 1.45, 0.32), shade, cx, -1.03, cz);
    else for (const e of [-1, 1]) add(g, new THREE.BoxGeometry(18.3, 1.45, 0.3), shade, 10.4, -1.03, cz + e * 0.72); // pair of ribs carrying the rail
    // Alignment tabs on the inner edges: front-left and back-right carry the side pair,
    // back-left and front-right the middle ones
    if (sx !== sz) add(g, box(0.62, 0.55, 1.4, 0.06, 2), shell, -sx * 0.12, -1.3, sz * 7.5);
    else for (const x of [5, 15]) add(g, box(1.4, 0.55, 0.62, 0.06, 2), shell, sx * x, -1.3, -sz * 0.12);
    // Cream side pad, one per tile
    const pad = layer(`pad${sx}${sz}`, sx * SLIDE[0], HOVER, sz * SLIDE[1]); baseParts.push(pad);
    if (sx === sz) add(pad, box(0.55, 1, 4.45, 0.08), cream, sx * 20.25, -1.02, sx > 0 ? 6.2 : -7.5);
    else add(pad, box(4.45, 1, 0.55, 0.08), cream, sx < 0 ? -6.4 : 8.7, -1.02, sz * 15.25);
    // Feet at the two outer corners
    const foot = layer(`foot${sx}${sz}`, sx * SLIDE[0], HOVER, sz * SLIDE[1]); baseParts.push(foot);
    for (const x of [0.62, 19.35]) {
      add(foot, box(1.16, 1.5, 1.42, 0.06, 2), shell, sx * x, -2.3, sz * 14.24);
      add(foot, box(1.08, 0.18, 1.34, 0.04, 2), rubber, sx * x, BENCH + 0.09, sz * 14.24);
    }
    if (sx > 0) { // aluminium rail with its two screws
      const rail = layer(`rail${sz}`, SLIDE[0], HOVER, sz * SLIDE[1]), pins = layer(`pins${sz}`, SLIDE[0], HOVER, sz * SLIDE[1]); baseParts.push(rail, pins);
      add(rail, new THREE.BoxGeometry(13.8, 0.1, 0.72), alu, 10.35, -0.42, cz);
      for (const e of [-1, 1]) add(rail, new THREE.BoxGeometry(13.8, 0.34, 0.09), alu, 10.35, -0.25, cz + e * 0.32);
      for (const x of [2.8, 17.9]) {
        add(rail, cyl(0.53, 0.53, 0.9), shade, x, -0.8, cz); // boss under the plate
        add(pins, cyl(0.2, 0.2, 0.07, 24), steel, x, 0.02, cz); add(pins, cyl(0.085, 0.085, 0.03, 6), blackPlastic, x, 0.06, cz); add(pins, cyl(0.09, 0.09, 1, 12), steel, x, -0.5, cz);
      }
    }
  }
  // Clips that lock neighbouring tiles together, two halves across each joint
  const clips = layer('clips', 0, DROP, 0); baseParts.push(clips);
  const clip = (x, z, turned) => {
    const g = new THREE.Group(); g.position.set(x, 0, z); if (turned) g.rotation.y = Math.PI / 2; clips.add(g);
    for (const e of [-1, 1]) {
      add(g, box(1.15, 0.7, 2, 0.08), clipMat, e * 1.13, -1.72, 0);
      add(g, box(1.24, 0.5, 1.4, 0.06), shade, e * 1.13, -1.3, 0);
      add(g, new THREE.BoxGeometry(1.2, 0.03, 0.06), steel, e * 1.13, -2.08, 0.62);
    }
    add(g, box(1.7, 0.16, 0.7, 0.04), steel, 0, -1.55, 0);
  };
  for (const z of [11.25, 3.75, -3.75, -11.25]) clip(0, z, false);
  for (const x of [-10, 10]) clip(x, 0, true);
  const joints = [[39.6, 0.12], [0.12, 29.6]].map(([w, d]) => add(clips, new THREE.BoxGeometry(w, 0.05, d), gapMat, 0, -0.3, 0)); // dark lines between closed tiles
  // Invisible anchor that carries the label
  const base = part('base', V(0, 0, 0), V(SLIDE[0], HOVER, SLIDE[1]), 'Base', [14, -0.4, 16.4]);
  const baseShade = contact(48, 38, 0, 0, BENCH); scene.add(baseShade);

  /* ---- solar module ---- */
  const solar = part('solar', V(0, 0, 0), V(0, LIFT, 0), 'Solar module', [-19, 7.6, -10.1]);
  const panel = new THREE.Group();
  panel.position.copy(PANEL_C);
  panel.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(V(0, 0, 1), V(Math.cos(TILT), Math.sin(TILT), 0), PANEL_N)); // x across, y up the slope, z out
  solar.add(panel);
  add(panel, box(PANEL_W, PANEL_H, 0.5, 0.12), blackPlastic, 0, 0, -0.27);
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
  add(panel, new THREE.PlaneGeometry(PANEL_W - 0.7, PANEL_H - 0.7), cells, 0, 0, 0.005).castShadow = false;
  for (const [w, h, x, y] of [[PANEL_W, 0.34, 0, PANEL_H / 2 - 0.17], [PANEL_W, 0.34, 0, 0.17 - PANEL_H / 2], [0.34, PANEL_H - 0.6, PANEL_W / 2 - 0.17, 0], [0.34, PANEL_H - 0.6, 0.17 - PANEL_W / 2, 0]]) add(panel, box(w, h, 0.16, 0.05), blackPlastic, x, y, 0.04);
  // Wedge-shaped stand with a closed back, as in the original
  const wedgeShape = new THREE.Shape([[-2.25, 0.08], [2.85, 0.08], [2.85, 5.75], [2.5, 5.75]].map(([a, b]) => new THREE.Vector2(a, b)));
  add(solar, new THREE.ExtrudeGeometry(wedgeShape, { depth: PANEL_W - 0.7, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.05, bevelSegments: 2 }).translate(0, 0, 0.35 - PANEL_W / 2), plastic(0x3d454f, 0.5), PANEL_C.x, 0, PANEL_C.z);
  add(solar, box(6, 0.16, PANEL_W + 0.1, 0.05), shell, PANEL_C.x + 0.2, 0.08, PANEL_C.z);
  for (const [z, c] of [[1.2, 0xc02418], [-1.2, 0x141617]]) add(solar, cyl(0.28, 0.28, 0.5).rotateZ(Math.PI / 2), plastic(c, 0.35), PANEL_C.x + 3.1, 1, PANEL_C.z + z);

  /* ---- lamp on an arc rail ---- */
  const rig = new THREE.Group();
  scene.add(rig);
  const onArc = (a, r = LAMP_R) => PANEL_C.clone().addScaledVector(PANEL_N, Math.cos(a) * r).addScaledVector(V(0, 0, 1), Math.sin(a) * r);
  const END = 0.95;
  const rail = new THREE.CatmullRomCurve3(Array.from({ length: 25 }, (_, k) => onArc(-END + (k / 24) * 2 * END, RAIL_R)));
  add(rig, new THREE.TubeGeometry(rail, 90, 0.17, 14), steel);
  for (const a of [-END, END]) {
    const p = onArc(a, RAIL_R);
    add(rig, cyl(0.2, 0.2, p.y - BENCH), steel, p.x, (p.y + BENCH) / 2, p.z);
    add(rig, cyl(1, 1.1, 0.4, 40), blackPlastic, p.x, BENCH + 0.23, p.z);
    add(rig, new THREE.SphereGeometry(0.32, 20, 14), blackPlastic, p.x, p.y, p.z);
    rig.add(contact(3.6, 3.6, p.x, p.z, BENCH));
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
  add(lamp, box(0.5, 0.9, 0.7), blackPlastic, 0, 0, -1.75);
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
  function cell(name, [x, z0], title, color, dir) {
    const g = part(name, V(x, -0.2, z0), V(0, LIFT, 0), title, [0, name === 'electrolyser' ? 10.6 : 7.4, 0]);
    g.rotation.y = Math.PI / 2; g.scale.setScalar(CELL); // hydrogen side faces right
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
      const jack = add(flow, cyl(0.3, 0.3, 0.75), plastic(s < 0 ? 0xc02418 : 0x141617, 0.35), -dir * 1.2, 3.05, s * 0.1);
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
  const ely = cell('electrolyser', SPOT.ely, 'Electrolyser', '#1a62bd', -1);
  const fc = cell('fuelcell', SPOT.fc, 'Fuel cell', '#c9301f', 1);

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
  const TANK_PORTS = [[-0.6, 1.25, -1], [0.6, 0.7, -1], [1.1, 3.1, 1]]; // gas in, water back, gas out
  function tank(name, [x, z], title, gasName, color) {
    const g = part(name, V(x, -0.22, z), V(0, LIFT, 0), title, name === 'h2tank' ? [3.2, 9.4, 0] : [-3.4, 0.3, 4.6]);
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
    for (const [px, y, side] of TANK_PORTS) add(g, cyl(0.26, 0.26, 0.6).rotateX(Math.PI / 2), plastic(0xdfe2e3, 0.35), px, y, side * 2.05);
    const N = 46;
    const bubbles = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 14, 10), glass({ tint: 0xeef6fa, opacity: 0.35, edge: 0.6, shine: 1.1, side: THREE.FrontSide }), N);
    bubbles.frustumCulled = false; bubbles.renderOrder = 4;
    g.add(bubbles);
    const seeds = Array.from({ length: N }, (_, k) => ({ p: (k * 0.618) % 1, a: k * 2.4, r: 0.2 + ((k * 0.37) % 1) * 1, s: 0.045 + ((k * 0.71) % 1) ** 2 * 0.085, on: 0 }));
    return { lower, upper, s1, s2, bubbles, seeds };
  }
  const tanks = {
    h2: tank('h2tank', SPOT.h2, 'Hydrogen', 'H₂', '#1a62bd'),
    o2: tank('o2tank', SPOT.o2, 'Oxygen', 'O₂', '#c9301f'),
  };

  /* ---- fan on its small stand ---- */
  const HUB = 4.3;
  const fan = part('fan', V(SPOT.fan[0], 0, SPOT.fan[1]), V(0, LIFT, 0), 'Fan', [0, 8.2, 0]);
  add(fan, box(3.6, 0.3, 3.05, 0.08), plastic(0xd9dcdc, 0.5), 0, 0.17, 0);
  add(fan, box(3.68, 0.12, 3.13, 0.05), blackPlastic, 0, 0.06, 0);
  add(fan, box(0.28, HUB + 0.5, 1.2, 0.08), blackPlastic, 1.6, (HUB + 0.5) / 2 + 0.2, 0);
  add(fan, box(1.1, 0.28, 1.2, 0.08), blackPlastic, 1.1, 0.42, 0);
  const alongX = (r1, r2, h, n) => cyl(r1, r2, h, n).rotateZ(-Math.PI / 2);
  add(fan, alongX(0.86, 0.86, 2.1, 44), plastic(0x23282d, 0.35), 0.55, HUB, 0);
  add(fan, alongX(0.9, 0.9, 0.3, 44), metal(0xb9bec1, 0.3), -0.45, HUB, 0);
  add(fan, alongX(0.09, 0.09, 1.2, 14), steel, -0.95, HUB, 0);
  for (const z of [-0.4, 0.4]) add(fan, box(0.5, 0.1, 0.22, 0.02), metal(C.brass), 2.05, HUB, z);
  const rotor = new THREE.Group(); rotor.position.set(-1.35, HUB, 0); rotor.scale.setScalar(0.62); rotor.rotation.y = Math.PI; fan.add(rotor);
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
  blur.position.copy(rotor.position); blur.scale.setScalar(0.62); blur.renderOrder = 9; fan.add(blur);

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

  const supply = part('supply', V(-31, BENCH, 2), V(-5.5, 0, 0), 'DC supply', [0, 9.4, 0]);
  supply.rotation.y = 0.72;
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

  const loadbox = part('loadbox', V(-15.5, BENCH, 23), V(0, 0, 3), 'Load box', [0, 5.6, -1]);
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
      const on = s.exp !== 4 || !!s.run, v = r.out.v, i = r.out.i, red = r.overVolt, off = s.f.tripped || s.f.burst, note = off ? 'OFF' : r.limited ? 'LIMIT' : '', col = red ? '#ff4a35' : '#ff6a4d';
      psu.draw(`${v.toFixed(2)}${i.toFixed(3)}${on}${red}${s.dcVolts}${note}`, (g) => {
        drawDigits(g, (on ? v : s.dcVolts).toFixed(2), 40, 36, 130, on ? col : '#7a3a30');
        drawDigits(g, i.toFixed(3), 40, 214, 130, on ? '#59d08a' : '#2f6146');
        g.fillStyle = '#c9ced0'; g.font = '600 62px Archivo, sans-serif'; g.fillText('V', 460, 150); g.fillText('A', 460, 330);
        if (note) { g.fillStyle = '#ff4a35'; g.font = '600 44px Archivo, sans-serif'; g.fillText(note, 418, 214); }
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
  // Share of the lift that each point of a hose or lead takes. Leads to an instrument on the
  // bench stay put at that end, so they stretch between the two instead of coming loose.
  const share = (name) => ({ 'dc+': (t) => t, 'dc-': (t) => 1 - t, 'sun box+': (t) => 1 - t, 'sun box-': (t) => t, 'box5+': (t) => 1 - t, 'box5-': (t) => t }[name]);
  const soft = (t) => { const x = Math.min(1, Math.max(0, (t - 0.12) / 0.76)); return x * x * (3 - 2 * x); };
  function rest(name, mesh) {
    const f = share(name), w = (t) => (f ? soft(f(t)) : 1), pos = mesh.geometry.attributes.position, ring = pos.count / 111;
    return { w, fixed: !f, y: Float32Array.from({ length: pos.count }, (_, k) => pos.getY(k)), at: Float32Array.from({ length: pos.count }, (_, k) => w(Math.floor(k / ring) / 110)), mesh, now: 0, end: name.startsWith('dc') ? V(-5.5, 0, 0) : name.includes('box') ? V(0, 0, 3) : V(0, 0, 0), x: Float32Array.from({ length: pos.count }, (_, k) => pos.getX(k)), z: Float32Array.from({ length: pos.count }, (_, k) => pos.getZ(k)) };
  }
  // Moves a hose or lead to match the parts at explode amount e
  function stretch(l, e) {
    const q = l.follow, up = LIFT * e;
    if (q.fixed) { l.g.position.y = up; return; }
    if (Math.abs(q.now - e) < 1e-4) return;
    q.now = e;
    const pos = q.mesh.geometry.attributes.position;
    for (let k = 0; k < pos.count; k++) pos.setXYZ(k, q.x[k] + q.end.x * e * (1 - q.at[k]), q.y[k] + up * q.at[k], q.z[k] + q.end.z * e * (1 - q.at[k]));
    pos.needsUpdate = true;
    for (const c of l.g.children) if (c.userData.end !== undefined) { const w = q.w(c.userData.end); c.position.copy(c.userData.at).add(V(q.end.x * e * (1 - w), up * w, q.end.z * e * (1 - w))); }
  }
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
      plug.position.copy(p).addScaledVector(d, t ? -0.3 : 0.3); plug.userData.end = t; plug.userData.at = plug.position.clone(); plug.quaternion.setFromUnitVectors(V(0, 1, 0), t ? d : d.clone().negate());
    }
    scene.add(g);
    links.push({ name, g, on, hose, dots, n, phase: 0, follow: rest(name, m, curve), pts: curve.getSpacedPoints(300), tan: Array.from({ length: 301 }, (_, k) => curve.getTangentAt(k / 300)) });
  }
  const RED = 0xb5231a, BLACK = 0x1a1c1e;
  const cellOn = (s, r) => (r.cell.i > 0.002 ? 0.04 + 0.2 * Math.min(1, r.cell.i / 1.2) : 0), fcOn = (s, r) => (r.fc.i > 0.002 ? 0.05 + 0.2 * Math.min(1, r.fc.i / 1.2) : 0), sunOn = (s, r) => (r.solar.i > 0.002 ? 0.05 + 0.5 * r.solar.i : 0);
  const hide = -1, viaDc = (s, r) => (s.exp === 2 || s.exp === 5 || s.source === 'solar' ? hide : r.out.i > 0.002 ? 0.04 + 0.2 * Math.min(2, r.out.i / 1.2) : 0), viaSun = (s, r) => (s.exp === 1 && s.source === 'solar' ? (r.out.i > 0.002 ? 0.04 + 0.2 * r.out.i : 0) : hide);
  const toBox2 = (s, r) => (s.exp === 2 ? sunOn(s, r) : hide), toBox5 = (s, r) => (s.exp === 5 && s.fcLoad === 'box' ? fcOn(s, r) : hide), toFan = (s, r) => (s.exp === 5 && s.fcLoad === 'box' ? hide : fcOn(s, r));
  // World position of a point on a part, so hoses and leads always meet their ports
  const on = (name, x, y, z, home) => { const { group: g } = parts[name], q = V(x, y, z).multiplyScalar(name === 'electrolyser' || name === 'fuelcell' ? CELL : 1).applyEuler(g.rotation).add(home ?? parts[name].home); return [q.x, q.y, q.z]; };
  const off = ([x, y, z], dx = 0, dy = 0, dz = 0) => [x + dx, y + dy, z + dz];
  const BOX2 = -15.5, BOX5 = -3;
  const gasPort = (n, s) => on(n, n === 'fuelcell' ? 1.05 : -1.05, 3.75, s * 2.55), waterPort = (n, s) => on(n, -1.05, 1.25, s * 2.55), jack = (n, s) => on(n, n === 'fuelcell' ? -1.2 : 1.2, 5.95, s * 0.82);
  const tankPort = (n, k) => { const [px, y, s] = TANK_PORTS[k]; return on(n, px, y, s * 2.3); };
  const E = 'electrolyser', FC = 'fuelcell';
  { const a = gasPort(E, 1), b = tankPort('h2tank', 0); link('H2 out', [a, off(a, 0.9), [-4.7, 2.7, -1.6], off(b, 0, 0.1, -0.9), b], 'hose', cellOn); }
  { const a = tankPort('h2tank', 1), b = waterPort(E, 1); link('H2 water', [a, off(a, 0.1, 0, -1), [-4, 0.6, -1.9], off(b, 0.8, -0.1), b], 'hose', () => 0); }
  { const a = gasPort(E, -1), b = tankPort('o2tank', 0); link('O2 out', [a, off(a, -0.9), [-12, 2.8, -1.1], off(b, 0, 0.1, -1.1), b], 'hose', cellOn); }
  { const a = tankPort('o2tank', 1), b = waterPort(E, -1); link('O2 water', [a, off(a, 0, 0, -1.2), [-11, 0.6, -1.2], off(b, -0.8, -0.1), b], 'hose', () => 0); }
  { const a = tankPort('h2tank', 2), b = gasPort(FC, 1); link('H2 feed', [a, off(a, 0.4, 0, 0.9), [-0.9, 3.1, 7.6], [-1.1, 3.2, 9.2], off(b, 0.8), b], 'hose', fcOn); }
  { const a = tankPort('o2tank', 2), b = gasPort(FC, -1); link('O2 feed', [a, off(a, 0.1, -0.2, 1), [-9.4, 2.7, 9.4], off(b, -0.9), b], 'hose', fcOn); }
  const sup = (x, y, z) => on('supply', x, y, z), box2 = (x, y, z) => on('loadbox', x, y, z, V(BOX2, BENCH, 23)), box5 = (x, y, z) => on('loadbox', x, y, z, V(BOX5, BENCH, 23));
  // The supply leads run through the open strip between the solar module and the oxygen tank
  { const a = sup(1.2, 1.7, 5.1), b = jack(E, -1); link('dc+', [a, off(a, 1.4, -0.6, 1.2), [-23.4, -1.5, 3.6], [-21, 0.3, 2.4], [-17.2, 0.3, 0.4], [-14, 0.5, -1.7], [-12.7, 3.4, -2.8], [-11, 6.3, -3.1], off(b, -0.4, 1.8, 0.2), b], 'wire', viaDc, RED); }
  { const a = sup(-1.2, 1.7, 5.1), b = jack(E, 1); link('dc-', [b, off(b, -0.3, 2.3, 0.7), [-10.8, 6.9, -2.2], [-12.9, 4.2, -2], [-14.3, 0.5, -0.7], [-17.2, 0.3, 1.5], [-21, 0.3, 3.6], [-23.4, -1.5, 4.8], off(a, 1.4, -0.7, 1.4), a], 'wire', viaDc, BLACK); }
  const TX = PANEL_C.x + 3.35, cell1 = [TX, 1, PANEL_C.z + 1.2], cell2 = [TX, 1, PANEL_C.z - 1.2];
  { const b = jack(E, -1); link('sun+', [cell1, off(cell1, 1.1, 0.1, 0.2), [-10.6, 3.2, -7.6], off(b, -0.3, 1.6, -0.9), b], 'wire', viaSun, RED); }
  { const b = jack(E, 1); link('sun-', [b, off(b, 0.4, 1.7, -0.9), [-8.2, 3.2, -9.2], off(cell2, 1.6, 0.1, 0), cell2], 'wire', viaSun, BLACK); }
  { const a = box2(2.2, 1.9, 2.4), b = box2(3.6, 1.9, 2.4);
    link('sun box+', [cell1, off(cell1, 0.8, -0.5, 0.9), [-12.3, 0.25, -4.6], [-15.6, 0.25, 0.4], [-16.6, 0.3, 9], [-16.4, 0.5, 14.4], [-16, -1.2, 16.9], [-10.6, -2.6, 18.6], [-9.4, -1.6, 24], off(a, 0.9, 1.2, 0.8), a], 'wire', toBox2, RED);
    link('sun box-', [b, off(b, 1.2, 0.9, 0.5), [-8.6, -1.6, 24], [-9.8, -2.6, 18], [-15.2, -1.2, 16.9], [-15.6, 0.5, 14.4], [-15.6, 0.3, 9], [-14.7, 0.25, 1.1], [-11.4, 0.25, -4.4], off(cell2, 1.3, -0.5, 1), cell2], 'wire', toBox2, BLACK); }
  { const a = jack(FC, -1), b = jack(FC, 1), p = box5(2.2, 1.9, 2.4), q = box5(3.6, 1.9, 2.4);
    link('box5+', [a, off(a, 0.2, 1.5, 0.7), [-3.4, 3.6, 14.4], [-0.6, -0.4, 16.6], [3, -2.6, 19], [3.6, -1.4, 24], off(p, 0.9, 1.2, 0.8), p], 'wire', toBox5, RED);
    link('box5-', [q, off(q, 1.2, 0.9, 0.5), [4.6, -1.4, 24], [4.2, -2.6, 18.6], [0.6, -0.4, 16.2], [-2.2, 3.4, 14], off(b, 0.3, 1.5, 0.6), b], 'wire', toBox5, BLACK);
    const f1 = on('fan', 2.4, HUB, -0.4), f2 = on('fan', 2.4, HUB, 0.4);
    link('fan+', [a, off(a, 0.5, 1.5, 0.7), [-1.6, 2.6, 12.4], [1.6, 0.5, 10.6], [5, 0.45, 7.4], [8, 0.45, 4.4], [11.6, 0.5, 1], [12.4, 2.2, -1.2], off(f1, 0.6, -0.1), f1], 'wire', toFan, RED);
    link('fan-', [f2, off(f2, 0.8, -0.1, 0.1), [12.9, 2, -0.2], [12.1, 0.5, 1.9], [8.4, 0.45, 5.4], [5.4, 0.45, 8.4], [2, 0.5, 11.6], [-1.4, 2.4, 13.2], off(b, 0.4, 1.5, 0.6), b], 'wire', toFan, BLACK); }

  /* ---- faults ---- */
  // A steel wire across the two sockets of whatever is being shorted
  const wireAcross = (name, a, b, out) => {
    const p = V(...a).add(V(...out)), q = V(...b).add(V(...out)), mid = p.clone().lerp(q, 0.5).addScaledVector(V(...out), 1.2).add(V(0, 0.5, 0));
    const g = new THREE.Group();
    add(g, new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(...a), p, mid, q, V(...b)]), 40, 0.12, 10), new THREE.MeshStandardMaterial({ color: 0xc9cdd0, metalness: 1, roughness: 0.28, emissive: 0xff4a12, emissiveIntensity: 0 }));
    g.visible = false; scene.add(g); scene.updateMatrixWorld(true); parts[name].group.attach(g); return g;
  };
  const low = (p) => [p[0], p[1] - 0.45, p[2] + 0.2];
  const wires = { electrolyser: wireAcross(E, low(jack(E, -1)), low(jack(E, 1)), [0, 0, 0.5]), fuelcell: wireAcross(FC, low(jack(FC, -1)), low(jack(FC, 1)), [0, 0, 0.5]), solar: wireAcross('solar', off(cell1, -0.3), off(cell2, -0.3), [0.5, 0.2, 0]) };
  const target = (s) => (s.exp === 2 ? 'solar' : s.exp === 5 ? FC : E);
  const byName = Object.fromEntries(links.map((l) => [l.name, l])), loose = byName['H2 feed'], pivot = V(...gasPort(FC, 1));
  const paint = (l, c) => l.g.traverse((o) => { if (o.isMesh && !o.isInstancedMesh) o.material.color.setHex(c); });
  const seen = { swap: false, burst: false, char: '' };
  const whole = parts.h2tank.group.children.filter((o) => !o.isCSS2DObject).slice(1); // all of the tank but its foot
  const charred = (c, x) => c.layers.forEach((l, k) => { if (k !== 6) return; l.children[0].material.color.setHex(x ? 0x2a1b10 : 0xb98f52); });
  function showFaults(s, dt) {
    const f = s.f, k = f.short ? target(s) : '';
    for (const [n, g] of Object.entries(wires)) { g.visible = n === k; if (g.visible) { const m = g.children[0].material; m.emissiveIntensity += (Math.min(1, f.limit / 6) * 0.9 - m.emissiveIntensity) * Math.min(1, dt * 3); } }
    if (f.swap !== seen.swap) { seen.swap = f.swap; paint(byName['dc+'], f.swap ? BLACK : RED); paint(byName['dc-'], f.swap ? RED : BLACK); }
    for (const n of ['dc+', 'dc-']) byName[n].g.traverse((o) => { if (o.material?.emissive && !o.isInstancedMesh) { o.material.emissive.setHex(0xff3208); o.material.emissiveIntensity = Math.max(0, Math.min(1, (f.limit - 3) / 5)) * 0.25; } });
    // The loose hose swings away from the tank around its other end
    const turn = f.burst ? 0.5 : f.leak ? 0.3 : 0; loose.g.rotation.y += (turn - loose.g.rotation.y) * Math.min(1, dt * 8);
    const p = pivot.clone().applyAxisAngle(X, loose.g.rotation.y); loose.g.position.x = pivot.x - p.x; loose.g.position.z = pivot.z - p.z;
    if (f.burst !== seen.burst) { seen.burst = f.burst; for (const o of whole) o.visible = !f.burst; }
    const ch = `${f.deadCell}${f.deadFc}`; if (ch !== seen.char) { seen.char = ch; charred(ely, f.deadCell); charred(fc, f.deadFc); }
  }
  // World position where something happens
  const local = { leak: () => ['h2tank', V(1.1, 3.1, 2.6)], tank: () => ['h2tank', V(0, 3.4, 0)], electrolyser: () => [E, V(0, 5.4, 0)], fuelcell: () => [FC, V(0, 5.4, 0)], supply: () => ['supply', V(0, 7.6, 3)] };
  const placeOf = (what, s) => { if (what === 'short') { const g = wires[target(s)]; g.updateWorldMatrix(true, false); const q = g.children[0].geometry.attributes.position, m = Math.floor(q.count / 2); return V(q.getX(m), q.getY(m), q.getZ(m)).applyMatrix4(g.matrixWorld); } const [n, p] = local[what](); parts[n].group.updateWorldMatrix(true, false); return p.applyMatrix4(parts[n].group.matrixWorld); };

  const live = { explode: 0, spin: 0, supply: 1, loadbox: 0, rig: 0 };
  const toward = (k, on, dt) => { live[k] += ((on ? 1 : 0) - live[k]) * Math.min(1, dt * 7); if (Math.abs(live[k] - (on ? 1 : 0)) < 0.004) live[k] = on ? 1 : 0; };
  const X = V(0, 1, 0);

  function update(dt, sim, r, opts) {
    const s = sim.state, moving = s.running ? dt : 0;
    live.explode += (opts.explode - live.explode) * Math.min(1, dt * 7);
    const e = live.explode < 0.001 ? 0 : live.explode;

    const lit = s.exp === 2 || (s.exp === 1 && s.source === 'solar'), alone = opts.isolate;
    parts.loadbox.home.x = s.exp === 5 ? BOX5 : BOX2;
    toward('supply', !lit && s.exp !== 5 && !alone, dt);
    toward('loadbox', !alone && (s.exp === 2 || (s.exp === 5 && s.fcLoad === 'box')), dt);
    toward('rig', lit && !alone, dt);
    const lift = alone && alone !== 'base' ? 0 : e; // a cell taken apart alone stays on the base
    for (const p of Object.values(parts)) p.group.position.copy(p.home).addScaledVector(p.away, lift);
    for (const l of [...ely.layers, ...fc.layers]) l.position.z = l.userData.z * (1 + (alone && alone !== 'base' ? e : 0) * l.userData.spread); // cells open only in their own view
    // Instruments slide in and out as the experiment changes
    supply.visible = live.supply > 0.01; supply.scale.setScalar(Math.max(0.01, live.supply)); supply.position.x -= (1 - live.supply) * 9;
    loadbox.visible = live.loadbox > 0.01; loadbox.scale.setScalar(Math.max(0.01, live.loadbox)); loadbox.position.z += (1 - live.loadbox) * 9;
    rig.visible = live.rig > 0.01;
    for (const j of joints) j.visible = lift < 0.02;
    baseShade.material.opacity = 1 - 0.8 * lift;

    // Lamp
    const a = (s.angle * Math.PI) / 180, away = parts.solar.away;
    lamp.position.copy(onArc(a)); lamp.lookAt(PANEL_C);
    rig.position.copy(away).multiplyScalar(lift).add(V(-(1 - live.rig) * 16, 0, 0));
    spot.position.copy(lamp.position).add(rig.position); spot.target.position.copy(PANEL_C).add(rig.position);
    spot.intensity = 900 * s.brightness * live.rig * (alone ? 0 : 1);
    beamMat.uniforms.power.value = s.brightness;
    bulbMat.color.setRGB(1, 0.94, 0.8).multiplyScalar(0.25 + 0.75 * s.brightness);

    drawInstruments(s, r);
    showFaults(s, dt);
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
        tmp.position.set(-0.4 * (1 - b.p) + Math.cos(w) * spread, from + (to - from) * b.p, -0.9 * (1 - Math.min(1, b.p * 2.2)) + Math.sin(w) * spread);
        tmp.quaternion.identity(); tmp.scale.setScalar(b.on ? b.s * (0.75 + b.p * 0.5) : 0.0001); tmp.scale.y *= 0.86;
        tmp.updateMatrix(); q.bubbles.setMatrixAt(n, tmp.matrix);
      });
      q.bubbles.instanceMatrix.needsUpdate = true;
    }

    // Fan spins up and coasts down
    live.spin += ((r.fanOn && s.running ? 1 : 0) - live.spin) * Math.min(1, dt * 1.6);
    if (s.running) rotor.rotation.x += dt * 24 * live.spin;
    bladeMat.opacity = 0.93 - 0.55 * live.spin; blur.material.opacity = 0.75 * live.spin;

    // Hoses and leads stay connected as the kit comes apart
    const fade = alone ? 0 : 1;
    for (const l of links) {
      const flow = l.on(s, r);
      l.g.visible = flow !== hide && fade > 0.02 && (l.name.startsWith('dc') ? live.supply > 0.97 : l.name.includes('box') ? live.loadbox > 0.97 : true);
      if (!l.g.visible) continue;
      stretch(l, lift);
      l.phase = (l.phase + moving * flow) % 1;
      l.dots.visible = flow > 0 && fade > 0.9 && (l.hose || opts.flow);
      if (!l.dots.visible) continue;
      for (let k = 0; k < l.n; k++) {
        const at = Math.floor(((k / l.n + l.phase) % 1) * 300);
        tmp.position.copy(l.pts[at]); if (!l.follow.fixed) { const w = l.follow.w(at / 300); tmp.position.addScaledVector(l.follow.end, lift * (1 - w)); tmp.position.y += LIFT * lift * w; } tmp.quaternion.setFromUnitVectors(X, l.tan[at]); tmp.scale.setScalar(1);
        tmp.updateMatrix(); l.dots.setMatrixAt(k, tmp.matrix);
      }
      l.dots.instanceMatrix.needsUpdate = true;
    }
    for (const t of labels) { t.visible = t.parent.visible; t.element.classList.toggle('off', !opts.labels); }
  }

  const FOCUS = { base: [0, -1, 0, 44], solar: [-16.4, 3.2, -10.1, 14], fan: [0, 3.2, 0, 10], h2tank: [0, 4.6, 0, 11], o2tank: [0, 4.6, 0, 11], electrolyser: [0, 2.4, 0, 9], fuelcell: [0, 2.4, 0, 9], supply: [0, 4.2, 0, 17], loadbox: [0, 2.6, 0, 13] };
  function focusOf(name, explode) {
    const p = parts[name], [x, y, z, size] = FOCUS[name];
    return { at: p.home.clone().addScaledVector(p.away, explode).add(V(x, y, z)), size: size * (1 + (name === 'electrolyser' || name === 'fuelcell' ? explode : 0)) };
  }
  return {
    scene, parts, links, update, placeOf,
    // Where a tour callout attaches: a part, one layer of a cell ('fuelcell/2'), the lamp, or the scene itself
    anchor: (p) => { if (p.lamp) return lamp; const [name, k] = (p.on ?? '').split('/'); return k ? { electrolyser: ely, fuelcell: fc }[name].layers[+k] : parts[name]?.group ?? scene; }, focusOf, targets: Object.values(parts).map((p) => p.group), lampTarget: grab,
    lampPlane: { centre: () => PANEL_C.clone().add(rig.position), n: PANEL_N, side: V(0, 0, 1) },
    setShadows(on) { key.castShadow = on; },
    // Jump straight to the resting state, for seeking in the tour
    settle(sim, r, opts) { for (let k = 0; k < 50; k++) update(1 / 30, sim, r, opts); },
  };
}
