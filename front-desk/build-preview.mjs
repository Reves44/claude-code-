// Writes a browser-only demo of the app to the folder given: node build-preview.mjs out
import { cp, readFile, writeFile } from 'node:fs/promises';
const out = process.argv[2]; if (!out) throw new Error('Usage: node build-preview.mjs <folder>');
await cp(new URL('public', import.meta.url), out, { recursive: true, filter: f => !f.endsWith('widget.js') });
await writeFile(`${out}/index.html`, (await readFile(`${out}/index.html`, 'utf8')).replace('<html lang="en">', '<html lang="en" data-mode="preview">').replace('"/style.css"', '"style.css"').replace('"/app.js"', '"app.js"'));
