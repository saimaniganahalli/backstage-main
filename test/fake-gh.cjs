#!/usr/bin/env node
// Stands in for GitHub's command line tool, backed by a local bare repository. Used only by test/ship.mjs.
const fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');
// With -R owner/name it answers for that repository: its own bare repository and its own state.
const args = process.argv.slice(2), at = args.indexOf('-R'), named = at < 0 ? null : args.splice(at, 2)[1];
const dir = process.env.FAKE_GH, slug = named ? named.replace('/', '-') : null;
const file = path.join(dir, slug ? `state-${slug}.json` : 'state.json'), origin = path.join(dir, slug ? `${slug}.git` : 'origin.git');
const state = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file)) : { prs: [], releases: [], checks: [] };
const repos = fs.existsSync(path.join(dir, 'repos.json')) ? JSON.parse(fs.readFileSync(path.join(dir, 'repos.json'))) : {};
const opt = k => args[args.indexOf(k) + 1];
const save = () => fs.writeFileSync(file, JSON.stringify(state));
const g = (cwd, ...a) => execFileSync('git', ['-C', cwd, ...a], { encoding: 'utf8' }).trim();
const out = v => process.stdout.write(typeof v === 'string' ? v + '\n' : JSON.stringify(v));
const touched = (base, head) => g(origin, 'diff', '--name-only', base + '...' + head).split('\n').filter(Boolean);
const body = () => (opt('--body-file') === '-' ? fs.readFileSync(0, 'utf8') : fs.readFileSync(opt('--body-file'), 'utf8'));
if (args[0] === 'repo') out(args.includes('-q') ? 'main' : { mergeCommitAllowed: true, squashMergeAllowed: true, rebaseMergeAllowed: true, isPrivate: !!repos[args[2]]?.private });
else if (args[0] === 'api') { const site = repos[(args[1].match(/^repos\/(.+)\/pages$/) || [])[1]]?.site; if (!site) { process.stderr.write('Not Found'); process.exit(1); } out({ html_url: site }); }
else if (args[0] === 'run' && args[1] === 'list') out((state.runs || []).filter(r => !r.sha || r.sha === opt('--commit')));
else if (args[0] === 'pr' && args[1] === 'list') {
  const want = (opt('--state') || 'open').toUpperCase(), has = k => args.includes(k);
  out(state.prs.filter(p => (!has('--head') || p.head === opt('--head')) && (!has('--base') || p.base === opt('--base')) && (want === 'ALL' || p.state === want))
    .map(p => ({ ...p, mergeable: 'MERGEABLE', mergeStateStatus: 'CLEAN', statusCheckRollup: state.checks, baseRefName: p.base, headRefName: p.head, author: { login: 'tester' }, changedFiles: (p.files || []).length, files: (p.files || []).map(f => ({ path: f })), mergeCommit: p.sha ? { oid: p.sha } : null, headRefOid: p.headSha || g(origin, 'rev-parse', p.head) })));
}
else if (args[0] === 'pr' && args[1] === 'create') { state.prs.push({ number: state.prs.length + 1, url: 'https://example.test/pull/' + (state.prs.length + 1), head: opt('--head'), base: opt('--base'), title: opt('--title'), body: body(), state: 'OPEN', files: touched(opt('--base'), opt('--head')) }); save(); out(state.prs.at(-1).url); }
else if (args[0] === 'pr' && args[1] === 'edit') { const p = state.prs[args[2] - 1]; p.title = opt('--title'); p.body = body(); p.files = touched(p.base, p.head); save(); }
else if (args[0] === 'pr' && args[1] === 'view') { const p = state.prs[args[2] - 1]; out({ body: p.body, mergeCommit: p.sha ? { oid: p.sha } : null }); }
else if (args[0] === 'pr' && args[1] === 'merge') {
  const p = state.prs[args[2] - 1], tmp = path.join(dir, 'merge-' + Date.now());
  execFileSync('git', ['clone', '-q', origin, tmp]);
  g(tmp, '-c', 'user.name=t', '-c', 'user.email=t@t', 'merge', '-q', '--no-ff', '-m', 'Merge #' + p.number, 'origin/' + p.head);
  g(tmp, 'push', '-q', 'origin', 'HEAD:main'); p.sha = g(tmp, 'rev-parse', 'HEAD'); p.headSha = g(tmp, 'rev-parse', 'origin/' + p.head); p.mergedAt = new Date().toISOString(); p.state = 'MERGED'; save();
} else if (args[0] === 'release') {
  const notes = fs.readFileSync(0, 'utf8');
  g(origin, 'tag', args[2], opt('--target')); state.releases.push({ tag: args[2], target: opt('--target'), notes }); save(); out('https://example.test/releases/' + args[2]);
} else { process.stderr.write('fake gh: ' + args.join(' ')); process.exit(1); }
