import test from 'node:test';
import assert from 'node:assert/strict';
import { CHAPTERS, DURATION, cameraAt, chapterAt } from '../src/tour.js';
import { SPEECH } from '../src/narration.js';

test('every second of the tour has a valid camera', () => {
  for (let t = 0; t < DURATION; t += 0.05) {
    const p = cameraAt(t);
    assert.ok([...p.at, p.az, p.el, p.w, p.h].every(Number.isFinite), `at ${t}`);
    assert.ok(p.w > 2 && p.w < 110 && p.el > -60 && p.el < 80, `at ${t}`);
  }
});
test('the camera never jumps between stops, except across a fade', () => {
  for (const [k, c] of CHAPTERS.entries()) {
    if (!k || c.cut || c.inside) continue;
    const a = cameraAt(c.start - 0.001), b = cameraAt(c.start + 0.001);
    assert.ok(Math.hypot(...a.at.map((v, i) => v - b.at[i])) < 0.05, c.id);
    assert.ok(Math.abs(a.w - b.w) < 0.1 && Math.abs(a.az - b.az) < 0.1, c.id);
  }
});
test('chapters follow each other without gaps', () => {
  assert.equal(chapterAt(0), 0); assert.equal(chapterAt(DURATION), CHAPTERS.length - 1);
  CHAPTERS.forEach((c, k) => assert.equal(chapterAt(c.start), k));
});
test('the recorded narration matches the script', () => {
  for (const c of CHAPTERS) assert.deepEqual(SPEECH[c.id]?.map(([text]) => text), c.say, `${c.id}: run scripts/tour_audio.py`);
});
test('sentences and callouts stay inside their chapter, and never overlap', () => {
  for (const c of CHAPTERS) {
    c.lines.forEach((l, k) => { assert.ok(l.b > l.a && l.b < c.d, c.id); if (k) assert.ok(l.a > c.lines[k - 1].b, c.id); });
    for (const p of c.pins) assert.ok(p.a >= 0 && p.b > p.a + 0.8 && p.b <= c.d, `${c.id}: ${p.text}`);
  }
});
