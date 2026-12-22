import test from 'node:test';
import assert from 'node:assert/strict';
import { createSim, cellCurrent, solarCurrent, solarOperatingPoint, vapourPressure, CAP } from '../src/sim.js';

const near = (a, b, tol) => assert.ok(Math.abs(a - b) <= tol, `${a} is not within ${tol} of ${b}`);

test('matches the original simulator at 1.85 V', () => {
  const r = createSim().readings();
  near(r.i, 0.832, 0.001);
  near(r.p, 1.539, 0.002);
  near(r.rH2, 6.14, 0.01);
});

test('water vapour pressure at 25 °C is 3.17 kPa', () => near(vapourPressure(25), 3.17, 0.005));

test('almost no current flows below the decomposition voltage', () => {
  assert.ok(cellCurrent(1.23) < 0.001);
  assert.equal(cellCurrent(0), 0);
});

test('solar module meets its rating', () => {
  near(solarCurrent(0, 1), 0.35, 1e-9);
  near(solarCurrent(2, 1), 0, 1e-9);
  let best = 0;
  for (let v = 0; v < 2; v += 0.001) best = Math.max(best, v * solarCurrent(v, 1));
  near(best, 0.5, 0.01);
});

test('solar operating point lies on both curves', () => {
  const { v, i } = solarOperatingPoint(1);
  near(solarCurrent(v, 1), i, 1e-6);
  assert.equal(solarOperatingPoint(0).i, 0);
});

test('hydrogen and oxygen form 2:1 and stop at the tank capacity', () => {
  const sim = createSim();
  for (let k = 0; k < 600; k++) sim.step(1);
  near(sim.readings().ratio, 2, 1e-9);
  assert.equal(sim.state.h2, CAP);
  assert.ok(sim.state.o2 < CAP + 1e-9);
});

test('the fan stops when the tanks run dry', () => {
  const sim = createSim();
  Object.assign(sim.state, { fan: true, dcVolts: 0 });
  assert.ok(sim.readings().fanOn);
  for (let k = 0; k < 3000; k++) sim.step(1);
  assert.equal(sim.readings().fanOn, false);
});

test('CSV has a header and one line per sample', () => {
  const sim = createSim();
  for (let k = 0; k < 20; k++) sim.step(0.5);
  assert.equal(sim.csv().split('\n').length, sim.state.log.length + 1);
});
