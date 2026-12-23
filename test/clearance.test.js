// Builds the real 3D kit without a browser and checks that no hose or lead cuts through a part.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';

const any = new Proxy(function () {}, { get: (_, k) => (k === Symbol.toPrimitive ? () => 0 : k === 'length' ? 0 : any), apply: () => any, set: () => true });
globalThis.document = { createElement: () => ({ style: {}, dataset: {}, classList: { toggle() {} }, getContext: () => any, setAttribute() {}, width: 1, height: 1 }) };
const { createLab } = await import('../src/lab.js');
const lab = createLab();
lab.scene.updateMatrixWorld(true);

const solids = [];
lab.scene.traverse((o) => { if (o.isMesh && !o.isInstancedMesh && o.geometry.type !== 'TubeGeometry' && o.geometry.type !== 'PlaneGeometry' && !(o.material.visible === false)) solids.push(o); });
const inLink = new Set(); for (const l of lab.links) l.g.traverse((o) => inLink.add(o));
const parts = solids.filter((o) => { if (inLink.has(o)) return false; for (let p = o; p; p = p.parent) if (p.userData.part) return true; return false; });
const nameOf = (o) => { while (!o.userData.part) o = o.parent; return o.userData.part; };
for (const o of parts) o.material = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });

test('no hose or lead passes through a part', () => {
  const ray = new THREE.Raycaster(), bad = new Set();
  for (const l of lab.links) {
    const r = l.hose ? 0.3 : 0.12, n = l.pts.length - 1, len = l.pts.reduce((a, p, k) => (k ? a + p.distanceTo(l.pts[k - 1]) : 0), 0);
    const skip = Math.ceil((1.5 / len) * n); // the ends sit inside their ports
    for (const d of [[0, 0, 0], [r, 0, 0], [-r, 0, 0], [0, r, 0], [0, -r, 0], [0, 0, r], [0, 0, -r]]) for (let k = skip; k < n - skip; k += 3) {
      const a = l.pts[k].clone().add(new THREE.Vector3(...d)), b = l.pts[Math.min(n, k + 3)].clone().add(new THREE.Vector3(...d)), dir = b.clone().sub(a);
      ray.set(a, dir.clone().normalize()); ray.far = dir.length();
      const hit = ray.intersectObjects(parts, false)[0];
      if (hit) bad.add(`${l.name} hits ${nameOf(hit.object)} near ${a.toArray().map((x) => Math.round(x))}`);
    }
  }
  assert.deepEqual([...bad].slice(0, 12), []);
});

test('hoses and leads that are used together keep clear of each other', () => {
  const sets = { supply: ['dc+', 'dc-'], solar: ['sun+', 'sun-'], solarBox: ['sun box+', 'sun box-'], loadBox: ['box5+', 'box5-'], fan: ['fan+', 'fan-'] };
  const hoses = lab.links.filter((l) => l.hose), bad = [];
  const check = (a, b, min) => { let near = 1e9; for (let i = 24; i < 277; i += 4) for (let j = 24; j < 277; j += 4) near = Math.min(near, a.pts[i].distanceTo(b.pts[j])); if (near < min) bad.push(`${a.name} and ${b.name}: ${near.toFixed(2)} cm`); };
  hoses.forEach((a, i) => hoses.slice(i + 1).forEach((b) => check(a, b, 0.62)));
  for (const names of Object.values(sets)) for (const n of names) for (const h of hoses) check(lab.links.find((l) => l.name === n), h, 0.45);
  assert.deepEqual(bad, []);
});

test('equipment has space around it', () => {
  const size = (n) => { const b = new THREE.Box3(); for (const o of parts) if (nameOf(o) === n) b.expandByObject(o); return b; };
  const names = ['solar', 'electrolyser', 'o2tank', 'h2tank', 'fuelcell', 'fan'];
  const gap = (a, b) => Math.hypot(Math.max(0, a.min.x - b.max.x, b.min.x - a.max.x), Math.max(0, a.min.z - b.max.z, b.min.z - a.max.z));
  names.forEach((a, i) => names.slice(i + 1).forEach((b) => assert.ok(gap(size(a), size(b)) >= 0.9, `${a} and ${b} are ${gap(size(a), size(b)).toFixed(2)} cm apart`)));
});
