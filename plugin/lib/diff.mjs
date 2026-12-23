// Small unified diff, no dependencies. LCS on lines, 3 lines of context.
export function unifiedDiff(a, b, name = 'file', ctx = 3) {
  if (a === b) return '';
  const A = a === null ? [] : a.split('\n'), B = b === null ? [] : b.split('\n');
  // trim common head and tail so big files with small edits stay cheap
  let s = 0; while (s < A.length && s < B.length && A[s] === B[s]) s++;
  let e = 0; while (e < A.length - s && e < B.length - s && A[A.length - 1 - e] === B[B.length - 1 - e]) e++;
  const a2 = A.slice(s, A.length - e), b2 = B.slice(s, B.length - e);
  let ops = [];
  if (a2.length * b2.length > 4e6) { ops = [...a2.map(l => ['-', l]), ...b2.map(l => ['+', l])]; }
  else {
    const n = a2.length, m = b2.length, L = Array.from({ length: n + 1 }, () => new Uint32Array(m + 1));
    for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) L[i][j] = a2[i] === b2[j] ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
    let i = 0, j = 0;
    while (i < n || j < m) {
      if (i < n && j < m && a2[i] === b2[j]) { ops.push([' ', a2[i]]); i++; j++; }
      else if (i < n && (j >= m || L[i + 1][j] >= L[i][j + 1])) { ops.push(['-', a2[i]]); i++; }
      else { ops.push(['+', b2[j]]); j++; }
    }
  }
  const full = [...A.slice(Math.max(0, s - ctx), s).map(l => [' ', l]), ...ops, ...A.slice(A.length - e, A.length - e + ctx).map(l => [' ', l])];
  const startA = A.length ? Math.max(0, s - ctx) + 1 : 0;
  const add = full.filter(o => o[0] === '+').length, del = full.filter(o => o[0] === '-').length;
  const header = `--- ${a === null ? '/dev/null' : 'a/' + name}\n+++ ${b === null ? '/dev/null' : 'b/' + name}\n@@ -${startA},${full.length - add} +${B.length ? Math.max(0, s - ctx) + 1 : 0},${full.length - del} @@`;
  const body = full.slice(0, 400).map(([o, l]) => o + l).join('\n') + (full.length > 400 ? `\n... ${full.length - 400} more lines` : '');
  return header + '\n' + body;
}
export function diffStats(d) { const L = d.split('\n').slice(3); return { added: L.filter(l => l[0] === '+').length, removed: L.filter(l => l[0] === '-').length }; }
