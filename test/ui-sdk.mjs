// The design system's controls behave as ui-sdk's do: the keys, the focus, and what a screen reader is told.
// The system is Base UI with the theme on it; where Base UI's default differs, the system sets ui-sdk's.
// Renders the system's own components alone, in a real browser. No daemon, no network.
//   node test/ui-sdk.mjs
import fs from 'node:fs';
import os from 'node:os';
import http from 'node:http';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const repo = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const screen = path.join(repo, 'screen');
const require = createRequire(path.join(repo, 'plugin', 'package.json'));
const { chromium } = require('playwright-core');
const { build } = await import(path.join(screen, 'node_modules', 'esbuild', 'lib', 'main.js'));
const PORT = 47958;
const root = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'bs-uisdk-')));

fs.writeFileSync(path.join(root, 'harness.tsx'), `
import { createRoot } from 'react-dom/client';
import { GraphicalProvider, theme, Button, Input, Toggle, ToggleGroup, Checkbox, Radio, RadioGroup, Popover, Dialog, AlertDialog, Tooltip, Tabs, Slider, Progress, Collapsible, Select, Autocomplete, Listbox, PasswordField } from ${JSON.stringify(path.join(screen, 'components', 'graphical'))};
import ${JSON.stringify(path.join(screen, 'components', 'graphical', 'styles.css'))};
const fruits = ['Apple', 'Banana', 'Cherry', 'Grape', 'Lemon'];
createRoot(document.getElementById('root')!).render(
  <GraphicalProvider document={theme} colorMode="light">
    <div style={{ padding: 16, display: 'grid', gap: 12, justifyItems: 'start' }}>
      <div id="toggle"><Toggle aria-label="Star">Star</Toggle></div>
      <div id="group"><ToggleGroup aria-label="Size" defaultValue={['one']}><Toggle value="one">One</Toggle><Toggle value="two">Two</Toggle><Toggle value="three">Three</Toggle></ToggleGroup></div>
      <div id="check"><Checkbox.Row><Checkbox.Root aria-label="Agree" /><span>Agree</span></Checkbox.Row></div>
      <div id="radio"><RadioGroup aria-label="Pick" defaultValue="x">{['x', 'y', 'z'].map(v => <RadioGroup.Row key={v}><Radio.Root value={v}><Radio.Indicator /></Radio.Root><RadioGroup.Label>{v}</RadioGroup.Label></RadioGroup.Row>)}</RadioGroup></div>
      <div id="popover"><Popover.Root><Popover.Trigger render={<Button />}>Open popover</Popover.Trigger><Popover.Portal><Popover.Positioner sideOffset={8}><Popover.Popup><Popover.Title>Pop title</Popover.Title><Input aria-label="inside" /><Popover.Close render={<Button />}>Close popover</Popover.Close></Popover.Popup></Popover.Positioner></Popover.Portal></Popover.Root></div>
      <div id="dialog"><Dialog.Root><Dialog.Trigger render={<Button />}>Open dialog</Dialog.Trigger><Dialog.Portal><Dialog.Backdrop /><Dialog.Popup><Dialog.Title>Dialog title</Dialog.Title><Dialog.Description>Dialog words</Dialog.Description><Input aria-label="dialog field" /><Dialog.Close render={<Button />}>Close dialog</Dialog.Close></Dialog.Popup></Dialog.Portal></Dialog.Root></div>
      <div id="alert"><AlertDialog.Root><AlertDialog.Trigger render={<Button />}>Open alert</AlertDialog.Trigger><AlertDialog.Portal><AlertDialog.Backdrop /><AlertDialog.Popup><AlertDialog.Title>Sure?</AlertDialog.Title><AlertDialog.Description>It cannot be undone</AlertDialog.Description><AlertDialog.Close render={<Button />}>Cancel</AlertDialog.Close></AlertDialog.Popup></AlertDialog.Portal></AlertDialog.Root></div>
      <div id="tooltip"><Tooltip.Root><Tooltip.Trigger render={<Button aria-label="Info icon" />}>i</Tooltip.Trigger><Tooltip.Portal><Tooltip.Positioner sideOffset={8}><Tooltip.Popup>Tip words</Tooltip.Popup></Tooltip.Positioner></Tooltip.Portal></Tooltip.Root></div>
      <div id="tabs"><Tabs.Root defaultValue="a"><Tabs.List aria-label="Letters"><Tabs.Tab value="a">A</Tabs.Tab><Tabs.Tab value="b">B</Tabs.Tab><Tabs.Tab value="c">C</Tabs.Tab></Tabs.List><Tabs.Panel value="a">Panel A</Tabs.Panel><Tabs.Panel value="b">Panel B</Tabs.Panel><Tabs.Panel value="c">Panel C</Tabs.Panel></Tabs.Root></div>
      <div id="slider" style={{ width: 300 }}><Slider.Root defaultValue={30} min={0} max={100} step={1}><Slider.Control><Slider.Track><Slider.Indicator /><Slider.Thumb aria-label="Volume" /></Slider.Track></Slider.Control></Slider.Root></div>
      <div id="progress" style={{ width: 300 }}><Progress.Root value={40} max={100} aria-label="Export"><Progress.Track><Progress.Indicator /></Progress.Track></Progress.Root></div>
      <div id="collapsible"><Collapsible.Root><Collapsible.Trigger>More</Collapsible.Trigger><Collapsible.Panel>Hidden words</Collapsible.Panel></Collapsible.Root></div>
      <div id="select"><Select.Root items={[{ value: 'a', label: 'Alpha' }, { value: 'b', label: 'Beta' }, { value: 'c', label: 'Gamma' }]} defaultValue="b" modal={false}><Select.Trigger aria-label="Letter"><span><Select.Value /></span><Select.Icon /></Select.Trigger><Select.Portal><Select.Positioner><Select.Popup>{[['a', 'Alpha'], ['b', 'Beta'], ['c', 'Gamma']].map(([v, l]) => <Select.Item key={v} value={v}><Select.ItemText>{l}</Select.ItemText><Select.ItemIndicator /></Select.Item>)}</Select.Popup></Select.Positioner></Select.Portal></Select.Root></div>
      <div id="auto"><Autocomplete.Root items={fruits}><Autocomplete.Input aria-label="Fruit" /><Autocomplete.Portal><Autocomplete.Positioner sideOffset={8}><Autocomplete.Popup><Autocomplete.List>{(f: string) => <Autocomplete.Item key={f} value={f}>{f}</Autocomplete.Item>}</Autocomplete.List></Autocomplete.Popup></Autocomplete.Positioner></Autocomplete.Portal></Autocomplete.Root></div>
      <div id="listbox"><Listbox.Root defaultValue="b"><Listbox.Label>Letters list</Listbox.Label><Listbox.List style={{ width: 200 }}>{[['a', 'Alpha'], ['b', 'Beta'], ['c', 'Gamma']].map(([v, l]) => <Listbox.Item key={v} value={v}><span>{l}</span><Listbox.ItemIndicator /></Listbox.Item>)}</Listbox.List></Listbox.Root></div>
      <div id="filter"><Select.FilterProvider><Select.Root items={fruits.map(f => ({ value: f, label: f }))} defaultValue="Apple" modal={false}><Select.Trigger aria-label="Filtered fruit" style={{ width: 200 }}><span><Select.Value /></span><Select.Icon /></Select.Trigger><Select.Portal><Select.Positioner><Select.Popup><Select.Input aria-label="Filter fruit" /><Select.Empty>Nothing matches.</Select.Empty><Select.List>{fruits.map(f => <Select.Item key={f} value={f}><Select.ItemText>{f}</Select.ItemText><Select.ItemIndicator /></Select.Item>)}</Select.List></Select.Popup></Select.Positioner></Select.Portal></Select.Root></Select.FilterProvider></div>
      <div id="password"><PasswordField.Root><PasswordField.Group style={{ width: 240 }}><PasswordField.Input aria-label="Secret" defaultValue="seedling" /><PasswordField.Toggle /></PasswordField.Group></PasswordField.Root></div>
    </div>
  </GraphicalProvider>,
);
`);
await build({
  entryPoints: [path.join(root, 'harness.tsx')], outdir: path.join(root, 'out'), bundle: true, format: 'esm', jsx: 'automatic', target: 'es2022',
  define: { 'process.env.NODE_ENV': '"development"' }, external: ['/fonts/*'], logLevel: 'error',
  alias: { react: path.join(screen, 'node_modules', 'react'), 'react-dom': path.join(screen, 'node_modules', 'react-dom') },
  nodePaths: [path.join(screen, 'node_modules')], loader: { '.woff2': 'dataurl' },
});
fs.writeFileSync(path.join(root, 'out', 'index.html'), '<!doctype html><html lang="en"><head><meta charset="utf-8"><link rel="stylesheet" href="harness.css"></head><body><div id="root"></div><script type="module" src="harness.js"></script></body></html>');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };
const server = http.createServer((q, r) => {
  const file = path.join(root, 'out', q.url === '/' ? 'index.html' : path.basename(q.url.split('?')[0]));
  fs.readFile(file, (e, d) => { if (e) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'content-type': types[path.extname(file)] || 'application/octet-stream' }); r.end(d); });
}).listen(PORT, '127.0.0.1');

