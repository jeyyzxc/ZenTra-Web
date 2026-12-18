import { spawnSync } from 'node:child_process';
import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const groups = new Map([
  ['all', ['app', 'components', 'config', 'lib', 'scripts', 'services']],
  ['chatbot', ['lib/chatbot', 'services/chatbot', 'services/orchestration']],
  ['admin', ['lib/admin', 'services/admin']],
  ['developer', ['lib/developer', 'services/developer']],
]);

function discoverTests(directory) {
  return readdirSync(join(root, directory), { withFileTypes: true }).flatMap((entry) => {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) return discoverTests(path);
    return entry.isFile() && /\.test\.[cm]?[jt]sx?$/.test(entry.name) ? [path] : [];
  });
}

const group = process.argv[2] ?? 'all';
const directories = groups.get(group);
if (!directories) {
  console.error(`Unknown test group: ${group}. Choose ${[...groups.keys()].join(', ')}.`);
  process.exit(1);
}

const files = directories
  .filter((directory) => existsSync(join(root, directory)))
  .flatMap(discoverTests)
  .sort();
if (!files.length) {
  console.error(`No test files found for ${group}.`);
  process.exit(1);
}

console.log(`Running ${files.length} test files (${group}).`);
const result = spawnSync(
  process.execPath,
  ['--conditions=react-server', '--import', 'tsx', '--test', '--test-concurrency=1', ...files],
  { cwd: root, stdio: 'inherit' },
);
if (result.error) console.error(result.error.message);
if (result.signal) console.error(`The test process was stopped by ${result.signal}.`);
process.exitCode = result.status ?? 1;
