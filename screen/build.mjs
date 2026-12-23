// Compiles the Backstage screen into static files the plugin serves. Run: npm run build
import fs from 'node:fs';
import { build } from 'esbuild';

const out = new URL('../plugin/lib/screen/', import.meta.url).pathname;
fs.rmSync(out, { recursive: true, force: true });
await build({
  entryPoints: { screen: 'src/main.tsx' },
  outdir: out,
  bundle: true,
  minify: true,
  format: 'esm',
  jsx: 'automatic',
  target: 'es2022',
  define: { 'process.env.NODE_ENV': '"production"' },
  external: ['/fonts/*'],
  legalComments: 'linked',
  logLevel: 'info',
});
fs.copyFileSync('src/index.html', out + 'index.html');