let failed = 0;
const check = (ok, name, detail = '') => { if (!ok) failed++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${ok || !detail ? '' : '  (' + detail + ')'}`); };
const sleep = ms => new Promise(r => setTimeout(r, ms));
let browser;
try {
  browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1000, height: 1200 } });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text().slice(0, 200)); });
  await page.goto(`http://127.0.0.1:${PORT}/`);
  await page.waitForSelector('#toggle button');
  await sleep(300);

  const press = async key => { await page.keyboard.press(key); await sleep(120); };
  const attr = (sel, name) => page.locator(sel).first().getAttribute(name);
  const list = (sel, name) => page.locator(sel).evaluateAll((els, n) => els.map(e => e.getAttribute(n)), name);
  const where = () => page.evaluate(() => { const a = document.activeElement; return a && a !== document.body ? (a.getAttribute('aria-label') || a.textContent || '').trim().slice(0, 24) : 'body'; });
  const shut = async () => { await page.keyboard.press('Escape'); await page.mouse.click(990, 1190); await sleep(250); };
  const visible = text => page.getByText(text, { exact: true }).filter({ visible: true }).count();

  // Toggle and a group of them
  const star = page.locator('#toggle button');
  await star.focus(); await press('Space'); const afterSpace = await attr('#toggle button', 'aria-pressed'); await press('Enter'); const afterEnter = await attr('#toggle button', 'aria-pressed');
  check(afterSpace === 'true' && afterEnter === 'false', 'a toggle is pressed by Space and Enter, and says so with aria-pressed', `${afterSpace} ${afterEnter}`);
  const stops = await list('#group button', 'tabindex');
  check(stops.join() === '0,-1,-1', 'a group of toggles is one tab stop', stops.join());
  await page.locator('#group button').first().focus(); await press('ArrowRight');
  check((await where()) === 'Two' && (await list('#group button', 'aria-pressed')).join() === 'true,false,false', 'arrow keys move focus in a group without pressing', await where());
  await press('End'); const end = await where(); await press('Home'); const home = await where(); await press('ArrowLeft');
  check(end === 'Three' && home === 'One' && (await where()) === 'Three', 'Home and End go to the ends, and the arrows wrap', `${end} ${home}`);

  // Checkbox and radios
  const box = page.locator('#check [role=checkbox]');
  await box.focus(); await press('Enter'); const enter = await box.getAttribute('aria-checked'); await press('Space');
  check(enter === 'false' && (await box.getAttribute('aria-checked')) === 'true', 'a checkbox is checked by Space and not by Enter', enter);
  const radios = page.locator('#radio [role=radio]');
  check((await list('#radio [role=radio]', 'tabindex')).join() === '0,-1,-1', 'radios are one tab stop, on the checked one');
  await radios.first().focus(); await press('ArrowDown');
  check((await list('#radio [role=radio]', 'aria-checked')).join() === 'false,true,false', 'arrow keys check the next radio');
  await press('ArrowDown'); await press('ArrowDown');
  check((await list('#radio [role=radio]', 'aria-checked')).join() === 'true,false,false', 'and wrap round to the first');

  // Popover
  const trigger = page.getByRole('button', { name: 'Open popover' });
  check((await trigger.getAttribute('aria-haspopup')) === 'dialog' && (await trigger.getAttribute('aria-expanded')) === 'false', 'a popover trigger says it opens a dialog, and is not expanded');
  await trigger.focus(); await press('Enter'); await sleep(250);
  const pop = page.locator('[role=dialog]').filter({ hasText: 'Pop title' });
  check(await pop.count() === 1 && (await trigger.getAttribute('aria-expanded')) === 'true', 'Enter opens it, and the trigger is expanded');
  check(await pop.evaluate(e => document.getElementById(e.getAttribute('aria-labelledby') || '')?.textContent) === 'Pop title', 'its title names it');
  check((await where()) === 'inside', 'focus goes to the first thing inside', await where());
  await press('Escape'); await sleep(250);
  check(await pop.count() === 0 && (await where()) === 'Open popover', 'Escape shuts it and focus returns to the trigger', await where());

  // Dialog and alert dialog
  for (const [name, open, title, role, first] of [['dialog', 'Open dialog', 'Dialog title', 'dialog', null], ['alert dialog', 'Open alert', 'Sure?', 'alertdialog', 'Cancel']]) {
    const opener = page.getByRole('button', { name: open });
    await opener.focus(); await press('Enter'); await sleep(300);
    const d = page.locator(`[role=${role}]`).filter({ hasText: title });
    check(await d.count() === 1 && (await d.getAttribute('aria-modal')) === 'true', `a ${name} is marked aria-modal`);
    check(await d.evaluate(e => !!document.getElementById(e.getAttribute('aria-labelledby') || '') && !!document.getElementById(e.getAttribute('aria-describedby') || '')), `a ${name} is named by its title and described by its words`);
    if (first) check((await where()) === first, `a ${name} opens on its least harmful answer`, await where());
    const seen = new Set(); for (let i = 0; i < 6; i++) { await press('Tab'); seen.add(await where()); }
    check(!seen.has('body') && ![...seen].some(s => /^Open (popover|dialog|alert)$/.test(s)), `Tab stays inside a ${name}`, [...seen].join(' | '));
    await press('Escape'); await sleep(300);
    check(await d.count() === 0 && (await where()) === open, `Escape shuts a ${name} and focus returns to its trigger`, await where());
  }

  // Tooltip
  const info = page.getByRole('button', { name: 'Info icon' });
  check(!(await info.getAttribute('aria-describedby')), 'a tooltip trigger points at nothing while the tip is shut');
  await info.hover(); await sleep(1100);
  const tip = page.locator('[role=tooltip]').filter({ hasText: 'Tip words' });
  check(await tip.count() === 1 && await visible('Tip words') === 1, 'resting on the trigger shows a tip with the tooltip role');
  const tipId = await tip.getAttribute('id');
  check(!!tipId && (await info.getAttribute('aria-describedby')) === tipId, 'and the trigger is described by it while it is open');
  await page.mouse.move(900, 1100); await sleep(500);
  check(await visible('Tip words') === 0 && !(await info.getAttribute('aria-describedby')), 'leaving shuts it, and the trigger points at nothing again');
  await info.focus(); await press('Tab'); await press('Shift+Tab'); await sleep(400);
  check(await visible('Tip words') === 1, 'keyboard focus shows the tip at once');
  await press('Escape'); await sleep(300);
  check(await visible('Tip words') === 0 && (await where()) === 'Info icon', 'Escape shuts it and leaves focus on the trigger');

  // Tabs
  const tabs = page.locator('#tabs [role=tab]');
  check((await list('#tabs [role=tab]', 'tabindex')).join() === '0,-1,-1', 'tabs are one tab stop, on the selected tab');
  await tabs.first().focus(); await press('ArrowRight');
  check((await list('#tabs [role=tab]', 'aria-selected')).join() === 'false,true,false' && await visible('Panel B') === 1, 'an arrow key selects the tab it reaches (automatic)');
  await press('End');
  check((await list('#tabs [role=tab]', 'aria-selected')).join() === 'false,false,true', 'End selects the last tab');
  await press('ArrowRight');
  check((await list('#tabs [role=tab]', 'aria-selected')).join() === 'true,false,false', 'and the arrows wrap round');
  check((await attr('#tabs [role=tabpanel]', 'aria-labelledby')) === (await attr('#tabs [role=tab][aria-selected=true]', 'id')), 'the panel is labelled by its tab');

  // Slider
  const thumb = page.locator('#slider input[type=range]');
  const val = () => thumb.inputValue();
  await thumb.focus(); await press('ArrowRight'); const r1 = await val(); await press('ArrowUp'); const r2 = await val(); await press('ArrowLeft'); const r3 = await val(); await press('PageUp'); const r4 = await val(); await press('Home'); const r5 = await val(); await press('End'); const r6 = await val();
  check([r1, r2, r3, r4, r5, r6].join() === '31,32,31,41,0,100', 'a slider steps by one with the arrows, ten with PageUp, and Home and End go to the ends', [r1, r2, r3, r4, r5, r6].join());

  // Progress, collapsible
  const bar = page.locator('#progress [role=progressbar]');
  check((await bar.getAttribute('aria-valuenow')) === '40' && (await bar.getAttribute('aria-valuemax')) === '100' && !!(await bar.getAttribute('aria-label')), 'a progress bar reports its value and range and has a name');
  const more = page.locator('#collapsible button');
  check((await more.getAttribute('aria-expanded')) === 'false' && await visible('Hidden words') === 0, 'a collapsible starts shut');
  await more.focus(); await press('Enter'); await sleep(250);
  check((await more.getAttribute('aria-expanded')) === 'true' && await visible('Hidden words') === 1 && (await where()) === 'More', 'Enter opens it and focus stays on the trigger');
  await press('Space'); await sleep(250);
  check((await more.getAttribute('aria-expanded')) === 'false', 'Space shuts it');

  // Select
  const pick = page.locator('#select [role=combobox]');
  check((await pick.getAttribute('aria-haspopup')) === 'listbox' && (await pick.getAttribute('aria-expanded')) === 'false', 'a select is a combobox that has a listbox');
  await pick.focus();
  let opened = true;
  for (const key of ['Enter', 'Space', 'ArrowDown']) { await press(key); await sleep(200); opened = opened && (await page.locator('[role=listbox]:visible:not(#listbox *)').count()) === 1 && (await where()) === 'Beta'; await press('Escape'); await sleep(250); }
  check(opened, 'Enter, Space and ArrowDown open it on the chosen item');
  await press('Enter'); await sleep(200); await press('End'); const last = await where(); await press('Home'); const first = await where(); await page.keyboard.type('g'); await sleep(150); const typed = await where();
  check(last === 'Gamma' && first === 'Alpha' && typed === 'Gamma', 'End, Home and typing a letter move through the items', `${last} ${first} ${typed}`);
  await press('Enter'); await sleep(300);
  check((await pick.textContent()).includes('Gamma') && (await page.locator('[role=listbox]:visible:not(#listbox *)').count()) === 0 && (await where()) === 'Letter', 'Enter chooses, shuts the list and returns focus to the trigger', await where());

  // Autocomplete
  const field = page.locator('#auto input[role=combobox]');
  check((await field.getAttribute('role')) === 'combobox' && (await field.getAttribute('aria-autocomplete')) === 'list', 'an autocomplete is a combobox with list autocomplete');
  await field.focus(); await page.keyboard.type('a'); await sleep(300);
  const names = await page.locator('[role=option]:visible:not(#listbox *)').allTextContents();
  check(names.join() === 'Apple,Banana,Grape' && (await field.getAttribute('aria-expanded')) === 'true', 'typing opens the list and keeps the suggestions that match', names.join());
  await press('ArrowDown');
  check(!!(await field.getAttribute('aria-activedescendant')) && (await where()) === 'Fruit', 'an arrow key highlights a suggestion and focus stays in the field');
  await press('Enter'); await sleep(250);
  check((await field.inputValue()) === 'Apple' && (await page.locator('[role=listbox]:visible:not(#listbox *)').count()) === 0, 'Enter fills the highlighted suggestion and shuts the list');
  await field.fill(''); await page.keyboard.type('a'); await sleep(300); await press('Escape'); await sleep(250);
  const once = [await field.inputValue(), await page.locator('[role=listbox]:visible:not(#listbox *)').count()];
  await press('Escape'); await sleep(250);
  check(once.join() === 'a,0' && (await field.inputValue()) === 'a', 'Escape shuts the list and keeps what was typed, however many times', `${once.join()} then ${await field.inputValue()}`);

  // Listbox, a list that is always showing
  const lb = page.locator('#listbox [role=listbox]'), lbo = page.locator('#listbox [role=option]');
  check((await lb.count()) === 1 && (await lbo.count()) === 3 && (await lbo.nth(1).getAttribute('aria-selected')) === 'true' && !!(await lb.getAttribute('aria-labelledby')), 'a listbox shows every option, says which is chosen, and is named by its label');
  await lbo.nth(1).focus(); await press('ArrowDown');
  check((await lbo.nth(2).getAttribute('data-highlighted')) !== null, 'an arrow key moves the highlight down the list');
  await press('Enter');
  check((await lbo.nth(2).getAttribute('aria-selected')) === 'true' && (await lbo.nth(1).getAttribute('aria-selected')) === 'false', 'Enter chooses the highlighted option, and only that one');

  // A select you can narrow by typing
  await page.locator('#filter button').first().click(); await sleep(300);
  const narrow = page.locator('input[aria-label="Filter fruit"]');
  check(await narrow.isVisible() && (await page.locator('[role=option]:visible:not(#listbox *)').count()) === 5, 'a select with a filter opens with a field and every option');
  await narrow.fill('gr'); await sleep(300);
  check((await page.locator('[role=option]:visible:not(#listbox *)').allTextContents()).join() === 'Grape', 'typing in the field narrows the options', (await page.locator('[role=option]:visible:not(#listbox *)').allTextContents()).join());
  await narrow.fill('zzz'); await sleep(300);
  check((await visible('Nothing matches.')) === 1 && (await page.locator('[role=option]:visible:not(#listbox *)').count()) === 0, 'when nothing matches, it says so');
  await narrow.fill('lem'); await sleep(300); await press('ArrowDown'); await press('Enter'); await sleep(300);
  check((await page.locator('#filter button').first().textContent()).includes('Lemon') && (await page.locator('[role=listbox]:visible:not(#listbox *)').count()) === 0, 'a narrowed option can be chosen from the keyboard, and the list shuts', `${await page.locator('#filter button').first().textContent()} / ${await page.locator('[role=listbox]:visible:not(#listbox *)').count()} / ${await where()}`);

  // A password with a button to show it
  const secret = page.locator('#password input'), eye = page.locator('#password button');
  check((await secret.getAttribute('type')) === 'password' && (await eye.getAttribute('aria-label')) === 'Show password', 'a password field starts hidden, and its button is named');
  await eye.click(); await sleep(150);
  check((await secret.getAttribute('type')) === 'text' && (await secret.inputValue()) === 'seedling', 'the button shows what was typed, and loses none of it');
  await eye.focus(); await press('Enter');
  check((await secret.getAttribute('type')) === 'password', 'and the keyboard hides it again');

  check(!errors.length, 'no errors on the page', errors.join(' | ').slice(0, 300));
} catch (e) {
  check(false, 'run', e.stack);
} finally {
  await browser?.close(); server.close(); fs.rmSync(root, { recursive: true, force: true });
}
console.log(failed ? `\n${failed} FAILED` : '\nALL PASS');
process.exit(failed ? 1 : 0);
