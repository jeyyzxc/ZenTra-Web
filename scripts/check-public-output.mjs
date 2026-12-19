import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { parseEnv } from 'node:util';

const settings = { ...process.env };
for (const file of ['.env', '.env.local', '.env.production', '.env.production.local']) {
  if (existsSync(file)) {
    const parsed = parseEnv(readFileSync(file, 'utf8'));
    for (const [key, value] of Object.entries(parsed)) {
      if (!settings[key]) settings[key] = value;
    }
  }
}
const secrets = new Set();
for (const [key, value] of Object.entries(settings)) {
  if (
    !value ||
    key.startsWith('NEXT_PUBLIC_') ||
    !/(?:SECRET|PASSWORD|TOKEN|API_KEY|PRIVATE_KEY|ENCRYPTION_KEY|STATE_KEY|SERVICE_ROLE|DATABASE_URL|DIRECT_URL|POSTGRES.*URL|WEBHOOK_URL)/.test(
      key,
    )
  )
    continue;
  if (value.length >= 16) secrets.add(value);
  if (URL.canParse(value)) {
    const password = new URL(value).password;
    if (password.length >= 12) secrets.add(password);
  }
}
let inspected = 0;
let matches = 0;
const signatures = [...secrets].map((value) => Buffer.from(value));
function check(directory, filter) {
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const path = join(directory, entry.name);
    if (entry.isSymbolicLink()) throw new Error('Unexpected link in public output.');
    if (entry.isDirectory()) check(path, filter);
    else if (entry.isFile() && filter.test(entry.name)) {
      inspected++;
      const data = readFileSync(path);
      if (signatures.some((signature) => data.includes(signature))) matches++;
    }
  }
}
check('public', /./);
check('.next/static', /./);
check('.next/server/app', /\.(html|rsc|body|txt|json)$/);
if (matches)
  throw new Error(
    'Private configuration detected in ' + matches + ' public files. Do not release this build.',
  );
console.log(
  'Checked ' +
    inspected +
    ' browser assets and prerendered files for configured secret values; no matches.',
);
