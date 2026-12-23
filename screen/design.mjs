// Builds and serves the design-system page, for auditing and never shipped. Run: npm run design [port]
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { context } from 'esbuild';

const here = path.dirname(new URL(import.meta.url).pathname);
const out = path.join(here, '..', '.context', 'design');
const fonts = path.join(here, '..', 'plugin', 'lib', 'fonts');
const port = Number(process.argv[2]) || 47990;

fs.rmSync(out, { recursive: true, force: true });
const ctx = await context({
  entryPoints: { design: path.join(here, 'design/main.tsx') },
  outdir: out, bundle: true, format: 'esm', jsx: 'automatic', target: 'es2022',
  define: { 'process.env.NODE_ENV': '"development"' }, external: ['/fonts/*'], logLevel: 'warning',
});
await ctx.rebuild();
fs.writeFileSync(path.join(out, 'index.html'), '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Design system</title><link rel="stylesheet" href="/design.css"></head><body><div id="root"></div><script type="module" src="/design.js"></script></body></html>');
// Edits show on the next reload.
await ctx.watch();

const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2' };
http.createServer((req, res) => {
  const url = new URL(req.url, 'http://x').pathname;
  const file = url.startsWith('/fonts/') ? path.join(fonts, path.basename(url)) : path.join(out, url === '/' ? 'index.html' : path.basename(url));
  fs.readFile(file, (err, data) => {
    if (err) { res.writeHead(404); res.end(); return; }
    res.writeHead(200, { 'content-type': types[path.extname(file)] ?? 'application/octet-stream' });
    res.end(data);
  });
}).listen(port, '127.0.0.1', () => console.log(`Design system on http://127.0.0.1:${port}/`));
