// Inside the electrolyser: 2 H2O -> O2 + 4 H+ + 4 e-, then 4 H+ + 4 e- -> 2 H2.
import * as THREE from 'three';
import { CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import { C } from './colors.js';

const clamp = (x) => Math.min(1, Math.max(0, x));
const span = (p, a, b) => { const x = clamp((p - a) / (b - a)); return x * x * (3 - 2 * x); };
const EVENTS = 9;

export function createMicro() {
  const scene = new THREE.Scene();
  const key = new THREE.DirectionalLight(0xffffff, 2.2);
  key.position.set(4, 9, 12);
  scene.add(key, new THREE.HemisphereLight(0xe6fff6, 0x2a5a4c, 1.4));

  const box = (w, h, d, mat, x, y, z) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    scene.add(m);
    return m;
  };
  const membrane = new THREE.MeshStandardMaterial({ color: C.membrane, transparent: true, opacity: 0.42, roughness: 0.4, depthWrite: false });
  box(3, 9, 5, membrane, 0, 0, 0).renderOrder = 3;

  // Porous electrodes, drawn as packed grains
  const grain = new THREE.IcosahedronGeometry(0.36, 1);
  const o = new THREE.Object3D();
  for (const [side, tint] of [[-1, C.o2], [1, C.h2]]) {
    const mat = new THREE.MeshStandardMaterial({ color: new THREE.Color(0x46534f).lerp(new THREE.Color(tint), 0.35), roughness: 0.55, metalness: 0.4 });
    const m = new THREE.InstancedMesh(grain, mat, 15 * 7);
    let n = 0;
    for (let y = 0; y < 15; y++) for (let z = 0; z < 7; z++) {
      o.position.set(side * (1.78 + ((y * 7 + z * 3) % 5) * 0.05), -4.2 + y * 0.6, -2.1 + z * 0.7 + (y % 2) * 0.2);
      o.rotation.set(y, z, y + z);
      o.updateMatrix();
      m.setMatrixAt(n++, o.matrix);
    }
    scene.add(m);
  }

  // Outside wire that carries the electrons
  const wire = new THREE.CatmullRomCurve3([[-1.9, 4.3, 0], [-1.9, 5.6, 0], [-1.1, 6.3, 0], [1.1, 6.3, 0], [1.9, 5.6, 0], [1.9, 4.3, 0]].map((p) => new THREE.Vector3(...p)), false, 'centripetal');
  scene.add(new THREE.Mesh(new THREE.TubeGeometry(wire, 60, 0.13, 12), new THREE.MeshStandardMaterial({ color: 0xb9854a, metalness: 0.7, roughness: 0.35 })));

  const balls = (r, color, n, bright = 0.25) => {
    const m = new THREE.InstancedMesh(new THREE.SphereGeometry(r, 20, 14), new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: bright, roughness: 0.3 }), n);
    m.frustumCulled = false;
    scene.add(m);
    return m;
  };
  const oxygen = balls(0.34, C.o2, EVENTS * 2);
  const hydrogen = balls(0.21, C.h2, EVENTS * 4);
  const electron = balls(0.11, C.current, EVENTS * 4, 1);

  const labels = [];
  for (const [text, x, y, z, cls] of [
    ['Water in, oxygen out', -5.6, 4.9, 0, 'o2'], ['Anode (+)', -4.2, -5.1, 0, ''], ['Membrane', 0, -5.1, 0, ''],
    ['Cathode (−)', 4.4, -5.1, 0, ''], ['Hydrogen out', 5.4, 4.9, 0, 'h2'], ['Electrons', 0, 7.3, 0, 'e'],
  ]) {
    const el = document.createElement('span');
    el.className = `tag fixed ${cls}`;
    el.textContent = text;
    const l = new CSS2DObject(el);
    l.position.set(x, y, z);
    scene.add(l);
    labels.push(l);
  }

  const events = Array.from({ length: EVENTS }, (_, k) => ({
    p: k / EVENTS, y: -3.4 + ((k * 0.618) % 1) * 6.4, z: -1.5 + ((k * 0.381) % 1) * 3, spin: k * 1.7,
  }));
  const put = (mesh, n, x, y, z, s = 1) => {
    o.position.set(x, y, z); o.rotation.set(0, 0, 0); o.scale.setScalar(Math.max(0.0001, s)); o.updateMatrix();
    mesh.setMatrixAt(n, o.matrix);
  };
  const lerp = (a, b, t) => a + (b - a) * t;
  let time = 0;

  function update(dt, current, running) {
    const step = running ? dt : 0;
    time += step;
    const rate = current > 0.002 ? 0.03 + 0.15 * Math.min(1, current / 1.3) : 0;
    events.forEach((ev, n) => {
      ev.p += step * rate;
      if (ev.p >= 1) { ev.p -= 1; ev.y = -3.4 + ((ev.y + 3.4) / 6.4 + 0.618) % 1 * 6.4; ev.z = -1.5 + (((ev.z + 1.5) / 3 + 0.381) % 1) * 3; }
      const { p, y, z, spin } = ev;
      const born = span(p, 0, 0.06);
      const arrive = span(p, 0, 0.24);     // water reaches the anode
      const split = span(p, 0.26, 0.34);   // bonds break
      const cross = span(p, 0.34, 0.62);   // protons through the membrane, electrons through the wire
      const join = span(p, 0.62, 0.7);     // H2 forms on the cathode
      const leaveO = span(p, 0.4, 0.95), leaveH = span(p, 0.72, 1);
      const goneO = 1 - span(p, 0.88, 0.95), goneH = 1 - span(p, 0.94, 1);
      const wob = Math.sin(time * 1.6 + spin) * 0.12;

      for (let w = 0; w < 2; w++) {
        const dir = w ? 1 : -1;
        const wx = lerp(-7.4 - w * 0.5, -2.55, arrive), wy = y + dir * 0.62 + wob * (1 - split);
        // The two oxygens pair up as O2 and drift away
        const ox = lerp(wx, -2.7, split) - leaveO * 4.4;
        const oy = lerp(wy, y + dir * 0.29, split) + leaveO * 3.2;
        put(oxygen, n * 2 + w, ox, oy, z, born * goneO);
        for (let h = 0; h < 2; h++) {
          const id = n * 4 + w * 2 + h, hd = h ? 1 : -1;
          const a = spin + time * 0.5 * (1 - split), bend = a + hd * 0.91;
          const hx = wx + Math.cos(bend) * 0.42, hy = wy + Math.sin(bend) * 0.42;
          const lane = y + (w * 2 + h - 1.5) * 0.5;
          const mx = lerp(lerp(hx, -1.7, split), 2.45, cross);
          const my = lerp(hy, lane, split) + Math.sin(cross * 12 + id) * 0.14 * (cross > 0 && cross < 1 ? 1 : 0);
          const jx = lerp(mx, 2.75, join) + leaveH * 4.4;
          const jy = lerp(my, y + dir * 0.75 + hd * 0.18, join) + leaveH * 2.6;
          put(hydrogen, id, jx, jy, z, born * goneH);
          // Electrons climb the anode, take the wire, and come down the cathode
          const q = clamp((p - 0.3 - (w * 2 + h) * 0.012) / 0.34);
          const pt = q < 0.25 ? { x: -1.9, y: lerp(y, 4.3, q / 0.25), z: lerp(z + 0.9, 0, q / 0.25) }
            : q < 0.75 ? wire.getPoint((q - 0.25) / 0.5)
              : { x: 1.9, y: lerp(4.3, y, (q - 0.75) / 0.25), z: lerp(0, z + 0.9, (q - 0.75) / 0.25) };
          put(electron, id, pt.x, pt.y, pt.z + 0.18, q > 0 && q < 1 ? 1.35 : 0);
        }
      }
    });
    for (const m of [oxygen, hydrogen, electron]) m.instanceMatrix.needsUpdate = true;
  }
  return { scene, update };
}
