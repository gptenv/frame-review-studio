import { readFile, writeFile, mkdir } from 'node:fs/promises';
const html = await readFile(new URL('./studio.html', import.meta.url), 'utf8');
const script = await readFile(new URL('./studio.js', import.meta.url), 'utf8');
const page = html.replace('<!--SCRIPT-->', `<script type="module">${script}</script>`);
const handler = await readFile(new URL('./handler.mjs', import.meta.url), 'utf8');
await writeFile(new URL('./worker.mjs', import.meta.url), `${handler}\nconst PAGE = ${JSON.stringify(page)};\n`);
await mkdir(new URL('./docs/', import.meta.url), {recursive:true});
await writeFile(new URL('./docs/index.html', import.meta.url), page);
