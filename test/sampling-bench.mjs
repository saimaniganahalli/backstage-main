// Sampling cost on a heavy page: N styled elements, cap 250. Usage: node sampling-bench.mjs [N]
import { createRequire } from 'node:module';
import { sampleStyles } from '../plugin/lib/sample.mjs';
const require = createRequire(process.env.PW_FROM || import.meta.url);
const { chromium } = require('playwright-core');
const N = Number(process.argv[2] || 5000);
const b = await chromium.launch({ headless: true, executablePath: process.env.BACKSTAGE_CHROME || undefined, channel: process.env.BACKSTAGE_CHROME ? undefined : 'chrome' });
const page = await (await b.newContext({ viewport: { width: 1280, height: 800 } })).newPage();
await page.setContent(`<style>.c{display:inline-block;margin:2px;padding:4px;border-radius:6px;font:13px system-ui}</style><body>${Array.from({ length: N }, (_, i) => `<div class="c" style="color:hsl(${i % 360} 60% 40%);background:hsl(${(i * 7) % 360} 70% 95%)">Item ${i}</div>`).join('')}</body>`);
const runs = [];
for (let i = 0; i < 20; i++) runs.push(await sampleStyles(page));
const q = (a, p) => a.slice().sort((x, y) => x - y)[Math.floor(p * (a.length - 1))];
const inPage = runs.map(r => r.inPageMs), rt = runs.map(r => r.roundTripMs);
console.log(JSON.stringify({ elements: N, sampled: runs[0].sampled, visited: runs[0].visited, inPageMs: { p50: q(inPage, .5), p95: q(inPage, .95) }, roundTripMs: { p50: q(rt, .5), p95: q(rt, .95) } }));
await b.close();
