// Inside the cell. Electrolyser: 2 H2O -> O2 + 4 H+ + 4 e-, then 4 H+ + 4 e- -> 2 H2.
// The fuel cell is the same reaction played backwards.
import * as THREE from 'three';
import { CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import { C } from './colors.js';
import { glass, metal } from './studio.js';

const clamp = (x) => Math.min(1, Math.max(0, x));
const span = (p, a, b) => { const x = clamp((p - a) / (b - a)); return x * x * (3 - 2 * x); };
const lerp = (a, b, t) => a + (b - a) * t;
const EVENTS = 9;
let seed = 7;
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

export function createMicro() {
  const scene = new THREE.Scene(), o = new THREE.Object3D();
  const key = new THREE.DirectionalLight(0xffffff, 2.6); key.position.set(-5, 9, 12);
  const rim = new THREE.DirectionalLight(0x9cc4ff, 1.6); rim.position.set(8, 3, -9);
  scene.add(key, rim);

  const membrane = new THREE.Mesh(new THREE.BoxGeometry(3, 9, 5), glass({ tint: 0xd9a75c, opacity: 0.3, edge: 0.35, shine: 0.7, roughness: 0.25, side: THREE.FrontSide }));
  membrane.renderOrder = 5;
  scene.add(membrane);

  // Porous electrodes: carbon grains dotted with platinum
  const carbon = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 3), new THREE.MeshStandardMaterial({ color: 0x3b4045, roughness: 0.62, metalness: 0.15 }), 560);
  const platinum = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), metal(0xe6eaec, 0.18), 560);
  for (let n = 0; n < 560; n++) {
    const side = n % 2 ? 1 : -1, r = 0.17 + rnd() * 0.2, x = side * (1.68 + rnd() * 0.75), y = -4.4 + rnd() * 8.8, z = -2.4 + rnd() * 4.8;
    o.position.set(x, y, z); o.scale.setScalar(r); o.updateMatrix(); carbon.setMatrixAt(n, o.matrix);
    const a = rnd() * 6.28, b = rnd() * 1.3;
    o.position.set(x + side * Math.cos(b) * r * 0.95, y + Math.sin(b) * Math.sin(a) * r, z + Math.abs(Math.sin(b) * Math.cos(a)) * r); o.scale.setScalar(0.045 + rnd() * 0.035); o.updateMatrix(); platinum.setMatrixAt(n, o.matrix);
  }
  scene.add(carbon, platinum);

  const wire = new THREE.CatmullRomCurve3([[-2.05, 4.2, 0], [-2.05, 5.6, 0], [-1.2, 6.3, 0], [1.2, 6.3, 0], [2.05, 5.6, 0], [2.05, 4.2, 0]].map((p) => new THREE.Vector3(...p)), false, 'centripetal');
  scene.add(new THREE.Mesh(new THREE.TubeGeometry(wire, 70, 0.12, 14), metal(0xc07f45, 0.28)));

  const balls = (r, color, n, glow = 0) => {
    const m = new THREE.InstancedMesh(new THREE.SphereGeometry(r, 28, 20), new THREE.MeshPhysicalMaterial({ color, emissive: color, emissiveIntensity: glow, roughness: 0.28, clearcoat: 0.7, clearcoatRoughness: 0.2 }), n);
    m.frustumCulled = false; scene.add(m); return m;
  };
  const oxygen = balls(0.36, 0xc92a1c, EVENTS * 2);
  const hydrogen = balls(0.23, 0xf0f3f5, EVENTS * 4, 0.05);
  const electron = balls(0.1, C.current, EVENTS * 4, 1.4);

  const tags = [];
  const TEXT = [ // electrolyser text, fuel cell text, position
    ['Water in, oxygen out', 'Oxygen in, water out', -5.6, 4.9], ['Anode (+)', 'Cathode (+)', -4.3, -5.1], ['Membrane', 'Membrane', 0, -5.1],
    ['Cathode (−)', 'Anode (−)', 4.5, -5.1], ['Hydrogen out', 'Hydrogen in', 5.4, 4.9], ['Electrons', 'Electrons', 0, 7.3],
  ];
  for (const [a, b, x, y] of TEXT) {
    const el = document.createElement('span'); el.className = 'tag fixed'; el.textContent = a;
    const l = new CSS2DObject(el); l.position.set(x, y, 0); scene.add(l); tags.push([el, a, b]);
  }
  let mode = false;
  function setFuelCell(on) { if (on === mode) return; mode = on; for (const [el, a, b] of tags) el.textContent = on ? b : a; }

  const events = Array.from({ length: EVENTS }, (_, k) => ({ p: k / EVENTS, y: -3.4 + ((k * 0.618) % 1) * 6.4, z: -0.6 + ((k * 0.381) % 1) * 2.8, spin: k * 1.7 }));
  const put = (mesh, n, x, y, z, s = 1) => { o.position.set(x, y, z); o.scale.setScalar(Math.max(0.0001, s)); o.updateMatrix(); mesh.setMatrixAt(n, o.matrix); };
  let time = 0;

  function update(dt, current, running) {
    const step = running ? dt : 0;
    time += step;
    const rate = current > 0.002 ? 0.03 + 0.14 * Math.min(1, current / 1.3) : 0;
    events.forEach((ev, n) => {
      ev.p += step * rate * (mode ? -1 : 1);
      if (ev.p >= 1 || ev.p < 0) { ev.p -= Math.floor(ev.p); ev.y = -3.4 + (((ev.y + 3.4) / 6.4 + 0.618) % 1) * 6.4; ev.z = -0.6 + (((ev.z + 0.6) / 2.8 + 0.381) % 1) * 2.8; }
      const { p, y, z, spin } = ev;
      const born = span(p, 0, 0.06), arrive = span(p, 0, 0.24), split = span(p, 0.26, 0.34);
      const cross = span(p, 0.34, 0.62), join = span(p, 0.62, 0.7), leaveO = span(p, 0.4, 0.95), leaveH = span(p, 0.72, 1);
      const goneO = 1 - span(p, 0.88, 0.95), goneH = 1 - span(p, 0.94, 1), wob = Math.sin(time * 1.6 + spin) * 0.12;
      for (let w = 0; w < 2; w++) {
        const dir = w ? 1 : -1, wx = lerp(-7.4 - w * 0.5, -2.85, arrive), wy = y + dir * 0.66 + wob * (1 - split);
        put(oxygen, n * 2 + w, lerp(wx, -3, split) - leaveO * 4.2, lerp(wy, y + dir * 0.3, split) + leaveO * 3.2, z, born * goneO);
        for (let h = 0; h < 2; h++) {
          const id = n * 4 + w * 2 + h, hd = h ? 1 : -1, bend = spin + time * 0.5 * (1 - split) + hd * 0.91;
          const lane = y + (w * 2 + h - 1.5) * 0.5;
          const mx = lerp(lerp(wx + Math.cos(bend) * 0.42, -1.7, split), 2.6, cross);
          const my = lerp(wy + Math.sin(bend) * 0.42, lane, split) + (cross > 0 && cross < 1 ? Math.sin(cross * 12 + id) * 0.14 : 0);
          put(hydrogen, id, lerp(mx, 2.95, join) + leaveH * 4.2, lerp(my, y + dir * 0.75 + hd * 0.18, join) + leaveH * 2.6, z, born * goneH * (cross > 0 && cross < 1 ? 0.8 : 1));
          const q = clamp((p - 0.3 - (w * 2 + h) * 0.012) / 0.34);
          const pt = q < 0.25 ? { x: -2.05, y: lerp(y, 4.2, q / 0.25), z: lerp(2.6, 0, q / 0.25) } : q < 0.75 ? wire.getPoint((q - 0.25) / 0.5) : { x: 2.05, y: lerp(4.2, y, (q - 0.75) / 0.25), z: lerp(0, 2.6, (q - 0.75) / 0.25) };
          put(electron, id, pt.x, pt.y, pt.z + 0.16, q > 0 && q < 1 ? 1.2 : 0);
        }
      }
    });
    for (const m of [oxygen, hydrogen, electron]) m.instanceMatrix.needsUpdate = true;
  }
  return { scene, update, setFuelCell };
}
