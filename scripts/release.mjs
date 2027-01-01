// Backstage's own release step: what RELEASE.md does, in one run. Set it once, in this project:
//   /backstage release node scripts/release.mjs
// and Ship's "Add and release" runs it after your work is on main. It releases what is on origin/main, never what
// is in this folder. --dry-run does everything up to the first push, and --skip-tests leaves out the suites.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';

const dry = process.argv.includes('--dry-run'), skip = process.argv.includes('--skip-tests');
const root = process.cwd();
const installed = process.env.BACKSTAGE_INSTALL || path.join(os.homedir(), 'backstage-m0');
const run = (cwd, cmd, args, opts = {}) => execFileSync(cmd, args, { cwd, encoding: 'utf8', stdio: ['pipe', 'pipe', 'inherit'], maxBuffer: 1 << 28, ...opts });
const git = (cwd, ...args) => run(cwd, 'git', args).trim();
const say = line => console.log(`\n== ${line}`);

const MANIFEST = 'plugin/.claude-plugin/plugin.json';
const WRITTEN = [MANIFEST, 'plugin/lib/common.mjs', '.claude-plugin/marketplace.json', 'README.md'];

/** 0.0.73-m0.69 is followed by 0.0.74-m0.70. */
export const nextVersion = v => {
  const m = /^0\.0\.(\d+)-m0\.(\d+)$/.exec(v);
  if (!m) throw new Error(`Unexpected version ${v} in ${MANIFEST}.`);
  return `0.0.${+m[1] + 1}-m0.${+m[2] + 1}`;
};

function release() {
  git(root, 'fetch', '--quiet', 'origin', 'main');
  const hold = fs.mkdtempSync(path.join(os.tmpdir(), 'bs-release-')), tree = path.join(hold, 'tree');
  git(root, 'worktree', 'add', '--quiet', '--detach', tree, 'origin/main');
  try {
    const was = JSON.parse(fs.readFileSync(path.join(tree, MANIFEST), 'utf8')).version, version = nextVersion(was);
    say(`Releasing ${version} (after ${was})`);
    for (const file of WRITTEN) {
      const full = path.join(tree, file);
      let text = fs.readFileSync(full, 'utf8');
      if (file === 'README.md') text = text.replace(/^# .*$/m, `# Backstage M0.${version.split('-m0.')[1]} (${version})`);
      else text = text.replaceAll(was, version);
      if (!text.includes(version)) throw new Error(`${file} does not hold ${was}, so nothing was released.`);
      fs.writeFileSync(full, text);
    }

    if (!skip) {
      say('Running the checks and every suite that does not call a model');
      // plugin/node_modules is committed, so the checkout has it. The screen's build tools are not.
      run(root, 'cp', ['-cR', path.join(root, 'screen/node_modules'), path.join(tree, 'screen/node_modules')]);
      // The suites set up their own Backstage; this one's settings must not reach them.
      const env = Object.fromEntries(Object.entries(process.env).filter(([k]) => !/^(BACKSTAGE_|CLAUDE_|CONDUCTOR_)/.test(k)));
      run(tree, 'sh', ['scripts/verify/all.sh'], { env, stdio: 'inherit' });
    }

    git(tree, 'add', '--', ...WRITTEN);
    git(tree, 'commit', '--quiet', '-m', `Backstage ${version}: released from Ship`);
    if (dry) { say(`Dry run: ${version} was not pushed, merged or installed.`); return; }

    say('Adding the version to main');
    const branch = `release/${version}`;
    git(tree, 'push', '--quiet', 'origin', `HEAD:refs/heads/${branch}`);
    run(tree, 'gh', ['pr', 'create', '--base', 'main', '--head', branch, '--title', `Backstage ${version}`, '--body', 'Raises the version so installed copies are offered the update.']);
    run(tree, 'gh', ['pr', 'merge', branch, '--merge', '--delete-branch']);
    return version;
  } finally {
    try { git(root, 'worktree', 'remove', '--force', tree); } catch { /* gone */ }
    fs.rmSync(hold, { recursive: true, force: true });
  }
}

/** Bring the installed copy to main. Unsaved work there is kept; where it cannot be, nothing is changed. */
export function update(at) {
  // The copy says where its updates come from, and that is not always "origin".
  const remote = git(at, 'config', '--get', 'branch.main.remote'), latest = `${remote}/main`;
  git(at, 'fetch', '--quiet', remote, 'main');
  const unsaved = git(at, 'diff', '--name-only', 'HEAD').split('\n').filter(Boolean);
  const coming = new Set(git(at, 'diff', '--name-only', 'HEAD', latest).split('\n'));
  const both = unsaved.filter(f => coming.has(f));
  // Two sets of additions to a list of notes can both be kept. Code cannot be joined by guessing.
  const code = both.filter(f => !f.endsWith('.md'));
  if (code.length) throw new Error(`Not installed: ${at} has its own changes in ${code.join(', ')}.`);
  const kept = both.map(file => ({ file, theirs: fs.readFileSync(path.join(at, file), 'utf8'), base: run(at, 'git', ['show', `HEAD:${file}`]) }));
  const putBack = () => kept.forEach(k => fs.writeFileSync(path.join(at, k.file), k.theirs));
  if (both.length) git(at, 'checkout', '--quiet', '--', ...both);
  try { git(at, 'merge', '--quiet', '--ff-only', latest); } catch (e) { putBack(); throw e; }
  const scratch = fs.mkdtempSync(path.join(os.tmpdir(), 'bs-keep-'));
  for (const { file, theirs, base } of kept) {
    const full = path.join(at, file), was = path.join(scratch, 'base'), own = path.join(scratch, 'theirs');
    fs.writeFileSync(was, base); fs.writeFileSync(own, theirs);
    const now = new Set(fs.readFileSync(full, 'utf8').split('\n'));
    // Where the release changed a line beside an unsaved one, keeping both would bring the old line back.
    const gone = new Set(base.split('\n').filter(line => !now.has(line)));
    run(at, 'git', ['merge-file', '--union', full, was, own]);
    fs.writeFileSync(full, fs.readFileSync(full, 'utf8').split('\n').filter(line => !gone.has(line)).join('\n'));
  }
  fs.rmSync(scratch, { recursive: true, force: true });
}

async function main() {
  const version = release();
  if (!version) return;
  say(`Installing ${version} in ${installed}`);
  update(installed);
  const cli = await import(pathToFileURL(path.join(installed, 'plugin/lib/cli.mjs')).href);
  const d = await cli.ensureDaemon();
  const health = await (await fetch(`http://127.0.0.1:${d.port}/health`)).json();
  if (health.version !== version) throw new Error(`Installed, but Backstage still says ${health.version}.`);
  say(`Released ${version}. Press Update in Backstage.`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main().catch(e => { console.error(e.message); process.exit(1); });
