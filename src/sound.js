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
