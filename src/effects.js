// What faults look like: sparks, smoke, flame, the bang, flying acrylic and spilled water.
import * as THREE from 'three';
import { canvasTexture, glass } from './studio.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), rnd = (a, b) => a + Math.random() * (b - a);
const FLOOR = { base: 0.02, bench: -3.18 };
const ground = (p) => (Math.abs(p.x) < 20 && Math.abs(p.z) < 15 ? FLOOR.base : FLOOR.bench);

export function createEffects(scene) {
  const puffTex = canvasTexture(128, 128, (g) => { // a soft, slightly uneven puff
    for (let k = 0; k < 26; k++) { const a = Math.random() * 6.28, r = Math.random() * 24, x = 64 + Math.cos(a) * r, y = 64 + Math.sin(a) * r, q = rnd(16, 38), f = g.createRadialGradient(x, y, 0, x, y, q); f.addColorStop(0, 'rgba(255,255,255,.3)'); f.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = f; g.fillRect(0, 0, 128, 128); }
  });
  const glowTex = canvasTexture(128, 128, (g) => { const f = g.createRadialGradient(64, 64, 0, 64, 64, 64); f.addColorStop(0, 'rgba(255,255,255,1)'); f.addColorStop(0.22, 'rgba(255,255,255,.65)'); f.addColorStop(0.55, 'rgba(255,255,255,.14)'); f.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = f; g.fillRect(0, 0, 128, 128); });

  const light = new THREE.PointLight(0xffd9a0, 0, 60, 1.6); scene.add(light);
  let glow = 0, fade = 9, shake = 0;

  /* Puffs: smoke, steam, flame and loose gas share one pool of sprites */
  // Fire has its own sprites, because it must not be dimmed like the rest of the scene
  const make = (n, fire) => Array.from({ length: n }, () => { const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: puffTex, transparent: true, depthWrite: false, opacity: 0, toneMapped: !fire })); m.visible = false; m.renderOrder = 12; scene.add(m); return { m, age: 1, life: 0 }; });
  const smokes = make(80, false), fires = make(90, true), pool = [...smokes, ...fires];
  let nextSmoke = 0, nextFire = 0;
  function puff(at, o) {
    const q = o.fire ? fires[nextFire++ % fires.length] : smokes[nextSmoke++ % smokes.length];
    Object.assign(q, { age: 0, life: 1, v: V(0, 0, 0), a: 1, b: 2, op: 0.5, drag: 1, lift: 0, wait: 0, spin: rnd(-0.6, 0.6), from: 0xffffff, mid: null, to: 0xffffff, bright: false, haze: false }, o);
    q.m.visible = true; q.m.position.copy(at); q.m.material.map = q.bright ? glowTex : puffTex; q.m.renderOrder = q.fire ? (q.bright ? 15 : 14) : 12; q.m.material.rotation = rnd(0, 6); q.m.material.opacity = 0;
  }

  /* Sparks: short bright streaks that fall and bounce */
  const N = 90, sparks = [], o = new THREE.Object3D(), UP = V(0, 1, 0);
  const streaks = new THREE.InstancedMesh(new THREE.CapsuleGeometry(0.5, 1, 3, 8), new THREE.MeshBasicMaterial({ toneMapped: false }), N);
  streaks.frustumCulled = false; streaks.renderOrder = 13; streaks.setColorAt(0, new THREE.Color(1, 1, 1)); scene.add(streaks);

  /* Broken acrylic and drops */
  const shardMat = glass({ opacity: 0.22, edge: 0.75, shine: 0.7 }), dropMat = glass({ tint: 0x9cc3dd, opacity: 0.45, edge: 0.5, shine: 0.8, side: THREE.FrontSide });
  const bits = [];
  for (let k = 0; k < 46; k++) {
    const shard = k < 26; let geo;
    if (shard) { const n = 3 + (k % 3), s = new THREE.Shape(Array.from({ length: n }, (_, j) => { const a = (j / n) * 6.28 + rnd(-0.4, 0.4), r = rnd(0.35, 1.05); return new THREE.Vector2(Math.cos(a) * r, Math.sin(a) * r); })); geo = new THREE.ExtrudeGeometry(s, { depth: 0.2, bevelEnabled: false }); } else geo = new THREE.SphereGeometry(rnd(0.08, 0.2), 10, 8);
    const m = new THREE.Mesh(geo, shard ? shardMat : dropMat); m.visible = false; m.renderOrder = 8; m.castShadow = shard; scene.add(m);
    bits.push({ m, shard, v: V(0, 0, 0), w: V(0, 0, 0), still: true });
  }
  const puddle = new THREE.Mesh(new THREE.CircleGeometry(1, 48).rotateX(-Math.PI / 2), glass({ tint: 0x9dbdd2, opacity: 0.3, edge: 0.35, shine: 0.6, side: THREE.FrontSide }));
  { const p = puddle.geometry.attributes.position; for (let k = 1; k < p.count; k++) { const a = Math.atan2(p.getZ(k), p.getX(k)), r = 1 + 0.16 * Math.sin(a * 3 + 1) + 0.09 * Math.sin(a * 5) + 0.05 * Math.sin(a * 9 + 2); p.setXYZ(k, Math.cos(a) * r, 0, Math.sin(a) * r); } }
  puddle.visible = false; puddle.renderOrder = 1; scene.add(puddle);
  let wet = 0;
  const ring = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 20), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { a: { value: 0 } },
    vertexShader: 'varying float f; void main(){ vec4 m = modelViewMatrix*vec4(position,1.0); f = 1.0 - abs(dot(normalize(normalMatrix*normal), normalize(m.xyz))); gl_Position = projectionMatrix*m; }',
    fragmentShader: 'uniform float a; varying float f; void main(){ gl_FragColor = vec4(1.0, 1.0, 1.0, a*pow(f, 4.0)); }',
  }));
  ring.visible = false; ring.renderOrder = 11; scene.add(ring);
  let wave = 1;

  const flash = (at, power, slow = 9) => { light.position.copy(at).add(V(0, 1, 1)); glow = Math.max(glow, power); fade = slow; };
  function spark(at, n = 16) {
    for (let k = 0; k < n; k++) { const a = rnd(0, 6.28), up = rnd(0.1, 1), s = rnd(7, 24); if (sparks.length >= N) sparks.shift(); sparks.push({ p: at.clone(), v: V(Math.cos(a) * s * (1 - up * 0.5), up * s, Math.sin(a) * s * (1 - up * 0.5)), t: 0, life: rnd(0.25, 0.75) }); }
    puff(at, { life: 0.16, a: 1.5, b: 2.6, op: 1, from: 0xffffff, to: 0x6fa8ff, fire: true, bright: true });
    flash(at, 60, 16);
  }
  function bang(at, size, big) {
    const k = big ? 1.5 + size : 0.7 + size;
    for (const q of smokes) if (q.haze) q.m.visible = false; // the loose gas has burned
    // Hydrogen burns almost white, with an orange edge from hot plastic and dust
    const out = (y0, y1) => V(rnd(-1, 1), rnd(y0, y1), rnd(-1, 1)).normalize();
    for (let n = 0; n < (big ? 26 : 9); n++) puff(at.clone().addScaledVector(out(-0.4, 1), rnd(0, 1.4) * k), { wait: rnd(0.08, 0.3), life: rnd(1.5, 3.2), v: out(0.2, 1.4).multiplyScalar(rnd(3, 8) * k), drag: 1.7, lift: 1.6, a: 1.7 * k, b: 5.2 * k, op: big ? 0.5 : 0.3, from: 0x6c6560, to: 0xb4b8bc });
    for (let n = 0; n < (big ? 38 : 16); n++) { const d = out(-0.25, 1.2); puff(at.clone().addScaledVector(d, 0.5 * k), { life: rnd(0.3, 0.75), v: d.clone().multiplyScalar(rnd(8, 20) * k), drag: 5, lift: 5, a: 1.5 * k, b: 4.4 * k, op: 0.95, fire: true, from: 0xfff2b8, mid: 0xffa01e, to: 0xb93206 }); }
    for (let n = 0; n < 14; n++) { const d = out(-0.3, 1); puff(at.clone().addScaledVector(d, 0.3 * k), { life: rnd(0.2, 0.5), v: d.clone().multiplyScalar(rnd(4, 11) * k), drag: 5, a: 1.8 * k, b: 4.2 * k, op: 1, from: 0xffffff, to: 0xffe9a8, fire: true, bright: true }); }
    puff(at, { life: 0.2, a: 7 * k, b: 13 * k, op: 1, from: 0xffffff, to: 0xfff0c4, fire: true, bright: true });
    flash(at, big ? 900 : 380, big ? 4.5 : 8); shake = big ? 1 : 0.35; wave = 0; ring.position.copy(at); ring.userData.k = k;
    if (!big) return;
    spark(at, 44); flash(at, 900, 4.5);
    for (const b of bits) { b.still = false; b.m.visible = true; b.m.position.copy(at).add(V(rnd(-1.4, 1.4), rnd(-2.6, 3.6), rnd(-1.4, 1.4))); const d = b.m.position.clone().sub(at).setY(0).normalize(); b.v.copy(d).multiplyScalar(rnd(5, b.shard ? 17 : 13)).setY(rnd(3, 21)); b.w.set(rnd(-14, 14), rnd(-14, 14), rnd(-14, 14)); }
    wet = 0.01; puddle.position.set(at.x, 0.03, at.z); puddle.visible = true;
  }
  const smoke = (at, dark = true) => puff(at.clone().add(V(rnd(-0.5, 0.5), 0, rnd(-0.5, 0.5))), { life: rnd(1.8, 3), v: V(rnd(-0.3, 0.5), rnd(2.2, 3.6), rnd(-0.3, 0.3)), drag: 0.35, a: 0.6, b: rnd(2.4, 3.8), op: dark ? 0.7 : 0.4, from: dark ? 0x35312e : 0x8f959a, to: dark ? 0x85888c : 0xc9ced2 });
  // Hydrogen can't be seen, so this faint blue haze is only a drawing aid
  const haze = (at, much) => puff(at, { life: rnd(1.2, 2.2), v: V(rnd(0.6, 1.8), rnd(2, 3.6), rnd(-0.6, 1)), drag: 0.4, a: 0.4, b: rnd(1.9, 3.2), op: 0.32 + 0.26 * much, from: 0x2f86ea, to: 0x7db8fa, haze: true });
  const flame = (at) => { puff(at, { life: rnd(0.25, 0.42), v: V(rnd(3, 6), rnd(4, 8), rnd(1, 3)), drag: 1, a: 1.9, b: 0.5, op: 1, from: 0x5f9dff, to: 0xff7a22, fire: true, bright: true }); if (glow < 22) flash(at, rnd(16, 34), 6); };

  const c0 = new THREE.Color(), c1 = new THREE.Color(), c = V(0, 0, 0);
  function update(dt) {
    for (const q of pool) {
      if (!q.m.visible) continue;
      if (q.wait > 0) { q.wait -= dt; q.m.material.opacity = 0; continue; }
      q.age += dt / q.life; if (q.age >= 1) { q.m.visible = false; continue; }
      const x = q.age; q.v.multiplyScalar(Math.exp(-q.drag * dt)); q.v.y += q.lift * dt; q.m.position.addScaledVector(q.v, dt);
      const y = ground(q.m.position) + 0.2; if (q.m.position.y < y) q.m.position.y = y;
      q.m.scale.setScalar(q.a + (q.b - q.a) * (1 - (1 - x) ** 2)); q.m.material.rotation += q.spin * dt;
      if (q.mid === null) c0.setHex(q.from).lerp(c1.setHex(q.to), x); else if (x < 0.35) c0.setHex(q.from).lerp(c1.setHex(q.mid), x / 0.35); else c0.setHex(q.mid).lerp(c1.setHex(q.to), (x - 0.35) / 0.65);
      q.m.material.color.copy(c0); q.m.material.opacity = q.op * (q.bright ? (1 - x) ** 1.5 : q.fire ? Math.min(1, (1 - x) * 1.8) : Math.min(1, x * 9 + 0.15) * (1 - x) ** 1.3);
    }
    for (let k = sparks.length - 1; k >= 0; k--) {
      const q = sparks[k]; if ((q.t += dt) > q.life) { sparks.splice(k, 1); continue; }
      q.v.y -= 60 * dt; q.p.addScaledVector(q.v, dt); const y = ground(q.p); if (q.p.y < y) { q.p.y = y; q.v.y *= -0.35; q.v.x *= 0.6; q.v.z *= 0.6; }
    }
    sparks.forEach((q, k) => {
      const h = 1 - q.t / q.life, speed = q.v.length(); o.position.copy(q.p); o.quaternion.setFromUnitVectors(UP, c.copy(q.v).normalize());
      o.scale.set(0.07 + 0.09 * h, Math.max(0.12, speed * 0.026 * h), 0.07 + 0.09 * h); o.updateMatrix(); streaks.setMatrixAt(k, o.matrix); streaks.setColorAt(k, c0.setRGB(1, 0.36 + 0.6 * h * h, 0.04 + 0.75 * h ** 4));
    });
    streaks.count = sparks.length; streaks.instanceMatrix.needsUpdate = streaks.instanceColor.needsUpdate = true;
    for (const b of bits) {
      if (b.still || !b.m.visible) continue;
      b.v.y -= 58 * dt; b.m.position.addScaledVector(b.v, dt); b.m.rotation.x += b.w.x * dt; b.m.rotation.y += b.w.y * dt; b.m.rotation.z += b.w.z * dt;
      const y = ground(b.m.position) + 0.06;
      if (b.m.position.y < y) { b.m.position.y = y; if (!b.shard) { b.m.visible = false; continue; } b.v.multiplyScalar(0.42); b.v.y = Math.abs(b.v.y); b.w.multiplyScalar(0.45); if (b.v.length() < 2.4) { b.still = true; b.m.rotation.x = Math.PI / 2 + rnd(-0.05, 0.05); b.m.rotation.y = 0; b.m.position.y = y + 0.1; } }
    }
    if (puddle.visible) { wet += (1 - wet) * Math.min(1, dt * 1.6); puddle.scale.set(5.4 * wet, 1, 4.4 * wet); }
    if (wave < 1) { wave = Math.min(1, wave + dt * 3.4); ring.visible = wave < 1; ring.scale.setScalar(1 + 13 * ring.userData.k * wave); ring.material.uniforms.a.value = 0.6 * (1 - wave) ** 2; }
    glow *= Math.exp(-fade * dt); light.intensity = glow < 1 ? 0 : glow; shake *= Math.exp(-4.2 * dt);
  }
  function clear() {
    for (const q of pool) q.m.visible = false; for (const b of bits) { b.m.visible = false; b.still = true; }
    sparks.length = 0; puddle.visible = ring.visible = false; wet = glow = shake = 0; wave = 1; light.intensity = 0; streaks.count = 0;
  }
  clear();
  return { spark, bang, smoke, haze, flame, update, clear, get shake() { return shake; } };
}
