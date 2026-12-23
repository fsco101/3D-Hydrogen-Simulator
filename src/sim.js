// Physics for the J101 kit. No DOM and no three.js here, so it runs in tests.
export const F = 96485.332; // C/mol
export const R = 8.314462; // J/(mol K)
export const CAP = 30; // mL per tank
export const V_LIMIT = 2.0; // electrolyser rating, V
export const I_LIMIT = 1.5; // electrolyser rating, A
export const START = { h2: 2, o2: 1 }; // mL left in the tanks at reset, as in the original simulator
export const E_REV = 1.229; // V, lowest voltage that can split water at 25 °C
export const E_TN = 1.481; // V, voltage equivalent of hydrogen's higher heating value (285.8 kJ/mol)

function bisect(f, lo, hi) { // f falls from positive to negative
  for (let k = 0; k < 60; k++) { const m = (lo + hi) / 2; if (f(m) > 0) lo = m; else hi = m; }
  return (lo + hi) / 2;
}

/* Electrolyser: almost no current below V0, then nearly a straight line.
   V0 and SLOPE are fitted so that 1.85 V gives 0.832 A, the original's reading. */
const V0 = 1.55, SLOPE = 0.832 / 0.3, SOFT = 0.03;
export const cellCurrent = (v) => (v <= 0 ? 0 : SLOPE * SOFT * Math.log1p(Math.exp((v - V0) / SOFT)));
/* Some current never becomes collected gas, mainly because gas leaks through the membrane.
   0.05 A is fitted so that 0.832 A gives 6.14 mL/min, the original's reading. */
export const LOSS_CURRENT = 0.05;

/* Solar module: 2.0 V open circuit, 350 mA, about 500 mW at the maximum power point. */
const VOC = 2.0, ISC = 0.35, A = VOC / 11.2, I0 = ISC / Math.expm1(VOC / A);
export const irradiance = (brightness, angleDeg) => brightness * Math.max(0, Math.cos((angleDeg * Math.PI) / 180));
export const solarCurrent = (v, g) => ISC * g - I0 * Math.expm1(v / A);
export const solarVoc = (g) => A * Math.log1p((ISC * g) / I0);
export function solarOperatingPoint(g) { // solar module feeding the electrolyser
  if (g <= 0) return { v: 0, i: 0 };
  const v = bisect((x) => solarCurrent(x, g) - cellCurrent(x), 0, 2.2);
  return { v, i: cellCurrent(v) };
}
export function solarOnLoad(g, ohm) {
  if (g <= 0) return { v: 0, i: 0 };
  if (!Number.isFinite(ohm)) return { v: solarVoc(g), i: 0 };
  const v = bisect((x) => solarCurrent(x, g) - x / ohm, 0, 2.2);
  return { v, i: v / ohm };
}

/* Fuel cell: 0.93 V open circuit, 97 mV/decade activation loss, then a straight ohmic loss.
   The resistance is fitted to the manual's rating of about 0.6 W at 1.5 A. */
export const FC_OCV = 0.93;
export const FC_FUEL_USE = 0.95; // share of the hydrogen that becomes current
export const fuelCellVoltage = (i) => FC_OCV - 0.042 * Math.log1p(i / 0.01) - 0.206 * i;
export function fuelCellOnLoad(ohm) {
  if (!Number.isFinite(ohm)) return { v: FC_OCV, i: 0 };
  const i = bisect((x) => fuelCellVoltage(x) - x * ohm, 0, 4);
  return { v: i * ohm, i };
}
export const FAN = (() => { const i = bisect((x) => 0.01 - x * fuelCellVoltage(x), 0, 0.5); return { v: fuelCellVoltage(i), i }; })(); // 10 mW load

/* Gas */
export const vapourPressure = (t) => 0.61121 * Math.exp((18.678 - t / 234.5) * (t / (257.14 + t))); // kPa, Buck equation
export const molarVolume = (t, p) => (R * (t + 273.15) * 1000) / (p - vapourPressure(t)); // mL/mol, collected over water
export const hydrogenRate = (amps, vm) => (Math.max(0, amps) / (2 * F)) * vm * 60; // mL/min

