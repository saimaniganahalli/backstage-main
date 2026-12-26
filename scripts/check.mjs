// The whole proof, one command: log and contract shape, typecheck, the built screen current, and every test
// that does not call a model, the guard tests among them. The list lives in scripts/verify/all.sh.
//   node scripts/check.mjs          everything (several minutes)
//   node scripts/check.mjs quick    log and contract shape, typecheck, built screen
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const all = fileURLToPath(new URL('./verify/all.sh', import.meta.url));
process.exit(spawnSync('sh', [all, ...process.argv.slice(2)], { stdio: 'inherit' }).status ?? 1);
