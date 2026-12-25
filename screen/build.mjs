// Compiles the Backstage screen into static files the plugin serves. Run: npm run build
import fs from 'node:fs';
import { build } from 'esbuild';

// The component library builds every component it has as the screen loads, so the ones the screen never uses stay
// in the bundle. Marking those top-level calls and objects as free of side effects lets esbuild drop them. The
// library's own files are not changed, so a theme update stays a straight copy.
const CALLS = /(?<![\w.])(themePart|themeContainer|themeRoot|createContext|Object\.assign|forwardRef|React\.forwardRef|memo)\(/g;
const dropUnused = {
  name: 'drop-unused-components',
  setup(b) {
    b.onLoad({ filter: /components\/graphical\/components\/library\/(primitives|consumer)\.tsx$/ }, ({ path }) => ({
      loader: 'tsx',
      contents: fs.readFileSync(path, 'utf8')
        .replace(CALLS, (call, _, at, all) => (/function\s+$/.test(all.slice(Math.max(0, at - 12), at)) ? call : '/* @__PURE__ */ ' + call))
        .replace(/^export const (\w+) = \{\n([\s\S]*?)\n\};/gm, 'export const $1 = /* @__PURE__ */ (() => ({\n$2\n}))();'),
    }));
  },
};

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
  plugins: [dropUnused],
  logLevel: 'info',
});
fs.copyFileSync('src/index.html', out + 'index.html');