/* Load box: the slider runs from 0 to 1; the top end is an open circuit. */
export const OHM = { 2: [0.5, 200], 5: [0.1, 100] };
export function sliderToOhm(exp, x) { const [a, b] = OHM[exp]; return x >= 0.995 ? Infinity : a * (b / a) ** (x / 0.99); }

/* Faults. The limits are realistic, but heating and wear run faster than on a real bench so you can watch them.
   A pocket of about 100 mL of air is followed around the kit, so 1 mL of loose hydrogen is about 1 %. */
export const SUPPLY_MAX = 3; // A, where the DC supply starts to limit the current
export const TRIP_AFTER = 8; // s at the current limit before the supply switches off
export const LFL = 4; // %, least hydrogen in air that can ignite
export const BIG = 7.5; // %, a pocket large enough to break the tank in this model
const LEAK = 0.8, CLEARS = 12; // mL/s through a loose hose, and s for loose hydrogen to drift away
const WIRE = 0.05, BURNED = 0.3; // ohm: a steel wire across the sockets, and a burned-through membrane
const HEAT = { electrolyser: 14, fuelcell: 15 }, WARM_UP = 18, FC_HOT = 70; // K/W, s, and the °C at which the fuel cell dries out
const noFaults = () => ({ short: false, swap: false, leak: false, flame: false, tripped: false, burst: false, limit: 0, cellHeat: 0, fcHeat: 0, wearCell: 0, wearFc: 0, deadCell: false, deadFc: false, air: 0, mix: 0, arc: 0 });

