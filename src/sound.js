// Plays the tour's narration and sound effects. While they play, they are the clock:
// the picture follows the voice, so the two can't drift apart on a slow device.
export function createSound(files) {
  const tracks = files.map((src) => { const a = new Audio(); a.preload = 'none'; a.src = src; a.preservesPitch = true; return a; });
  const [voice] = tracks;
  let failed = false, wanted = false, since = 0;
  voice.addEventListener('error', () => { failed = true; });
  // Some hosts can't send part of a file, which makes seeking impossible. Load it whole there.
  for (const a of tracks) a.addEventListener('loadedmetadata', async () => {
    if (a.src.startsWith('blob:') || (a.seekable.length && a.seekable.end(0) > 1)) return;
    try { const r = await fetch(a.src), at = a.currentTime; a.src = URL.createObjectURL(await r.blob()); a.currentTime = at; if (wanted) a.play().catch(() => {}); } catch { /* keep the original */ }
  });
  return {
    play(t) {
      wanted = true; failed = false; since = performance.now();
      for (const a of tracks) { a.currentTime = t; a.play().catch(() => { if (a === voice && wanted) failed = true; }); }
    },
    pause() { wanted = false; for (const a of tracks) a.pause(); },
    seek(t) { for (const a of tracks) a.currentTime = t; },
    mute(k, on) { tracks[k].muted = on; },
    // Given the picture's time and the time passed, returns where the picture should be now
    follow(t, dt) {
      if (!wanted || failed || voice.ended) return t + dt;
      if (voice.readyState < 3 || voice.seeking) return performance.now() - since < 6000 ? t : t + dt; // still loading: wait, but not forever
      const fx = tracks[1]; if (fx && !fx.ended && fx.readyState >= 3 && !fx.seeking && Math.abs(fx.currentTime - voice.currentTime) > 0.12) fx.currentTime = voice.currentTime;
      const gap = voice.currentTime - (t + dt);
      return Math.abs(gap) > 0.2 ? voice.currentTime : t + dt + gap * 0.15;
    },
  };
}

// Sounds for faults, made on the spot. Browsers allow them only after the person has clicked something.
export function createFaultSound() {
  let ctx = null, out = null, on = true, hissing = null;
  const start = () => { if (!ctx) { ctx = new (window.AudioContext ?? window.webkitAudioContext)(); out = ctx.createDynamicsCompressor(); out.threshold.value = -10; out.ratio.value = 8; const g = ctx.createGain(); g.gain.value = 2; out.connect(g).connect(ctx.destination); } if (ctx.state === 'suspended') ctx.resume(); return ctx; };
  const noise = (d) => { const b = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * d), ctx.sampleRate), x = b.getChannelData(0); for (let k = 0; k < x.length; k++) x[k] = Math.random() * 2 - 1; const n = ctx.createBufferSource(); n.buffer = b; return n; };
  // One burst of filtered noise, or one falling tone
  function burst({ at = 0, d = 0.3, f = 1000, to = f, q = 0.7, type = 'bandpass', g = 0.5, rise = 0.001 }) {
    const t = ctx.currentTime + at, n = noise(d + 0.05), w = ctx.createBiquadFilter(), v = ctx.createGain();
    w.type = type; w.Q.value = q; w.frequency.setValueAtTime(f, t); w.frequency.exponentialRampToValueAtTime(to, t + d);
    v.gain.setValueAtTime(0.0001, t); v.gain.exponentialRampToValueAtTime(g, t + rise); v.gain.exponentialRampToValueAtTime(0.0001, t + d); n.connect(w).connect(v).connect(out); n.start(t); n.stop(t + d + 0.05);
  }
  function tone({ at = 0, d = 0.2, f = 200, to = f, g = 0.4, type = 'sine' }) {
    const t = ctx.currentTime + at, o = ctx.createOscillator(), v = ctx.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(to, t + d);
    v.gain.setValueAtTime(0.0001, t); v.gain.exponentialRampToValueAtTime(g, t + 0.004); v.gain.exponentialRampToValueAtTime(0.0001, t + d); o.connect(v).connect(out); o.start(t); o.stop(t + d + 0.02);
  }
  const play = (fn) => { if (!on) return; try { start(); fn(); } catch { /* no sound on this device */ } };
  return {
    spark: () => play(() => { for (let k = 0; k < 5; k++) burst({ at: k * 0.018 + Math.random() * 0.02, d: 0.03, f: 3500 + Math.random() * 4000, q: 1.2, g: 0.35 }); }),
    bang: (size, big) => play(() => {
      const k = 0.55 + 0.45 * size;
      burst({ d: 0.05, f: 5200, to: 1500, g: 0.9 * k }); burst({ d: big ? 0.9 : 0.35, f: big ? 1400 : 2000, to: 90, type: 'lowpass', g: 1.1 * k }); tone({ d: big ? 0.7 : 0.25, f: big ? 130 : 190, to: 34, g: 0.95 * k });
      if (big) { for (let j = 0; j < 14; j++) burst({ at: 0.12 + Math.random() * 0.9, d: 0.06, f: 2600 + Math.random() * 4200, q: 7, g: 0.16 }); burst({ at: 0.1, d: 1.1, f: 900, to: 300, g: 0.14, rise: 0.05 }); }
    }),
    burn: () => play(() => { burst({ d: 0.05, f: 2600, g: 0.4 }); burst({ at: 0.05, d: 1.6, f: 5200, to: 2400, g: 0.13, rise: 0.08 }); }),
    trip: () => play(() => { tone({ d: 0.04, f: 1500, to: 500, g: 0.5, type: 'square' }); burst({ d: 0.03, f: 2300, g: 0.6 }); for (const k of [0, 1, 2]) tone({ at: 0.25 + k * 0.28, d: 0.16, f: 1850, g: 0.11, type: 'triangle' }); }),
    alarm: () => play(() => { for (const k of [0, 1]) tone({ at: k * 0.2, d: 0.13, f: 2450, g: 0.12, type: 'triangle' }); }),
    hiss(want) {
      if (want && on && !hissing) play(() => { const n = noise(2), w = ctx.createBiquadFilter(), v = ctx.createGain(); n.loop = true; w.type = 'highpass'; w.frequency.value = 3800; v.gain.value = 0.0001; v.gain.linearRampToValueAtTime(0.035, ctx.currentTime + 0.2); n.connect(w).connect(v).connect(out); n.start(); hissing = { n, v }; });
      else if ((!want || !on) && hissing) { const { n, v } = hissing; hissing = null; v.gain.cancelScheduledValues(ctx.currentTime); v.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.05); n.stop(ctx.currentTime + 0.4); }
    },
    set on(x) { on = x; if (!x) this.hiss(false); }, get on() { return on; },
    wake: () => { try { start(); } catch { /* no sound */ } },
  };
}
