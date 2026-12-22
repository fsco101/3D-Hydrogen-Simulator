import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

// The build is one self-contained index.html, so any static host can serve it.
export default defineConfig({ base: './', plugins: [viteSingleFile()] });
