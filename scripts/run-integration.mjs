// Runs the integration suite with the gate flag set, cross-platform.
import { spawnSync } from 'node:child_process';

const command = ['npx', 'vitest', 'run', 'tests/integration.test.ts'];
const options = { stdio: 'inherit', env: { ...process.env, CREATE_MOTIFJS_IT: '1' } };
const result =
  process.platform === 'win32'
    ? spawnSync(command.join(' '), { ...options, shell: true })
    : spawnSync(command[0], command.slice(1), options);
process.exit(result.status ?? 1);