export function createSim() {
  const s = {
    exp: 1, source: 'dc', dcVolts: 1.85, brightness: 1, angle: 0, temp: 25, pressure: 101.3,
    fan: false, running: true, speed: 1, load: 1, fcLoad: 'box', duration: 120, run: null, runs: [],
    series: { 2: [], 3: [], 5: [] }, f: noFaults(), events: [],
  };
  const happen = (type, more) => s.events.push({ type, ...more }); // read and cleared by the page
  const zero = (h2 = START.h2, o2 = START.o2) => Object.assign(s, {
    t: 0, h2, o2, madeH2: 0, madeO2: 0, usedH2: 0, charge: 0, energy: 0, log: [], nextLog: 0,
  });
  zero();
  const repair = () => { s.f = noFaults(); s.events.length = 0; };
  const reset = () => { s.run = null; repair(); if (s.exp === 5) zero(CAP, CAP / 2); else if (s.exp === 4) zero(0, 0); else zero(); };

  function setExp(n) {
    Object.assign(s, { exp: n, source: n === 2 ? 'solar' : 'dc', speed: 1, load: 1, fan: false, fcLoad: 'box', dcVolts: n === 3 ? 0 : 1.85, brightness: 1, angle: 0, running: true });
    reset();
  }

  function readings() {
    const g = irradiance(s.brightness, s.angle), vm = molarVolume(s.temp, s.pressure);
    const off = { v: 0, i: 0 }, hasGas = s.h2 > 0.02 && s.o2 > 0.01;
    const f = s.f, canRun = hasGas && !f.deadFc && !f.burst;
    let cell = off, solar = off, fc = off, out = off; // out: what the power source delivers, which is not always what the cell gets
    if (s.exp === 2) solar = solarOnLoad(g, f.short ? WIRE : sliderToOhm(2, s.load));
    else if (s.exp === 5) fc = !canRun ? off : f.short ? fuelCellOnLoad(WIRE) : s.fcLoad === 'fan' ? FAN : fuelCellOnLoad(sliderToOhm(5, s.load));
    else {
      if (s.source === 'solar' && s.exp === 1) {
        if (f.short || f.deadCell) out = solar = solarOnLoad(g, f.short ? WIRE : BURNED);
        else if (!f.burst) out = cell = solar = solarOperatingPoint(g);
      } else if ((s.exp !== 4 || s.run) && !f.tripped && !f.burst) {
        if (f.short || f.deadCell) { const ohm = f.short ? WIRE : BURNED, i = Math.min(SUPPLY_MAX, s.dcVolts / ohm); out = { v: i * ohm, i }; }
        else { const i = cellCurrent(s.dcVolts) * (1 - 0.3 * f.wearCell) * (f.swap ? 0.7 : 1); out = { v: s.dcVolts, i }; cell = f.swap ? { v: -s.dcVolts, i: -i } : out; }
      }
      if (s.fan && canRun) fc = FAN;
    }
    const main = s.exp === 2 ? solar : s.exp === 5 ? fc : f.swap && cell !== off ? cell : out;
    const rH2 = hydrogenRate(cell.i - LOSS_CURRENT, vm);
    return {
      cell, solar, fc, out, g, vm, rH2, v: main.v, i: main.i, p: main.v * main.i,
      limited: out.i >= SUPPLY_MAX - 1e-6,
      cellTemp: s.temp + (s.exp === 5 ? f.fcHeat : f.cellHeat), wear: s.exp === 5 ? f.wearFc : f.wearCell,
      flammable: f.air >= LFL, faulty: f.short || f.swap || f.leak || f.tripped || f.burst || f.deadCell || f.deadFc,
      useH2: hydrogenRate(fc.i / FC_FUEL_USE, vm),
      ohm: s.exp === 2 || s.exp === 5 ? sliderToOhm(s.exp, s.load) : 0,
      fanOn: fc === FAN, hasGas,
      ratio: s.madeO2 > 1e-9 ? s.madeH2 / s.madeO2 : 0,
      nTheory: (s.charge / (2 * F)) * 1000,
      nCollected: (s.madeH2 / vm) * 1000,
      overVolt: cell.v > V_LIMIT + 1e-6,
      full: s.h2 >= CAP - 1e-6 && cell.i > LOSS_CURRENT,
      fcEff: (fc.v / E_TN) * (fc.i > 0 ? FC_FUEL_USE : 0),
    };
  }

  function record(r) {
    s.log.push({ t: s.t, v: r.v, i: r.i, p: r.p, h2: s.h2, o2: s.o2, theory: (s.charge / (2 * F)) * r.vm, rH2: r.rH2 });
    if (s.log.length > 4000) s.log = s.log.filter((_, k) => k % 2 === 0);
    s.nextLog = s.t + Math.max(0.5, s.t / 400);
  }

  function step(dt) {
    if (s.exp === 4 && !s.run) return;
    if (s.run) dt = Math.min(dt, s.run.duration - s.t);
    const r = readings();
    if (!s.log.length) record(r);
    const h2 = (r.rH2 / 60) * dt, used = (r.useH2 / 60) * dt;
    s.t += dt;
    s.charge += Math.max(0, r.cell.i) * dt;
    s.energy += r.cell.v * r.cell.i * dt;
    s.madeH2 += h2; s.madeO2 += h2 / 2; s.usedH2 += used;
    s.h2 = Math.min(CAP, Math.max(0, s.h2 + h2 - used)); // extra gas bubbles away
    s.o2 = Math.min(CAP, Math.max(0, s.o2 + h2 / 2 - used / 2));
    stepFaults(dt, r);
    if (s.t >= s.nextLog) record(readings());
    if (s.run && s.t >= s.run.duration - 1e-9) finishRun(r);
  }

  /* What goes wrong over time */
  const near = (now, to, dt) => to + (now - to) * Math.exp(-dt / WARM_UP);
  function stepFaults(dt, r) {
    const f = s.f;
    // Heat: everything above the energy that ends up in the gas, or below it for the fuel cell
    const warm = f.deadCell && !f.short ? r.out.v * r.out.i : Math.abs(r.cell.i) * Math.max(0, Math.abs(r.cell.v) - E_TN);
    f.cellHeat = near(f.cellHeat, HEAT.electrolyser * warm, dt);
    f.fcHeat = near(f.fcHeat, HEAT.fuelcell * r.fc.i * (E_TN - r.fc.v), dt);
    // Too much voltage, or the wrong direction, wears the electrolyser out
    if (!f.deadCell && r.cell.i) {
      const over = Math.max(0, r.cell.v - V_LIMIT);
      f.wearCell += dt * (over > 1e-6 ? (0.08 + (over / 0.3) ** 1.3) / 27 : f.swap && r.cell.i < -0.05 ? 1 / 40 : 0);
      if (f.wearCell >= 1) { f.wearCell = 1; f.deadCell = true; happen('burn', { part: 'electrolyser', why: f.swap ? 'swap' : 'volts' }); }
    }
    if (!f.deadFc && s.temp + f.fcHeat > FC_HOT) {
      f.wearFc += dt / 10;
      if (f.wearFc >= 1) { f.wearFc = 1; f.deadFc = true; happen('burn', { part: 'fuelcell', why: 'heat' }); }
    }
    // Reversed leads send each gas into the wrong tank, where they mix
    if (f.swap && r.cell.i < -LOSS_CURRENT) {
      const q = (hydrogenRate(-r.cell.i - LOSS_CURRENT, r.vm) / 60) * dt;
      s.o2 = Math.min(CAP, s.o2 + q); s.h2 = Math.min(CAP, s.h2 + q / 2); f.mix = Math.min(2 * CAP, f.mix + 1.5 * q);
    }
    // The supply protects itself after a while at its limit
    f.limit = r.limited ? f.limit + dt : Math.max(0, f.limit - dt / 2);
    if (r.limited && f.limit >= TRIP_AFTER) { f.tripped = true; happen('trip', { why: f.short ? 'short' : 'burned' }); }
    // Loose hydrogen builds up around the kit and drifts away. A flame at the hose burns it as it comes out.
    f.air *= Math.exp(-dt / CLEARS);
    if (f.leak && s.h2 > 0) {
      const q = Math.min(s.h2, LEAK * dt); s.h2 -= q;
      if (f.flame) { if (s.h2 <= 0) { f.flame = false; happen('flameout'); } } else f.air += (q / dt) * CLEARS * (1 - Math.exp(-dt / CLEARS));
    } else f.flame = false;
    // A short circuit keeps throwing sparks
    if (f.short && r.i > 1) { f.arc += dt; if (f.arc > 0.7) { f.arc = 0; spark(); } }
  }
  function spark() {
    const f = s.f; happen('spark');
    const pop = f.air >= LFL ? f.air : 0, tank = f.mix >= 3 ? f.mix : 0;
    if (f.burst || (!pop && !tank)) return;
    const big = tank > 0 || pop >= BIG;
    happen('bang', { size: Math.min(1, (pop + tank) / 14), big, why: tank ? 'mix' : 'leak' });
    f.air = 0;
    if (big) { Object.assign(f, { burst: true, leak: false, flame: false, short: false, mix: 0, limit: 0 }); s.h2 = s.o2 = 0; if (s.run) s.run = null; }
    else if (f.leak && s.h2 > 0.2) f.flame = true;
  }
  /* What the person can do wrong on purpose: 'short', 'swap' or 'leak' */
  function toggleFault(name) {
    const f = s.f; f[name] = !f[name];
    if (name === 'short') { f.arc = 0; if (f.short && readings().i > 1) spark(); }
    if (name === 'leak' && !f.leak) f.flame = false;
    if (name === 'swap') f.tripped = false;
    if (name === 'short' && !f.short) { f.tripped = false; f.limit = 0; }
  }

  /* Exp 4: electrolyse for a fixed time from empty tanks, then compare gas and energy. */
  function startRun() { repair(); zero(0, 0); s.run = { duration: s.duration }; s.running = true; }
  function finishRun(r) {
    record(r);
    const theory = (s.charge / (2 * F)) * r.vm;
    const faraday = theory ? s.madeH2 / theory : 0;
    s.runs.push({ v: s.dcVolts, i: s.charge / s.t, t: s.t, theory, made: s.madeH2, faraday, energy: r.v ? (faraday * E_TN) / r.v : 0 });
    s.run = null;
  }

  /* Exp 2, 3 and 5: record points on a characteristic curve. */
  const condition = () => (s.exp === 2 ? `${Math.round(s.brightness * 100)}% light, ${s.angle}°` : '');
  function addPoint() {
    const all = s.series[s.exp], r = readings(), label = condition();
    let cur = all.at(-1);
    if (!cur || cur.label !== label) { cur = { label, pts: [] }; all.push(cur); if (all.length > 3) all.shift(); }
    cur.pts = cur.pts.filter((q) => Math.abs(q.v - r.v) > 1e-4 || Math.abs(q.i - r.i) > 1e-5);
    cur.pts.push({ v: r.v, i: r.i, p: r.p });
    cur.pts.sort((a, b) => (s.exp === 5 ? a.i - b.i : a.v - b.v));
  }
  const clearPoints = () => { s.series[s.exp] = []; };
  const clearSeries = () => { const c = s.series[s.exp].at(-1); if (c && c.label === condition()) s.series[s.exp].pop(); };
  function sweepPlan() { // setpoints for an automatic measurement
    if (s.exp === 3) return Array.from({ length: 20 }, (_, k) => ({ dcVolts: +(k < 3 ? k * 0.5 : 1.2 + (k - 3) * 0.05).toFixed(2) })).filter((q) => q.dcVolts <= V_LIMIT);
    return Array.from({ length: 18 }, (_, k) => ({ load: 1 - k / 17 }));
  }

  function csv() {
    const rows = (head, list, f) => [head].concat(list.map((d) => f(d).join(','))).join('\n');
    if (s.exp === 4) return rows('voltage_V,mean_current_A,time_s,h2_theory_mL,h2_measured_mL,faraday_efficiency,energy_efficiency', s.runs, (d) => [d.v.toFixed(2), d.i.toFixed(4), d.t.toFixed(0), d.theory.toFixed(3), d.made.toFixed(3), d.faraday.toFixed(4), d.energy.toFixed(4)]);
    if (s.exp !== 1) return rows('series,voltage_V,current_A,power_W', s.series[s.exp].flatMap((q, k) => q.pts.map((d) => ({ ...d, k: q.label ? `"${q.label}"` : k + 1 }))), (d) => [d.k, d.v.toFixed(4), d.i.toFixed(4), d.p.toFixed(4)]);
    return rows('time_s,voltage_V,current_A,power_W,h2_mL,o2_mL,h2_rate_mL_min', s.log, (d) => [d.t.toFixed(1), d.v.toFixed(3), d.i.toFixed(4), d.p.toFixed(4), d.h2.toFixed(3), d.o2.toFixed(3), d.rH2.toFixed(3)]);
  }

  return { state: s, readings, step, reset, repair, toggleFault, spark, setExp, startRun, addPoint, clearPoints, clearSeries, sweepPlan, csv };
}

