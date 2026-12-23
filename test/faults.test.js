import test from 'node:test';
import assert from 'node:assert/strict';
import { createSim, LFL, SUPPLY_MAX } from '../src/sim.js';

const run = (sim, seconds, dt = 0.05) => { const seen = []; for (let t = 0; t < seconds; t += dt) { sim.step(dt); seen.push(...sim.state.events.splice(0).map((e) => ({ ...e, at: t }))); } return seen; };
const at = (exp, set = {}) => { const sim = createSim(); sim.setExp(exp); Object.assign(sim.state, set); return sim; };
const types = (list) => [...new Set(list.map((e) => e.type))];

test('nothing goes wrong inside the ratings', () => {
  for (const dcVolts of [1.6, 1.85, 2.0]) { const sim = at(1, { dcVolts }); assert.deepEqual(run(sim, 300), []); assert.equal(sim.state.f.wearCell, 0); }
  const fc = at(5, { load: 0 }); assert.ok(!types(run(fc, 60)).includes('burn'));
});
test('too much voltage burns the membrane, faster the higher it is', () => {
  const when = (dcVolts) => { const sim = at(1, { dcVolts }); const e = run(sim, 600).find((q) => q.type === 'burn'); return e?.at ?? Infinity; };
  const a = when(2.3), b = when(2.1); assert.ok(a > 15 && a < 40, `2.3 V: ${a}`); assert.ok(b > a * 2, `2.1 V: ${b}`);
});
test('a burned cell makes no gas and trips the supply', () => {
  const sim = at(1, { dcVolts: 2.3 }), seen = run(sim, 60); assert.deepEqual(types(seen), ['burn', 'trip']);
  const h = sim.state.h2; run(sim, 5); assert.equal(sim.state.h2, h); assert.equal(sim.readings().i, 0);
});
test('a short circuit runs at the current limit, sparks, then trips', () => {
  const sim = at(1); sim.toggleFault('short'); let r = sim.readings();
  assert.equal(r.i, SUPPLY_MAX); assert.ok(r.v < 0.2); assert.equal(r.rH2, 0);
  const seen = run(sim, 12); assert.ok(seen.some((e) => e.type === 'spark') && seen.some((e) => e.type === 'trip')); assert.equal(sim.readings().i, 0);
  sim.toggleFault('short'); assert.ok(Math.abs(sim.readings().i - 0.832) < 0.01, 'works again once the wire is gone');
});
test('a shorted solar module is harmless', () => {
  const sim = at(2); sim.toggleFault('short'); const r = sim.readings(); assert.ok(r.i > 0.33 && r.i < 0.36); assert.deepEqual(run(sim, 60), []);
});
test('a shorted fuel cell overheats and fails', () => {
  const sim = at(5); sim.toggleFault('short'); assert.ok(sim.readings().i > 2); assert.ok(types(run(sim, 90)).includes('burn')); assert.equal(sim.readings().i, 0);
});
test('hydrogen ignites only above 4 % in air', () => {
  const sim = at(5); sim.spark(); sim.toggleFault('leak'); run(sim, 2); assert.ok(sim.state.f.air < LFL); sim.spark();
  assert.ok(!sim.state.events.some((e) => e.type === 'bang'));
  run(sim, 5); assert.ok(sim.readings().flammable); sim.spark(); const small = sim.state.events.find((e) => e.type === 'bang');
  assert.ok(small && !small.big); assert.ok(sim.state.f.flame, 'the leak keeps burning');
  assert.ok(types(run(sim, 60)).includes('flameout')); assert.equal(sim.state.h2, 0);
});
test('a large pocket breaks the tank, and repair or reset restores the kit', () => {
  const sim = at(5); sim.toggleFault('leak'); run(sim, 22); sim.toggleFault('short');
  assert.ok(sim.state.events.find((e) => e.type === 'bang').big); assert.equal(sim.state.h2, 0); assert.equal(sim.readings().i, 0);
  sim.reset(); assert.equal(sim.state.h2, 30); assert.ok(!sim.readings().faulty);
});
test('the small amount of hydrogen in Exp 1 at the start is not enough to ignite', () => {
  const sim = at(1); sim.toggleFault('leak'); for (let k = 0; k < 60; k++) { run(sim, 1); sim.spark(); } assert.ok(!sim.state.events.some((e) => e.type === 'bang'));
});
test('swapped leads mix the gases, and a spark then sets them off', () => {
  const sim = at(1); sim.toggleFault('swap'); assert.ok(sim.readings().v < 0 && sim.readings().i < 0);
  const seen = run(sim, 35); assert.ok(sim.state.f.mix > 3, sim.state.f.mix); assert.deepEqual(seen, []); sim.spark(); assert.equal(sim.state.events.find((e) => e.type === 'bang').why, 'mix');
});
test('faults behave the same in big time steps', () => {
  for (const dt of [0.02, 0.5, 3]) { const sim = at(5); sim.toggleFault('leak'); run(sim, 12, dt); assert.ok(Math.abs(sim.state.f.air - 6.07) < 0.25, `${dt}: ${sim.state.f.air}`); }
});
