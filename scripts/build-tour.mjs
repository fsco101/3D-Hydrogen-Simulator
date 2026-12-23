// Turns the built site into a HyperFrames composition (tour/index.html).
// The page is the same app; data-film hides the panel and lets HyperFrames drive the clock.
import { cp, mkdir, readFile, writeFile } from 'node:fs/promises';
import { DURATION } from '../src/tour.js';

const root = `<div id="root" data-composition-id="tour" data-start="0" data-duration="${DURATION}" data-width="1280" data-height="720" data-fps="30" data-no-timeline>`;
let html = await readFile('dist/index.html', 'utf8');
const swap = (from, to) => { if (!html.includes(from)) throw new Error(`Not found in the build: ${from}`); html = html.replace(from, () => to); };
swap('<body>', `<body data-film>\n${root}`);
const track = (id, k) => `<audio id="${id}" src="audio/${id}.mp3" data-start="0" data-duration="${DURATION}" data-track-index="${k}" data-volume="1"></audio>\n`;
swap('</body>', `${track('voice', 1)}${track('effects', 2)}</div>\n</body>`);
await mkdir('tour', { recursive: true });
await cp('public/audio', 'tour/audio', { recursive: true });
await writeFile('tour/index.html', html);
console.log(`tour/index.html, ${DURATION} seconds`);
