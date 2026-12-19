import 'server-only';

import { randomBytes } from 'node:crypto';

type Environment = Record<string, string | undefined>;
const SECRET_LIKE =
  /SECRET|PASSWORD|TOKEN|API_?KEY|PRIVATE|SERVICE_ROLE|DATABASE|POSTGRES|DIRECT_URL|WEBHOOK|CONNECTION_STRING/i;

export function getServerEnv(name: string) {
  return process.env[name]?.trim() || null;
}

export function assertNoPublicSecrets(env: Environment = process.env) {
  const secrets = Object.entries(env)
    .filter(
      ([key, value]) =>
        !key.startsWith('NEXT_PUBLIC_') && SECRET_LIKE.test(key) && value && value.length >= 16,
    )
    .map(([, value]) => value!);
  for (const [key, value] of Object.entries(env)) {
    if (
      key.startsWith('NEXT_PUBLIC_') &&
      (SECRET_LIKE.test(key) ||
        (value &&
          (/postgres(?:ql)?:\/\/|sb_secret_/i.test(value) ||
            secrets.some((secret) => value.includes(secret)))))
    ) {
      throw new Error('Sensitive configuration must not use NEXT_PUBLIC_.');
    }
  }
}

export function supabaseOrigin(env: Environment = process.env) {
  const origin = env.SUPABASE_URL?.trim().replace(/\/+$/, '');
  if (!origin || !/^https:\/\/[a-z0-9]{20}\.supabase\.co$/.test(origin)) {
    throw new Error('Set SUPABASE_URL to the project HTTPS origin.');
  }
  return origin;
}

export function databaseUrl(env: Environment = process.env) {
  const value =
    env.DATABASE_URL?.trim() || env.POSTGRES_PRISMA_URL?.trim() || env.POSTGRES_URL?.trim();
  if (!value)
    throw new Error('Configure DATABASE_URL or the Supabase pooled PostgreSQL integration.');
  if (env.VERCEL === '1') {
    const ref = new URL(supabaseOrigin(env)).hostname.split('.')[0];
    let db: URL;
    try {
      db = new URL(value);
    } catch {
      throw new Error('Invalid PostgreSQL connection configuration.');
    }
    const direct = db.hostname === `db.${ref}.supabase.co`;
    const pooled = db.hostname.endsWith('.pooler.supabase.com') && db.username.endsWith(`.${ref}`);
    const tls = db.searchParams.getAll('sslmode');
    if (
      !/^postgres(ql)?:$/.test(db.protocol) ||
      !db.password ||
      !(direct || pooled) ||
      tls.length !== 1 ||
      !['require', 'verify-full'].includes(tls[0]) ||
      [...db.searchParams.keys()].some((key) =>
        /^(?:host|hostaddr|user|ssl|sslcert|sslkey|sslrootcert|uselibpqcompat)$/i.test(key),
      ) ||
      env.NODE_TLS_REJECT_UNAUTHORIZED === '0'
    ) {
      throw new Error('Use a TLS PostgreSQL connection for the configured Supabase project.');
    }
  }
  return value;
}

export function verifyHostedEnvironment(env: Environment) {
  if (env.VERCEL !== '1') return;
  databaseUrl(env);
  if (
    (env.AUTH_SECRET?.trim().length ?? 0) < 32 ||
    !(env.SUPABASE_SECRET_KEY?.trim() || env.SUPABASE_SERVICE_ROLE_KEY?.trim())
  ) {
    throw new Error('Configure a strong AUTH_SECRET and a server-only Supabase storage key.');
  }
  if (
    [env.ADMIN_LOCAL_ACCESS_ENABLED, env.DEVELOPER_LOCAL_ACCESS_ENABLED].some(
      (value) => value && value !== 'false',
    )
  ) {
    throw new Error('Local access must be disabled on Vercel.');
  }
  const origin = env.AUTH_URL?.replace(/\/$/, '');
  if (
    !origin ||
    !/^https:\/\/[a-z0-9.-]+$/i.test(origin) ||
    origin !== env.NEXT_PUBLIC_APP_URL?.replace(/\/$/, '')
  ) {
    throw new Error('Set AUTH_URL and NEXT_PUBLIC_APP_URL to the same HTTPS origin.');
  }
}

const ephemeralSecret = randomBytes(32).toString('hex');
export function signingSecret() {
  const secret = getServerEnv('AUTH_SECRET') || getServerEnv('NEXTAUTH_SECRET');
  if (process.env.NODE_ENV === 'production' && (!secret || secret.length < 32)) {
    throw new Error('Configure a strong AUTH_SECRET.');
  }
  return secret || ephemeralSecret;
}

assertNoPublicSecrets();
verifyHostedEnvironment(process.env);
