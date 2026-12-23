// Rendered-style sampling: computed styles of up to SAMPLE_CAP visible elements in the viewport.
export const SAMPLE_CAP = 250;
export async function sampleStyles(page) {
  const t0 = performance.now();
  const r = await page.evaluate((cap) => {
    const s0 = performance.now();
    const props = ['color', 'background-color', 'font-family', 'font-size', 'font-weight', 'border-radius', 'box-shadow'];
    const counts = Object.fromEntries(props.map(k => [k, {}]));
    let n = 0, visited = 0;
    const walker = document.createTreeWalker(document.body || document.documentElement, NodeFilter.SHOW_ELEMENT);
    for (let el = walker.currentNode; el && n < cap; el = walker.nextNode()) {
      visited++;
      const rect = el.getBoundingClientRect();
      if (rect.width < 1 || rect.height < 1 || rect.top > innerHeight || rect.bottom < 0) continue;
      const cs = getComputedStyle(el);
      if (cs.visibility === 'hidden' || cs.display === 'none') continue;
      n++;
      for (const k of props) { const v = cs.getPropertyValue(k); if (v && v !== 'none' && v !== 'rgba(0, 0, 0, 0)' && v !== '0px') counts[k][v] = (counts[k][v] || 0) + 1; }
    }
    const top = o => Object.entries(o).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([value, count]) => ({ value, count }));
    return { sampled: n, visited, cap, inPageMs: +(performance.now() - s0).toFixed(1), top: Object.fromEntries(props.map(k => [k, top(counts[k])])) };
  }, SAMPLE_CAP);
  r.roundTripMs = +(performance.now() - t0).toFixed(1);
  return r;
}
