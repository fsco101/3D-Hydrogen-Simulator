import test from 'node:test';
import assert from 'node:assert/strict';
import * as M from '../src/sim.js';

const near = (a, b, tol) => assert.ok(Math.abs(a - b) <= tol, `${a} is not within ${tol} of ${b}`);
const sweep = (sim) => { for (const q of sim.sweepPlan()) { Object.assign(sim.state, q); sim.addPoint(); } return sim.state.series[sim.state.exp].at(-1).pts; };

test('Exp 1 matches the original simulator at 1.85 V', () => {
  const r = M.createSim().readings();
  near(r.i, 0.832, 0.001); near(r.p, 1.539, 0.002); near(r.rH2, 6.14, 0.01);
});
test('water vapour pressure at 25 °C is 3.17 kPa', () => near(M.vapourPressure(25), 3.17, 0.005));
test('almost no current flows below the reversible voltage', () => { assert.ok(M.cellCurrent(1.23) < 0.001); assert.equal(M.cellCurrent(0), 0); });
test('electrolyser stays inside its rating at 2.0 V', () => {
  assert.ok(M.cellCurrent(2) < M.I_LIMIT);
  assert.ok(M.hydrogenRate(M.cellCurrent(2) - M.LOSS_CURRENT, M.molarVolume(25, 101.3)) < 10);
});
test('hydrogen and oxygen form 2:1 and stop at the tank capacity', () => {
  const sim = M.createSim();
  for (let k = 0; k < 600; k++) sim.step(1);
  near(sim.readings().ratio, 2, 1e-9); assert.equal(sim.state.h2, M.CAP); assert.ok(sim.state.o2 <= M.CAP);
});
test('solar module feeding the electrolyser lies on both curves', () => {
  const { v, i } = M.solarOperatingPoint(1);
  near(M.solarCurrent(v, 1), i, 1e-6); assert.equal(M.solarOperatingPoint(0).i, 0);
});
test('Exp 2 recovers the solar ratings', () => {
  const sim = M.createSim(); sim.setExp(2);
  const a = M.analyseSolar(sweep(sim));
  near(a.voc, 2, 1e-6); near(a.isc, 0.35, 0.002); near(a.best.p, 0.5, 0.02); assert.ok(a.fill > 0.65 && a.fill < 0.75);
});
test('Exp 2 starts a new series when the light changes', () => {
  const sim = M.createSim(); sim.setExp(2); sweep(sim); sim.state.brightness = 0.5; sweep(sim);
  assert.equal(sim.state.series[2].length, 2);
  assert.ok(M.analyseSolar(sim.state.series[2][1].pts).isc < 0.18);
});
test('Exp 3 finds a decomposition voltage above 1.23 V', () => {
  const sim = M.createSim(); sim.setExp(3);
  const pts = sweep(sim), a = M.analyseElectrolyser(pts);
  near(a.uz, 1.55, 0.01); assert.ok(a.over > 0); assert.equal(pts.at(-1).v, 2);
});
test('Exp 4 run stops on time and conserves charge', () => {
  const sim = M.createSim(); sim.setExp(4);
  sim.step(5); assert.equal(sim.state.t, 0); // nothing flows until a run starts
  sim.startRun(); for (let k = 0; k < 1000; k++) sim.step(0.3);
  const d = sim.state.runs[0];
  near(d.t, 120, 1e-6); near(d.made, 12.28, 0.05); near(d.faraday, 0.94, 0.001); near(d.energy, 0.94 * M.E_TN / 1.85, 0.001);
  assert.equal(sim.state.run, null);
});
test('fuel cell meets its rating', () => {
  near(M.fuelCellVoltage(0), 0.93, 1e-9);
  const p = 1.5 * M.fuelCellVoltage(1.5); assert.ok(p > 0.58 && p < 0.64, `${p} W`);
  near(M.FAN.v * M.FAN.i, 0.01, 1e-6);
});
test('Exp 5 sweep finds the maximum power, and efficiency stays physical', () => {
  const sim = M.createSim(); sim.setExp(5);
  const a = M.analyseFuelCell(sweep(sim));
  near(a.ocv, 0.93, 1e-9); assert.ok(a.ohm > 0.15, 'the peak must lie inside the sweep');
  assert.ok(a.best.p > 0.55 && a.best.p < 0.65); assert.ok(a.eff > 0.2 && a.eff < 0.83);
});
test('the fuel cell stops when the tanks run dry', () => {
  const sim = M.createSim(); sim.setExp(5); sim.state.load = 0;
  for (let k = 0; k < 600; k++) sim.step(1);
  assert.equal(sim.readings().i, 0);
});
test('every experiment exports a CSV', () => {
  for (const n of [1, 2, 3, 4, 5]) {
    const sim = M.createSim(); sim.setExp(n);
    if (n === 4) { sim.startRun(); for (let k = 0; k < 130; k++) sim.step(1); } else if (n === 1) sim.step(1); else sweep(sim);
    const lines = sim.csv().split('\n');
    assert.ok(lines.length > 1); assert.equal(lines[1].replace(/"[^"]*"/, 'x').split(',').length, lines[0].split(',').length);
  }
});