/* What the recorded points say. Each returns null until there is enough data. */
export function analyseSolar(pts) {
  if (!pts || pts.length < 5) return null;
  const voc = Math.max(...pts.map((d) => d.v)), isc = Math.max(...pts.map((d) => d.i));
  const best = pts.reduce((a, b) => (b.p > a.p ? b : a));
  if (!best.p) return null;
  return { voc, isc, best, fill: best.p / (voc * isc), ohm: best.v / best.i };
}
export function analyseElectrolyser(pts) { // straight-line fit to the steep part of the curve
  const top = Math.max(0, ...(pts ?? []).map((d) => d.i)), use = (pts ?? []).filter((d) => d.i > 0.3 * top && d.i > 0.1);
  if (use.length < 3) return null;
  const n = use.length, mv = use.reduce((a, d) => a + d.v, 0) / n, mi = use.reduce((a, d) => a + d.i, 0) / n;
  const slope = use.reduce((a, d) => a + (d.v - mv) * (d.i - mi), 0) / use.reduce((a, d) => a + (d.v - mv) ** 2, 0);
  const uz = mv - mi / slope;
  return { slope, uz, over: uz - E_REV, ohm: 1 / slope };
}
export function analyseFuelCell(pts) {
  if (!pts || pts.length < 5) return null;
  const best = pts.reduce((a, b) => (b.p > a.p ? b : a));
  if (!best.p) return null;
  return { ocv: Math.max(...pts.map((d) => d.v)), best, ohm: best.v / best.i, eff: (best.v / E_TN) * FC_FUEL_USE };
}
