import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

// The build is one index.html plus the tour's audio files, so any static host can serve it.
export default defineConfig({ base: './', plugins: [viteSingleFile()] });
