import { spawnSync } from 'node:child_process';

const steps = [
  { name: 'conventions-tests', cmd: 'node', args: ['--test', 'tests/conventions.test.mjs'] },
  { name: 'eslint', cmd: process.platform === 'win32' ? 'npm.cmd' : 'npm', args: ['run', 'lint'] },
  { name: 'typecheck', cmd: process.platform === 'win32' ? 'npx.cmd' : 'npx', args: ['tsc', '--noEmit'] },
];

let failed = false;

for (const step of steps) {
  console.log(`\n=== Running ${step.name} ===`);
  const res = spawnSync(step.cmd, step.args, {
    stdio: 'inherit',
    shell: process.platform === 'win32',
  });
  if (res.status !== 0) {
    failed = true;
    console.error(`[check] ${step.name} failed with exit code ${res.status ?? 1}`);
  }
}

if (failed) {
  process.exit(1);
}
