// Physics for the J101 kit. No DOM and no three.js here, so it runs in tests.
export const F = 96485.332; // C/mol
export const R = 8.314462; // J/(mol K)
export const CAP = 30; // mL per tank
export const V_LIMIT = 2.0; // electrolyser rating, V
export const START = { h2: 2, o2: 1 }; // mL left in the tanks at reset, as in the original simulator

// Electrolyser I-V curve: almost no current below V0, then nearly a straight line.
// V0 and SLOPE are fitted so that 1.85 V gives 0.832 A, the original's reading.
const V0 = 1.55, SLOPE = 0.832 / 0.3, SOFT = 0.03;
export const FARADAY_EFF = 0.94; // fitted so that 0.832 A gives 6.14 mL/min

export function cellCurrent(v) {
  if (v <= 0) return 0;
  return SLOPE * SOFT * Math.log1p(Math.exp((v - V0) / SOFT));
}

// Solar module: 2.0 V open circuit, 350 mA, about 500 mW at the maximum power point.
const VOC = 2.0, ISC = 0.35, A = VOC / 11.2, I0 = ISC / Math.expm1(VOC / A);
export const irradiance = (brightness, angleDeg) =>
  brightness * Math.max(0, Math.cos((angleDeg * Math.PI) / 180));
export const solarCurrent = (v, g) => ISC * g - I0 * Math.expm1(v / A);

// Where the solar curve and the electrolyser curve cross.
export function solarOperatingPoint(g) {
  if (g <= 0) return { v: 0, i: 0 };
  let lo = 0, hi = 2.2;
  for (let k = 0; k < 50; k++) {
    const m = (lo + hi) / 2;
    if (solarCurrent(m, g) > cellCurrent(m)) lo = m; else hi = m;
  }
  return { v: lo, i: cellCurrent(lo) };
}

// Water vapour pressure in kPa (Buck equation).
export const vapourPressure = (t) =>
  0.61121 * Math.exp((18.678 - t / 234.5) * (t / (257.14 + t)));

// mL of gas per mol, collected over water at t °C and p kPa.
export const molarVolume = (t, p) => (R * (t + 273.15) * 1000) / (p - vapourPressure(t));

// The fan draws 10 mW; the fuel cell feeds it at about 0.85 V.
export const FAN_CURRENT = 0.01 / 0.85;

export function createSim() {
  const s = {
    source: 'dc', dcVolts: 1.85, brightness: 1, angle: 0, temp: 25, pressure: 101.3,
    fan: false, running: true, speed: 1,
  };
  const zero = () => Object.assign(s, {
    t: 0, h2: START.h2, o2: START.o2, madeH2: 0, madeO2: 0, charge: 0, energy: 0,
    log: [], nextLog: 0,
  });
  zero();

  function readings() {
    let v = s.dcVolts, i;
    if (s.source === 'dc') i = cellCurrent(v);
    else ({ v, i } = solarOperatingPoint(irradiance(s.brightness, s.angle)));
    const vm = molarVolume(s.temp, s.pressure);
    const rH2 = ((FARADAY_EFF * i) / (2 * F)) * vm * 60;
    const fanOn = s.fan && s.h2 > 0.02 && s.o2 > 0.01;
    return {
      v, i, p: v * i, rH2, rO2: rH2 / 2, fanOn, vm,
      ratio: s.madeO2 > 1e-9 ? s.madeH2 / s.madeO2 : 0,
      nTheory: (s.charge / (2 * F)) * 1000,
      nCollected: (s.madeH2 / vm) * 1000,
      overVolt: v > V_LIMIT + 1e-6,
      full: s.h2 >= CAP - 1e-6,
    };
  }

  function record(r) {
    s.log.push({ t: s.t, v: r.v, i: r.i, p: r.p, h2: s.h2, o2: s.o2, rH2: r.rH2 });
    if (s.log.length > 4000) s.log = s.log.filter((_, k) => k % 2 === 0);
    s.nextLog = s.t + Math.max(0.5, s.t / 400);
  }

  function step(dt) {
    const r = readings();
    if (!s.log.length) record(r);
    const used = r.fanOn ? (FAN_CURRENT / (2 * F)) * r.vm * dt : 0;
    const h2 = (r.rH2 / 60) * dt;
    s.t += dt;
    s.charge += r.i * dt;
    s.energy += r.p * dt;
    s.madeH2 += h2;
    s.madeO2 += h2 / 2;
    s.h2 = Math.min(CAP, Math.max(0, s.h2 + h2 - used)); // extra gas bubbles away
    s.o2 = Math.min(CAP, Math.max(0, s.o2 + h2 / 2 - used / 2));
    if (s.t >= s.nextLog) record(readings());
  }

  const csv = () => ['time_s,voltage_V,current_A,power_W,h2_mL,o2_mL,h2_rate_mL_min']
    .concat(s.log.map((d) => [d.t.toFixed(1), d.v.toFixed(3), d.i.toFixed(4), d.p.toFixed(4),
      d.h2.toFixed(3), d.o2.toFixed(3), d.rH2.toFixed(3)].join(','))).join('\n');

  return { state: s, readings, step, reset: zero, csv };
}
